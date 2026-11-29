-- Server-only counters. No prompts or responses stored.
create table public.ai_request_counters(
 scope text not null check(scope='global' or scope ~ '^user:[0-9a-f-]{36}$'),
 period_start date not null,
 requests integer not null default 0 check(requests between 0 and 100),
 primary key(scope,period_start)
);
alter table public.ai_request_counters enable row level security;
revoke all on public.ai_request_counters from public,anon,authenticated;
grant select,insert,update on public.ai_request_counters to service_role;
create function public.reserve_ai_request(p_user uuid) returns boolean
language plpgsql security invoker set search_path='' as $$
declare
 day_start date := (clock_timestamp() at time zone 'UTC')::date;
 month_start date := date_trunc('month',clock_timestamp() at time zone 'UTC')::date;
 user_scope text := 'user:'||p_user::text;
 global_count int; user_count int;
begin
 if p_user is null then return false; end if;
 insert into public.ai_request_counters(scope,period_start) values ('global',month_start) on conflict do nothing;
 select requests into global_count from public.ai_request_counters where scope='global' and period_start=month_start for update;
 if global_count>=100 then return false; end if;
 insert into public.ai_request_counters(scope,period_start) values (user_scope,day_start) on conflict do nothing;
 select requests into user_count from public.ai_request_counters where scope=user_scope and period_start=day_start for update;
 if user_count>=3 then return false; end if;
 update public.ai_request_counters set requests=requests+1 where scope='global' and period_start=month_start;
 update public.ai_request_counters set requests=requests+1 where scope=user_scope and period_start=day_start;
 return true;
end $$;
revoke all on function public.reserve_ai_request(uuid) from public,anon,authenticated;
grant execute on function public.reserve_ai_request(uuid) to service_role;

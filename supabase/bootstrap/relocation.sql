-- Additive Phase 5 migration; requires canonical baseline.
create table public.relocation_plans (
 user_id uuid primary key references auth.users(id) on delete cascade,
 country_code text not null check(country_code ~ '^[A-Z]{2}$'),
 city text not null check(char_length(trim(city)) between 1 and 100),
 move_date date not null check(move_date between '1900-01-01' and '2200-12-31'),
 purpose text not null check(purpose in ('work','study','remote','family','other')),
 housing_status text not null check(housing_status in ('searching','temporary','secured')),
 monthly_rent numeric(12,2) not null default 0 check(monthly_rent between 0 and 100000000),
 deposit numeric(12,2) not null default 0 check(deposit between 0 and 100000000),
 moving_cost numeric(12,2) not null default 0 check(moving_cost between 0 and 100000000),
 other_cost numeric(12,2) not null default 0 check(other_cost between 0 and 100000000),
 budget numeric(12,2) not null default 0 check(budget between 0 and 100000000),
 tasks jsonb not null default '[]'::jsonb check(case when jsonb_typeof(tasks)='array' then jsonb_array_length(tasks)<=100 else false end) check(octet_length(tasks::text)<=65536),
 revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default now()
);
alter table public.relocation_plans enable row level security;
revoke all on public.relocation_plans from public,anon,authenticated;
grant select,insert on public.relocation_plans to authenticated;
grant update(country_code,city,move_date,purpose,housing_status,monthly_rent,deposit,moving_cost,other_cost,budget,tasks,revision) on public.relocation_plans to authenticated;
create policy relocation_read on public.relocation_plans for select to authenticated using ((select auth.uid())=user_id);
create policy relocation_insert on public.relocation_plans for insert to authenticated with check ((select auth.uid())=user_id and revision=1);
create policy relocation_update on public.relocation_plans for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create function nomados_private.relocation_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.revision <> old.revision+1 then raise exception 'Relocation revision mismatch' using errcode='23514'; end if;
 new.updated_at=clock_timestamp();
 return new;
end $$;
revoke all on function nomados_private.relocation_revision() from public,anon,authenticated;
create trigger relocation_revision before update on public.relocation_plans for each row execute function nomados_private.relocation_revision();

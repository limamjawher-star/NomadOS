-- Phase 8: owner-scoped reminder preferences and manually recorded dates.
create table public.reminder_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 lead_days integer not null default 30 check(lead_days in (7,14,30,60,90)),
 travel boolean not null default true,
 documents boolean not null default true,
 relocation boolean not null default true,
 finance boolean not null default true,
 deadlines jsonb not null default '[]'::jsonb check(case when jsonb_typeof(deadlines)='array' then jsonb_array_length(deadlines)<=100 else false end) check(octet_length(deadlines::text)<=32768),
 revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default now()
);
alter table public.reminder_settings enable row level security;
revoke all on public.reminder_settings from public,anon,authenticated;
grant select,insert on public.reminder_settings to authenticated;
grant update(lead_days,travel,documents,relocation,finance,deadlines,revision) on public.reminder_settings to authenticated;
create policy reminder_read on public.reminder_settings for select to authenticated using ((select auth.uid())=user_id);
create policy reminder_insert on public.reminder_settings for insert to authenticated with check ((select auth.uid())=user_id and revision=1);
create policy reminder_update on public.reminder_settings for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create trigger reminder_revision before update on public.reminder_settings for each row execute function nomados_private.relocation_revision();

-- NomadOS canonical FRESH PROJECT bootstrap. Never apply over a legacy schema.
-- Run only on a verified dedicated empty project. All operations transactional.
begin;
do $$
begin
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname in ('profiles','user_nomad_state','trips','schengen_stays','expenses','income_streams','financial_goals','tax_presence'))
 or exists(select 1 from storage.buckets where id in ('documents','receipts'))
 or exists(select 1 from pg_trigger where tgrelid='auth.users'::regclass and tgname='on_auth_user_created')
 then raise exception 'NomadOS bootstrap refused: existing schema or buckets require reviewed reconciliation'; end if;
end $$;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 first_name text, last_name text, avatar_url text,
 home_currency text not null default 'USD' check(home_currency ~ '^[A-Z]{3}$'),
 timezone text not null default 'UTC',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select,insert,update on public.profiles to authenticated;
create policy profile_read on public.profiles for select to authenticated using ((select auth.uid())=id);
create policy profile_insert on public.profiles for insert to authenticated with check ((select auth.uid())=id);
create policy profile_update on public.profiles for update to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);

-- Normalized sync tables. The owner can read tombstones to reconcile deletions.
create table public.trips (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz,
 city text not null check(length(trim(city))>0),
 country text not null,
 country_code text not null check(country_code ~ '^[A-Z]{2}$'),
 arrival_date date not null,
 departure_date date not null,
 accommodation_status text not null,
 housing_cost_usd numeric not null check(housing_cost_usd >= 0 and housing_cost_usd < 1000000000),
 visa_type text, timezone text, cover_url text, notes text,
 check(departure_date >= arrival_date)
);
create index trips_owner_id_idx on public.trips(user_id,id);
alter table public.trips enable row level security;
revoke all on public.trips from public, anon, authenticated;
grant select,insert,update on public.trips to authenticated;
create policy own_read on public.trips for select to authenticated using ((select auth.uid())=user_id);
create policy own_insert on public.trips for insert to authenticated with check ((select auth.uid())=user_id);
create policy own_update on public.trips for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create table public.schengen_stays (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz,
 country text not null,
 country_code text not null check(country_code ~ '^[A-Z]{2}$'),
 entry_date date not null, exit_date date not null, notes text,
 check(exit_date >= entry_date)
);
create index schengen_stays_owner_id_idx on public.schengen_stays(user_id,id);
alter table public.schengen_stays enable row level security;
revoke all on public.schengen_stays from public, anon, authenticated;
grant select,insert,update on public.schengen_stays to authenticated;
create policy own_read on public.schengen_stays for select to authenticated using ((select auth.uid())=user_id);
create policy own_insert on public.schengen_stays for insert to authenticated with check ((select auth.uid())=user_id);
create policy own_update on public.schengen_stays for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create table public.expenses (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz,
 date date not null, description text not null check(length(trim(description))>0),
 category text not null, amount numeric not null check(amount >= 0 and amount < 1000000000),
 currency text not null check(currency ~ '^[A-Z]{3}$'),
 amount_usd numeric not null check(amount_usd >= 0 and amount_usd < 1000000000),
 is_deductible boolean not null default false, notes text, receipt_url text
);
create index expenses_owner_id_idx on public.expenses(user_id,id);
alter table public.expenses enable row level security;
revoke all on public.expenses from public, anon, authenticated;
grant select,insert,update on public.expenses to authenticated;
create policy own_read on public.expenses for select to authenticated using ((select auth.uid())=user_id);
create policy own_insert on public.expenses for insert to authenticated with check ((select auth.uid())=user_id);
create policy own_update on public.expenses for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create table public.income_streams (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz,
 source text not null check(length(trim(source))>0),
 type text not null, monthly_amount_usd numeric not null check(monthly_amount_usd >= 0 and monthly_amount_usd < 1000000000),
 currency text not null check(currency ~ '^[A-Z]{3}$'),
 original_amount numeric not null check(original_amount >= 0 and original_amount < 1000000000),
 client_country text, taxable boolean not null default true, notes text
);
create index income_streams_owner_id_idx on public.income_streams(user_id,id);
alter table public.income_streams enable row level security;
revoke all on public.income_streams from public, anon, authenticated;
grant select,insert,update on public.income_streams to authenticated;
create policy own_read on public.income_streams for select to authenticated using ((select auth.uid())=user_id);
create policy own_insert on public.income_streams for insert to authenticated with check ((select auth.uid())=user_id);
create policy own_update on public.income_streams for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create table public.financial_goals (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz,
 title text not null check(length(trim(title))>0),
 target_usd numeric not null check(target_usd > 0 and target_usd < 1000000000),
 current_usd numeric not null check(current_usd >= 0 and current_usd <= target_usd),
 deadline date not null, category text not null, image_url text
);
create index financial_goals_owner_id_idx on public.financial_goals(user_id,id);
alter table public.financial_goals enable row level security;
revoke all on public.financial_goals from public, anon, authenticated;
grant select,insert,update on public.financial_goals to authenticated;
create policy own_read on public.financial_goals for select to authenticated using ((select auth.uid())=user_id);
create policy own_insert on public.financial_goals for insert to authenticated with check ((select auth.uid())=user_id);
create policy own_update on public.financial_goals for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create table public.tax_presence (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz,
 country text not null, country_code text not null check(country_code ~ '^[A-Z]{2}$'),
 days_spent integer not null check(days_spent between 0 and 366),
 year integer not null check(year between 1900 and 2200),
 max_safe_days integer not null check(max_safe_days between 0 and 366),
 max_days_allowed integer check(max_days_allowed between 0 and 366),
 tax_residency_risk text not null check(tax_residency_risk in ('low','moderate','high','exceeded')), notes text
);
create index tax_presence_owner_id_idx on public.tax_presence(user_id,id);
alter table public.tax_presence enable row level security;
revoke all on public.tax_presence from public, anon, authenticated;
grant select,insert,update on public.tax_presence to authenticated;
create policy own_read on public.tax_presence for select to authenticated using ((select auth.uid())=user_id);
create policy own_insert on public.tax_presence for insert to authenticated with check ((select auth.uid())=user_id);
create policy own_update on public.tax_presence for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

-- Server timestamps and immutable identities. No SECURITY DEFINER functions.
create schema if not exists nomados_private;
revoke all on schema nomados_private from public, anon, authenticated;
create function nomados_private.enforce_record_integrity()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
  new.created_at=clock_timestamp();
 else
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at then
   raise exception 'Immutable record identity' using errcode='23514';
  end if;
  if old.deleted_at is not null and new.deleted_at is distinct from old.deleted_at then
   raise exception 'Tombstone cannot be restored or changed' using errcode='23514';
  end if;
 end if;
 new.updated_at=clock_timestamp();
 return new;
end $$;
revoke all on function nomados_private.enforce_record_integrity() from public, anon, authenticated;
create trigger enforce_integrity before insert or update on public.trips
for each row execute function nomados_private.enforce_record_integrity();
create trigger enforce_integrity before insert or update on public.schengen_stays
for each row execute function nomados_private.enforce_record_integrity();
create trigger enforce_integrity before insert or update on public.expenses
for each row execute function nomados_private.enforce_record_integrity();
create trigger enforce_integrity before insert or update on public.income_streams
for each row execute function nomados_private.enforce_record_integrity();
create trigger enforce_integrity before insert or update on public.financial_goals
for each row execute function nomados_private.enforce_record_integrity();
create trigger enforce_integrity before insert or update on public.tax_presence
for each row execute function nomados_private.enforce_record_integrity();
-- Private buckets; storage API only. User folder is the first path segment.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('documents','documents',false,10485760,array['application/pdf','image/jpeg','image/png']),
 ('receipts','receipts',false,10485760,array['application/pdf','image/jpeg','image/png']);
create policy nomados_private_select on storage.objects for select to authenticated using (bucket_id in ('documents','receipts') and (storage.foldername(name))[1]=(select auth.uid()::text) and owner_id=(select auth.uid()::text));
create policy nomados_private_insert on storage.objects for insert to authenticated with check (bucket_id in ('documents','receipts') and (storage.foldername(name))[1]=(select auth.uid()::text) and owner_id=(select auth.uid()::text));
create policy nomados_private_update on storage.objects for update to authenticated using (bucket_id in ('documents','receipts') and (storage.foldername(name))[1]=(select auth.uid()::text) and owner_id=(select auth.uid()::text)) with check (bucket_id in ('documents','receipts') and (storage.foldername(name))[1]=(select auth.uid()::text) and owner_id=(select auth.uid()::text));
create policy nomados_private_delete on storage.objects for delete to authenticated using (bucket_id in ('documents','receipts') and (storage.foldername(name))[1]=(select auth.uid()::text) and owner_id=(select auth.uid()::text));
commit;

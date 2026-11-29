-- Additive Phase 6 migration, after canonical and relocation.
create table public.finance_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 monthly_budget numeric(12,2) not null default 0 check(monthly_budget between 0 and 100000000),
 savings numeric(12,2) not null default 0 check(savings between 0 and 100000000),
 reserve_percent integer not null default 0 check(reserve_percent between 0 and 100),
 recurring jsonb not null default '[]'::jsonb check(case when jsonb_typeof(recurring)='array' then jsonb_array_length(recurring)<=50 else false end) check(octet_length(recurring::text)<=32768),
 revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default now()
);
alter table public.finance_settings enable row level security;
revoke all on public.finance_settings from public,anon,authenticated;
grant select,insert on public.finance_settings to authenticated;
grant update(monthly_budget,savings,reserve_percent,recurring,revision) on public.finance_settings to authenticated;
create policy finance_read on public.finance_settings for select to authenticated using ((select auth.uid())=user_id);
create policy finance_insert on public.finance_settings for insert to authenticated with check ((select auth.uid())=user_id and revision=1);
create policy finance_update on public.finance_settings for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create trigger finance_revision before update on public.finance_settings for each row execute function nomados_private.relocation_revision();

create table public.vault_documents (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 label text not null check(char_length(trim(label)) between 1 and 100),
 category text not null check(category in ('passport','visa','residence','insurance','receipt','other')),
 expiry_date date check(expiry_date between '1900-01-01' and '2200-12-31'),
 mime_type text not null check(mime_type in ('application/pdf','image/jpeg','image/png')),
 size_bytes integer not null check(size_bytes between 1 and 10485760),
 status text not null default 'pending' check(status in ('pending','ready')),
 created_at timestamptz not null default now()
);
create index vault_documents_owner_created_idx on public.vault_documents(user_id,created_at desc,id);
alter table public.vault_documents enable row level security;
revoke all on public.vault_documents from public,anon,authenticated;
grant select,delete on public.vault_documents to authenticated;
grant insert(id,user_id,label,category,expiry_date,mime_type,size_bytes) on public.vault_documents to authenticated;
grant update(label,category,expiry_date,status) on public.vault_documents to authenticated;
create policy vault_read on public.vault_documents for select to authenticated using ((select auth.uid())=user_id);
create policy vault_insert on public.vault_documents for insert to authenticated with check ((select auth.uid())=user_id and status='pending');
create policy vault_update on public.vault_documents for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy vault_delete on public.vault_documents for delete to authenticated using ((select auth.uid())=user_id);

\set ON_ERROR_STOP on
begin;

-- 1. New auth.users automatically receive exactly one public.profiles row via trigger.
insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000000101'),
 ('00000000-0000-4000-8000-000000000102'),
 ('00000000-0000-4000-8000-000000000103');

do $$
begin
 if (select count(*) from public.profiles where id in (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000102',
  '00000000-0000-4000-8000-000000000103'
 )) <> 3 then
  raise exception 'auth user trigger did not create profiles';
 end if;
end $$;

-- 2. Owner can read/update own profile; id and created_at are immutable; foreign access blocked.
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000102',true);
update public.profiles set first_name='Nadia',last_name='Ben',home_currency='EUR',timezone='Europe/Paris' where id='00000000-0000-4000-8000-000000000102';
do $$
begin
 if (select count(*) from public.profiles) <> 1 then raise exception 'owner profile visibility leak'; end if;
 if (select first_name from public.profiles where id='00000000-0000-4000-8000-000000000102') <> 'Nadia' then raise exception 'owner profile update failed'; end if;
 begin
  update public.profiles set id='00000000-0000-4000-8000-000000000103' where id='00000000-0000-4000-8000-000000000102';
  raise exception 'profile id mutation accepted';
 exception when check_violation or insufficient_privilege then null;
 end;
 begin
  update public.profiles set created_at=now()-interval '30 days' where id='00000000-0000-4000-8000-000000000102';
  raise exception 'profile created_at mutation accepted';
 exception when check_violation then null;
 end;
end $$;

-- 3. Re-running idempotent backfill preserves existing profile data and creates no duplicates.
reset role;
insert into public.profiles(id) select u.id from auth.users u on conflict (id) do nothing;
do $$
begin
 if (select first_name from public.profiles where id='00000000-0000-4000-8000-000000000102') <> 'Nadia'
  or (select home_currency from public.profiles where id='00000000-0000-4000-8000-000000000102') <> 'EUR' then
  raise exception 'idempotent backfill overwrote existing profile fields';
 end if;
end $$;

-- 4. Operations console reports accurate customer totals and live subscription associations (no sandbox leak).
insert into public.operations_admins(user_id,role) values ('00000000-0000-4000-8000-000000000101','owner');
insert into public.billing_subscriptions(user_id,environment,customer_id,subscription_id,plan,status,period_end,provider_updated_at) values
 ('00000000-0000-4000-8000-000000000102','live','ctm_0123456789abcdefghijklmnpq','sub_0123456789abcdefghijklmnpq','yearly','active',now()+interval '30 days',now()),
 ('00000000-0000-4000-8000-000000000103','sandbox','ctm_1123456789abcdefghijklmnpq','sub_1123456789abcdefghijklmnpq','monthly','active',now()+interval '30 days',now());

set local role service_role;
do $$
declare
 owner_id uuid := '00000000-0000-4000-8000-000000000101';
 overview jsonb;
 customers jsonb;
 sub_row jsonb;
 sandbox_row jsonb;
begin
 overview := public.operations_console(owner_id,'overview');
 if (overview->>'profiles')::int < 3 then raise exception 'overview profiles count incorrect: %', overview; end if;
 customers := public.operations_console(owner_id,'customers');
 if jsonb_array_length(customers) < 3 then raise exception 'customers directory missing synced profiles'; end if;
 select elem into sub_row from jsonb_array_elements(customers) elem where elem->>'id'='00000000-0000-4000-8000-000000000102';
 if sub_row is null or sub_row->>'plan'<>'yearly' or sub_row->>'status'<>'active' then
  raise exception 'live subscription association missing: %', sub_row;
 end if;
 select elem into sandbox_row from jsonb_array_elements(customers) elem where elem->>'id'='00000000-0000-4000-8000-000000000103';
 if sandbox_row is null or sandbox_row->>'plan' is not null or sandbox_row->>'status' is not null then
  raise exception 'sandbox subscription leaked into live customer directory: %', sandbox_row;
 end if;
end $$;

-- 5. MFA restrictive policy still blocks AAL1 read on public.profiles when user has verified TOTP.
reset role;
insert into auth.mfa_factors(id,user_id,status) values ('00000000-0000-4000-8000-000000000999','00000000-0000-4000-8000-000000000102','verified');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000102',true);
select set_config('request.jwt.claim.aal','aal1',true);
do $$
begin
 if (select count(*) from public.profiles) <> 0 then raise exception 'AAL1 session read MFA-protected profile'; end if;
end $$;

reset role;
set local role anon;
do $$
begin
 begin perform 1 from public.profiles; raise exception 'anon read public.profiles'; exception when insufficient_privilege then null; end;
end $$;

rollback;
select 'NomadOS profile synchronization assertions passed' as result;

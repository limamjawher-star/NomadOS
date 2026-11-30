-- Additive profile synchronization migration.
-- Ensures every eligible authenticated account has an idempotent public.profiles row
-- without overwriting existing profile values or auth.users metadata.
begin;

create or replace function nomados_private.enforce_profile_integrity()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
  new.created_at=coalesce(new.created_at,clock_timestamp());
 else
  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
   raise exception 'Immutable profile identity' using errcode='23514';
  end if;
 end if;
 new.updated_at=clock_timestamp();
 return new;
end $$;
revoke all on function nomados_private.enforce_profile_integrity() from public,anon,authenticated;

drop trigger if exists enforce_profile_integrity on public.profiles;
create trigger enforce_profile_integrity
before insert or update on public.profiles
for each row execute function nomados_private.enforce_profile_integrity();

-- Narrow definer trigger solely for creating a minimal profile row when an eligible auth user is created.
-- Never reads user-editable metadata for authorization or privileges.
create or replace function nomados_private.sync_profile_for_auth_user()
returns trigger language plpgsql security definer set search_path='' as $$
declare
 raw jsonb := to_jsonb(new);
 created timestamptz;
begin
 if coalesce(raw->>'is_anonymous','false')='true' then
  return new;
 end if;
 created := nullif(raw->>'created_at','')::timestamptz;
 insert into public.profiles(id,created_at)
 values (new.id,coalesce(created,clock_timestamp()))
 on conflict (id) do nothing;
 return new;
end $$;
revoke all on function nomados_private.sync_profile_for_auth_user() from public,anon,authenticated;

drop trigger if exists nomados_sync_profile_on_auth_user_created on auth.users;
create trigger nomados_sync_profile_on_auth_user_created
after insert on auth.users
for each row execute function nomados_private.sync_profile_for_auth_user();

-- Idempotent backfill for existing eligible auth.users without disturbing existing profiles.
do $$
declare
 has_created_at boolean;
 has_is_anonymous boolean;
 has_deleted_at boolean;
 filters text := '';
 sql text;
begin
 select exists(
  select 1 from information_schema.columns
  where table_schema='auth' and table_name='users' and column_name='created_at'
 ) into has_created_at;
 select exists(
  select 1 from information_schema.columns
  where table_schema='auth' and table_name='users' and column_name='is_anonymous'
 ) into has_is_anonymous;
 select exists(
  select 1 from information_schema.columns
  where table_schema='auth' and table_name='users' and column_name='deleted_at'
 ) into has_deleted_at;

 if has_is_anonymous then
  filters := filters || ' and coalesce(u.is_anonymous,false)=false';
 end if;
 if has_deleted_at then
  filters := filters || ' and u.deleted_at is null';
 end if;

 sql := 'insert into public.profiles(id,created_at) select u.id, '
  || case when has_created_at then 'coalesce(u.created_at,clock_timestamp())' else 'clock_timestamp()' end
  || ' from auth.users u where true'
  || filters
  || ' on conflict (id) do nothing';
 execute sql;
end $$;

-- Keep operations_console customer directory resilient: combine synced profiles with any live subscription row.
create or replace function public.operations_console(p_actor uuid,p_action text,p_target uuid default null,p_revision int default null,p_response text default null,p_checks jsonb default null,p_offset int default 0) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare r text; result jsonb; n int; current_review public.deletion_reviews%rowtype;
begin
 select role into r from public.operations_admins where user_id=p_actor;
 if r is null then return null; end if;
 if p_action='access' then return jsonb_build_object('role',r);end if;
 if p_offset is null or p_offset<0 or p_offset>10000 then return null;end if;
 if p_action='overview' then
  if r<>'owner' then return null;end if;
  select jsonb_build_object(
   'profiles',(select count(*) from (select id from public.profiles union select user_id from public.billing_subscriptions where environment='live') c),
   'open_tickets',(select count(*) from public.support_tickets where status='open'),
   'deletion_pending',(select count(*) from public.account_deletion_requests where status='pending'),
   'deletion_reviewing',(select count(*) from public.account_deletion_requests where status='reviewing'),
   'old_closed_tickets',(select count(*) from public.support_tickets where status='closed' and updated_at<now()-interval '90 days'),
   'old_audit_entries',(select count(*) from public.operations_audit where created_at<now()-interval '365 days')
  ) into result;
  insert into public.operations_audit(actor,action) values(p_actor,'view_overview');return result;
 elsif p_action='customers' then
  if r not in ('owner','billing') then return null;end if;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
   select coalesce(p.id,s.user_id) as id,p.created_at,s.plan,s.status,s.period_end,s.cancel_at_end
   from public.profiles p
   full outer join (
    select user_id,plan,status,period_end,cancel_at_end
    from public.billing_subscriptions
    where environment='live'
   ) s on s.user_id=p.id
   order by p.created_at desc nulls last,coalesce(p.id,s.user_id)
   limit 50 offset p_offset
  )x;
  insert into public.operations_audit(actor,action) values(p_actor,'view_customers');return result;
 elsif p_action='billing' then
  if r not in ('owner','billing') then return null;end if;
  select jsonb_build_object('monthly',count(*) filter(where plan='monthly' and status='active' and period_end>now()),'yearly',count(*) filter(where plan='yearly' and status='active' and period_end>now()),'past_due',count(*) filter(where status='past_due'),'scheduled_cancellations',count(*) filter(where status='active' and period_end>now() and cancel_at_end),'gross_mrr_usd',round(coalesce(sum(case when plan='monthly' then 4.99 else 39.99/12 end) filter(where status='active' and period_end>now()),0),2)) into result from public.billing_subscriptions where environment='live' and provider_updated_at is not null;
  insert into public.operations_audit(actor,action) values(p_actor,'view_billing');return result;
 elsif p_action='tickets' then
  if r not in ('owner','support') then return null;end if;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select id,user_id,category,subject,message,response,status,revision,created_at,updated_at from public.support_tickets order by (status='open') desc,updated_at desc,id limit 50 offset p_offset)x;
  insert into public.operations_audit(actor,action) values(p_actor,'view_support');return result;
 elsif p_action in ('ticket_reply','ticket_close') then
  if r not in ('owner','support') or p_revision is null or p_response is null or char_length(trim(p_response)) not between 1 and 2000 then return null;end if;
  update public.support_tickets set response=trim(p_response),status=case when p_action='ticket_close' then 'closed' else 'answered' end,revision=revision+1,updated_at=now() where id=p_target and revision=p_revision and status<>'closed';
  get diagnostics n=row_count;if n<>1 then return null;end if;
  insert into public.operations_audit(actor,action,target) values(p_actor,p_action,p_target);return jsonb_build_object('ok',true);
 elsif p_action='privacy' then
  if r not in ('owner','privacy') then return null;end if;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select d.user_id,d.requested_at,d.status,to_jsonb(v) as review from public.account_deletion_requests d left join public.deletion_reviews v on v.user_id=d.user_id order by d.requested_at,d.user_id limit 50 offset p_offset)x;
  insert into public.operations_audit(actor,action) values(p_actor,'view_privacy');return result;
 elsif p_action='deletion_claim' then
  if r not in ('owner','privacy') or p_target=p_actor then return null;end if;
  update public.account_deletion_requests set status='reviewing' where user_id=p_target and status='pending';
  get diagnostics n=row_count;if n<>1 then return null;end if;
  insert into public.deletion_reviews(user_id,reviewer) values(p_target,p_actor);
  insert into public.operations_audit(actor,action,target) values(p_actor,p_action,p_target);return jsonb_build_object('ok',true);
 elsif p_action in ('deletion_review','deletion_release') then
  if r not in ('owner','privacy') or p_target=p_actor or p_revision is null then return null;end if;
  perform 1 from public.account_deletion_requests where user_id=p_target and status='reviewing' for update;
  if not found then return null;end if;
  select * into current_review from public.deletion_reviews where user_id=p_target for update;
  if not found or current_review.revision<>p_revision or (r<>'owner' and current_review.reviewer<>p_actor) then return null;end if;
  if p_action='deletion_release' then
   delete from public.deletion_reviews where user_id=p_target;
   update public.account_deletion_requests set status='pending' where user_id=p_target;
   insert into public.operations_audit(actor,action,target) values(p_actor,p_action,p_target);return jsonb_build_object('ok',true);
  end if;
  if jsonb_typeof(p_checks) is distinct from 'object' then return null;end if;
  if (select count(*) from jsonb_object_keys(p_checks))<>6 or exists(select 1 from unnest(array['identity_checked','export_offered','billing_checked','retention_checked','storage_plan_checked','session_plan_checked']) k where jsonb_typeof(p_checks->k) is distinct from 'boolean') then return null;end if;
  update public.deletion_reviews set identity_checked=(p_checks->>'identity_checked')::boolean,export_offered=(p_checks->>'export_offered')::boolean,billing_checked=(p_checks->>'billing_checked')::boolean,retention_checked=(p_checks->>'retention_checked')::boolean,storage_plan_checked=(p_checks->>'storage_plan_checked')::boolean,session_plan_checked=(p_checks->>'session_plan_checked')::boolean,revision=revision+1,updated_at=now() where user_id=p_target;
  insert into public.operations_audit(actor,action,target) values(p_actor,p_action,p_target);return jsonb_build_object('ok',true);
 elsif p_action='audit' then
  if r<>'owner' then return null;end if;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select id,actor,action,target,created_at from public.operations_audit order by created_at desc,id limit 50 offset p_offset)x;
  insert into public.operations_audit(actor,action) values(p_actor,'view_audit');return result;
 end if;
 return null;
end $$;
revoke all on function public.operations_console(uuid,text,uuid,int,text,jsonb,int) from public,anon,authenticated;
grant execute on function public.operations_console(uuid,text,uuid,int,text,jsonb,int) to service_role;

commit;

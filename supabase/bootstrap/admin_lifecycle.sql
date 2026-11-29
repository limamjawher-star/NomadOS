-- Operations roles are separate from billing_admins. Provision via trusted operator only.
create table public.operations_admins (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check(role in ('owner','support','privacy','billing'))
);
alter table public.operations_admins enable row level security;
revoke all on public.operations_admins from public,anon,authenticated,service_role;
grant select on public.operations_admins to service_role;
create table public.support_tickets(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 category text not null check(category in ('account','technical','billing','privacy','other')),
 subject text not null check(char_length(trim(subject)) between 5 and 120),
 message text not null check(char_length(trim(message)) between 10 and 2000),
 response text check(char_length(trim(response)) between 1 and 2000),
 status text not null default 'open' check(status in ('open','answered','closed')),
 revision integer not null default 1 check(revision>0),
 created_at timestamptz not null default now(),
 created_day date not null default ((now() at time zone 'UTC')::date),
 updated_at timestamptz not null default now(),
 unique(user_id,created_day)
);
alter table public.support_tickets enable row level security;
revoke all on public.support_tickets from public,anon,authenticated,service_role;
grant select,insert(user_id,category,subject,message) on public.support_tickets to authenticated;
grant select,update(response,status,revision,updated_at) on public.support_tickets to service_role;
create policy own_ticket_read on public.support_tickets for select to authenticated using ((select auth.uid())=user_id);
create policy own_ticket_create on public.support_tickets for insert to authenticated with check ((select auth.uid())=user_id and status='open' and response is null);
create policy require_opted_in_mfa on public.support_tickets as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create index support_tickets_queue on public.support_tickets(status,created_at,id);
create table public.deletion_reviews(
 user_id uuid primary key references public.account_deletion_requests(user_id) on delete cascade,
 reviewer uuid not null,
 identity_checked boolean not null default false,
 export_offered boolean not null default false,
 billing_checked boolean not null default false,
 retention_checked boolean not null default false,
 storage_plan_checked boolean not null default false,
 session_plan_checked boolean not null default false,
 revision integer not null default 1,
 updated_at timestamptz not null default now()
);
alter table public.deletion_reviews enable row level security;
revoke all on public.deletion_reviews from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.deletion_reviews to service_role;
grant update(status) on public.account_deletion_requests to service_role;
create table public.operations_audit(
 id uuid primary key default gen_random_uuid(),
 actor uuid not null,
 action text not null check(action in ('view_customers','view_billing','view_support','view_privacy','view_audit','view_overview','ticket_reply','ticket_close','deletion_claim','deletion_review','deletion_release')),
 target uuid,
 created_at timestamptz not null default now()
);
alter table public.operations_audit enable row level security;
revoke all on public.operations_audit from public,anon,authenticated,service_role;
grant select,insert on public.operations_audit to service_role;
create index operations_audit_recent on public.operations_audit(created_at desc,id);
grant select(id,created_at) on public.profiles to service_role;
-- Service-only RPC. Edge validates identity/AAL2, then SQL rechecks role in each transaction.
create function public.operations_console(p_actor uuid,p_action text,p_target uuid default null,p_revision int default null,p_response text default null,p_checks jsonb default null,p_offset int default 0) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare r text; result jsonb; n int; current_review public.deletion_reviews%rowtype;
begin
 select role into r from public.operations_admins where user_id=p_actor;
 if r is null then return null; end if;
 if p_action='access' then return jsonb_build_object('role',r);end if;
 if p_offset is null or p_offset<0 or p_offset>10000 then return null;end if;
 if p_action='overview' then
  if r<>'owner' then return null;end if;
  select jsonb_build_object('profiles',(select count(*) from public.profiles),'open_tickets',(select count(*) from public.support_tickets where status='open'),'deletion_pending',(select count(*) from public.account_deletion_requests where status='pending'),'deletion_reviewing',(select count(*) from public.account_deletion_requests where status='reviewing'),'old_closed_tickets',(select count(*) from public.support_tickets where status='closed' and updated_at<now()-interval '90 days'),'old_audit_entries',(select count(*) from public.operations_audit where created_at<now()-interval '365 days')) into result;
  insert into public.operations_audit(actor,action) values(p_actor,'view_overview');return result;
 elsif p_action='customers' then
  if r not in ('owner','billing') then return null;end if;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (select p.id,p.created_at,s.plan,s.status,s.period_end,s.cancel_at_end from public.profiles p left join public.billing_subscriptions s on s.user_id=p.id and s.environment='live' order by p.created_at desc,p.id limit 50 offset p_offset)x;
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

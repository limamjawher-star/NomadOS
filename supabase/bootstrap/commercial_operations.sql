-- Additive event ledger. Trusted server only. No checkout or automatic linking.
create table public.billing_event_receipts(
 environment text not null check(environment in ('sandbox','live')),
 event_id text not null check(event_id ~ '^evt_[a-z0-9]{26}$'),
 fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'),
 occurred_at timestamptz not null,
 outcome text not null default 'unlinked' check(outcome in ('unlinked','applied','stale')),
 received_at timestamptz not null default now(),
 primary key(environment,event_id)
);
alter table public.billing_event_receipts enable row level security;
revoke all on public.billing_event_receipts from public,anon,authenticated;
grant select,insert,update(outcome) on public.billing_event_receipts to service_role;
create function public.record_billing_event(p_environment text,p_event text,p_fingerprint text,p_customer text,p_subscription text,p_plan text,p_status text,p_end timestamptz,p_cancel boolean,p_occurred timestamptz) returns text
language plpgsql security invoker set search_path='' as $$
declare receipt public.billing_event_receipts%rowtype; prior timestamptz;
begin
 if p_occurred is null or p_occurred>clock_timestamp()+interval '5 minutes' then return 'invalid'; end if;
 insert into public.billing_event_receipts(environment,event_id,fingerprint,occurred_at) values(p_environment,p_event,p_fingerprint,p_occurred) on conflict do nothing;
 select * into receipt from public.billing_event_receipts where environment=p_environment and event_id=p_event for update;
 if receipt.fingerprint<>p_fingerprint then return 'mismatch'; end if;
 if receipt.outcome in ('applied','stale') then return 'duplicate'; end if;
 select provider_updated_at into prior from public.billing_subscriptions where environment=p_environment and customer_id=p_customer and subscription_id=p_subscription for update;
 if not found then return 'unlinked'; end if;
 if prior is not null and prior>=p_occurred then
   update public.billing_event_receipts set outcome='stale' where environment=p_environment and event_id=p_event;return 'stale';
 end if;
 if not public.apply_billing_snapshot(p_environment,p_customer,p_subscription,p_plan,p_status,p_end,p_cancel,p_occurred) then return 'unlinked'; end if;
 update public.billing_event_receipts set outcome='applied' where environment=p_environment and event_id=p_event;return 'applied';
end $$;
revoke all on function public.record_billing_event(text,text,text,text,text,text,text,timestamptz,boolean,timestamptz) from public,anon,authenticated;
grant execute on function public.record_billing_event(text,text,text,text,text,text,text,timestamptz,boolean,timestamptz) to service_role;
grant select on public.account_deletion_requests to service_role;
create or replace function public.billing_metrics(p_admin uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if not exists(select 1 from public.billing_admins where user_id=p_admin) then return null; end if;
 select jsonb_build_object('monthly',count(*) filter(where plan='monthly'),'yearly',count(*) filter(where plan='yearly'),'scheduled_cancellations',count(*) filter(where cancel_at_end),'gross_mrr_usd',round(coalesce(sum(case when plan='monthly' then 4.99 else 39.99/12 end),0),2))
 into result from public.billing_subscriptions where environment='live' and status='active' and period_end>now() and provider_updated_at is not null;
 return result || jsonb_build_object(
 'past_due',(select count(*) from public.billing_subscriptions where environment='live' and status='past_due'),
 'unlinked_events',(select count(*) from public.billing_event_receipts where environment='live' and outcome='unlinked'),
 'deletion_pending',(select count(*) from public.account_deletion_requests where status='pending'),
 'deletion_reviewing',(select count(*) from public.account_deletion_requests where status='reviewing'));
end $$;

-- One sandbox checkout per explicitly authorized test administrator.
-- Ambiguous external writes are never retried automatically.
create table public.sandbox_checkout_intents (
 user_id uuid primary key references auth.users(id) on delete cascade,
 intent_id uuid not null unique default gen_random_uuid(),
 plan text not null check(plan in ('monthly','yearly')),
 price_id text not null check(price_id ~ '^pri_[a-z0-9]{26}$'),
 state text not null default 'creating' check(state in ('creating','ready','linked','canceled')),
 transaction_id text unique check(transaction_id ~ '^txn_[a-z0-9]{26}$'),
 created_at timestamptz not null default now(),
 refund_state text not null default 'none' check(refund_state in ('none','requesting','pending_approval','approved','rejected')),
 adjustment_id text unique check(adjustment_id ~ '^adj_[a-z0-9]{26}$')
);
alter table public.sandbox_checkout_intents enable row level security;
revoke all on public.sandbox_checkout_intents from public,anon,authenticated;
grant select,insert,update(state,transaction_id,refund_state,adjustment_id) on public.sandbox_checkout_intents to service_role;
create function public.provision_sandbox_subscription(p_user uuid,p_intent uuid,p_transaction text,p_customer text,p_subscription text,p_plan text,p_status text,p_end timestamptz,p_cancel boolean,p_updated timestamptz) returns boolean
language plpgsql security invoker set search_path='' as $$
declare i public.sandbox_checkout_intents%rowtype; n int;
begin
 if not exists(select 1 from public.billing_admins where user_id=p_user) then return false;end if;
 select * into i from public.sandbox_checkout_intents where user_id=p_user and intent_id=p_intent and transaction_id=p_transaction for update;
 if not found or i.state not in ('ready','linked') or i.plan<>p_plan or p_status not in ('active','trialing','past_due','paused','canceled') or p_updated is null or p_updated>clock_timestamp()+interval '5 minutes' then return false;end if;
 if p_status='active' and p_end is null then return false;end if;
 insert into public.billing_subscriptions(user_id,environment,customer_id,subscription_id,plan,status,period_end,cancel_at_end,provider_updated_at)
 values(p_user,'sandbox',p_customer,p_subscription,p_plan,p_status,p_end,p_cancel,p_updated)
 on conflict(user_id,environment) do update set status=excluded.status,period_end=excluded.period_end,cancel_at_end=excluded.cancel_at_end,provider_updated_at=excluded.provider_updated_at
 where billing_subscriptions.customer_id=excluded.customer_id and billing_subscriptions.subscription_id=excluded.subscription_id and billing_subscriptions.plan=excluded.plan and (billing_subscriptions.provider_updated_at is null or billing_subscriptions.provider_updated_at<=excluded.provider_updated_at);
 get diagnostics n=row_count;
 if n=0 then return false;end if;
 update public.sandbox_checkout_intents set state='linked' where user_id=p_user;
 return true;
end $$;
revoke all on function public.provision_sandbox_subscription(uuid,uuid,text,text,text,text,text,timestamptz,boolean,timestamptz) from public,anon,authenticated;
grant execute on function public.provision_sandbox_subscription(uuid,uuid,text,text,text,text,text,timestamptz,boolean,timestamptz) to service_role;

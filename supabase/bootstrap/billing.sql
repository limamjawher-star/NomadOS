-- Provider-linked subscription state only. No customer can grant access.
create table public.billing_subscriptions (
 user_id uuid not null references auth.users(id) on delete cascade,
 environment text not null check(environment in ('sandbox','live')),
 customer_id text not null check(customer_id ~ '^ctm_[a-z0-9]{26}$'),
 subscription_id text not null check(subscription_id ~ '^sub_[a-z0-9]{26}$'),
 plan text not null check(plan in ('monthly','yearly')),
 status text not null check(status in ('unverified','active','trialing','past_due','paused','canceled')),
 period_end timestamptz,
 cancel_at_end boolean not null default false,
 provider_updated_at timestamptz,
 primary key(user_id,environment),
 unique(environment,customer_id),unique(environment,subscription_id),
 check(status='unverified' or provider_updated_at is not null)
);
alter table public.billing_subscriptions enable row level security;
revoke all on public.billing_subscriptions from public,anon,authenticated;
grant select,insert,update on public.billing_subscriptions to service_role;
create table public.billing_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.billing_admins enable row level security;
revoke all on public.billing_admins from public,anon,authenticated;
grant select on public.billing_admins to service_role;
create function public.has_live_pro(p_user uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.billing_subscriptions where user_id=p_user and environment='live' and status='active' and period_end>now() and provider_updated_at is not null)
$$;
revoke all on function public.has_live_pro(uuid) from public,anon,authenticated;
grant execute on function public.has_live_pro(uuid) to service_role;
create function public.reserve_pro_ai_request(p_user uuid) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if not public.has_live_pro(p_user) then return false; end if;
 return public.reserve_ai_request(p_user);
end $$;
revoke all on function public.reserve_pro_ai_request(uuid) from public,anon,authenticated;
grant execute on function public.reserve_pro_ai_request(uuid) to service_role;
-- Only the trusted provider adapter may update a pre-linked subscription.
create function public.apply_billing_snapshot(p_environment text,p_customer text,p_subscription text,p_plan text,p_status text,p_end timestamptz,p_cancel boolean,p_occurred timestamptz) returns boolean
language plpgsql security invoker set search_path='' as $$
declare n int;
begin
 if p_occurred is null or p_occurred>clock_timestamp()+interval '5 minutes' then return false; end if;
 update public.billing_subscriptions set plan=p_plan,status=p_status,period_end=p_end,cancel_at_end=p_cancel,provider_updated_at=p_occurred
 where environment=p_environment and customer_id=p_customer and subscription_id=p_subscription and (provider_updated_at is null or provider_updated_at<p_occurred);
 get diagnostics n=row_count;
 return n=1;
end $$;
revoke all on function public.apply_billing_snapshot(text,text,text,text,text,timestamptz,boolean,timestamptz) from public,anon,authenticated;
grant execute on function public.apply_billing_snapshot(text,text,text,text,text,timestamptz,boolean,timestamptz) to service_role;
create function public.billing_metrics(p_admin uuid) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if not exists(select 1 from public.billing_admins where user_id=p_admin) then return null; end if;
 select jsonb_build_object('monthly',count(*) filter(where plan='monthly'),'yearly',count(*) filter(where plan='yearly'),'scheduled_cancellations',count(*) filter(where cancel_at_end),'gross_mrr_usd',round(coalesce(sum(case when plan='monthly' then 4.99 else 39.99/12 end),0),2))
 into result from public.billing_subscriptions where environment='live' and status='active' and period_end>now() and provider_updated_at is not null;
 return result;
end $$;
revoke all on function public.billing_metrics(uuid) from public,anon,authenticated;
grant execute on function public.billing_metrics(uuid) to service_role;

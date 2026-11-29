\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
insert into public.billing_admins values ('00000000-0000-4000-8000-000000000001');
insert into public.billing_subscriptions(user_id,environment,customer_id,subscription_id,plan,status) values
 ('00000000-0000-4000-8000-000000000001','live','ctm_00000000000000000000000001','sub_00000000000000000000000001','monthly','unverified'),
 ('00000000-0000-4000-8000-000000000002','sandbox','ctm_00000000000000000000000002','sub_00000000000000000000000002','yearly','unverified');
set local role authenticated;
do $$ begin
 begin perform 1 from public.billing_subscriptions; raise exception 'client billing read'; exception when insufficient_privilege then null; end;
 begin update public.billing_subscriptions set status='active'; raise exception 'client grant'; exception when insufficient_privilege then null; end;
 begin perform public.has_live_pro('00000000-0000-4000-8000-000000000001'); raise exception 'client entitlement RPC'; exception when insufficient_privilege then null; end;
 begin perform public.billing_metrics('00000000-0000-4000-8000-000000000001'); raise exception 'client metrics RPC'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$ declare a uuid:='00000000-0000-4000-8000-000000000001'; b uuid:='00000000-0000-4000-8000-000000000002'; begin
 if public.has_live_pro(a) or public.reserve_pro_ai_request(a) then raise exception 'unverified entitlement'; end if;
 if not public.apply_billing_snapshot('live','ctm_00000000000000000000000001','sub_00000000000000000000000001','monthly','active',now()+interval '1 month',true,now()) then raise exception 'snapshot rejected'; end if;
 if not public.has_live_pro(a) then raise exception 'active entitlement denied'; end if;
 if public.apply_billing_snapshot('live','ctm_00000000000000000000000001','sub_00000000000000000000000001','monthly','canceled',null,false,now()-interval '1 day') then raise exception 'stale event applied'; end if;
 if public.apply_billing_snapshot('live','ctm_00000000000000000000000002','sub_00000000000000000000000001','monthly','active',now()+interval '1 month',false,now()) then raise exception 'wrong customer'; end if;
 if not public.apply_billing_snapshot('sandbox','ctm_00000000000000000000000002','sub_00000000000000000000000002','yearly','active',now()+interval '1 year',false,now()) then raise exception 'sandbox snapshot failed'; end if;
 if public.has_live_pro(b) then raise exception 'sandbox unlocked live'; end if;
 if public.billing_metrics(b) is not null then raise exception 'nonadmin metrics'; end if;
 if (public.billing_metrics(a)->>'gross_mrr_usd')::numeric<>4.99 then raise exception 'incorrect MRR'; end if;
 if not public.apply_billing_snapshot('live','ctm_00000000000000000000000001','sub_00000000000000000000000001','monthly','canceled',null,false,now()+interval '1 second') then raise exception 'cancel failed'; end if;
 if public.has_live_pro(a) then raise exception 'canceled entitlement'; end if;
end $$;
rollback;

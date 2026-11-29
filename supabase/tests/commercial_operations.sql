\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
insert into public.billing_admins values ('00000000-0000-4000-8000-000000000001');
insert into public.account_deletion_requests(user_id) values ('00000000-0000-4000-8000-000000000002');
set local role authenticated;
do $$ begin
 begin perform 1 from public.billing_event_receipts;raise exception 'client event read';exception when insufficient_privilege then null;end;
 begin perform public.record_billing_event('live','evt_'||repeat('a',26),repeat('a',64),'ctm_'||repeat('b',26),'sub_'||repeat('c',26),'monthly','active',now()+interval '1 month',false,now());raise exception 'client event write';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role service_role;
do $$ declare a uuid:='00000000-0000-4000-8000-000000000001';b uuid:='00000000-0000-4000-8000-000000000002';ct text:='ctm_'||repeat('b',26);su text:='sub_'||repeat('c',26);evt text:='evt_'||repeat('a',26);h text:=repeat('a',64);t timestamptz:=now();begin
 if public.record_billing_event('live',evt,h,ct,su,'monthly','active',t+interval '1 month',false,t)<>'unlinked' then raise exception 'missing mapping not retained';end if;
 if (public.billing_metrics(a)->>'unlinked_events')::int<>1 then raise exception 'unlinked metric';end if;
 insert into public.billing_subscriptions(user_id,environment,customer_id,subscription_id,plan,status) values(a,'live',ct,su,'monthly','unverified');
 if public.record_billing_event('live',evt,h,ct,su,'monthly','active',t+interval '1 month',false,t)<>'applied' then raise exception 'linked retry not applied';end if;
 if public.record_billing_event('live',evt,h,ct,su,'monthly','active',t+interval '1 month',false,t)<>'duplicate' then raise exception 'duplicate not acknowledged';end if;
 if public.record_billing_event('live',evt,repeat('b',64),ct,su,'monthly','active',t+interval '1 month',false,t)<>'mismatch' then raise exception 'fingerprint mismatch';end if;
 if public.record_billing_event('live','evt_'||repeat('d',26),h,ct,su,'monthly','canceled',null,false,t-interval '1 second')<>'stale' then raise exception 'stale event accepted';end if;
 if not public.has_live_pro(a) then raise exception 'active entitlement lost';end if;
 if (public.billing_metrics(a)->>'deletion_pending')::int<>1 then raise exception 'deletion metric';end if;
 if public.billing_metrics(b) is not null then raise exception 'nonadmin metrics';end if;
end $$;
rollback;

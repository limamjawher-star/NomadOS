\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
insert into public.billing_admins values ('00000000-0000-4000-8000-000000000001');
set local role authenticated;
do $$ begin
 begin perform 1 from public.sandbox_checkout_intents;raise exception 'client checkout read';exception when insufficient_privilege then null;end;
 begin insert into public.sandbox_checkout_intents(user_id,plan,price_id) values('00000000-0000-4000-8000-000000000001','monthly','pri_'||repeat('p',26));raise exception 'client checkout insert';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role service_role;
do $$ declare a uuid:='00000000-0000-4000-8000-000000000001';b uuid:='00000000-0000-4000-8000-000000000002';i uuid;tx text:='txn_'||repeat('t',26);ct text:='ctm_'||repeat('c',26);su text:='sub_'||repeat('s',26);t timestamptz:=now();begin
 insert into public.sandbox_checkout_intents(user_id,plan,price_id,state,transaction_id) values(a,'monthly','pri_'||repeat('p',26),'ready',tx) returning intent_id into i;
 if public.provision_sandbox_subscription(b,i,tx,ct,su,'monthly','active',t+interval '1 month',false,t) then raise exception 'foreign provisioning';end if;
 if public.provision_sandbox_subscription(a,i,'txn_'||repeat('x',26),ct,su,'monthly','active',t+interval '1 month',false,t) then raise exception 'unbound transaction';end if;
 if public.provision_sandbox_subscription(a,i,tx,ct,su,'yearly','active',t+interval '1 month',false,t) then raise exception 'wrong plan';end if;
 if not public.provision_sandbox_subscription(a,i,tx,ct,su,'monthly','active',t+interval '1 month',false,t) then raise exception 'provision failed';end if;
 if public.has_live_pro(a) then raise exception 'sandbox unlocked live';end if;
 if public.provision_sandbox_subscription(a,i,tx,ct,'sub_'||repeat('x',26),'monthly','active',t+interval '1 month',false,t) then raise exception 'subscription reassignment';end if;
 if not public.provision_sandbox_subscription(a,i,tx,ct,su,'monthly','canceled',null,false,t+interval '1 second') then raise exception 'cancel sync failed';end if;
 if public.provision_sandbox_subscription(a,i,tx,ct,su,'monthly','active',t+interval '1 month',false,t) then raise exception 'stale state';end if;
end $$;
rollback;

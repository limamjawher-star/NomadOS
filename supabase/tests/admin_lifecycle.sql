\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003');
insert into public.operations_admins values ('00000000-0000-4000-8000-000000000001','owner'),('00000000-0000-4000-8000-000000000003','support');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
insert into public.support_tickets(user_id,category,subject,message) values('00000000-0000-4000-8000-000000000002','technical','Fixture subject','Fixture message for testing');
insert into public.account_deletion_requests(user_id) values('00000000-0000-4000-8000-000000000002');
do $$ begin
 if (select count(*) from public.support_tickets)<>1 then raise exception 'owner read';end if;
 begin update public.support_tickets set status='closed';raise exception 'client close';exception when insufficient_privilege then null;end;
 begin perform public.operations_console('00000000-0000-4000-8000-000000000001','overview');raise exception 'client RPC';exception when insufficient_privilege then null;end;
 begin insert into public.support_tickets(user_id,category,subject,message) values('00000000-0000-4000-8000-000000000002','technical','Fixture subject','Fixture second message');raise exception 'daily quota';exception when unique_violation then null;end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select count(*) from public.support_tickets)<>0 then raise exception 'foreign read';end if;
 begin insert into public.support_tickets(user_id,category,subject,message) values('00000000-0000-4000-8000-000000000001','technical','Fixture subject','Fixture message for testing');raise exception 'foreign insert';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role service_role;
do $$ declare a uuid:='00000000-0000-4000-8000-000000000001';b uuid:='00000000-0000-4000-8000-000000000002';s uuid:='00000000-0000-4000-8000-000000000003';t uuid; checks jsonb:='{"identity_checked":true,"export_offered":true,"billing_checked":true,"retention_checked":true,"storage_plan_checked":true,"session_plan_checked":true}';begin
 select id into t from public.support_tickets where user_id=b;
 if public.operations_console(b,'overview') is not null or public.operations_console(s,'privacy') is not null or public.operations_console(s,'billing') is not null then raise exception 'role escalation';end if;
 if public.operations_console(s,'ticket_reply',t,1,'Test response') is null then raise exception 'reply failed';end if;
 if public.operations_console(s,'ticket_close',t,1,'Stale response') is not null then raise exception 'stale update';end if;
 if public.operations_console(s,'ticket_close',t,2,'Closed response') is null then raise exception 'close failed';end if;
 if public.operations_console(a,'deletion_claim',b) is null then raise exception 'claim failed';end if;
 if public.operations_console(a,'deletion_claim',b) is not null then raise exception 'duplicate claim';end if;
 if public.operations_console(a,'deletion_review',b,1,null,checks) is null then raise exception 'review failed';end if;
 if public.operations_console(a,'deletion_release',b,1) is not null then raise exception 'stale release';end if;
 if public.operations_console(a,'deletion_release',b,2) is null then raise exception 'release failed';end if;
 if (select status from public.account_deletion_requests where user_id=b)<>'pending' then raise exception 'request release state';end if;
 if (select count(*) from public.operations_audit)<>5 then raise exception 'audit count';end if;
 begin delete from public.operations_audit;raise exception 'audit delete';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role anon;
do $$ begin begin perform 1 from public.support_tickets;raise exception 'anon read';exception when insufficient_privilege then null;end;end $$;
rollback;

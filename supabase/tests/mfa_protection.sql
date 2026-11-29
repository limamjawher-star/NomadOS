\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
insert into auth.mfa_factors values ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','verified');
insert into public.account_deletion_requests(user_id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.aal','aal1',true);
do $$ declare n int;begin
 if public.nomados_mfa_session_allowed() then raise exception 'aal1 allowed for enrolled account';end if;
 if (select count(*) from public.account_deletion_requests)<>0 then raise exception 'aal1 read';end if;
 delete from public.account_deletion_requests;get diagnostics n=row_count;if n<>0 then raise exception 'aal1 deletion';end if;
 begin perform 1 from auth.mfa_factors;raise exception 'client factor table read';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.aal','aal2',true);
do $$ begin
 if not public.nomados_mfa_session_allowed() or (select count(*) from public.account_deletion_requests)<>1 then raise exception 'aal2 access failed';end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claim.aal','aal1',true);
do $$ begin
 if not public.nomados_mfa_session_allowed() or (select count(*) from public.account_deletion_requests)<>1 then raise exception 'unenrolled user locked out';end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.nomados_mfa_session_allowed();raise exception 'anon RPC';exception when insufficient_privilege then null;end;
end $$;
rollback;

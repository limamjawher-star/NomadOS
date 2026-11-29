\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.account_deletion_requests(user_id) values ('00000000-0000-4000-8000-000000000001');
do $$ begin
 if (select count(*) from public.account_deletion_requests)<>1 then raise exception 'owner request missing'; end if;
 begin update public.account_deletion_requests set status='reviewing'; raise exception 'client can change status'; exception when insufficient_privilege then null; end;
 begin insert into public.account_deletion_requests(user_id) values ('00000000-0000-4000-8000-000000000002'); raise exception 'foreign request accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ declare n int; begin
 if (select count(*) from public.account_deletion_requests)<>0 then raise exception 'foreign read'; end if;
 delete from public.account_deletion_requests; get diagnostics n=row_count; if n<>0 then raise exception 'foreign cancellation'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ declare n int; begin
 delete from public.account_deletion_requests; get diagnostics n=row_count; if n<>1 then raise exception 'own cancellation failed'; end if;
end $$;
reset role;
insert into public.account_deletion_requests(user_id,status) values ('00000000-0000-4000-8000-000000000001','reviewing');
set local role authenticated;
do $$ declare n int; begin
 delete from public.account_deletion_requests; get diagnostics n=row_count; if n<>0 then raise exception 'reviewing request canceled'; end if;
end $$;
reset role;
set local role anon;
do $$ begin begin perform 1 from public.account_deletion_requests; raise exception 'anonymous read'; exception when insufficient_privilege then null; end; end $$;
rollback;

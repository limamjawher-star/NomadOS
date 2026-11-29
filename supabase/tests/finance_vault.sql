\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.finance_settings(user_id,monthly_budget) values ('00000000-0000-4000-8000-000000000001',1000);
insert into public.vault_documents(id,user_id,label,category,mime_type,size_bytes) values ('00000000-0000-4000-8000-000000000099','00000000-0000-4000-8000-000000000001','Test','other','application/pdf',100);
do $$ declare n int; begin
 if (select count(*) from public.finance_settings)<>1 or (select count(*) from public.vault_documents)<>1 then raise exception 'owner read failed'; end if;
 update public.finance_settings set monthly_budget=2000,revision=2 where revision=1;
 get diagnostics n=row_count; if n<>1 then raise exception 'revision update failed'; end if;
 update public.finance_settings set monthly_budget=3000,revision=2 where revision=1;
 get diagnostics n=row_count; if n<>0 then raise exception 'stale revision applied'; end if;
 begin update public.finance_settings set reserve_percent=101,revision=3; raise exception 'invalid reserve'; exception when check_violation then null; end;
 begin update public.finance_settings set recurring='{}',revision=3; raise exception 'invalid recurring'; exception when check_violation then null; end;
 begin update public.vault_documents set user_id='00000000-0000-4000-8000-000000000002'; raise exception 'ownership transfer'; exception when insufficient_privilege then null; end;
 begin insert into public.vault_documents(id,user_id,label,category,mime_type,size_bytes) values (gen_random_uuid(),'00000000-0000-4000-8000-000000000001','Invalid','other','text/html',1); raise exception 'invalid MIME'; exception when check_violation then null; end;
 update public.vault_documents set status='ready'; get diagnostics n=row_count; if n<>1 then raise exception 'status update failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ declare n int; begin
 if (select count(*) from public.finance_settings)<>0 or (select count(*) from public.vault_documents)<>0 then raise exception 'foreign read'; end if;
 update public.finance_settings set revision=3; get diagnostics n=row_count; if n<>0 then raise exception 'foreign update'; end if;
 delete from public.vault_documents; get diagnostics n=row_count; if n<>0 then raise exception 'foreign deletion'; end if;
 begin insert into public.vault_documents(id,user_id,label,category,mime_type,size_bytes) values (gen_random_uuid(),'00000000-0000-4000-8000-000000000001','Foreign','other','application/pdf',1); raise exception 'foreign insert'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform 1 from public.finance_settings; raise exception 'anon finance read'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.vault_documents; raise exception 'anon vault read'; exception when insufficient_privilege then null; end;
end $$;
rollback;

\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.reminder_settings(user_id) values ('00000000-0000-4000-8000-000000000001');
do $$ declare n int; begin
 if (select count(*) from public.reminder_settings)<>1 then raise exception 'owner read failed'; end if;
 update public.reminder_settings set lead_days=14,revision=2 where revision=1;
 get diagnostics n=row_count; if n<>1 then raise exception 'revision update failed'; end if;
 update public.reminder_settings set lead_days=7,revision=2 where revision=1;
 get diagnostics n=row_count; if n<>0 then raise exception 'stale update applied'; end if;
 begin update public.reminder_settings set lead_days=3,revision=3; raise exception 'invalid lead accepted'; exception when check_violation then null; end;
 begin update public.reminder_settings set deadlines='{}',revision=3; raise exception 'invalid deadlines accepted'; exception when check_violation then null; end;
 begin update public.reminder_settings set user_id='00000000-0000-4000-8000-000000000002'; raise exception 'owner change accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ declare n int; begin
 if (select count(*) from public.reminder_settings)<>0 then raise exception 'foreign read'; end if;
 update public.reminder_settings set revision=3; get diagnostics n=row_count; if n<>0 then raise exception 'foreign update'; end if;
 begin insert into public.reminder_settings(user_id) values ('00000000-0000-4000-8000-000000000001'); raise exception 'foreign insert'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin begin perform 1 from public.reminder_settings; raise exception 'anon read'; exception when insufficient_privilege then null; end; end $$;
rollback;

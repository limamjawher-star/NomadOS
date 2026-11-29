\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.relocation_plans(user_id,country_code,city,move_date,purpose,housing_status) values ('00000000-0000-4000-8000-000000000001','DE','Berlin','2027-01-01','work','searching');
do $$ declare n int; begin
 if (select count(*) from public.relocation_plans)<>1 then raise exception 'owner read failed'; end if;
 update public.relocation_plans set city='Hamburg',revision=2 where revision=1;
 get diagnostics n=row_count; if n<>1 then raise exception 'revision write failed'; end if;
 update public.relocation_plans set city='Stale',revision=2 where revision=1;
 get diagnostics n=row_count; if n<>0 then raise exception 'stale write applied'; end if;
 begin update public.relocation_plans set city='Bad',revision=2; raise exception 'revision check failed'; exception when check_violation then null; end;
 begin update public.relocation_plans set monthly_rent=-1,revision=3; raise exception 'negative rent accepted'; exception when check_violation then null; end;
 begin update public.relocation_plans set tasks='{}',revision=3; raise exception 'invalid tasks accepted'; exception when check_violation then null; end;
 begin update public.relocation_plans set user_id='00000000-0000-4000-8000-000000000002',revision=3; raise exception 'owner reassignment accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ declare n int; begin
 if (select count(*) from public.relocation_plans)<>0 then raise exception 'foreign read'; end if;
 update public.relocation_plans set city='Foreign',revision=3; get diagnostics n=row_count; if n<>0 then raise exception 'foreign update'; end if;
 begin insert into public.relocation_plans(user_id,country_code,city,move_date,purpose,housing_status) values ('00000000-0000-4000-8000-000000000001','FR','Paris','2027-01-01','work','secured'); raise exception 'foreign insert accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform 1 from public.relocation_plans; raise exception 'anonymous read accepted'; exception when insufficient_privilege then null; end;
end $$;
rollback;

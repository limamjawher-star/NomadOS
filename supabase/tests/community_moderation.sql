begin;
insert into auth.users(id) values ('91000000-0000-4000-8000-000000000001'),('91000000-0000-4000-8000-000000000002'),('91000000-0000-4000-8000-000000000003'),('91000000-0000-4000-8000-000000000004');
insert into public.operations_admins(user_id,role) values ('91000000-0000-4000-8000-000000000001','support'),('91000000-0000-4000-8000-000000000004','billing');
insert into public.community_events(id,host_id,host_name,title,city,country_code,venue,event_date,event_time,category) values ('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000002','Fixture host','Fixture event','Tunis','TN','Test only',current_date+7,'12:00','Coworking');
insert into public.community_profiles(user_id,display_name,is_discoverable) values ('91000000-0000-4000-8000-000000000002','Fixture member',true);
insert into public.community_reports(id,reporter_id,target_type,target_id,reason) values
('93000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000003','event','92000000-0000-4000-8000-000000000001','unsafe'),
('93000000-0000-4000-8000-000000000002','91000000-0000-4000-8000-000000000003','profile','91000000-0000-4000-8000-000000000002','spam'),
('93000000-0000-4000-8000-000000000003','91000000-0000-4000-8000-000000000002','profile','91000000-0000-4000-8000-000000000003','other');
set local role authenticated;
do $$ begin
 if has_function_privilege('authenticated','public.community_moderation_console(uuid,text,uuid,int)','EXECUTE') or has_function_privilege('anon','public.community_moderation_console(uuid,text,uuid,int)','EXECUTE') then raise exception 'Client RPC exposed';end if;
end $$;
reset role;
set local role service_role;
do $$ declare s uuid:='91000000-0000-4000-8000-000000000001'; b uuid:='91000000-0000-4000-8000-000000000004'; u uuid:='91000000-0000-4000-8000-000000000003'; report uuid:='93000000-0000-4000-8000-000000000001'; result jsonb; begin
 if public.community_moderation_console(b,'community_reports') is not null or public.community_moderation_console(u,'community_reports') is not null then raise exception 'Unauthorized report read';end if;
 result:=public.community_moderation_console(s,'community_reports');
 if jsonb_array_length(result)<>3 or (result->0) ? 'reporter_id' then raise exception 'Queue or identity redaction failed';end if;
 if public.community_moderation_console(s,'moderation_private',report) is not null then raise exception 'Wrong target type accepted';end if;
 if public.community_moderation_console(s,'moderation_cancel',report) is null then raise exception 'Cancel failed';end if;
 if public.community_moderation_console(s,'moderation_cancel',report) is not null then raise exception 'Repeated decision accepted';end if;
 if public.community_moderation_console(s,'moderation_private','93000000-0000-4000-8000-000000000002') is null then raise exception 'Profile privacy action failed';end if;
 if public.community_moderation_console(s,'moderation_dismiss','93000000-0000-4000-8000-000000000003') is null then raise exception 'Dismiss failed';end if;
 if (select status from public.community_events where id='92000000-0000-4000-8000-000000000001')<>'cancelled' then raise exception 'Event not cancelled';end if;
 if (select is_discoverable from public.community_profiles where user_id='91000000-0000-4000-8000-000000000002') then raise exception 'Profile not private';end if;
 if (select count(*) from public.operations_audit where actor=s and action in ('view_community_reports','moderation_cancel','moderation_private','moderation_dismiss'))<>4 then raise exception 'Audit missing';end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claim.aal','aal1',true);
do $$ begin
 begin update public.community_events set status='active' where id='92000000-0000-4000-8000-000000000001';raise exception 'Cancelled event reopened';exception when check_violation then null;end;
 if exists(select 1 from public.community_reports where id='93000000-0000-4000-8000-000000000001') then raise exception 'Reporter privacy breached';end if;
end $$;
reset role;
rollback;

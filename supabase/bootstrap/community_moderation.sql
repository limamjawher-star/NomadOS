-- Service-only Community report moderation. Existing owner/support roles; no role provisioning.
begin;
grant select on public.community_reports to service_role;
grant update(status) on public.community_reports to service_role;
grant select on public.community_events,public.community_profiles to service_role;
grant update(status) on public.community_events to service_role;
grant update(is_discoverable) on public.community_profiles to service_role;
alter table public.operations_audit drop constraint if exists operations_audit_action_check;
alter table public.operations_audit add constraint operations_audit_action_check check(action in ('view_customers','view_billing','view_support','view_privacy','view_audit','view_overview','ticket_reply','ticket_close','deletion_claim','deletion_review','deletion_release','view_community_reports','moderation_review','moderation_dismiss','moderation_cancel','moderation_private'));

-- Cancelled events cannot be reopened by a direct API call.
create or replace function nomados_private.prevent_community_event_reopen()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.status='cancelled' and new.status is distinct from old.status then
  raise exception 'Cancelled meetups cannot be reopened' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function nomados_private.prevent_community_event_reopen() from public,anon,authenticated;
drop trigger if exists prevent_community_event_reopen on public.community_events;
create trigger prevent_community_event_reopen before update on public.community_events
for each row execute function nomados_private.prevent_community_event_reopen();

create or replace function public.community_moderation_console(p_actor uuid,p_action text,p_target uuid default null,p_offset int default 0)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare actor_role text; report public.community_reports%rowtype; result jsonb; n int;
begin
 select role into actor_role from public.operations_admins where user_id=p_actor;
 if actor_role is null or actor_role not in ('owner','support') then return null;end if;
 if p_action='community_reports' then
  if p_target is not null or p_offset is null or p_offset<0 or p_offset>10000 then return null;end if;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
   select r.id,r.target_type,r.target_id,r.reason,r.details,r.status,r.created_at,
    case when r.target_type='event' then e.title else p.display_name end as target_label,
    case when r.target_type='event' then e.status else case when p.user_id is null then null when p.is_discoverable then 'visible' else 'private' end end as target_state
   from public.community_reports r
   left join public.community_events e on r.target_type='event' and e.id=r.target_id
   left join public.community_profiles p on r.target_type='profile' and p.user_id=r.target_id
   order by (r.status='open') desc,r.created_at desc,r.id limit 50 offset p_offset
  ) x;
  insert into public.operations_audit(actor,action) values(p_actor,'view_community_reports');
  return result;
 end if;
 if p_action not in ('moderation_review','moderation_dismiss','moderation_cancel','moderation_private') or p_target is null then return null;end if;
 select * into report from public.community_reports where id=p_target and status='open' for update;
 if not found or report.reporter_id=p_actor then return null;end if;
 if p_action='moderation_cancel' then
  if report.target_type<>'event' then return null;end if;
  update public.community_events set status='cancelled' where id=report.target_id;
  get diagnostics n=row_count;if n<>1 then return null;end if;
 elsif p_action='moderation_private' then
  if report.target_type<>'profile' then return null;end if;
  update public.community_profiles set is_discoverable=false where user_id=report.target_id;
  get diagnostics n=row_count;if n<>1 then return null;end if;
 end if;
 update public.community_reports set status=case when p_action='moderation_dismiss' then 'dismissed' else 'reviewed' end where id=report.id;
 insert into public.operations_audit(actor,action,target) values(p_actor,p_action,report.id);
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.community_moderation_console(uuid,text,uuid,int) from public,anon,authenticated;
grant execute on function public.community_moderation_console(uuid,text,uuid,int) to service_role;
commit;

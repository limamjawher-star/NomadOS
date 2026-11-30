-- Additive Community schema: opt-in member directory, real meetups/events,
-- capacity-enforced RSVPs, and abuse/safety reports.
-- Zero anonymous access; all tables enforce RLS, opt-in MFA, and ON DELETE CASCADE.
begin;

create table if not exists public.community_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(char_length(trim(display_name)) between 2 and 80),
 home_city text not null default '' check(char_length(home_city) <= 80),
 country_code text not null default '' check(country_code = '' or country_code ~ '^[A-Z]{2}$'),
 bio text not null default '' check(char_length(bio) <= 400),
 skills text[] not null default '{}' check(coalesce(array_length(skills, 1), 0) <= 8),
 is_discoverable boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists community_profiles_discoverable_idx
 on public.community_profiles(is_discoverable, user_id);
alter table public.community_profiles enable row level security;
revoke all on public.community_profiles from public, anon, authenticated;
grant select, insert, update, delete on public.community_profiles to authenticated;
drop policy if exists community_profiles_read on public.community_profiles;
create policy community_profiles_read on public.community_profiles
 for select to authenticated
 using (is_discoverable = true or (select auth.uid()) = user_id);
drop policy if exists community_profiles_insert on public.community_profiles;
create policy community_profiles_insert on public.community_profiles
 for insert to authenticated
 with check ((select auth.uid()) = user_id);
drop policy if exists community_profiles_update on public.community_profiles;
create policy community_profiles_update on public.community_profiles
 for update to authenticated
 using ((select auth.uid()) = user_id)
 with check ((select auth.uid()) = user_id);
drop policy if exists community_profiles_delete on public.community_profiles;
create policy community_profiles_delete on public.community_profiles
 for delete to authenticated
 using ((select auth.uid()) = user_id);
drop policy if exists require_opted_in_mfa on public.community_profiles;
create policy require_opted_in_mfa on public.community_profiles as restrictive
 for all to authenticated
 using ((select nomados_private.mfa_session_allowed()))
 with check ((select nomados_private.mfa_session_allowed()));

create table if not exists public.community_events (
 id uuid primary key default gen_random_uuid(),
 host_id uuid not null references auth.users(id) on delete cascade,
 host_name text not null check(char_length(trim(host_name)) between 2 and 80),
 title text not null check(char_length(trim(title)) between 3 and 120),
 description text not null default '' check(char_length(description) <= 1000),
 city text not null check(char_length(trim(city)) between 2 and 80),
 country_code text not null check(country_code ~ '^[A-Z]{2}$'),
 venue text not null check(char_length(trim(venue)) between 2 and 160),
 event_date date not null,
 event_time text not null check(event_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 category text not null check(category in ('Coworking','Drinks','Dinner','Activity','Workshop','Networking')),
 max_attendees integer check(max_attendees is null or max_attendees between 2 and 500),
 status text not null default 'active' check(status in ('active','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists community_events_date_id_idx
 on public.community_events(event_date, id);
create index if not exists community_events_host_idx
 on public.community_events(host_id);
alter table public.community_events enable row level security;
revoke all on public.community_events from public, anon, authenticated;
grant select, insert, update, delete on public.community_events to authenticated;
drop policy if exists community_events_read on public.community_events;
create policy community_events_read on public.community_events
 for select to authenticated
 using (status = 'active' or (select auth.uid()) = host_id);
drop policy if exists community_events_insert on public.community_events;
create policy community_events_insert on public.community_events
 for insert to authenticated
 with check ((select auth.uid()) = host_id and status = 'active');
drop policy if exists community_events_update on public.community_events;
create policy community_events_update on public.community_events
 for update to authenticated
 using ((select auth.uid()) = host_id)
 with check ((select auth.uid()) = host_id);
drop policy if exists community_events_delete on public.community_events;
create policy community_events_delete on public.community_events
 for delete to authenticated
 using ((select auth.uid()) = host_id);
drop policy if exists require_opted_in_mfa on public.community_events;
create policy require_opted_in_mfa on public.community_events as restrictive
 for all to authenticated
 using ((select nomados_private.mfa_session_allowed()))
 with check ((select nomados_private.mfa_session_allowed()));

create table if not exists public.community_rsvps (
 event_id uuid not null references public.community_events(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'going' check(status in ('going','interested')),
 created_at timestamptz not null default now(),
 primary key (event_id, user_id)
);
create index if not exists community_rsvps_user_idx
 on public.community_rsvps(user_id, event_id);
alter table public.community_rsvps enable row level security;
revoke all on public.community_rsvps from public, anon, authenticated;
grant select, insert, update, delete on public.community_rsvps to authenticated;
drop policy if exists community_rsvps_read on public.community_rsvps;
create policy community_rsvps_read on public.community_rsvps
 for select to authenticated
 using (
  (select auth.uid()) = user_id
  or exists (
   select 1 from public.community_events e
   where e.id = event_id and (e.status = 'active' or e.host_id = (select auth.uid()))
  )
 );
drop policy if exists community_rsvps_insert on public.community_rsvps;
create policy community_rsvps_insert on public.community_rsvps
 for insert to authenticated
 with check ((select auth.uid()) = user_id);
drop policy if exists community_rsvps_update on public.community_rsvps;
create policy community_rsvps_update on public.community_rsvps
 for update to authenticated
 using ((select auth.uid()) = user_id)
 with check ((select auth.uid()) = user_id);
drop policy if exists community_rsvps_delete on public.community_rsvps;
create policy community_rsvps_delete on public.community_rsvps
 for delete to authenticated
 using ((select auth.uid()) = user_id);
drop policy if exists require_opted_in_mfa on public.community_rsvps;
create policy require_opted_in_mfa on public.community_rsvps as restrictive
 for all to authenticated
 using ((select nomados_private.mfa_session_allowed()))
 with check ((select nomados_private.mfa_session_allowed()));

create table if not exists public.community_reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null references auth.users(id) on delete cascade,
 target_type text not null check(target_type in ('event','profile')),
 target_id uuid not null,
 reason text not null check(reason in ('spam','harassment','misleading','unsafe','other')),
 details text not null default '' check(char_length(details) <= 1000),
 status text not null default 'open' check(status in ('open','reviewed','dismissed')),
 created_at timestamptz not null default now(),
 unique (reporter_id, target_type, target_id)
);
alter table public.community_reports enable row level security;
revoke all on public.community_reports from public, anon, authenticated;
grant select, insert on public.community_reports to authenticated;
drop policy if exists community_reports_read_own on public.community_reports;
create policy community_reports_read_own on public.community_reports
 for select to authenticated
 using ((select auth.uid()) = reporter_id);
drop policy if exists community_reports_insert_own on public.community_reports;
create policy community_reports_insert_own on public.community_reports
 for insert to authenticated
 with check ((select auth.uid()) = reporter_id and status = 'open');
drop policy if exists require_opted_in_mfa on public.community_reports;
create policy require_opted_in_mfa on public.community_reports as restrictive
 for all to authenticated
 using ((select nomados_private.mfa_session_allowed()))
 with check ((select nomados_private.mfa_session_allowed()));

-- Immutability & timestamp triggers (SECURITY INVOKER).
create or replace function nomados_private.enforce_community_profile_integrity()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op = 'INSERT' then
  new.created_at = clock_timestamp();
 else
  if new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at then
   raise exception 'Immutable community profile identity' using errcode='23514';
  end if;
 end if;
 new.updated_at = clock_timestamp();
 return new;
end $$;
revoke all on function nomados_private.enforce_community_profile_integrity() from public, anon, authenticated;
drop trigger if exists enforce_community_profile_integrity on public.community_profiles;
create trigger enforce_community_profile_integrity
 before insert or update on public.community_profiles
 for each row execute function nomados_private.enforce_community_profile_integrity();

create or replace function nomados_private.enforce_community_event_integrity()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op = 'INSERT' then
  new.created_at = clock_timestamp();
 else
  if new.id is distinct from old.id or new.host_id is distinct from old.host_id or new.created_at is distinct from old.created_at then
   raise exception 'Immutable community event identity' using errcode='23514';
  end if;
 end if;
 new.updated_at = clock_timestamp();
 return new;
end $$;
revoke all on function nomados_private.enforce_community_event_integrity() from public, anon, authenticated;
drop trigger if exists enforce_community_event_integrity on public.community_events;
create trigger enforce_community_event_integrity
 before insert or update on public.community_events
 for each row execute function nomados_private.enforce_community_event_integrity();

-- Atomic server-side RSVP capacity & active-event enforcement.
-- A narrow private definer trigger is necessary: SELECT FOR UPDATE otherwise
-- applies host-only UPDATE RLS to the event row and blocks ordinary attendees.
-- The trigger checks caller identity and MFA before acquiring the lock; clients
-- cannot execute it directly, and the RSVP table's own RLS remains in force.
create or replace function nomados_private.enforce_community_rsvp_rules()
returns trigger language plpgsql security definer set search_path='' as $$
declare
 ev public.community_events%rowtype;
 current_going integer;
begin
 if (select auth.uid()) is distinct from new.user_id or not (select nomados_private.mfa_session_allowed()) then
  raise exception 'RSVP identity or session not allowed' using errcode='42501';
 end if;
 if tg_op = 'UPDATE' and (new.event_id is distinct from old.event_id or new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at) then
  raise exception 'Immutable RSVP identity' using errcode='23514';
 end if;
 select * into ev from public.community_events where id = new.event_id for update;
 if not found then
  raise exception 'Event not found' using errcode='23503';
 end if;
 if ev.status <> 'active' then
  raise exception 'Cannot RSVP to a cancelled event' using errcode='23514';
 end if;
 if new.status = 'going' and ev.max_attendees is not null then
  select count(*) into current_going
  from public.community_rsvps
  where event_id = new.event_id and status = 'going' and user_id <> new.user_id;
  if current_going >= ev.max_attendees then
   raise exception 'Event capacity reached' using errcode='23514';
  end if;
 end if;
 if tg_op = 'INSERT' then
  new.created_at = clock_timestamp();
 else
  if new.event_id is distinct from old.event_id or new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at then
   raise exception 'Immutable RSVP identity' using errcode='23514';
  end if;
 end if;
 return new;
end $$;
revoke all on function nomados_private.enforce_community_rsvp_rules() from public, anon, authenticated;
drop trigger if exists enforce_community_rsvp_rules on public.community_rsvps;
create trigger enforce_community_rsvp_rules
 before insert or update on public.community_rsvps
 for each row execute function nomados_private.enforce_community_rsvp_rules();

commit;

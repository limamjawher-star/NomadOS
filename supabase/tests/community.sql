-- PostgreSQL regression tests for supabase/bootstrap/community.sql
-- Verifies opt-in privacy, host-only event edits, atomic RSVP capacity, report isolation, MFA and anon denial.
begin;

insert into auth.users(id) values
 ('aaaaaaaa-0000-4000-8000-000000000001'),
 ('bbbbbbbb-0000-4000-8000-000000000002'),
 ('cccccccc-0000-4000-8000-000000000003')
on conflict (id) do nothing;

-- 1. Anonymous role cannot read or write any community table
set local role anon;
do $$
begin
 perform 1 from public.community_profiles limit 1;
 raise exception 'anon should not read community_profiles';
exception when insufficient_privilege then null;
end $$;
do $$
begin
 perform 1 from public.community_events limit 1;
 raise exception 'anon should not read community_events';
exception when insufficient_privilege then null;
end $$;
reset role;

-- 2. User A creates a PRIVATE (default is_discoverable = false) profile and an event with capacity 2
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.aal', 'aal1', true);

insert into public.community_profiles(user_id, display_name, home_city, country_code, bio, skills)
values ('aaaaaaaa-0000-4000-8000-000000000001', 'Alice Nomad', 'Lisbon', 'PT', 'Product designer', array['Design','React']);

insert into public.community_events(id, host_id, host_name, title, description, city, country_code, venue, event_date, event_time, category, max_attendees)
values (
 'dddddddd-0000-4000-8000-000000000010',
 'aaaaaaaa-0000-4000-8000-000000000001',
 'Alice Nomad',
 'Lisbon Morning Coworking',
 'Focused work session followed by coffee.',
 'Lisbon',
 'PT',
 'Segundo Espacio, Chiado',
 current_date + 15,
 '09:30',
 'Coworking',
 2
);

-- Host RSVPs as going (1/2)
insert into public.community_rsvps(event_id, user_id, status)
values ('dddddddd-0000-4000-8000-000000000010', 'aaaaaaaa-0000-4000-8000-000000000001', 'going');

-- 3. User B cannot see Alice's private profile, can RSVP (2/2), cannot cancel Alice's event
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claim.aal', 'aal1', true);
do $$
declare cnt int;
begin
 select count(*) into cnt from public.community_profiles where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
 if cnt <> 0 then raise exception 'Private community profile leaked to another user'; end if;
end $$;

insert into public.community_rsvps(event_id, user_id, status)
values ('dddddddd-0000-4000-8000-000000000010', 'bbbbbbbb-0000-4000-8000-000000000002', 'going');

-- Bob tries to cancel Alice's event -> 0 rows updated
do $$
declare n int;
begin
 update public.community_events set status = 'cancelled' where id = 'dddddddd-0000-4000-8000-000000000010';
 get diagnostics n = row_count;
 if n <> 0 then raise exception 'Non-host cancelled another user event'; end if;
end $$;

-- 4. User C tries to RSVP as 'going' when capacity 2/2 is reached -> MUST fail with check violation
select set_config('request.jwt.claim.sub', 'cccccccc-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claim.aal', 'aal1', true);
do $$
begin
 insert into public.community_rsvps(event_id, user_id, status)
 values ('dddddddd-0000-4000-8000-000000000010', 'cccccccc-0000-4000-8000-000000000003', 'going');
 raise exception 'Capacity limit failed to block overbooking';
exception when check_violation then null;
end $$;

-- User C submits a report -> visible only to User C
insert into public.community_reports(reporter_id, target_type, target_id, reason, details)
values ('cccccccc-0000-4000-8000-000000000003', 'event', 'dddddddd-0000-4000-8000-000000000010', 'misleading', 'Test moderation report');

-- 5. Alice opts in to directory, cannot see User C's report, and can cancel own event
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.aal', 'aal1', true);
do $$
declare cnt int;
begin
 select count(*) into cnt from public.community_reports;
 if cnt <> 0 then raise exception 'Community report leaked to non-reporter'; end if;
end $$;

update public.community_profiles set is_discoverable = true where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';

select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claim.aal', 'aal1', true);
do $$
declare cnt int;
begin
 select count(*) into cnt from public.community_profiles where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
 if cnt <> 1 then raise exception 'Opted-in community profile should be visible'; end if;
end $$;

-- Verify direct calls cannot bypass the trigger, and an authenticated member
-- cannot forge another member's RSVP.
do $$
begin
 if has_function_privilege('authenticated','nomados_private.enforce_community_rsvp_rules()','EXECUTE') then
  raise exception 'Private trigger is directly executable';
 end if;
 begin
  insert into public.community_rsvps(event_id,user_id,status)
  values ('dddddddd-0000-4000-8000-000000000010','cccccccc-0000-4000-8000-000000000003','interested');
  raise exception 'Forged RSVP succeeded';
 exception when insufficient_privilege then null;
 end;
end $$;

-- 6. Verify MFA restrictive policy blocks aal1 session when verified factor exists
reset role;
insert into auth.mfa_factors(id, user_id, status)
values ('eeeeeeee-0000-4000-8000-000000000020', 'bbbbbbbb-0000-4000-8000-000000000002', 'verified');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claim.aal', 'aal1', true);
do $$
declare cnt int;
begin
 select count(*) into cnt from public.community_events;
 if cnt <> 0 then raise exception 'MFA restrictive policy failed on community_events'; end if;
end $$;

select set_config('request.jwt.claim.aal', 'aal2', true);
do $$
begin
 if (select count(*) from public.community_events where id='dddddddd-0000-4000-8000-000000000010') <> 1 then
  raise exception 'Verified MFA member cannot access event';
 end if;
end $$;

-- Host cancellation remains allowed, and new RSVPs to cancelled events fail.
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.aal', 'aal1', true);
do $$
declare n int;
begin
 update public.community_events set status='cancelled' where id='dddddddd-0000-4000-8000-000000000010';
 get diagnostics n=row_count;
 if n<>1 then raise exception 'Host cancellation failed'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'cccccccc-0000-4000-8000-000000000003', true);
do $$
begin
 begin
  insert into public.community_rsvps(event_id,user_id,status)
  values ('dddddddd-0000-4000-8000-000000000010','cccccccc-0000-4000-8000-000000000003','interested');
  raise exception 'RSVP to cancelled event succeeded';
 exception when check_violation then null;
 end;
end $$;
rollback;

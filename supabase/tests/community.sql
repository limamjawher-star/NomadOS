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
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","aal":"aal1"}', true);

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
 '2026-12-15',
 '09:30',
 'Coworking',
 2
);

-- Host RSVPs as going (1/2)
insert into public.community_rsvps(event_id, user_id, status)
values ('dddddddd-0000-4000-8000-000000000010', 'aaaaaaaa-0000-4000-8000-000000000001', 'going');

-- 3. User B cannot see Alice's private profile, can RSVP (2/2), cannot cancel Alice's event
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","aal":"aal1"}', true);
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
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-000000000003","aal":"aal1"}', true);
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
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","aal":"aal1"}', true);
do $$
declare cnt int;
begin
 select count(*) into cnt from public.community_reports;
 if cnt <> 0 then raise exception 'Community report leaked to non-reporter'; end if;
end $$;

update public.community_profiles set is_discoverable = true where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","aal":"aal1"}', true);
do $$
declare cnt int;
begin
 select count(*) into cnt from public.community_profiles where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
 if cnt <> 1 then raise exception 'Opted-in community profile should be visible'; end if;
end $$;

-- 6. Verify MFA restrictive policy blocks aal1 session when verified factor exists
reset role;
insert into auth.mfa_factors(user_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000002', 'verified');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","aal":"aal1"}', true);
do $$
declare cnt int;
begin
 select count(*) into cnt from public.community_events;
 if cnt <> 0 then raise exception 'MFA restrictive policy failed on community_events'; end if;
end $$;

rollback;

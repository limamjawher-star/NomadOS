import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import {
  validateEventDraft,
  validateProfileDraft,
  validateReport,
  type CommunityEvent,
  type CommunityEventRow,
  type CommunityProfile,
  type EventDraft,
  type ProfileDraft,
  type ReportReason,
} from './communityModel';

const PAGE_LIMIT = 100;
const MAX_PAGES = 100;

const inFlightEventCreates = new Set<string>();
const inFlightRsvps = new Set<string>();

async function ownerCheck(owner: string) {
  if (!isSupabaseConfigured) {
    throw Error('Cloud community backend is not configured in this environment.');
  }
  const auth = await supabase.auth.getUser();
  if (auth.error || !auth.data.user || auth.data.user.id !== owner || auth.data.user.is_anonymous) {
    throw Error('Sign in with a verified account to use Community.');
  }
}

interface RsvpRow {
  event_id: string;
  user_id: string;
  status: 'going' | 'interested';
}

/**
 * Keyset-paginated read of real community events and their exact RSVP counts.
 * Never invents attendee numbers; continues until an empty page to survive PostgREST row caps.
 */
export async function listCommunityEvents(owner: string): Promise<CommunityEvent[]> {
  await ownerCheck(owner);
  const events: CommunityEventRow[] = [];
  const seenEvents = new Set<string>();
  let cursor = '';

  for (let page = 0; page < MAX_PAGES; page++) {
    let query = supabase
      .from('community_events')
      .select('*')
      .order('id', { ascending: true })
      .limit(PAGE_LIMIT);
    if (cursor) query = query.gt('id', cursor);

    const res = await query;
    if (res.error) throw res.error;
    const rows = (res.data || []) as CommunityEventRow[];
    if (rows.length === 0) break;
    if (page === MAX_PAGES - 1) throw Error('Community list is too large to verify. Try again later.');

    for (const row of rows) {
      if (!row.id || seenEvents.has(row.id) || (cursor && row.id <= cursor)) {
        throw Error('Community event list order could not be verified. Reload to retry.');
      }
      seenEvents.add(row.id);
      cursor = row.id;
      events.push(row);
    }
  }

  if (events.length === 0) return [];

  // Fetch exact RSVPs for loaded events in batches of 100 event IDs.
  const goingCounts = new Map<string, number>();
  const myGoing = new Set<string>();
  const eventIds = events.map((e) => e.id);

  for (let i = 0; i < eventIds.length; i += PAGE_LIMIT) {
    const chunk = eventIds.slice(i, i + PAGE_LIMIT);
    // Stable ordering and pagination prevent capped PostgREST responses from
    // silently understating attendance. Counts reflect reads, not a snapshot.
    let offset = 0;
    const seenRsvps = new Set<string>();
    let complete = false;
    for (let page = 0; page < MAX_PAGES; page++) {
      const rsvpRes = await supabase
        .from('community_rsvps')
        .select('event_id, user_id, status')
        .in('event_id', chunk)
        .eq('status', 'going')
        .order('event_id', { ascending: true })
        .order('user_id', { ascending: true })
        .range(offset, offset + PAGE_LIMIT - 1);
      if (rsvpRes.error) throw rsvpRes.error;
      const rows = (rsvpRes.data || []) as RsvpRow[];
      if (!rows.length) { complete = true; break; }
      for (const rsvp of rows) {
        const key = rsvp.event_id + ':' + rsvp.user_id;
        if (seenRsvps.has(key) || !chunk.includes(rsvp.event_id) || !rsvp.user_id) {
          throw Error('Attendance changed during loading. Refresh to retry.');
        }
        seenRsvps.add(key);
        goingCounts.set(rsvp.event_id, (goingCounts.get(rsvp.event_id) || 0) + 1);
        if (rsvp.user_id === owner) myGoing.add(rsvp.event_id);
      }
      offset += rows.length;
    }
    if (!complete) throw Error('Attendance list is too large to verify. Try again later.');
  }

  return events.map((ev) => {
    const goingCount = goingCounts.get(ev.id) || 0;
    const spotsLeft = ev.max_attendees !== null ? Math.max(0, ev.max_attendees - goingCount) : null;
    return {
      ...ev,
      goingCount,
      isGoing: myGoing.has(ev.id),
      isHost: ev.host_id === owner,
      spotsLeft,
    };
  });
}

export async function createCommunityEvent(
  owner: string,
  hostName: string,
  draft: EventDraft,
  today: string
): Promise<CommunityEvent> {
  const { error, maxAttendees } = validateEventDraft(draft, today);
  if (error) throw Error(error);

  const fingerprint = [
    owner,
    draft.title.trim().toLowerCase(),
    draft.city.trim().toLowerCase(),
    draft.eventDate,
    draft.eventTime,
  ].join('|');

  if (inFlightEventCreates.has(fingerprint)) {
    throw Error('This event is already being published. Wait for confirmation.');
  }

  inFlightEventCreates.add(fingerprint);
  try {
    await ownerCheck(owner);
    const safeHostName = hostName.trim().slice(0, 80) || 'NomadOS member';
    const insertRes = await supabase
      .from('community_events')
      .insert({
        host_id: owner,
        host_name: safeHostName,
        title: draft.title.trim(),
        description: draft.description.trim(),
        city: draft.city.trim(),
        country_code: draft.countryCode,
        venue: draft.venue.trim(),
        event_date: draft.eventDate,
        event_time: draft.eventTime,
        category: draft.category,
        max_attendees: maxAttendees,
        status: 'active',
      })
      .select('*')
      .single();

    if (insertRes.error || !insertRes.data) {
      throw insertRes.error || Error('Event could not be created. Retry.');
    }
    const created = insertRes.data as CommunityEventRow;
    if (created.host_id !== owner) {
      throw Error('Unexpected event host.');
    }

    // Automatically RSVP the host as 'going' so real attendee count starts accurately at 1.
    const hostRsvp = await supabase
      .from('community_rsvps')
      .upsert(
        { event_id: created.id, user_id: owner, status: 'going' },
        { onConflict: 'event_id,user_id' }
      );
    const hostGoing = !hostRsvp.error;
    const goingCount = hostGoing ? 1 : 0;

    return {
      ...created,
      goingCount,
      isGoing: hostGoing,
      isHost: true,
      spotsLeft: created.max_attendees !== null ? Math.max(0, created.max_attendees - goingCount) : null,
    };
  } finally {
    inFlightEventCreates.delete(fingerprint);
  }
}

export async function cancelCommunityEvent(owner: string, eventId: string): Promise<void> {
  await ownerCheck(owner);
  const res = await supabase
    .from('community_events')
    .update({ status: 'cancelled' })
    .eq('id', eventId)
    .eq('host_id', owner)
    .select('id')
    .maybeSingle();

  if (res.error || res.data?.id !== eventId) {
    throw Error('Could not cancel this event. Only the host can cancel it.');
  }
}

export async function toggleCommunityRsvp(
  owner: string,
  eventId: string,
  currentlyGoing: boolean
): Promise<'going' | 'removed'> {
  const lockKey = `${owner}:${eventId}`;
  if (inFlightRsvps.has(lockKey)) {
    throw Error('RSVP update is already in progress.');
  }

  inFlightRsvps.add(lockKey);
  try {
    await ownerCheck(owner);
    if (currentlyGoing) {
      const del = await supabase
        .from('community_rsvps')
        .delete()
        .eq('event_id', eventId)
        .eq('user_id', owner);
      if (del.error) throw Error('Could not update your RSVP. Retry.');
      return 'removed';
    }

    const add = await supabase
      .from('community_rsvps')
      .upsert(
        { event_id: eventId, user_id: owner, status: 'going' },
        { onConflict: 'event_id,user_id' }
      );
    if (add.error) {
      const msg = String(add.error.message || '');
      if (/capacity reached/i.test(msg)) {
        throw Error('This event has reached its attendee capacity.');
      }
      if (/cancelled event/i.test(msg)) {
        throw Error('This event has been cancelled.');
      }
      throw Error('Could not confirm your RSVP. Retry.');
    }
    return 'going';
  } finally {
    inFlightRsvps.delete(lockKey);
  }
}

export async function getMyCommunityProfile(owner: string): Promise<CommunityProfile | null> {
  await ownerCheck(owner);
  const res = await supabase
    .from('community_profiles')
    .select('*')
    .eq('user_id', owner)
    .maybeSingle();
  if (res.error) throw res.error;
  if (!res.data) return null;
  const profile = res.data as CommunityProfile;
  if (profile.user_id !== owner) throw Error('Unexpected profile owner.');
  return profile;
}

export async function listDiscoverableMembers(owner: string): Promise<CommunityProfile[]> {
  await ownerCheck(owner);
  const members: CommunityProfile[] = [];
  const seen = new Set<string>();
  let cursor = '';

  for (let page = 0; page < MAX_PAGES; page++) {
    let query = supabase
      .from('community_profiles')
      .select('*')
      .eq('is_discoverable', true)
      .order('user_id', { ascending: true })
      .limit(PAGE_LIMIT);
    if (cursor) query = query.gt('user_id', cursor);

    const res = await query;
    if (res.error) throw res.error;
    const rows = (res.data || []) as CommunityProfile[];
    if (rows.length === 0) break;

    for (const row of rows) {
      if (!row.user_id || seen.has(row.user_id) || (cursor && row.user_id <= cursor)) {
        throw Error('Directory ordering could not be verified. Reload to retry.');
      }
      seen.add(row.user_id);
      cursor = row.user_id;
      members.push(row);
    }
  }

  return members.sort((a, b) => a.display_name.localeCompare(b.display_name));
}

export async function upsertMyCommunityProfile(
  owner: string,
  draft: ProfileDraft
): Promise<CommunityProfile> {
  const { error, skills } = validateProfileDraft(draft);
  if (error) throw Error(error);

  await ownerCheck(owner);
  const res = await supabase
    .from('community_profiles')
    .upsert(
      {
        user_id: owner,
        display_name: draft.displayName.trim(),
        home_city: draft.homeCity.trim(),
        country_code: draft.countryCode,
        bio: draft.bio.trim(),
        skills,
        is_discoverable: draft.isDiscoverable,
      },
      { onConflict: 'user_id' }
    )
    .select('*')
    .single();

  if (res.error || !res.data) {
    throw res.error || Error('Could not save your community profile.');
  }
  const saved = res.data as CommunityProfile;
  if (saved.user_id !== owner) throw Error('Unexpected profile owner.');
  return saved;
}

export async function deleteMyCommunityProfile(owner: string): Promise<void> {
  await ownerCheck(owner);
  const res = await supabase
    .from('community_profiles')
    .delete()
    .eq('user_id', owner);
  if (res.error) throw Error('Could not remove your community profile.');
}

export async function submitCommunityReport(
  owner: string,
  targetType: 'event' | 'profile',
  targetId: string,
  reason: ReportReason,
  details: string
): Promise<void> {
  const validationErr = validateReport(reason, details);
  if (validationErr) throw Error(validationErr);

  await ownerCheck(owner);
  const res = await supabase.from('community_reports').insert({
    reporter_id: owner,
    target_type: targetType,
    target_id: targetId,
    reason,
    details: details.trim(),
    status: 'open',
  });

  if (res.error) {
    if (res.error.code === '23505') {
      throw Error('You have already submitted a report for this item.');
    }
    throw Error('Could not submit report. Retry later.');
  }
}

import { describe, it, expect } from 'vitest';
import {
  parseSkills,
  validateEventDraft,
  validateProfileDraft,
  validateReport,
  filterEvents,
  filterMembers,
  userRelevantCities,
  isMissingCommunitySchemaError,
  type CommunityEvent,
  type CommunityProfile,
  type EventDraft,
} from './communityModel';

const baseDraft: EventDraft = {
  title: 'Lisbon Coworking Morning',
  description: 'Focused work sprint followed by espresso.',
  city: 'Lisbon',
  countryCode: 'PT',
  venue: 'Baixa Cowork Hub',
  eventDate: '2026-12-20',
  eventTime: '09:30',
  category: 'Coworking',
  maxAttendees: '20',
};

describe('communityModel validation and filtering', () => {
  it('parses, deduplicates, and caps up to 8 skills', () => {
    const parsed = parseSkills('React, TypeScript, react, Product, Design, Go, Rust, SQL, Python, Extra');
    expect(parsed).toEqual(['React', 'TypeScript', 'Product', 'Design', 'Go', 'Rust', 'SQL', 'Python']);
  });

  it('validates event drafts strictly including past-date and capacity checks', () => {
    expect(validateEventDraft(baseDraft, '2026-12-01')).toEqual({ maxAttendees: 20 });
    expect(validateEventDraft({ ...baseDraft, maxAttendees: '' }, '2026-12-01')).toEqual({ maxAttendees: null });
    expect(validateEventDraft({ ...baseDraft, title: 'Hi' }, '2026-12-01').error).toMatch(/title/i);
    expect(validateEventDraft({ ...baseDraft, eventDate: '2026-11-01' }, '2026-12-01').error).toMatch(/past/i);
    expect(validateEventDraft({ ...baseDraft, eventTime: '25:00' }, '2026-12-01').error).toMatch(/time/i);
    expect(validateEventDraft({ ...baseDraft, maxAttendees: '1' }, '2026-12-01').error).toMatch(/capacity/i);
    expect(validateEventDraft({ ...baseDraft, countryCode: 'ZZ' }, '2026-12-01').error).toMatch(/country/i);
  });

  it('validates opt-in community profile drafts and moderation reports', () => {
    expect(
      validateProfileDraft({
        displayName: 'Maya Chen',
        homeCity: 'Lisbon',
        countryCode: 'PT',
        bio: 'Remote engineer',
        skillsText: 'TypeScript, Distributed Systems',
        isDiscoverable: true,
      })
    ).toEqual({ skills: ['TypeScript', 'Distributed Systems'] });

    expect(
      validateProfileDraft({
        displayName: 'A',
        homeCity: '',
        countryCode: '',
        bio: '',
        skillsText: '',
        isDiscoverable: false,
      }).error
    ).toMatch(/display name/i);

    expect(validateReport('spam', 'Unsolicited promotion')).toBeNull();
    expect(validateReport('spam', 'x'.repeat(1001))).toMatch(/1,000/);
  });

  it('filters events by upcoming, mine, trip-cities, category, and query without fake records', () => {
    const events: CommunityEvent[] = [
      {
        id: 'e1',
        host_id: 'u1',
        host_name: 'Maya',
        title: 'Lisbon Coffee & Code',
        description: 'Morning sprint',
        city: 'Lisbon',
        country_code: 'PT',
        venue: 'Chiado',
        event_date: '2026-12-20',
        event_time: '09:30',
        category: 'Coworking',
        max_attendees: 10,
        status: 'active',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
        goingCount: 3,
        isGoing: true,
        isHost: true,
        spotsLeft: 7,
      },
      {
        id: 'e2',
        host_id: 'u2',
        host_name: 'Leo',
        title: 'Berlin Founders Dinner',
        description: 'Evening meetup',
        city: 'Berlin',
        country_code: 'DE',
        venue: 'Mitte',
        event_date: '2026-12-18',
        event_time: '19:00',
        category: 'Dinner',
        max_attendees: null,
        status: 'active',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
        goingCount: 5,
        isGoing: false,
        isHost: false,
        spotsLeft: null,
      },
      {
        id: 'e3',
        host_id: 'u2',
        host_name: 'Leo',
        title: 'Past Lisbon Meetup',
        description: 'Done',
        city: 'Lisbon',
        country_code: 'PT',
        venue: 'Alfama',
        event_date: '2026-11-10',
        event_time: '18:00',
        category: 'Drinks',
        max_attendees: null,
        status: 'active',
        created_at: '2026-11-01T00:00:00Z',
        updated_at: '2026-11-01T00:00:00Z',
        goingCount: 2,
        isGoing: false,
        isHost: false,
        spotsLeft: null,
      },
    ];

    const upcoming = filterEvents(events, { query: '', category: 'ALL', scope: 'upcoming', today: '2026-12-01', tripCities: ['Lisbon'] });
    expect(upcoming.map((e) => e.id)).toEqual(['e2', 'e1']);

    const tripOnly = filterEvents(events, { query: '', category: 'ALL', scope: 'trip-cities', today: '2026-12-01', tripCities: ['Lisbon'] });
    expect(tripOnly.map((e) => e.id)).toEqual(['e1']);

    const mine = filterEvents(events, { query: '', category: 'ALL', scope: 'mine', today: '2026-12-01', tripCities: [] });
    expect(mine.map((e) => e.id)).toEqual(['e1']);

    const past = filterEvents(events, { query: '', category: 'ALL', scope: 'past', today: '2026-12-01', tripCities: [] });
    expect(past.map((e) => e.id)).toEqual(['e3']);
  });

  it('extracts deduplicated user trip cities, filters members, and detects missing schema errors', () => {
    const cities = userRelevantCities('Lisbon, Portugal', [
      { id: 't1', city: 'Lisbon', country: 'Portugal', countryCode: 'PT', arrivalDate: '2026-12-01', departureDate: '2026-12-15', accommodationStatus: 'Booked', housingCostUSD: 0, visaType: '', timezone: 'UTC' },
      { id: 't2', city: 'Berlin', country: 'Germany', countryCode: 'DE', arrivalDate: '2027-01-01', departureDate: '2027-01-20', accommodationStatus: 'Searching', housingCostUSD: 0, visaType: '', timezone: 'UTC' },
    ]);
    expect(cities).toEqual(['Lisbon', 'Berlin']);

    const members: CommunityProfile[] = [
      { user_id: 'u1', display_name: 'Maya', home_city: 'Lisbon', country_code: 'PT', bio: 'Design', skills: ['Figma'], is_discoverable: true, created_at: '', updated_at: '' },
      { user_id: 'u2', display_name: 'Omar', home_city: 'Tunis', country_code: 'TN', bio: 'Backend', skills: ['Postgres'], is_discoverable: true, created_at: '', updated_at: '' },
    ];
    expect(filterMembers(members, 'postgres', '').map((m) => m.user_id)).toEqual(['u2']);
    expect(filterMembers(members, '', 'PT').map((m) => m.user_id)).toEqual(['u1']);

    expect(isMissingCommunitySchemaError({ code: 'PGRST205', message: 'Could not find the table public.community_events in the schema cache' })).toBe(true);
    expect(isMissingCommunitySchemaError({ code: '23505', message: 'duplicate key' })).toBe(false);
  });
});

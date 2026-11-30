import { calendarDay, COUNTRY_OPTIONS } from '../../utils/compliance';
import type { TripDestination } from '../../types';

export const EVENT_CATEGORIES = [
  'Coworking',
  'Drinks',
  'Dinner',
  'Activity',
  'Workshop',
  'Networking',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or commercial solicitation' },
  { value: 'misleading', label: 'Misleading or inaccurate details' },
  { value: 'harassment', label: 'Harassment or disrespectful conduct' },
  { value: 'unsafe', label: 'Safety concern' },
  { value: 'other', label: 'Other concern' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['value'];

export interface CommunityProfile {
  user_id: string;
  display_name: string;
  home_city: string;
  country_code: string;
  bio: string;
  skills: string[];
  is_discoverable: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommunityEventRow {
  id: string;
  host_id: string;
  host_name: string;
  title: string;
  description: string;
  city: string;
  country_code: string;
  venue: string;
  event_date: string;
  event_time: string;
  category: EventCategory;
  max_attendees: number | null;
  status: 'active' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface CommunityEvent extends CommunityEventRow {
  goingCount: number;
  isGoing: boolean;
  isHost: boolean;
  spotsLeft: number | null;
}

export interface EventDraft {
  title: string;
  description: string;
  city: string;
  countryCode: string;
  venue: string;
  eventDate: string;
  eventTime: string;
  category: EventCategory;
  maxAttendees: string;
}

export interface ProfileDraft {
  displayName: string;
  homeCity: string;
  countryCode: string;
  bio: string;
  skillsText: string;
  isDiscoverable: boolean;
}

const VALID_COUNTRIES = new Set(COUNTRY_OPTIONS.map((c) => c.code));

export function parseSkills(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const clean = part.trim().replace(/\s+/g, ' ').slice(0, 32);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 8) break;
  }
  return out;
}

export function validateEventDraft(
  draft: EventDraft,
  today: string
): { error?: string; maxAttendees: number | null } {
  const title = draft.title.trim();
  const city = draft.city.trim();
  const venue = draft.venue.trim();
  const desc = draft.description.trim();

  if (title.length < 3 || title.length > 120) {
    return { error: 'Event title must be between 3 and 120 characters.', maxAttendees: null };
  }
  if (city.length < 2 || city.length > 80) {
    return { error: 'Enter a valid city name (2–80 characters).', maxAttendees: null };
  }
  if (!VALID_COUNTRIES.has(draft.countryCode)) {
    return { error: 'Select a valid country.', maxAttendees: null };
  }
  if (venue.length < 2 || venue.length > 160) {
    return { error: 'Enter a meeting venue or neighborhood (2–160 characters).', maxAttendees: null };
  }
  if (desc.length > 1000) {
    return { error: 'Description cannot exceed 1,000 characters.', maxAttendees: null };
  }
  const day = calendarDay(draft.eventDate);
  const todayDay = calendarDay(today);
  if (day === null) {
    return { error: 'Choose a valid event date.', maxAttendees: null };
  }
  if (todayDay !== null && day < todayDay) {
    return { error: 'Event date cannot be in the past.', maxAttendees: null };
  }
  if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(draft.eventTime)) {
    return { error: 'Choose a valid 24-hour time (HH:MM).', maxAttendees: null };
  }
  if (!EVENT_CATEGORIES.includes(draft.category)) {
    return { error: 'Choose a valid event category.', maxAttendees: null };
  }

  let maxAttendees: number | null = null;
  if (draft.maxAttendees.trim() !== '') {
    const parsed = Number(draft.maxAttendees);
    if (!Number.isInteger(parsed) || parsed < 2 || parsed > 500) {
      return { error: 'Capacity must be a whole number between 2 and 500, or left blank.', maxAttendees: null };
    }
    maxAttendees = parsed;
  }

  return { maxAttendees };
}

export function validateProfileDraft(draft: ProfileDraft): { error?: string; skills: string[] } {
  const displayName = draft.displayName.trim();
  const homeCity = draft.homeCity.trim();
  const bio = draft.bio.trim();

  if (displayName.length < 2 || displayName.length > 80) {
    return { error: 'Display name must be between 2 and 80 characters.', skills: [] };
  }
  if (homeCity.length > 80) {
    return { error: 'Current city cannot exceed 80 characters.', skills: [] };
  }
  if (draft.countryCode && !VALID_COUNTRIES.has(draft.countryCode)) {
    return { error: 'Select a valid country or leave blank.', skills: [] };
  }
  if (bio.length > 400) {
    return { error: 'Bio cannot exceed 400 characters.', skills: [] };
  }

  return { skills: parseSkills(draft.skillsText) };
}

export function validateReport(reason: ReportReason, details: string): string | null {
  if (!REPORT_REASONS.some((r) => r.value === reason)) {
    return 'Select a report reason.';
  }
  if (details.trim().length > 1000) {
    return 'Report details cannot exceed 1,000 characters.';
  }
  return null;
}

export function userRelevantCities(currentCity: string, trips: TripDestination[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (city: string) => {
    const clean = city.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  if (currentCity) add(currentCity.split(',')[0]);
  for (const trip of trips) {
    add(trip.city);
  }
  return out;
}

export function filterEvents(
  events: CommunityEvent[],
  opts: {
    query: string;
    category: EventCategory | 'ALL';
    scope: 'upcoming' | 'mine' | 'trip-cities' | 'past';
    today: string;
    tripCities: string[];
  }
): CommunityEvent[] {
  const q = opts.query.trim().toLowerCase();
  const tripSet = new Set(opts.tripCities.map((c) => c.toLowerCase()));

  return events
    .filter((ev) => {
      const isPast = ev.event_date < opts.today;
      if (opts.scope === 'upcoming' && (isPast || ev.status !== 'active')) return false;
      if (opts.scope === 'past' && !isPast && ev.status === 'active') return false;
      if (opts.scope === 'mine' && !ev.isHost && !ev.isGoing) return false;
      if (opts.scope === 'trip-cities') {
        if (isPast || ev.status !== 'active') return false;
        if (!tripSet.has(ev.city.trim().toLowerCase())) return false;
      }
      if (opts.category !== 'ALL' && ev.category !== opts.category) return false;
      if (q) {
        const hay = `${ev.title} ${ev.city} ${ev.venue} ${ev.description} ${ev.host_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (opts.scope === 'past') {
        const byDate = b.event_date.localeCompare(a.event_date);
        return byDate !== 0 ? byDate : b.event_time.localeCompare(a.event_time);
      }
      const byDate = a.event_date.localeCompare(b.event_date);
      return byDate !== 0 ? byDate : a.event_time.localeCompare(b.event_time);
    });
}

export function filterMembers(
  members: CommunityProfile[],
  query: string,
  countryCode: string
): CommunityProfile[] {
  const q = query.trim().toLowerCase();
  return members.filter((m) => {
    if (countryCode && m.country_code !== countryCode) return false;
    if (q) {
      const hay = `${m.display_name} ${m.home_city} ${m.bio} ${m.skills.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function countryNameFor(code: string): string {
  return COUNTRY_OPTIONS.find((c) => c.code === code)?.name || code;
}

export function isMissingCommunitySchemaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const message = 'message' in err ? String((err as { message?: unknown }).message || '') : '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    /community_(events|profiles|rsvps|reports)/i.test(message) && /does not exist|schema cache|not found/i.test(message)
  );
}

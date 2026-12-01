import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Flag,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { DestinationPhoto, communityLifestylePhoto } from '../explore/destinationPhotos';
import { CountryFlag } from '../../components/ui/CountryFlag';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import type { NomadState } from '../../types';
import { COUNTRY_OPTIONS, localToday } from '../../utils/compliance';
import {
  countryNameFor,
  EVENT_CATEGORIES,
  filterEvents,
  filterMembers,
  isMissingCommunitySchemaError,
  REPORT_REASONS,
  userRelevantCities,
  type CommunityEvent,
  type CommunityProfile,
  type EventCategory,
  type EventDraft,
  type ProfileDraft,
  type ReportReason,
} from './communityModel';
import {
  cancelCommunityEvent,
  createCommunityEvent,
  deleteMyCommunityProfile,
  getMyCommunityProfile,
  listCommunityEvents,
  listDiscoverableMembers,
  submitCommunityReport,
  toggleCommunityRsvp,
  upsertMyCommunityProfile,
} from './communityService';

interface Props {
  state: NomadState;
  ownerId?: string;
  onSignIn?: () => void;
  onToggleEventRSVP: (id: string) => void;
  onAddEvent: (title: string, date: string, city: string) => void;
  onSetCity: (city: string) => void;
  onNavigateTab?: (tab: 'home' | 'travel' | 'finance' | 'explore' | 'social' | 'me') => void;
}

const INPUT_CLS = 'block w-full mt-1 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm';

export function SocialTab({ state, ownerId, onSignIn }: Props) {
  const today = localToday();
  const [section, setSection] = useState<'events' | 'members' | 'profile'>('events');
  const [loading, setLoading] = useState(false);
  const [schemaPending, setSchemaPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [members, setMembers] = useState<CommunityProfile[]>([]);
  const [myProfile, setMyProfile] = useState<CommunityProfile | null>(null);

  // Filters
  const [eventQuery, setEventQuery] = useState('');
  const [selectedCity,setSelectedCity]=useState('');
  const [eventCategory, setEventCategory] = useState<EventCategory | 'ALL'>('ALL');
  const [eventScope, setEventScope] = useState<'upcoming' | 'mine' | 'trip-cities' | 'past'>('upcoming');
  const [memberQuery, setMemberQuery] = useState('');
  const [memberCountry, setMemberCountry] = useState('');

  // Create event state
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<EventDraft>({
    title: '',
    description: '',
    city: state.currentCity ? state.currentCity.split(',')[0].trim() : '',
    countryCode: state.trips[0]?.countryCode || '',
    venue: '',
    eventDate: today,
    eventTime: '18:30',
    category: 'Coworking',
    maxAttendees: '',
  });

  // Profile editor state
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>({
    displayName: state.user.name && state.user.name !== 'Nomad' ? state.user.name : '',
    homeCity: state.currentCity ? state.currentCity.split(',')[0].trim() : '',
    countryCode: state.trips[0]?.countryCode || '',
    bio: '',
    skillsText: '',
    isDiscoverable: false,
  });

  // Busy / confirmation / report state
  const [rsvpBusyId, setRsvpBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CommunityEvent | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [confirmRemoveProfile, setConfirmRemoveProfile] = useState(false);
  const [removingProfile, setRemovingProfile] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'event' | 'profile'; id: string; label: string } | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>('misleading');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);

  const tripCities = useMemo(
    () => userRelevantCities(state.currentCity, state.trips),
    [state.currentCity, state.trips]
  );

  const loadAll = useCallback(async () => {
    if (!ownerId) return;
    setLoading(true);
    setError('');
    setSchemaPending(false);
    try {
      const [evList, memberList, profile] = await Promise.all([
        listCommunityEvents(ownerId),
        listDiscoverableMembers(ownerId),
        getMyCommunityProfile(ownerId),
      ]);
      setEvents(evList);
      setMembers(memberList);
      setMyProfile(profile);
      if (profile) {
        setProfileDraft({
          displayName: profile.display_name,
          homeCity: profile.home_city,
          countryCode: profile.country_code,
          bio: profile.bio,
          skillsText: profile.skills.join(', '),
          isDiscoverable: profile.is_discoverable,
        });
      }
    } catch (e) {
      if (isMissingCommunitySchemaError(e)) {
        setSchemaPending(true);
      } else {
        setError(e instanceof Error ? e.message : 'Could not load community data. Retry.');
      }
    } finally {
      setLoading(false);
    }
  }, [ownerId]);

  useEffect(() => {
    if (ownerId) {
      void loadAll();
    }
  }, [ownerId, loadAll]);

  const filteredEvents = useMemo(
    () =>
      filterEvents(selectedCity?events.filter(e=>e.city.trim().toLowerCase()===selectedCity.trim().toLowerCase()):events, {
        query: eventQuery,
        category: eventCategory,
        scope: eventScope,
        today,
        tripCities,
      }),
    [events, selectedCity, eventQuery, eventCategory, eventScope, today, tripCities]
  );

  const filteredMembers = useMemo(
    () => filterMembers(members, memberQuery, memberCountry),
    [members, memberQuery, memberCountry]
  );

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerId || creating) return;
    setError('');
    setNotice('');
    setCreating(true);
    try {
      const hostName = myProfile?.display_name || state.user.name || 'NomadOS member';
      const created = await createCommunityEvent(ownerId, hostName, draft, today);
      setEvents((prev) => [created, ...prev]);
      setDraft({
        title: '',
        description: '',
        city: state.currentCity ? state.currentCity.split(',')[0].trim() : '',
        countryCode: draft.countryCode,
        venue: '',
        eventDate: today,
        eventTime: '18:30',
        category: 'Coworking',
        maxAttendees: '',
      });
      setShowCreate(false);
      setNotice('Event published and synced to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish event.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleRsvp = async (ev: CommunityEvent) => {
    if (!ownerId || rsvpBusyId) return;
    setError('');
    setNotice('');
    setRsvpBusyId(ev.id);
    try {
      const outcome = await toggleCommunityRsvp(ownerId, ev.id, ev.isGoing);
      setEvents((prev) =>
        prev.map((item) => {
          if (item.id !== ev.id) return item;
          const nextGoing = outcome === 'going';
          const nextCount = Math.max(0, item.goingCount + (nextGoing ? 1 : -1));
          return {
            ...item,
            isGoing: nextGoing,
            goingCount: nextCount,
            spotsLeft: item.max_attendees !== null ? Math.max(0, item.max_attendees - nextCount) : null,
          };
        })
      );
      setNotice(outcome === 'going' ? `RSVP confirmed for "${ev.title}".` : `RSVP removed for "${ev.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update RSVP.');
      void loadAll();
    } finally {
      setRsvpBusyId(null);
    }
  };

  const handleCancelEvent = async () => {
    if (!ownerId || !cancelTarget || cancelling) return;
    setCancelling(true);
    setError('');
    setNotice('');
    try {
      await cancelCommunityEvent(ownerId, cancelTarget.id);
      setEvents((prev) =>
        prev.map((item) => (item.id === cancelTarget.id ? { ...item, status: 'cancelled' } : item))
      );
      setNotice(`"${cancelTarget.title}" was cancelled.`);
      setCancelTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel event.');
    } finally {
      setCancelling(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerId || profileSaving) return;
    setProfileSaving(true);
    setError('');
    setNotice('');
    try {
      const saved = await upsertMyCommunityProfile(ownerId, profileDraft);
      setMyProfile(saved);
      setMembers((prev) => {
        const withoutMe = prev.filter((m) => m.user_id !== ownerId);
        return saved.is_discoverable
          ? [...withoutMe, saved].sort((a, b) => a.display_name.localeCompare(b.display_name))
          : withoutMe;
      });
      setNotice(
        saved.is_discoverable
          ? 'Community profile saved and visible in the opt-in directory.'
          : 'Community profile saved privately (hidden from the directory).'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save community profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleDeleteProfile = async () => {
    if (!ownerId || removingProfile) return;
    setRemovingProfile(true);
    setError('');
    setNotice('');
    try {
      await deleteMyCommunityProfile(ownerId);
      setMyProfile(null);
      setMembers((prev) => prev.filter((m) => m.user_id !== ownerId));
      setProfileDraft((d) => ({ ...d, bio: '', skillsText: '', isDiscoverable: false }));
      setConfirmRemoveProfile(false);
      setNotice('Community profile removed from cloud storage.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove community profile.');
    } finally {
      setRemovingProfile(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerId || !reportTarget || reporting) return;
    setReporting(true);
    setError('');
    setNotice('');
    try {
      await submitCommunityReport(ownerId, reportTarget.type, reportTarget.id, reportReason, reportDetails);
      setNotice('Safety report submitted for operator review.');
      setReportTarget(null);
      setReportDetails('');
      setReportReason('misleading');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setReporting(false);
    }
  };

  if (!ownerId) {
    return (
      <div id="social-view" className="max-w-4xl mx-auto space-y-5">
        <header className="nd-community-guest-hero"><DestinationPhoto image={communityLifestylePhoto.image} label="Community" priority/>
          <h1 className="nd-page-title mt-2">Community</h1>
          <p className="text-sm text-stone-600 mt-2">
            Find your people.
          </p>
          <div className="nd-community-benefits"><span><CalendarDays size={18}/> Real meetups</span><span><MapPin size={18}/> Trip cities</span><span><ShieldCheck size={18}/> Your privacy</span></div>
        </header>
        <section className="nd-card nd-empty nd-community-welcome">
          <Users size={32} />
          <h3>Sign in to join NomadOS Community</h3>
          <p>
            Join meetups. Your profile is private by default.
          </p>
          {onSignIn && (
            <button type="button" className="nd-primary" onClick={onSignIn}>
              Sign in or create account
            </button>
          )}
        </section>
      </div>
    );
  }

  return (
    <div id="social-view" className="max-w-5xl mx-auto space-y-5">
      <header className="nd-consumer-intro nd-community-intro">
        <div>
          <p className="nd-eyebrow">Connect</p>
          <h1 className="nd-page-title mt-1">Community</h1>
          <p className="text-sm text-stone-600 mt-1">
            Meet people and join real local events.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="nd-secondary"
            disabled={loading}
            onClick={() => void loadAll()}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          {section === 'events' && !schemaPending && (
            <button
              type="button"
              className="nd-primary"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? <X size={16} /> : <Plus size={16} />}
              {showCreate ? 'Close form' : 'Host meetup'}
            </button>
          )}
        </div>
      </header>

      <nav aria-label="Community sections" className="nd-consumer-sections">
        {(
          [
            ['events', `Meetups (${events.filter((e) => e.status === 'active' && e.event_date >= today).length})`],
            ['members', `People (${members.length})`],
            ['profile', myProfile?.is_discoverable ? 'My profile (Visible)' : 'My profile (Private)'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            aria-current={section === id ? 'page' : undefined}
            className="nd-community-section"
          >
            {label}
          </button>
        ))}
      </nav>

      {error && (
        <p role="alert" className="nd-card border-red-200 bg-red-50 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="nd-card border-emerald-200 bg-emerald-50 text-sm text-emerald-900">
          {notice}
        </p>
      )}

      {schemaPending && (
        <section className="nd-card space-y-2 border-orange-200 bg-orange-50/70">
          <h2 className="font-semibold text-sm flex items-center gap-2">
            <ShieldCheck size={18} className="text-orange-700" /> Community is not available yet
          </h2>
          <p className="text-sm text-stone-700">
            Meetups and member profiles are not active yet. Your account is unchanged.
          </p>
        </section>
      )}

      {!schemaPending && section === 'events' && (
        <div className="space-y-4">
          {showCreate && (
            <form onSubmit={(e) => void handleCreateEvent(e)} className="nd-card space-y-4">
              <div className="nd-section-head">
                <h2 className="font-semibold">Host a community meetup</h2>
                <span className="text-xs text-stone-500">Real attendees & server-enforced capacity</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="text-xs">
                  Event title
                  <input
                    required
                    minLength={3}
                    maxLength={120}
                    className={INPUT_CLS}
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                    placeholder="e.g., Lisbon Morning Coworking"
                  />
                </label>
                <label className="text-xs">
                  Category
                  <select
                    className={INPUT_CLS}
                    value={draft.category}
                    onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value as EventCategory }))}
                  >
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs">
                  City
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    className={INPUT_CLS}
                    value={draft.city}
                    onChange={(e) => setDraft((d) => ({ ...d, city: e.target.value }))}
                    placeholder="City name"
                  />
                </label>
                <label className="text-xs">
                  Country
                  <select
                    required
                    className={INPUT_CLS}
                    value={draft.countryCode}
                    onChange={(e) => setDraft((d) => ({ ...d, countryCode: e.target.value }))}
                  >
                    <option value="">Select country</option>
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs sm:col-span-2">
                  Venue or neighborhood
                  <input
                    required
                    minLength={2}
                    maxLength={160}
                    className={INPUT_CLS}
                    value={draft.venue}
                    onChange={(e) => setDraft((d) => ({ ...d, venue: e.target.value }))}
                    placeholder="Public coworking space, cafe, or neighborhood"
                  />
                </label>
                <label className="text-xs">
                  Date
                  <input
                    required
                    type="date"
                    min={today}
                    className={INPUT_CLS}
                    value={draft.eventDate}
                    onChange={(e) => setDraft((d) => ({ ...d, eventDate: e.target.value }))}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs">
                    Start time (24h)
                    <input
                      required
                      type="time"
                      className={INPUT_CLS}
                      value={draft.eventTime}
                      onChange={(e) => setDraft((d) => ({ ...d, eventTime: e.target.value }))}
                    />
                  </label>
                  <label className="text-xs">
                    Max capacity (optional)
                    <input
                      type="number"
                      min={2}
                      max={500}
                      className={INPUT_CLS}
                      value={draft.maxAttendees}
                      onChange={(e) => setDraft((d) => ({ ...d, maxAttendees: e.target.value }))}
                      placeholder="Open"
                    />
                  </label>
                </div>
                <label className="text-xs sm:col-span-2">
                  Details (optional)
                  <textarea
                    rows={3}
                    maxLength={1000}
                    className={INPUT_CLS}
                    value={draft.description}
                    onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                    placeholder="What to expect, arrival notes, or language spoken"
                  />
                </label>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className="nd-secondary" disabled={creating} onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="nd-primary" disabled={creating}>
                  {creating ? 'Publishing…' : 'Publish meetup'}
                </button>
              </div>
            </form>
          )}

          {tripCities.length>0&&<section className="nd-trip-city-strip"><div className="nd-section-head"><h2>Along your journey</h2><button className="nd-link" type="button" onClick={()=>{setEventQuery('');setSelectedCity('');setEventScope('trip-cities');}}>All my trip cities</button></div><div className="nd-city-chips">{tripCities.map(city=><button type="button" key={city} aria-pressed={eventScope==='upcoming'&&selectedCity===city} onClick={()=>{setEventScope('upcoming');setEventQuery('');setSelectedCity(v=>v===city?'':city);}}><MapPin size={13}/>{city}</button>)}</div></section>}
          <section className="nd-card space-y-3"><div className="nd-section-head"><h2>{selectedCity?'Meetups in '+selectedCity:'Discover meetups'}</h2>{(selectedCity||eventQuery||eventCategory!=='ALL'||eventScope!=='upcoming')&&<button type="button" className="nd-link" onClick={()=>{setSelectedCity('');setEventQuery('');setEventCategory('ALL');setEventScope('upcoming');}}>Clear filters</button>}</div>
            <div className="grid sm:grid-cols-[1fr_auto_auto] gap-2">
              <label className="relative block">
                <span className="sr-only">Search events</span>
                <Search size={16} className="absolute left-3 top-3.5 text-stone-400" aria-hidden="true" />
                <input
                  type="search"
                  value={eventQuery}
                  onChange={(e) => setEventQuery(e.target.value)}
                  placeholder="Search city, title, venue, or host"
                  className="w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 py-2.5 text-sm"
                />
              </label>
              <select
                aria-label="Event category filter"
                className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm"
                value={eventCategory}
                onChange={(e) => setEventCategory(e.target.value as EventCategory | 'ALL')}
              >
                <option value="ALL">All categories</option>
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Event scope filter"
                className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm"
                value={eventScope}
                onChange={(e) => {setSelectedCity('');setEventScope(e.target.value as typeof eventScope);}}
              >
                <option value="upcoming">Upcoming</option>
                {tripCities.length > 0 && <option value="trip-cities">My trip cities ({tripCities.length})</option>}
                <option value="mine">Hosting or going</option>
                <option value="past">Past or cancelled</option>
              </select>
            </div>
          </section>

          {loading ? (
            <section role="status" className="nd-card text-sm text-stone-600">
              Loading community events…
            </section>
          ) : filteredEvents.length === 0 ? (
            <section className="nd-card nd-empty">
              <CalendarDays size={30} />
              <h3>No matching meetups yet</h3>
              <p>
                {events.length === 0
                  ? 'Host the first meetup in your city.'
                  : 'Clear filters or host a meetup.'}
              </p>
              <button type="button" className="nd-primary" onClick={() => setShowCreate(true)}>
                <Plus size={16} /> Host meetup
              </button>
            </section>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredEvents.map((ev) => {
                const isFull = ev.spotsLeft !== null && ev.spotsLeft <= 0 && !ev.isGoing;
                const isPast = ev.event_date < today;
                return (
                  <article key={ev.id} className="nd-card nd-meetup-card flex flex-col justify-between gap-4">
                    <div className="nd-meetup-art">
                      <span className="nd-event-date" aria-hidden="true">
                        <small>{new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(new Date(ev.event_date + 'T12:00:00Z'))}</small>
                        <strong>{ev.event_date.slice(-2)}</strong>
                      </span>
                      <div className="min-w-0">
                        <span className="block text-sm font-semibold">{ev.category}</span>
                        <small className="flex items-center gap-1.5 text-xs font-normal text-stone-600 mt-0.5">
                          <CountryFlag code={ev.country_code} name={countryNameFor(ev.country_code)} size="xs" />
                          <span className="truncate">{ev.city}, {countryNameFor(ev.country_code)}</span>
                        </small>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-[#c23900]">
                          {ev.category}
                        </span>
                        <span className="text-xs text-stone-500 tabular-nums">
                          {ev.status === 'cancelled'
                            ? 'Cancelled'
                            : isPast
                              ? 'Past'
                              : ev.max_attendees !== null
                                ? `${ev.goingCount} / ${ev.max_attendees} going`
                                : `${ev.goingCount} going`}
                        </span>
                      </div>
                      <h3 className="font-semibold text-base text-stone-900 break-words">{ev.title}</h3>
                      <p className="text-xs text-stone-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <CalendarDays size={14} className="text-[#f54900]" /> {ev.event_date} · {ev.event_time}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={14} className="text-[#f54900]" /> {ev.city}, {countryNameFor(ev.country_code)}
                        </span>
                      </p>
                      <p className="text-xs text-stone-600">
                        Venue: <span className="font-medium text-stone-800">{ev.venue}</span> · Host: {ev.host_name}
                      </p>
                      {ev.description && (
                        <p className="text-sm text-stone-700 break-words leading-relaxed">{ev.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                      <div className="flex flex-wrap gap-2">
                        {ev.status === 'active' && !isPast && (
                          <button
                            type="button"
                            className={ev.isGoing ? 'nd-secondary' : 'nd-primary'}
                            disabled={rsvpBusyId === ev.id || isFull}
                            onClick={() => void handleToggleRsvp(ev)}
                          >
                            {ev.isGoing ? <Check size={15} /> : <UserCheck size={15} />}
                            {rsvpBusyId === ev.id
                              ? 'Saving…'
                              : ev.isGoing
                                ? 'Going · Leave'
                                : isFull
                                  ? 'Full'
                                  : 'Join meetup'}
                          </button>
                        )}
                        {ev.isHost && ev.status === 'active' && (
                          <button
                            type="button"
                            className="nd-secondary"
                            onClick={() => setCancelTarget(ev)}
                          >
                            Cancel event
                          </button>
                        )}
                      </div>
                      {!ev.isHost && (
                        <button
                          type="button"
                          className="nd-link text-xs"
                          onClick={() => setReportTarget({ type: 'event', id: ev.id, label: ev.title })}
                        >
                          <Flag size={13} /> Report
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {!schemaPending && section === 'members' && (
        <div className="space-y-4">
          <section className="nd-card grid sm:grid-cols-2 gap-3">
            <label className="text-xs">
              Search opted-in members
              <input
                type="search"
                className={INPUT_CLS}
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="Name, city, skill, or bio"
              />
            </label>
            <label className="text-xs">
              Filter by country
              <select
                className={INPUT_CLS}
                value={memberCountry}
                onChange={(e) => setMemberCountry(e.target.value)}
              >
                <option value="">All countries</option>
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {loading ? (
            <section role="status" className="nd-card text-sm text-stone-600">
              Loading opted-in members…
            </section>
          ) : filteredMembers.length === 0 ? (
            <section className="nd-card nd-empty">
              <Users size={30} />
              <h3>No opted-in members match this filter</h3>
              <p>
                Member profiles are private by default. Only accounts that explicitly enable directory visibility appear here.
              </p>
              <button type="button" className="nd-secondary" onClick={() => setSection('profile')}>
                Manage my community visibility
              </button>
            </section>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMembers.map((m) => (
                <article key={m.user_id} className="nd-card nd-member-card flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3"><span className="nd-member-avatar" aria-hidden="true">{m.display_name.trim().slice(0,1).toUpperCase()}</span>
                      <h3 className="font-semibold text-base text-stone-900 break-words">
                        {m.display_name}
                        {m.user_id === ownerId && <span className="text-xs text-stone-500 font-normal"> (You)</span>}
                      </h3>
                    </div>
                    {(m.home_city || m.country_code) && (
                      <p className="text-xs text-stone-600 flex items-center gap-1.5">
                        {m.country_code ? (
                          <CountryFlag code={m.country_code} name={countryNameFor(m.country_code)} size="xs" />
                        ) : (
                          <MapPin size={13} className="text-[#f54900]" />
                        )}
                        {[m.home_city, m.country_code ? countryNameFor(m.country_code) : ''].filter(Boolean).join(', ')}
                      </p>
                    )}
                    {m.bio && <p className="text-sm text-stone-700 break-words">{m.bio}</p>}
                    {m.skills.length > 0 && (
                      <div className="nd-city-chips" aria-label="Member skills">{m.skills.map((skill,i)=><span key={skill+i}>{skill}</span>)}</div>
                    )}
                  </div>
                  {m.user_id !== ownerId && (
                    <div className="pt-2 border-t border-stone-100 flex justify-end">
                      <button
                        type="button"
                        className="nd-link text-xs"
                        onClick={() => setReportTarget({ type: 'profile', id: m.user_id, label: m.display_name })}
                      >
                        <Flag size={13} /> Report
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {!schemaPending && section === 'profile' && (
        <form onSubmit={(e) => void handleSaveProfile(e)} className="nd-card space-y-4">
          <div className="nd-section-head">
            <h2 className="font-semibold">My community profile & privacy</h2>
            <span className="text-xs text-stone-500">Private by default</span>
          </div>
          <p className="text-xs text-stone-600">
            Your email address, finances, trips, and documents are never shared in Community. Only the fields you save below appear if you turn on directory visibility.
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-xs">
              Display name
              <input
                required
                minLength={2}
                maxLength={80}
                className={INPUT_CLS}
                value={profileDraft.displayName}
                onChange={(e) => setProfileDraft((d) => ({ ...d, displayName: e.target.value }))}
                placeholder="How members should see your name"
              />
            </label>
            <label className="text-xs">
              Current city (optional)
              <input
                maxLength={80}
                className={INPUT_CLS}
                value={profileDraft.homeCity}
                onChange={(e) => setProfileDraft((d) => ({ ...d, homeCity: e.target.value }))}
                placeholder="City only — never exact address"
              />
            </label>
            <label className="text-xs">
              Country (optional)
              <select
                className={INPUT_CLS}
                value={profileDraft.countryCode}
                onChange={(e) => setProfileDraft((d) => ({ ...d, countryCode: e.target.value }))}
              >
                <option value="">Prefer not to list</option>
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              Skills or topics (comma-separated, up to 8)
              <input
                className={INPUT_CLS}
                value={profileDraft.skillsText}
                onChange={(e) => setProfileDraft((d) => ({ ...d, skillsText: e.target.value }))}
                placeholder="e.g., Product, TypeScript, Writing"
              />
            </label>
            <label className="text-xs sm:col-span-2">
              Short bio (optional, max 400 characters)
              <textarea
                rows={3}
                maxLength={400}
                className={INPUT_CLS}
                value={profileDraft.bio}
                onChange={(e) => setProfileDraft((d) => ({ ...d, bio: e.target.value }))}
                placeholder="What you work on or what kind of meetups you enjoy"
              />
            </label>
          </div>
          <label className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              className="mt-1"
              checked={profileDraft.isDiscoverable}
              onChange={(e) => setProfileDraft((d) => ({ ...d, isDiscoverable: e.target.checked }))}
            />
            <span>
              <strong>Show my profile in the signed-in Member Directory</strong>
              <span className="block text-xs text-stone-600 mt-0.5">
                You can turn this off or delete your community profile at any time.
              </span>
            </span>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div>
              {myProfile && (
                <button
                  type="button"
                  className="nd-secondary"
                  disabled={profileSaving || removingProfile}
                  onClick={() => setConfirmRemoveProfile(true)}
                >
                  <Trash2 size={15} /> Remove profile
                </button>
              )}
            </div>
            <button type="submit" className="nd-primary" disabled={profileSaving}>
              {profileSaving ? 'Saving…' : 'Save community profile'}
            </button>
          </div>
        </form>
      )}

      {reportTarget && (
        <form onSubmit={(e) => void handleSubmitReport(e)} className="nd-card space-y-3 border-orange-200">
          <div className="nd-section-head">
            <h2 className="font-semibold text-sm">Report "{reportTarget.label}"</h2>
            <button type="button" className="nd-link text-xs" onClick={() => setReportTarget(null)}>
              Close
            </button>
          </div>
          <label className="text-xs block">
            Reason
            <select
              className={INPUT_CLS}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as ReportReason)}
            >
              {REPORT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs block">
            Additional details (optional)
            <textarea
              rows={2}
              maxLength={1000}
              className={INPUT_CLS}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Describe the issue clearly for moderation review"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="nd-secondary" disabled={reporting} onClick={() => setReportTarget(null)}>
              Cancel
            </button>
            <button type="submit" className="nd-primary" disabled={reporting}>
              {reporting ? 'Submitting…' : 'Submit report'}
            </button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={!!cancelTarget}
        title="Cancel this meetup?"
        message={
          cancelTarget
            ? `Cancelling "${cancelTarget.title}" will hide it from upcoming meetups and stop new RSVPs.`
            : ''
        }
        confirmLabel="Cancel meetup"
        destructive
        busy={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => void handleCancelEvent()}
      />

      <ConfirmDialog
        open={confirmRemoveProfile}
        title="Remove community profile?"
        message="Your profile will be deleted from the Community directory. Your main NomadOS account, trips, finances, and documents are not affected."
        confirmLabel="Remove profile"
        destructive
        busy={removingProfile}
        onCancel={() => setConfirmRemoveProfile(false)}
        onConfirm={() => void handleDeleteProfile()}
      />
    </div>
  );
}

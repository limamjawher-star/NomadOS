import React from 'react';
import {
  ArrowUpRight,
  Plane,
  Wallet,
  ShieldCheck,
  CalendarDays,
  MapPin,
  Plus,
  ArrowRight,
  UserRound,
  Users,
  Compass,
  Bell,
  ClipboardList,
} from 'lucide-react';
import {
  DestinationPhoto,
  findDestinationPhoto,
  defaultJourneyHeroPhoto,
  communityLifestylePhoto,
} from '../explore/destinationPhotos';
import { CountryFlag } from '../../components/ui/CountryFlag';
import { workspaceAdvice } from '../intelligence/assistant/localAssistant';
import type { NomadState } from '../../types';
import { workspaceMetrics, usd } from '../../utils/workspaceMetrics';
import { localToday, daysUntil } from '../../utils/compliance';
import { countRollingDays } from '../../utils/presenceDays';
import { SCHENGEN_COUNTRIES } from '../../utils/schengenCalculator';
import type { WorkspaceTab } from '../../components/navigation/Navigation';

interface Props {
  reminderCount?: number;
  state: NomadState;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenPricing: () => void;
  onOpenOnboarding: () => void;
  onToggleEventRSVP: (eventId: string) => void;
  onOpenCreateMeetup: () => void;
  onOpenCompliance: () => void;
  onOpenNewTrip: () => void;
}

export function HomeDashboard({
  state,
  onNavigateTab,
  onOpenOnboarding,
  onOpenCompliance,
  onOpenNewTrip,
  reminderCount = 0,
}: Props) {
  const today = localToday();
  const m = workspaceMetrics(state, today);
  const stays = state.schengenStays.filter((s) =>
    SCHENGEN_COUNTRIES.some((c) => c.code === s.countryCode)
  );
  const used = countRollingDays(stays, today);
  const next = m.active[0] || m.upcoming[0];
  const heroPhoto = next
    ? findDestinationPhoto(next.city, next.countryCode) || defaultJourneyHeroPhoto
    : defaultJourneyHeroPhoto;
  const name = state.user.name.trim().split(' ')[0];
  const currentDate = new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());
  const cities = [
    ...new Set([state.currentCity, ...m.upcoming.map((t) => t.city)].filter(Boolean)),
  ].slice(0, 5);
  const until = next ? daysUntil(next.arrivalDate, today) : null;

  const actions = [
    { label: 'Plan a trip', icon: Plane, run: onOpenNewTrip },
    { label: 'Explore places', icon: Compass, run: () => onNavigateTab('explore') },
    { label: 'Track spending', icon: Wallet, run: () => onNavigateTab('finance') },
    { label: 'Find people', icon: Users, run: () => onNavigateTab('social') },
  ];

  return (
    <div id="home-dashboard-view" className="nd-consumer-home">
      <header className="nd-consumer-intro">
        <div>
          <p className="nd-eyebrow">{currentDate}</p>
          <h1 className="nd-page-title">
            {name && name !== 'Nomad' ? `Welcome back, ${name}.` : 'Make anywhere home.'}
          </h1>
          {state.currentCity && (
            <p className="text-sm text-stone-600 mt-1.5 inline-flex items-center gap-1.5">
              <MapPin size={15} className="text-[#f54900]" />
              {state.currentCity}
            </p>
          )}
        </div>
        <button type="button" className="nd-primary" onClick={onOpenNewTrip}>
          <Plus size={18} /> Plan a trip
        </button>
      </header>

      <div className="nd-home-hero-grid">
        <section className="nd-journey-hero nd-journey-photo">
          <DestinationPhoto
            key={heroPhoto.code + (next?.id || 'default')}
            image={next?.coverUrl || heroPhoto.image}
            label={next ? `${next.city}, ${next.country}` : `${heroPhoto.city}, ${heroPhoto.country}`}
            countryCode={next?.countryCode || heroPhoto.code}
            priority
          />
          <div className="nd-hero-copy">
            <p className="nd-eyebrow text-[#c23900]">
              {next
                ? until !== null && until <= 0
                  ? 'Current stay'
                  : 'Next destination'
                : 'Your next chapter'}
            </p>
            <h2 className="flex items-center gap-2.5 flex-wrap">
              {next && <CountryFlag code={next.countryCode} name={next.country} size="sm" />}
              <span>{next ? `${next.city}, ${next.country}` : 'Where to next?'}</span>
            </h2>
            <p>
              {next
                ? `${next.arrivalDate} – ${next.departureDate}`
                : 'Add a destination to track dates, stays, and reminders.'}
            </p>
            {next && until !== null && until > 0 && (
              <p className="font-semibold text-[#c23900] tabular-nums">
                In {until} {until === 1 ? 'day' : 'days'}
              </p>
            )}
            <button
              type="button"
              className="nd-primary"
              onClick={next ? () => onNavigateTab('travel') : onOpenNewTrip}
            >
              {next ? 'Open travel' : 'Plan first trip'} <ArrowRight size={16} />
            </button>
          </div>
        </section>

        <section className="nd-community-hero nd-community-photo">
          <DestinationPhoto
            image={communityLifestylePhoto.image}
            label="NomadOS Community"
            priority
          />
          <div className="nd-community-copy">
            <h2>Find your people.</h2>
            <p className="text-sm text-stone-600 mt-1">Meet remote workers in your cities.</p>
          </div>
          {cities.length > 0 && (
            <div className="nd-city-chips">
              {cities.map((city) => (
                <span key={city}>{city}</span>
              ))}
            </div>
          )}
          <button
            type="button"
            className="nd-secondary"
            onClick={() => onNavigateTab('social')}
          >
            Explore community <ArrowUpRight size={16} />
          </button>
        </section>
      </div>

      <section aria-label="Quick actions" className="nd-quick-actions">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            className="nd-quick-action"
            onClick={a.run}
          >
            <span>
              <a.icon size={21} strokeWidth={1.85} />
            </span>
            <strong>{a.label}</strong>
            <ArrowUpRight size={15} className="nd-action-arrow" />
          </button>
        ))}
      </section>

      {!state.hasCompletedOnboarding && (
        <section className="nd-onboarding-strip">
          <UserRound size={21} />
          <div>
            <strong>Personalize your workspace</strong>
            <p>Set your name and current city.</p>
          </div>
          <button type="button" className="nd-secondary" onClick={onOpenOnboarding}>
            Set up profile
          </button>
        </section>
      )}

      <section>
        <div className="nd-section-head">
          <h2>Essentials</h2>
          <button type="button" className="nd-link" onClick={() => onNavigateTab('alerts')}>
            All reminders <ArrowRight size={15} />
          </button>
        </div>
        <div className="nd-essentials-grid">
          <button type="button" className="nd-card text-left cursor-pointer" onClick={onOpenCompliance}>
            <div className="nd-metric-label">
              Schengen days <ShieldCheck size={18} className="text-[#f54900]" />
            </div>
            <p className="nd-metric">
              {used}
              <span className="text-base text-stone-500 font-normal"> / 90</span>
            </p>
            <div className="nd-progress">
              <div style={{ width: `${Math.min(100, (used / 90) * 100)}%` }} />
            </div>
            <p className="text-xs text-stone-500 mt-2">
              {stays.length ? 'Rolling 180-day window' : 'No stays logged'}
            </p>
          </button>

          <button
            type="button"
            className="nd-card text-left cursor-pointer"
            onClick={() => onNavigateTab('finance')}
          >
            <div className="nd-metric-label">
              This month <Wallet size={18} className="text-[#f54900]" />
            </div>
            <p className="nd-metric">{usd(m.monthSpend)}</p>
            <div className="nd-progress">
              <div
                style={{
                  width: m.budget ? `${Math.min(100, (m.monthSpend / m.budget) * 100)}%` : '0%',
                }}
              />
            </div>
            <p className="text-xs text-stone-500 mt-2">
              {m.budget ? `of ${usd(m.budget)} budget` : 'Set a monthly budget'}
            </p>
          </button>

          <button
            type="button"
            className="nd-card text-left cursor-pointer"
            onClick={() => onNavigateTab('alerts')}
          >
            <div className="nd-metric-label">
              Reminders <Bell size={18} className="text-[#f54900]" />
            </div>
            <p className="nd-metric">{reminderCount}</p>
            <p className="text-xs text-stone-500">
              {reminderCount ? 'Upcoming dates to review' : 'All caught up'}
            </p>
          </button>
        </div>
      </section>

      <div className="nd-home-hero-grid">
        <section className="nd-card">
          <div className="nd-section-head">
            <h2>Coming up</h2>
            <button type="button" className="nd-link" onClick={() => onNavigateTab('travel')}>
              All trips <ArrowRight size={15} />
            </button>
          </div>
          {m.upcoming.length ? (
            m.upcoming.slice(0, 4).map((t) => (
              <button
                key={t.id}
                type="button"
                className="nd-action-row text-left cursor-pointer"
                onClick={() => onNavigateTab('travel')}
              >
                <span className="nd-icon">
                  <CountryFlag code={t.countryCode} name={t.country} size="sm" />
                </span>
                <span className="flex-1 min-w-0">
                  <strong className="truncate">
                    {t.city}, {t.country}
                  </strong>
                  <small className="tabular-nums">
                    {t.arrivalDate} – {t.departureDate}
                  </small>
                </span>
                <ArrowRight size={16} />
              </button>
            ))
          ) : (
            <div className="nd-empty">
              <CalendarDays size={26} />
              <h3>No upcoming trips</h3>
              <p>Pick a destination and dates to get started.</p>
              <button type="button" className="nd-secondary" onClick={onOpenNewTrip}>
                Add a trip
              </button>
            </div>
          )}
        </section>

        <section className="nd-card">
          <div className="nd-section-head">
            <h2>Suggested next</h2>
            <button type="button" className="nd-link" onClick={() => onNavigateTab('ai')}>
              Assistant <ArrowRight size={15} />
            </button>
          </div>
          {workspaceAdvice(state, today)
            .slice(0, 2)
            .map((a) => (
              <button
                key={a.title}
                type="button"
                className="nd-action-row text-left cursor-pointer"
                onClick={() => onNavigateTab(a.tab)}
              >
                <span className="flex-1 min-w-0">
                  <strong>{a.title}</strong>
                  <small>{a.detail}</small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
          <button
            type="button"
            className="nd-action-row text-left cursor-pointer"
            onClick={() => onNavigateTab('life')}
          >
            <span className="nd-icon">
              <ClipboardList size={19} />
            </span>
            <span className="flex-1 min-w-0">
              <strong>Relocation checklist</strong>
              <small>Housing, tasks & budget</small>
            </span>
            <ArrowRight size={15} />
          </button>
        </section>
      </div>
    </div>
  );
}

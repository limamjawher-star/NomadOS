import React, { useMemo, useState } from 'react';
import { Compass, ExternalLink, Plane, ShieldCheck, ArrowUpRight, Search, X } from 'lucide-react';
import type { NomadCity, NomadState, TripDestination } from '../../types';
import { localToday, RULE_SOURCES } from '../../utils/compliance';
import { CountryFlag } from '../../components/ui/CountryFlag';
import { DestinationPhoto, destinationPhotos, findCountryPhoto } from './destinationPhotos';
import { buildCountrySummary, filterCountries, validateQuickTrip } from './exploreModel';

interface Props {
  state?: NomadState;
  onAddCityToTrip: (city: NomadCity) => void;
  onAddTrip?: (trip: TripDestination) => Promise<void> | void;
  onOpenPricing: () => void;
  isPro: boolean;
}

export function ExploreTab({ state, onAddCityToTrip, onAddTrip }: Props) {
  const today = localToday();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'schengen' | 'non-schengen' | 'mine'>('all');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [arrivalDate, setArrivalDate] = useState(today);
  const [departureDate, setDepartureDate] = useState(today);
  const [showAll, setShowAll] = useState(false);
  const [showDirectory, setShowDirectory] = useState(true);
  const detailsRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (country) detailsRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [country]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const matches = useMemo(
    () => filterCountries(query, filter, state),
    [query, filter, state]
  );

  const summary = useMemo(
    () => (country ? buildCountrySummary(country, today, state) : null),
    [country, today, state]
  );

  const summaryPhoto = summary ? findCountryPhoto(summary.code) : undefined;

  const handlePlanTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary || busy) return;
    setError('');
    setNotice('');
    const validationErr = validateQuickTrip(city, summary.code, arrivalDate, departureDate);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setBusy(true);
    try {
      if (onAddTrip) {
        await onAddTrip({
          id: crypto.randomUUID(),
          city: city.trim(),
          country: summary.name,
          countryCode: summary.code,
          arrivalDate,
          departureDate,
          accommodationStatus: 'Searching',
          housingCostUSD: 0,
          visaType: summary.isSchengen ? 'Schengen short-stay (verify)' : 'Verify entry rules',
          timezone: 'UTC',
          coverUrl: summaryPhoto?.image,
        });
      } else {
        onAddCityToTrip({
          id: crypto.randomUUID(),
          name: city.trim(),
          country: summary.name,
          countryCode: summary.code,
          region: summary.isSchengen ? 'Schengen Area' : 'International',
          nomadScore: 0,
          costPerMonthUSD: 0,
          internetSpeedMbps: 0,
          weather: '',
          weatherTempC: 0,
          safetyScore: 0,
          funScore: 0,
          coworkingSpacesCount: 0,
          highlights: [],
          imageUrl: summaryPhoto?.image,
        });
      }
      setNotice(`Added "${city.trim()}, ${summary.name}" to Travel.`);
      setCity('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save trip. Retry.');
    } finally {
      setBusy(false);
    }
  };

  const remoteCredits = destinationPhotos.filter((p) => p.source);

  return (
    <div id="explore-view" className="max-w-5xl mx-auto space-y-5">
      <header className="nd-consumer-intro nd-explore-intro">
        <div>
          <p className="nd-eyebrow">Discover</p>
          <h1 className="nd-page-title mt-1">Explore</h1>
          <p className="text-sm text-stone-600 mt-1">Browse countries, official rules, and plan your next stay.</p>
        </div>
        <Compass size={44} strokeWidth={1.25} className="text-[#f54900] shrink-0" aria-hidden="true" />
      </header>

      <section className="nd-discovery-search">
        <label>
          <Search size={20} aria-hidden="true" />
          <input
            aria-label="Search destinations"
            type="search"
            placeholder="Search a country or destination…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowAll(false);
              setShowDirectory(true);
            }}
          />
        </label>
        {query && (
          <button
            type="button"
            aria-label="Clear destination search"
            onClick={() => {
              setQuery('');
            }}
          >
            <X size={18} />
          </button>
        )}
      </section>

      {!query && filter === 'all' && (
        <section className="space-y-3">
          <div className="nd-section-head">
            <h2>Featured places</h2>
          </div>
          <div className="nd-photo-rail">
            {destinationPhotos.map((p) => (
              <button
                key={p.code}
                type="button"
                className="nd-photo-card"
                onClick={() => {
                  setCountry(p.code);
                  setCity(p.city);
                  setError('');
                  setNotice('');
                }}
              >
                <DestinationPhoto image={p.image} label={p.city} countryCode={p.code} />
                <strong className="flex items-center gap-1.5">
                  <CountryFlag code={p.code} name={p.country} size="xs" />
                  <span className="truncate">{p.city}</span>
                </strong>
                <span>
                  {p.country} <ArrowUpRight size={14} className="text-[#f54900] shrink-0" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {summary && (
        <section ref={detailsRef} className="nd-card space-y-4" style={{ scrollMarginTop: 100 }}>
          <div className="nd-country-banner">
            <DestinationPhoto
              image={summaryPhoto?.image}
              label={summary.name}
              countryCode={summary.code}
              priority
            />
            <div className="nd-country-banner-overlay">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <CountryFlag code={summary.code} name={summary.name} size="md" />
                  <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
                    {summary.name}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/25 px-3 py-1 text-xs font-medium text-white">
                  <ShieldCheck size={14} className="text-[#ff8a5b]" />
                  {summary.isSchengen
                    ? `Schengen · ${summary.schengenRemainingDays}/90 days left`
                    : 'Non-Schengen'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white/70 border border-stone-200/70 p-3.5">
              <p className="text-xs text-stone-500">Your trips</p>
              <p className="nd-metric">{summary.plannedTripsCount}</p>
            </div>
            <div className="rounded-2xl bg-white/70 border border-stone-200/70 p-3.5">
              <p className="text-xs text-stone-500">Logged stays</p>
              <p className="nd-metric">{summary.recordedStaysCount}</p>
            </div>
            <div className="rounded-2xl bg-white/70 border border-stone-200/70 p-3.5">
              <p className="text-xs text-stone-500">Tax days</p>
              <p className="nd-metric">
                {summary.taxDaysRecorded !== null ? `${summary.taxDaysRecorded}d` : '—'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-stone-700">Official links</p>
            {summary.officialLinks.length > 0 ? (
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                {summary.officialLinks.map((link) => (
                  <a
                    className="nd-link"
                    key={link.url}
                    href={link.url}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {link.label} <ExternalLink size={13} />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs text-stone-500">
                Verify entry requirements with the official embassy.
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => void handlePlanTrip(e)}
            className="rounded-2xl border border-[#f54900]/15 bg-[#fff3ed]/65 p-4 space-y-3"
          >
            <h3 className="font-semibold text-sm flex items-center gap-2 text-stone-900">
              <Plane size={16} className="text-[#f54900]" /> Plan a trip to {summary.name}
            </h3>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <label className="text-xs font-medium text-stone-700">
                City
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  className="block w-full mt-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={summaryPhoto?.city || `City in ${summary.name}`}
                />
              </label>
              <label className="text-xs font-medium text-stone-700">
                Arrival
                <input
                  required
                  type="date"
                  className="block w-full mt-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                  value={arrivalDate}
                  onChange={(e) => setArrivalDate(e.target.value)}
                />
              </label>
              <label className="text-xs font-medium text-stone-700">
                Departure
                <input
                  required
                  type="date"
                  min={arrivalDate}
                  className="block w-full mt-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                />
              </label>
            </div>
            {error && (
              <p role="alert" className="text-xs text-red-700">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="text-xs text-emerald-800 font-medium">
                {notice}
              </p>
            )}
            <button type="submit" className="nd-primary" disabled={busy}>
              <Plane size={15} /> {busy ? 'Adding trip…' : 'Add to my trips'}
            </button>
          </form>
        </section>
      )}

      <section className="nd-card space-y-4">
        <div className="nd-section-head">
          <h2>Countries</h2>
          <button
            type="button"
            className="nd-link"
            aria-expanded={showDirectory}
            onClick={() => setShowDirectory((v) => !v)}
          >
            {showDirectory ? 'Hide directory' : 'Browse all countries'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Country scope filter">
          {(
            [
              ['all', 'All'],
              ['schengen', 'Schengen'],
              ['non-schengen', 'Non-Schengen'],
              ['mine', 'My countries'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setFilter(id);
                setShowAll(false);
                setShowDirectory(true);
              }}
              className={filter === id ? 'nd-primary' : 'nd-secondary'}
            >
              {label}
            </button>
          ))}
        </div>

        {showDirectory && (
          <div className="space-y-3">
            <div className="nd-destination-grid" aria-label="Destination cards">
              {(showAll ? matches : matches.slice(0, 12)).map((c) => {
                const countryVisual = findCountryPhoto(c.code);
                return (
                  <button
                    key={c.code}
                    type="button"
                    aria-pressed={country === c.code}
                    className="nd-destination-card"
                    onClick={() => {
                      setCountry(c.code);
                      setCity(countryVisual?.city || '');
                      setError('');
                      setNotice('');
                    }}
                  >
                    {countryVisual ? (
                      <span className="nd-destination-art nd-destination-art-photo">
                        <img
                          src={countryVisual.image}
                          alt={c.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                        />
                        <span className="nd-destination-flag-badge">
                          <CountryFlag code={c.code} name={c.name} size="xs" />
                          <span>{c.code}</span>
                        </span>
                      </span>
                    ) : (
                      <span className="nd-destination-art" aria-hidden="true">
                        <CountryFlag code={c.code} name={c.name} size="md" />
                        <span className="text-sm font-semibold">{c.code}</span>
                      </span>
                    )}
                    <span className="nd-destination-name">{c.name}</span>
                    <span className="text-xs text-stone-500">
                      Country guide <ArrowUpRight size={13} className="inline text-[#f54900]" />
                    </span>
                  </button>
                );
              })}
            </div>
            {!matches.length && (
              <p className="text-sm text-stone-500">No countries match your search.</p>
            )}
            {matches.length > 12 && (
              <button
                type="button"
                className="nd-secondary"
                onClick={() => setShowAll((v) => !v)}
              >
                {showAll ? 'Show fewer' : `Show all ${matches.length} countries`}
              </button>
            )}
          </div>
        )}
      </section>

      <details className="nd-card space-y-2.5">
        <summary className="font-semibold text-sm cursor-pointer">Official European portals</summary>
        <div className="pt-1 space-y-1">
          {[
            { label: 'EU immigration portal', url: RULE_SOURCES.residency },
            { label: 'Schengen short-stay calculator', url: RULE_SOURCES.calculator },
            { label: 'Applying for a Schengen visa', url: RULE_SOURCES.visa },
          ].map((x) => (
            <a className="nd-link flex" key={x.url} href={x.url} target="_blank" rel="noreferrer">
              {x.label} <ExternalLink size={14} />
            </a>
          ))}
        </div>
      </details>

      {remoteCredits.length > 0 && (
        <details className="nd-photo-credits">
          <summary>Photo credits</summary>
          {remoteCredits.map((p) => (
            <a
              key={p.code}
              href={p.source}
              target="_blank"
              rel="noreferrer"
              className="underline mr-3"
            >
              {p.city} (Unsplash)
            </a>
          ))}
        </details>
      )}
    </div>
  );
}

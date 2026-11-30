import React, { useMemo, useState } from 'react';
import { Compass, ExternalLink, Plane, ShieldCheck, ArrowUpRight, MapPin, Search, X } from 'lucide-react';
import type { NomadCity, NomadState, TripDestination } from '../../types';
import { localToday, RULE_SOURCES } from '../../utils/compliance';
import {DestinationPhoto,destinationPhotos} from './destinationPhotos';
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
  const [showDirectory,setShowDirectory]=useState(false);
  const detailsRef=React.useRef<HTMLDivElement>(null);
  React.useEffect(()=>{if(country)detailsRef.current?.scrollIntoView({block:'nearest',behavior:'instant'});},[country]);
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
        });
      }
      setNotice(`Added "${city.trim()}, ${summary.name}" (${arrivalDate} – ${departureDate}) to Travel.`);
      setCity('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save trip. Retry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="explore-view" className="max-w-5xl mx-auto space-y-5">
      <header className="nd-consumer-intro nd-explore-intro"><div><p className="nd-eyebrow">FIND YOUR NEXT HOME</p>
        <h1 className="nd-page-title mt-2">Explore</h1>
        <p className="text-sm text-stone-600 mt-2">
          Find a destination, check official guidance and turn your idea into a trip.
        </p></div><Compass size={48} strokeWidth={1.1} className="text-orange-700 shrink-0" aria-hidden="true"/>
      </header>

      <section className="nd-discovery-search"><label><Search size={21} aria-hidden="true"/><input aria-label="Search destinations" type="search" placeholder="Where would you like to go?" value={query} onChange={e=>{setQuery(e.target.value);setShowAll(false);setShowDirectory(true);}}/></label>{query&&<button type="button" aria-label="Clear destination search" onClick={()=>{setQuery('');setShowDirectory(false);}}><X size={18}/></button>}</section>
      {!query&&filter==='all'&&<section className="space-y-3"><div className="nd-section-head"><h2>Places to explore</h2><span className="text-xs text-stone-500">Selected destinations</span></div><div className="nd-photo-rail">{destinationPhotos.map(p=><button key={p.code} type="button" className="nd-photo-card" onClick={()=>{setCountry(p.code);setCity(p.city);setError('');setNotice('');}}><DestinationPhoto image={p.image} label={p.city}/><strong>{p.city}</strong><span>{p.country} <ArrowUpRight size={14}/></span></button>)}</div></section>}
      <section className="nd-card space-y-4">
        <div className="nd-section-head"><h2>Country guides</h2><button type="button" className="nd-link" aria-expanded={showDirectory} onClick={()=>setShowDirectory(v=>!v)}>{showDirectory?'Hide directory':'Browse all countries'}</button></div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Country scope filter">
          {(
            [
              ['all', 'All countries'],
              ['schengen', 'Schengen Area'],
              ['non-schengen', 'Non-Schengen'],
              ['mine', 'In my records'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {setFilter(id);setShowAll(false);setShowDirectory(true);}}
              className={filter === id ? 'nd-primary' : 'nd-secondary'}
            >
              {label}
            </button>
          ))}
        </div>

        {showDirectory&&<div className="space-y-3"><div className="nd-destination-grid" aria-label="Destination cards">
          {(showAll?matches:matches.slice(0,12)).map(c=><button key={c.code} type="button" aria-pressed={country===c.code} className="nd-destination-card" onClick={()=>{setCountry(c.code);setCity('');setError('');setNotice('');}}><span className="nd-destination-art" aria-hidden="true"><MapPin size={25} strokeWidth={1.5}/><span>{c.code}</span></span><span className="nd-destination-name">{c.name}</span><span className="text-xs text-stone-600">Country guide <ArrowUpRight size={13} className="inline"/></span></button>)}
        </div>
        {!matches.length&&<p className="text-sm text-stone-600">No countries match. Try another search.</p>}
        {matches.length>12&&<button type="button" className="nd-secondary" onClick={()=>setShowAll(v=>!v)}>{showAll?'Show fewer countries':'Show all '+matches.length+' countries'}</button>}</div>}
        {summary && (
          <div ref={detailsRef} className="space-y-4 pt-2 border-t border-stone-100" style={{scrollMarginTop:100}}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-stone-900">{summary.name}</h3>
              <span className="text-xs font-medium text-stone-700 inline-flex items-center gap-1">
                <ShieldCheck size={14} className="text-orange-700" />
                {summary.isSchengen
                  ? `Schengen Area · ${summary.schengenRemainingDays} / 90 rolling days left`
                  : 'Outside Schengen 90/180 zone'}
              </span>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="text-xs text-stone-600">Your trips here</p>
                <p className="nd-metric">{summary.plannedTripsCount}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="text-xs text-stone-600">Recorded short stays</p>
                <p className="nd-metric">{summary.recordedStaysCount}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="text-xs text-stone-600">Recorded tax presence</p>
                <p className="nd-metric">
                  {summary.taxDaysRecorded !== null ? `${summary.taxDaysRecorded}d` : 'None'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-stone-700">Official resources</p>
              {summary.officialLinks.length > 0 ? (
                summary.officialLinks.map((link) => (
                  <a
                    className="nd-link flex"
                    key={link.url}
                    href={link.url}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {link.label} <ExternalLink size={14} />
                  </a>
                ))
              ) : (
                <p className="text-sm text-stone-600">
                  No reviewed country-specific guide yet. Check the destination&apos;s official immigration authority and embassy.
                </p>
              )}
            </div>

            <form onSubmit={(e) => void handlePlanTrip(e)} className="rounded-xl border border-stone-200 bg-stone-50/60 p-4 space-y-3">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <Plane size={16} className="text-orange-700" /> Plan a trip to {summary.name}
              </h3>
              <div className="grid sm:grid-cols-3 gap-2">
                <label className="text-xs">
                  City
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    className="block w-full mt-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={`City in ${summary.name}`}
                  />
                </label>
                <label className="text-xs">
                  Arrival date
                  <input
                    required
                    type="date"
                    className="block w-full mt-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                    value={arrivalDate}
                    onChange={(e) => setArrivalDate(e.target.value)}
                  />
                </label>
                <label className="text-xs">
                  Departure date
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
                <p role="status" className="text-xs text-emerald-800">
                  {notice}
                </p>
              )}
              <button type="submit" className="nd-primary" disabled={busy}>
                <Plane size={15} /> {busy ? 'Adding trip…' : 'Add to my trips'}
              </button>
            </form>
          </div>
        )}

        <p className="text-xs text-stone-500">
          Destination guides use your records and reviewed official links. Live city costs and rankings are not available.
        </p>
      </section>

      <details className="nd-card space-y-3"><summary className="font-semibold cursor-pointer">Official European resources</summary>
        {[
          { label: 'EU immigration portal', url: RULE_SOURCES.residency },
          { label: 'Schengen short-stay calculator', url: RULE_SOURCES.calculator },
          { label: 'Applying for a Schengen visa', url: RULE_SOURCES.visa },
        ].map((x) => (
          <a className="nd-link flex" key={x.url} href={x.url} target="_blank" rel="noreferrer">
            {x.label} <ExternalLink size={14} />
          </a>
        ))}
        <p className="text-xs text-stone-500">Links are references, not personalized eligibility decisions.</p>
      </details>
      <p className="text-xs text-stone-500">Destination photos: {destinationPhotos.map(p=><a key={p.code} href={p.source} target="_blank" rel="noreferrer" className="underline mr-2">{p.city} (Unsplash)</a>)}</p>
    </div>
  );
}

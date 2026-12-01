import React, { useEffect, useRef, useState } from 'react';
import { MapPin, ClipboardList, Home, Wallet, Download, Save, Plus, Trash2 } from 'lucide-react';
import { COUNTRY_OPTIONS, localToday } from '../../utils/compliance';
import { usd } from '../../utils/workspaceMetrics';
import { CountryFlag } from '../../components/ui/CountryFlag';
import { DestinationPhoto, findCountryPhoto } from '../explore/destinationPhotos';
import {
  addTemplates,
  blankPlan,
  housing,
  legacyTasks,
  planStats,
  purposes,
  sources,
  stages,
  validatePlan,
  type Plan,
  type Stage,
  type Task,
} from './relocationModel';
import { loadPlan, savePlan } from './relocationService';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';

const field = 'block w-full mt-1 rounded-xl border border-stone-200 p-2.5 bg-white/90 text-sm';

export function RelocationWorkspace({ ownerId, onSignIn }: { ownerId?: string; onSignIn: () => void }) {
  const [plan, setPlan] = useState<Plan>(blankPlan);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState(!ownerId);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [confirmReload, setConfirmReload] = useState(false);
  const [title, setTitle] = useState('');
  const [stage, setStage] = useState<Stage>('Prepare');
  const [due, setDue] = useState('');
  const lock = useRef(false);
  const [legacy] = useState(() => {
    if (!ownerId) return [];
    try {
      return legacyTasks(JSON.parse(localStorage.getItem('nomados-life-v1:' + ownerId) || '[]'));
    } catch {
      return [];
    }
  });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!ownerId) return;
    let active = true;
    setLoaded(false);
    setError(false);
    setMessage('');
    loadPlan(ownerId)
      .then((r) => {
        if (active) {
          setPlan(r.plan);
          setRevision(r.revision);
          setLoaded(true);
          setDirty(false);
        }
      })
      .catch(() => {
        if (active) {
          setError(true);
          setMessage('Could not load your cloud plan. Retry before editing.');
        }
      });
    return () => {
      active = false;
    };
  }, [ownerId, reload]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = (patch: Partial<Plan>) => {
    setPlan((p) => ({ ...p, ...patch }));
    setDirty(true);
    setMessage('');
  };

  const editTask = (id: string, patch: Partial<Task>) =>
    change({ tasks: plan.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });

  const save = async () => {
    if (!ownerId || !loaded || lock.current) return;
    const issue = validatePlan(plan);
    if (issue) {
      setError(true);
      setMessage(issue);
      return;
    }
    lock.current = true;
    setBusy(true);
    setMessage('');
    setError(false);
    try {
      const r = await savePlan(ownerId, plan, revision);
      setRevision(r);
      setDirty(false);
      setMessage('Plan saved to your account.');
    } catch (e) {
      setError(true);
      setMessage(e instanceof Error ? e.message : 'Could not save. Draft retained.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const stats = planStats(plan, localToday());
  const dest = COUNTRY_OPTIONS.find((c) => c.code === plan.country_code);
  const destPhoto = plan.country_code ? findCountryPhoto(plan.country_code) : undefined;

  const exportDraft = () => {
    const u = URL.createObjectURL(new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = u;
    a.download = 'nomados-relocation-plan.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  };

  const inputAmount = (label: string, k: 'monthly_rent' | 'deposit' | 'moving_cost' | 'other_cost' | 'budget') => (
    <label className="text-xs font-medium text-stone-600 block">
      {label} (USD)
      <input
        type="number"
        min={0}
        max={100000000}
        step=".01"
        value={plan[k]}
        onChange={(e) => change({ [k]: e.target.value === '' ? 0 : Number(e.target.value) })}
        className={field}
      />
    </label>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <header className="nd-consumer-intro nd-explore-intro">
        <div>
          <p className="nd-eyebrow">Your next home</p>
          <h1 className="nd-page-title mt-1">Relocation</h1>
          <p className="text-sm text-stone-600 mt-1">Housing, budget, and arrival checklist.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="nd-secondary" disabled={!loaded || busy} onClick={exportDraft}>
            <Download size={16} /> Export
          </button>
          {ownerId ? (
            <button type="button" className="nd-primary" disabled={!loaded || busy || !dirty} onClick={() => void save()}>
              <Save size={16} /> {busy ? 'Saving…' : 'Save plan'}
            </button>
          ) : (
            <button type="button" className="nd-primary" onClick={onSignIn}>
              Sign in to save
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
        <span>
          {ownerId
            ? loaded
              ? dirty
                ? 'Unsaved changes'
                : 'Synced to your account'
              : 'Loading cloud plan…'
            : 'Guest preview · Sign in to save across devices.'}
        </span>
        {ownerId && (
          <button
            type="button"
            className="nd-link"
            disabled={busy}
            onClick={() => {
              if (!dirty) setReload((n) => n + 1);
              else setConfirmReload(true);
            }}
          >
            Reload cloud plan
          </button>
        )}
      </div>

      {message && (
        <p role="status" className={'rounded-2xl p-3 text-sm ' + (error ? 'bg-red-50 text-red-800' : 'bg-[#fff3ed] text-stone-800')}>
          {message}
        </p>
      )}

      {!loaded ? (
        <section className="nd-card">
          <p className="text-sm text-stone-600">Loading your relocation plan…</p>
        </section>
      ) : (
        <fieldset disabled={busy} className="space-y-5 min-w-0">
          <section className="nd-card space-y-4">
            {dest && (
              <div className="nd-country-banner">
                <DestinationPhoto image={destPhoto?.image} label={dest.name} countryCode={dest.code} />
                <div className="nd-country-banner-overlay">
                  <div className="flex items-center gap-2.5">
                    <CountryFlag code={dest.code} name={dest.name} size="md" />
                    <div>
                      <h2 className="text-xl font-semibold text-white">
                        {plan.city ? `${plan.city}, ${dest.name}` : dest.name}
                      </h2>
                      {plan.move_date && <p className="text-xs text-white/85 tabular-nums">Target move · {plan.move_date}</p>}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="nd-section-head">
              <h2>
                <MapPin size={18} className="inline mr-2 text-[#f54900]" />
                Destination
              </h2>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs font-medium text-stone-600">
                Country
                <select className={field} value={plan.country_code} onChange={(e) => change({ country_code: e.target.value })}>
                  <option value="">Choose country</option>
                  {COUNTRY_OPTIONS.map((c) => (
                    <option value={c.code} key={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-stone-600">
                City
                <input maxLength={100} className={field} value={plan.city} onChange={(e) => change({ city: e.target.value })} placeholder="e.g. Lisbon" />
              </label>
              <label className="text-xs font-medium text-stone-600">
                Move date
                <input type="date" className={field} value={plan.move_date} onChange={(e) => change({ move_date: e.target.value })} />
              </label>
              <label className="text-xs font-medium text-stone-600">
                Purpose
                <select className={field} value={plan.purpose} onChange={(e) => change({ purpose: e.target.value as Plan['purpose'] })}>
                  {purposes.map((p) => (
                    <option key={p} value={p}>
                      {p === 'remote' ? 'Remote work' : p.charAt(0).toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              className="nd-primary"
              disabled={!dest || !plan.city.trim() || !plan.move_date || plan.tasks.length >= 100}
              onClick={() => change({ tasks: addTemplates(plan) })}
            >
              <ClipboardList size={17} /> Generate checklist
            </button>
          </section>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="nd-card">
              <p className="nd-metric-label">Completed</p>
              <p className="nd-metric">
                {stats.done}/{plan.tasks.length}
              </p>
              <div className="nd-progress">
                <div style={{ width: (plan.tasks.length ? (stats.done / plan.tasks.length) * 100 : 0) + '%' }} />
              </div>
            </div>
            <div className="nd-card">
              <p className="nd-metric-label">Due in 30 days</p>
              <p className="nd-metric">{stats.upcoming}</p>
            </div>
            <div className="nd-card">
              <p className="nd-metric-label">Overdue</p>
              <p className={'nd-metric ' + (stats.overdue ? 'text-red-700' : '')}>{stats.overdue}</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <section className="nd-card space-y-3">
              <h2 className="font-semibold">
                <Home size={18} className="inline mr-2 text-[#f54900]" />
                Housing
              </h2>
              <label className="text-xs font-medium text-stone-600 block">
                Status
                <select className={field} value={plan.housing_status} onChange={(e) => change({ housing_status: e.target.value as Plan['housing_status'] })}>
                  {housing.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              {inputAmount('First month rent', 'monthly_rent')}
              {inputAmount('Deposit', 'deposit')}
            </section>

            <section className="nd-card space-y-3">
              <h2 className="font-semibold">
                <Wallet size={18} className="inline mr-2 text-[#f54900]" />
                Move budget
              </h2>
              {inputAmount('Moving and travel', 'moving_cost')}
              {inputAmount('Setup costs', 'other_cost')}
              {inputAmount('Available budget', 'budget')}
              <div className="border-t border-stone-200/70 pt-3 text-sm flex justify-between tabular-nums">
                <span>Estimated total</span>
                <strong>{usd(stats.total)}</strong>
              </div>
              <p className={'text-sm tabular-nums ' + (stats.remaining < 0 ? 'text-red-700' : 'text-stone-600')}>
                {stats.remaining >= 0 ? usd(stats.remaining) + ' remaining' : usd(-stats.remaining) + ' above budget'}
              </p>
            </section>
          </div>

          <section className="nd-card space-y-4">
            <div className="nd-section-head">
              <h2>Checklist & deadlines</h2>
              <span className="text-xs text-stone-500 tabular-nums">{plan.tasks.length}/100</span>
            </div>
            {legacy.length > 0 && (
              <button
                type="button"
                className="nd-secondary"
                disabled={plan.tasks.length >= 100}
                onClick={() =>
                  change({
                    tasks: [
                      ...plan.tasks,
                      ...legacy.filter((t) => !plan.tasks.some((x) => x.id === t.id)).slice(0, 100 - plan.tasks.length),
                    ],
                  })
                }
              >
                Import previous device checklist ({legacy.length})
              </button>
            )}
            {stages.map((s) => {
              const tasks = plan.tasks.filter((t) => t.stage === s);
              return (
                <div key={s} className="rounded-2xl border border-stone-200/75 bg-white/60 p-3.5">
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="text-sm font-semibold">{s}</h3>
                    <span className="text-xs text-stone-500 tabular-nums">
                      {tasks.filter((t) => t.done).length}/{tasks.length}
                    </span>
                  </div>
                  {!tasks.length && <p className="text-xs text-stone-500">No tasks yet.</p>}
                  {tasks.map((t) => (
                    <div key={t.id} className="border-t border-stone-100 py-3 space-y-2">
                      <div className="flex items-start gap-2">
                        <label className="flex items-start gap-2 flex-1 min-w-0 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={t.done}
                            onChange={(e) => editTask(t.id, { done: e.target.checked })}
                            className="mt-1 accent-[#f54900]"
                          />
                          <span className={t.done ? 'line-through text-stone-400' : 'text-stone-800'}>
                            {t.title}
                            {t.country && (
                              <small className="block text-stone-500">
                                {COUNTRY_OPTIONS.find((c) => c.code === t.country)?.name}
                              </small>
                            )}
                          </span>
                        </label>
                        <button
                          type="button"
                          aria-label={'Remove ' + t.title}
                          onClick={() => change({ tasks: plan.tasks.filter((x) => x.id !== t.id) })}
                          className="text-stone-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pl-6">
                        <label className="text-xs text-stone-600">
                          Due{' '}
                          <input
                            type="date"
                            value={t.due}
                            onChange={(e) => editTask(t.id, { due: e.target.value })}
                            className="border border-stone-200 rounded-lg px-2 py-1 bg-white"
                          />
                        </label>
                        {!t.done && t.due && t.due < localToday() && (
                          <span className="text-xs font-medium text-red-700">Overdue</span>
                        )}
                        {t.source && sources[t.source] && (
                          <a className="nd-link" target="_blank" rel="noreferrer" href={sources[t.source].url}>
                            {sources[t.source].label}
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
            <div className="grid sm:grid-cols-3 gap-2.5">
              <label className="text-xs font-medium text-stone-600">
                New task
                <input
                  className={field}
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Renew residence permit"
                />
              </label>
              <label className="text-xs font-medium text-stone-600">
                Stage
                <select className={field} value={stage} onChange={(e) => setStage(e.target.value as Stage)}>
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-stone-600">
                Due date
                <input type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} />
              </label>
            </div>
            <button
              type="button"
              className="nd-secondary"
              disabled={!title.trim() || plan.tasks.length >= 100}
              onClick={() => {
                change({
                  tasks: [...plan.tasks, { id: crypto.randomUUID(), title: title.trim(), stage, due, done: false }],
                });
                setTitle('');
                setDue('');
              }}
            >
              <Plus size={16} /> Add task
            </button>
          </section>

          {ownerId && (
            <button type="button" className="nd-primary" disabled={!dirty || busy} onClick={() => void save()}>
              <Save size={17} /> Save changes
            </button>
          )}
        </fieldset>
      )}

      <ConfirmDialog
        open={confirmReload}
        title="Discard unsaved edits?"
        message="Reloading your cloud plan will discard unsaved local edits."
        confirmLabel="Discard and reload"
        destructive
        busy={busy}
        onCancel={() => setConfirmReload(false)}
        onConfirm={() => {
          setConfirmReload(false);
          setReload((n) => n + 1);
        }}
      />
    </div>
  );
}

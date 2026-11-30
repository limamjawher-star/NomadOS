import React, { useEffect, useRef, useState } from 'react';
import { FolderLock, Download, Trash2, Upload, FileText, RefreshCw } from 'lucide-react';
import { daysUntil, localToday } from '../../utils/compliance';
import { ConfirmDialog } from '../../components/modals/ConfirmDialog';
import { categories, type VaultDocument } from './vaultModel';
import {
  listDocuments,
  uploadDocument,
  downloadDocument,
  removeDocument,
  recoverPendingDocument,
} from './vaultService';

const field = 'block w-full mt-1 rounded-xl border border-stone-200 p-2.5 text-sm';

export function DocumentVault({ owner, onSignIn }: { owner?: string; onSignIn: () => void }) {
  const [rows, setRows] = useState<VaultDocument[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState<'info' | 'error'>('info');
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<VaultDocument['category']>('other');
  const [expiry, setExpiry] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [ack, setAck] = useState(false);
  const [filter, setFilter] = useState('all');
  const [reload, setReload] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<VaultDocument | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const lock = useRef(false);

  useEffect(() => {
    if (!owner) return;
    let active = true;
    setLoaded(false);
    setLoading(true);
    setLoadError('');
    listDocuments(owner)
      .then((r) => {
        if (active) {
          setRows(r);
          setLoaded(true);
        }
      })
      .catch((e) => {
        if (active) {
          setLoadError(e instanceof Error ? e.message : 'Could not load vault records. Retry.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [owner, reload]);

  const run = async (fn: () => Promise<string | void>, fallbackSuccess: string, refresh = true) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    setNoticeTone('info');
    try {
      const msg = await fn();
      setNotice(typeof msg === 'string' ? msg : fallbackSuccess);
    } catch (e) {
      setNoticeTone('error');
      setNotice(e instanceof Error ? e.message : 'Action failed.');
    } finally {
      if (refresh) setReload((n) => n + 1);
      lock.current = false;
      setBusy(false);
    }
  };

  const today = localToday();
  const ready = rows.filter((r) => r.status === 'ready');
  const pendingCount = rows.filter((r) => r.status === 'pending').length;
  const due = ready.filter(
    (r) => r.expiry_date && daysUntil(r.expiry_date, today)! >= 0 && daysUntil(r.expiry_date, today)! <= 30
  ).length;
  const expired = ready.filter((r) => r.expiry_date && r.expiry_date < today).length;
  const filteredRows = rows.filter((d) => filter === 'all' || d.category === filter);

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <header className="nd-consumer-intro nd-explore-intro"><div>
        <p className="nd-eyebrow">YOUR PRIVATE SPACE</p>
        <h1 className="nd-page-title mt-2">Document vault</h1>
        <p className="mt-2 text-sm text-stone-600">Organize files and expiry dates in your account.</p></div><FolderLock size={42} strokeWidth={1.2} className="text-orange-700" aria-hidden="true"/>
      </header>

      <section className="nd-card space-y-2">
        <h2 className="font-semibold flex gap-2 items-center">
          <FolderLock size={20} className="text-orange-700" />
          Private storage beta
        </h2>
        <p className="text-sm text-stone-600">
          Files are stored in an account-restricted cloud bucket, not a public link. This is not end-to-end
          encrypted storage. Malware scanning and hosted isolation tests are not yet verified. Use only harmless
          test files; do not upload real passports, IDs, medical records or financial statements yet.
        </p>
      </section>

      {!owner ? (
        <section className="nd-card nd-empty">
          <FolderLock size={28} />
          <h3>Sign in to use the vault</h3>
          <p>Guest uploads are disabled.</p>
          <button className="nd-primary" onClick={onSignIn}>
            Sign in
          </button>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {[
              { n: 'Files', v: ready.length },
              { n: 'Due ≤30 days', v: due },
              { n: 'Past expiry', v: expired },
            ].map((x) => (
              <div className="nd-card" key={x.n}>
                <p className="nd-metric-label">{x.n}</p>
                <p className="nd-metric">{x.v}</p>
              </div>
            ))}
          </div>

          <section className="nd-card space-y-3">
            <div className="nd-section-head">
              <h2>Add a test document</h2>
              <span className="text-xs text-stone-500">PDF / JPG / PNG · 10 MiB</span>
            </div>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!file || !ack || !owner || !loaded) return;
                void run(async () => {
                  await uploadDocument(owner, file, label, category, expiry);
                  setFile(null);
                  setLabel('');
                  setExpiry('');
                  setAck(false);
                  if (inputRef.current) inputRef.current.value = '';
                }, 'Upload confirmed.');
              }}
            >
              <fieldset disabled={busy || !loaded} className="space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="text-xs">
                    Document label
                    <input
                      required
                      maxLength={100}
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      className={field}
                      placeholder="Example insurance"
                    />
                  </label>
                  <label className="text-xs">
                    Category
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as VaultDocument['category'])}
                      className={field}
                    >
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs">
                    Expiry date (optional)
                    <input
                      type="date"
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                      className={field}
                    />
                  </label>
                  <label className="text-xs">
                    File
                    <input
                      ref={inputRef}
                      type="file"
                      required
                      accept="application/pdf,image/jpeg,image/png"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className={field}
                    />
                  </label>
                </div>
                <label className="flex gap-2 items-start text-xs">
                  <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                  I am uploading a non-sensitive test file.
                </label>
                <button className="nd-primary" disabled={!ack || !file || busy || !loaded}>
                  <Upload size={17} /> {busy ? 'Working…' : 'Upload test file'}
                </button>
              </fieldset>
            </form>
          </section>

          <section className="nd-card space-y-3">
            <div className="nd-section-head">
              <h2>Your files</h2>
              <button className="nd-link" disabled={busy || loading} onClick={() => setReload((n) => n + 1)}>
                Reload
              </button>
            </div>
            {pendingCount > 0 && (
              <p role="status" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                {pendingCount} pending upload{pendingCount > 1 ? 's' : ''} detected. Use Recover to confirm a
                finished upload or clean up an orphaned record after 15 minutes.
              </p>
            )}
            {loadError && (
              <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
                {loadError}
              </p>
            )}
            {notice && (
              <p
                role={noticeTone === 'error' ? 'alert' : 'status'}
                className={
                  noticeTone === 'error'
                    ? 'text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5'
                    : 'text-sm text-stone-700 bg-stone-50 border border-stone-200 rounded-xl p-2.5'
                }
              >
                {notice}
              </p>
            )}
            <label className="text-xs block">
              Filter
              <select className={field} value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">All categories</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>

            {loading && !loaded ? (
              <p role="status" className="text-sm text-stone-500">
                Loading vault records…
              </p>
            ) : !loaded ? (
              <p className="text-sm text-stone-500">Vault not loaded. Use Reload to retry.</p>
            ) : !filteredRows.length ? (
              <div className="nd-empty">
                <FileText size={26} />
                <h3>{rows.length ? 'No files in this category' : 'No files yet'}</h3>
                <p>
                  {rows.length
                    ? 'Switch the category filter to view your other files.'
                    : 'Use an example file to test the vault.'}
                </p>
              </div>
            ) : (
              filteredRows.map((d) => (
                <div key={d.id} className="border-t border-stone-100 py-3 flex flex-wrap items-center gap-3">
                  <FileText className="text-orange-700 shrink-0" size={20} />
                  <div className="flex-1 min-w-[120px]">
                    <p className="font-semibold text-sm break-words">{d.label}</p>
                    <p className="text-xs text-stone-600">
                      {d.category} · {Math.ceil(d.size_bytes / 1024)} KiB · {d.status}
                    </p>
                    {d.expiry_date && (
                      <p className={'text-xs ' + (d.expiry_date < today ? 'text-red-700' : 'text-stone-600')}>
                        Expiry {d.expiry_date}
                      </p>
                    )}
                  </div>
                  {d.status === 'pending' && (
                    <button
                      type="button"
                      className="nd-secondary"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const outcome = await recoverPendingDocument(owner, d);
                          return outcome === 'confirmed'
                            ? 'Pending file confirmed and marked ready.'
                            : 'Orphaned pending record cleaned up.';
                        }, 'Recovery completed.')
                      }
                    >
                      <RefreshCw size={15} /> Recover
                    </button>
                  )}
                  <button
                    type="button"
                    className="nd-secondary"
                    disabled={busy || d.status !== 'ready'}
                    onClick={() => void run(() => downloadDocument(owner, d), 'Download requested.', false)}
                    aria-label={'Download ' + d.label}
                  >
                    <Download size={16} />
                  </button>
                  <button
                    type="button"
                    className="nd-secondary"
                    disabled={busy}
                    onClick={() => setPendingDelete(d)}
                    aria-label={'Delete ' + d.label}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
          </section>

          <ConfirmDialog
            open={!!pendingDelete}
            title="Delete document?"
            message={
              pendingDelete
                ? `Permanently remove "${pendingDelete.label}" and its cloud record?`
                : ''
            }
            confirmLabel="Delete file"
            destructive
            busy={busy}
            onCancel={() => setPendingDelete(null)}
            onConfirm={() => {
              const target = pendingDelete;
              setPendingDelete(null);
              if (target) {
                void run(() => removeDocument(owner, target), 'Deletion confirmed.');
              }
            }}
          />
        </>
      )}
    </div>
  );
}

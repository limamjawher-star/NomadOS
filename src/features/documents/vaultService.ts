import { supabase } from '../../lib/supabase';
import { validateFile, validMetadata, vaultPath, type VaultDocument } from './vaultModel';

const PAGE_LIMIT = 100;
const MAX_PAGES = 200;
const PENDING_GRACE_MS = 15 * 60 * 1000;

const inFlightUploads = new Set<string>();

async function ownerCheck(owner: string) {
  const r = await supabase.auth.getUser();
  if (r.error || r.data.user?.id !== owner) throw Error('Sign in again.');
}

const bucket = () => supabase.storage.from('documents');

function fileNameFromPath(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] || '';
}

async function storageObjectExists(owner: string, path: string): Promise<boolean> {
  const fileName = fileNameFromPath(path);
  const list = await bucket().list(owner + '/vault', { search: fileName, limit: 100 });
  if (list.error) throw Error('Could not verify cloud file presence.');
  return !!list.data?.some((x) => x.name === fileName);
}

/**
 * Stable keyset pagination over vault_documents ordered by primary key `id` until an empty page.
 * Handles arbitrary server row caps, rejects foreign/duplicate/out-of-order rows, and returns
 * records sorted newest-first by created_at (with deterministic id tie-break).
 */
export async function listDocuments(owner: string): Promise<VaultDocument[]> {
  await ownerCheck(owner);
  const all: VaultDocument[] = [];
  const seen = new Set<string>();
  let cursor = '';

  for (let page = 0; page < MAX_PAGES; page++) {
    let query = supabase
      .from('vault_documents')
      .select('*')
      .eq('user_id', owner)
      .order('id', { ascending: true })
      .limit(PAGE_LIMIT);

    if (cursor) {
      query = query.gt('id', cursor);
    }

    const r = await query;
    if (r.error) throw r.error;
    const rows = (r.data || []) as VaultDocument[];
    if (rows.length === 0) {
      return all.sort((a, b) => {
        const byDate = b.created_at.localeCompare(a.created_at);
        return byDate !== 0 ? byDate : b.id.localeCompare(a.id);
      });
    }

    for (const row of rows) {
      if (row.user_id !== owner) throw Error('Unexpected owner.');
      if (!row.id || seen.has(row.id) || (cursor && row.id <= cursor)) {
        throw Error('Vault list order could not be verified. Reload to retry.');
      }
      seen.add(row.id);
      cursor = row.id;
      all.push(row);
    }
  }

  throw Error('Vault pagination limit exceeded.');
}

function uploadFingerprint(
  owner: string,
  file: File,
  label: string,
  category: VaultDocument['category'],
  expiry: string
): string {
  return [owner, label.trim().toLowerCase(), category, expiry, file.name, file.size, file.lastModified].join('|');
}

export async function uploadDocument(
  owner: string,
  file: File,
  label: string,
  category: VaultDocument['category'],
  expiry: string
): Promise<void> {
  if (!validMetadata(label, category, expiry)) throw Error('Enter valid document details.');

  const key = uploadFingerprint(owner, file, label, category, expiry);
  if (inFlightUploads.has(key)) {
    throw Error('This file is already being uploaded. Wait for confirmation.');
  }

  inFlightUploads.add(key);
  try {
    const mime = await validateFile(file);
    const id = crypto.randomUUID();
    const path = vaultPath(owner, id, mime);

    await ownerCheck(owner);
    const row = await supabase
      .from('vault_documents')
      .insert({
        id,
        user_id: owner,
        label: label.trim(),
        category,
        expiry_date: expiry || null,
        mime_type: mime,
        size_bytes: file.size,
      })
      .select('id')
      .single();
    if (row.error || row.data?.id !== id) {
      throw Error('Document record not confirmed. Reload before retrying.');
    }

    await ownerCheck(owner);
    const upload = await bucket().upload(path, file, {
      contentType: mime,
      cacheControl: '0',
      upsert: false,
    });
    if (upload.error) {
      // Safe rollback: only remove pending metadata if we confirm no object exists in Storage.
      try {
        const exists = await storageObjectExists(owner, path);
        if (!exists) {
          await supabase
            .from('vault_documents')
            .delete()
            .eq('user_id', owner)
            .eq('id', id)
            .eq('status', 'pending');
          throw Error('Upload failed and no cloud file was stored. You can retry safely.');
        }
      } catch (cleanupErr) {
        if (cleanupErr instanceof Error && cleanupErr.message.startsWith('Upload failed and no cloud file')) {
          throw cleanupErr;
        }
      }
      throw Error('Upload not confirmed. A pending record remains; reload to review or recover it.');
    }

    await ownerCheck(owner);
    let ready = await supabase
      .from('vault_documents')
      .update({ status: 'ready' })
      .eq('user_id', owner)
      .eq('id', id)
      .eq('status', 'pending')
      .select('id')
      .single();

    if (ready.error || ready.data?.id !== id) {
      // One immediate retry before leaving a recoverable pending record.
      await ownerCheck(owner);
      ready = await supabase
        .from('vault_documents')
        .update({ status: 'ready' })
        .eq('user_id', owner)
        .eq('id', id)
        .eq('status', 'pending')
        .select('id')
        .single();
    }

    if (ready.error || ready.data?.id !== id) {
      throw Error('File uploaded, but status confirmation failed. Reload and use Recover on the pending record.');
    }
  } finally {
    inFlightUploads.delete(key);
  }
}

/**
 * Recovers an interrupted pending upload:
 * - If the file exists in private Storage, promotes metadata status to 'ready'.
 * - If the file is missing from Storage and past grace period (or user confirmed cleanup), removes orphaned metadata.
 */
export async function recoverPendingDocument(
  owner: string,
  d: VaultDocument
): Promise<'confirmed' | 'cleaned'> {
  if (d.user_id !== owner) throw Error('Unexpected owner.');
  if (d.status !== 'pending') throw Error('Only pending records can be recovered.');

  await ownerCheck(owner);
  const path = vaultPath(owner, d.id, d.mime_type);
  const exists = await storageObjectExists(owner, path);

  if (exists) {
    await ownerCheck(owner);
    const promoted = await supabase
      .from('vault_documents')
      .update({ status: 'ready' })
      .eq('user_id', owner)
      .eq('id', d.id)
      .eq('status', 'pending')
      .select('id')
      .single();
    if (promoted.error || promoted.data?.id !== d.id) {
      throw Error('Cloud file found, but status confirmation failed. Retry.');
    }
    return 'confirmed';
  }

  const createdMs = Date.parse(d.created_at);
  if (!Number.isNaN(createdMs) && Date.now() - createdMs < PENDING_GRACE_MS) {
    throw Error('No cloud file found yet. Wait 15 minutes if another upload is running, then retry recovery.');
  }

  await ownerCheck(owner);
  const gone = await supabase
    .from('vault_documents')
    .delete()
    .eq('user_id', owner)
    .eq('id', d.id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();
  if (gone.error || gone.data?.id !== d.id) {
    throw Error('Could not clean up orphaned pending record. Reload and retry.');
  }
  return 'cleaned';
}

export async function downloadDocument(owner: string, d: VaultDocument): Promise<void> {
  if (d.user_id !== owner || d.status !== 'ready') throw Error('File not ready.');
  await ownerCheck(owner);
  const r = await bucket().download(vaultPath(owner, d.id, d.mime_type));
  if (r.error || !r.data) throw Error('Download failed.');
  await ownerCheck(owner);
  const u = URL.createObjectURL(new Blob([r.data], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = u;
  a.download = 'nomados-' + d.id + '.' + d.mime_type.split('/')[1].replace('jpeg', 'jpg');
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

export async function removeDocument(owner: string, d: VaultDocument): Promise<void> {
  if (d.user_id !== owner) throw Error('Unexpected owner.');
  const createdMs = Date.parse(d.created_at);
  if (d.status === 'pending' && !Number.isNaN(createdMs) && Date.now() - createdMs < PENDING_GRACE_MS) {
    throw Error('Pending upload may still be running. Try again after 15 minutes or use Recover.');
  }
  await ownerCheck(owner);
  const path = vaultPath(owner, d.id, d.mime_type);
  const r = await bucket().remove([path]);
  if (r.error) throw Error('File deletion was not confirmed. Metadata retained.');
  const stillExists = await storageObjectExists(owner, path);
  if (stillExists) throw Error('Could not confirm file removal. Metadata retained.');
  await ownerCheck(owner);
  const gone = await supabase
    .from('vault_documents')
    .delete()
    .eq('user_id', owner)
    .eq('id', d.id)
    .select('id')
    .maybeSingle();
  if (gone.error || gone.data?.id !== d.id) {
    throw Error('File removed but record deletion not confirmed. Reload to review.');
  }
}

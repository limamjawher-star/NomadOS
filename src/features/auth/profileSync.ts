import type { User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { safePreferences } from './profilePreferences';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CURRENCY_RE = /^[A-Z]{3}$/;

export interface ProfileRow {
  id: string;
  first_name: string | null;
  last_name: string | null;
  home_currency: string;
  timezone: string;
}

export function splitDisplayName(raw?: string | null): { first_name: string | null; last_name: string | null } {
  const cleaned = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, 80) : '';
  if (!cleaned) return { first_name: null, last_name: null };
  const idx = cleaned.indexOf(' ');
  if (idx === -1) return { first_name: cleaned, last_name: null };
  const first = cleaned.slice(0, idx).trim().slice(0, 80) || null;
  const last = cleaned.slice(idx + 1).trim().slice(0, 80) || null;
  return { first_name: first, last_name: last };
}

export function safeCurrency(input?: string | null): string {
  const code = typeof input === 'string' ? input.trim().toUpperCase() : '';
  return CURRENCY_RE.test(code) ? code : 'USD';
}

export function safeTimezone(input?: string | null): string {
  const raw = typeof input === 'string' ? input.trim().slice(0, 64) : '';
  if (raw) {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: raw });
      return raw;
    } catch {
      // Fall through to browser timezone or UTC
    }
  }
  try {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof detected === 'string' && detected.trim().length > 0 && detected.length <= 64) {
      return detected.trim();
    }
  } catch {
    // Ignore Intl failure in restricted runtimes
  }
  return 'UTC';
}

export function isEligibleProfileUser(user: User | null | undefined): user is User {
  if (!user || !UUID_RE.test(user.id)) return false;
  if ((user as { is_anonymous?: boolean }).is_anonymous === true) return false;
  return !!user.email_confirmed_at;
}

function resolvePreferredName(user: User, preferencesOverride?: unknown): string {
  const prefs = safePreferences(preferencesOverride ?? user.user_metadata?.nomados_preferences);
  if (prefs.name) return prefs.name;
  const metaFirst = typeof user.user_metadata?.first_name === 'string' ? user.user_metadata.first_name.trim() : '';
  const metaLast = typeof user.user_metadata?.last_name === 'string' ? user.user_metadata.last_name.trim() : '';
  return [metaFirst, metaLast].filter(Boolean).join(' ').slice(0, 80);
}

/**
 * Idempotently ensures the authenticated confirmed account has a public.profiles row.
 * Preserves any existing profile fields and never overwrites user_metadata preferences.
 */
export async function ensureProfileRecord(user: User): Promise<'created' | 'existing' | 'updated' | 'skipped'> {
  if (!isEligibleProfileUser(user)) return 'skipped';

  const existing = await supabase
    .from('profiles')
    .select('id,first_name,last_name,home_currency,timezone')
    .eq('id', user.id)
    .maybeSingle();

  if (existing.error) throw existing.error;

  const { first_name, last_name } = splitDisplayName(resolvePreferredName(user));

  if (!existing.data) {
    const insertRes = await supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          first_name,
          last_name,
          home_currency: safeCurrency(user.user_metadata?.home_currency),
          timezone: safeTimezone(user.user_metadata?.timezone),
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );
    if (insertRes.error) throw insertRes.error;
    return 'created';
  }

  // Fill missing display name non-destructively if profile exists without a name yet.
  if (!existing.data.first_name && first_name) {
    const patchRes = await supabase
      .from('profiles')
      .update({ first_name, last_name })
      .eq('id', user.id);
    if (patchRes.error) throw patchRes.error;
    return 'updated';
  }

  return 'existing';
}

/**
 * Synchronizes explicit profile preference updates to public.profiles while preserving
 * existing home_currency and avoiding duplicate records.
 */
export async function syncProfileRecord(
  user: User,
  mergedPreferences: unknown,
  options?: { homeCurrency?: string; timezone?: string }
): Promise<void> {
  if (!isEligibleProfileUser(user)) return;

  const existing = await supabase
    .from('profiles')
    .select('id,first_name,last_name,home_currency,timezone')
    .eq('id', user.id)
    .maybeSingle();

  if (existing.error) throw existing.error;

  const { first_name, last_name } = splitDisplayName(resolvePreferredName(user, mergedPreferences));
  const payload = {
    id: user.id,
    first_name: first_name ?? existing.data?.first_name ?? null,
    last_name: first_name ? last_name : existing.data?.last_name ?? null,
    home_currency: safeCurrency(options?.homeCurrency ?? existing.data?.home_currency),
    timezone: safeTimezone(options?.timezone ?? existing.data?.timezone),
  };

  const upsertRes = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });
  if (upsertRes.error) throw upsertRes.error;
}

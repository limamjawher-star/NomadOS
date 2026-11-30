# NomadOS Security Hardening & Manual Supabase Checklist

This document summarizes the automated security hardening applied in code and the **manual Supabase Dashboard / Vercel settings** that must be verified by the project owner prior to public commercial launch.

## 1. Automated Code Hardening (Repository)

- **Edge Function CORS (`supabase/functions/_shared/cors.ts`):**
  - Wildcard `*` removed from all browser-facing Edge Functions (`nomados-assistant`, `nomados-billing`, `nomados-operations`, `nomados-sandbox-billing`).
  - Strict origin allowlist: `https://nomad-os-pi.vercel.app`, HTTPS Google AI Studio preview domains (`https://<id>.run.app`), local development (`localhost`/`127.0.0.1` ports `3000`/`5173`), plus optional `NOMADOS_ALLOWED_ORIGINS` comma-separated exact origins.
  - Always emits `Vary: Origin` and `Cache-Control: no-store`; rejects disallowed browser origins with HTTP `403`.
  - Server-to-server webhook (`nomados-billing-webhook`) omits browser CORS headers entirely and validates HMAC-SHA256 Paddle signatures + 5-second replay window.
- **Content Security Policy (`vercel.json`):**
  - Tightened with `default-src 'self'`, `base-uri 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`, `script-src 'self'`, `worker-src 'self'`, `manifest-src 'self'`, `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`, `font-src 'self' https://fonts.gstatic.com data:`, `img-src 'self' data: blob: https://flagcdn.com https://images.unsplash.com`, and `connect-src 'self' https://*.supabase.co`.
  - Preserves all 6 baseline security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Content-Security-Policy`, and Vercel HSTS).
- **Database Profile Synchronization (`supabase/bootstrap/profiles_sync.sql`):**
  - Additive migration prepared (not applied to production): idempotent backfill + narrow `SECURITY DEFINER` trigger on `auth.users` (`set search_path=''`, skips anonymous accounts, never uses metadata for privileges) + immutable identity trigger on `public.profiles`.
- **Document Vault & Sync Integrity:**
  - Stable primary-key keyset pagination until empty page (resistant to server row-cap truncation and offset drift), in-flight duplicate-upload protection, safe rollback/recovery of interrupted pending uploads, and strict per-row monotonic ordering validation in `SyncService`.

## 2. Required Manual Supabase Dashboard Configuration

These settings live in the hosted Supabase Dashboard (`xsqvfymsajjudbncezbn`) and cannot be toggled from the frontend repository:

1. **Authentication -> Security -> Leaked Password Protection:**
   - Enable HaveIBeenPwned (leaked password) checks if available on the active Supabase plan.
   - Enforce minimum password length >= 12 characters (matching client `passwordIssue()` policy).
2. **Authentication -> URL Configuration:**
   - **Site URL:** `https://nomad-os-pi.vercel.app`
   - **Redirect URLs:** Exact allowlist only (`https://nomad-os-pi.vercel.app`, `https://nomad-os-pi.vercel.app/reset-password`, plus any explicitly approved staging URL). Avoid broad wildcard redirects.
3. **Authentication -> Providers & Signups:**
   - Keep **Email confirmations** enabled (unconfirmed accounts are blocked by client `confirmedIdentity` and Edge Functions).
   - Keep **Anonymous sign-ins** disabled.
   - Keep **TOTP MFA** (`enroll_enabled` and `verify_enabled`) enabled.
4. **Authentication -> Rate Limits / Anti-Abuse:**
   - Verify Auth rate limits (sign-in, password reset, email OTP, token refresh) are active and consider enabling Turnstile/hCaptcha before opening public signups.
5. **Edge Function Secrets (Only When Explicitly Approved):**
   - Optional: set `NOMADOS_ALLOWED_ORIGINS` if adding a custom production domain later.
   - **Commercial gates remain OFF until explicitly approved:**
     - `NOMADOS_AI_ENABLED` (keep unset / `false` until Gemini billing is approved)
     - `NOMADOS_BILLING_ENABLED` (keep unset / `false` until Paddle merchant verification & live launch are approved)
     - `NOMADOS_SANDBOX_BILLING_ENABLED` (staging/admin sandbox testing only)
   - Custom SMTP remains unconfigured until an email provider is explicitly approved.
6. **Database Migration Review (Pending Operator Approval):**
   - Review and apply `supabase/bootstrap/profiles_sync.sql` to staging first, verify `supabase/tests/profiles_sync.sql`, then apply to production during a maintenance window.
   - Re-deploy updated Edge Functions (`nomados-assistant`, `nomados-billing`, `nomados-operations`, `nomados-sandbox-billing`) so the tightened `_shared/cors.ts` allowlist takes effect on hosted endpoints.

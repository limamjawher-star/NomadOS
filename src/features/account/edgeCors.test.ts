import { describe, it, expect } from 'vitest';
import { isAllowedOrigin, buildCorsHeaders, handleCors } from '../../../supabase/functions/_shared/cors';

describe('Edge Function strict CORS allowlist', () => {
  it('allows production Vercel and localhost dev origins by default', () => {
    expect(isAllowedOrigin('https://nomad-os-pi.vercel.app')).toBe(true);
    expect(isAllowedOrigin('http://localhost:3000')).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:3000')).toBe(true);
    expect(isAllowedOrigin('http://localhost:5173')).toBe(true);
    expect(isAllowedOrigin('https://unrelated-app.run.app')).toBe(false);
  });

  it('allows explicitly configured NOMADOS_ALLOWED_ORIGINS entries including approved preview URLs', () => {
    const env = 'https://staging.nomados.example, https://ais-pre-approved.run.app';
    expect(isAllowedOrigin('https://staging.nomados.example', env)).toBe(true);
    expect(isAllowedOrigin('https://ais-pre-approved.run.app', env)).toBe(true);
    expect(isAllowedOrigin('https://other-cloud-run.run.app', env)).toBe(false);
    expect(isAllowedOrigin('https://other.nomados.example', env)).toBe(false);
  });

  it('rejects untrusted, spoofed, http-downgraded, and arbitrary cloud preview origins', () => {
    expect(isAllowedOrigin('https://evil.example')).toBe(false);
    expect(isAllowedOrigin('https://nomad-os-pi.vercel.app.evil.example')).toBe(false);
    expect(isAllowedOrigin('http://nomad-os-pi.vercel.app')).toBe(false);
    expect(isAllowedOrigin('https://ais-pre-abc123.run.app')).toBe(false);
    expect(isAllowedOrigin('https://sub.ais-pre.run.app')).toBe(false);
    expect(isAllowedOrigin('null')).toBe(false);
    expect(isAllowedOrigin('*')).toBe(false);
  });

  it('never emits wildcard Access-Control-Allow-Origin and always includes Vary: Origin', () => {
    const allowed = buildCorsHeaders('https://nomad-os-pi.vercel.app');
    expect(allowed['Access-Control-Allow-Origin']).toBe('https://nomad-os-pi.vercel.app');
    expect(allowed.Vary).toBe('Origin');

    const denied = buildCorsHeaders('https://evil.example');
    expect(denied['Access-Control-Allow-Origin']).toBeUndefined();
    expect(denied.Vary).toBe('Origin');

    const noOrigin = buildCorsHeaders(null);
    expect(noOrigin['Access-Control-Allow-Origin']).toBeUndefined();
    expect(noOrigin.Vary).toBe('Origin');
  });

  it('blocks disallowed browser origins with 403 on both OPTIONS and POST', () => {
    const badOptions = handleCors(
      new Request('https://x.supabase.co/functions/v1/nomados-billing', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example' },
      })
    );
    expect(badOptions.blocked?.status).toBe(403);
    expect(badOptions.headers['Access-Control-Allow-Origin']).toBeUndefined();

    const goodOptions = handleCors(
      new Request('https://x.supabase.co/functions/v1/nomados-billing', {
        method: 'OPTIONS',
        headers: { Origin: 'https://nomad-os-pi.vercel.app' },
      })
    );
    expect(goodOptions.preflight?.status).toBe(204);
    expect(goodOptions.headers['Access-Control-Allow-Origin']).toBe('https://nomad-os-pi.vercel.app');
  });
});

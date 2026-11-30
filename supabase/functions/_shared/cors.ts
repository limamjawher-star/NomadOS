// Strict browser CORS allowlist for authenticated NomadOS Edge Functions.
// Never falls back to wildcard '*' on authenticated endpoints.

const DEFAULT_ORIGINS = [
  'https://nomad-os-pi.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function parseAllowedList(raw?: string | null): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const entry of raw.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    try {
      const u = new URL(trimmed);
      if (u.origin === trimmed && (u.protocol === 'https:' || u.hostname === 'localhost' || u.hostname === '127.0.0.1')) {
        out.push(u.origin);
      }
    } catch {
      // Ignore malformed origin entries
    }
  }
  return out;
}

export function isAllowedOrigin(origin: string | null, extraEnv?: string | null): boolean {
  if (!origin) return false;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.origin !== origin) return false;

  const allowlist = new Set([...DEFAULT_ORIGINS, ...parseAllowedList(extraEnv)]);
  return allowlist.has(origin);
}

export function buildCorsHeaders(origin: string | null, extraEnv?: string | null): Record<string, string> {
  const base: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  };
  if (origin && isAllowedOrigin(origin, extraEnv)) {
    base['Access-Control-Allow-Origin'] = origin;
  }
  return base;
}

export function handleCors(
  req: Request,
  extraEnv?: string | null
): { headers: Record<string, string>; blocked?: Response; preflight?: Response } {
  const origin = req.headers.get('origin');
  const headers = buildCorsHeaders(origin, extraEnv);
  if (origin && !isAllowedOrigin(origin, extraEnv)) {
    return {
      headers,
      blocked: new Response(JSON.stringify({ error: 'Origin not allowed' }), {
        status: 403,
        headers,
      }),
    };
  }
  if (req.method === 'OPTIONS') {
    return {
      headers,
      preflight: new Response(null, { status: 204, headers }),
    };
  }
  return { headers };
}

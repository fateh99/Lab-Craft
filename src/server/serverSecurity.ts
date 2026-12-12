/**
 * Pure server-side security helpers for strict CORS enforcement,
 * request payload validation, and safe client-facing error sanitization.
 */

export const MAX_ADMIN_USERNAME_LEN = 64;
export const MAX_ADMIN_PASSWORD_LEN = 128;

export function parseAllowedOrigins(rawEnv: string | undefined): Set<string> {
  const allowed = new Set<string>();
  if (!rawEnv || typeof rawEnv !== 'string') return allowed;
  for (const part of rawEnv.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        allowed.add(parsed.origin.toLowerCase());
      }
    } catch {
      // Ignore malformed origin entries
    }
  }
  return allowed;
}

/**
 * Checks whether an incoming HTTP `Origin` header is explicitly trusted:
 * 1. Exact host match against the request's own Host / X-Forwarded-Host, OR
 * 2. Listed in `ALLOWED_ORIGINS` environment variable (never wildcard `*`).
 */
export function isAllowedCorsOrigin(
  origin: string | undefined,
  requestHost: string | undefined,
  extraAllowedOrigins: ReadonlySet<string>
): boolean {
  if (!origin || typeof origin !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }
  if (
    requestHost &&
    parsed.host.toLowerCase() === requestHost.trim().toLowerCase()
  ) {
    return true;
  }
  return extraAllowedOrigins.has(parsed.origin.toLowerCase());
}

export type AdminCredentialValidationResult =
  | { ok: true; username: string; password: string }
  | { ok: false; error: 'invalid_input' };

/**
 * Validates admin login/bootstrap request bodies strictly on the server
 * before invoking constant-time or scrypt verification (prevents type
 * confusion and oversized-password CPU DoS).
 */
export function validateAdminCredentialsPayload(
  body: unknown
): AdminCredentialValidationResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'invalid_input' };
  }
  const record = body as Record<string, unknown>;
  if (
    typeof record.username !== 'string' ||
    typeof record.password !== 'string'
  ) {
    return { ok: false, error: 'invalid_input' };
  }
  if (
    /[\u0000-\u001F\u007F]/.test(record.username) ||
    /[\u0000-\u001F\u007F]/.test(record.password)
  ) {
    return { ok: false, error: 'invalid_input' };
  }
  const username = record.username.trim();
  const password = record.password;
  if (
    username.length < 1 ||
    username.length > MAX_ADMIN_USERNAME_LEN ||
    password.length < 1 ||
    password.length > MAX_ADMIN_PASSWORD_LEN
  ) {
    return { ok: false, error: 'invalid_input' };
  }
  return { ok: true, username, password };
}

/**
 * Maps internal Express/body-parser errors to minimal, safe client responses
 * without ever exposing stack traces, internal paths, or database strings.
 */
export function mapSafeServerError(err: unknown): {
  status: number;
  body: { error: string };
} {
  if (err && typeof err === 'object') {
    const e = err as { type?: unknown; status?: unknown; statusCode?: unknown };
    if (e.type === 'entity.too.large' || e.status === 413 || e.statusCode === 413) {
      return { status: 413, body: { error: 'payload_too_large' } };
    }
    if (e.type === 'entity.parse.failed' || e.status === 400 || e.statusCode === 400) {
      return { status: 400, body: { error: 'invalid_json' } };
    }
  }
  return { status: 500, body: { error: 'internal_server_error' } };
}

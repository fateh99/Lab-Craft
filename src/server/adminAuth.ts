import crypto from 'node:crypto';

export interface StoredAdminRecord {
  username: string;
  saltHex: string;
  hashHex: string;
}

export interface AdminStatusPayload {
  authenticated: boolean;
  username: string | null;
}

export interface SessionVerificationResult {
  valid: boolean;
  username: string | null;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15-minute lockout window
export const RATE_LIMIT_MAX_ATTEMPTS = 5;
const MAX_RATE_LIMIT_KEYS = 2000;

// In-memory signing secret fallback ONLY for non-production local/dev preview
const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');

export function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === 'production';
}

function getSigningSecret(): string | null {
  const envSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (isProductionEnvironment()) {
    return null;
  }
  return EPHEMERAL_SIGNING_SECRET;
}

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Compare against dummy buffer of same length to preserve constant-time work
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPasswordScrypt(
  password: string,
  saltHex = crypto.randomBytes(16).toString('hex')
): { saltHex: string; hashHex: string } {
  const derived = crypto.scryptSync(password, saltHex, 64);
  return {
    saltHex,
    hashHex: derived.toString('hex'),
  };
}

export function verifyPasswordScrypt(
  password: string,
  saltHex: string,
  expectedHashHex: string
): boolean {
  try {
    const derived = crypto.scryptSync(password, saltHex, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export class AdminAuthManager {
  private claimedRecord: StoredAdminRecord | null = null;
  private failedAttempts = new Map<string, number[]>();

  public isConfiguredByEnv(): boolean {
    const u = process.env.ADMIN_USERNAME?.trim() ?? '';
    const p = process.env.ADMIN_PASSWORD ?? '';
    const hasCredentials = u.length > 0 && p.length > 0;
    if (!hasCredentials) return false;
    if (isProductionEnvironment()) {
      return getSigningSecret() !== null;
    }
    return true;
  }

  public needsBootstrap(): boolean {
    if (isProductionEnvironment()) {
      return false;
    }
    return !this.isConfiguredByEnv() && this.claimedRecord === null;
  }

  private pruneExpiredAttempts(now: number): void {
    for (const [key, timestamps] of this.failedAttempts.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) {
        this.failedAttempts.delete(key);
      } else if (fresh.length !== timestamps.length) {
        this.failedAttempts.set(key, fresh);
      }
    }
    while (this.failedAttempts.size > MAX_RATE_LIMIT_KEYS) {
      const oldestKey = this.failedAttempts.keys().next().value;
      if (oldestKey === undefined) break;
      this.failedAttempts.delete(oldestKey);
    }
  }

  public isRateLimited(clientKey: string, now = Date.now()): boolean {
    const existing = this.failedAttempts.get(clientKey);
    if (!existing) return false;
    const history = existing.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (history.length === 0) {
      this.failedAttempts.delete(clientKey);
      return false;
    }
    this.failedAttempts.set(clientKey, history);
    return history.length >= RATE_LIMIT_MAX_ATTEMPTS;
  }

  public getRetryAfterSeconds(clientKey: string, now = Date.now()): number {
    const existing = this.failedAttempts.get(clientKey);
    if (!existing || existing.length < RATE_LIMIT_MAX_ATTEMPTS) return 0;
    const fresh = existing.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (fresh.length < RATE_LIMIT_MAX_ATTEMPTS) return 0;
    const oldest = fresh[0];
    const remainingMs = Math.max(1000, RATE_LIMIT_WINDOW_MS - (now - oldest));
    return Math.ceil(remainingMs / 1000);
  }

  public recordFailedAttempt(clientKey: string, now = Date.now()): void {
    const history = (this.failedAttempts.get(clientKey) ?? []).filter(
      (ts) => now - ts < RATE_LIMIT_WINDOW_MS
    );
    history.push(now);
    this.failedAttempts.set(clientKey, history);
    if (this.failedAttempts.size > MAX_RATE_LIMIT_KEYS / 2) {
      this.pruneExpiredAttempts(now);
    }
  }

  public clearFailedAttempts(clientKey: string): void {
    this.failedAttempts.delete(clientKey);
  }

  public getTrackedRateLimitKeyCount(): number {
    return this.failedAttempts.size;
  }

  /**
   * One-time atomic first-run admin claim when process.env secrets are not configured
   * in non-production environments. Strictly disabled when NODE_ENV === 'production'.
   */
  public claimInitialAdmin(
    username: string,
    password: string
  ):
    | { ok: true; username: string }
    | { ok: false; reason: 'bootstrap_disabled' | 'already_claimed' | 'invalid_input' } {
    if (isProductionEnvironment()) {
      return { ok: false, reason: 'bootstrap_disabled' };
    }
    if (!this.needsBootstrap()) {
      return { ok: false, reason: 'already_claimed' };
    }
    const cleanUser = username.trim();
    if (
      cleanUser.length < 3 ||
      cleanUser.length > 64 ||
      password.length < 6 ||
      password.length > 128
    ) {
      return { ok: false, reason: 'invalid_input' };
    }
    const { saltHex, hashHex } = hashPasswordScrypt(password);
    this.claimedRecord = {
      username: cleanUser,
      saltHex,
      hashHex,
    };
    return { ok: true, username: cleanUser };
  }

  /**
   * Verifies username & password strictly on the server.
   * In production, requires ADMIN_USERNAME, ADMIN_PASSWORD, and ADMIN_SESSION_SECRET.
   */
  public verifyCredentials(username: string, password: string): {
    ok: boolean;
    username: string | null;
  } {
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      return { ok: false, username: null };
    }

    if (isProductionEnvironment() && !this.isConfiguredByEnv()) {
      return { ok: false, username: null };
    }

    if (this.isConfiguredByEnv()) {
      const envUser = process.env.ADMIN_USERNAME!.trim();
      const envPass = process.env.ADMIN_PASSWORD!;
      const userMatch = safeStringEqual(cleanUser, envUser);
      const passMatch = safeStringEqual(password, envPass);
      return userMatch && passMatch
        ? { ok: true, username: envUser }
        : { ok: false, username: null };
    }

    if (!this.claimedRecord) {
      return { ok: false, username: null };
    }

    const userMatch = safeStringEqual(cleanUser, this.claimedRecord.username);
    const passMatch = verifyPasswordScrypt(
      password,
      this.claimedRecord.saltHex,
      this.claimedRecord.hashHex
    );
    return userMatch && passMatch
      ? { ok: true, username: this.claimedRecord.username }
      : { ok: false, username: null };
  }

  public createSessionToken(username: string, now = Date.now()): string {
    const secret = getSigningSecret();
    if (!secret) {
      throw new Error('Admin session secret is not configured');
    }
    const payload = JSON.stringify({
      u: username,
      exp: now + SESSION_TTL_MS,
    });
    const encoded = Buffer.from(payload, 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', secret)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  public verifySessionToken(
    token: string | undefined,
    now = Date.now()
  ): SessionVerificationResult {
    const secret = getSigningSecret();
    if (!secret || !token || typeof token !== 'string') {
      return { valid: false, username: null };
    }
    const parts = token.split('.');
    if (parts.length !== 2) {
      return { valid: false, username: null };
    }
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(encoded)
      .digest('base64url');

    if (!safeStringEqual(sig, expectedSig)) {
      return { valid: false, username: null };
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8')
      ) as { u?: unknown; exp?: unknown };
      if (
        typeof parsed.u !== 'string' ||
        typeof parsed.exp !== 'number' ||
        parsed.exp <= now
      ) {
        return { valid: false, username: null };
      }
      return { valid: true, username: parsed.u };
    } catch {
      return { valid: false, username: null };
    }
  }
}

export function parseCookieHeader(
  cookieHeader: string | undefined
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export const adminAuth = new AdminAuthManager();

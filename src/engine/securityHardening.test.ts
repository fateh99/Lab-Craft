import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AdminAuthManager } from '../server/adminAuth';
import {
  isAllowedCorsOrigin,
  mapSafeServerError,
  parseAllowedOrigins,
  validateAdminCredentialsPayload,
} from '../server/serverSecurity';
import { sanitizeDisplayName } from '../firebase/payloadGuards';
import { parseInitialUrlParams } from './streakEngine';
import {
  EMPTY_PLAYER_PROGRESS,
  safeStorageGet,
  safeStorageGetJson,
  safeStorageSet,
  sanitizePlayerProgress,
} from '../utils/safeStorage';
import { labAudio } from '../utils/audio';
import { soundEngine } from '../utils/soundEngine';

function withEnv(vars: Record<string, string | undefined>, fn: () => void): void {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(vars)) {
    prev[key] = process.env[key];
    if (vars[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = vars[key];
    }
  }
  try {
    fn();
  } finally {
    for (const key of Object.keys(vars)) {
      if (prev[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = prev[key];
      }
    }
  }
}

test('AdminAuthManager: strictly disables bootstrap and locks admin when secrets missing in production', () => {
  withEnv(
    {
      NODE_ENV: 'production',
      ADMIN_USERNAME: undefined,
      ADMIN_PASSWORD: undefined,
      ADMIN_SESSION_SECRET: undefined,
    },
    () => {
      const auth = new AdminAuthManager();
      assert.equal(auth.isConfiguredByEnv(), false);
      assert.equal(auth.needsBootstrap(), false);

      const claim = auth.claimInitialAdmin('attacker', 'StrongPass#123');
      assert.equal(claim.ok, false);
      assert.equal(claim.reason, 'bootstrap_disabled');

      assert.deepEqual(auth.verifyCredentials('attacker', 'StrongPass#123'), {
        ok: false,
        username: null,
      });
      assert.equal(auth.verifySessionToken('fake.token').valid, false);
    }
  );
});

test('AdminAuthManager: requires ADMIN_SESSION_SECRET alongside username & password in production', () => {
  withEnv(
    {
      NODE_ENV: 'production',
      ADMIN_USERNAME: 'owner',
      ADMIN_PASSWORD: 'ProdPassword#2026',
      ADMIN_SESSION_SECRET: undefined,
    },
    () => {
      const auth = new AdminAuthManager();
      // Missing signing secret must keep admin safely locked in production
      assert.equal(auth.isConfiguredByEnv(), false);
      assert.equal(auth.verifyCredentials('owner', 'ProdPassword#2026').ok, false);
      assert.throws(() => auth.createSessionToken('owner'));
    }
  );

  withEnv(
    {
      NODE_ENV: 'production',
      ADMIN_USERNAME: 'owner',
      ADMIN_PASSWORD: 'ProdPassword#2026',
      ADMIN_SESSION_SECRET: 'super-long-production-signing-secret-2026',
    },
    () => {
      const auth = new AdminAuthManager();
      assert.equal(auth.isConfiguredByEnv(), true);
      assert.equal(auth.needsBootstrap(), false);
      assert.deepEqual(auth.verifyCredentials('owner', 'ProdPassword#2026'), {
        ok: true,
        username: 'owner',
      });
      const t0 = 1_700_000_000_000;
      const token = auth.createSessionToken('owner', t0);
      assert.deepEqual(auth.verifySessionToken(token, t0 + 1000), {
        valid: true,
        username: 'owner',
      });
    }
  );
});

test('AdminAuthManager: rate-limit tracker prunes expired keys and stays bounded', () => {
  const auth = new AdminAuthManager();
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < 1200; i++) {
    auth.recordFailedAttempt(`198.51.100.${i}`, t0);
  }
  // Advance past 15-minute lockout window and trigger prune
  const t1 = t0 + 20 * 60 * 1000;
  auth.recordFailedAttempt('203.0.113.1', t1);
  assert.equal(auth.getTrackedRateLimitKeyCount(), 1);
});

test('parseInitialUrlParams enforces explicit allowlists for both ?mission= and ?instrument=', () => {
  // Valid allowlisted mission & instrument pass
  assert.equal(
    parseInitialUrlParams('?mission=micro-streak-msa').missionId,
    'micro-streak-msa'
  );
  assert.equal(
    parseInitialUrlParams('?instrument=generic_hplc').instrumentId,
    'generic_hplc'
  );

  // Unknown, XSS, path traversal, and oversized query params are strictly rejected
  assert.equal(
    parseInitialUrlParams('?mission=<script>alert(1)</script>').missionId,
    null
  );
  assert.equal(
    parseInitialUrlParams('?mission=unknown-mission-id').missionId,
    null
  );
  assert.equal(
    parseInitialUrlParams(`?mission=${'a'.repeat(200)}`).missionId,
    null
  );
  assert.equal(
    parseInitialUrlParams('?instrument=unknown_instrument_xyz').instrumentId,
    null
  );
  assert.equal(
    parseInitialUrlParams('?instrument=../../etc/passwd').instrumentId,
    null
  );
});

test('safeStorage handles throwing Storage instances and corrupted JSON gracefully', () => {
  const throwingStorage = {
    getItem() {
      throw new Error('SecurityError: storage disabled');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
    removeItem() {
      throw new Error('SecurityError');
    },
  };

  assert.equal(safeStorageGet(throwingStorage, 'k'), null);
  assert.equal(safeStorageSet(throwingStorage, 'k', 'v'), false);
  assert.deepEqual(
    safeStorageGetJson(
      throwingStorage,
      'k',
      sanitizePlayerProgress,
      EMPTY_PLAYER_PROGRESS
    ),
    EMPTY_PLAYER_PROGRESS
  );

  // Corrupted payloads: JSON "null", wrong types, out-of-range scores, prototype keys
  assert.deepEqual(sanitizePlayerProgress(null), EMPTY_PLAYER_PROGRESS);
  assert.deepEqual(sanitizePlayerProgress('corrupt'), EMPTY_PLAYER_PROGRESS);
  assert.deepEqual(
    sanitizePlayerProgress({
      completedMissionIds: ['micro-streak-msa', 42, '<xss>', 'micro-streak-msa'],
      bestScores: {
        'micro-streak-msa': 96,
        badScore: -5,
        overflow: 999,
        nanScore: Number.NaN,
        __proto__: 100,
      },
      totalXp: -10,
    }),
    {
      completedMissionIds: ['micro-streak-msa'],
      bestScores: { 'micro-streak-msa': 96 },
      totalXp: 0,
    }
  );
});

test('Audio engines are consolidated into a single shared singleton instance', () => {
  assert.strictEqual(soundEngine, labAudio);
  labAudio.setMuted(true);
  assert.equal(soundEngine.isMuted(), true);
  soundEngine.setMuted(false);
  assert.equal(labAudio.isMuted(), false);
});

test('Strict CORS helper allows only exact host match or configured ALLOWED_ORIGINS', () => {
  const extra = parseAllowedOrigins(
    'https://labcraft.example.com, javascript:alert(1), invalid-url'
  );
  assert.equal(extra.size, 1);
  assert.equal(extra.has('https://labcraft.example.com'), true);

  assert.equal(
    isAllowedCorsOrigin('https://app.example.com', 'app.example.com', extra),
    true
  );
  assert.equal(
    isAllowedCorsOrigin('https://labcraft.example.com', 'app.example.com', extra),
    true
  );
  assert.equal(
    isAllowedCorsOrigin('https://evil.attacker.com', 'app.example.com', extra),
    false
  );
  assert.equal(
    isAllowedCorsOrigin('null', 'app.example.com', extra),
    false
  );
});

test('Server admin payload validation rejects oversized, non-string, and control-char inputs', () => {
  assert.deepEqual(validateAdminCredentialsPayload(null), {
    ok: false,
    error: 'invalid_input',
  });
  assert.deepEqual(validateAdminCredentialsPayload({ username: { $gt: '' }, password: 'x' }), {
    ok: false,
    error: 'invalid_input',
  });
  assert.deepEqual(
    validateAdminCredentialsPayload({ username: 'admin', password: 'a'.repeat(500) }),
    { ok: false, error: 'invalid_input' }
  );
  assert.deepEqual(
    validateAdminCredentialsPayload({ username: 'admin\r\n', password: 'secret' }),
    { ok: false, error: 'invalid_input' }
  );
  assert.deepEqual(
    validateAdminCredentialsPayload({ username: '  admin  ', password: 'Password#2026' }),
    { ok: true, username: 'admin', password: 'Password#2026' }
  );
});

test('Safe server error mapper strips stack traces and internal messages', () => {
  const parseErr = mapSafeServerError({
    type: 'entity.parse.failed',
    message: 'Unexpected token at /app/server.ts:42',
  });
  assert.deepEqual(parseErr, { status: 400, body: { error: 'invalid_json' } });

  const largeErr = mapSafeServerError({ type: 'entity.too.large' });
  assert.deepEqual(largeErr, { status: 413, body: { error: 'payload_too_large' } });

  const genericErr = mapSafeServerError(
    new Error('postgres://user:pass@internal:5432/db')
  );
  assert.deepEqual(genericErr, {
    status: 500,
    body: { error: 'internal_server_error' },
  });
});

test('Input sanitization strips angle brackets and control chars from display names', () => {
  assert.equal(
    sanitizeDisplayName('<img src=x onerror=alert(1)> Dr. Sara\u0000'),
    'img src=x onerror=alert(1) Dr. Sara'
  );
  assert.equal(sanitizeDisplayName('   <>   '), 'LabCraft Learner');
});

test('vercel.json & .gitignore enforce required production security headers and secret exclusions', () => {
  const vercelRaw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
  const vercel = JSON.parse(vercelRaw) as {
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };
  const globalHeaders = Object.fromEntries(
    (vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? []).map((h) => [
      h.key,
      h.value,
    ])
  );
  assert.ok(globalHeaders['Content-Security-Policy']?.includes("object-src 'none'"));
  assert.equal(
    globalHeaders['Strict-Transport-Security'],
    'max-age=31536000; includeSubDomains; preload'
  );
  assert.equal(globalHeaders['X-Frame-Options'], 'DENY');
  assert.equal(globalHeaders['X-Content-Type-Options'], 'nosniff');
  assert.equal(globalHeaders['Referrer-Policy'], 'strict-origin-when-cross-origin');

  const gitignore = fs.readFileSync(path.resolve(process.cwd(), '.gitignore'), 'utf8');
  assert.ok(gitignore.includes('.env'));
  assert.ok(gitignore.includes('.env.local'));
  assert.ok(gitignore.includes('.env.*.local'));
  assert.ok(gitignore.includes('!.env.example'));
});


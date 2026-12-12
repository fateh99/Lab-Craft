import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AdminAuthManager,
  parseCookieHeader,
} from '../server/adminAuth';
import { resolveMissionAccess } from './adminAccess';
import { MISSIONS } from '../data/missions';

function withTempEnv(
  vars: Record<string, string | undefined>,
  fn: () => void
): void {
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

test('AdminAuthManager: one-time first-run claim locks immediately and verifies scrypt hash', () => {
  withTempEnv(
    { ADMIN_USERNAME: undefined, ADMIN_PASSWORD: undefined },
    () => {
      const auth = new AdminAuthManager();
      assert.equal(auth.isConfiguredByEnv(), false);
      assert.equal(auth.needsBootstrap(), true);

      // Short credentials rejected
      const bad = auth.claimInitialAdmin('ab', '123');
      assert.equal(bad.ok, false);
      assert.equal(bad.reason, 'invalid_input');
      assert.equal(auth.needsBootstrap(), true);

      // Valid one-time claim succeeds
      const ok = auth.claimInitialAdmin('lab-admin', 'StrongPass#2026');
      assert.equal(ok.ok, true);
      assert.equal(auth.needsBootstrap(), false);

      // Second claim attempt is blocked
      const second = auth.claimInitialAdmin('other-admin', 'AnotherPass#99');
      assert.equal(second.ok, false);
      assert.equal(second.reason, 'already_claimed');

      // Credential verification
      assert.deepEqual(
        auth.verifyCredentials('lab-admin', 'StrongPass#2026'),
        { ok: true, username: 'lab-admin' }
      );
      assert.deepEqual(auth.verifyCredentials('lab-admin', 'wrong-pass'), {
        ok: false,
        username: null,
      });
      assert.deepEqual(auth.verifyCredentials('wrong-user', 'StrongPass#2026'), {
        ok: false,
        username: null,
      });
    }
  );
});

test('AdminAuthManager: process.env credentials take precedence over claimed record', () => {
  withTempEnv(
    { ADMIN_USERNAME: 'env-owner', ADMIN_PASSWORD: 'EnvSecret#2026' },
    () => {
      const auth = new AdminAuthManager();
      assert.equal(auth.isConfiguredByEnv(), true);
      assert.equal(auth.needsBootstrap(), false);

      const claimAttempt = auth.claimInitialAdmin('hacker', 'Password123');
      assert.equal(claimAttempt.ok, false);
      assert.equal(claimAttempt.reason, 'already_claimed');

      assert.deepEqual(
        auth.verifyCredentials('env-owner', 'EnvSecret#2026'),
        { ok: true, username: 'env-owner' }
      );
      assert.deepEqual(auth.verifyCredentials('env-owner', 'wrong'), {
        ok: false,
        username: null,
      });
    }
  );
});

test('AdminAuthManager: HMAC session tokens validate, reject tampering, and enforce expiry', () => {
  const auth = new AdminAuthManager();
  const t0 = 1_700_000_000_000;
  const token = auth.createSessionToken('lab-admin', t0);

  assert.deepEqual(auth.verifySessionToken(token, t0 + 1000), {
    valid: true,
    username: 'lab-admin',
  });

  // Tampered signature fails
  const [payload, sig] = token.split('.');
  const tampered = `${payload}.${sig.slice(0, -2)}AA`;
  assert.equal(auth.verifySessionToken(tampered, t0 + 1000).valid, false);

  // Expired token (> 7 days) fails
  const eightDaysLater = t0 + 8 * 24 * 60 * 60 * 1000;
  assert.equal(auth.verifySessionToken(token, eightDaysLater).valid, false);

  // Empty/malformed fails
  assert.equal(auth.verifySessionToken(undefined).valid, false);
  assert.equal(auth.verifySessionToken('not-a-valid-token').valid, false);
});

test('AdminAuthManager: sliding-window rate limiter blocks after 5 failed attempts and reports Retry-After', () => {
  const auth = new AdminAuthManager();
  const baseTime = 1_700_000_000_000;

  for (let i = 0; i < 4; i++) {
    auth.recordFailedAttempt('127.0.0.1', baseTime + i * 1000);
    assert.equal(auth.isRateLimited('127.0.0.1', baseTime + i * 1000), false);
  }
  auth.recordFailedAttempt('127.0.0.1', baseTime + 5_000);
  assert.equal(auth.isRateLimited('127.0.0.1', baseTime + 5_000), true);
  assert.ok(auth.getRetryAfterSeconds('127.0.0.1', baseTime + 5_000) > 0);

  // Separate client IP is unaffected
  assert.equal(auth.isRateLimited('10.0.0.2', baseTime + 5_000), false);

  // Clearing attempts resets limiter
  auth.clearFailedAttempts('127.0.0.1');
  assert.equal(auth.isRateLimited('127.0.0.1', baseTime + 5_000), false);
});

test('parseCookieHeader parses URL-encoded session cookies cleanly', () => {
  const parsed = parseCookieHeader(
    'theme=light; labcraft_admin_session=abc.def%2B123; foo=bar'
  );
  assert.equal(parsed.theme, 'light');
  assert.equal(parsed.labcraft_admin_session, 'abc.def+123');
  assert.equal(parsed.foo, 'bar');
  assert.deepEqual(parseCookieHeader(undefined), {});
});

test('resolveMissionAccess unlocks all PRO & coming-soon missions in Admin View and restores locks in Normal User Preview', () => {
  const freePlayable = MISSIONS.find((m) => m.isFree && !m.comingSoonPreview);
  const comingSoon = MISSIONS.find((m) => m.isFree && m.comingSoonPreview);
  const proLocked = MISSIONS.find((m) => !m.isFree);

  assert.ok(freePlayable, 'expected at least one free playable mission');
  assert.ok(comingSoon, 'expected at least one coming-soon instrument preview');
  assert.ok(proLocked, 'expected at least one PRO locked mission');

  // Normal User View (adminUnlockedView = false)
  assert.deepEqual(resolveMissionAccess(freePlayable, false), {
    canLaunch: true,
    isLockedPro: false,
    isComingSoonPreview: false,
    unlockedByAdmin: false,
  });
  assert.deepEqual(resolveMissionAccess(comingSoon, false), {
    canLaunch: false,
    isLockedPro: false,
    isComingSoonPreview: true,
    unlockedByAdmin: false,
  });
  assert.deepEqual(resolveMissionAccess(proLocked, false), {
    canLaunch: false,
    isLockedPro: true,
    isComingSoonPreview: false,
    unlockedByAdmin: false,
  });

  // Admin Unlocked View (adminUnlockedView = true)
  assert.deepEqual(resolveMissionAccess(freePlayable, true), {
    canLaunch: true,
    isLockedPro: false,
    isComingSoonPreview: false,
    unlockedByAdmin: false,
  });
  assert.deepEqual(resolveMissionAccess(comingSoon, true), {
    canLaunch: true,
    isLockedPro: false,
    isComingSoonPreview: false,
    unlockedByAdmin: true,
  });
  assert.deepEqual(resolveMissionAccess(proLocked, true), {
    canLaunch: true,
    isLockedPro: false,
    isComingSoonPreview: false,
    unlockedByAdmin: true,
  });
});

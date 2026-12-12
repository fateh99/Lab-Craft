import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WELCOME_SPLASH_STORAGE_KEY,
  StorageLike,
  readWelcomeSeen,
  shouldShowWelcomeSplash,
  writeWelcomeSeen,
} from './welcomeSplashState';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('shouldShowWelcomeSplash shows only on fresh non-deeplink, non-autostart visits', () => {
  assert.equal(
    shouldShowWelcomeSplash({
      hasSeenInSession: false,
      autostart: false,
      hasDeepLink: false,
    }),
    true
  );

  assert.equal(
    shouldShowWelcomeSplash({
      hasSeenInSession: true,
      autostart: false,
      hasDeepLink: false,
    }),
    false
  );

  assert.equal(
    shouldShowWelcomeSplash({
      hasSeenInSession: false,
      autostart: true,
      hasDeepLink: false,
    }),
    false
  );

  assert.equal(
    shouldShowWelcomeSplash({
      hasSeenInSession: false,
      autostart: false,
      hasDeepLink: true,
    }),
    false
  );
});

test('readWelcomeSeen and writeWelcomeSeen persist and reset cleanly in session storage', () => {
  const storage = createMemoryStorage();
  assert.equal(readWelcomeSeen(storage), false);

  writeWelcomeSeen(storage, true);
  assert.equal(storage.getItem(WELCOME_SPLASH_STORAGE_KEY), '1');
  assert.equal(readWelcomeSeen(storage), true);

  writeWelcomeSeen(storage, false);
  assert.equal(storage.getItem(WELCOME_SPLASH_STORAGE_KEY), null);
  assert.equal(readWelcomeSeen(storage), false);
});

test('storage helpers handle throwing or unavailable storage without throwing', () => {
  const brokenStorage: StorageLike = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    },
  };

  assert.equal(readWelcomeSeen(null), false);
  assert.equal(readWelcomeSeen(brokenStorage), false);
  assert.doesNotThrow(() => writeWelcomeSeen(brokenStorage, true));
  assert.doesNotThrow(() => writeWelcomeSeen(brokenStorage, false));
});

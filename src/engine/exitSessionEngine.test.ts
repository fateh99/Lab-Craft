import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXIT_RATING_STORAGE_KEY,
  executeMultiLayerExit,
  loadExitRating,
  saveExitRating,
  type ExitStorageLike,
  type ExitWindowLike,
} from './exitSessionEngine';

function createMemoryStorage(): ExitStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('saveExitRating persists valid 1-5 ratings and ignores 0 or out-of-range ratings', () => {
  const storage = createMemoryStorage();
  assert.equal(loadExitRating(storage), null);
  assert.equal(saveExitRating(0, '', storage), null);
  assert.equal(saveExitRating(6, 'bad', storage), null);
  assert.equal(storage.getItem(EXIT_RATING_STORAGE_KEY), null);

  const saved = saveExitRating(5, '  Great sterile lab experience!  ', storage);
  assert.ok(saved);
  assert.equal(saved.rating, 5);
  assert.equal(saved.note, 'Great sterile lab experience!');

  const loaded = loadExitRating(storage);
  assert.ok(loaded);
  assert.equal(loaded.rating, 5);
  assert.equal(loaded.note, 'Great sterile lab experience!');
});

test('Layer 1: Capacitor native App.exitApp is invoked immediately without scheduling fallback', () => {
  let capacitorCalled = false;
  let closeCalled = false;
  let fallbackCalled = false;

  const mockWin: ExitWindowLike = {
    Capacitor: {
      Plugins: {
        App: {
          exitApp: () => {
            capacitorCalled = true;
          },
        },
      },
    },
    close: () => {
      closeCalled = true;
    },
    setTimeout: () => {
      fallbackCalled = true;
      return 1;
    },
    clearTimeout: () => {},
  };

  const handle = executeMultiLayerExit({
    win: mockWin,
    onFallbackSessionEnded: () => {
      fallbackCalled = true;
    },
  });

  assert.equal(handle.outcome, 'native_capacitor');
  assert.equal(capacitorCalled, true);
  assert.equal(closeCalled, false);
  assert.equal(fallbackCalled, false);
});

test('Layer 2 & 3: Browser close + iframe postMessage run and fallback fires after 150ms when tab stays open', () => {
  let closeCalled = false;
  let postedMessage: unknown = null;
  let scheduledDelay = -1;
  let scheduledCb: (() => void) | null = null;
  let fallbackTriggered = false;

  const mockWin: ExitWindowLike = {
    parent: {
      postMessage: (msg) => {
        postedMessage = msg;
      },
    },
    close: () => {
      closeCalled = true;
    },
    setTimeout: (cb, ms) => {
      scheduledCb = cb;
      scheduledDelay = ms;
      return 42;
    },
    clearTimeout: () => {
      scheduledCb = null;
    },
  };

  const handle = executeMultiLayerExit({
    win: mockWin,
    onFallbackSessionEnded: () => {
      fallbackTriggered = true;
    },
    fallbackDelayMs: 150,
  });

  assert.equal(handle.outcome, 'browser_close_with_fallback');
  assert.equal(closeCalled, true);
  assert.deepEqual(postedMessage, {
    type: 'LABCRAFT_EXIT_SESSION',
    source: 'labcraft',
  });
  assert.equal(scheduledDelay, 150);
  assert.equal(fallbackTriggered, false);

  // Simulate 150ms elapsing with page still open
  assert.ok(scheduledCb);
  (scheduledCb as () => void)();
  assert.equal(fallbackTriggered, true);
});

test('Capacitor web mode (isNativePlatform === false) falls through to browser close + 150ms fallback', () => {
  let capacitorCalled = false;
  let closeCalled = false;
  let scheduledCb: (() => void) | null = null;
  let fallbackTriggered = false;

  const mockWin: ExitWindowLike = {
    Capacitor: {
      isNativePlatform: () => false,
      Plugins: {
        App: {
          exitApp: () => {
            capacitorCalled = true;
          },
        },
      },
    },
    close: () => {
      closeCalled = true;
    },
    setTimeout: (cb) => {
      scheduledCb = cb;
      return 7;
    },
    clearTimeout: () => {
      scheduledCb = null;
    },
  };

  const handle = executeMultiLayerExit({
    win: mockWin,
    onFallbackSessionEnded: () => {
      fallbackTriggered = true;
    },
  });

  assert.equal(handle.outcome, 'browser_close_with_fallback');
  assert.equal(capacitorCalled, false);
  assert.equal(closeCalled, true);
  assert.ok(scheduledCb);
  (scheduledCb as () => void)();
  assert.equal(fallbackTriggered, true);
});

test('Rejected async Capacitor exitApp promise triggers fallback instead of leaving user stuck', async () => {
  let closeCalled = false;
  let fallbackTriggered = false;

  const mockWin: ExitWindowLike = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        App: {
          exitApp: () => Promise.reject(new Error('Not implemented on web')),
        },
      },
    },
    close: () => {
      closeCalled = true;
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
  };

  const handle = executeMultiLayerExit({
    win: mockWin,
    onFallbackSessionEnded: () => {
      fallbackTriggered = true;
    },
  });

  assert.equal(handle.outcome, 'native_capacitor');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(closeCalled, true);
  assert.equal(fallbackTriggered, true);
});

test('cancelFallback prevents pending 150ms Session Ended transition', () => {
  let clearedId: number | null = null;
  let fallbackTriggered = false;

  const mockWin: ExitWindowLike = {
    close: () => {},
    setTimeout: () => 99,
    clearTimeout: (id) => {
      clearedId = id;
    },
  };

  const handle = executeMultiLayerExit({
    win: mockWin,
    onFallbackSessionEnded: () => {
      fallbackTriggered = true;
    },
  });

  handle.cancelFallback();
  assert.equal(clearedId, 99);
  assert.equal(fallbackTriggered, false);
});


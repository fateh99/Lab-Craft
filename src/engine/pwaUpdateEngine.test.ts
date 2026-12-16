import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createPwaUpdateCoordinator,
  decideControllerChangeAction,
  shouldBypassSwCache,
  type DocumentVisibilityLike,
  type ServiceWorkerContainerLike,
  type ServiceWorkerRegistrationLike,
} from './pwaUpdateEngine';

test('vercel.json preserves all security headers and configures instant cache-busting + immutable asset rules', () => {
  const raw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
  const vercel = JSON.parse(raw) as {
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    rewrites: Array<{ source: string; destination: string }>;
  };

  const getHeaderMap = (source: string) =>
    Object.fromEntries(
      (vercel.headers.find((h) => h.source === source)?.headers ?? []).map((h) => [
        h.key,
        h.value,
      ])
    );

  // Existing security headers remain 100% intact
  const globalHeaders = getHeaderMap('/(.*)');
  assert.ok(globalHeaders['Content-Security-Policy']?.includes("default-src 'self'"));
  assert.equal(
    globalHeaders['Strict-Transport-Security'],
    'max-age=31536000; includeSubDomains; preload'
  );
  assert.equal(globalHeaders['X-Frame-Options'], 'DENY');
  assert.equal(globalHeaders['X-Content-Type-Options'], 'nosniff');
  assert.equal(globalHeaders['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.equal(
    globalHeaders['Permissions-Policy'],
    'camera=(), microphone=(), geolocation=()'
  );

  // Required cache-busting headers for entry shell, SW, and manifest
  for (const route of ['/', '/index.html', '/sw.js', '/manifest.json']) {
    assert.equal(
      getHeaderMap(route)['Cache-Control'],
      'no-cache, no-store, must-revalidate',
      `Expected no-cache, no-store, must-revalidate for ${route}`
    );
  }

  // Immutable 1-year cache for hashed Vite assets
  assert.equal(
    getHeaderMap('/assets/(.*)')['Cache-Control'],
    'public, max-age=31536000, immutable'
  );

  // SPA rewrite must NOT swallow sw.js or manifest.json
  const spaRewrite = vercel.rewrites[0]?.source ?? '';
  assert.ok(spaRewrite.includes('sw\\.js'));
  assert.ok(spaRewrite.includes('manifest\\.json'));
});

test('public/sw.js enforces Network-First navigation, skipWaiting, clients.claim, cache cleanup, and API/Auth bypass', () => {
  const swPath = path.resolve(process.cwd(), 'public/sw.js');
  const swCode = fs.readFileSync(swPath, 'utf8');

  assert.ok(swCode.includes('self.skipWaiting()'));
  assert.ok(swCode.includes('self.clients.claim()'));
  assert.ok(swCode.includes('caches.delete'));
  assert.ok(swCode.includes("mode === 'navigate'"));
  assert.ok(swCode.includes("cache: 'no-store'"));
  assert.ok(swCode.includes("'/api/'"));
  assert.ok(swCode.includes('identitytoolkit.googleapis.com'));
  assert.ok(swCode.includes('accounts.google.com'));
  assert.ok(swCode.includes('/__/auth/'));
});

test('public/manifest.json is PWABuilder/Lighthouse compliant and all referenced icon files exist', () => {
  const manifestPath = path.resolve(process.cwd(), 'public/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    id: string;
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    icons: Array<{ src: string; sizes: string; purpose: string }>;
  };

  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.short_name.length <= 12);
  assert.ok(manifest.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));

  for (const icon of manifest.icons) {
    const filePath = path.resolve(process.cwd(), 'public', icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Missing manifest icon file: ${icon.src}`);
  }
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/apple-touch-icon.png')));
});

test('shouldBypassSwCache strictly excludes /api/*, Firebase Auth, /sw.js, cross-origin, and non-GET requests', () => {
  const origin = 'https://labcraft.vercel.app';
  assert.equal(shouldBypassSwCache('/api/admin/status', origin, 'GET'), true);
  assert.equal(shouldBypassSwCache('/api/admin/login', origin, 'POST'), true);
  assert.equal(shouldBypassSwCache('/__/auth/handler', origin, 'GET'), true);
  assert.equal(
    shouldBypassSwCache('https://identitytoolkit.googleapis.com/v1/accounts', origin, 'GET'),
    true
  );
  assert.equal(
    shouldBypassSwCache('https://accounts.google.com/o/oauth2/v2/auth', origin, 'GET'),
    true
  );
  assert.equal(
    shouldBypassSwCache('https://firestore.googleapis.com/v1/projects/x', origin, 'GET'),
    true
  );
  assert.equal(shouldBypassSwCache('/sw.js', origin, 'GET'), true);
  assert.equal(shouldBypassSwCache('/assets/index-abc123.js', origin, 'POST'), true);

  // Normal same-origin GET shell & hashed assets are handled by SW
  assert.equal(shouldBypassSwCache('/', origin, 'GET'), false);
  assert.equal(shouldBypassSwCache('/index.html', origin, 'GET'), false);
  assert.equal(shouldBypassSwCache('/assets/index-abc123.js', origin, 'GET'), false);
});

test('decideControllerChangeAction enforces single-reload guard and protects active experiments', () => {
  // First-ever SW install must not reload or nag
  assert.equal(
    decideControllerChangeAction({
      hadPriorController: false,
      isMidExperiment: false,
      hasAlreadyReloaded: false,
    }),
    'noop'
  );

  // On home screen with prior controller -> auto-reload once
  assert.equal(
    decideControllerChangeAction({
      hadPriorController: true,
      isMidExperiment: false,
      hasAlreadyReloaded: false,
    }),
    'auto_reload'
  );

  // Guard against infinite reload loops
  assert.equal(
    decideControllerChangeAction({
      hadPriorController: true,
      isMidExperiment: false,
      hasAlreadyReloaded: true,
    }),
    'noop'
  );

  // Mid-experiment -> show non-intrusive update banner instead of abrupt reload
  assert.equal(
    decideControllerChangeAction({
      hadPriorController: true,
      isMidExperiment: true,
      hasAlreadyReloaded: false,
    }),
    'show_banner'
  );
});

test('createPwaUpdateCoordinator updates on load + visibilitychange and guards controllerchange reloads', async () => {
  let updateCalls = 0;
  let reloadCalls = 0;
  let bannerCalls = 0;
  let midExperiment = false;
  const swListeners = new Map<string, Set<() => void>>();
  const docListeners = new Map<string, Set<() => void>>();

  const registration: ServiceWorkerRegistrationLike = {
    update: async () => {
      updateCalls += 1;
    },
  };

  let registeredOptions: unknown = null;
  const swContainer: ServiceWorkerContainerLike = {
    controller: { state: 'activated' },
    register: async (_url, opts) => {
      registeredOptions = opts;
      return registration;
    },
    addEventListener: (type, fn) => {
      if (!swListeners.has(type)) swListeners.set(type, new Set());
      swListeners.get(type)!.add(fn);
    },
    removeEventListener: (type, fn) => {
      swListeners.get(type)?.delete(fn);
    },
  };

  const doc: DocumentVisibilityLike = {
    visibilityState: 'visible',
    addEventListener: (type, fn) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type)!.add(fn);
    },
    removeEventListener: (type, fn) => {
      docListeners.get(type)?.delete(fn);
    },
  };

  const handle = createPwaUpdateCoordinator({
    swContainer,
    doc,
    isMidExperiment: () => midExperiment,
    onShowBanner: () => {
      bannerCalls += 1;
    },
    onReload: () => {
      reloadCalls += 1;
    },
  });

  // Allow registration microtask to settle
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(registeredOptions, { scope: '/', updateViaCache: 'none' });
  assert.equal(updateCalls, 1, 'Should call registration.update() on app load');

  // Hidden -> should NOT poll
  doc.visibilityState = 'hidden';
  docListeners.get('visibilitychange')?.forEach((fn) => fn());
  assert.equal(updateCalls, 1);

  // Visible -> MUST call registration.update() (PWABuilder APK resume)
  doc.visibilityState = 'visible';
  docListeners.get('visibilitychange')?.forEach((fn) => fn());
  assert.equal(updateCalls, 2);

  // Mid-experiment controllerchange -> show banner, do NOT reload
  midExperiment = true;
  swListeners.get('controllerchange')?.forEach((fn) => fn());
  assert.equal(bannerCalls, 1);
  assert.equal(reloadCalls, 0);

  // Home screen controllerchange fired twice -> reload ONCE only (loop guard)
  midExperiment = false;
  swListeners.get('controllerchange')?.forEach((fn) => fn());
  swListeners.get('controllerchange')?.forEach((fn) => fn());
  assert.equal(reloadCalls, 1);

  handle.dispose();
});

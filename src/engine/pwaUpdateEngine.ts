/**
 * Pure PWA cache-routing & auto-update coordination logic for LabCraft.
 * Decoupled from browser globals so every branch is deterministically unit-testable.
 */

export type ControllerChangeAction = 'auto_reload' | 'show_banner' | 'noop';

const AUTH_AND_BYPASS_HOSTS = [
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'accounts.google.com',
  'apis.google.com',
  'firestore.googleapis.com',
  'firebase.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'firebasestorage.googleapis.com',
] as const;

/**
 * Mirrors the bypass rules enforced in `public/sw.js`:
 * Never cache non-GET requests, `/api/*`, Firebase Auth / Firestore / Google Identity,
 * `/sw.js`, Vite dev endpoints, or cross-origin traffic.
 */
export function shouldBypassSwCache(
  urlString: string,
  appOrigin: string,
  method = 'GET'
): boolean {
  if (method.toUpperCase() !== 'GET') return true;
  let url: URL;
  try {
    url = new URL(urlString, appOrigin);
  } catch {
    return true;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
  if (url.origin !== appOrigin) return true;

  if (
    url.pathname.startsWith('/api/') ||
    url.pathname === '/api' ||
    url.pathname.startsWith('/__/auth/') ||
    url.pathname.startsWith('/__/firebase/') ||
    url.pathname === '/sw.js' ||
    url.pathname === '/healthz' ||
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/@fs/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.startsWith('/src/')
  ) {
    return true;
  }

  if (
    AUTH_AND_BYPASS_HOSTS.some(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`)
    ) ||
    url.hostname.endsWith('.firebaseapp.com')
  ) {
    return true;
  }

  return false;
}

/**
 * Decides what the client should do when a new Service Worker takes control (`controllerchange`).
 * - First-ever install (`!hadPriorController`): do nothing (avoid unnecessary flash reload).
 * - Already reloaded (`hasAlreadyReloaded`): do nothing (strict infinite-loop guard).
 * - On home / catalog screen (`!isMidExperiment`): seamlessly reload once immediately.
 * - Mid-experiment (`isMidExperiment`): show non-intrusive bilingual refresh toast so bench progress is preserved.
 */
export function decideControllerChangeAction(input: {
  hadPriorController: boolean;
  isMidExperiment: boolean;
  hasAlreadyReloaded: boolean;
}): ControllerChangeAction {
  if (!input.hadPriorController) return 'noop';
  if (input.hasAlreadyReloaded) return 'noop';
  return input.isMidExperiment ? 'show_banner' : 'auto_reload';
}

export interface ServiceWorkerLike {
  state?: string;
  postMessage: (message: unknown) => void;
  addEventListener?: (type: string, listener: () => void) => void;
}

export interface ServiceWorkerRegistrationLike {
  waiting?: ServiceWorkerLike | null;
  installing?: ServiceWorkerLike | null;
  update: () => Promise<unknown>;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export interface ServiceWorkerContainerLike {
  controller: unknown;
  register: (
    scriptURL: string,
    options?: { scope?: string; updateViaCache?: 'imports' | 'all' | 'none' }
  ) => Promise<ServiceWorkerRegistrationLike>;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export interface DocumentVisibilityLike {
  visibilityState: string;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export interface WindowPageShowLike {
  addEventListener: (type: string, listener: (event: { persisted?: boolean }) => void) => void;
  removeEventListener: (type: string, listener: (event: { persisted?: boolean }) => void) => void;
}

export interface PwaUpdateCoordinatorDeps {
  swContainer: ServiceWorkerContainerLike;
  doc: DocumentVisibilityLike;
  win?: WindowPageShowLike;
  swUrl?: string;
  isMidExperiment: () => boolean;
  onShowBanner: () => void;
  onReload: () => void;
}

export interface PwaUpdateCoordinatorHandle {
  checkForUpdate: () => Promise<void>;
  applyUpdate: () => void;
  dispose: () => void;
}

/**
 * Registers `/sw.js` with `updateViaCache: 'none'`, triggers `registration.update()` on load
 * and whenever the app regains visibility (critical for PWABuilder Android APKs), and handles
 * `controllerchange` with a strict boolean guard against infinite reload loops.
 */
export function createPwaUpdateCoordinator(
  deps: PwaUpdateCoordinatorDeps
): PwaUpdateCoordinatorHandle {
  const swUrl = deps.swUrl ?? '/sw.js';
  const hadPriorController = Boolean(deps.swContainer.controller);
  let hasReloaded = false;
  let disposed = false;
  let registration: ServiceWorkerRegistrationLike | null = null;

  const triggerReloadOnce = () => {
    if (hasReloaded || disposed) return;
    hasReloaded = true;
    deps.onReload();
  };

  const handleControllerChange = () => {
    if (disposed) return;
    const action = decideControllerChangeAction({
      hadPriorController,
      isMidExperiment: deps.isMidExperiment(),
      hasAlreadyReloaded: hasReloaded,
    });
    if (action === 'auto_reload') {
      triggerReloadOnce();
    } else if (action === 'show_banner') {
      deps.onShowBanner();
    }
  };

  const checkForUpdate = async () => {
    if (disposed || !registration) return;
    try {
      await registration.update();
    } catch {
      // Offline or transient network error — ignore safely
    }
  };

  const handleVisibilityChange = () => {
    if (disposed) return;
    if (deps.doc.visibilityState === 'visible') {
      void checkForUpdate();
    }
  };

  const handlePageShow = (event: { persisted?: boolean }) => {
    if (disposed) return;
    if (event.persisted) {
      void checkForUpdate();
    }
  };

  const promoteWaitingWorker = (reg: ServiceWorkerRegistrationLike) => {
    if (reg.waiting && hadPriorController) {
      try {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch {
        // Ignore if worker already transitioning
      }
    }
  };

  const handleUpdateFound = () => {
    if (disposed || !registration?.installing) return;
    const installing = registration.installing;
    installing.addEventListener?.('statechange', () => {
      if (disposed) return;
      if (installing.state === 'installed' && hadPriorController) {
        promoteWaitingWorker(registration!);
      }
    });
  };

  deps.swContainer.addEventListener('controllerchange', handleControllerChange);
  deps.doc.addEventListener('visibilitychange', handleVisibilityChange);
  deps.win?.addEventListener('pageshow', handlePageShow);

  void deps.swContainer
    .register(swUrl, { scope: '/', updateViaCache: 'none' })
    .then((reg) => {
      if (disposed) return;
      registration = reg;
      reg.addEventListener?.('updatefound', handleUpdateFound);
      promoteWaitingWorker(reg);
      // Immediately check for a newer SW on app load
      void checkForUpdate();
    })
    .catch(() => {
      // Registration may be unavailable in insecure or restricted contexts
    });

  return {
    checkForUpdate,
    applyUpdate: () => {
      if (registration?.waiting) {
        try {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        } catch {
          // Proceed directly to reload below
        }
      }
      triggerReloadOnce();
    },
    dispose: () => {
      disposed = true;
      deps.swContainer.removeEventListener(
        'controllerchange',
        handleControllerChange
      );
      deps.doc.removeEventListener('visibilitychange', handleVisibilityChange);
      deps.win?.removeEventListener('pageshow', handlePageShow);
      registration?.removeEventListener?.('updatefound', handleUpdateFound);
    },
  };
}

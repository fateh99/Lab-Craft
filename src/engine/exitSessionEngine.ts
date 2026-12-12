import {
  getSafeLocalStorage,
  safeStorageGetJson,
  safeStorageSetJson,
} from '../utils/safeStorage';

export interface ExitStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const EXIT_RATING_STORAGE_KEY = 'labcraft_exit_rating_v1';

export interface StoredExitRating {
  rating: number;
  note?: string;
  updatedAt: number;
}

export interface ExitWindowLike {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      App?: {
        exitApp?: () => void | Promise<void>;
      };
    };
  };
  navigator?: {
    app?: {
      exitApp?: () => void;
    };
  };
  Android?: {
    exitApp?: () => void;
  };
  parent?: {
    postMessage?: (message: unknown, targetOrigin: string) => void;
  } | null;
  close?: () => void;
  setTimeout: (cb: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
}

export type ExitLayerOutcome =
  | 'native_capacitor'
  | 'native_cordova'
  | 'native_android_webview'
  | 'browser_close_with_fallback';

export interface MultiLayerExitHandle {
  outcome: ExitLayerOutcome;
  cancelFallback: () => void;
}

function sanitizeNoteText(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, 280);
  return cleaned.length > 0 ? cleaned : undefined;
}

function sanitizeStoredRating(raw: unknown): StoredExitRating | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rating =
    typeof obj.rating === 'number' && Number.isFinite(obj.rating)
      ? Math.round(obj.rating)
      : 0;
  if (rating < 1 || rating > 5) return null;
  const note = sanitizeNoteText(obj.note);
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : Date.now();
  return { rating, ...(note ? { note } : {}), updatedAt };
}

export function loadExitRating(
  storage: ExitStorageLike | null = getSafeLocalStorage()
): StoredExitRating | null {
  return safeStorageGetJson<StoredExitRating | null>(
    storage,
    EXIT_RATING_STORAGE_KEY,
    sanitizeStoredRating,
    null
  );
}

export function saveExitRating(
  rating: number,
  note?: string,
  storage: ExitStorageLike | null = getSafeLocalStorage()
): StoredExitRating | null {
  const normalized = Math.round(rating);
  if (!Number.isFinite(normalized) || normalized < 1 || normalized > 5) {
    return null;
  }
  const trimmedNote = sanitizeNoteText(note);
  const payload: StoredExitRating = {
    rating: normalized,
    ...(trimmedNote ? { note: trimmedNote } : {}),
    updatedAt: Date.now(),
  };
  safeStorageSetJson(storage, EXIT_RATING_STORAGE_KEY, payload);
  return payload;
}

/**
 * Cascading multi-layer exit handler so users are never left stuck when
 * mobile/desktop browsers block window.close():
 * 1. Native app wrappers (Capacitor / Cordova / Android WebView)
 * 2. Browser window.close() + iframe postMessage notification
 * 3. After `fallbackDelayMs` (default 150ms), invokes `onFallbackSessionEnded`
 */
export function executeMultiLayerExit({
  win,
  onFallbackSessionEnded,
  fallbackDelayMs = 150,
}: {
  win: ExitWindowLike | null | undefined;
  onFallbackSessionEnded: () => void;
  fallbackDelayMs?: number;
}): MultiLayerExitHandle {
  const noop = () => {};

  if (!win) {
    onFallbackSessionEnded();
    return { outcome: 'browser_close_with_fallback', cancelFallback: noop };
  }

  // Layer 1A: Capacitor native app wrapper (skip if explicitly running on Capacitor web)
  const isCapacitorWeb =
    typeof win.Capacitor?.isNativePlatform === 'function' &&
    !win.Capacitor.isNativePlatform();
  const capacitorExit = isCapacitorWeb
    ? undefined
    : win.Capacitor?.Plugins?.App?.exitApp;
  if (typeof capacitorExit === 'function') {
    try {
      let cancelled = false;
      const result = capacitorExit();
      if (result && typeof (result as PromiseLike<void>).then === 'function') {
        void Promise.resolve(result).catch(() => {
          if (!cancelled) {
            try {
              win.close?.();
            } catch {
              // Ignore blocked browser close
            }
            onFallbackSessionEnded();
          }
        });
      }
      return {
        outcome: 'native_capacitor',
        cancelFallback: () => {
          cancelled = true;
        },
      };
    } catch {
      // Fall through to lower layers if bridge call throws synchronously
    }
  }

  // Layer 1B: Cordova wrapper
  const cordovaExit = win.navigator?.app?.exitApp;
  if (typeof cordovaExit === 'function') {
    try {
      cordovaExit();
      return { outcome: 'native_cordova', cancelFallback: noop };
    } catch {
      // Fall through
    }
  }

  // Layer 1C: Custom Android WebView JS bridge
  const androidExit = win.Android?.exitApp;
  if (typeof androidExit === 'function') {
    try {
      androidExit();
      return { outcome: 'native_android_webview', cancelFallback: noop };
    } catch {
      // Fall through
    }
  }

  // Layer 2: Notify parent frame if embedded, and attempt window.close()
  try {
    if (win.parent && win.parent !== (win as unknown)) {
      win.parent.postMessage?.(
        { type: 'LABCRAFT_EXIT_SESSION', source: 'labcraft' },
        '*'
      );
    }
  } catch {
    // Ignore cross-origin postMessage restrictions
  }

  try {
    win.close?.();
  } catch {
    // Expected to be ignored or blocked in user-opened browser tabs
  }

  // Layer 3: Fallback "Session Ended" screen if browser blocked window.close()
  let timerId: number | null = win.setTimeout(() => {
    timerId = null;
    onFallbackSessionEnded();
  }, fallbackDelayMs);

  return {
    outcome: 'browser_close_with_fallback',
    cancelFallback: () => {
      if (timerId !== null) {
        win.clearTimeout(timerId);
        timerId = null;
      }
    },
  };
}

import { PlayerProgress } from '../types/lab';
import { StorageLike } from '../engine/welcomeSplashState';
import { resolveLabId } from '../data/labRegistry';

/**
 * Safely resolves `window.localStorage` without throwing SecurityError in
 * strict private browsing, sandboxed iframes, or hardened Android WebViews.
 */
export function getSafeLocalStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Safely resolves `window.sessionStorage` without throwing SecurityError in
 * strict private browsing, sandboxed iframes, or hardened Android WebViews.
 */
export function getSafeSessionStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function safeStorageGet(
  storage: StorageLike | null | undefined,
  key: string
): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export function safeStorageSet(
  storage: StorageLike | null | undefined,
  key: string,
  value: string
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeStorageRemove(
  storage: StorageLike | null | undefined,
  key: string
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function safeStorageGetJson<T>(
  storage: StorageLike | null | undefined,
  key: string,
  sanitize: (raw: unknown) => T,
  fallback: T
): T {
  const raw = safeStorageGet(storage, key);
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    return sanitize(parsed);
  } catch {
    return fallback;
  }
}

export function safeStorageSetJson(
  storage: StorageLike | null | undefined,
  key: string,
  value: unknown
): boolean {
  try {
    return safeStorageSet(storage, key, JSON.stringify(value));
  } catch {
    return false;
  }
}

export const EMPTY_PLAYER_PROGRESS: PlayerProgress = {
  completedMissionIds: [],
  bestScores: {},
  totalXp: 0,
};

/**
 * Validates and normalizes parsed `PlayerProgress` from storage so corrupted
 * payloads (e.g. `"null"`, arrays, NaN scores, or prototype keys) never crash UI.
 * Also maps retired legacy lab IDs through `LEGACY_LAB_ID_ALIASES`.
 */
export function sanitizePlayerProgress(raw: unknown): PlayerProgress {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { completedMissionIds: [], bestScores: {}, totalXp: 0 };
  }
  const obj = raw as Record<string, unknown>;

  const completedMissionIds: string[] = Array.isArray(obj.completedMissionIds)
    ? Array.from(
        new Set(
          obj.completedMissionIds
            .filter(
              (id): id is string =>
                typeof id === 'string' && /^[a-z0-9_-]{1,80}$/i.test(id)
            )
            .map((id) => resolveLabId(id))
        )
      )
    : [];

  const bestScores: Record<string, number> = {};
  if (
    obj.bestScores &&
    typeof obj.bestScores === 'object' &&
    !Array.isArray(obj.bestScores)
  ) {
    for (const [k, v] of Object.entries(
      obj.bestScores as Record<string, unknown>
    )) {
      if (
        k !== '__proto__' &&
        k !== 'constructor' &&
        k !== 'prototype' &&
        /^[a-z0-9_-]{1,80}$/i.test(k) &&
        typeof v === 'number' &&
        Number.isFinite(v) &&
        v >= 0 &&
        v <= 100
      ) {
        const canonicalKey = resolveLabId(k);
        bestScores[canonicalKey] = Math.max(bestScores[canonicalKey] ?? 0, v);
      }
    }
  }

  const totalXp =
    typeof obj.totalXp === 'number' &&
    Number.isFinite(obj.totalXp) &&
    obj.totalXp >= 0
      ? Math.round(obj.totalXp)
      : 0;

  return { completedMissionIds, bestScores, totalXp };
}

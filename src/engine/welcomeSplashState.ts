export const WELCOME_SPLASH_STORAGE_KEY = 'labcraft_welcome_seen_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface WelcomeVisibilityInput {
  hasSeenInSession: boolean;
  autostart: boolean;
  hasDeepLink: boolean;
}

/**
 * Determines whether the Welcome Splash Screen should appear on initial load.
 * Skips automatically when the user already dismissed it in this session,
 * or when launched via `?autostart=1` or a direct mission/instrument deep link.
 */
export function shouldShowWelcomeSplash(
  input: WelcomeVisibilityInput
): boolean {
  if (input.autostart || input.hasDeepLink) {
    return false;
  }
  return !input.hasSeenInSession;
}

/** Safely reads whether the welcome splash was dismissed during the current session. */
export function readWelcomeSeen(storage: StorageLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(WELCOME_SPLASH_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Safely writes or clears the welcome splash session flag. */
export function writeWelcomeSeen(
  storage: StorageLike | null | undefined,
  seen: boolean
): void {
  if (!storage) return;
  try {
    if (seen) {
      storage.setItem(WELCOME_SPLASH_STORAGE_KEY, '1');
    } else {
      storage.removeItem(WELCOME_SPLASH_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or restricted-context exceptions
  }
}

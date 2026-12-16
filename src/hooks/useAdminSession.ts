import { useCallback, useEffect, useState } from 'react';

export type AdminAuthErrorCode =
  | 'invalid_credentials'
  | 'too_many_attempts'
  | 'invalid_input'
  | 'already_claimed'
  | 'bootstrap_disabled'
  | 'network_error';

export interface AdminActionResult {
  ok: boolean;
  error?: AdminAuthErrorCode;
}

export interface UseAdminSessionResult {
  isAdmin: boolean;
  adminUsername: string | null;
  needsBootstrap: boolean;
  loading: boolean;
  simulateNormalUser: boolean;
  /** True only when authenticated as Admin AND not previewing as Normal User */
  adminUnlockedView: boolean;
  setSimulateNormalUser: (simulate: boolean) => void;
  toggleSimulateNormalUser: () => void;
  refreshStatus: () => Promise<void>;
  login: (username: string, password: string) => Promise<AdminActionResult>;
  claimAdmin: (username: string, password: string) => Promise<AdminActionResult>;
  logout: () => Promise<void>;
}

const ADMIN_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'LabCraft-Admin',
};

/**
 * Manages server-verified Admin sessions backed by an HttpOnly session cookie.
 * Never stores credentials or auth tokens in localStorage or sessionStorage.
 */
export function useAdminSession(): UseAdminSessionResult {
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [loading, setLoading] = useState(true);
  const [simulateNormalUser, setSimulateNormalUser] = useState(false);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        setIsAdmin(false);
        setAdminUsername(null);
        setNeedsBootstrap(false);
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        username?: string | null;
        needsBootstrap?: boolean;
      };
      setIsAdmin(Boolean(data.authenticated));
      setAdminUsername(
        data.authenticated && typeof data.username === 'string'
          ? data.username
          : null
      );
      setNeedsBootstrap(Boolean(data.needsBootstrap));
      if (!data.authenticated) {
        setSimulateNormalUser(false);
      }
    } catch {
      setIsAdmin(false);
      setAdminUsername(null);
      setNeedsBootstrap(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const login = useCallback(
    async (username: string, password: string): Promise<AdminActionResult> => {
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          credentials: 'include',
          headers: ADMIN_HEADERS,
          body: JSON.stringify({ username, password }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          username?: string | null;
          error?: string;
        };

        if (!res.ok || !payload.authenticated) {
          if (res.status === 429 || payload.error === 'too_many_attempts') {
            return { ok: false, error: 'too_many_attempts' };
          }
          if (payload.error === 'invalid_input') {
            return { ok: false, error: 'invalid_input' };
          }
          return { ok: false, error: 'invalid_credentials' };
        }

        setIsAdmin(true);
        setAdminUsername(
          typeof payload.username === 'string' ? payload.username : null
        );
        setNeedsBootstrap(false);
        setSimulateNormalUser(false);
        return { ok: true };
      } catch {
        return { ok: false, error: 'network_error' };
      }
    },
    []
  );

  const claimAdmin = useCallback(
    async (username: string, password: string): Promise<AdminActionResult> => {
      try {
        const res = await fetch('/api/admin/bootstrap', {
          method: 'POST',
          credentials: 'include',
          headers: ADMIN_HEADERS,
          body: JSON.stringify({ username, password }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          username?: string | null;
          error?: string;
        };

        if (!res.ok || !payload.authenticated) {
          if (res.status === 429 || payload.error === 'too_many_attempts') {
            return { ok: false, error: 'too_many_attempts' };
          }
          if (payload.error === 'invalid_input') {
            return { ok: false, error: 'invalid_input' };
          }
          if (payload.error === 'already_claimed') {
            setNeedsBootstrap(false);
            return { ok: false, error: 'already_claimed' };
          }
          if (payload.error === 'bootstrap_disabled') {
            setNeedsBootstrap(false);
            return { ok: false, error: 'bootstrap_disabled' };
          }
          return { ok: false, error: 'invalid_credentials' };
        }

        setIsAdmin(true);
        setAdminUsername(
          typeof payload.username === 'string' ? payload.username : null
        );
        setNeedsBootstrap(false);
        setSimulateNormalUser(false);
        return { ok: true };
      } catch {
        return { ok: false, error: 'network_error' };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: ADMIN_HEADERS,
      });
    } catch {
      // Clear local UI state even if network call fails
    } finally {
      setIsAdmin(false);
      setAdminUsername(null);
      setSimulateNormalUser(false);
    }
  }, []);

  const toggleSimulateNormalUser = useCallback(() => {
    setSimulateNormalUser((prev) => !prev);
  }, []);

  return {
    isAdmin,
    adminUsername,
    needsBootstrap,
    loading,
    simulateNormalUser,
    adminUnlockedView: isAdmin && !simulateNormalUser,
    setSimulateNormalUser,
    toggleSimulateNormalUser,
    refreshStatus,
    login,
    claimAdmin,
    logout,
  };
}

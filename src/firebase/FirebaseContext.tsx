import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Language, PlayerProgress } from '../types/lab';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isTransientOfflineError,
} from './firebase';
import {
  buildLabRunFields,
  buildUserProfileFields,
  createSafeRunId,
  mergePlayerProgress,
  sanitizeBestScores,
  sanitizeCompletedMissionIds,
  clampTotalXp,
} from './payloadGuards';

export interface CloudLabRun {
  runId: string;
  missionId: string;
  score: number;
  passed: boolean;
  xpEarned: number;
  specimenId?: string;
  createdAtMs: number;
}

export interface CloudUserProfile {
  ownerId: string;
  displayName: string;
  preferredLang: Language;
  ppeDone: boolean;
  progress: PlayerProgress;
}

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  profileLoaded: boolean;
  cloudProfile: CloudUserProfile | null;
  recentRuns: CloudLabRun[];
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  syncProfileToCloud: (params: {
    progress: PlayerProgress;
    ppeDone: boolean;
    preferredLang: Language;
  }) => Promise<void>;
  recordLabRun: (params: {
    missionId: string;
    score: number;
    passed: boolean;
    xpEarned: number;
    specimenId?: string;
  }) => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function toSafeClientErrorCode(error: unknown): 'quota_exceeded' | 'sync_unavailable' {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('Quota exceeded') || msg.includes('resource-exhausted')) {
    return 'quota_exceeded';
  }
  return 'sync_unavailable';
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [cloudProfile, setCloudProfile] = useState<CloudUserProfile | null>(null);
  const [recentRuns, setRecentRuns] = useState<CloudLabRun[]>([]);
  const [reconnectTick, setReconnectTick] = useState(0);
  const profileExistsRef = useRef<boolean>(false);
  const listenerDroppedRef = useRef<boolean>(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setProfileLoaded(false);
      if (!nextUser) {
        setCloudProfile(null);
        setRecentRuns([]);
        profileExistsRef.current = false;
        listenerDroppedRef.current = false;
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      setAuthError((prev) => (prev === 'sync_unavailable' ? null : prev));
      if (listenerDroppedRef.current) {
        listenerDroppedRef.current = false;
        setReconnectTick((n) => n + 1);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // Attach Firestore snapshot listeners ONLY when auth is ready and user is authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    setProfileLoaded(false);
    profileExistsRef.current = false;

    const userPath = `users/${user.uid}`;
    const userDocRef = doc(db, 'users', user.uid);
    const unsubProfile = onSnapshot(
      userDocRef,
      (snap) => {
        if (!snap.exists()) {
          profileExistsRef.current = false;
          setCloudProfile(null);
          // Only mark loaded on non-existence once confirmed by server (avoid cache false-negative)
          if (!snap.metadata.fromCache) {
            setProfileLoaded(true);
          }
          return;
        }
        profileExistsRef.current = true;
        setProfileLoaded(true);
        const data = snap.data();
        setCloudProfile({
          ownerId: user.uid,
          displayName:
            typeof data.displayName === 'string'
              ? data.displayName
              : user.displayName || 'LabCraft Learner',
          preferredLang: data.preferredLang === 'en' ? 'en' : 'ar',
          ppeDone: Boolean(data.ppeDone),
          progress: {
            completedMissionIds: Array.isArray(data.completedMissionIds)
              ? sanitizeCompletedMissionIds(data.completedMissionIds)
              : [],
            bestScores: sanitizeBestScores(
              data.bestScores as Record<string, unknown> | undefined
            ),
            totalXp: clampTotalXp(
              typeof data.totalXp === 'number' ? data.totalXp : 0
            ),
          },
        });
      },
      (error) => {
        if (isTransientOfflineError(error)) {
          listenerDroppedRef.current = true;
          return;
        }
        try {
          handleFirestoreError(error, OperationType.GET, userPath);
        } catch (wrapped) {
          setAuthError(toSafeClientErrorCode(wrapped));
        }
      }
    );

    const runsPath = `users/${user.uid}/labRuns`;
    const runsQuery = query(
      collection(db, 'users', user.uid, 'labRuns'),
      where('ownerId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(15)
    );

    const unsubRuns = onSnapshot(
      runsQuery,
      (snapshot) => {
        const mapped: CloudLabRun[] = snapshot.docs.map((d) => {
          const raw = d.data();
          const ts = raw.createdAt as Timestamp | undefined;
          return {
            runId: typeof raw.runId === 'string' ? raw.runId : d.id,
            missionId: typeof raw.missionId === 'string' ? raw.missionId : '',
            score: typeof raw.score === 'number' ? raw.score : 0,
            passed: Boolean(raw.passed),
            xpEarned: typeof raw.xpEarned === 'number' ? raw.xpEarned : 0,
            specimenId:
              typeof raw.specimenId === 'string' ? raw.specimenId : undefined,
            createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          };
        });
        setRecentRuns(mapped);
      },
      (error) => {
        if (isTransientOfflineError(error)) {
          listenerDroppedRef.current = true;
          return;
        }
        try {
          handleFirestoreError(error, OperationType.LIST, runsPath);
        } catch (wrapped) {
          setAuthError(toSafeClientErrorCode(wrapped));
        }
      }
    );

    return () => {
      unsubProfile();
      unsubRuns();
    };
  }, [authReady, user, reconnectTick]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError('auth_failed');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch {
      setAuthError('auth_failed');
    }
  }, []);

  const syncProfileToCloud = useCallback(
    async ({
      progress,
      ppeDone,
      preferredLang,
    }: {
      progress: PlayerProgress;
      ppeDone: boolean;
      preferredLang: Language;
    }) => {
      if (!auth.currentUser || !auth.currentUser.emailVerified) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const uid = auth.currentUser.uid;
      const sanitized = buildUserProfileFields({
        ownerId: uid,
        displayName: auth.currentUser.displayName,
        preferredLang,
        ppeDone,
        progress,
      });
      if (!sanitized) return;

      const userPath = `users/${uid}`;
      const userDocRef = doc(db, 'users', uid);

      let docExists = profileExistsRef.current;
      let mergedSanitized = sanitized;

      try {
        // Authoritatively confirm existence before ever attempting setDoc (create)
        // so we never overwrite an existing profile's immutable createdAt field.
        if (!docExists) {
          const existingSnap = await getDoc(userDocRef);
          if (existingSnap.exists()) {
            docExists = true;
            profileExistsRef.current = true;
            const existingData = existingSnap.data();
            const existingProgress: PlayerProgress = {
              completedMissionIds: Array.isArray(existingData.completedMissionIds)
                ? sanitizeCompletedMissionIds(existingData.completedMissionIds)
                : [],
              bestScores: sanitizeBestScores(
                existingData.bestScores as Record<string, unknown> | undefined
              ),
              totalXp: clampTotalXp(
                typeof existingData.totalXp === 'number' ? existingData.totalXp : 0
              ),
            };
            const mergedProgress = mergePlayerProgress(progress, existingProgress);
            const rebuilt = buildUserProfileFields({
              ownerId: uid,
              displayName: auth.currentUser.displayName,
              preferredLang,
              ppeDone: Boolean(ppeDone || existingData.ppeDone),
              progress: mergedProgress,
            });
            if (rebuilt) {
              mergedSanitized = rebuilt;
            }
          }
        }

        const attemptedOp = docExists ? OperationType.UPDATE : OperationType.CREATE;
        try {
          if (!docExists) {
            await setDoc(userDocRef, {
              ...mergedSanitized,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            profileExistsRef.current = true;
          } else {
            await updateDoc(userDocRef, {
              displayName: mergedSanitized.displayName,
              preferredLang: mergedSanitized.preferredLang,
              ppeDone: mergedSanitized.ppeDone,
              totalXp: mergedSanitized.totalXp,
              completedMissionIds: mergedSanitized.completedMissionIds,
              bestScores: mergedSanitized.bestScores,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (writeError) {
          if (isTransientOfflineError(writeError)) return;
          try {
            handleFirestoreError(writeError, attemptedOp, userPath);
          } catch (wrapped) {
            setAuthError(toSafeClientErrorCode(wrapped));
          }
        }
      } catch (readError) {
        if (isTransientOfflineError(readError)) return;
        try {
          handleFirestoreError(readError, OperationType.GET, userPath);
        } catch (wrapped) {
          setAuthError(toSafeClientErrorCode(wrapped));
        }
      }
    },
    []
  );

  const recordLabRun = useCallback(
    async ({
      missionId,
      score,
      passed,
      xpEarned,
      specimenId,
    }: {
      missionId: string;
      score: number;
      passed: boolean;
      xpEarned: number;
      specimenId?: string;
    }) => {
      if (!auth.currentUser || !auth.currentUser.emailVerified) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (!profileExistsRef.current) return;
      const uid = auth.currentUser.uid;
      const runId = createSafeRunId(missionId);
      const payload = buildLabRunFields({
        runId,
        ownerId: uid,
        missionId,
        score,
        passed,
        xpEarned,
        specimenId,
      });
      if (!payload) return;

      const runPath = `users/${uid}/labRuns/${runId}`;
      try {
        await setDoc(doc(db, 'users', uid, 'labRuns', runId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        if (isTransientOfflineError(error)) return;
        try {
          handleFirestoreError(error, OperationType.CREATE, runPath);
        } catch (wrapped) {
          setAuthError(toSafeClientErrorCode(wrapped));
        }
      }
    },
    []
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      authReady,
      signingIn,
      authError,
      profileLoaded,
      cloudProfile,
      recentRuns,
      signInWithGoogle,
      signOutUser,
      syncProfileToCloud,
      recordLabRun,
      clearAuthError,
    }),
    [
      user,
      authReady,
      signingIn,
      authError,
      profileLoaded,
      cloudProfile,
      recentRuns,
      signInWithGoogle,
      signOutUser,
      syncProfileToCloud,
      recordLabRun,
      clearAuthError,
    ]
  );

  return (
    <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}

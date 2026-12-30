import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Language } from '../types/lab';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  isTransientOfflineError,
} from './firebase';
import {
  FIREBASE_ID_PATTERN,
  MAX_ID_LENGTH,
} from './payloadGuards';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const FEEDBACK_COLLECTION = 'feedback_reports';

// Explicit admin configuration (NO passwords, bot tokens, or private API keys!)
// Set VITE_FEEDBACK_ADMIN_UID in your environment to pin admin access strictly by UID.
export const FEEDBACK_ADMIN_EMAIL = 'fatehmaktabi43@gmail.com';
export const FEEDBACK_ADMIN_UID = (
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env
      ?.VITE_FEEDBACK_ADMIN_UID) ||
  ''
).trim();

export const FEEDBACK_MESSAGE_MIN = 5;
export const FEEDBACK_MESSAGE_MAX = 1500;
export const FEEDBACK_CONTACT_MAX = 120;
export const FEEDBACK_LAB_ID_MAX = 80;
export const FEEDBACK_LAB_TITLE_MAX = 120;
export const FEEDBACK_STAGE_MAX = 80;
export const FEEDBACK_VIEWPORT_MAX = 32;
export const FEEDBACK_UA_MAX = 300;
export const FEEDBACK_URL_MAX = 200;
export const FEEDBACK_USER_NAME_MAX = 80;
export const FEEDBACK_USER_EMAIL_MAX = 160;
export const FEEDBACK_COOLDOWN_MS = 30_000;
export const FEEDBACK_COOLDOWN_STORAGE_KEY = 'labcraft_feedback_cooldown_until_v1';

export type FeedbackReportType =
  | 'technical'
  | 'scientific'
  | 'design'
  | 'suggestion';

export type FeedbackReportStatus = 'new' | 'in_progress' | 'resolved';

export type FeedbackLabMode = 'training' | 'exam';
export type FeedbackOrientation = 'portrait' | 'landscape';

export const FEEDBACK_TYPES: readonly FeedbackReportType[] = [
  'technical',
  'scientific',
  'design',
  'suggestion',
] as const;

export const FEEDBACK_STATUSES: readonly FeedbackReportStatus[] = [
  'new',
  'in_progress',
  'resolved',
] as const;

export const FEEDBACK_TYPE_LABELS: Record<
  FeedbackReportType,
  { ar: string; en: string }
> = {
  technical: { ar: 'خطأ تقني', en: 'Technical Bug' },
  scientific: { ar: 'خطأ علمي', en: 'Scientific Error' },
  design: { ar: 'مشكلة تصميم', en: 'Design Issue' },
  suggestion: { ar: 'اقتراح', en: 'Suggestion' },
};

export const FEEDBACK_STATUS_LABELS: Record<
  FeedbackReportStatus,
  { ar: string; en: string }
> = {
  new: { ar: 'جديد', en: 'New' },
  in_progress: { ar: 'قيد الإصلاح', en: 'In Progress' },
  resolved: { ar: 'تم الإصلاح', en: 'Resolved' },
};

export interface FeedbackReportRecord {
  id: string;
  type: FeedbackReportType;
  message: string;
  contact: string | null;
  status: FeedbackReportStatus;
  userUid: string | null;
  userEmail: string | null;
  userName: string | null;
  isGuest: boolean;
  labId: string;
  labTitle: string;
  stageIndex: string | null;
  labMode: FeedbackLabMode;
  lang: Language;
  viewport: string;
  orientation: FeedbackOrientation;
  userAgent: string;
  urlPath: string;
  createdAtMs: number;
}

export interface FeedbackContextSnapshot {
  labId?: string | null;
  labTitle?: string | null;
  stageIndex?: string | null;
  labMode?: FeedbackLabMode | null;
  lang: Language;
}

/**
 * Returns true ONLY when the signed-in Firebase user is verified and matches
 * either the explicit VITE_FEEDBACK_ADMIN_UID env constant or the configured
 * verified admin email.
 */
export function isFeedbackAdminUser(
  user: Pick<User, 'uid' | 'email' | 'emailVerified'> | null | undefined
): boolean {
  if (!user || user.emailVerified !== true) return false;
  if (FEEDBACK_ADMIN_UID.length > 0 && user.uid === FEEDBACK_ADMIN_UID) {
    return true;
  }
  const email = (user.email ?? '').trim().toLowerCase();
  return email.length > 0 && email === FEEDBACK_ADMIN_EMAIL.toLowerCase();
}

export function stripUnsafeText(
  raw: string | null | undefined,
  maxLen: number,
  preserveNewlines = false
): string {
  const input = raw ?? '';
  const cleaned = preserveNewlines
    ? input
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g, '')
        .replace(/\r\n/g, '\n')
        .trim()
    : input
        .replace(/[\u0000-\u001F\u007F<>]/g, '')
        .trim()
        .replace(/\s+/g, ' ');
  return cleaned.slice(0, maxLen);
}

export function createSafeFeedbackId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const id = `fb_${Date.now()}_${rand}`;
  return id.slice(0, MAX_ID_LENGTH);
}

export function isValidFeedbackId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= MAX_ID_LENGTH &&
    FIREBASE_ID_PATTERN.test(value)
  );
}

export function getFeedbackCooldownRemainingMs(nowMs = Date.now()): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(FEEDBACK_COOLDOWN_STORAGE_KEY);
    const until = raw ? Number(raw) : 0;
    if (!Number.isFinite(until) || until <= nowMs) return 0;
    return Math.ceil(until - nowMs);
  } catch {
    return 0;
  }
}

export function recordFeedbackCooldown(nowMs = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      FEEDBACK_COOLDOWN_STORAGE_KEY,
      String(nowMs + FEEDBACK_COOLDOWN_MS)
    );
  } catch {
    // Non-fatal if storage is blocked
  }
}

export function detectActiveStageLabel(): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const activeTab = document.querySelector<HTMLElement>(
      '[data-testid^="hplc-step-"].bg-sky-500, [role="tab"][aria-selected="true"], [data-active-scene], [data-active-stage]'
    );
    if (!activeTab) return null;
    const explicit =
      activeTab.getAttribute('data-active-scene') ||
      activeTab.getAttribute('data-active-stage');
    if (explicit) {
      return stripUnsafeText(explicit, FEEDBACK_STAGE_MAX) || null;
    }
    const text = stripUnsafeText(activeTab.textContent, FEEDBACK_STAGE_MAX);
    return text || null;
  } catch {
    return null;
  }
}

export function captureAutoFeedbackMetadata(
  ctx: FeedbackContextSnapshot
): Omit<
  FeedbackReportRecord,
  'id' | 'type' | 'message' | 'contact' | 'status' | 'userUid' | 'userEmail' | 'userName' | 'isGuest' | 'createdAtMs'
> {
  const width = typeof window !== 'undefined' ? Math.max(0, Math.round(window.innerWidth)) : 0;
  const height = typeof window !== 'undefined' ? Math.max(0, Math.round(window.innerHeight)) : 0;
  const orientation: FeedbackOrientation =
    width >= height ? 'landscape' : 'portrait';
  const viewport = stripUnsafeText(`${width}×${height}`, FEEDBACK_VIEWPORT_MAX);
  const userAgent =
    typeof navigator !== 'undefined'
      ? stripUnsafeText(navigator.userAgent, FEEDBACK_UA_MAX) || 'unknown'
      : 'unknown';
  const urlPath =
    typeof window !== 'undefined'
      ? stripUnsafeText(
          `${window.location.pathname}${window.location.search}`,
          FEEDBACK_URL_MAX
        ) || '/'
      : '/';

  const labId =
    stripUnsafeText(ctx.labId, FEEDBACK_LAB_ID_MAX) || 'catalog';
  const labTitle =
    stripUnsafeText(ctx.labTitle, FEEDBACK_LAB_TITLE_MAX) ||
    (labId === 'catalog' ? 'LabCraft Catalog' : labId);
  const rawStage = ctx.stageIndex ?? detectActiveStageLabel();
  const stageIndex = rawStage
    ? stripUnsafeText(rawStage, FEEDBACK_STAGE_MAX) || null
    : null;

  return {
    labId,
    labTitle,
    stageIndex,
    labMode: ctx.labMode === 'exam' ? 'exam' : 'training',
    lang: ctx.lang === 'en' ? 'en' : 'ar',
    viewport,
    orientation,
    userAgent,
    urlPath,
  };
}

export interface SubmitFeedbackInput {
  type: FeedbackReportType;
  message: string;
  contact?: string;
  context: FeedbackContextSnapshot;
  user: User | null;
}

export interface SubmitFeedbackResult {
  ok: boolean;
  reportId?: string;
  reason?:
    | 'invalid_message'
    | 'invalid_type'
    | 'cooldown'
    | 'offline'
    | 'permission_denied'
    | 'error';
}

export function buildFeedbackCreatePayload(
  input: SubmitFeedbackInput
):
  | {
      ok: true;
      reportId: string;
      data: Record<string, unknown>;
    }
  | { ok: false; reason: 'invalid_message' | 'invalid_type' } {
  if (!FEEDBACK_TYPES.includes(input.type)) {
    return { ok: false, reason: 'invalid_type' };
  }
  const cleanMessage = stripUnsafeText(
    input.message,
    FEEDBACK_MESSAGE_MAX,
    true
  );
  if (
    cleanMessage.length < FEEDBACK_MESSAGE_MIN ||
    cleanMessage.length > FEEDBACK_MESSAGE_MAX
  ) {
    return { ok: false, reason: 'invalid_message' };
  }

  const cleanContactRaw = stripUnsafeText(input.contact, FEEDBACK_CONTACT_MAX);
  const contact = cleanContactRaw.length > 0 ? cleanContactRaw : null;

  const meta = captureAutoFeedbackMetadata(input.context);
  const signedIn = Boolean(input.user);

  const userUid = signedIn && input.user ? input.user.uid : null;
  const userEmail =
    signedIn && input.user?.email
      ? stripUnsafeText(input.user.email, FEEDBACK_USER_EMAIL_MAX) || null
      : null;
  const userName =
    signedIn && input.user?.displayName
      ? stripUnsafeText(input.user.displayName, FEEDBACK_USER_NAME_MAX) || null
      : null;

  return {
    ok: true,
    reportId: createSafeFeedbackId(),
    data: {
      type: input.type,
      message: cleanMessage,
      contact,
      status: 'new' as FeedbackReportStatus,
      userUid,
      userEmail,
      userName,
      isGuest: !signedIn,
      labId: meta.labId,
      labTitle: meta.labTitle,
      stageIndex: meta.stageIndex,
      labMode: meta.labMode,
      lang: meta.lang,
      viewport: meta.viewport,
      orientation: meta.orientation,
      userAgent: meta.userAgent,
      urlPath: meta.urlPath,
    },
  };
}

export async function submitFeedbackReport(
  input: SubmitFeedbackInput
): Promise<SubmitFeedbackResult> {
  if (getFeedbackCooldownRemainingMs() > 0) {
    return { ok: false, reason: 'cooldown' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, reason: 'offline' };
  }

  const built = buildFeedbackCreatePayload({
    ...input,
    user: auth.currentUser,
  });
  if (!built.ok) {
    return { ok: false, reason: built.reason };
  }

  const path = `${FEEDBACK_COLLECTION}/${built.reportId}`;
  try {
    await setDoc(doc(db, FEEDBACK_COLLECTION, built.reportId), {
      ...built.data,
      createdAt: serverTimestamp(),
    });
    recordFeedbackCooldown();
    return { ok: true, reportId: built.reportId };
  } catch (error) {
    if (isTransientOfflineError(error)) {
      return { ok: false, reason: 'offline' };
    }
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      return { ok: false, reason: 'permission_denied' };
    }
    try {
      handleFirestoreError(error, OperationType.CREATE, path);
    } catch {
      return { ok: false, reason: 'error' };
    }
  }
}

export function subscribeFeedbackReports(
  onData: (reports: FeedbackReportRecord[]) => void,
  onError: (code: 'offline' | 'permission_denied' | 'error') => void
): () => void {
  const path = FEEDBACK_COLLECTION;
  const q = query(
    collection(db, FEEDBACK_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FeedbackReportRecord[] = snapshot.docs.map((d) => {
        const raw = d.data();
        const ts = raw.createdAt as Timestamp | undefined;
        const type: FeedbackReportType = FEEDBACK_TYPES.includes(
          raw.type as FeedbackReportType
        )
          ? (raw.type as FeedbackReportType)
          : 'technical';
        const status: FeedbackReportStatus = FEEDBACK_STATUSES.includes(
          raw.status as FeedbackReportStatus
        )
          ? (raw.status as FeedbackReportStatus)
          : 'new';
        return {
          id: d.id,
          type,
          message: typeof raw.message === 'string' ? raw.message : '',
          contact: typeof raw.contact === 'string' ? raw.contact : null,
          status,
          userUid: typeof raw.userUid === 'string' ? raw.userUid : null,
          userEmail: typeof raw.userEmail === 'string' ? raw.userEmail : null,
          userName: typeof raw.userName === 'string' ? raw.userName : null,
          isGuest: Boolean(raw.isGuest),
          labId: typeof raw.labId === 'string' ? raw.labId : 'catalog',
          labTitle: typeof raw.labTitle === 'string' ? raw.labTitle : 'LabCraft',
          stageIndex:
            typeof raw.stageIndex === 'string' ? raw.stageIndex : null,
          labMode: raw.labMode === 'exam' ? 'exam' : 'training',
          lang: raw.lang === 'en' ? 'en' : 'ar',
          viewport: typeof raw.viewport === 'string' ? raw.viewport : '',
          orientation:
            raw.orientation === 'portrait' ? 'portrait' : 'landscape',
          userAgent: typeof raw.userAgent === 'string' ? raw.userAgent : '',
          urlPath: typeof raw.urlPath === 'string' ? raw.urlPath : '/',
          createdAtMs:
            ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onData(items);
    },
    (error) => {
      if (isTransientOfflineError(error)) {
        onError('offline');
        return;
      }
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        onError('permission_denied');
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        onError('error');
      }
    }
  );
}

export async function updateFeedbackReportStatus(
  reportId: string,
  status: FeedbackReportStatus
): Promise<boolean> {
  if (!auth.currentUser || !isValidFeedbackId(reportId)) return false;
  if (!FEEDBACK_STATUSES.includes(status)) return false;
  const path = `${FEEDBACK_COLLECTION}/${reportId}`;
  try {
    await updateDoc(doc(db, FEEDBACK_COLLECTION, reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (isTransientOfflineError(error)) return false;
    try {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } catch {
      return false;
    }
  }
}

export async function deleteFeedbackReport(reportId: string): Promise<boolean> {
  if (!auth.currentUser || !isValidFeedbackId(reportId)) return false;
  const path = `${FEEDBACK_COLLECTION}/${reportId}`;
  try {
    await deleteDoc(doc(db, FEEDBACK_COLLECTION, reportId));
    return true;
  } catch (error) {
    if (isTransientOfflineError(error)) return false;
    try {
      handleFirestoreError(error, OperationType.DELETE, path);
    } catch {
      return false;
    }
  }
}

export function formatFeedbackAiSummary(report: FeedbackReportRecord): string {
  const typeLabel = FEEDBACK_TYPE_LABELS[report.type].en;
  const statusLabel = FEEDBACK_STATUS_LABELS[report.status].en;
  const reporter = report.isGuest
    ? `Guest${report.contact ? ` (${report.contact})` : ''}`
    : `${report.userName || 'User'} <${report.userEmail || report.userUid || 'verified'}>${
        report.contact ? ` | Contact: ${report.contact}` : ''
      }`;
  const createdIso = new Date(report.createdAtMs).toISOString();

  return [
    `### LabCraft Bug / Feedback Report`,
    `- **ID:** ${report.id}`,
    `- **Type:** ${typeLabel} (${FEEDBACK_TYPE_LABELS[report.type].ar})`,
    `- **Status:** ${statusLabel}`,
    `- **Lab:** ${report.labTitle} (\`${report.labId}\`)`,
    `- **Scene / Stage:** ${report.stageIndex ?? 'N/A'}`,
    `- **Mode / Lang:** ${report.labMode} / ${report.lang}`,
    `- **Viewport:** ${report.viewport} • ${report.orientation}`,
    `- **URL:** ${report.urlPath}`,
    `- **Reporter:** ${reporter}`,
    `- **Reported At:** ${createdIso}`,
    `- **User Agent:** ${report.userAgent}`,
    ``,
    `**Message:**`,
    report.message,
  ].join('\n');
}

import { Language, PlayerProgress } from '../types/lab';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const FIREBASE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const MAX_ID_LENGTH = 128;
export const MAX_DISPLAY_NAME_LENGTH = 80;
export const MAX_MISSION_ID_LENGTH = 80;
export const MAX_SPECIMEN_ID_LENGTH = 80;
export const MAX_COMPLETED_MISSIONS = 50;
export const MAX_BEST_SCORES_KEYS = 50;
export const MAX_TOTAL_XP = 100000;
export const MAX_RUN_XP = 5000;
export const MAX_SCORE = 100;

export interface SanitizedUserProfileFields {
  ownerId: string;
  displayName: string;
  preferredLang: Language;
  ppeDone: boolean;
  totalXp: number;
  completedMissionIds: string[];
  bestScores: Record<string, number>;
}

export interface SanitizedLabRunFields {
  runId: string;
  ownerId: string;
  missionId: string;
  score: number;
  passed: boolean;
  xpEarned: number;
  specimenId?: string;
}

export function isValidFirestoreId(value: unknown, maxLen = MAX_ID_LENGTH): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= maxLen &&
    FIREBASE_ID_PATTERN.test(value)
  );
}

export function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!cleaned) return 'LabCraft Learner';
  return cleaned.slice(0, MAX_DISPLAY_NAME_LENGTH);
}

export function sanitizeCompletedMissionIds(ids: readonly unknown[]): string[] {
  const unique = new Set<string>();
  for (const item of ids) {
    if (isValidFirestoreId(item, MAX_MISSION_ID_LENGTH)) {
      unique.add(item);
      if (unique.size >= MAX_COMPLETED_MISSIONS) break;
    }
  }
  return Array.from(unique);
}

export function sanitizeBestScores(
  scores: Record<string, unknown> | null | undefined
): Record<string, number> {
  const out: Record<string, number> = {};
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) {
    return out;
  }
  let count = 0;
  for (const [key, val] of Object.entries(scores)) {
    if (count >= MAX_BEST_SCORES_KEYS) break;
    if (
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype' ||
      !isValidFirestoreId(key, MAX_MISSION_ID_LENGTH)
    ) {
      continue;
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = Math.max(0, Math.min(MAX_SCORE, Math.round(val)));
      count += 1;
    }
  }
  return out;
}

export function clampTotalXp(xp: number): number {
  if (!Number.isFinite(xp)) return 0;
  return Math.max(0, Math.min(MAX_TOTAL_XP, Math.round(xp)));
}

export function mergePlayerProgress(
  local: PlayerProgress,
  cloud: PlayerProgress
): PlayerProgress {
  const mergedCompleted = sanitizeCompletedMissionIds([
    ...local.completedMissionIds,
    ...cloud.completedMissionIds,
  ]);

  const mergedScores: Record<string, number> = {};
  const allScoreKeys = new Set([
    ...Object.keys(local.bestScores),
    ...Object.keys(cloud.bestScores),
  ]);
  for (const key of allScoreKeys) {
    if (!isValidFirestoreId(key, MAX_MISSION_ID_LENGTH)) continue;
    const localVal = local.bestScores[key] ?? 0;
    const cloudVal = cloud.bestScores[key] ?? 0;
    const best = Math.max(localVal, cloudVal);
    if (Number.isFinite(best)) {
      mergedScores[key] = Math.max(0, Math.min(MAX_SCORE, Math.round(best)));
    }
    if (Object.keys(mergedScores).length >= MAX_BEST_SCORES_KEYS) break;
  }

  return {
    completedMissionIds: mergedCompleted,
    bestScores: mergedScores,
    totalXp: clampTotalXp(Math.max(local.totalXp, cloud.totalXp)),
  };
}

export function buildUserProfileFields(params: {
  ownerId: string;
  displayName: string | null | undefined;
  preferredLang: Language;
  ppeDone: boolean;
  progress: PlayerProgress;
}): SanitizedUserProfileFields | null {
  if (!isValidFirestoreId(params.ownerId, MAX_ID_LENGTH)) return null;
  return {
    ownerId: params.ownerId,
    displayName: sanitizeDisplayName(params.displayName),
    preferredLang: params.preferredLang === 'en' ? 'en' : 'ar',
    ppeDone: Boolean(params.ppeDone),
    totalXp: clampTotalXp(params.progress.totalXp),
    completedMissionIds: sanitizeCompletedMissionIds(
      params.progress.completedMissionIds
    ),
    bestScores: sanitizeBestScores(params.progress.bestScores),
  };
}

export function buildLabRunFields(params: {
  runId: string;
  ownerId: string;
  missionId: string;
  score: number;
  passed: boolean;
  xpEarned: number;
  specimenId?: string;
}): SanitizedLabRunFields | null {
  if (
    !isValidFirestoreId(params.runId, MAX_ID_LENGTH) ||
    !isValidFirestoreId(params.ownerId, MAX_ID_LENGTH) ||
    !isValidFirestoreId(params.missionId, MAX_MISSION_ID_LENGTH)
  ) {
    return null;
  }
  const cleanScore = Number.isFinite(params.score)
    ? Math.max(0, Math.min(MAX_SCORE, Math.round(params.score)))
    : 0;
  const cleanXp = Number.isFinite(params.xpEarned)
    ? Math.max(0, Math.min(MAX_RUN_XP, Math.round(params.xpEarned)))
    : 0;

  const base: SanitizedLabRunFields = {
    runId: params.runId,
    ownerId: params.ownerId,
    missionId: params.missionId,
    score: cleanScore,
    passed: Boolean(params.passed),
    xpEarned: cleanXp,
  };

  if (typeof params.specimenId === 'string') {
    const cleanSpecimen = params.specimenId
      .replace(/[\u0000-\u001F\u007F<>]/g, '')
      .trim()
      .slice(0, MAX_SPECIMEN_ID_LENGTH);
    if (cleanSpecimen.length > 0) {
      base.specimenId = cleanSpecimen;
    }
  }

  return base;
}

export function createSafeRunId(missionId: string): string {
  const safeMission = missionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'run';
  const rand = Math.random().toString(36).slice(2, 10);
  return `${safeMission}_${Date.now()}_${rand}`.slice(0, MAX_ID_LENGTH);
}

const USER_PROFILE_ALLOWED_KEYS = new Set([
  'ownerId',
  'displayName',
  'preferredLang',
  'ppeDone',
  'totalXp',
  'completedMissionIds',
  'bestScores',
  'createdAt',
  'updatedAt',
]);

const LAB_RUN_ALLOWED_KEYS = new Set([
  'runId',
  'ownerId',
  'missionId',
  'score',
  'passed',
  'xpEarned',
  'specimenId',
  'createdAt',
]);

export function validateUserProfileDocument(
  data: Record<string, unknown>,
  expectedUserId: string
): boolean {
  const keys = Object.keys(data);
  if (keys.length !== USER_PROFILE_ALLOWED_KEYS.size) return false;
  for (const k of keys) {
    if (!USER_PROFILE_ALLOWED_KEYS.has(k)) return false;
  }
  if (!isValidFirestoreId(expectedUserId, MAX_ID_LENGTH)) return false;
  if (data.ownerId !== expectedUserId) return false;
  if (
    typeof data.displayName !== 'string' ||
    data.displayName.length < 1 ||
    data.displayName.length > MAX_DISPLAY_NAME_LENGTH
  ) {
    return false;
  }
  if (data.preferredLang !== 'ar' && data.preferredLang !== 'en') return false;
  if (typeof data.ppeDone !== 'boolean') return false;
  if (
    typeof data.totalXp !== 'number' ||
    !Number.isFinite(data.totalXp) ||
    data.totalXp < 0 ||
    data.totalXp > MAX_TOTAL_XP
  ) {
    return false;
  }
  if (
    !Array.isArray(data.completedMissionIds) ||
    data.completedMissionIds.length > MAX_COMPLETED_MISSIONS
  ) {
    return false;
  }
  if (
    data.completedMissionIds.length > 0 &&
    !isValidFirestoreId(data.completedMissionIds[0], MAX_MISSION_ID_LENGTH)
  ) {
    return false;
  }
  if (
    !data.bestScores ||
    typeof data.bestScores !== 'object' ||
    Array.isArray(data.bestScores) ||
    Object.keys(data.bestScores).length > MAX_BEST_SCORES_KEYS
  ) {
    return false;
  }
  if (data.createdAt == null || data.updatedAt == null) return false;
  return true;
}

export function validateLabRunDocument(
  data: Record<string, unknown>,
  expectedUserId: string,
  expectedRunId: string
): boolean {
  const required = [
    'runId',
    'ownerId',
    'missionId',
    'score',
    'passed',
    'xpEarned',
    'createdAt',
  ];
  for (const req of required) {
    if (!(req in data)) return false;
  }
  for (const k of Object.keys(data)) {
    if (!LAB_RUN_ALLOWED_KEYS.has(k)) return false;
  }
  if (
    !isValidFirestoreId(expectedUserId, MAX_ID_LENGTH) ||
    !isValidFirestoreId(expectedRunId, MAX_ID_LENGTH)
  ) {
    return false;
  }
  if (data.runId !== expectedRunId || data.ownerId !== expectedUserId) {
    return false;
  }
  if (!isValidFirestoreId(data.missionId, MAX_MISSION_ID_LENGTH)) return false;
  if (
    typeof data.score !== 'number' ||
    !Number.isFinite(data.score) ||
    data.score < 0 ||
    data.score > MAX_SCORE
  ) {
    return false;
  }
  if (typeof data.passed !== 'boolean') return false;
  if (
    typeof data.xpEarned !== 'number' ||
    !Number.isFinite(data.xpEarned) ||
    data.xpEarned < 0 ||
    data.xpEarned > MAX_RUN_XP
  ) {
    return false;
  }
  if (
    'specimenId' in data &&
    (typeof data.specimenId !== 'string' ||
      data.specimenId.length > MAX_SPECIMEN_ID_LENGTH)
  ) {
    return false;
  }
  if (data.createdAt == null) return false;
  return true;
}

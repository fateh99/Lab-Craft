import { useCallback, useEffect, useRef, useState } from 'react';

export interface ContinuousPourStepInput {
  /** Current volume inside the target vessel (mL) */
  currentMl: number;
  /** Time delta since last frame (seconds) */
  dtSec: number;
  /** Pour rate while held above target rim (mL / second) */
  ratePerSec: number;
  /** Protocol target volume (mL) */
  targetMl: number;
  /** Physical maximum vessel capacity (mL) */
  maxCapacityMl: number;
  /** Active lab mode — training applies soft clamp, exam allows under/over-fill */
  mode: 'training' | 'exam';
  /** Strictly true only while pointer is actively held over a valid rim */
  isPouring: boolean;
  /** Optional override to disable training clamp */
  clampInTraining?: boolean;
}

export interface ContinuousPourStepResult {
  nextMl: number;
  changed: boolean;
  /** True when training mode soft-clamped at targetMl */
  clampedAtTarget: boolean;
  /** True when exam/unclamped pour reached maxCapacityMl */
  hitMaxCapacity: boolean;
}

/**
 * Pure, testable single-step physics update for continuous hold-to-pour dispensing.
 * - Stops immediately when `isPouring` is false (returns exact `currentMl`).
 * - Clamps `dtSec` to [0, 0.1] to prevent huge jumps after background tab pauses.
 * - In `training` mode (when `clampInTraining` is true), soft-clamps at `targetMl`.
 * - In `exam` mode, lets learners under-fill or over-fill freely up to `maxCapacityMl`.
 */
export function stepContinuousPourVolume(
  input: ContinuousPourStepInput
): ContinuousPourStepResult {
  const {
    currentMl,
    dtSec,
    ratePerSec,
    targetMl,
    maxCapacityMl,
    mode,
    isPouring,
    clampInTraining = true,
  } = input;

  if (!isPouring || dtSec <= 0 || ratePerSec <= 0) {
    return {
      nextMl: currentMl,
      changed: false,
      clampedAtTarget: false,
      hitMaxCapacity: currentMl >= maxCapacityMl,
    };
  }

  const safeDt = Math.min(0.1, Math.max(0, dtSec));
  const rawNext = currentMl + ratePerSec * safeDt;
  const shouldClamp = mode === 'training' && clampInTraining;
  const ceiling = shouldClamp ? Math.min(targetMl, maxCapacityMl) : maxCapacityMl;

  // Never decrease if a vessel was already above target (e.g., mode switched)
  if (currentMl >= ceiling) {
    return {
      nextMl: currentMl,
      changed: false,
      clampedAtTarget: shouldClamp && currentMl >= targetMl,
      hitMaxCapacity: currentMl >= maxCapacityMl,
    };
  }

  const nextMl = Math.min(ceiling, rawNext);
  const clampedAtTarget = shouldClamp && nextMl >= targetMl;
  const hitMaxCapacity = nextMl >= maxCapacityMl;

  return {
    nextMl,
    changed: nextMl !== currentMl,
    clampedAtTarget,
    hitMaxCapacity,
  };
}

export interface UseContinuousPourOptions<TTargetId extends string> {
  mode: 'training' | 'exam';
  /** Pour rate in mL per second while held over a rim */
  ratePerSec: number;
  /** Target fill volume in mL (clamped in training, unclamped in exam) */
  targetMl: number;
  /** Absolute vessel overflow limit in mL */
  maxCapacityMl: number;
  /** Optional override for training clamp (defaults to true) */
  clampInTraining?: boolean;
  /** Reads the live current volume for the active target */
  getCurrentMl: (targetId: TTargetId) => number;
  /** Applies the newly stepped volume to state */
  onPourStep: (
    targetId: TTargetId,
    nextMl: number,
    meta: { clampedAtTarget: boolean; hitMaxCapacity: boolean }
  ) => void;
}

export interface UseContinuousPourReturn<TTargetId extends string> {
  /** Currently pouring target ID (null when idle or outside rim) */
  activeTarget: TTargetId | null;
  /** True while liquid stream is actively flowing */
  isPouring: boolean;
  /** Begin or switch continuous pouring over `targetId` */
  startPour: (targetId: TTargetId) => void;
  /** Update hovered rim target; passing `null` stops pouring immediately */
  updateOverTarget: (targetId: TTargetId | null) => void;
  /** Immediately halt pouring and cancel pending animation frame */
  stopPour: () => void;
}

/**
 * Reusable `requestAnimationFrame`-driven continuous hold-to-pour physics hook.
 * Pours strictly while held over a valid vessel rim and halts instantaneously on
 * release, pointer cancel, drag-away, or component unmount.
 */
export function useContinuousPour<TTargetId extends string>(
  options: UseContinuousPourOptions<TTargetId>
): UseContinuousPourReturn<TTargetId> {
  const [activeTarget, setActiveTarget] = useState<TTargetId | null>(null);
  const activeTargetRef = useRef<TTargetId | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const cancelLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const stopPour = useCallback(() => {
    cancelLoop();
    if (activeTargetRef.current !== null) {
      activeTargetRef.current = null;
      setActiveTarget(null);
    }
  }, [cancelLoop]);

  const runLoop = useCallback(() => {
    if (rafRef.current !== null) return;

    const tick = (ts: number) => {
      const targetId = activeTargetRef.current;
      if (targetId === null) {
        cancelLoop();
        return;
      }

      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const dtSec = Math.min(0.1, Math.max(0, (ts - lastTsRef.current) / 1000));
      lastTsRef.current = ts;

      const opts = optionsRef.current;
      const currentMl = opts.getCurrentMl(targetId);
      const step = stepContinuousPourVolume({
        currentMl,
        dtSec,
        ratePerSec: opts.ratePerSec,
        targetMl: opts.targetMl,
        maxCapacityMl: opts.maxCapacityMl,
        mode: opts.mode,
        isPouring: true,
        clampInTraining: opts.clampInTraining,
      });

      if (step.changed) {
        opts.onPourStep(targetId, step.nextMl, {
          clampedAtTarget: step.clampedAtTarget,
          hitMaxCapacity: step.hitMaxCapacity,
        });
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [cancelLoop]);

  const startPour = useCallback(
    (targetId: TTargetId) => {
      if (activeTargetRef.current !== targetId) {
        activeTargetRef.current = targetId;
        lastTsRef.current = null;
        setActiveTarget(targetId);
      }
      runLoop();
    },
    [runLoop]
  );

  const updateOverTarget = useCallback(
    (targetId: TTargetId | null) => {
      if (targetId === null) {
        stopPour();
      } else {
        startPour(targetId);
      }
    },
    [startPour, stopPour]
  );

  // Guaranteed unmount cleanup
  useEffect(() => {
    return () => {
      cancelLoop();
      activeTargetRef.current = null;
    };
  }, [cancelLoop]);

  return {
    activeTarget,
    isPouring: activeTarget !== null,
    startPour,
    updateOverTarget,
    stopPour,
  };
}

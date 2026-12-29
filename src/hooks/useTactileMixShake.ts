import { useCallback, useEffect, useRef, useState } from 'react';

export type MixShakeAxis = 'horizontal' | 'vertical' | 'both';

export interface MixShakeConfig {
  /** Allowed drag oscillation axis (default: 'horizontal') */
  axis?: MixShakeAxis;
  /** Minimum pointer travel (SVG units) to leave tap-only zone (default: 20) */
  minStartTravel?: number;
  /** Travel distance (SVG units) required per direction reversal (default: 26) */
  strokeDistance?: number;
  /** Number of authentic reversals to reach mixProgress === 1 (default: 4) */
  requiredStrokes?: number;
  /** Peak speed (SVG units/sec) above which violent shaking traps foam/bubbles (default: 520) */
  foamSpeedThreshold?: number;
  /** Minimum scattering bias (A) added by foam artifact (default: 0.045) */
  minFoamBiasA?: number;
  /** Maximum scattering bias (A) added by foam artifact (default: 0.085) */
  maxFoamBiasA?: number;
  /** Maximum visual vessel tilt in degrees during drag (default: 14) */
  maxTiltDeg?: number;
}

export interface MixShakeState {
  active: boolean;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastTs: number;
  totalTravel: number;
  /** Segment anchor along primary axis for reversal tracking */
  anchorPrimary: number;
  /** Segment anchor along secondary axis when axis === 'both' */
  anchorX: number;
  anchorY: number;
  lastDirX: -1 | 0 | 1;
  lastDirY: -1 | 0 | 1;
  strokeCount: number;
  /** Normalized mixing completion: 0 (unmixed) .. 1 (homogeneous) */
  mixProgress: number;
  peakSpeed: number;
  hasFoam: boolean;
  foamBiasA: number;
  tiltDeg: number;
  sloshAngle: number;
  showTapHint: boolean;
  showFoamWarning: boolean;
}

export const DEFAULT_MIX_SHAKE_CONFIG: Required<MixShakeConfig> = {
  axis: 'horizontal',
  minStartTravel: 20,
  strokeDistance: 26,
  requiredStrokes: 4,
  foamSpeedThreshold: 520,
  minFoamBiasA: 0.045,
  maxFoamBiasA: 0.085,
  maxTiltDeg: 14,
};

function resolveConfig(config?: MixShakeConfig): Required<MixShakeConfig> {
  return {
    ...DEFAULT_MIX_SHAKE_CONFIG,
    ...config,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function computeFoamBias(
  peakSpeed: number,
  cfg: Required<MixShakeConfig>
): number {
  if (peakSpeed <= cfg.foamSpeedThreshold) return 0;
  const excessRatio = clamp(
    (peakSpeed - cfg.foamSpeedThreshold) / (cfg.foamSpeedThreshold * 1.1),
    0,
    1
  );
  const raw =
    cfg.minFoamBiasA + (cfg.maxFoamBiasA - cfg.minFoamBiasA) * excessRatio;
  return Number(raw.toFixed(3));
}

export function createMixShakeState(initialProgress = 0): MixShakeState {
  const safeProgress = clamp(initialProgress, 0, 1);
  return {
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTs: 0,
    totalTravel: 0,
    anchorPrimary: 0,
    anchorX: 0,
    anchorY: 0,
    lastDirX: 0,
    lastDirY: 0,
    strokeCount: 0,
    mixProgress: safeProgress,
    peakSpeed: 0,
    hasFoam: false,
    foamBiasA: 0,
    tiltDeg: 0,
    sloshAngle: 0,
    showTapHint: false,
    showFoamWarning: false,
  };
}

export function startMixShakePointer(
  state: MixShakeState,
  x: number,
  y: number,
  ts: number
): MixShakeState {
  return {
    ...state,
    active: true,
    startX: x,
    startY: y,
    lastX: x,
    lastY: y,
    lastTs: ts,
    totalTravel: 0,
    anchorPrimary: x,
    anchorX: x,
    anchorY: y,
    lastDirX: 0,
    lastDirY: 0,
    showTapHint: false,
    showFoamWarning: state.hasFoam,
  };
}

/**
 * Pure, testable pointer step for authentic back-and-forth mixing/shaking:
 * - Single taps or jitter (< minStartTravel SVG units) NEVER advance mixProgress.
 * - Counts 1 authentic stroke ONLY when pointer travels >= strokeDistance units
 *   and reverses direction along the allowed axis.
 * - Tracks instantaneous speed; violent rapid shaking triggers protein foam /
 *   micro-bubble artifact (+0.045 A .. +0.085 A scattering bias).
 */
export function stepMixShakePointer(
  state: MixShakeState,
  x: number,
  y: number,
  ts: number,
  config?: MixShakeConfig
): MixShakeState {
  if (!state.active) return state;
  const cfg = resolveConfig(config);

  const dx = x - state.lastX;
  const dy = y - state.lastY;
  const segDist = Math.hypot(dx, dy);
  if (segDist < 0.001) return state;

  const dtSec = Math.max(0.008, Math.min(0.25, (ts - state.lastTs) / 1000));
  const totalTravel = state.totalTravel + segDist;

  // Axis-constrained velocity for realistic speed & slosh feel
  const axisDelta =
    cfg.axis === 'horizontal'
      ? Math.abs(dx)
      : cfg.axis === 'vertical'
        ? Math.abs(dy)
        : segDist;
  const speed = axisDelta / dtSec;
  const peakSpeed = Math.max(state.peakSpeed, speed);

  let anchorX = state.anchorX;
  let anchorY = state.anchorY;
  let lastDirX = state.lastDirX;
  let lastDirY = state.lastDirY;
  let strokeCount = state.strokeCount;

  // Only count reversal strokes once total travel clears the tap-rejection deadzone
  if (totalTravel >= cfg.minStartTravel) {
    const checkAxis = (
      coord: number,
      anchor: number,
      lastDir: -1 | 0 | 1
    ): { anchor: number; dir: -1 | 0 | 1; counted: boolean } => {
      const span = coord - anchor;
      if (Math.abs(span) < cfg.strokeDistance) {
        return { anchor, dir: lastDir, counted: false };
      }
      const nextDir: -1 | 1 = span > 0 ? 1 : -1;
      if (lastDir === 0) {
        // First meaningful leg established; wait for reversal to count stroke #1
        return { anchor: coord, dir: nextDir, counted: false };
      }
      if (nextDir !== lastDir) {
        return { anchor: coord, dir: nextDir, counted: true };
      }
      // Continuing farther in the same direction extends the turnaround anchor
      return { anchor: coord, dir: nextDir, counted: false };
    };

    let counted = false;
    if (cfg.axis === 'horizontal' || cfg.axis === 'both') {
      const rx = checkAxis(x, anchorX, lastDirX);
      anchorX = rx.anchor;
      lastDirX = rx.dir;
      if (rx.counted) counted = true;
    }
    if (cfg.axis === 'vertical' || cfg.axis === 'both') {
      const ry = checkAxis(y, anchorY, lastDirY);
      anchorY = ry.anchor;
      lastDirY = ry.dir;
      if (ry.counted) counted = true;
    }

    if (counted) {
      strokeCount += 1;
    }
  }

  const nextProgress = Math.max(
    state.mixProgress,
    clamp(strokeCount / Math.max(1, cfg.requiredStrokes), 0, 1)
  );

  const triggeredFoamNow =
    totalTravel >= cfg.minStartTravel && speed > cfg.foamSpeedThreshold;
  const hasFoam = state.hasFoam || triggeredFoamNow;
  const foamBiasA = hasFoam
    ? Math.max(state.foamBiasA, computeFoamBias(peakSpeed, cfg))
    : 0;

  // Responsive tilt & lagging meniscus slosh angle
  const targetTilt =
    cfg.axis === 'vertical'
      ? clamp((dy / dtSec) * 0.025, -cfg.maxTiltDeg, cfg.maxTiltDeg)
      : clamp((dx / dtSec) * 0.032, -cfg.maxTiltDeg, cfg.maxTiltDeg);
  const tiltDeg = Number((state.tiltDeg * 0.45 + targetTilt * 0.55).toFixed(2));
  const sloshTarget = clamp(-targetTilt * 1.15, -18, 18);
  const sloshAngle = Number(
    (state.sloshAngle * 0.55 + sloshTarget * 0.45).toFixed(2)
  );

  return {
    ...state,
    lastX: x,
    lastY: y,
    lastTs: ts,
    totalTravel,
    anchorPrimary: cfg.axis === 'vertical' ? anchorY : anchorX,
    anchorX,
    anchorY,
    lastDirX,
    lastDirY,
    strokeCount,
    mixProgress: Number(nextProgress.toFixed(3)),
    peakSpeed,
    hasFoam,
    foamBiasA,
    tiltDeg,
    sloshAngle,
    showTapHint: false,
    showFoamWarning: hasFoam,
  };
}

/**
 * Finalize a pointer gesture:
 * - If total travel stayed below minStartTravel (a single tap / jitter),
 *   keep mixProgress untouched and raise `showTapHint`.
 * - Reset tilt/slosh target smoothly toward rest.
 */
export function endMixShakePointer(
  state: MixShakeState,
  config?: MixShakeConfig
): MixShakeState {
  if (!state.active) return state;
  const cfg = resolveConfig(config);
  const wasTapOnly =
    state.totalTravel < cfg.minStartTravel && state.mixProgress < 1;

  return {
    ...state,
    active: false,
    showTapHint: wasTapOnly,
    tiltDeg: 0,
    sloshAngle: 0,
  };
}

export interface TargetMixSnapshot {
  mixProgress: number;
  hasFoam: boolean;
  foamBiasA: number;
  tiltDeg: number;
  sloshAngle: number;
  isMixing: boolean;
  showTapHint: boolean;
  showFoamWarning: boolean;
}

export interface UseTactileMixShakeOptions<TTargetId extends string>
  extends MixShakeConfig {
  /** Called whenever a valid back-and-forth stroke updates mix progress or foam */
  onProgress?: (
    targetId: TTargetId,
    snapshot: TargetMixSnapshot,
    justCompleted: boolean
  ) => void;
  /** Called once a gentle/violent foam event is first triggered on a target */
  onFoamArtifact?: (targetId: TTargetId, foamBiasA: number) => void;
}

export interface UseTactileMixShakeReturn<TTargetId extends string> {
  activeTarget: TTargetId | null;
  hintTarget: TTargetId | null;
  /** Begin tracking a pointer drag on a vessel */
  startMix: (targetId: TTargetId, x: number, y: number, ts?: number) => void;
  /** Feed SVG-space coordinates during pointermove */
  moveMix: (x: number, y: number, ts?: number) => void;
  /** End or cancel active pointer gesture */
  endMix: () => void;
  /** Read current visual physics snapshot for a target vessel */
  getSnapshot: (
    targetId: TTargetId,
    externalProgress?: number,
    externalHasFoam?: boolean
  ) => TargetMixSnapshot;
  /** Clear tracked state for a target (or all targets if omitted) */
  resetMix: (targetId?: TTargetId) => void;
  /** Seed initial progress from persisted lab state */
  setTargetProgress: (targetId: TTargetId, progress: number) => void;
  /** Visually nudge the currently dragged vessel offset (SVG units) */
  activeOffset: { x: number; y: number };
}

/**
 * Reusable `requestAnimationFrame`-backed tactile mixing/shaking hook.
 * Guarantees zero tap-to-shake, authentic direction-reversal stroke counting,
 * live meniscus slosh inertia, and protein foam artifact detection.
 */
export function useTactileMixShake<TTargetId extends string>(
  options: UseTactileMixShakeOptions<TTargetId> = {}
): UseTactileMixShakeReturn<TTargetId> {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const statesRef = useRef<Partial<Record<TTargetId, MixShakeState>>>({});
  const activeTargetRef = useRef<TTargetId | null>(null);
  const rafRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  const [activeTarget, setActiveTarget] = useState<TTargetId | null>(null);
  const [hintTarget, setHintTarget] = useState<TTargetId | null>(null);
  const [activeOffset, setActiveOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [, setRenderTick] = useState(0);

  const cancelRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const clearHintTimer = useCallback(() => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  const ensureDecayLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    const tick = () => {
      let anyMoving = false;
      const map = statesRef.current;
      for (const key of Object.keys(map) as TTargetId[]) {
        const s = map[key];
        if (!s || s.active) continue;
        if (Math.abs(s.tiltDeg) > 0.15 || Math.abs(s.sloshAngle) > 0.15) {
          map[key] = {
            ...s,
            tiltDeg: Math.abs(s.tiltDeg) < 0.2 ? 0 : s.tiltDeg * 0.82,
            sloshAngle: Math.abs(s.sloshAngle) < 0.2 ? 0 : s.sloshAngle * 0.84,
          };
          anyMoving = true;
        }
      }
      if (activeTargetRef.current !== null || anyMoving) {
        setRenderTick((n) => (n + 1) % 10000);
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const startMix = useCallback(
    (targetId: TTargetId, x: number, y: number, ts?: number) => {
      const now = ts ?? performance.now();
      const prev = statesRef.current[targetId] ?? createMixShakeState(0);
      statesRef.current[targetId] = startMixShakePointer(prev, x, y, now);
      activeTargetRef.current = targetId;
      setActiveTarget(targetId);
      setActiveOffset({ x: 0, y: 0 });
      clearHintTimer();
      setHintTarget(null);
      ensureDecayLoop();
    },
    [clearHintTimer, ensureDecayLoop]
  );

  const moveMix = useCallback(
    (x: number, y: number, ts?: number) => {
      const targetId = activeTargetRef.current;
      if (!targetId) return;
      const prev = statesRef.current[targetId];
      if (!prev || !prev.active) return;

      const opts = optionsRef.current;
      const next = stepMixShakePointer(prev, x, y, ts ?? performance.now(), opts);
      statesRef.current[targetId] = next;

      // Subtle tactile visual swing capped so vessels stay grounded on bench
      const axis = opts.axis ?? DEFAULT_MIX_SHAKE_CONFIG.axis;
      const rawDx = clamp((x - next.startX) * 0.28, -12, 12);
      const rawDy = clamp((y - next.startY) * 0.28, -12, 12);
      setActiveOffset({
        x: axis === 'vertical' ? 0 : rawDx,
        y: axis === 'horizontal' ? 0 : rawDy,
      });

      const progressChanged = next.mixProgress !== prev.mixProgress;
      const foamJustTriggered = !prev.hasFoam && next.hasFoam;
      const justCompleted = prev.mixProgress < 1 && next.mixProgress >= 1;

      if (foamJustTriggered) {
        opts.onFoamArtifact?.(targetId, next.foamBiasA);
      }

      if (progressChanged || foamJustTriggered || justCompleted) {
        opts.onProgress?.(
          targetId,
          {
            mixProgress: next.mixProgress,
            hasFoam: next.hasFoam,
            foamBiasA: next.foamBiasA,
            tiltDeg: next.tiltDeg,
            sloshAngle: next.sloshAngle,
            isMixing: true,
            showTapHint: false,
            showFoamWarning: next.showFoamWarning,
          },
          justCompleted
        );
      }

      ensureDecayLoop();
    },
    [ensureDecayLoop]
  );

  const endMix = useCallback(() => {
    const targetId = activeTargetRef.current;
    if (!targetId) return;
    const prev = statesRef.current[targetId];
    activeTargetRef.current = null;
    setActiveTarget(null);
    setActiveOffset({ x: 0, y: 0 });

    if (prev) {
      const next = endMixShakePointer(prev, optionsRef.current);
      // Preserve last tilt momentarily for silky settle decay
      statesRef.current[targetId] = {
        ...next,
        tiltDeg: prev.tiltDeg * 0.65,
        sloshAngle: prev.sloshAngle * 0.72,
      };

      if (next.showTapHint) {
        setHintTarget(targetId);
        clearHintTimer();
        hintTimerRef.current = window.setTimeout(() => {
          setHintTarget((curr) => (curr === targetId ? null : curr));
        }, 2600);
      }
      ensureDecayLoop();
    }
  }, [clearHintTimer, ensureDecayLoop]);

  const getSnapshot = useCallback(
    (
      targetId: TTargetId,
      externalProgress = 0,
      externalHasFoam = false
    ): TargetMixSnapshot => {
      const s = statesRef.current[targetId];
      if (!s) {
        return {
          mixProgress: clamp(externalProgress, 0, 1),
          hasFoam: externalHasFoam,
          foamBiasA: 0,
          tiltDeg: 0,
          sloshAngle: 0,
          isMixing: false,
          showTapHint: hintTarget === targetId,
          showFoamWarning: externalHasFoam,
        };
      }
      return {
        mixProgress: Math.max(s.mixProgress, clamp(externalProgress, 0, 1)),
        hasFoam: s.hasFoam || externalHasFoam,
        foamBiasA: s.foamBiasA,
        tiltDeg: s.tiltDeg,
        sloshAngle: s.sloshAngle,
        isMixing: activeTarget === targetId,
        showTapHint: hintTarget === targetId || s.showTapHint,
        showFoamWarning: s.hasFoam || externalHasFoam,
      };
    },
    [activeTarget, hintTarget]
  );

  const resetMix = useCallback((targetId?: TTargetId) => {
    if (targetId) {
      delete statesRef.current[targetId];
      if (activeTargetRef.current === targetId) {
        activeTargetRef.current = null;
        setActiveTarget(null);
      }
      setHintTarget((curr) => (curr === targetId ? null : curr));
    } else {
      statesRef.current = {};
      activeTargetRef.current = null;
      setActiveTarget(null);
      setHintTarget(null);
      setActiveOffset({ x: 0, y: 0 });
    }
    setRenderTick((n) => (n + 1) % 10000);
  }, []);

  const setTargetProgress = useCallback(
    (targetId: TTargetId, progress: number) => {
      const prev = statesRef.current[targetId] ?? createMixShakeState(progress);
      statesRef.current[targetId] = {
        ...prev,
        mixProgress: clamp(progress, 0, 1),
      };
    },
    []
  );

  useEffect(() => {
    return () => {
      cancelRaf();
      clearHintTimer();
      activeTargetRef.current = null;
    };
  }, [cancelRaf, clearHintTimer]);

  return {
    activeTarget,
    hintTarget,
    startMix,
    moveMix,
    endMix,
    getSnapshot,
    resetMix,
    setTargetProgress,
    activeOffset,
  };
}

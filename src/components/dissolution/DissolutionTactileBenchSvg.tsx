import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DISSOLUTION_PREP_FLASK_VOLUME_ML,
  DissolutionAcidChoice,
  DissolutionState,
  isBufferPhInSpec,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';

interface DissolutionTactileBenchSvgProps {
  mode: 'water' | 'ph';
  state: DissolutionState;
  isExamMode: boolean;
  displayedPh: number;
  onPourPrepWaterStep: (dtSec: number) => void;
  onDropStirBar: () => void;
  onSetStirRpm: (rpm: number) => void;
  onTogglePhProbe: (inBeaker: boolean) => void;
  onAddBaseDrop: (drops?: number) => void;
  onAddRescueAcidDrop: (acid: DissolutionAcidChoice, drops?: number) => void;
  onAcidWarnTraining?: () => void;
}

type ToolId = 'upw' | 'stirbar' | 'probe' | 'base' | 'acid';

interface Point {
  x: number;
  y: number;
}

interface FallingDrop {
  id: number;
  kind: 'base' | 'acid';
  x: number;
  y: number;
  startY: number;
  targetY: number;
  progress: number;
}

interface SurfaceRipple {
  id: number;
  kind: 'water' | 'base' | 'acid';
  cx: number;
  cy: number;
  progress: number;
}

const MAX_STIR_RPM = 600;
const MIN_KNOB_DEG = -135;
const MAX_KNOB_DEG = 135;
const SWEEP_KNOB_DEG = MAX_KNOB_DEG - MIN_KNOB_DEG;

// Resting coordinates in viewBox="0 0 360 278"
const REST_POS: Record<ToolId, Point> = {
  upw: { x: 48, y: 184 },
  stirbar: { x: 314, y: 214 },
  probe: { x: 306, y: 176 },
  base: { x: 48, y: 122 },
  acid: { x: 48, y: 204 },
};

// Beaker interior geometry
const BEAKER_X_LEFT = 118;
const BEAKER_X_RIGHT = 242;
const BEAKER_Y_TOP = 66;
const BEAKER_Y_BOTTOM = 194;
const BEAKER_CX = 180;
const LIQUID_Y_BOTTOM = 190;
const LIQUID_Y_TOP_FULL = 78;

function clientToSvg(svg: SVGSVGElement, clientX: number, clientY: number): Point {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 180, y: 139 };
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const transformed = pt.matrixTransform(ctm.inverse());
  return { x: transformed.x, y: transformed.y };
}

function isOverBeakerRim(p: Point): boolean {
  return p.x >= 92 && p.x <= 268 && p.y >= 6 && p.y <= 176;
}

function isInsideBeaker(p: Point): boolean {
  return p.x >= 96 && p.x <= 264 && p.y >= 40 && p.y <= 202;
}

function isNearProbeStand(p: Point): boolean {
  return p.x >= 262 && p.y >= 110;
}

/**
 * Unified Tactile SVG Lab Bench for USP Dissolution (<711>) Stage 1 Steps 2 & 3.
 * Matches the Mobile Phase Prep feel:
 * - Real draggable UPW bottle (hold over rim to tilt ~40° & pour animated curved stream!)
 * - Real draggable PTFE magnetic stir bar (starts outside on tray; spins faster with RPM!)
 * - Digital Magnetic Stirrer with draggable rotary RPM knob (0–600 RPM, audio ticks!)
 * - Digital pH meter + draggable glass pH electrode (starts outside on holder stand!)
 * - Two draggable tilt-and-pour reagent dropper bottles: NaOH 0.2 M (cyan) & H₃PO₄ 0.2 M (amber)
 *
 * Strictly uses live svg.getScreenCTM().inverse(), safe pointer capture/release,
 * upward touch thumb clearance, spring-back release, and locked back-to-front SVG z-order.
 */
export function DissolutionTactileBenchSvg({
  mode,
  state,
  isExamMode,
  displayedPh,
  onPourPrepWaterStep,
  onDropStirBar,
  onSetStirRpm,
  onTogglePhProbe,
  onAddBaseDrop,
  onAddRescueAcidDrop,
  onAcidWarnTraining,
}: DissolutionTactileBenchSvgProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const svgRef = useRef<SVGSVGElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Live tool drag state
  const [draggingTool, setDraggingTool] = useState<ToolId | null>(null);
  const [dragPos, setDragPos] = useState<Point | null>(null);
  const [activePourWater, setActivePourWater] = useState(false);
  const [activeDropper, setActiveDropper] = useState<'base' | 'acid' | null>(null);
  const [knobDragging, setKnobDragging] = useState(false);
  const [phShimmer, setPhShimmer] = useState(false);
  const [drops, setDrops] = useState<FallingDrop[]>([]);
  const [ripples, setRipples] = useState<SurfaceRipple[]>([]);
  const [swirlPhase, setSwirlPhase] = useState(0);
  const [barBounceY, setBarBounceY] = useState(0);

  const dragMetaRef = useRef<{
    tool: ToolId;
    pointerId: number;
    el: Element | null;
    grabOffsetX: number;
    grabOffsetY: number;
    isTouch: boolean;
    startClientX: number;
    startClientY: number;
    moved: boolean;
    droppedCountDuringHold: number;
  } | null>(null);

  const knobMetaRef = useRef<{
    pointerId: number;
    el: Element | null;
    startX: number;
    startY: number;
    startRpm: number;
    lastTickBucket: number;
  } | null>(null);

  const pourTimerRef = useRef<number | null>(null);
  const dropTimerRef = useRef<number | null>(null);
  const shimmerTimerRef = useRef<number | null>(null);
  const dropSeqRef = useRef(1);
  const prevStirBarRef = useRef(Boolean(state.stirBarInBeaker));

  const stirBarInBeaker = Boolean(state.stirBarInBeaker);
  const stirRpm = state.stirRpm ?? 0;
  const dissolutionPct = state.dissolutionPct ?? 0;
  const phProbeInBeaker = Boolean(state.phProbeInBeaker);
  const baseDrops = state.baseDropsAdded ?? 0;
  const rescueAcidDrops = state.titrantAcidDropsAdded ?? 0;
  const phInSpec = isBufferPhInSpec(state.bufferPh);
  const undissolved = dissolutionPct < 90;

  const fillRatio = Math.max(
    0,
    Math.min(1, state.solventVolumeMl / DISSOLUTION_PREP_FLASK_VOLUME_ML)
  );
  const liquidTopY = LIQUID_Y_BOTTOM - fillRatio * (LIQUID_Y_BOTTOM - LIQUID_Y_TOP_FULL);
  const spinning = stirBarInBeaker && stirRpm >= 120 && state.solventVolumeMl >= 150;
  const vortexDepth = spinning ? Math.min(15, (stirRpm / MAX_STIR_RPM) * 15) : 0;
  const cloudOpacity =
    state.saltAddedToVessel && state.solventVolumeMl > 15
      ? Math.max(0, (1 - dissolutionPct / 100) * 0.72)
      : 0;

  // Trigger stir bar drop bounce when freshly placed into beaker
  useEffect(() => {
    if (stirBarInBeaker && !prevStirBarRef.current) {
      setBarBounceY(1);
    }
    prevStirBarRef.current = stirBarInBeaker;
  }, [stirBarInBeaker]);

  // Animate swirling vortex, bar drop bounce, falling drops & concentric ripples at 60 FPS
  useEffect(() => {
    const needsLoop =
      spinning ||
      barBounceY > 0.01 ||
      drops.length > 0 ||
      ripples.length > 0 ||
      activePourWater;
    if (!needsLoop) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (spinning) {
        const angularSpeed = (stirRpm / 120) * 2.4;
        setSwirlPhase((p) => (p + dt * angularSpeed) % (Math.PI * 200));
      }

      if (barBounceY > 0.01) {
        setBarBounceY((y) => (y * Math.pow(0.03, dt) < 0.01 ? 0 : y * Math.pow(0.03, dt)));
      }

      if (drops.length > 0) {
        setDrops((prev) => {
          const next: FallingDrop[] = [];
          const landed: SurfaceRipple[] = [];
          for (const d of prev) {
            const np = d.progress + dt * 3.1;
            if (np >= 1) {
              landed.push({
                id: dropSeqRef.current++,
                kind: d.kind,
                cx: d.x,
                cy: Math.max(LIQUID_Y_TOP_FULL + 2, d.targetY),
                progress: 0,
              });
            } else {
              next.push({
                ...d,
                progress: np,
                y: d.startY + (d.targetY - d.startY) * (np * np),
              });
            }
          }
          if (landed.length > 0) {
            setRipples((rPrev) => [...rPrev.slice(-6), ...landed]);
          }
          return next;
        });
      }

      if (ripples.length > 0 || activePourWater) {
        setRipples((prev) =>
          prev
            .map((r) => ({ ...r, progress: r.progress + dt * 1.9 }))
            .filter((r) => r.progress < 1)
        );
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [spinning, stirRpm, barBounceY > 0.01, drops.length > 0, ripples.length > 0, activePourWater]);

  // Cleanup all intervals on unmount
  const stopPourTimer = useCallback(() => {
    if (pourTimerRef.current !== null) {
      window.clearInterval(pourTimerRef.current);
      pourTimerRef.current = null;
    }
    setActivePourWater(false);
    labAudio.stopPourLoop();
  }, []);

  const stopDropTimer = useCallback(() => {
    if (dropTimerRef.current !== null) {
      window.clearInterval(dropTimerRef.current);
      dropTimerRef.current = null;
    }
    setActiveDropper(null);
  }, []);

  useEffect(() => {
    return () => {
      stopPourTimer();
      stopDropTimer();
      if (shimmerTimerRef.current !== null) window.clearTimeout(shimmerTimerRef.current);
    };
  }, [stopPourTimer, stopDropTimer]);

  const fireShimmer = useCallback(() => {
    setPhShimmer(true);
    if (shimmerTimerRef.current !== null) window.clearTimeout(shimmerTimerRef.current);
    shimmerTimerRef.current = window.setTimeout(() => setPhShimmer(false), 380);
  }, []);

  const emitReagentDrop = useCallback(
    (kind: 'base' | 'acid', spoutX: number, spoutY: number) => {
      labAudio.playLiquidDrop();
      const targetY = Math.min(LIQUID_Y_BOTTOM - 4, Math.max(liquidTopY + 1, spoutY + 24));
      setDrops((prev) => [
        ...prev.slice(-5),
        {
          id: dropSeqRef.current++,
          kind,
          x: Math.max(BEAKER_X_LEFT + 14, Math.min(BEAKER_X_RIGHT - 14, spoutX)),
          y: spoutY,
          startY: spoutY,
          targetY: Math.max(liquidTopY + 1, targetY),
          progress: 0,
        },
      ]);
      if (kind === 'base') {
        onAddBaseDrop(1);
      } else {
        onAddRescueAcidDrop('H3PO4', 1);
      }
      fireShimmer();
    },
    [fireShimmer, liquidTopY, onAddBaseDrop, onAddRescueAcidDrop]
  );

  // Stop pouring/dropping when leaving step mode
  useEffect(() => {
    stopPourTimer();
    stopDropTimer();
    setDraggingTool(null);
    setDragPos(null);
  }, [mode, stopPourTimer, stopDropTimer]);

  // === Tool Drag Handlers ===
  const handleToolDown = (tool: ToolId, e: React.PointerEvent<SVGGElement>) => {
    if (dragMetaRef.current || !svgRef.current) return;
    if (tool === 'stirbar' && stirBarInBeaker) return;
    e.preventDefault();
    e.stopPropagation();

    const p = clientToSvg(svgRef.current, e.clientX, e.clientY);
    const curOrigin =
      tool === 'probe' && phProbeInBeaker ? { x: 220, y: 112 } : REST_POS[tool];
    const isTouch = e.pointerType === 'touch';

    safeSetPointerCapture(e.currentTarget, e.pointerId);
    dragMetaRef.current = {
      tool,
      pointerId: e.pointerId,
      el: e.currentTarget,
      grabOffsetX: p.x - curOrigin.x,
      grabOffsetY: p.y - curOrigin.y,
      isTouch,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
      droppedCountDuringHold: 0,
    };
    setDraggingTool(tool);
    setDragPos({
      x: p.x - (p.x - curOrigin.x),
      y: p.y - (p.y - curOrigin.y) + (isTouch ? -24 : 0),
    });
  };

  const handleToolMove = (e: React.PointerEvent<SVGGElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId || !svgRef.current) return;
    if (Math.hypot(e.clientX - meta.startClientX, e.clientY - meta.startClientY) > 7) {
      meta.moved = true;
    }

    const p = clientToSvg(svgRef.current, e.clientX, e.clientY);
    const nextPos: Point = {
      x: Math.max(20, Math.min(340, p.x - meta.grabOffsetX)),
      y: Math.max(26, Math.min(242, p.y - meta.grabOffsetY + (meta.isTouch ? -34 : 0))),
    };
    setDragPos(nextPos);

    // UPW bottle tilted over beaker mouth -> continuous curved water pour stream!
    if (meta.tool === 'upw') {
      if (isOverBeakerRim(nextPos) && stateRef.current.solventVolumeMl < DISSOLUTION_PREP_FLASK_VOLUME_ML) {
        if (!pourTimerRef.current) {
          if (stateRef.current.acidInVesselFirst && !isExamMode) {
            onAcidWarnTraining?.();
          }
          setActivePourWater(true);
          labAudio.startPourLoop(fillRatio);
          onPourPrepWaterStep(0.08);
          pourTimerRef.current = window.setInterval(() => {
            if (stateRef.current.solventVolumeMl >= DISSOLUTION_PREP_FLASK_VOLUME_ML) {
              stopPourTimer();
              return;
            }
            onPourPrepWaterStep(0.065);
            setRipples((rPrev) => [
              ...rPrev.slice(-4),
              {
                id: dropSeqRef.current++,
                kind: 'water',
                cx: Math.max(BEAKER_X_LEFT + 18, Math.min(BEAKER_X_RIGHT - 18, nextPos.x + 28)),
                cy: Math.max(LIQUID_Y_TOP_FULL + 2, liquidTopY),
                progress: 0,
              },
            ]);
          }, 65);
        }
      } else if (pourTimerRef.current) {
        stopPourTimer();
      }
    }

    // Dropper bottles tilted over beaker rim -> steady animated drops (~360 ms)!
    if (meta.tool === 'base' || meta.tool === 'acid') {
      const kind = meta.tool;
      if (isOverBeakerRim(nextPos)) {
        if (!dropTimerRef.current) {
          setActiveDropper(kind);
          meta.droppedCountDuringHold += 1;
          emitReagentDrop(kind, nextPos.x + 22, nextPos.y + 18);
          dropTimerRef.current = window.setInterval(() => {
            meta.droppedCountDuringHold += 1;
            emitReagentDrop(kind, nextPos.x + 22, nextPos.y + 18);
          }, 360);
        }
      } else if (dropTimerRef.current) {
        stopDropTimer();
      }
    }
  };

  const finishToolDrag = (e: React.PointerEvent<SVGGElement>, cancelled = false) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    dragMetaRef.current = null;
    if (meta.el) safeReleasePointerCapture(meta.el, e.pointerId);

    const lastPos = dragPos ?? REST_POS[meta.tool];

    stopPourTimer();
    stopDropTimer();

    if (!cancelled) {
      if (meta.tool === 'stirbar' && (isInsideBeaker(lastPos) || !meta.moved)) {
        labAudio.playGlassClink();
        onDropStirBar();
      } else if (meta.tool === 'probe') {
        if (!phProbeInBeaker && (isInsideBeaker(lastPos) || !meta.moved)) {
          labAudio.playGlassClink();
          onTogglePhProbe(true);
        } else if (phProbeInBeaker && (isNearProbeStand(lastPos) || !meta.moved)) {
          labAudio.playClick();
          onTogglePhProbe(false);
        }
      } else if ((meta.tool === 'base' || meta.tool === 'acid') && !meta.moved && meta.droppedCountDuringHold === 0) {
        // Gentle single tap on dropper adds 1 crisp drop cleanly
        emitReagentDrop(meta.tool, BEAKER_CX - 14, BEAKER_Y_TOP + 12);
      }
    }

    setDraggingTool(null);
    setDragPos(null);
  };

  // === Rotary RPM Knob Drag Handlers (matches Mobile Phase RotaryRpmDial feel!) ===
  const commitRpm = useCallback(
    (rawRpm: number) => {
      const snapped = Math.round(Math.max(0, Math.min(MAX_STIR_RPM, rawRpm)) / 20) * 20;
      const bucket = Math.floor(snapped / 80);
      if (knobMetaRef.current && bucket !== knobMetaRef.current.lastTickBucket) {
        knobMetaRef.current.lastTickBucket = bucket;
        labAudio.playClockTick(0.85 + (snapped / MAX_STIR_RPM) * 0.65);
      }
      onSetStirRpm(snapped);
    },
    [onSetStirRpm]
  );

  const handleKnobDown = (e: React.PointerEvent<SVGGElement>) => {
    if (knobMetaRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    knobMetaRef.current = {
      pointerId: e.pointerId,
      el: e.currentTarget,
      startX: e.clientX,
      startY: e.clientY,
      startRpm: stirRpm,
      lastTickBucket: Math.floor(stirRpm / 80),
    };
    setKnobDragging(true);
  };

  const handleKnobMove = (e: React.PointerEvent<SVGGElement>) => {
    const meta = knobMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    const dx = e.clientX - meta.startX;
    const dy = meta.startY - e.clientY;
    const deltaPx = dx * 0.95 + dy * 1.15;
    commitRpm(meta.startRpm + deltaPx * (MAX_STIR_RPM / 95));
  };

  const handleKnobUp = (e: React.PointerEvent<SVGGElement>) => {
    const meta = knobMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    if (meta.el) safeReleasePointerCapture(meta.el, e.pointerId);
    knobMetaRef.current = null;
    setKnobDragging(false);
  };

  const handleKnobKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      commitRpm(stirRpm + 50);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      commitRpm(stirRpm - 50);
    }
  };

  // Visual coordinates for each tool
  const getToolPos = (tool: ToolId): Point => {
    if (draggingTool === tool && dragPos) return dragPos;
    if (tool === 'probe' && phProbeInBeaker) return { x: 220, y: 112 };
    return REST_POS[tool];
  };

  const upwPos = getToolPos('upw');
  const upwTilted = draggingTool === 'upw' && isOverBeakerRim(upwPos);
  const basePos = getToolPos('base');
  const baseTilted = draggingTool === 'base' && isOverBeakerRim(basePos);
  const acidPos = getToolPos('acid');
  const acidTilted = draggingTool === 'acid' && isOverBeakerRim(acidPos);
  const stirPos = getToolPos('stirbar');
  const probePos = getToolPos('probe');

  // Rotary knob LED arc math
  const knobNorm = Math.max(0, Math.min(1, stirRpm / MAX_STIR_RPM));
  const knobDeg = MIN_KNOB_DEG + knobNorm * SWEEP_KNOB_DEG;
  const knobR = 16.5;
  const knobCirc = 2 * Math.PI * knobR;
  const knobTrackLen = knobCirc * (SWEEP_KNOB_DEG / 360);
  const knobActiveLen = knobTrackLen * knobNorm;

  // Liquid tint reacts gently to pH target & active reagent
  const liquidTopColor =
    !isExamMode && phInSpec && !undissolved && mode === 'ph'
      ? '#10B981'
      : activeDropper === 'base'
        ? '#06B6D4'
        : activeDropper === 'acid'
          ? '#F59E0B'
          : '#38BDF8';

  const barScaleX = spinning ? 0.35 + 0.65 * Math.abs(Math.cos(swirlPhase)) : 1;
  const barYPos = 183 - barBounceY * 72;

  const phDisplayStr = phProbeInBeaker
    ? `pH ${displayedPh.toFixed(2)}`
    : 'pH --.--';
  const phColor = !phProbeInBeaker
    ? '#64748B'
    : !isExamMode && phInSpec && !undissolved
      ? '#34D399'
      : !isExamMode && state.bufferPh > 5.85
        ? '#FBBF24'
        : '#7DD3FC';

  return (
    <div dir="ltr" className="w-full h-full flex items-center justify-center select-none">
      <svg
        ref={svgRef}
        direction="ltr"
        style={{ direction: 'ltr', touchAction: 'none' }}
        viewBox="0 0 360 278"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-h-[340px] sm:max-h-[380px] overflow-visible"
        role="img"
        aria-label={
          mode === 'water'
            ? 'Interactive 1000 mL Beaker, UPW Bottle, Stir Bar & Magnetic Stirrer Bench'
            : 'Interactive pH Meter, Glass Electrode, NaOH & H3PO4 Dropper Bottles Bench'
        }
      >
        <defs>
          <clipPath id="tactileBeakerClip">
            <rect x={BEAKER_X_LEFT} y={BEAKER_Y_TOP} width={124} height={126} rx="6" />
          </clipPath>
          <linearGradient id="tactileBenchGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
          <linearGradient id="tactileLiquidGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={liquidTopColor} stopOpacity="0.34" />
            <stop offset="100%" stopColor={liquidTopColor} stopOpacity="0.62" />
          </linearGradient>
          <linearGradient id="tactileChassisGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="45%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="tactileBottleGlass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#E2E8F0" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* ========== LAYER 1: BENCH, HOLDER STAND & RESTING PADS ========== */}
        <rect x="4" y="242" width="352" height="32" rx="10" fill="url(#tactileBenchGrad)" stroke="#94A3B8" strokeWidth="1" />
        <line x1="12" y1="244" x2="348" y2="244" stroke="#FFFFFF" strokeWidth="2" opacity="0.7" />

        {/* Subtle resting pads */}
        {mode === 'water' ? (
          <>
            <rect x="18" y="232" width="60" height="10" rx="5" fill="#94A3B8" opacity="0.32" />
            {/* Silicone PTFE Stir Bar Side Tray */}
            <g data-testid="diss-stirbar-tray">
              <rect
                x="282"
                y="204"
                width="64"
                height="26"
                rx="8"
                fill="#F8FAFC"
                stroke={stirBarInBeaker ? '#86EFAC' : '#94A3B8'}
                strokeWidth="1.4"
                strokeDasharray={stirBarInBeaker ? undefined : '4 2.5'}
              />
              <text
                x="314"
                y="241"
                textAnchor="middle"
                fill="#475569"
                fontSize="8.5"
                fontWeight="800"
              >
                {stirBarInBeaker
                  ? isAr
                    ? 'بالكأس ✓'
                    : 'In Beaker ✓'
                  : isAr
                    ? 'قضيب التحريك'
                    : 'Stir Bar'}
              </text>
            </g>
          </>
        ) : (
          <>
            {/* Shelf pads for NaOH & H₃PO₄ dropper bottles */}
            <rect x="14" y="148" width="68" height="7" rx="3.5" fill="#64748B" opacity="0.28" />
            <rect x="14" y="230" width="68" height="7" rx="3.5" fill="#64748B" opacity="0.28" />

            {/* Digital pH Meter Console + Stand Rod on Right */}
            <g data-testid="diss-ph-meter-console">
              <rect x="260" y="54" width="90" height="60" rx="10" fill="#1E293B" stroke="#0F172A" strokeWidth="1.4" />
              <text
                x="305"
                y="67"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="7"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                DIGITAL pH METER
              </text>
              {/* LED readout screen */}
              <rect
                x="268"
                y="72"
                width="74"
                height="26"
                rx="6"
                fill="#020617"
                stroke={phShimmer ? '#34D399' : '#334155'}
                strokeWidth={phShimmer ? '2' : '1'}
              />
              <text
                x="305"
                y="89.5"
                textAnchor="middle"
                data-testid="diss-ph-readout"
                fill={phColor}
                fontSize="13.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {phDisplayStr}
              </text>
              <text
                x="305"
                y="107.5"
                textAnchor="middle"
                fill={
                  !phProbeInBeaker
                    ? '#94A3B8'
                    : undissolved
                      ? '#FCD34D'
                      : !isExamMode && phInSpec
                        ? '#6EE7B7'
                        : '#7DD3FC'
                }
                fontSize="7.2"
                fontWeight="700"
              >
                {!phProbeInBeaker
                  ? isAr
                    ? 'اسحب القطب للكأس'
                    : 'Drag probe in'
                  : undissolved
                    ? isAr
                      ? 'قراءة متقلبة!'
                      : 'Unstable!'
                    : !isExamMode && phInSpec
                      ? isAr
                        ? 'مثالي ✓'
                        : 'Target ✓'
                      : isAr
                        ? 'جارٍ القياس'
                        : 'Live'}
              </text>
            </g>

            {/* Electrode Stand Base + Arm */}
            <g>
              <rect x="284" y="232" width="46" height="8" rx="4" fill="#475569" stroke="#1E293B" strokeWidth="1" />
              <rect x="319" y="132" width="5" height="102" rx="2.5" fill="#64748B" />
              <rect x="296" y="138" width="28" height="7" rx="3" fill="#475569" />
              <text x="306" y="254" textAnchor="middle" fill="#475569" fontSize="8" fontWeight="800">
                {isAr ? 'حامل القطب' : 'Probe Stand'}
              </text>
            </g>
          </>
        )}

        {/* ========== LAYER 2: BEAKER BACK + STIRRER CERAMIC PLATE ========== */}
        <rect
          x="108"
          y="194"
          width="144"
          height="9"
          rx="4"
          fill="#F8FAFC"
          stroke="#CBD5E1"
          strokeWidth="1.2"
        />
        <rect
          x={BEAKER_X_LEFT}
          y={BEAKER_Y_TOP}
          width={124}
          height={128}
          rx="6"
          fill="#FFFFFF"
          fillOpacity="0.55"
        />

        {/* Training-only glowing rim drop highlight while dragging */}
        {!isExamMode && draggingTool && (
          <rect
            x={BEAKER_X_LEFT - 6}
            y={BEAKER_Y_TOP - 8}
            width={136}
            height={138}
            rx="10"
            fill="none"
            stroke="#0EA5E9"
            strokeWidth="2.2"
            strokeDasharray="6 4"
            opacity="0.72"
            className="pointer-events-none"
          />
        )}

        {/* ========== LAYER 3: LIQUID / VORTEX / CRYSTALS / STIR BAR ========== */}
        <g clipPath="url(#tactileBeakerClip)">
          {state.solventVolumeMl > 0 && (
            <>
              <path
                d={`M ${BEAKER_X_LEFT - 2} ${liquidTopY} Q ${BEAKER_CX} ${liquidTopY + vortexDepth} ${BEAKER_X_RIGHT + 2} ${liquidTopY} L ${BEAKER_X_RIGHT + 2} ${BEAKER_Y_BOTTOM + 4} L ${BEAKER_X_LEFT - 2} ${BEAKER_Y_BOTTOM + 4} Z`}
                fill="url(#tactileLiquidGrad)"
              />
              {/* Animated Meniscus Shine */}
              <path
                d={`M ${BEAKER_X_LEFT} ${liquidTopY} Q ${BEAKER_CX} ${liquidTopY + vortexDepth} ${BEAKER_X_RIGHT} ${liquidTopY}`}
                fill="none"
                stroke="#E0F2FE"
                strokeWidth="2.6"
                opacity="0.92"
              />
              {/* Swirling Vortex Ribbons */}
              {spinning && (
                <g opacity="0.55">
                  <ellipse
                    cx={BEAKER_CX}
                    cy={Math.min(176, liquidTopY + 20)}
                    rx={30 + Math.sin(swirlPhase) * 3}
                    ry={4.5}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    strokeDasharray="16 8"
                    transform={`rotate(${(swirlPhase * 40) % 360} ${BEAKER_CX} ${Math.min(176, liquidTopY + 20)})`}
                  />
                  <ellipse
                    cx={BEAKER_CX}
                    cy={Math.min(178, liquidTopY + 46)}
                    rx={20}
                    ry={3.2}
                    fill="none"
                    stroke="#E0F2FE"
                    strokeWidth="1.3"
                    strokeDasharray="10 6"
                  />
                </g>
              )}
            </>
          )}

          {/* Cloudy KH₂PO₄ Crystals Dissolving (0% -> 100% clarity) */}
          {cloudOpacity > 0.04 && (
            <g opacity={cloudOpacity}>
              {[
                [136, 182], [150, 185], [165, 180], [182, 185], [198, 181], [216, 184],
                [146, 168], [168, 162], [192, 166], [210, 160], [156, 148], [184, 146],
              ].map(([cx, cy], idx) => {
                const driftX = spinning ? Math.sin(swirlPhase + idx) * 14 : 0;
                const driftY = spinning ? -((dissolutionPct / 100) * 16 + Math.cos(swirlPhase + idx) * 5) : 0;
                return (
                  <circle
                    key={idx}
                    cx={cx + driftX}
                    cy={cy + driftY}
                    r={state.solventVolumeMl < 60 ? 3.2 : 2.5}
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                    strokeWidth="0.7"
                  />
                );
              })}
            </g>
          )}

          {/* Spinning White PTFE Stir Bar seated on beaker bottom */}
          {stirBarInBeaker && (
            <g transform={`translate(${BEAKER_CX}, ${barYPos}) scale(${barScaleX}, 1)`}>
              <rect
                x="-16"
                y="-4"
                width="32"
                height="8"
                rx="4"
                fill="#FFFFFF"
                stroke="#64748B"
                strokeWidth="1.2"
              />
              <line x1="0" y1="-3.5" x2="0" y2="3.5" stroke="#CBD5E1" strokeWidth="1.4" />
            </g>
          )}

          {/* Concentric Surface Ripples from Water Stream / Reagent Drops */}
          {ripples.map((r) => (
            <ellipse
              key={r.id}
              cx={r.cx}
              cy={Math.max(liquidTopY + 1, r.cy)}
              rx={5 + r.progress * 26}
              ry={1.5 + r.progress * 5.2}
              fill="none"
              stroke={
                r.kind === 'base'
                  ? '#0891B2'
                  : r.kind === 'acid'
                    ? '#D97706'
                    : '#E0F2FE'
              }
              strokeWidth="1.8"
              opacity={Math.max(0, 1 - r.progress)}
            />
          ))}
        </g>

        {/* ========== LAYER 4: IMMERSED GLASS pH ELECTRODE (when docked) ========== */}
        {phProbeInBeaker && draggingTool !== 'probe' && (
          <g
            data-testid="diss-ph-probe-tool"
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => handleToolDown('probe', e)}
            onPointerMove={handleToolMove}
            onPointerUp={(e) => finishToolDrag(e, false)}
            onPointerCancel={(e) => finishToolDrag(e, true)}
            onLostPointerCapture={(e) => finishToolDrag(e, true)}
          >
            {/* Rim clamp clip */}
            <rect x="212" y="61" width="16" height="10" rx="3" fill="#475569" stroke="#1E293B" strokeWidth="1" />
            {/* Electrode glass body dipping into liquid */}
            <rect x="216" y="54" width="8" height="104" rx="3.5" fill="#E2E8F0" stroke="#334155" strokeWidth="1.1" />
            <rect x="218.2" y="66" width="3.6" height="76" fill="#0F172A" opacity="0.22" />
            {/* Cable arching toward pH meter */}
            <path d="M 220 54 Q 232 34 260 56" fill="none" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
            {/* Sensing bulb */}
            <circle
              cx="220"
              cy="161"
              r="5.2"
              fill={!isExamMode && phInSpec && !undissolved ? '#34D399' : '#38BDF8'}
              stroke="#0F172A"
              strokeWidth="1"
            />
          </g>
        )}

        {/* ========== LAYER 5: BEAKER FRONT GLASS & GRADUATION TICKS ========== */}
        <path
          d={`M ${BEAKER_X_LEFT - 6} ${BEAKER_Y_TOP - 2} L ${BEAKER_X_LEFT} ${BEAKER_Y_TOP + 2} L ${BEAKER_X_LEFT} ${BEAKER_Y_BOTTOM - 6} Q ${BEAKER_X_LEFT} ${BEAKER_Y_BOTTOM} ${BEAKER_X_LEFT + 8} ${BEAKER_Y_BOTTOM} L ${BEAKER_X_RIGHT - 8} ${BEAKER_Y_BOTTOM} Q ${BEAKER_X_RIGHT} ${BEAKER_Y_BOTTOM} ${BEAKER_X_RIGHT} ${BEAKER_Y_BOTTOM - 6} L ${BEAKER_X_RIGHT} ${BEAKER_Y_TOP + 2} L ${BEAKER_X_RIGHT + 4} ${BEAKER_Y_TOP - 2}`}
          fill="none"
          stroke="#475569"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Glass Highlight */}
        <line
          x1={BEAKER_X_LEFT + 6}
          y1={BEAKER_Y_TOP + 8}
          x2={BEAKER_X_LEFT + 6}
          y2={BEAKER_Y_BOTTOM - 10}
          stroke="#FFFFFF"
          strokeWidth="3.2"
          opacity="0.65"
          strokeLinecap="round"
        />
        {/* Crisp 400 / 600 / 800 / 1000 mL Ticks */}
        {[
          { ml: 1000, y: LIQUID_Y_TOP_FULL },
          { ml: 800, y: LIQUID_Y_TOP_FULL + 22.4 },
          { ml: 600, y: LIQUID_Y_TOP_FULL + 44.8 },
          { ml: 400, y: LIQUID_Y_TOP_FULL + 67.2 },
        ].map(({ ml, y }) => (
          <g key={ml}>
            <line
              x1={BEAKER_X_RIGHT - 13}
              y1={y}
              x2={BEAKER_X_RIGHT - 1}
              y2={y}
              stroke="#475569"
              strokeWidth="1.2"
            />
            <text
              x={BEAKER_X_RIGHT - 17}
              y={y + 2.8}
              textAnchor="end"
              fill="#334155"
              fontSize="7.8"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              {ml}
            </text>
          </g>
        ))}

        {/* ========== LAYER 6: DIGITAL MAGNETIC STIRRER + DRAGGABLE ROTARY RPM KNOB ========== */}
        <g data-testid="diss-stirrer-chassis">
          <rect
            x="96"
            y="200"
            width="168"
            height="58"
            rx="12"
            fill="url(#tactileChassisGrad)"
            stroke="#0F172A"
            strokeWidth="1.4"
          />
          <text
            x="108"
            y="211"
            fill="#38BDF8"
            fontSize="6.4"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            MAGNETIC STIRRER
          </text>
          {/* Digital LED Console */}
          <rect x="106" y="215" width="94" height="35" rx="7" fill="#020617" stroke="#334155" strokeWidth="1" />
          <text
            x="194"
            y="229"
            textAnchor="end"
            data-testid="diss-stir-rpm-readout"
            fill={stirRpm > 0 ? '#38BDF8' : '#94A3B8'}
            fontSize="11.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            {stirRpm} RPM
          </text>
          <text
            x="112"
            y="244"
            fill="#34D399"
            fontSize="8"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            {Math.round(state.solventVolumeMl)} mL
          </text>
          <text
            x="194"
            y="244"
            textAnchor="end"
            fill={dissolutionPct >= 95 ? '#34D399' : '#FCD34D'}
            fontSize="8"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            {Math.round(dissolutionPct)}%
          </text>

          {/* Draggable Rotary RPM Knob (reuses Mobile Phase angular sweep & audio ticks!) */}
          <g
            transform="translate(232, 232)"
            role="slider"
            tabIndex={0}
            aria-label={isAr ? 'قرص سرعة التحريك RPM' : 'Magnetic stirrer RPM knob'}
            aria-valuemin={0}
            aria-valuemax={MAX_STIR_RPM}
            aria-valuenow={stirRpm}
            aria-valuetext={`${stirRpm} RPM`}
            data-testid="diss-stir-rpm-dial"
            style={{ cursor: knobDragging ? 'grabbing' : 'grab' }}
            onPointerDown={handleKnobDown}
            onPointerMove={handleKnobMove}
            onPointerUp={handleKnobUp}
            onPointerCancel={handleKnobUp}
            onLostPointerCapture={handleKnobUp}
            onKeyDown={handleKnobKeyDown}
          >
            {/* Glowing LED Arc Track */}
            <circle
              cx="0"
              cy="0"
              r={knobR}
              fill="none"
              stroke="rgba(148,163,184,0.28)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray={`${knobTrackLen} ${knobCirc}`}
              transform="rotate(135)"
            />
            {knobActiveLen > 0.4 && (
              <circle
                cx="0"
                cy="0"
                r={knobR}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={`${knobActiveLen} ${knobCirc}`}
                transform="rotate(135)"
              />
            )}
            {/* Machined Hardware Knob */}
            <circle
              cx="0"
              cy="0"
              r="12.5"
              fill="#1E293B"
              stroke={knobDragging ? '#38BDF8' : '#64748B'}
              strokeWidth="1.5"
            />
            <g transform={`rotate(${knobDeg})`}>
              <line
                x1="0"
                y1="-3"
                x2="0"
                y2="-10"
                stroke={stirRpm > 0 ? '#38BDF8' : '#CBD5E1'}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </g>
          </g>
        </g>

        {/* ========== LAYER 7: POURING WATER STREAM & FALLING REAGENT DROPS ========== */}
        {activePourWater && state.solventVolumeMl < DISSOLUTION_PREP_FLASK_VOLUME_ML && (
          <g className="pointer-events-none">
            <path
              d={`M ${upwPos.x + 28} ${upwPos.y + 8} Q ${upwPos.x + 42} ${upwPos.y + 18} ${Math.max(BEAKER_X_LEFT + 16, Math.min(BEAKER_X_RIGHT - 16, upwPos.x + 44))} ${Math.max(LIQUID_Y_TOP_FULL + 1, liquidTopY)}`}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="6.5"
              strokeLinecap="round"
              opacity="0.86"
            />
            <path
              d={`M ${upwPos.x + 28} ${upwPos.y + 8} Q ${upwPos.x + 42} ${upwPos.y + 18} ${Math.max(BEAKER_X_LEFT + 16, Math.min(BEAKER_X_RIGHT - 16, upwPos.x + 44))} ${Math.max(LIQUID_Y_TOP_FULL + 1, liquidTopY)}`}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.88"
            />
          </g>
        )}

        {drops.map((d) => (
          <g key={d.id} transform={`translate(${d.x}, ${d.y})`} className="pointer-events-none">
            <path
              d="M 0 -5 Q 3.6 0 3.6 2.8 A 3.6 3.6 0 0 1 -3.6 2.8 Q -3.6 0 0 -5 Z"
              fill={d.kind === 'base' ? '#06B6D4' : '#F59E0B'}
              stroke="#FFFFFF"
              strokeWidth="0.6"
            />
          </g>
        ))}

        {/* ========== LAYER 8: DRAGGABLE TOOLS (ALWAYS ON TOP) ========== */}
        {mode === 'water' && (
          <>
            {/* Draggable UPW (Purified Water) Squeeze Bottle */}
            <g
              data-testid="diss-upw-bottle"
              transform={`translate(${upwPos.x}, ${upwPos.y}) rotate(${upwTilted ? 44 : 0})`}
              style={{ cursor: draggingTool === 'upw' ? 'grabbing' : 'grab' }}
              onPointerDown={(e) => handleToolDown('upw', e)}
              onPointerMove={handleToolMove}
              onPointerUp={(e) => finishToolDrag(e, false)}
              onPointerCancel={(e) => finishToolDrag(e, true)}
              onLostPointerCapture={(e) => finishToolDrag(e, true)}
            >
              {/* Angled wash spout */}
              <path
                d="M 4 -24 L 4 -34 Q 4 -42 18 -40 L 28 -36"
                fill="none"
                stroke="#0284C7"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Screw cap */}
              <rect x="-10" y="-26" width="20" height="8" rx="2.5" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1" />
              {/* Bottle body */}
              <path
                d="M -18 -14 Q -18 -20 -10 -20 L 10 -20 Q 18 -20 18 -14 L 18 42 Q 18 48 12 48 L -12 48 Q -18 48 -18 42 Z"
                fill="url(#tactileBottleGlass)"
                stroke="#64748B"
                strokeWidth="1.5"
              />
              {/* Water level inside bottle */}
              <rect x="-15" y="-4" width="30" height="48" rx="3" fill="#38BDF8" opacity="0.45" />
              {/* Label */}
              <rect x="-15" y="10" width="30" height="20" rx="3" fill="#0EA5E9" />
              <text
                x="0"
                y="21"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                UPW
              </text>
              <text
                x="0"
                y="27.5"
                textAnchor="middle"
                fill="#E0F2FE"
                fontSize="5.2"
                fontWeight="700"
              >
                H₂O
              </text>
            </g>
            {/* Caption under resting bottle */}
            {draggingTool !== 'upw' && (
              <text x="48" y="254" textAnchor="middle" fill="#334155" fontSize="8.2" fontWeight="800">
                {isAr ? 'ماء فائق النقاء' : 'UPW Bottle'}
              </text>
            )}

            {/* Draggable White PTFE Stir Bar (while still outside beaker on tray!) */}
            {!stirBarInBeaker && (
              <g
                data-testid="diss-stirbar-tool"
                transform={`translate(${stirPos.x}, ${stirPos.y})`}
                style={{ cursor: draggingTool === 'stirbar' ? 'grabbing' : 'grab' }}
                onPointerDown={(e) => handleToolDown('stirbar', e)}
                onPointerMove={handleToolMove}
                onPointerUp={(e) => finishToolDrag(e, false)}
                onPointerCancel={(e) => finishToolDrag(e, true)}
                onLostPointerCapture={(e) => finishToolDrag(e, true)}
              >
                {/* Invisible touch hit-target */}
                <rect x="-28" y="-16" width="56" height="32" fill="transparent" />
                <rect
                  x="-18"
                  y="-5"
                  width="36"
                  height="10"
                  rx="5"
                  fill="#FFFFFF"
                  stroke="#475569"
                  strokeWidth="1.4"
                />
                <line x1="0" y1="-4.5" x2="0" y2="4.5" stroke="#CBD5E1" strokeWidth="1.8" />
              </g>
            )}
          </>
        )}

        {mode === 'ph' && (
          <>
            {/* 1. Draggable NaOH 0.2 M Dropper Bottle (cyan/teal cap -> raises pH) */}
            <g
              data-testid="diss-base-dropper-btn"
              transform={`translate(${basePos.x}, ${basePos.y}) rotate(${baseTilted ? 42 : 0})`}
              style={{ cursor: draggingTool === 'base' ? 'grabbing' : 'grab' }}
              onPointerDown={(e) => handleToolDown('base', e)}
              onPointerMove={handleToolMove}
              onPointerUp={(e) => finishToolDrag(e, false)}
              onPointerCancel={(e) => finishToolDrag(e, true)}
              onLostPointerCapture={(e) => finishToolDrag(e, true)}
            >
              {/* Dropper pipette bulb & tip */}
              <path d="M -5 -30 Q -5 -38 0 -38 Q 5 -38 5 -30 L 5 -22 L -5 -22 Z" fill="#0891B2" />
              <rect x="-8" y="-22" width="16" height="8" rx="2" fill="#06B6D4" stroke="#164E63" strokeWidth="1" />
              {/* Bottle body */}
              <path
                d="M -16 -12 L -10 -14 L 10 -14 L 16 -12 L 16 24 Q 16 28 12 28 L -12 28 Q -16 28 -16 24 Z"
                fill="#ECFEFF"
                stroke="#0891B2"
                strokeWidth="1.4"
              />
              <rect x="-13" y="-2" width="26" height="24" rx="2.5" fill="#06B6D4" />
              <text x="0" y="9" textAnchor="middle" fill="#FFFFFF" fontSize="7.4" fontFamily="JetBrains Mono, monospace" fontWeight="800">
                NaOH
              </text>
              <text x="0" y="17.5" textAnchor="middle" fill="#CFFAFE" fontSize="6.4" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                0.2 M
              </text>
              {/* Drop Count Badge */}
              <circle cx="17" cy="-16" r="8" fill="#0E7490" stroke="#FFFFFF" strokeWidth="1.2" />
              <text x="17" y="-13.2" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontFamily="JetBrains Mono, monospace" fontWeight="800">
                {baseDrops}
              </text>
            </g>
            {draggingTool !== 'base' && (
              <text x="48" y="164" textAnchor="middle" fill="#0E7490" fontSize="7.6" fontWeight="800">
                {isAr ? '↑ رفع pH' : '↑ Raise pH'}
              </text>
            )}

            {/* 2. Draggable H₃PO₄ 0.2 M Dropper Bottle (amber cap -> overshoot rescue) */}
            <g
              data-testid="diss-acid-dropper-btn"
              transform={`translate(${acidPos.x}, ${acidPos.y}) rotate(${acidTilted ? 42 : 0})`}
              style={{ cursor: draggingTool === 'acid' ? 'grabbing' : 'grab' }}
              onPointerDown={(e) => handleToolDown('acid', e)}
              onPointerMove={handleToolMove}
              onPointerUp={(e) => finishToolDrag(e, false)}
              onPointerCancel={(e) => finishToolDrag(e, true)}
              onLostPointerCapture={(e) => finishToolDrag(e, true)}
            >
              <path d="M -5 -30 Q -5 -38 0 -38 Q 5 -38 5 -30 L 5 -22 L -5 -22 Z" fill="#B45309" />
              <rect x="-8" y="-22" width="16" height="8" rx="2" fill="#F59E0B" stroke="#78350F" strokeWidth="1" />
              <path
                d="M -16 -12 L -10 -14 L 10 -14 L 16 -12 L 16 24 Q 16 28 12 28 L -12 28 Q -16 28 -16 24 Z"
                fill="#FFFBEB"
                stroke="#D97706"
                strokeWidth="1.4"
              />
              <rect x="-13" y="-2" width="26" height="24" rx="2.5" fill="#D97706" />
              <text x="0" y="9" textAnchor="middle" fill="#FFFFFF" fontSize="6.9" fontFamily="JetBrains Mono, monospace" fontWeight="800">
                H₃PO₄
              </text>
              <text x="0" y="17.5" textAnchor="middle" fill="#FEF3C7" fontSize="6.4" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                0.2 M
              </text>
              {/* Drop Count Badge */}
              <circle cx="17" cy="-16" r="8" fill="#B45309" stroke="#FFFFFF" strokeWidth="1.2" />
              <text x="17" y="-13.2" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontFamily="JetBrains Mono, monospace" fontWeight="800">
                {rescueAcidDrops}
              </text>
            </g>
            {draggingTool !== 'acid' && (
              <text x="48" y="254" textAnchor="middle" fill="#B45309" fontSize="7.6" fontWeight="800">
                {isAr ? '↓ خفض/إنقاذ' : '↓ Lower/Rescue'}
              </text>
            )}

            {/* 3. Draggable Glass pH Electrode (while parked on stand OR actively dragged!) */}
            {(!phProbeInBeaker || draggingTool === 'probe') && (
              <g
                data-testid="diss-ph-probe-tool"
                transform={`translate(${probePos.x}, ${probePos.y})`}
                style={{ cursor: draggingTool === 'probe' ? 'grabbing' : 'grab' }}
                onPointerDown={(e) => handleToolDown('probe', e)}
                onPointerMove={handleToolMove}
                onPointerUp={(e) => finishToolDrag(e, false)}
                onPointerCancel={(e) => finishToolDrag(e, true)}
                onLostPointerCapture={(e) => finishToolDrag(e, true)}
              >
                {/* Wide touch hit box */}
                <rect x="-18" y="-44" width="36" height="96" fill="transparent" />
                <rect x="-4.5" y="-42" width="9" height="84" rx="4" fill="#E2E8F0" stroke="#334155" strokeWidth="1.2" />
                <rect x="-2" y="-32" width="4" height="58" fill="#0F172A" opacity="0.22" />
                <rect x="-6" y="-46" width="12" height="8" rx="2.5" fill="#1E293B" />
                <circle cx="0" cy="45" r="5.5" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.1" />
              </g>
            )}
          </>
        )}
      </svg>
    </div>
  );
}

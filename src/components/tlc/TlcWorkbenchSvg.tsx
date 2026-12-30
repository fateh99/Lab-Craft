import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  TLC_CYLINDER_MAX_ML,
  TLC_DEFAULT_TARGET_ORIGIN_CM,
  TLC_LANES,
  TLC_MOBILE_PHASE_TARGET_ML,
  TLC_OPTIMAL_FRONT_MAX_PCT,
  TLC_OPTIMAL_FRONT_MIN_PCT,
  TLC_ORIGIN_MAX_CM,
  TLC_ORIGIN_MIN_CM,
  TLC_PLATE_HEIGHT_MM,
  TLC_PLATE_WIDTH_MM,
  TLC_SOLVENTS,
  type TlcDetectMode,
  type TlcHandlingTool,
  type TlcRenderedBand,
  type TlcSolventId,
  type TlcState,
  type TlcVialId,
  type TlcWritingTool,
  checkSpotGeometry,
  computeNextSolventPourMl,
  computePlateBands,
  evaluateEluentRatio,
  getChamberDepthCm,
  getCylinderTotalMl,
  getTrueFrontMm,
} from '../../engine/tlcEngine';

export interface TlcWorkbenchSvgProps {
  state: TlcState;
  isAr: boolean;
  cueActive: boolean;
  onPourSolvent: (solventId: TlcSolventId, nextMl: number) => void;
  onToggleBottleCap: (solventId: TlcSolventId) => void;
  onPourCylinderToChamber: (nextChamberMl: number) => void;
  onInstallWick: () => void;
  onToggleChamberLid: (on: boolean) => void;
  onSwirlChamber: () => void;
  onSelectHandlingTool: (tool: TlcHandlingTool) => void;
  onPlacePlateOnMat: (usedBareHand: boolean, xCm?: number, yCm?: number) => void;
  onSelectWritingTool: (tool: TlcWritingTool) => void;
  onDrawOriginLine: (originCm: number, usedInkPen: boolean, gouged: boolean) => void;
  onUndoOriginLine?: () => void;
  onPickFreshCapillary: () => void;
  onDipCapillary: (vialId: TlcVialId) => void;
  onDepositSpot: (xCm: number, holdMs: number) => void;
  onDiscardCapillary: () => void;
  onMovePlateInChamber: (inChamber: boolean) => void;
  onMarkWetFront: () => void;
  onToggleUvShield: () => void;
  onSetDetectMode: (mode: TlcDetectMode) => void;
  onTogglePlateInIodine: (inJar: boolean) => void;
  onTraceSpot: (spotId: string) => void;
  traceMode?: boolean;
  onToggleTraceMode?: () => void;
  onMoveRuler: (zeroMmFromBottom: number, anchor: 'origin' | 'plate_bottom' | 'free') => void;
  onNotifyHint?: (msgAr: string, msgEn: string) => void;
}

type DragItem =
  | null
  | { kind: 'bottle'; solventId: TlcSolventId }
  | { kind: 'cylinder' }
  | { kind: 'wick' }
  | { kind: 'lid' }
  | { kind: 'plate_to_mat' }
  | { kind: 'origin_writer' }
  | { kind: 'capillary' }
  | { kind: 'plate_chamber' }
  | { kind: 'wet_front_pencil' }
  | { kind: 'plate_iodine' }
  | { kind: 'ruler' };

const BOTTLE_HOMES: Record<TlcSolventId, { x: number; y: number }> = {
  ethyl_acetate: { x: 80, y: 150 },
  n_hexane: { x: 162, y: 150 },
  acetic_acid: { x: 242, y: 156 },
};

// Stage 2 portrait-tuned geometry (viewBox="8 8 424 468")
const S2_PLATE = { x: 62, y: 88, w: 222, h: 274 } as const; // 27.4 px/cm vertically, 26.43 px/cm horizontally
const S2_PX_PER_CM_Y = S2_PLATE.h / 10;
const S2_VIAL_Y = 428;
const S2_VIAL_POSITIONS: Record<
  TlcVialId,
  { x: number; y: number; color: string; liquidTint: string; conc: string }
> = {
  S1: { x: 56, y: S2_VIAL_Y, color: '#0284C7', liquidTint: '#BAE6FD', conc: '1.0' },
  S2: { x: 122, y: S2_VIAL_Y, color: '#0D9488', liquidTint: '#99F6E4', conc: '1.0' },
  S3: { x: 188, y: S2_VIAL_Y, color: '#7C3AED', liquidTint: '#DDD6FE', conc: '1.0' },
  S4: { x: 254, y: S2_VIAL_Y, color: '#DB2777', liquidTint: '#FBCFE8', conc: '1.0' },
  U: { x: 320, y: S2_VIAL_Y, color: '#D97706', liquidTint: '#FDE68A', conc: '10' },
  Lim: { x: 386, y: S2_VIAL_Y, color: '#059669', liquidTint: '#A7F3D0', conc: '0.1' },
};
const S2_RACK_CENTER = { x: 377, y: 88 } as const;
const S2_ACTIVE_CAP_HOME = { x: 377, y: 178 } as const;
const S2_BIN_RECT = { x: 334, y: 230, w: 86, h: 144 } as const;
const S2_WRITER_HOME = { x: 40, y: 318 } as const;

function getSvgPoint(
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  if (!svg) return { x: 300, y: 195 };
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 300, y: 195 };
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const inv = ctm.inverse();
  const mapped = pt.matrixTransform(inv);
  return { x: mapped.x, y: mapped.y };
}

/** Shared reusable plate band renderer so Stages 3, 4 & 5 show authentic TLC physics */
function renderBandsOnPlate(opts: {
  bands: TlcRenderedBand[];
  plateX: number;
  plateY: number;
  plateW: number;
  plateH: number;
  originCm: number;
  frontPct: number;
  mode: TlcDetectMode;
  iodineIntensity: number;
  submergedFailure: boolean;
  usedInkPen: boolean;
  showIdentityTags: boolean;
  onBandClick?: (band: TlcRenderedBand) => void;
}) {
  const {
    bands,
    plateX,
    plateY,
    plateW,
    plateH,
    originCm,
    frontPct,
    mode,
    iodineIntensity,
    submergedFailure,
    usedInkPen,
    showIdentityTags,
    onBandClick,
  } = opts;

  const originY = plateY + plateH - (originCm / 10) * plateH;
  const frontY = plateY + plateH - (frontPct / 100) * plateH;
  const runPx = Math.max(0, originY - frontY);

  return (
    <g>
      {/* Realistic ink-pen disaster: blue/magenta soluble dye streaks across the entire plate */}
      {usedInkPen && frontPct > 4 && (
        <g opacity={0.72}>
          {[0.14, 0.28, 0.43, 0.58, 0.72, 0.85].map((frac, idx) => {
            const x = plateX + plateW * frac;
            return (
              <rect
                key={`ink-streak-${idx}`}
                x={x - 5}
                y={Math.max(plateY + 4, frontY + 4)}
                width={10}
                height={Math.max(6, originY - Math.max(plateY + 4, frontY + 4))}
                rx={4}
                fill={idx % 2 === 0 ? '#2563EB' : '#9333EA'}
                opacity={0.34}
              />
            );
          })}
        </g>
      )}

      {/* Submerged origin disaster: spots bleed directly downward into solvent pool */}
      {submergedFailure && (
        <rect
          x={plateX + 8}
          y={originY - 4}
          width={plateW - 16}
          height={Math.max(12, plateY + plateH - originY + 2)}
          rx={3}
          fill={mode === 'uv254' ? '#3B0764' : '#7C3AED'}
          opacity={0.32}
        />
      )}

      {bands.map((band) => {
        const cx = plateX + (band.xCm / (TLC_PLATE_WIDTH_MM / 10)) * plateW;
        const cy = originY - band.effectiveRf * runPx;
        const rx = Math.max(5.2, (band.widthMm / 84) * plateW * 1.45);
        const ry = Math.max(3.6, rx * 0.65 * band.tailStretch);

        // Accurate optical physics per detection mode!
        let fill = 'transparent';
        let fillOpacity = 0;
        let stroke = 'none';
        let strokeWidth = 0;
        let strokeDasharray: string | undefined;

        if (mode === 'uv254') {
          // Dark purple-black fluorescence quenching against bright green F254 silica
          fill = '#2E1065';
          fillOpacity = 0.88 * band.intensity;
          if (band.traced) {
            stroke = '#052E16';
            strokeWidth = 1.4;
          }
        } else if (mode === 'uv365') {
          if (band.blueFluorescence) {
            // Salicylic acid uniquely glows bright sky-blue under long-wave 365 nm!
            fill = '#38BDF8';
            fillOpacity = 0.95 * band.intensity;
            stroke = '#E0F2FE';
            strokeWidth = 1.2;
          } else {
            fill = '#1E1B4B';
            fillOpacity = 0.2 * band.intensity;
          }
        } else if (mode === 'iodine') {
          // Reversible yellow-brown organic stain
          const alpha = Math.max(0.18, iodineIntensity) * band.intensity;
          fill = '#B45309';
          fillOpacity = alpha * 0.82;
        } else {
          // Visible light: analytes are colorless on white silica! Only pencil rings show
          if (band.traced) {
            stroke = '#475569';
            strokeWidth = 1.1;
            strokeDasharray = '2.5 2';
          }
        }

        const isInteractive = Boolean(onBandClick) && (mode !== 'visible' || band.traced);

        return (
          <g
            key={band.key}
            style={{ cursor: isInteractive ? 'pointer' : 'default' }}
            onClick={
              isInteractive
                ? (e) => {
                    e.stopPropagation();
                    onBandClick?.(band);
                  }
                : undefined
            }
          >
            {/* Tailing plume above/below center if overloaded or missing acetic acid */}
            {band.tailStretch > 1.25 && fillOpacity > 0 && (
              <ellipse
                cx={cx}
                cy={cy + ry * 0.42}
                rx={rx * 0.72}
                ry={ry * 0.88}
                fill={fill}
                fillOpacity={fillOpacity * 0.35}
              />
            )}
            {/* Main chromatographic zone */}
            <ellipse
              cx={cx}
              cy={cy}
              rx={rx}
              ry={ry}
              fill={fill}
              fillOpacity={fillOpacity}
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={strokeDasharray}
            />
            {/* Soft blue halo for Salicylic acid under UV 365 nm */}
            {mode === 'uv365' && band.blueFluorescence && (
              <ellipse
                cx={cx}
                cy={cy}
                rx={rx + 5}
                ry={ry + 4}
                fill="#7DD3FC"
                fillOpacity={0.28 * band.intensity}
                pointerEvents="none"
              />
            )}
            {/* Optional invisible generous hit target for easy touch tracing / reading */}
            {isInteractive && (
              <circle
                cx={cx}
                cy={cy}
                r={Math.max(12, rx + 5)}
                fill="transparent"
              />
            )}
            {showIdentityTags && band.isGhost && (
              <text
                x={cx}
                y={cy - ry - 3}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={800}
                fill={mode === 'uv254' ? '#FEF08A' : '#DC2626'}
                direction="ltr"
              >
                ghost
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export const TlcWorkbenchSvg: React.FC<TlcWorkbenchSvgProps> = ({
  state,
  isAr,
  cueActive,
  onPourSolvent,
  onToggleBottleCap,
  onPourCylinderToChamber,
  onInstallWick,
  onToggleChamberLid,
  onSwirlChamber,
  onSelectHandlingTool,
  onPlacePlateOnMat,
  onSelectWritingTool,
  onDrawOriginLine,
  onUndoOriginLine,
  onPickFreshCapillary,
  onDipCapillary,
  onDepositSpot,
  onDiscardCapillary,
  onMovePlateInChamber,
  onMarkWetFront,
  onToggleUvShield,
  onSetDetectMode,
  onTogglePlateInIodine,
  onTraceSpot,
  traceMode = false,
  onToggleTraceMode,
  onMoveRuler,
  onNotifyHint,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragItem, setDragItem] = useState<DragItem>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 300, y: 195 });
  const dragPosRef = useRef<{ x: number; y: number }>({ x: 300, y: 195 });
  const grabOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const isTouchRef = useRef<boolean>(false);

  // Continuous pour animation state (Stage 1 — Standard B!)
  const [activePourSolvent, setActivePourSolvent] = useState<TlcSolventId | null>(null);
  const [pouringCylinder, setPouringCylinder] = useState<boolean>(false);
  const [pourPulseSolvent, setPourPulseSolvent] = useState<TlcSolventId | null>(null);
  const [dropPhase, setDropPhase] = useState<number>(0);
  const pourRafRef = useRef<number | null>(null);
  const lastPourTsRef = useRef<number | null>(null);
  const pourAccumRef = useRef<number>(0);
  const pourPulseTimerRef = useRef<number | null>(null);
  const stateRef = useRef<TlcState>(state);
  stateRef.current = state;

  // Stage 2 spot-dry-spot hold & tactile drag feedback state
  const [holdingSpotLane, setHoldingSpotLane] = useState<TlcVialId | null>(null);
  const [holdElapsedMs, setHoldElapsedMs] = useState<number>(0);
  const [evapPuff, setEvapPuff] = useState<{ x: number; y: number; r: number; key: number } | null>(null);
  const [wickVialHover, setWickVialHover] = useState<{ vialId: TlcVialId; pct: number } | null>(null);
  const [binHover, setBinHover] = useState<boolean>(false);
  const [binFlash, setBinFlash] = useState<number>(0);
  const [capDragOrigin, setCapDragOrigin] = useState<'fresh' | 'active'>('active');
  const [capOverLane, setCapOverLane] = useState<{ laneId: TlcVialId | null; x: number; y: number; xCm: number } | null>(null);
  const [capPlateHoldMs, setCapPlateHoldMs] = useState<number>(0);
  const [liveDraw, setLiveDraw] = useState<{ x1: number; x2: number; y: number } | null>(null);
  const [plateMatHover, setPlateMatHover] = useState<boolean>(false);

  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const wickTimerRef = useRef<number | null>(null);
  const wickVialRef = useRef<TlcVialId | null>(null);
  const wickDoneVialRef = useRef<TlcVialId | null>(null);
  const capHoldStartRef = useRef<number | null>(null);
  const capHoldTimerRef = useRef<number | null>(null);
  const capPickedFreshRef = useRef<boolean>(false);
  const liveDrawRef = useRef<{ x1: number; x2: number; y: number } | null>(null);
  const evapTimerRef = useRef<number | null>(null);

  // Stage 5 interactive reading crosshair
  const [selectedReading, setSelectedReading] = useState<{
    label: string;
    mmFromBottom: number;
  } | null>(null);

  const [rulerPreviewZeroMm, setRulerPreviewZeroMm] = useState<number | null>(null);

  const bands = useMemo(() => computePlateBands(state), [state]);
  const eluentRatio = useMemo(
    () => evaluateEluentRatio(state.cylinderVolumesMl),
    [state.cylinderVolumesMl]
  );
  const cylinderTotalMl = getCylinderTotalMl(state.cylinderVolumesMl);
  const chamberDepthCm = getChamberDepthCm(state.chamberVolumeMl);
  const trueFrontMm = getTrueFrontMm(state);

  // Guaranteed rAF / timer cleanup on unmount or stage change
  const stopPourLoop = useCallback(() => {
    if (pourRafRef.current !== null) {
      cancelAnimationFrame(pourRafRef.current);
      pourRafRef.current = null;
    }
    lastPourTsRef.current = null;
    pourAccumRef.current = 0;
    setActivePourSolvent(null);
    setPouringCylinder(false);
  }, []);

  const stopHoldSpot = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldingSpotLane(null);
    setHoldElapsedMs(0);
  }, []);

  const stopWickAnim = useCallback(() => {
    if (wickTimerRef.current !== null) {
      window.clearInterval(wickTimerRef.current);
      wickTimerRef.current = null;
    }
    wickVialRef.current = null;
    setWickVialHover(null);
  }, []);

  const stopCapPlateHold = useCallback(() => {
    if (capHoldTimerRef.current !== null) {
      window.clearInterval(capHoldTimerRef.current);
      capHoldTimerRef.current = null;
    }
    capHoldStartRef.current = null;
    setCapPlateHoldMs(0);
    setCapOverLane(null);
  }, []);

  useEffect(() => {
    return () => {
      stopPourLoop();
      stopHoldSpot();
      stopWickAnim();
      stopCapPlateHold();
      if (pourPulseTimerRef.current !== null) {
        window.clearTimeout(pourPulseTimerRef.current);
      }
      if (evapTimerRef.current !== null) {
        window.clearTimeout(evapTimerRef.current);
      }
    };
  }, [stopPourLoop, stopHoldSpot, stopWickAnim, stopCapPlateHold, state.stage]);

  const triggerWetSpotDry = useCallback((x: number, y: number, r: number) => {
    if (evapTimerRef.current !== null) window.clearTimeout(evapTimerRef.current);
    setEvapPuff({ x, y, r, key: Date.now() });
    evapTimerRef.current = window.setTimeout(() => setEvapPuff(null), 1450);
  }, []);

  const triggerPourCompletePulse = useCallback((solventId: TlcSolventId) => {
    setPourPulseSolvent(solventId);
    if (pourPulseTimerRef.current !== null) window.clearTimeout(pourPulseTimerRef.current);
    pourPulseTimerRef.current = window.setTimeout(() => setPourPulseSolvent(null), 900);
  }, []);

  // Start continuous rAF bottle pour into graduated cylinder (Standard B!)
  // Uses float accumulator + integer-hundredths helper so micro-volumes (0.2 mL AcOH)
  // never stall at 0.00 on 60Hz/120Hz displays!
  const startBottlePour = useCallback(
    (solventId: TlcSolventId) => {
      if (pourRafRef.current !== null) return;
      setActivePourSolvent(solventId);
      pourAccumRef.current = 0;
      lastPourTsRef.current = null;

      // Crisp immediate first drop pulse on entering cylinder rim
      {
        const s0 = stateRef.current;
        const spec0 = TLC_SOLVENTS[solventId];
        const firstPulseMl = solventId === 'acetic_acid' ? 0.04 : 0.05;
        const cur0 = s0.cylinderVolumesMl[solventId];
        const next0 = computeNextSolventPourMl(s0.cylinderVolumesMl, solventId, firstPulseMl, s0.mode);
        if (next0 > cur0) {
          stateRef.current = {
            ...s0,
            cylinderVolumesMl: { ...s0.cylinderVolumesMl, [solventId]: next0 },
          };
          onPourSolvent(solventId, next0);
          if (s0.mode === 'training' && next0 >= spec0.targetMl) {
            triggerPourCompletePulse(solventId);
          }
        }
      }

      const tick = (ts: number) => {
        if (lastPourTsRef.current === null) lastPourTsRef.current = ts;
        const dtSec = Math.min(0.08, Math.max(0, (ts - lastPourTsRef.current) / 1000));
        lastPourTsRef.current = ts;
        setDropPhase((p) => (p + dtSec * 3.8) % 1);

        const s = stateRef.current;
        const spec = TLC_SOLVENTS[solventId];
        pourAccumRef.current += spec.flowRateMlPerSec * dtSec;

        const minChunkMl = solventId === 'acetic_acid' ? 0.02 : 0.02;
        if (pourAccumRef.current >= minChunkMl) {
          const flushMl = Math.floor(pourAccumRef.current * 100) / 100;
          pourAccumRef.current = Math.max(0, pourAccumRef.current - flushMl);
          const current = s.cylinderVolumesMl[solventId];
          const next = computeNextSolventPourMl(s.cylinderVolumesMl, solventId, flushMl, s.mode);
          if (next > current) {
            // Keep stateRef immediately synchronized so consecutive high-Hz frames never revert
            stateRef.current = {
              ...s,
              cylinderVolumesMl: { ...s.cylinderVolumesMl, [solventId]: next },
            };
            onPourSolvent(solventId, next);
            if (s.mode === 'training' && next >= spec.targetMl && current < spec.targetMl) {
              triggerPourCompletePulse(solventId);
            }
          }
        }

        const total = getCylinderTotalMl(stateRef.current.cylinderVolumesMl);
        const curFinal = stateRef.current.cylinderVolumesMl[solventId];
        const doneTraining = s.mode === 'training' && curFinal >= spec.targetMl;
        const fullCyl = total >= TLC_CYLINDER_MAX_ML;
        if (doneTraining || fullCyl) {
          stopPourLoop();
          return;
        }
        pourRafRef.current = requestAnimationFrame(tick);
      };
      pourRafRef.current = requestAnimationFrame(tick);
    },
    [onPourSolvent, stopPourLoop, triggerPourCompletePulse]
  );

  // Start continuous rAF graduated-cylinder pour into chamber
  const startCylinderPour = useCallback(() => {
    if (pourRafRef.current !== null) return;
    setPouringCylinder(true);
    pourAccumRef.current = 0;
    lastPourTsRef.current = null;
    const tick = (ts: number) => {
      if (lastPourTsRef.current === null) lastPourTsRef.current = ts;
      const dtSec = Math.min(0.08, Math.max(0, (ts - lastPourTsRef.current) / 1000));
      lastPourTsRef.current = ts;
      const s = stateRef.current;
      const avail = getCylinderTotalMl(s.cylinderVolumesMl);
      const maxChamber = s.mode === 'training' ? Math.min(avail, 10.5) : Math.min(18.5, Math.max(avail, 18.5));
      pourAccumRef.current += 3.4 * dtSec;
      if (pourAccumRef.current >= 0.05) {
        const flushMl = Math.floor(pourAccumRef.current * 100) / 100;
        pourAccumRef.current = Math.max(0, pourAccumRef.current - flushMl);
        const nextH = Math.min(
          Math.round(maxChamber * 100),
          Math.round(s.chamberVolumeMl * 100) + Math.round(flushMl * 100)
        );
        const next = nextH / 100;
        if (next > s.chamberVolumeMl) {
          stateRef.current = { ...s, chamberVolumeMl: next };
          onPourCylinderToChamber(next);
        }
      }
      pourRafRef.current = requestAnimationFrame(tick);
    };
    pourRafRef.current = requestAnimationFrame(tick);
  }, [onPourCylinderToChamber]);

  // Begin drag helper using live getScreenCTM().inverse()
  const beginDrag = useCallback(
    (
      e: React.PointerEvent<SVGElement>,
      item: NonNullable<DragItem>,
      anchorX: number,
      anchorY: number
    ) => {
      e.stopPropagation();
      isTouchRef.current = e.pointerType === 'touch';
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      grabOffsetRef.current = { dx: pt.x - anchorX, dy: pt.y - anchorY };
      setDragItem(item);
      dragPosRef.current = { x: anchorX, y: anchorY };
      setDragPos({ x: anchorX, y: anchorY });
      svgRef.current?.setPointerCapture?.(e.pointerId);
    },
    []
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragItem) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      const isFineTool =
        dragItem.kind === 'capillary' || dragItem.kind === 'origin_writer';
      const touchLift = isTouchRef.current ? (isFineTool ? -28 : -20) : 0;
      const x = pt.x - grabOffsetRef.current.dx;
      const y = pt.y - grabOffsetRef.current.dy + touchLift;
      dragPosRef.current = { x, y };
      setDragPos({ x, y });

      // Live Stage 1 continuous pouring zones (generous rim target for all 3 bottles including AcOH!)
      if (dragItem.kind === 'bottle') {
        const overCylinder = Math.abs(x - 332) < 76 && y < 248;
        if (overCylinder) {
          startBottlePour(dragItem.solventId);
        } else if (activePourSolvent) {
          stopPourLoop();
        }
      } else if (dragItem.kind === 'cylinder') {
        const overChamber = Math.abs(x - 468) < 88 && y < 258;
        if (overChamber) {
          startCylinderPour();
        } else if (pouringCylinder) {
          stopPourLoop();
        }
      } else if (dragItem.kind === 'plate_to_mat') {
        const overMat =
          x > S2_PLATE.x - 40 &&
          x < S2_PLATE.x + S2_PLATE.w + 40 &&
          y > S2_PLATE.y - 30 &&
          y < S2_PLATE.y + S2_PLATE.h + 30;
        setPlateMatHover(overMat);
      } else if (dragItem.kind === 'origin_writer') {
        // Real live graphite/ink baseline drawing across lower section of plate!
        const minY = S2_PLATE.y + S2_PLATE.h - 2.6 * S2_PX_PER_CM_Y;
        const maxY = S2_PLATE.y + S2_PLATE.h - 0.35 * S2_PX_PER_CM_Y;
        const insideX = x >= S2_PLATE.x + 2 && x <= S2_PLATE.x + S2_PLATE.w - 2;
        const insideY = y >= minY && y <= maxY + 14;
        if (insideX && insideY) {
          const clampedX = Math.max(S2_PLATE.x + 6, Math.min(S2_PLATE.x + S2_PLATE.w - 6, x));
          const clampedY = Math.max(minY, Math.min(S2_PLATE.y + S2_PLATE.h - 8, y));
          const cur = liveDrawRef.current;
          const nextLine = cur
            ? {
                x1: Math.min(cur.x1, clampedX),
                x2: Math.max(cur.x2, clampedX),
                y: clampedY,
              }
            : { x1: clampedX, x2: clampedX, y: clampedY };
          liveDrawRef.current = nextLine;
          setLiveDraw(nextLine);
        }
      } else if (dragItem.kind === 'capillary') {
        // 1. Glass waste bin hover feedback (lid opens!)
        const overBin =
          x >= S2_BIN_RECT.x - 16 &&
          x <= S2_BIN_RECT.x + S2_BIN_RECT.w + 16 &&
          y >= S2_BIN_RECT.y - 24 &&
          y <= S2_BIN_RECT.y + S2_BIN_RECT.h + 18;
        setBinHover(overBin);

        // 2. Vial mouth hover & live 250 ms liquid wicking animation
        const hitVial = (Object.keys(S2_VIAL_POSITIONS) as TlcVialId[]).find((vid) => {
          const vp = S2_VIAL_POSITIONS[vid];
          return Math.abs(x - vp.x) < 30 && y >= vp.y - 68 && y <= vp.y + 38;
        });
        if (hitVial) {
          stopCapPlateHold();
          if (wickVialRef.current !== hitVial && wickDoneVialRef.current !== hitVial) {
            stopWickAnim();
            wickVialRef.current = hitVial;
            const startedAt = performance.now();
            setWickVialHover({ vialId: hitVial, pct: 18 });
            wickTimerRef.current = window.setInterval(() => {
              const pct = Math.min(100, Math.round(((performance.now() - startedAt) / 250) * 100));
              setWickVialHover({ vialId: hitVial, pct });
              if (pct >= 100) {
                if (wickTimerRef.current !== null) {
                  window.clearInterval(wickTimerRef.current);
                  wickTimerRef.current = null;
                }
                wickDoneVialRef.current = hitVial;
                if (capPickedFreshRef.current) {
                  onPickFreshCapillary();
                  capPickedFreshRef.current = false;
                }
                onDipCapillary(hitVial);
              }
            }, 25);
          }
        } else {
          if (wickVialRef.current) stopWickAnim();
          wickDoneVialRef.current = null;
        }

        // 3. Hovering a loaded capillary over the plate baseline tracks alignment & hold-to-overload!
        const s = stateRef.current;
        const originY = S2_PLATE.y + S2_PLATE.h - s.originLineCm * S2_PX_PER_CM_Y;
        const overBaseline =
          s.plateOnMat &&
          s.originLineDrawn &&
          Boolean(s.capillaryLoadedVial || wickDoneVialRef.current) &&
          x >= S2_PLATE.x &&
          x <= S2_PLATE.x + S2_PLATE.w &&
          Math.abs(y - originY) <= 44;

        if (overBaseline) {
          const rawXCm = ((x - S2_PLATE.x) / S2_PLATE.w) * 8.4;
          const nearest = TLC_LANES.reduce((best, lane) =>
            Math.abs(lane.xCm - rawXCm) < Math.abs(best.xCm - rawXCm) ? lane : best
          );
          const snapped = Math.abs(nearest.xCm - rawXCm) < 0.52;
          const laneId = snapped ? nearest.id : null;
          const snappedX = snapped
            ? S2_PLATE.x + (nearest.xCm / 8.4) * S2_PLATE.w
            : x;
          setCapOverLane({
            laneId,
            x: snappedX,
            y: originY,
            xCm: snapped ? nearest.xCm : Number(Math.max(0.25, Math.min(8.15, rawXCm)).toFixed(2)),
          });
          if (capHoldStartRef.current === null) {
            capHoldStartRef.current = performance.now();
            setCapPlateHoldMs(0);
            capHoldTimerRef.current = window.setInterval(() => {
              if (capHoldStartRef.current !== null) {
                setCapPlateHoldMs(Math.round(performance.now() - capHoldStartRef.current));
              }
            }, 45);
          }
        } else if (capHoldStartRef.current !== null || capOverLane) {
          stopCapPlateHold();
        }
      } else if (dragItem.kind === 'ruler') {
        // Plate in Stage 5 sits at y=36..326 (height 290px = 100 mm -> 2.9 px/mm)
        const bottomY = 326;
        const mmFromBottom = Math.max(0, Math.min(35, (bottomY - y) / 2.9));
        setRulerPreviewZeroMm(Number(mmFromBottom.toFixed(1)));
      }
    },
    [
      activePourSolvent,
      capOverLane,
      dragItem,
      onDipCapillary,
      onPickFreshCapillary,
      pouringCylinder,
      startBottlePour,
      startCylinderPour,
      stopCapPlateHold,
      stopPourLoop,
      stopWickAnim,
    ]
  );

  const finishDrag = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragItem) return;
      try {
        svgRef.current?.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore release if capture lost
      }

      const { x, y } = dragPosRef.current;
      stopPourLoop();

      if (dragItem.kind === 'wick') {
        if (Math.abs(x - 468) < 88 && y > 90 && y < 310) {
          onInstallWick();
        }
      } else if (dragItem.kind === 'lid') {
        const overChamberRim = Math.abs(x - 468) < 95 && y < 190;
        if (state.stage === 'chamber') {
          if (overChamberRim) onToggleChamberLid(true);
        } else if (state.stage === 'develop') {
          if (overChamberRim) onToggleChamberLid(true);
          else onToggleChamberLid(false);
        }
      } else if (dragItem.kind === 'plate_to_mat') {
        setPlateMatHover(false);
        if (
          x > S2_PLATE.x - 46 &&
          x < S2_PLATE.x + S2_PLATE.w + 46 &&
          y > S2_PLATE.y - 36 &&
          y < S2_PLATE.y + S2_PLATE.h + 36
        ) {
          onPlacePlateOnMat(state.handlingTool === 'bare_hand', 4.2, 5.2);
        }
      } else if (dragItem.kind === 'origin_writer') {
        const drawn = liveDrawRef.current;
        liveDrawRef.current = null;
        setLiveDraw(null);
        if (drawn && drawn.x2 - drawn.x1 >= 24) {
          const originCm = Math.max(
            0.4,
            Math.min(2.6, (S2_PLATE.y + S2_PLATE.h - drawn.y) / S2_PX_PER_CM_Y)
          );
          const gouged = state.writingTool === 'pencil' && originCm < 0.65;
          onDrawOriginLine(
            Number(originCm.toFixed(2)),
            state.writingTool === 'ink_pen',
            gouged
          );
        } else if (
          x >= S2_PLATE.x + 6 &&
          x <= S2_PLATE.x + S2_PLATE.w - 6 &&
          y >= S2_PLATE.y + S2_PLATE.h - 2.6 * S2_PX_PER_CM_Y &&
          y <= S2_PLATE.y + S2_PLATE.h - 6
        ) {
          // Gentle prompt so learners understand dragging horizontally draws the baseline
          onNotifyHint?.(
            'اسحب القلم أفقياً عبر عرض الصفيحة لرسم خط الأساس.',
            'Drag the tool horizontally across the plate to draw the baseline.'
          );
        }
      } else if (dragItem.kind === 'capillary') {
        const holdElapsed =
          capHoldStartRef.current !== null
            ? Math.max(150, Math.round(performance.now() - capHoldStartRef.current))
            : 260;
        const activeLane = capOverLane;
        const overBin =
          x >= S2_BIN_RECT.x - 16 &&
          x <= S2_BIN_RECT.x + S2_BIN_RECT.w + 16 &&
          y >= S2_BIN_RECT.y - 24 &&
          y <= S2_BIN_RECT.y + S2_BIN_RECT.h + 18;
        const hitVial = (Object.keys(S2_VIAL_POSITIONS) as TlcVialId[]).find((vid) => {
          const vp = S2_VIAL_POSITIONS[vid];
          return Math.abs(x - vp.x) < 30 && y >= vp.y - 68 && y <= vp.y + 38;
        });

        stopWickAnim();
        stopCapPlateHold();
        setBinHover(false);

        if (overBin) {
          onDiscardCapillary();
          setBinFlash(Date.now());
        } else if (hitVial) {
          // Two-step drag support: releasing directly on a vial finishes wicking & docks loaded capillary!
          if (capPickedFreshRef.current) {
            onPickFreshCapillary();
          }
          if (wickDoneVialRef.current !== hitVial) {
            onDipCapillary(hitVial);
          }
        } else if (
          activeLane &&
          stateRef.current.plateOnMat &&
          stateRef.current.originLineDrawn &&
          stateRef.current.capillaryLoadedVial
        ) {
          onDepositSpot(activeLane.xCm, holdElapsed);
          triggerWetSpotDry(
            activeLane.x,
            activeLane.y,
            holdElapsed > 720 ? 12 : 7.5
          );
        } else if (capPickedFreshRef.current && !hitVial) {
          // Picking up from the fresh rack and releasing anywhere picks a clean capillary
          onPickFreshCapillary();
        }
        wickDoneVialRef.current = null;
        capPickedFreshRef.current = false;
      } else if (dragItem.kind === 'plate_chamber') {
        const overChamber = x < 310 && y > 55 && y < 320;
        const overMat = x > 320 && y > 100 && y < 340;
        if (overChamber) {
          if (state.lidOnChamber) {
            onNotifyHint?.(
              'ارفع الغطاء الزجاجي أولاً قبل إدخال الصفيحة!',
              'Lift the glass lid first before lowering the plate!'
            );
          } else {
            onMovePlateInChamber(true);
          }
        } else if (overMat) {
          if (state.plateInChamber && state.lidOnChamber) {
            onNotifyHint?.(
              'ارفع الغطاء الزجاجي أولاً لإخراج الصفيحة!',
              'Remove the glass lid first before lifting out the plate!'
            );
          } else {
            onMovePlateInChamber(false);
          }
        }
      } else if (dragItem.kind === 'wet_front_pencil') {
        if (x > 335 && x < 555 && y > 70 && y < 290) {
          onMarkWetFront();
        }
      } else if (dragItem.kind === 'plate_iodine') {
        // Full-focus cylindrical glass I2 jar: lower plate past y=205 to insert, lift above y=185 to air-fade
        if (y > 205) {
          onTogglePlateInIodine(true);
        } else {
          onTogglePlateInIodine(false);
        }
      } else if (dragItem.kind === 'ruler') {
        const originMm = state.originLineCm * 10;
        const rawMm = rulerPreviewZeroMm ?? state.rulerZeroMmFromBottom;
        if (Math.abs(rawMm - originMm) <= 5.5) {
          onMoveRuler(originMm, 'origin');
        } else if (rawMm <= 4.5) {
          onMoveRuler(0, 'plate_bottom');
        } else {
          onMoveRuler(rawMm, 'free');
        }
        setRulerPreviewZeroMm(null);
      }

      setDragItem(null);
    },
    [
      capOverLane,
      dragItem,
      onDepositSpot,
      onDipCapillary,
      onDiscardCapillary,
      onDrawOriginLine,
      onInstallWick,
      onMarkWetFront,
      onMovePlateInChamber,
      onMoveRuler,
      onNotifyHint,
      onPickFreshCapillary,
      onPlacePlateOnMat,
      onToggleChamberLid,
      onTogglePlateInIodine,
      rulerPreviewZeroMm,
      state.handlingTool,
      state.lidOnChamber,
      state.originLineCm,
      state.plateInChamber,
      state.stage,
      state.writingTool,
      stopCapPlateHold,
      stopPourLoop,
      stopWickAnim,
      triggerWetSpotDry,
    ]
  );

  // Spot-dry-spot hold handlers for crisp vs overloaded spots directly on lane ticks!
  const handleLaneTickDown = useCallback(
    (e: React.PointerEvent<SVGElement>, laneId: TlcVialId, xCm: number) => {
      e.stopPropagation();
      if (!state.plateOnMat || !state.originLineDrawn || !state.capillaryLoadedVial) {
        onNotifyHint?.(
          'اسحب أنبوباً شعرياً نظيفاً واغمسه في القنينة أولاً.',
          'Grab a fresh capillary and dip it into a vial first.'
        );
        return;
      }
      holdStartRef.current = performance.now();
      setHoldingSpotLane(laneId);
      setHoldElapsedMs(0);
      holdTimerRef.current = window.setInterval(() => {
        setHoldElapsedMs(Math.round(performance.now() - holdStartRef.current));
      }, 45);
      const onUp = () => {
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        const elapsed = Math.max(120, Math.round(performance.now() - holdStartRef.current));
        stopHoldSpot();
        onDepositSpot(xCm, elapsed);
        triggerWetSpotDry(
          S2_PLATE.x + (xCm / 8.4) * S2_PLATE.w,
          S2_PLATE.y + S2_PLATE.h - stateRef.current.originLineCm * S2_PX_PER_CM_Y,
          elapsed > 720 ? 12 : 7.5
        );
      };
      window.addEventListener('pointerup', onUp, { once: true });
      window.addEventListener('pointercancel', onUp, { once: true });
    },
    [onDepositSpot, onNotifyHint, state.capillaryLoadedVial, state.originLineDrawn, state.plateOnMat, stopHoldSpot, triggerWetSpotDry]
  );

  // Ghost drag cue arrow (Training Mode only!)
  const showCue = state.mode === 'training' && cueActive;

  const renderGhostCue = (x1: number, y1: number, x2: number, y2: number, label: string) => {
    if (!showCue) return null;
    return (
      <g pointerEvents="none" opacity={0.9}>
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="#0D9488"
          strokeWidth={2.5}
          strokeDasharray="6 4"
        />
        <circle cx={x1} cy={y1} r={5} fill="#0D9488" />
        <polygon
          points={`${x2},${y2} ${x2 - 8},${y2 - 5} ${x2 - 8},${y2 + 5}`}
          fill="#0D9488"
          transform={`rotate(${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI}, ${x2}, ${y2})`}
        />
        <rect
          x={(x1 + x2) / 2 - 58}
          y={(y1 + y2) / 2 - 24}
          width={116}
          height={22}
          rx={11}
          fill="#0F766E"
        />
        <text
          x={(x1 + x2) / 2}
          y={(y1 + y2) / 2 - 9}
          textAnchor="middle"
          fontSize={11.5}
          fontWeight={800}
          fill="#FFFFFF"
          unicodeBidi="isolate"
        >
          {label}
        </text>
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 1: Mobile Phase Prep & Chamber Saturation (Standard B)               */
  /* -------------------------------------------------------------------------- */
  const renderChamberStage = () => {
    const cylFillRatio = Math.min(1, cylinderTotalMl / TLC_CYLINDER_MAX_ML);
    const cylLiquidH = cylFillRatio * 140;
    const chDepthPx = Math.min(72, chamberDepthCm * 48);
    const submergedRisk = chamberDepthCm >= state.originLineCm;
    const cylPos =
      dragItem?.kind === 'cylinder'
        ? { x: dragPos.x, y: dragPos.y, rot: pouringCylinder ? -58 : -12 }
        : { x: 332, y: 205, rot: 0 };

    const wickPos =
      dragItem?.kind === 'wick'
        ? { x: dragPos.x, y: dragPos.y }
        : state.wickInstalled
        ? { x: 468, y: 206 }
        : { x: 546, y: 120 };

    const lidPos =
      dragItem?.kind === 'lid'
        ? { x: dragPos.x, y: dragPos.y }
        : state.lidOnChamber
        ? { x: 468, y: 132 }
        : { x: 468, y: 80 };

    const bottleOverRim =
      dragItem?.kind === 'bottle' && Math.abs(dragPos.x - 332) < 76 && dragPos.y < 248;

    return (
      <g>
        {/* Fume hood enclosure backdrop */}
        <rect x={16} y={16} width={568} height={350} rx={14} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1.5} />
        <rect x={16} y={16} width={568} height={36} rx={14} fill="#1E293B" />
        <rect x={16} y={36} width={568} height={16} fill="#1E293B" />
        <text x={300} y={39} textAnchor="middle" fontSize={13.5} fontWeight={800} fill="#F1F5F9">
          {isAr ? 'خزانة سحب الأبخرة — ' : 'Fume Hood — '}
          <tspan direction="ltr" unicodeBidi="isolate">EtOAc : n-Hexane : AcOH (70:28:2)</tspan>
        </text>

        {/* Shelf & Bench surface */}
        <rect x={28} y={278} width={544} height={78} rx={10} fill="#E2E8F0" stroke="#CBD5E1" strokeWidth={1.2} />
        <rect x={34} y={222} width={250} height={11} rx={4} fill="#CBD5E1" />

        {/* Solvent pouring stream + animated micro-drops from bottle -> graduated cylinder */}
        {activePourSolvent && dragItem?.kind === 'bottle' && (() => {
          const sx = dragPos.x + 28;
          const sy = dragPos.y + 18;
          const ex = 332;
          const ey = 272 - cylLiquidH;
          const isAcid = activePourSolvent === 'acetic_acid';
          return (
            <g pointerEvents="none">
              <path
                d={`M ${sx} ${sy} Q ${(sx + ex) / 2 + 12} ${sy + 26} ${ex} ${ey}`}
                fill="none"
                stroke={TLC_SOLVENTS[activePourSolvent].accent}
                strokeWidth={isAcid ? 4 : 6}
                strokeLinecap="round"
                strokeDasharray={isAcid ? '6 8' : undefined}
                opacity={0.88}
              />
              {[0, 0.33, 0.66].map((offset, idx) => {
                const t = (dropPhase + offset) % 1;
                const cx = (1 - t) * sx + t * ex;
                const cy = (1 - t) * sy + t * ey + Math.sin(t * Math.PI) * 8;
                return (
                  <circle
                    key={`drop-${idx}`}
                    cx={cx}
                    cy={cy}
                    r={isAcid ? 4.2 : 3.4}
                    fill={TLC_SOLVENTS[activePourSolvent].accent}
                    opacity={0.95}
                  />
                );
              })}
            </g>
          );
        })()}

        {/* Pouring stream from cylinder -> developing chamber */}
        {pouringCylinder && (
          <path
            d={`M ${cylPos.x + 24} ${cylPos.y - 36} Q ${468} ${cylPos.y - 20} ${468} ${294 - chDepthPx}`}
            fill="none"
            stroke="#0284C7"
            strokeWidth={6}
            strokeLinecap="round"
            opacity={0.78}
          />
        )}

        {/* Developing Glass Chamber (back wall + wick + solvent pool) */}
        <g>
          <rect x={410} y={132} width={118} height={162} rx={9} fill="#FFFFFF" fillOpacity={0.82} stroke="#475569" strokeWidth={2.6} />
          {/* Saturation vapor mist */}
          {state.lidOnChamber && state.wickInstalled && state.saturationPct > 0 && (
            <rect
              x={414}
              y={136}
              width={110}
              height={154}
              rx={6}
              fill="#38BDF8"
              opacity={0.05 + (state.saturationPct / 100) * 0.16}
            />
          )}
          {/* Filter paper wick (draggable until installed) */}
          <g
            transform={`translate(${wickPos.x}, ${wickPos.y})`}
            style={{ cursor: state.wickInstalled ? 'default' : 'grab' }}
            onPointerDown={(e) => {
              if (!state.wickInstalled) beginDrag(e, { kind: 'wick' }, wickPos.x, wickPos.y);
            }}
          >
            <rect
              x={state.wickInstalled ? -48 : -22}
              y={state.wickInstalled ? -56 : -40}
              width={state.wickInstalled ? 96 : 44}
              height={state.wickInstalled ? 140 : 80}
              rx={4}
              fill="#FEFCE8"
              stroke="#CA8A04"
              strokeWidth={1.6}
              strokeDasharray={state.wickInstalled ? undefined : '4 2'}
              opacity={state.wickInstalled ? 0.72 : 1}
            />
            {!state.wickInstalled && (
              <text x={0} y={53} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#854D0E">
                {isAr ? 'ورقة ترشيح' : 'Wick'}
              </text>
            )}
          </g>

          {/* Solvent pool inside chamber */}
          {chDepthPx > 0 && (
            <>
              <rect
                x={413}
                y={292 - chDepthPx}
                width={112}
                height={chDepthPx}
                rx={2}
                fill={submergedRisk ? '#FB7185' : '#7DD3FC'}
                fillOpacity={0.76}
              />
              <line
                x1={413}
                y1={292 - chDepthPx}
                x2={525}
                y2={292 - chDepthPx}
                stroke={submergedRisk ? '#BE123C' : '#0284C7'}
                strokeWidth={2.2}
              />
            </>
          )}

          {/* Training Mode origin height warning line (1.0 cm) */}
          {state.mode === 'training' && (
            <>
              <line
                x1={408}
                y1={292 - 48}
                x2={530}
                y2={292 - 48}
                stroke="#DC2626"
                strokeWidth={1.4}
                strokeDasharray="4 3"
                opacity={0.85}
              />
              <rect x={364} y={235} width={42} height={17} rx={4} fill="#FEF2F2" stroke="#FECACA" strokeWidth={0.8} />
              <text x={385} y={247} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#DC2626" direction="ltr">
                1.0 cm
              </text>
            </>
          )}

          {/* Chamber front specular shine & CLEAN isolated Bidi readout */}
          <rect x={410} y={132} width={118} height={162} rx={9} fill="none" stroke="#334155" strokeWidth={2.6} />
          <text x={469} y={313} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#0F172A">
            {isAr ? 'حجرة التطوير' : 'Chamber'}
          </text>
          <text
            x={469}
            y={329}
            textAnchor="middle"
            fontSize={12}
            fontWeight={800}
            fill={submergedRisk ? '#BE123C' : '#0369A1'}
            direction="ltr"
            unicodeBidi="isolate"
          >
            {chamberDepthCm.toFixed(2)} cm
          </text>
          {state.lidOnChamber && (
            <text
              x={469}
              y={346}
              textAnchor="middle"
              fontSize={11.5}
              fontWeight={800}
              fill={eluentRatio.missingAceticAcid ? '#B45309' : state.saturationPct >= 95 ? '#047857' : '#0369A1'}
              direction="ltr"
              unicodeBidi="isolate"
            >
              Vapor: {Math.round(state.saturationPct)}%{eluentRatio.missingAceticAcid ? ' !AcOH' : ''}
            </text>
          )}
          {/* Subtle click-to-swirl affordance when sealed */}
          {state.lidOnChamber && state.chamberVolumeMl > 0 && (
            <g
              style={{ cursor: 'pointer' }}
              onClick={(e) => {
                e.stopPropagation();
                onSwirlChamber();
              }}
            >
              <rect x={534} y={248} width={44} height={36} rx={10} fill="#E0F2FE" stroke="#0284C7" strokeWidth={1.3} />
              <text x={556} y={270} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0369A1">
                {isAr ? 'رجّ' : 'Swirl'}
              </text>
            </g>
          )}
        </g>

        {/* Glass Lid (draggable) */}
        <g
          transform={`translate(${lidPos.x}, ${lidPos.y})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, { kind: 'lid' }, lidPos.x, lidPos.y)}
        >
          <rect x={-64} y={-8} width={128} height={15} rx={5} fill="#CBD5E1" fillOpacity={0.94} stroke="#475569" strokeWidth={1.8} />
          <rect x={-16} y={-17} width={32} height={10} rx={4} fill="#94A3B8" stroke="#475569" strokeWidth={1.2} />
          <text x={0} y={-23} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#1E293B">
            {isAr ? 'غطاء زجاجي' : 'Glass lid'}
          </text>
        </g>

        {/* Graduated Cylinder (20 mL, draggable to pour into chamber) */}
        <g
          transform={`translate(${cylPos.x}, ${cylPos.y}) rotate(${cylPos.rot})`}
          style={{ cursor: cylinderTotalMl > 0 ? 'grab' : 'default' }}
          onPointerDown={(e) => {
            if (cylinderTotalMl > 0) beginDrag(e, { kind: 'cylinder' }, cylPos.x, cylPos.y);
          }}
        >
          {/* Glow ring when a bottle is held over the cylinder rim */}
          {bottleOverRim && (
            <ellipse cx={0} cy={-70} rx={34} ry={10} fill="none" stroke="#0284C7" strokeWidth={3} strokeDasharray="5 3" opacity={0.9} />
          )}
          <rect x={-24} y={-70} width={48} height={146} rx={5} fill="#FFFFFF" fillOpacity={0.9} stroke="#334155" strokeWidth={2.2} />
          <rect x={-34} y={76} width={68} height={11} rx={4} fill="#94A3B8" stroke="#334155" strokeWidth={1.5} />
          {/* Liquid fill */}
          {cylLiquidH > 0 && (
            <>
              <rect
                x={-22}
                y={74 - cylLiquidH}
                width={44}
                height={cylLiquidH}
                fill={eluentRatio.missingAceticAcid ? '#FDE68A' : '#7DD3FC'}
                fillOpacity={0.82}
              />
              <line x1={-22} y1={74 - cylLiquidH} x2={22} y2={74 - cylLiquidH} stroke="#0284C7" strokeWidth={2.2} />
            </>
          )}
          {/* Training target meniscus line at 10.0 mL — rendered BELOW pill label so it NEVER crosses "10"! */}
          {state.mode === 'training' && (
            <line
              x1={-28}
              y1={74 - (TLC_MOBILE_PHASE_TARGET_ML / TLC_CYLINDER_MAX_ML) * 140}
              x2={28}
              y2={74 - (TLC_MOBILE_PHASE_TARGET_ML / TLC_CYLINDER_MAX_ML) * 140}
              stroke="#059669"
              strokeWidth={2.2}
              strokeDasharray="4 2"
            />
          )}
          {/* Graduation ticks (5, 10, 15, 20 mL) with crisp white pill halo on 10 */}
          {[5, 10, 15, 20].map((ml) => {
            const ty = 74 - (ml / TLC_CYLINDER_MAX_ML) * 140;
            return (
              <g key={ml}>
                <line x1={-22} y1={ty} x2={ml === 10 ? -6 : -11} y2={ty} stroke="#1E293B" strokeWidth={1.4} />
                <rect
                  x={ml === 10 ? 0 : 1}
                  y={ty - 7}
                  width={20}
                  height={13}
                  rx={3}
                  fill="#FFFFFF"
                  fillOpacity={0.94}
                />
                <text
                  x={19}
                  y={ty + 3.5}
                  textAnchor="end"
                  fontSize={10.5}
                  fontWeight={900}
                  fill={ml === 10 && state.mode === 'training' ? '#047857' : '#0F172A'}
                  direction="ltr"
                >
                  {ml}
                </text>
              </g>
            );
          })}
        </g>
        <text x={332} y={316} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#0F172A" direction="ltr" unicodeBidi="isolate">
          {cylinderTotalMl.toFixed(1)}
          {state.mode === 'training' ? ' / 10.0 mL' : ' mL'}
        </text>
        <text x={332} y={334} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#334155">
          {isAr ? 'أسطوانة مدرجة' : 'Grad. cylinder'}
        </text>

        {/* 3 Tilt-and-Pour Reagent Bottles (Enlarged & crisp labels) */}
        {(['ethyl_acetate', 'n_hexane', 'acetic_acid'] as TlcSolventId[]).map((sid) => {
          const spec = TLC_SOLVENTS[sid];
          const home = BOTTLE_HOMES[sid];
          const isDraggingThis = dragItem?.kind === 'bottle' && dragItem.solventId === sid;
          const bx = isDraggingThis ? dragPos.x : home.x;
          const by = isDraggingThis ? dragPos.y : home.y;
          const rot = isDraggingThis && activePourSolvent === sid ? 62 : 0;
          const capped = state.bottleCapped[sid] && !isDraggingThis;
          const vol = state.cylinderVolumesMl[sid];
          const complete = state.mode === 'training' && Math.round(vol * 100) >= Math.round(spec.targetMl * 100);
          const isPulsing = pourPulseSolvent === sid;

          return (
            <g
              key={sid}
              transform={`translate(${bx}, ${by}) rotate(${rot})`}
              style={{ cursor: 'grab' }}
              data-testid={`tlc-bottle-${sid}`}
              onPointerDown={(e) => beginDrag(e, { kind: 'bottle', solventId: sid }, bx, by)}
            >
              {/* Gentle completion check pulse */}
              {isPulsing && (
                <rect x={-35} y={-30} width={70} height={100} rx={12} fill="none" stroke="#10B981" strokeWidth={3.5} opacity={0.85} />
              )}
              {/* Generous invisible hit pad for easy touch dragging */}
              <rect x={-34} y={-54} width={68} height={122} fill="transparent" />
              {/* Bottle body */}
              <rect
                x={-30}
                y={-22}
                width={60}
                height={86}
                rx={9}
                fill="#FFFFFF"
                stroke={complete ? '#059669' : '#334155'}
                strokeWidth={complete ? 2.5 : 2.1}
              />
              <rect x={-27} y={6} width={54} height={55} rx={6} fill={spec.color} opacity={0.88} />
              <rect x={-12} y={-40} width={24} height={20} rx={4} fill="#E2E8F0" stroke="#334155" strokeWidth={1.8} />
              {/* Cap (drag anywhere on bottle or cap directly without blocking!) */}
              {capped && (
                <rect
                  x={-15}
                  y={-51}
                  width={30}
                  height={13}
                  rx={4}
                  fill={spec.accent}
                  stroke="#0F172A"
                  strokeWidth={1.2}
                />
              )}
              {/* Done checkmark badge */}
              {complete && (
                <g>
                  <circle cx={22} cy={-16} r={9} fill="#059669" stroke="#FFFFFF" strokeWidth={1.5} />
                  <text x={22} y={-12} textAnchor="middle" fontSize={10} fontWeight={900} fill="#FFFFFF">✓</text>
                </g>
              )}
              <text x={0} y={28} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#0F172A" direction="ltr" unicodeBidi="isolate">
                {spec.shortLabel}
              </text>
              <text x={0} y={46} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#1E293B" direction="ltr" unicodeBidi="isolate">
                {vol.toFixed(sid === 'acetic_acid' ? 2 : 1)}
                {state.mode === 'training' ? `/${spec.targetMl}` : ''}
              </text>
              <text x={0} y={58} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#475569" direction="ltr">
                mL
              </text>
            </g>
          );
        })}

        {/* Training Mode Ghost Cues */}
        {state.cylinderVolumesMl.ethyl_acetate < 6.8 &&
          renderGhostCue(80, 118, 316, 128, isAr ? 'اسكب 7.0 mL' : 'Pour 7.0 mL')}
        {state.cylinderVolumesMl.ethyl_acetate >= 6.8 &&
          state.cylinderVolumesMl.n_hexane < 2.6 &&
          renderGhostCue(162, 118, 318, 128, isAr ? 'اسكب 2.8 mL' : 'Pour 2.8 mL')}
        {state.cylinderVolumesMl.ethyl_acetate >= 6.8 &&
          state.cylinderVolumesMl.n_hexane >= 2.6 &&
          state.cylinderVolumesMl.acetic_acid < 0.19 &&
          renderGhostCue(242, 124, 322, 128, isAr ? 'أضف 0.2 mL' : 'Add 0.2 mL')}
        {cylinderTotalMl >= 9.9 &&
          state.chamberVolumeMl < 5.0 &&
          renderGhostCue(332, 145, 456, 136, isAr ? 'اسكب بالحجرة' : 'Pour to chamber')}
        {state.chamberVolumeMl >= 5.0 &&
          !state.wickInstalled &&
          renderGhostCue(546, 120, 476, 185, isAr ? 'ثبّت الورقة' : 'Install wick')}
        {state.wickInstalled &&
          !state.lidOnChamber &&
          renderGhostCue(468, 72, 468, 130, isAr ? 'أغلق الغطاء' : 'Seal lid')}
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 2: Portrait Plate Handling, Live Baseline Drawing & Drag Spotting    */
  /* -------------------------------------------------------------------------- */
  const renderSpotStage = () => {
    const px = S2_PLATE.x;
    const py = S2_PLATE.y;
    const pw = S2_PLATE.w;
    const ph = S2_PLATE.h;
    const originY = py + ph - state.originLineCm * S2_PX_PER_CM_Y;
    const isTraining = state.mode === 'training';
    const loadedVial = state.capillaryLoadedVial;
    const loadedColor = loadedVial ? S2_VIAL_POSITIONS[loadedVial].color : null;
    const isCapDragging = dragItem?.kind === 'capillary';
    const isWriterDragging = dragItem?.kind === 'origin_writer';
    const isPlateDragging = dragItem?.kind === 'plate_to_mat';

    // Determine liquid tip color & fill ratio during live wicking or loaded dock
    const activeWickColor = wickVialHover
      ? S2_VIAL_POSITIONS[wickVialHover.vialId].color
      : loadedColor;
    const activeWickRatio = wickVialHover
      ? wickVialHover.pct / 100
      : loadedVial
      ? 1
      : 0;

    // Neutral styling in Exam Mode so NO tool card hints at the right answer
    const toolCardStyle = (selected: boolean) => {
      if (selected) {
        return isTraining
          ? { fill: '#E0F2FE', stroke: '#0284C7', sw: 2 }
          : { fill: '#E2E8F0', stroke: '#334155', sw: 2 };
      }
      return { fill: '#FFFFFF', stroke: '#CBD5E1', sw: 1.4 };
    };

    const drawYCm = liveDraw
      ? Math.max(0.4, Math.min(2.6, (py + ph - liveDraw.y) / S2_PX_PER_CM_Y))
      : state.originLineCm;
    const writerColor = state.writingTool === 'ink_pen' ? '#2563EB' : '#475569';

    return (
      <g>
        <defs>
          {/* Subtle matte-white silica grain texture */}
          <pattern id="tlc-silica-grain" width="10" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill="#FCFCFD" />
            <circle cx="2" cy="3" r="0.55" fill="#E2E8F0" />
            <circle cx="7" cy="2" r="0.45" fill="#E2E8F0" />
            <circle cx="5" cy="8" r="0.5" fill="#CBD5E1" opacity="0.55" />
            <circle cx="9" cy="6" r="0.4" fill="#E2E8F0" />
          </pattern>
          <filter id="tlc-lift-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.22" />
          </filter>
          <radialGradient id="tlc-wet-sheen">
            <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.34" />
            <stop offset="68%" stopColor="#CBD5E1" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#64748B" stopOpacity="0.06" />
          </radialGradient>
        </defs>

        {/* LAYER 1: Outer bench & mat */}
        <rect x={12} y={12} width={416} height={460} rx={14} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth={1.4} />

        {/* Top 4 Tool Cards (Handling pair | Writing pair — neutral in Exam Mode!) */}
        <g>
          {/* Tweezers */}
          {(() => {
            const st = toolCardStyle(state.handlingTool === 'tweezers');
            return (
              <g
                data-testid="tlc-tool-tweezers"
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectHandlingTool('tweezers')}
              >
                <rect x={20} y={20} width={72} height={48} rx={10} fill={st.fill} stroke={st.stroke} strokeWidth={st.sw} />
                <g transform="translate(56, 37)" stroke="#334155" strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M -9 -6 L 8 4 M -9 6 L 8 4" />
                  <circle cx={-9} cy={0} r={1.8} fill="#64748B" stroke="none" />
                </g>
                <text x={56} y={59} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0F172A">
                  {isAr ? 'ملقط' : 'Tweezers'}
                </text>
              </g>
            );
          })()}

          {/* Bare Hand */}
          {(() => {
            const st = toolCardStyle(state.handlingTool === 'bare_hand');
            return (
              <g
                data-testid="tlc-tool-bare-hand"
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectHandlingTool('bare_hand')}
              >
                <rect x={97} y={20} width={72} height={48} rx={10} fill={st.fill} stroke={st.stroke} strokeWidth={st.sw} />
                <g transform="translate(133, 36)" fill="#F1C6A7" stroke="#64748B" strokeWidth={1.1}>
                  <rect x={-6} y={-2} width={12} height={9} rx={3.5} />
                  <line x1={-4.5} y1={-2} x2={-4.5} y2={-7} stroke="#64748B" strokeWidth={2.2} strokeLinecap="round" />
                  <line x1={-1.5} y1={-2} x2={-1.5} y2={-8.5} stroke="#64748B" strokeWidth={2.2} strokeLinecap="round" />
                  <line x1={1.5} y1={-2} x2={1.5} y2={-8} stroke="#64748B" strokeWidth={2.2} strokeLinecap="round" />
                  <line x1={4.5} y1={-2} x2={4.5} y2={-6.5} stroke="#64748B" strokeWidth={2.2} strokeLinecap="round" />
                </g>
                <text x={133} y={59} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0F172A">
                  {isAr ? 'يد عارية' : 'Bare hand'}
                </text>
              </g>
            );
          })()}

          {/* Divider between handling and writing pairs */}
          <line x1={174} y1={28} x2={174} y2={60} stroke="#CBD5E1" strokeWidth={1.2} />

          {/* Graphite Pencil */}
          {(() => {
            const st = toolCardStyle(state.writingTool === 'pencil');
            return (
              <g
                data-testid="tlc-tool-pencil"
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectWritingTool('pencil')}
              >
                <rect x={179} y={20} width={72} height={48} rx={10} fill={st.fill} stroke={st.stroke} strokeWidth={st.sw} />
                <g transform="translate(215, 36) rotate(-25)">
                  <rect x={-10} y={-2.8} width={16} height={5.6} rx={1} fill="#F59E0B" stroke="#78350F" strokeWidth={0.9} />
                  <polygon points="6,-2.8 11,0 6,2.8" fill="#FDE68A" stroke="#78350F" strokeWidth={0.8} />
                  <polygon points="9.4,-1 11,0 9.4,1" fill="#334155" />
                  <rect x={-13} y={-2.8} width={3} height={5.6} rx={1} fill="#F472B6" stroke="#78350F" strokeWidth={0.8} />
                </g>
                <text x={215} y={59} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0F172A">
                  {isAr ? 'رصاص' : 'Pencil'}
                </text>
              </g>
            );
          })()}

          {/* Ballpoint Ink Pen */}
          {(() => {
            const st = toolCardStyle(state.writingTool === 'ink_pen');
            return (
              <g
                data-testid="tlc-tool-ink-pen"
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectWritingTool('ink_pen')}
              >
                <rect x={256} y={20} width={70} height={48} rx={10} fill={st.fill} stroke={st.stroke} strokeWidth={st.sw} />
                <g transform="translate(291, 36) rotate(-25)">
                  <rect x={-11} y={-2.6} width={18} height={5.2} rx={2} fill="#1D4ED8" stroke="#1E3A8A" strokeWidth={0.9} />
                  <polygon points="7,-2.4 11.5,0 7,2.4" fill="#CBD5E1" stroke="#334155" strokeWidth={0.8} />
                  <line x1={-8} y1={-4.1} x2={-1} y2={-4.1} stroke="#93C5FD" strokeWidth={1.3} strokeLinecap="round" />
                </g>
                <text x={291} y={59} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0F172A">
                  {isAr ? 'قلم حبر' : 'Ink pen'}
                </text>
              </g>
            );
          })()}
        </g>

        {/* Central Spotting Mat */}
        <rect x={20} y={76} width={306} height={298} rx={12} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1.2} />

        {/* LAYER 2: TLC Plate (Portrait 3:4!) */}
        {!state.plateOnMat ? (
          <g>
            {/* Dashed landing mat slot */}
            <rect
              x={px}
              y={py}
              width={pw}
              height={ph}
              rx={5}
              fill={plateMatHover ? '#E0F2FE' : '#F1F5F9'}
              stroke={plateMatHover ? '#0284C7' : '#94A3B8'}
              strokeWidth={plateMatHover ? 2.4 : 1.6}
              strokeDasharray="6 4"
            />
            <text x={px + pw / 2} y={py + ph / 2 - 22} textAnchor="middle" fontSize={11} fontWeight={700} fill="#64748B">
              {isAr ? 'ضع الصفيحة هنا' : 'Place plate here'}
            </text>

            {/* Draggable Silica Plate card (with tweezers/bare-hand grab) */}
            {!isPlateDragging && (
              <g
                data-testid="tlc-draggable-plate"
                transform={`translate(${px + pw / 2}, ${py + ph / 2 + 28}) rotate(-3)`}
                style={{ cursor: 'grab' }}
                filter="url(#tlc-lift-shadow)"
                onPointerDown={(e) =>
                  beginDrag(e, { kind: 'plate_to_mat' }, px + pw / 2, py + ph / 2 + 28)
                }
                onClick={() => onPlacePlateOnMat(state.handlingTool === 'bare_hand', 4.2, 5.2)}
              >
                <rect x={-72} y={-44} width={144} height={88} rx={5} fill="url(#tlc-silica-grain)" stroke="#475569" strokeWidth={2} />
                <text x={0} y={-6} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#0F172A" direction="ltr" unicodeBidi="isolate">
                  Silica 60 F₂₅₄
                </text>
                <text x={0} y={14} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0369A1">
                  {isAr
                    ? state.handlingTool === 'tweezers'
                      ? 'اسحب بالملقط للبساط'
                      : 'اسحب باليد للبساط'
                    : state.handlingTool === 'tweezers'
                    ? 'Drag with tweezers'
                    : 'Drag with bare hand'}
                </text>
              </g>
            )}
          </g>
        ) : (
          <g>
            {/* Subtle aluminum backing plate shadow */}
            <rect x={px + 2} y={py + 3} width={pw} height={ph} rx={3} fill="#94A3B8" opacity={0.28} />
            {/* Matte-white Silica Gel 60 F₂₅₄ Plate (ZERO asymmetric yellow band!) */}
            <rect x={px} y={py} width={pw} height={ph} rx={3} fill="url(#tlc-silica-grain)" stroke="#64748B" strokeWidth={1.8} />

            {/* Subtle top plate code */}
            <text
              x={px + pw / 2}
              y={py + 16}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={700}
              fill="#94A3B8"
              direction="ltr"
              unicodeBidi="isolate"
            >
              Silica 60 F₂₅₄ · 8.4 × 10 cm
            </text>

            {/* Training-only ultra-subtle symmetrical 1.0 cm edge margin hairlines & initial baseline zone */}
            {isTraining && (
              <g pointerEvents="none">
                <line
                  x1={px + (1.0 / 8.4) * pw}
                  y1={py + 22}
                  x2={px + (1.0 / 8.4) * pw}
                  y2={py + ph - 6}
                  stroke="#94A3B8"
                  strokeWidth={0.9}
                  strokeDasharray="3 4"
                  opacity={0.45}
                />
                <line
                  x1={px + pw - (1.0 / 8.4) * pw}
                  y1={py + 22}
                  x2={px + pw - (1.0 / 8.4) * pw}
                  y2={py + ph - 6}
                  stroke="#94A3B8"
                  strokeWidth={0.9}
                  strokeDasharray="3 4"
                  opacity={0.45}
                />
                {!state.originLineDrawn && (
                  <>
                    <rect
                      x={px + 3}
                      y={py + ph - TLC_ORIGIN_MAX_CM * S2_PX_PER_CM_Y}
                      width={pw - 6}
                      height={(TLC_ORIGIN_MAX_CM - TLC_ORIGIN_MIN_CM) * S2_PX_PER_CM_Y}
                      fill="#10B981"
                      opacity={0.14}
                    />
                    <text
                      x={px + pw / 2}
                      y={py + ph - 1.2 * S2_PX_PER_CM_Y + 3}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight={800}
                      fill="#047857"
                      direction="ltr"
                      unicodeBidi="isolate"
                    >
                      1.0–1.5 cm
                    </text>
                  </>
                )}
              </g>
            )}

            {/* LAYER 3: Drawn baseline & live drawing stroke */}
            {state.originLineDrawn && !liveDraw && (
              <line
                data-testid="tlc-drawn-baseline"
                x1={px + 8}
                y1={originY}
                x2={px + pw - 8}
                y2={originY}
                stroke={state.usedInkPen ? '#2563EB' : '#475569'}
                strokeWidth={state.usedInkPen ? 2.0 : 1.35}
                strokeLinecap="round"
              />
            )}

            {liveDraw && (
              <g pointerEvents="none">
                <line
                  x1={liveDraw.x1}
                  y1={liveDraw.y}
                  x2={liveDraw.x2}
                  y2={liveDraw.y}
                  stroke={writerColor}
                  strokeWidth={state.writingTool === 'ink_pen' ? 2.2 : 1.6}
                  strokeLinecap="round"
                />
                {isTraining && (
                  <g>
                    <rect x={px + pw - 52} y={liveDraw.y - 22} width={48} height={16} rx={5} fill="#0F172A" />
                    <text
                      x={px + pw - 28}
                      y={liveDraw.y - 10.5}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight={800}
                      fill={drawYCm >= 1.0 && drawYCm <= 1.5 ? '#6EE7B7' : '#FCA5A5'}
                      direction="ltr"
                      unicodeBidi="isolate"
                    >
                      {drawYCm.toFixed(1)} cm
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* Subtle origin baseline height ruler tag (Training only, once drawn) */}
            {isTraining && state.originLineDrawn && (
              <text
                x={px + pw + 4}
                y={originY + 3.5}
                textAnchor="start"
                fontSize={9}
                fontWeight={800}
                fill={state.originLineCm >= 1.0 && state.originLineCm <= 1.5 ? '#047857' : '#DC2626'}
                direction="ltr"
                unicodeBidi="isolate"
              >
                {state.originLineCm.toFixed(1)} cm
              </text>
            )}

            {/* Tiny re-draw / undo baseline icon before spotting */}
            {state.originLineDrawn && state.spots.length === 0 && onUndoOriginLine && (
              <g
                data-testid="tlc-undo-baseline"
                transform={`translate(${px + pw + 18}, ${py + 18})`}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onUndoOriginLine();
                }}
              >
                <circle cx={0} cy={0} r={11} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={1.2} />
                <text x={0} y={4} textAnchor="middle" fontSize={12} fontWeight={800} fill="#334155">
                  ↺
                </text>
              </g>
            )}

            {/* Direct-on-plate drawing hit surface so learners can draw right across the lower silica! */}
            {(!state.originLineDrawn || state.spots.length === 0) && (
              <rect
                x={px}
                y={py + ph - 2.65 * S2_PX_PER_CM_Y}
                width={pw}
                height={2.65 * S2_PX_PER_CM_Y}
                fill="transparent"
                style={{ cursor: isWriterDragging ? 'crosshair' : 'crosshair' }}
                onPointerDown={(e) => {
                  // Only hijack for drawing when NOT holding a loaded capillary
                  if (!state.capillaryLoadedVial && !isCapDragging) {
                    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
                    const startLine = { x1: pt.x, x2: pt.x, y: pt.y };
                    liveDrawRef.current = startLine;
                    setLiveDraw(startLine);
                    beginDrag(e, { kind: 'origin_writer' }, pt.x, pt.y);
                  }
                }}
              />
            )}

            {/* LAYER 4: Lane ticks & authentic colorless visible-light spots */}
            {state.originLineDrawn &&
              TLC_LANES.map((lane) => {
                const lx = px + (lane.xCm / 8.4) * pw;
                const spot = state.spots.find((s) => s.laneId === lane.id);
                const isHoldingThis = holdingSpotLane === lane.id;
                const isDragHoverThis = capOverLane?.laneId === lane.id && isCapDragging;
                const activeHold = isHoldingThis ? holdElapsedMs : isDragHoverThis ? capPlateHoldMs : 0;
                const liveRadius = isHoldingThis
                  ? Math.min(11, 3.2 + holdElapsedMs / 100)
                  : spot
                  ? spot.overloaded
                    ? 7.2
                    : 3.8
                  : 0;
                const geom = spot ? checkSpotGeometry(spot.xCm, state.spots, lane.id) : null;
                return (
                  <g
                    key={lane.id}
                    data-testid={`tlc-lane-${lane.id}`}
                    style={{ cursor: 'crosshair' }}
                    onPointerDown={(e) => handleLaneTickDown(e, lane.id, lane.xCm)}
                  >
                    {/* Crisp short pencil tick */}
                    <line x1={lx} y1={originY - 4} x2={lx} y2={originY + 4} stroke="#475569" strokeWidth={1.1} />
                    {/* Generous touch target around tick */}
                    <circle cx={lx} cy={originY} r={14} fill="transparent" />

                    {/* Training-only subtle alignment ring when dragging loaded capillary over tick */}
                    {isTraining && isDragHoverThis && (
                      <circle
                        cx={lx}
                        cy={originY}
                        r={activeHold > 720 ? 12 : 9.5}
                        fill="none"
                        stroke={activeHold > 720 ? '#DC2626' : '#0284C7'}
                        strokeWidth={1.5}
                        strokeDasharray="2.5 2"
                        pointerEvents="none"
                      />
                    )}

                    {/* Authentic colorless wet-solvent sheen / faint dried silica spot */}
                    {(spot || isHoldingThis) && (
                      <circle
                        cx={lx}
                        cy={originY}
                        r={liveRadius}
                        fill="url(#tlc-wet-sheen)"
                        stroke={
                          isHoldingThis
                            ? '#64748B'
                            : isTraining
                            ? '#64748B'
                            : '#94A3B8'
                        }
                        strokeWidth={isHoldingThis ? 1.1 : isTraining ? 0.9 : 0.65}
                        strokeDasharray={spot && !isHoldingThis && isTraining ? '1.8 1.5' : undefined}
                        opacity={isHoldingThis ? 0.92 : isTraining ? 0.72 : 0.28}
                      />
                    )}

                    {/* Subtle lane label & Training-only tiny done check */}
                    <text
                      x={lx}
                      y={py + ph - 6}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={800}
                      fill="#334155"
                      direction="ltr"
                      unicodeBidi="isolate"
                    >
                      {lane.label}
                    </text>
                    {isTraining && spot && (
                      <text
                        x={lx}
                        y={py + ph - 17}
                        textAnchor="middle"
                        fontSize={8.5}
                        fontWeight={900}
                        fill="#059669"
                      >
                        ✓
                      </text>
                    )}
                    {isTraining && geom?.nearEdge && (
                      <text x={lx} y={originY - 11} textAnchor="middle" fontSize={10} fontWeight={900} fill="#DC2626">
                        !
                      </text>
                    )}
                  </g>
                );
              })}

            {/* Brief wet-solvent drying ripple ring (`spot-dry-spot`) */}
            {evapPuff && (
              <circle
                key={evapPuff.key}
                cx={evapPuff.x}
                cy={evapPuff.y}
                r={evapPuff.r}
                fill="url(#tlc-wet-sheen)"
                stroke="#64748B"
                strokeWidth={1.0}
                opacity={0.7}
                pointerEvents="none"
              >
                <animate
                  attributeName="r"
                  from={evapPuff.r * 0.6}
                  to={evapPuff.r * 1.35}
                  dur="1.3s"
                  fill="freeze"
                />
                <animate
                  attributeName="opacity"
                  from="0.82"
                  to="0"
                  dur="1.35s"
                  fill="freeze"
                />
              </circle>
            )}

            {/* Physical draggable Pencil / Ink Pen resting cleanly beside plate */}
            {!isWriterDragging && (
              <g
                data-testid="tlc-draggable-writer"
                transform={`translate(${S2_WRITER_HOME.x}, ${S2_WRITER_HOME.y})`}
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
                  beginDrag(e, { kind: 'origin_writer' }, pt.x, pt.y);
                }}
              >
                {/* Generous finger hit pad */}
                <rect x={-18} y={-44} width={36} height={86} fill="transparent" />
                {state.writingTool === 'pencil' ? (
                  <g transform="rotate(-12)">
                    <rect x={-5.5} y={-32} width={11} height={46} rx={1.5} fill="#F59E0B" stroke="#78350F" strokeWidth={1.1} />
                    <rect x={-5.5} y={-38} width={11} height={7} rx={1.5} fill="#F472B6" stroke="#78350F" strokeWidth={1} />
                    <rect x={-5.5} y={-32} width={11} height={4} fill="#CBD5E1" stroke="#475569" strokeWidth={0.8} />
                    <polygon points="-5.5,14 5.5,14 0,28" fill="#FDE68A" stroke="#78350F" strokeWidth={1} />
                    <polygon points="-2.1,22 2.1,22 0,28" fill="#334155" />
                  </g>
                ) : (
                  <g transform="rotate(-12)">
                    <rect x={-5} y={-34} width={10} height={50} rx={3} fill="#1D4ED8" stroke="#1E3A8A" strokeWidth={1.1} />
                    <line x1={-7.5} y1={-26} x2={-7.5} y2={-6} stroke="#93C5FD" strokeWidth={2} strokeLinecap="round" />
                    <polygon points="-4.8,16 4.8,16 0,28" fill="#CBD5E1" stroke="#334155" strokeWidth={1} />
                    <circle cx={0} cy={27.5} r={1.3} fill="#1E3A8A" />
                  </g>
                )}
              </g>
            )}
          </g>
        )}

        {/* LAYER 5: Unified Right-Side Fresh Capillary Rack (ZERO duplicate EMPTY box!) */}
        <g data-testid="tlc-capillary-station">
          <rect x={334} y={20} width={86} height={200} rx={12} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.5} />
          <text
            x={377}
            y={37}
            textAnchor="middle"
            fontSize={9.8}
            fontWeight={800}
            fill="#0F172A"
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {isAr ? 'أنابيب شعرية' : 'Fresh glass'}
          </text>
          <text
            x={377}
            y={49}
            textAnchor="middle"
            fontSize={9.8}
            fontWeight={800}
            fill="#0F172A"
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {isAr ? 'جديدة' : 'capillaries'}
          </text>

          {/* Draggable Fresh Glass Capillary Rack */}
          <g
            data-testid="tlc-fresh-cap-rack"
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => {
              capPickedFreshRef.current = true;
              setCapDragOrigin('fresh');
              beginDrag(e, { kind: 'capillary' }, S2_RACK_CENTER.x, S2_RACK_CENTER.y);
            }}
            onClick={() => onPickFreshCapillary()}
          >
            <rect
              x={344}
              y={57}
              width={66}
              height={76}
              rx={9}
              fill={state.capillaryFresh ? '#ECFDF5' : '#F1F5F9'}
              stroke={state.capillaryFresh ? '#059669' : '#94A3B8'}
              strokeWidth={1.6}
            />
            {[358, 370, 382, 394].map((cx) => (
              <g key={cx}>
                <line x1={cx} y1={66} x2={cx} y2={122} stroke="#94A3B8" strokeWidth={3.8} strokeLinecap="round" opacity={0.45} />
                <line x1={cx - 0.8} y1={66} x2={cx - 0.8} y2={122} stroke="#FFFFFF" strokeWidth={1.1} strokeLinecap="round" />
                <line x1={cx} y1={66} x2={cx} y2={122} stroke="#475569" strokeWidth={0.9} strokeLinecap="round" />
              </g>
            ))}
          </g>

          {/* Single Unified Loaded Status (properly RTL-isolated colon!) */}
          <line x1={344} y1={143} x2={410} y2={143} stroke="#E2E8F0" strokeWidth={1} />
          <text
            x={377}
            y={158}
            textAnchor="middle"
            fontSize={10}
            fontWeight={800}
            fill="#475569"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr ? 'المحمّل:' : 'Loaded:'}
          </text>

          {/* Active capillary docked inside station (draggable directly to vial or plate!) */}
          {!isCapDragging && (
            <g
              data-testid="tlc-active-capillary"
              transform={`translate(${S2_ACTIVE_CAP_HOME.x}, ${S2_ACTIVE_CAP_HOME.y})`}
              style={{ cursor: 'grab' }}
              onPointerDown={(e) => {
                capPickedFreshRef.current = false;
                setCapDragOrigin('active');
                beginDrag(e, { kind: 'capillary' }, S2_ACTIVE_CAP_HOME.x, S2_ACTIVE_CAP_HOME.y);
              }}
            >
              <rect
                x={-34}
                y={-13}
                width={68}
                height={42}
                rx={9}
                fill={
                  loadedVial
                    ? '#F8FAFC'
                    : state.capillaryFresh
                    ? '#ECFDF5'
                    : '#F1F5F9'
                }
                stroke={
                  loadedVial && loadedColor
                    ? loadedColor
                    : state.capillaryFresh
                    ? '#059669'
                    : '#CBD5E1'
                }
                strokeWidth={1.8}
              />
              {/* Tiny visual capillary with colored liquid tip when loaded */}
              <g transform="translate(-18, 8)">
                <line x1={0} y1={-12} x2={0} y2={12} stroke="#475569" strokeWidth={2.8} strokeLinecap="round" />
                <line x1={-0.6} y1={-12} x2={-0.6} y2={12} stroke="#E2E8F0" strokeWidth={1.1} strokeLinecap="round" />
                {loadedColor && (
                  <line x1={0} y1={2} x2={0} y2={12} stroke={loadedColor} strokeWidth={2.4} strokeLinecap="round" />
                )}
              </g>
              <text
                x={8}
                y={12}
                textAnchor="middle"
                fontSize={loadedVial ? 12.5 : 10.5}
                fontWeight={900}
                fill={
                  loadedVial && loadedColor
                    ? loadedColor
                    : state.capillaryFresh
                    ? '#047857'
                    : '#64748B'
                }
                direction={loadedVial ? 'ltr' : isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {loadedVial
                  ? loadedVial
                  : state.capillaryFresh
                  ? isAr
                    ? 'جاهز'
                    : 'Ready'
                  : isAr
                  ? 'فارغ'
                  : 'Empty'}
              </text>
            </g>
          )}
        </g>

        {/* Glass Waste Bin (lid tilts open on hover + clink flash on drop!) */}
        <g
          data-testid="tlc-waste-bin"
          style={{ cursor: 'pointer' }}
          onClick={() => {
            onDiscardCapillary();
            setBinFlash(Date.now());
          }}
        >
          <rect
            x={S2_BIN_RECT.x}
            y={S2_BIN_RECT.y}
            width={S2_BIN_RECT.w}
            height={S2_BIN_RECT.h}
            rx={12}
            fill={binHover ? '#FEE2E2' : '#FEF2F2'}
            stroke="#DC2626"
            strokeWidth={binHover ? 2.6 : 1.7}
          />
          {binFlash > 0 && (
            <circle
              key={binFlash}
              cx={S2_BIN_RECT.x + S2_BIN_RECT.w / 2}
              cy={S2_BIN_RECT.y + 62}
              r={10}
              fill="none"
              stroke="#DC2626"
              strokeWidth={2}
              pointerEvents="none"
            >
              <animate attributeName="r" from="10" to="34" dur="0.45s" fill="freeze" />
              <animate attributeName="opacity" from="0.9" to="0" dur="0.45s" fill="freeze" />
            </circle>
          )}
          {/* Waste bin body */}
          <path
            d="M 357 278 L 397 278 L 393 332 Q 393 338 387 338 L 367 338 Q 361 338 361 332 Z"
            fill="#FCA5A5"
            stroke="#991B1B"
            strokeWidth={1.8}
          />
          <line x1={369} y1={288} x2={369} y2={328} stroke="#B91C1C" strokeWidth={1.4} strokeLinecap="round" opacity={0.65} />
          <line x1={377} y1={288} x2={377} y2={328} stroke="#B91C1C" strokeWidth={1.4} strokeLinecap="round" opacity={0.65} />
          <line x1={385} y1={288} x2={385} y2={328} stroke="#B91C1C" strokeWidth={1.4} strokeLinecap="round" opacity={0.65} />
          {/* Tilting hinged lid */}
          <g transform={`translate(355, 276) rotate(${binHover ? -28 : 0})`}>
            <rect x={-1} y={-8} width={46} height={8} rx={3} fill="#DC2626" stroke="#7F1D1D" strokeWidth={1.2} />
            <rect x={15} y={-13} width={14} height={5} rx={2} fill="#991B1B" />
          </g>
          <text x={377} y={358} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#991B1B">
            {isAr ? 'سلة الزجاج' : 'Glass bin'}
          </text>
        </g>

        {/* LAYER 6: Bottom Tall Realistic Glass Sample Vials (6 generous touch targets!) */}
        <rect x={18} y={382} width={404} height={84} rx={12} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1.3} />
        {(Object.keys(S2_VIAL_POSITIONS) as TlcVialId[]).map((vid) => {
          const vp = S2_VIAL_POSITIONS[vid];
          const isLoaded = loadedVial === vid;
          const isWicking = wickVialHover?.vialId === vid;
          return (
            <g
              key={vid}
              data-testid={`tlc-vial-${vid}`}
              style={{ cursor: 'pointer' }}
              onClick={() => onDipCapillary(vid)}
            >
              {/* Soft pulse halo when capillary dips over vial */}
              {(isWicking || isLoaded) && (
                <rect
                  x={vp.x - 24}
                  y={vp.y - 43}
                  width={48}
                  height={72}
                  rx={10}
                  fill="none"
                  stroke={vp.color}
                  strokeWidth={isWicking ? 2.8 : 2}
                  opacity={isWicking ? 0.9 : 0.55}
                />
              )}
              {/* Generous invisible >=44px hit pad */}
              <rect x={vp.x - 27} y={vp.y - 46} width={54} height={78} fill="transparent" />
              {/* Colored screw cap */}
              <rect x={vp.x - 11} y={vp.y - 39} width={22} height={10} rx={2.5} fill={vp.color} stroke="#0F172A" strokeWidth={0.9} />
              {/* Neck */}
              <rect x={vp.x - 8} y={vp.y - 29} width={16} height={6} fill="#F1F5F9" stroke="#475569" strokeWidth={1} />
              {/* Clear borosilicate glass body */}
              <rect
                x={vp.x - 19}
                y={vp.y - 23}
                width={38}
                height={50}
                rx={6}
                fill="#FFFFFF"
                stroke="#475569"
                strokeWidth={1.5}
              />
              {/* Translucent liquid fill + curved meniscus */}
              <rect
                x={vp.x - 17}
                y={vp.y + 4}
                width={34}
                height={21}
                rx={4}
                fill={vp.liquidTint}
                opacity={0.78}
              />
              <path
                d={`M ${vp.x - 17} ${vp.y + 4} Q ${vp.x} ${vp.y + 7} ${vp.x + 17} ${vp.y + 4}`}
                fill="none"
                stroke={vp.color}
                strokeWidth={1.4}
              />
              {/* Glass specular shine */}
              <line x1={vp.x - 13} y1={vp.y - 19} x2={vp.x - 13} y2={vp.y + 22} stroke="#FFFFFF" strokeWidth={2.2} opacity={0.8} strokeLinecap="round" />
              {/* Crisp label */}
              <text x={vp.x} y={vp.y - 7} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#0F172A" direction="ltr" unicodeBidi="isolate">
                {vid}
              </text>
              <text x={vp.x} y={vp.y + 19} textAnchor="middle" fontSize={8.8} fontWeight={800} fill="#1E293B" direction="ltr" unicodeBidi="isolate">
                {vp.conc} mg
              </text>
            </g>
          );
        })}

        {/* LAYER 7: Active Dragged Tool / Capillary (Always rendered ON TOP with lift shadow!) */}
        {isPlateDragging && (
          <g
            transform={`translate(${dragPos.x}, ${dragPos.y}) rotate(-2)`}
            filter="url(#tlc-lift-shadow)"
            pointerEvents="none"
          >
            <rect x={-72} y={-44} width={144} height={88} rx={5} fill="url(#tlc-silica-grain)" stroke="#0284C7" strokeWidth={2.2} />
            <text x={0} y={4} textAnchor="middle" fontSize={12} fontWeight={900} fill="#0F172A" direction="ltr" unicodeBidi="isolate">
              Silica 60 F₂₅₄
            </text>
          </g>
        )}

        {isWriterDragging && (
          <g
            transform={`translate(${dragPos.x}, ${dragPos.y})`}
            filter="url(#tlc-lift-shadow)"
            pointerEvents="none"
          >
            {/* Anchor tip directly at (0, 0) so line draws cleanly under nib! */}
            {state.writingTool === 'pencil' ? (
              <g transform="translate(0, -2) rotate(32)">
                <rect x={-5.5} y={-62} width={11} height={46} rx={1.5} fill="#F59E0B" stroke="#78350F" strokeWidth={1.1} />
                <rect x={-5.5} y={-68} width={11} height={7} rx={1.5} fill="#F472B6" stroke="#78350F" strokeWidth={1} />
                <polygon points="-5.5,-16 5.5,-16 0,0" fill="#FDE68A" stroke="#78350F" strokeWidth={1} />
                <polygon points="-2.1,-6 2.1,-6 0,0" fill="#334155" />
              </g>
            ) : (
              <g transform="translate(0, -2) rotate(32)">
                <rect x={-5} y={-64} width={10} height={50} rx={3} fill="#1D4ED8" stroke="#1E3A8A" strokeWidth={1.1} />
                <polygon points="-4.8,-14 4.8,-14 0,0" fill="#CBD5E1" stroke="#334155" strokeWidth={1} />
                <circle cx={0} cy={-0.5} r={1.3} fill="#1E3A8A" />
              </g>
            )}
          </g>
        )}

        {isCapDragging && (
          <g
            transform={`translate(${dragPos.x}, ${dragPos.y}) rotate(${wickVialHover ? 16 : capDragOrigin === 'fresh' ? 10 : 8})`}
            filter="url(#tlc-lift-shadow)"
            pointerEvents="none"
          >
            {/* Glass capillary tip anchored at (0, 0) */}
            <line x1={0} y1={-66} x2={0} y2={0} stroke="#475569" strokeWidth={4.2} strokeLinecap="round" />
            <line x1={-1} y1={-66} x2={-1} y2={0} stroke="#F8FAFC" strokeWidth={1.6} strokeLinecap="round" />
            {/* Animated visible liquid wicking up inside the glass tip (~250 ms) */}
            {activeWickRatio > 0 && activeWickColor && (
              <line
                x1={0}
                y1={-24 * activeWickRatio}
                x2={0}
                y2={0}
                stroke={activeWickColor}
                strokeWidth={3.1}
                strokeLinecap="round"
              />
            )}
            {/* Compact floating tint badge while carrying a loaded vial */}
            {(loadedVial || wickVialHover) && (
              <g transform="translate(18, -44)">
                <rect
                  x={-16}
                  y={-10}
                  width={32}
                  height={20}
                  rx={6}
                  fill={activeWickColor ?? '#0284C7'}
                />
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={900}
                  fill="#FFFFFF"
                  direction="ltr"
                  unicodeBidi="isolate"
                >
                  {wickVialHover ? wickVialHover.vialId : loadedVial}
                </text>
              </g>
            )}
          </g>
        )}

        {/* Spot hold duration gauge (Training Mode only or live overload feedback while holding!) */}
        {(holdingSpotLane || (isCapDragging && capOverLane)) && (
          <g pointerEvents="none">
            <rect x={92} y={78} width={162} height={20} rx={10} fill="#0F172A" />
            <text
              x={173}
              y={91.5}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={800}
              fill={
                (holdingSpotLane ? holdElapsedMs : capPlateHoldMs) > 720
                  ? '#FCA5A5'
                  : '#6EE7B7'
              }
              direction="ltr"
              unicodeBidi="isolate"
            >
              {holdingSpotLane ? holdElapsedMs : capPlateHoldMs} ms{' '}
              {(holdingSpotLane ? holdElapsedMs : capPlateHoldMs) > 720
                ? isAr
                  ? '(تحميل زائد)'
                  : '(OVERLOAD)'
                : isAr
                ? '(بقعة دقيقة)'
                : '(crisp)'}
            </text>
          </g>
        )}

        {/* LAYER 8: Training Mode Ghost Cues */}
        {!state.plateOnMat &&
          renderGhostCue(px + pw / 2, py + ph / 2 + 12, px + pw / 2, py + 76, isAr ? 'اسحب الصفيحة للبساط' : 'Drag plate to mat')}
        {state.plateOnMat &&
          !state.originLineDrawn &&
          renderGhostCue(S2_WRITER_HOME.x + 8, S2_WRITER_HOME.y - 6, px + pw - 24, py + ph - 1.2 * S2_PX_PER_CM_Y, isAr ? 'اسحب لرسم الخط' : 'Drag to draw')}
        {state.originLineDrawn &&
          state.spots.length === 0 &&
          !loadedVial &&
          renderGhostCue(S2_RACK_CENTER.x - 20, S2_RACK_CENTER.y + 18, S2_VIAL_POSITIONS.S1.x, S2_VIAL_POSITIONS.S1.y - 44, isAr ? 'اسحب للغمس في S1' : 'Drag to dip S1')}
        {state.originLineDrawn &&
          state.spots.length === 0 &&
          loadedVial &&
          renderGhostCue(S2_ACTIVE_CAP_HOME.x - 24, S2_ACTIVE_CAP_HOME.y, px + (1.2 / 8.4) * pw, originY, isAr ? 'اسحب للتنقيط' : 'Drag to spot')}
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 3: Chamber Development & Immediate Wet-Front Marking                 */
  /* -------------------------------------------------------------------------- */
  const renderDevelopStage = () => {
    const chDepthPx = Math.min(76, chamberDepthCm * 48);
    const inChamber = state.plateInChamber;
    const platePos =
      dragItem?.kind === 'plate_chamber'
        ? { x: dragPos.x, y: dragPos.y }
        : inChamber
        ? { x: 180, y: 196 }
        : { x: 438, y: 190 };
    const plateW = 136;
    const plateH = 178;
    const px = platePos.x - plateW / 2;
    const py = platePos.y - plateH / 2;
    const wetLineY = py + plateH - (state.frontPct / 100) * plateH;
    const originY = py + plateH - (state.originLineCm / 10) * plateH;
    const fadeOpacity = state.wetFrontMarked
      ? 0.92
      : state.frontFadedFailure
      ? 0.14
      : Math.max(0.18, state.wetFrontFadeSecRemaining / 22);

    return (
      <g>
        <rect x={14} y={14} width={572} height={362} rx={14} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1.5} />

        {/* Left: Glass Developing Chamber */}
        <g>
          <rect x={86} y={92} width={188} height={212} rx={10} fill="#FFFFFF" fillOpacity={0.8} stroke="#475569" strokeWidth={2.6} />
          {/* Saturation wick */}
          {state.wickInstalled && (
            <rect x={96} y={102} width={168} height={192} rx={4} fill="#FEFCE8" opacity={0.5} stroke="#CA8A04" strokeWidth={1} />
          )}
          {/* Solvent pool */}
          <rect
            x={90}
            y={300 - Math.max(18, chDepthPx)}
            width={180}
            height={Math.max(18, chDepthPx)}
            rx={3}
            fill={state.submergedOriginFailure ? '#FB7185' : '#7DD3FC'}
            fillOpacity={0.72}
          />
          {/* Draggable Glass Lid */}
          <g
            style={{ cursor: 'grab' }}
            onClick={() => onToggleChamberLid(!state.lidOnChamber)}
            onPointerDown={(e) => beginDrag(e, { kind: 'lid' }, 180, state.lidOnChamber ? 86 : 44)}
          >
            <rect
              x={76}
              y={state.lidOnChamber ? 78 : 34}
              width={208}
              height={16}
              rx={5}
              fill="#CBD5E1"
              stroke="#475569"
              strokeWidth={1.8}
            />
            <rect
              x={160}
              y={state.lidOnChamber ? 69 : 25}
              width={40}
              height={10}
              rx={4}
              fill="#94A3B8"
              stroke="#475569"
              strokeWidth={1.2}
            />
          </g>
          <text x={180} y={324} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#0F172A">
            {isAr ? 'حجرة التطوير' : 'Developing Chamber'}
          </text>
          <text x={180} y={343} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#334155" direction="ltr" unicodeBidi="isolate">
            Lid: {state.lidOnChamber ? 'SEALED' : 'OPEN'} • Front: {state.frontPct.toFixed(0)}%
          </text>
        </g>

        {/* Right: Fume Hood Drying Mat */}
        <g>
          <rect x={338} y={76} width={220} height={228} rx={12} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={1.8} strokeDasharray="6 3" />
          <text x={448} y={324} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#0F172A">
            {isAr ? 'بساط التجفيف والتحديد' : 'Drying & Marking Mat'}
          </text>
          {state.developmentStopped && !state.wetFrontMarked && !state.frontFadedFailure && (
            <text x={448} y={343} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#DC2626" direction="ltr" unicodeBidi="isolate">
              Fade timer: {Math.ceil(state.wetFrontFadeSecRemaining)} s
            </text>
          )}
        </g>

        {/* Draggable TLC Plate (with live wetting ascent & separated spots!) */}
        <g
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, { kind: 'plate_chamber' }, platePos.x, platePos.y)}
        >
          <rect x={px} y={py} width={plateW} height={plateH} rx={4} fill="#FFFFFF" stroke="#334155" strokeWidth={2} />

          {/* Wet silica sheen rising from bottom up to frontPct */}
          {state.frontPct > 0 && (
            <rect
              x={px + 1}
              y={wetLineY}
              width={plateW - 2}
              height={Math.max(0, py + plateH - wetLineY)}
              fill="#E0F2FE"
              fillOpacity={0.55 * fadeOpacity}
            />
          )}

          {/* Training Mode optimal 80–85% stop window */}
          {state.mode === 'training' && (
            <rect
              x={px + 1}
              y={py + plateH - (TLC_OPTIMAL_FRONT_MAX_PCT / 100) * plateH}
              width={plateW - 2}
              height={((TLC_OPTIMAL_FRONT_MAX_PCT - TLC_OPTIMAL_FRONT_MIN_PCT) / 100) * plateH}
              fill="#22C55E"
              opacity={0.28}
            />
          )}

          {/* Origin line */}
          <line
            x1={px + 4}
            y1={originY}
            x2={px + plateW - 4}
            y2={originY}
            stroke={state.usedInkPen ? '#2563EB' : '#475569'}
            strokeWidth={1.6}
          />

          {/* Wet / pencil-marked solvent front line */}
          {state.frontPct > 1 && (
            <line
              x1={px + 2}
              y1={wetLineY}
              x2={px + plateW - 2}
              y2={wetLineY}
              stroke={state.wetFrontMarked ? '#334155' : '#0284C7'}
              strokeWidth={state.wetFrontMarked ? 1.8 : 2}
              strokeDasharray={state.wetFrontMarked ? undefined : '4 2'}
              opacity={fadeOpacity}
            />
          )}

          {/* Developing spots (visible faintly wet or strongly if ink pen!) */}
          {renderBandsOnPlate({
            bands,
            plateX: px,
            plateY: py,
            plateW,
            plateH,
            originCm: state.originLineCm,
            frontPct: state.frontPct,
            mode: 'visible',
            iodineIntensity: 0,
            submergedFailure: state.submergedOriginFailure,
            usedInkPen: state.usedInkPen,
            showIdentityTags: false,
          })}
        </g>

        {/* Draggable Graphite Pencil to mark wet front on drying mat */}
        {state.developmentStopped && !inChamber && !state.wetFrontMarked && (
          <g
            transform={`translate(${
              dragItem?.kind === 'wet_front_pencil' ? dragPos.x : 526
            }, ${dragItem?.kind === 'wet_front_pencil' ? dragPos.y : 210})`}
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => beginDrag(e, { kind: 'wet_front_pencil' }, 526, 210)}
          >
            <rect x={-22} y={-24} width={44} height={48} rx={10} fill="#FEF9C3" stroke="#CA8A04" strokeWidth={1.8} />
            <text x={0} y={2} textAnchor="middle" fontSize={18}>✏️</text>
            <text x={0} y={18} textAnchor="middle" fontSize={8} fontWeight={800} fill="#854D0E">
              {isAr ? 'حدّد الجبهة' : 'Mark'}
            </text>
          </g>
        )}

        {/* Training Mode Ghost Cues */}
        {!inChamber &&
          !state.developmentStarted &&
          renderGhostCue(420, 185, 185, 185, isAr ? 'أدخل الصفيحة بالملقط' : 'Lower plate in')}
        {inChamber &&
          state.frontPct >= TLC_OPTIMAL_FRONT_MIN_PCT &&
          state.frontPct <= TLC_OPTIMAL_FRONT_MAX_PCT &&
          renderGhostCue(180, 185, 438, 185, isAr ? 'أخرجها الآن!' : 'Lift out now!')}
        {!inChamber &&
          state.developmentStopped &&
          !state.wetFrontMarked &&
          renderGhostCue(526, 195, 448, wetLineY, isAr ? 'ارسم خط الجبهة!' : 'Mark front!')}
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 4: Full-Width UV Viewing Cabinet & Sealed Glass I₂ Vapor Chamber     */
  /* -------------------------------------------------------------------------- */
  const renderDetectStage = () => {
    const isIodineView = state.detectMode === 'iodine' || state.plateInIodineJar;
    const isUv254 = !isIodineView && state.detectMode === 'uv254';
    const isUv365 = !isIodineView && state.detectMode === 'uv365';
    const uvActive = isUv254 || isUv365;
    const shieldDown = state.uvShieldOn;

    // Smooth plate position inside the cylindrical I₂ jar (drag vertically with tweezers!)
    const jarPlateY =
      dragItem?.kind === 'plate_iodine'
        ? Math.max(82, Math.min(278, dragPos.y))
        : state.plateInIodineJar
        ? 250
        : 120;

    // Dramatic dark-room interior palettes
    const chamberWallBg = isUv254
      ? '#052E16'
      : isUv365
      ? '#090724'
      : '#E2E8F0';
    const chamberFloorBg = isUv254
      ? '#022C22'
      : isUv365
      ? '#0F0A32'
      : '#CBD5E1';
    const plateBg = isUv254
      ? '#4ADE80'
      : isUv365
      ? '#1E1B4B'
      : state.iodineStainIntensity > 0.08
      ? '#FFFBEB'
      : '#FCFCFD';

    // Handle shared spot tracing callback in UV 254 nm or UV 365 nm!
    const handleDetectBandClick = (band: TlcRenderedBand) => {
      if (isUv254 || isUv365 || traceMode) {
        const match = state.spots.find((s) => s.laneId === band.laneId);
        if (match) onTraceSpot(match.id);
      }
    };

    if (isIodineView) {
      const pw = 176;
      const ph = 206;
      const px = 220 - pw / 2;
      const py = jarPlateY - ph / 2;
      const originY = py + ph - (state.originLineCm / 10) * ph;
      const frontY = py + ph - (state.frontPct / 100) * ph;
      const stainPct = Math.round(state.iodineStainIntensity * 100);
      const inJar = state.plateInIodineJar;

      return (
        <g data-testid="tlc-iodine-chamber-view">
          <defs>
            <linearGradient id="tlc-i2-vapor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9333EA" stopOpacity={inJar ? 0.16 : 0.09} />
              <stop offset="45%" stopColor="#D97706" stopOpacity={inJar ? 0.24 : 0.14} />
              <stop offset="100%" stopColor="#78350F" stopOpacity={inJar ? 0.42 : 0.26} />
            </linearGradient>
            <linearGradient id="tlc-i2-glass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
              <stop offset="16%" stopColor="#FEF3C7" stopOpacity="0.16" />
              <stop offset="82%" stopColor="#FDE68A" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.34" />
            </linearGradient>
            <linearGradient id="tlc-i2-metal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
          </defs>

          {/* Bench background */}
          <rect x={14} y={14} width={412} height={412} rx={16} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1.4} />
          <rect x={14} y={358} width={412} height={68} rx={16} fill="#E2E8F0" />
          <rect x={14} y={358} width={412} height={24} fill="#E2E8F0" />
          <line x1={14} y1={358} x2={426} y2={358} stroke="#CBD5E1" strokeWidth={1.4} />

          {/* Clean localized header */}
          <text
            x={220}
            y={42}
            textAnchor="middle"
            fontSize={14}
            fontWeight={900}
            fill="#451A03"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr ? (
              <>
                حجرة بخار اليود{' '}
                <tspan direction="ltr" unicodeBidi="isolate">I₂</tspan>
              </>
            ) : (
              'Iodine Vapor Staining Chamber (I₂)'
            )}
          </text>

          {/* Jar back glass wall */}
          <rect
            x={94}
            y={128}
            width={252}
            height={252}
            rx={22}
            fill="url(#tlc-i2-vapor)"
            stroke="#92400E"
            strokeWidth={2.4}
          />

          {/* Swirling translucent amber-purple iodine vapor wisps */}
          <g pointerEvents="none">
            <ellipse cx={162} cy={220} rx={52} ry={22} fill="#C084FC" opacity={0.14}>
              <animate attributeName="cx" values="154;182;154" dur="5.2s" repeatCount="indefinite" />
              <animate attributeName="cy" values="236;196;236" dur="6.4s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx={274} cy={262} rx={58} ry={26} fill="#F59E0B" opacity={0.18}>
              <animate attributeName="cx" values="284;248;284" dur="5.8s" repeatCount="indefinite" />
              <animate attributeName="cy" values="288;244;288" dur="7.1s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx={218} cy={318} rx={78} ry={24} fill="#92400E" opacity={0.18}>
              <animate attributeName="ry" values="20;28;20" dur="4.2s" repeatCount="indefinite" />
            </ellipse>
          </g>

          {/* Metallic shimmering solid I₂ crystals at jar bottom */}
          <g>
            {[
              [126, 366, 8, 5, -14],
              [148, 370, 9, 4.5, 10],
              [174, 367, 7, 5, -6],
              [206, 371, 10, 5, 12],
              [236, 368, 8, 5, -18],
              [264, 370, 9, 4.5, 8],
              [292, 366, 8, 5, -12],
              [314, 370, 6.5, 4, 18],
            ].map(([cx, cy, rx, ry, rot], i) => (
              <ellipse
                key={i}
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                fill={i % 2 === 0 ? '#3B0764' : '#1E1B4B'}
                stroke="#A855F7"
                strokeWidth={0.7}
                opacity={0.9}
                transform={`rotate(${rot}, ${cx}, ${cy})`}
              />
            ))}
          </g>

          {/* Draggable TLC Plate held by stainless Tweezers */}
          <g
            data-testid="tlc-iodine-plate"
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => beginDrag(e, { kind: 'plate_iodine' }, 220, jarPlateY)}
            onClick={() => onTogglePlateInIodine(!inJar)}
          >
            {/* Stainless tweezers gripping plate top edge */}
            <g pointerEvents="none">
              <path
                d={`M ${208} ${py - 54} L ${215} ${py + 4} M ${232} ${py - 54} L ${225} ${py + 4}`}
                stroke="url(#tlc-i2-metal)"
                strokeWidth={4.2}
                strokeLinecap="round"
              />
              <circle cx={220} cy={py - 55} r={5} fill="#475569" />
            </g>

            {/* Silica Plate */}
            <rect
              x={px}
              y={py}
              width={pw}
              height={ph}
              rx={5}
              fill={state.iodineStainIntensity > 0.05 ? '#FEF3C7' : '#FFFFFF'}
              fillOpacity={0.97}
              stroke="#475569"
              strokeWidth={2}
            />
            <line x1={px + 6} y1={originY} x2={px + pw - 6} y2={originY} stroke="#475569" strokeWidth={1.3} strokeDasharray="3 2" />
            <line x1={px + 6} y1={frontY} x2={px + pw - 6} y2={frontY} stroke="#475569" strokeWidth={1.2} />

            {/* Bare-hand fingerprint lipid smudges vividly stained brown inside I₂ vapor! */}
            {state.bareHandSmudge && (
              <g opacity={Math.max(0.22, state.iodineStainIntensity * 0.65)}>
                {[0, 3, 6].map((rOff) => (
                  <ellipse
                    key={`fp-l-${rOff}`}
                    cx={px + 28}
                    cy={py + 62}
                    rx={6 + rOff}
                    ry={9 + rOff * 1.15}
                    fill="none"
                    stroke="#92400E"
                    strokeWidth={1.6}
                    opacity={0.7}
                  />
                ))}
                {[0, 3, 6].map((rOff) => (
                  <ellipse
                    key={`fp-r-${rOff}`}
                    cx={px + pw - 26}
                    cy={py + 68}
                    rx={6 + rOff}
                    ry={9 + rOff * 1.15}
                    fill="none"
                    stroke="#92400E"
                    strokeWidth={1.6}
                    opacity={0.7}
                  />
                ))}
              </g>
            )}

            {renderBandsOnPlate({
              bands,
              plateX: px,
              plateY: py,
              plateW: pw,
              plateH: ph,
              originCm: state.originLineCm,
              frontPct: state.frontPct,
              mode: 'iodine',
              iodineIntensity: state.iodineStainIntensity,
              submergedFailure: state.submergedOriginFailure,
              usedInkPen: state.usedInkPen,
              showIdentityTags: state.mode === 'training',
              onBandClick: handleDetectBandClick,
            })}

            {TLC_LANES.map((lane) => {
              const lx = px + (lane.xCm / 8.4) * pw;
              return (
                <text
                  key={lane.id}
                  x={lx}
                  y={py + ph - 5}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={900}
                  fill="#0F172A"
                  direction="ltr"
                  unicodeBidi="isolate"
                >
                  {lane.label}
                </text>
              );
            })}
          </g>

          {/* Front borosilicate glass specular overlay */}
          <rect
            x={94}
            y={128}
            width={252}
            height={252}
            rx={22}
            fill="url(#tlc-i2-glass)"
            stroke="#78350F"
            strokeWidth={2.5}
            pointerEvents="none"
          />
          <rect x={110} y={142} width={12} height={224} rx={6} fill="#FFFFFF" opacity={0.38} pointerEvents="none" />

          {/* Ground-glass rim & removable glass knob lid */}
          <rect x={86} y={120} width={268} height={14} rx={5} fill="#E2E8F0" fillOpacity={0.9} stroke="#64748B" strokeWidth={1.6} />
          <g
            transform={`translate(${inJar ? 220 : 352}, ${inJar ? 114 : 102}) rotate(${inJar ? 0 : 12})`}
            style={{ cursor: 'pointer' }}
            onClick={() => onTogglePlateInIodine(!inJar)}
          >
            <rect x={-136} y={-8} width={272} height={13} rx={5} fill="#CBD5E1" fillOpacity={0.92} stroke="#475569" strokeWidth={1.8} />
            <ellipse cx={0} cy={-16} rx={24} ry={9} fill="#94A3B8" stroke="#475569" strokeWidth={1.5} />
          </g>

          {/* Smooth Localized Staining Progress Bar (`التلوّن: 0% -> 100%`) */}
          <g>
            <rect x={94} y={392} width={252} height={24} rx={12} fill="#FFFFFF" stroke="#B45309" strokeWidth={1.4} />
            <rect
              x={97}
              y={395}
              width={Math.max(0, (246 * stainPct) / 100)}
              height={18}
              rx={9}
              fill="#D97706"
              opacity={0.85}
            />
            <text
              x={220}
              y={408.5}
              textAnchor="middle"
              fontSize={11.5}
              fontWeight={900}
              fill={stainPct > 45 ? '#FFFFFF' : '#78350F'}
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? (
                <>
                  التلوّن:{' '}
                  <tspan direction="ltr" unicodeBidi="isolate">{stainPct}%</tspan>
                </>
              ) : (
                `Stain: ${stainPct}%`
              )}
            </text>
          </g>

          {/* Subtle drag/tap hint (no overlapping badge!) */}
          <text
            x={220}
            y={346}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={800}
            fill="#451A03"
            opacity={0.86}
            pointerEvents="none"
          >
            {inJar
              ? isAr
                ? 'اضغط أو اسحب لأعلى لإخراج الصفيحة (تلاشي عكوس)'
                : 'Tap or lift up to remove plate (reversible fade)'
              : isAr
              ? 'اضغط أو اسحب الصفيحة بالملقط داخل الحجرة'
              : 'Tap or lower plate with tweezers into I₂ vapor'}
          </text>
        </g>
      );
    }

    // ---- A) FULL-WIDTH DARK METALLIC UV VIEWING CABINET ----
    const pw = 216;
    const ph = 236;
    const px = 220 - pw / 2;
    const py = 122;
    const originY = py + ph - (state.originLineCm / 10) * ph;
    const frontY = py + ph - (state.frontPct / 100) * ph;

    return (
      <g data-testid="tlc-uv-cabinet-view">
        <defs>
          <linearGradient id="tlc-cab-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="tlc-uv-visor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#78350F" stopOpacity="0.14" />
          </linearGradient>
          <radialGradient id="tlc-lamp-glow-254" cx="50%" cy="0%" r="75%">
            <stop offset="0%" stopColor="#4ADE80" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#052E16" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="tlc-lamp-glow-365" cx="50%" cy="0%" r="75%">
            <stop offset="0%" stopColor="#818CF8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#090724" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle tabletop frame */}
        <rect x={14} y={14} width={412} height={412} rx={16} fill="#E2E8F0" stroke="#CBD5E1" strokeWidth={1.4} />

        {/* Outer Brushed Dark Metallic UV Cabinet (~88% width) */}
        <rect x={26} y={24} width={388} height={388} rx={18} fill="url(#tlc-cab-metal)" stroke="#0F172A" strokeWidth={2.5} />

        {/* Top Cabinet Header Strip with Status LED (NO duplicate mode buttons!) */}
        <text
          x={220}
          y={49}
          textAnchor="middle"
          fontSize={13.5}
          fontWeight={900}
          fill="#F1F5F9"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="isolate"
        >
          {isAr ? (
            <>
              خزانة الكشف —{' '}
              <tspan direction="ltr" unicodeBidi="isolate">
                {isUv254 ? 'UV 254 nm' : isUv365 ? 'UV 365 nm' : ''}
              </tspan>
              {!uvActive ? 'الضوء المرئي' : ''}
            </>
          ) : isUv254 ? (
            'UV Viewing Cabinet — 254 nm'
          ) : isUv365 ? (
            'UV Viewing Cabinet — 365 nm'
          ) : (
            'UV Viewing Cabinet — Visible Light'
          )}
        </text>

        {/* Physical Shield LED indicator */}
        <g>
          <circle cx={48} cy={45} r={5.5} fill={shieldDown ? '#10B981' : '#EF4444'} />
          <circle cx={48} cy={45} r={9} fill={shieldDown ? '#10B981' : '#EF4444'} opacity={0.28} />
          <text
            x={62}
            y={48.5}
            textAnchor="start"
            fontSize={9.5}
            fontWeight={800}
            fill={shieldDown ? '#6EE7B7' : '#FCA5A5'}
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {shieldDown ? (isAr ? 'مغلق' : 'SAFE') : isAr ? 'مفتوح' : 'OPEN'}
          </text>
        </g>

        {/* Recessed Interior Viewing Chamber */}
        <rect x={42} y={64} width={356} height={310} rx={12} fill={chamberWallBg} stroke="#475569" strokeWidth={2} />
        {/* Side shadow curtains */}
        <polygon points="42,64 78,88 78,340 42,374" fill="#000000" opacity={uvActive ? 0.34 : 0.08} pointerEvents="none" />
        <polygon points="398,64 362,88 362,340 398,374" fill="#000000" opacity={uvActive ? 0.34 : 0.08} pointerEvents="none" />
        {/* Bench Floor */}
        <polygon points="42,374 78,340 362,340 398,374" fill={chamberFloorBg} />

        {/* Lamp illumination cone */}
        {isUv254 && (
          <rect x={44} y={66} width={352} height={306} rx={10} fill="url(#tlc-lamp-glow-254)" pointerEvents="none" />
        )}
        {isUv365 && (
          <rect x={44} y={66} width={352} height={306} rx={10} fill="url(#tlc-lamp-glow-365)" pointerEvents="none" />
        )}

        {/* Top 3 Mounted Fluorescent Lamp Tubes (physically glow when active!) */}
        <g>
          {/* Left: White daylight LED */}
          <rect x={76} y={76} width={86} height={12} rx={6} fill={!uvActive ? '#F8FAFC' : '#334155'} stroke="#64748B" strokeWidth={1.1} />
          <text x={119} y={102} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={uvActive ? '#64748B' : '#334155'}>
            {isAr ? 'ضوء مرئي' : 'VIS'}
          </text>
          {/* Center: 254 nm short-wave tube */}
          <rect x={177} y={76} width={86} height={12} rx={6} fill={isUv254 ? '#86EFAC' : '#334155'} stroke={isUv254 ? '#22C55E' : '#64748B'} strokeWidth={1.2} />
          <text x={220} y={102} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={isUv254 ? '#86EFAC' : '#64748B'} direction="ltr" unicodeBidi="isolate">
            254 nm
          </text>
          {/* Right: 365 nm long-wave tube */}
          <rect x={278} y={76} width={86} height={12} rx={6} fill={isUv365 ? '#A5B4FC' : '#334155'} stroke={isUv365 ? '#818CF8' : '#64748B'} strokeWidth={1.2} />
          <text x={321} y={102} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={isUv365 ? '#C7D2FE' : '#64748B'} direction="ltr" unicodeBidi="isolate">
            365 nm
          </text>
        </g>

        {/* Central Large Illuminated Silica Gel 60 F₂₅₄ TLC Plate */}
        <g data-testid="tlc-detect-plate">
          {/* Glow halo under UV 254 nm */}
          {isUv254 && (
            <rect
              x={px - 6}
              y={py - 6}
              width={pw + 12}
              height={ph + 12}
              rx={10}
              fill="#4ADE80"
              opacity={0.22}
              pointerEvents="none"
            />
          )}
          <rect
            x={px}
            y={py}
            width={pw}
            height={ph}
            rx={4}
            fill={plateBg}
            stroke={isUv254 ? '#DCFCE7' : isUv365 ? '#4F46E5' : '#64748B'}
            strokeWidth={2}
          />
          <line
            x1={px + 8}
            y1={originY}
            x2={px + pw - 8}
            y2={originY}
            stroke={isUv254 ? '#065F46' : isUv365 ? '#6366F1' : '#475569'}
            strokeWidth={1.3}
            strokeDasharray="3 2"
          />
          <line
            x1={px + 8}
            y1={frontY}
            x2={px + pw - 8}
            y2={frontY}
            stroke={isUv254 ? '#065F46' : isUv365 ? '#818CF8' : '#475569'}
            strokeWidth={1.3}
          />

          {/* Residual faint iodine tint if recently lifted back to air */}
          {!uvActive && state.iodineStainIntensity > 0.08 && (
            <g opacity={state.iodineStainIntensity}>
              {renderBandsOnPlate({
                bands,
                plateX: px,
                plateY: py,
                plateW: pw,
                plateH: ph,
                originCm: state.originLineCm,
                frontPct: state.frontPct,
                mode: 'iodine',
                iodineIntensity: state.iodineStainIntensity,
                submergedFailure: false,
                usedInkPen: false,
                showIdentityTags: false,
              })}
            </g>
          )}

          {/* Primary Optical Bands (visible = colorless + traced pencil rings only!) */}
          {renderBandsOnPlate({
            bands,
            plateX: px,
            plateY: py,
            plateW: pw,
            plateH: ph,
            originCm: state.originLineCm,
            frontPct: state.frontPct,
            mode: state.detectMode === 'iodine' ? 'visible' : state.detectMode,
            iodineIntensity: state.iodineStainIntensity,
            submergedFailure: state.submergedOriginFailure,
            usedInkPen: state.usedInkPen,
            showIdentityTags: state.mode === 'training',
            onBandClick: handleDetectBandClick,
          })}

          {/* Lane codes along bottom */}
          {TLC_LANES.map((lane) => {
            const lx = px + (lane.xCm / 8.4) * pw;
            return (
              <text
                key={lane.id}
                x={lx}
                y={py + ph - 6}
                textAnchor="middle"
                fontSize={11}
                fontWeight={900}
                fill={isUv365 ? '#E0E7FF' : isUv254 ? '#052E16' : '#0F172A'}
                direction="ltr"
                unicodeBidi="isolate"
              >
                {lane.label}
              </text>
            );
          })}
        </g>

        {/* Interactive Hinged Amber/Smoke Acrylic UV Safety Visor (glass lets pencil taps pass through!) */}
        <g data-testid="tlc-uv-visor">
          <rect
            x={42}
            y={64}
            width={356}
            height={shieldDown ? 308 : 26}
            rx={shieldDown ? 12 : 6}
            fill={shieldDown ? 'url(#tlc-uv-visor)' : '#F59E0B'}
            fillOpacity={shieldDown ? 0.45 : 0.28}
            stroke={shieldDown ? '#10B981' : '#EF4444'}
            strokeWidth={shieldDown ? 1.8 : 2.2}
            pointerEvents="none"
          />
          {/* Clickable handle grip at visor bottom edge to flip visor up/down */}
          <g
            style={{ cursor: 'pointer' }}
            onClick={() => onToggleUvShield()}
          >
            <rect
              x={156}
              y={shieldDown ? 348 : 66}
              width={128}
              height={24}
              fill="transparent"
            />
            <rect
              x={182}
              y={shieldDown ? 356 : 74}
              width={76}
              height={8}
              rx={4}
              fill={shieldDown ? '#10B981' : '#EF4444'}
              opacity={0.92}
            />
          </g>
        </g>

        {/* Lower Cabinet Ledge with Docked Interactive Graphite Pencil (`تحديد البقع بالرصاص`) */}
        <g
          data-testid="tlc-cabinet-pencil"
          transform="translate(220, 392)"
          style={{ cursor: 'pointer' }}
          onClick={() => onToggleTraceMode?.()}
        >
          <rect
            x={-110}
            y={-12}
            width={220}
            height={24}
            rx={12}
            fill={traceMode ? '#0F766E' : '#1E293B'}
            stroke={traceMode ? '#5EEAD4' : '#475569'}
            strokeWidth={1.5}
          />
          <g transform="translate(-76, 0)">
            <rect x={-14} y={-3} width={22} height={6} rx={1} fill="#F59E0B" stroke="#78350F" strokeWidth={0.8} />
            <polygon points="8,-3 14,0 8,3" fill="#FDE68A" />
            <polygon points="11.5,-1.2 14,0 11.5,1.2" fill="#0F172A" />
          </g>
          <text
            x={12}
            y={4}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={800}
            fill={traceMode ? '#FFFFFF' : '#E2E8F0'}
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {traceMode
              ? isAr
                ? 'وضع التحديد مفعّل — اضغط على البقع'
                : 'Tracing ON — tap spots'
              : isAr
              ? 'قلم تحديد البقع بالرصاص'
              : 'Graphite spot-tracing pencil'}
          </text>
        </g>
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 5: Interactive Millimeter Ruler & Rf Measurement                     */
  /* -------------------------------------------------------------------------- */
  const renderRfStage = () => {
    const plateX = 160;
    const plateY = 36;
    const plateW = 304;
    const plateH = 290; // 2.9 px per mm (100 mm = 10.0 cm)
    const originY = plateY + plateH - state.originLineCm * 29;
    const frontY = plateY + plateH - (state.frontPct / 100) * plateH;

    const activeZeroMm = rulerPreviewZeroMm ?? state.rulerZeroMmFromBottom;
    const rulerZeroY = plateY + plateH - activeZeroMm * 2.9;

    const viewMode: TlcDetectMode =
      state.detectMode === 'visible' ? 'uv254' : state.detectMode;
    const plateFill =
      viewMode === 'uv254' ? '#4ADE80' : viewMode === 'uv365' ? '#1E1B4B' : '#FEF3C7';

    return (
      <g>
        <rect x={14} y={14} width={572} height={362} rx={14} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth={1.5} />

        {/* View switcher beside plate */}
        {(['uv254', 'uv365', 'iodine'] as TlcDetectMode[]).map((m, idx) => (
          <g
            key={m}
            style={{ cursor: 'pointer' }}
            onClick={() => onSetDetectMode(m)}
          >
            <rect
              x={490}
              y={54 + idx * 36}
              width={78}
              height={28}
              rx={8}
              fill={viewMode === m ? '#0284C7' : '#FFFFFF'}
              stroke="#94A3B8"
              strokeWidth={1.2}
            />
            <text
              x={529}
              y={72 + idx * 36}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={800}
              fill={viewMode === m ? '#FFFFFF' : '#0F172A'}
              direction="ltr"
            >
              {m === 'uv254' ? 'UV 254' : m === 'uv365' ? 'UV 365' : 'I₂ Stain'}
            </text>
          </g>
        ))}

        {/* Developed TLC Plate */}
        <rect x={plateX} y={plateY} width={plateW} height={plateH} rx={4} fill={plateFill} stroke="#334155" strokeWidth={2} />

        {/* Origin line */}
        <line
          x1={plateX}
          y1={originY}
          x2={plateX + plateW}
          y2={originY}
          stroke={viewMode === 'uv365' ? '#94A3B8' : '#064E3B'}
          strokeWidth={1.8}
          strokeDasharray="4 2"
        />
        <text
          x={plateX + plateW + 8}
          y={originY + 3}
          fontSize={8.5}
          fontWeight={800}
          fill="#334155"
          direction="ltr"
        >
          Origin
        </text>

        {/* Solvent front line (clickable for exact mm reading!) */}
        <g
          style={{ cursor: 'pointer' }}
          onClick={() =>
            setSelectedReading({
              label: 'd_front',
              mmFromBottom: Number(((state.frontPct / 100) * 100).toFixed(1)),
            })
          }
        >
          <line x1={plateX} y1={frontY} x2={plateX + plateW} y2={frontY} stroke="#0284C7" strokeWidth={2.2} />
          <rect x={plateX} y={frontY - 9} width={plateW} height={18} fill="transparent" />
          <text
            x={plateX + plateW + 8}
            y={frontY + 3}
            fontSize={8.5}
            fontWeight={800}
            fill="#0284C7"
            direction="ltr"
          >
            Front
          </text>
        </g>

        {/* Bands (clickable for crosshair readout against active ruler zero!) */}
        {renderBandsOnPlate({
          bands,
          plateX,
          plateY,
          plateW,
          plateH,
          originCm: state.originLineCm,
          frontPct: state.frontPct,
          mode: viewMode,
          iodineIntensity: 0.9,
          submergedFailure: state.submergedOriginFailure,
          usedInkPen: state.usedInkPen,
          showIdentityTags: state.submitted || state.mode === 'training',
          onBandClick: (band) => {
            const mmFromBottom = Number((state.originLineCm * 10 + band.dSpotMm).toFixed(1));
            setSelectedReading({
              label: `${band.laneId}`,
              mmFromBottom,
            });
          },
        })}

        {/* Lane ticks & names (hide compound identity in Exam Mode pre-submit!) */}
        {TLC_LANES.map((lane) => {
          const lx = plateX + (lane.xCm / 8.4) * plateW;
          return (
            <text
              key={lane.id}
              x={lx}
              y={plateY + plateH + 16}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={800}
              fill="#0F172A"
              direction="ltr"
            >
              {lane.label}
            </text>
          );
        })}

        {/* Active measurement crosshair line */}
        {selectedReading && (
          <g pointerEvents="none">
            <line
              x1={80}
              y1={plateY + plateH - selectedReading.mmFromBottom * 2.9}
              x2={plateX + plateW}
              y2={plateY + plateH - selectedReading.mmFromBottom * 2.9}
              stroke="#E11D48"
              strokeWidth={1.6}
              strokeDasharray="4 3"
            />
            <rect x={486} y={208} width={88} height={46} rx={10} fill="#0F172A" />
            <text x={530} y={226} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#94A3B8" direction="ltr">
              {selectedReading.label}
            </text>
            <text x={530} y={244} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#FDA4AF" direction="ltr">
              {(selectedReading.mmFromBottom - activeZeroMm).toFixed(1)} mm
            </text>
          </g>
        )}

        {/* Draggable Transparent Millimeter Ruler */}
        <g
          transform={`translate(86, ${rulerZeroY})`}
          style={{ cursor: 'ns-resize' }}
          onPointerDown={(e) => beginDrag(e, { kind: 'ruler' }, 86, rulerZeroY)}
        >
          <rect
            x={-26}
            y={-260}
            width={52}
            height={276}
            rx={6}
            fill="#FFFFFF"
            fillOpacity={0.78}
            stroke={state.rulerAnchor === 'plate_bottom' ? '#DC2626' : '#0284C7'}
            strokeWidth={2}
          />
          {Array.from({ length: 19 }, (_, idx) => {
            const mm = idx * 5;
            const ty = -mm * 2.9;
            const isMajor = mm % 10 === 0;
            return (
              <g key={mm}>
                <line
                  x1={26}
                  y1={ty}
                  x2={isMajor ? 6 : 14}
                  y2={ty}
                  stroke={mm === 0 ? '#DC2626' : '#334155'}
                  strokeWidth={mm === 0 ? 2.2 : isMajor ? 1.4 : 0.9}
                />
                {isMajor && (
                  <text
                    x={2}
                    y={ty + 3}
                    textAnchor="end"
                    fontSize={8.5}
                    fontWeight={mm === 0 ? 900 : 700}
                    fill={mm === 0 ? '#DC2626' : '#0F172A'}
                    direction="ltr"
                  >
                    {mm}
                  </text>
                )}
              </g>
            );
          })}
          {/* Snap status badge */}
          <rect
            x={-30}
            y={18}
            width={60}
            height={18}
            rx={6}
            fill={state.rulerAnchor === 'plate_bottom' ? '#DC2626' : '#0F172A'}
          />
          <text x={0} y={30.5} textAnchor="middle" fontSize={8} fontWeight={800} fill="#FFFFFF" direction="ltr">
            {state.rulerAnchor === 'plate_bottom' ? 'EDGE!' : '0 mm'}
          </text>
        </g>

        {/* Live helper line showing true d_front in Training only */}
        {state.mode === 'training' && (
          <text x={530} y={292} textAnchor="middle" fontSize={9} fontWeight={800} fill="#0369A1" direction="ltr">
            d_front ≈ {trueFrontMm.toFixed(1)} mm
          </text>
        )}

        {/* Instructional micro-caption */}
        <text x={312} y={362} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#475569">
          {isAr
            ? 'اسحب المسطرة لمحاذاة 0 mm لخط الأساس، ثم اضغط على البقع أو خط الجبهة للقراءة'
            : 'Drag ruler 0 mm to the origin line, then tap spots or front line to measure'}
        </text>
      </g>
    );
  };

  const stageViewBox =
    state.stage === 'chamber'
      ? '12 12 576 356'
      : state.stage === 'spot'
      ? '8 8 424 468'
      : state.stage === 'develop'
      ? '42 14 528 344'
      : state.stage === 'detect'
      ? '10 10 420 420'
      : '0 0 600 390';

  return (
    <svg
      ref={svgRef}
      viewBox={stageViewBox}
      preserveAspectRatio="xMidYMid meet"
      direction="ltr"
      data-testid="tlc-workbench-svg"
      style={{ touchAction: 'none' }}
      className={
        state.stage === 'rf'
          ? 'w-full h-full min-h-[250px] max-h-[620px] select-none block'
          : 'w-full h-full select-none block'
      }
      onPointerMove={handleSvgPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
    >
      {state.stage === 'chamber' && renderChamberStage()}
      {state.stage === 'spot' && renderSpotStage()}
      {state.stage === 'develop' && renderDevelopStage()}
      {state.stage === 'detect' && renderDetectStage()}
      {state.stage === 'rf' && renderRfStage()}
    </svg>
  );
};

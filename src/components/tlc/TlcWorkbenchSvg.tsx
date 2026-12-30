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

const VIAL_POSITIONS: Record<TlcVialId, { x: number; y: number; color: string }> = {
  S1: { x: 64, y: 332, color: '#0284C7' },
  S2: { x: 120, y: 332, color: '#0D9488' },
  S3: { x: 176, y: 332, color: '#7C3AED' },
  S4: { x: 232, y: 332, color: '#DB2777' },
  U: { x: 296, y: 332, color: '#D97706' },
  Lim: { x: 356, y: 332, color: '#059669' },
};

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
  onMoveRuler,
  onNotifyHint,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragItem, setDragItem] = useState<DragItem>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 300, y: 195 });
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

  // Stage 2 spot-dry-spot hold state
  const [holdingSpotLane, setHoldingSpotLane] = useState<TlcVialId | null>(null);
  const [holdElapsedMs, setHoldElapsedMs] = useState<number>(0);
  const [evapPuff, setEvapPuff] = useState<{ x: number; y: number; key: number } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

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

  useEffect(() => {
    return () => {
      stopPourLoop();
      stopHoldSpot();
      if (pourPulseTimerRef.current !== null) {
        window.clearTimeout(pourPulseTimerRef.current);
      }
    };
  }, [stopPourLoop, stopHoldSpot, state.stage]);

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
      setDragPos({ x: anchorX, y: anchorY });
      svgRef.current?.setPointerCapture?.(e.pointerId);
    },
    []
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragItem) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      const touchLift = isTouchRef.current ? -20 : 0;
      const x = pt.x - grabOffsetRef.current.dx;
      const y = pt.y - grabOffsetRef.current.dy + touchLift;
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
      } else if (dragItem.kind === 'ruler') {
        // Plate in Stage 5 sits at y=36..326 (height 290px = 100 mm -> 2.9 px/mm)
        const bottomY = 326;
        const mmFromBottom = Math.max(0, Math.min(35, (bottomY - y) / 2.9));
        setRulerPreviewZeroMm(Number(mmFromBottom.toFixed(1)));
      }
    },
    [activePourSolvent, dragItem, pouringCylinder, startBottlePour, startCylinderPour, stopPourLoop]
  );

  const finishDrag = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragItem) return;
      try {
        svgRef.current?.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore release if capture lost
      }

      const { x, y } = dragPos;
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
        if (x > 160 && x < 540 && y > 35 && y < 290) {
          onPlacePlateOnMat(state.handlingTool === 'bare_hand', 4.2, 5.2);
        }
      } else if (dragItem.kind === 'origin_writer') {
        // Plate sits at x=216..480, y=38..258 (height 220px = 10 cm -> 22px/cm)
        if (x > 180 && x < 520 && y > 165 && y < 268) {
          const originCm = Math.max(0.4, Math.min(2.6, (258 - y) / 22));
          const gouged = state.writingTool === 'pencil' && y > 246;
          onDrawOriginLine(
            Number(originCm.toFixed(2)),
            state.writingTool === 'ink_pen',
            gouged
          );
        }
      } else if (dragItem.kind === 'capillary') {
        // Drop onto glass waste bin (x=540, y=318)
        if (x > 495 && y > 250) {
          onDiscardCapillary();
        } else {
          // Check dip into any vial
          const hitVial = (Object.keys(VIAL_POSITIONS) as TlcVialId[]).find((vid) => {
            const vp = VIAL_POSITIONS[vid];
            return Math.hypot(x - vp.x, y - (vp.y - 10)) < 36;
          });
          if (hitVial) {
            onDipCapillary(hitVial);
          } else if (
            state.plateOnMat &&
            state.originLineDrawn &&
            state.capillaryLoadedVial &&
            x > 210 &&
            x < 488 &&
            y > 165 &&
            y < 268
          ) {
            // Convert X to cm along 8.4 cm wide plate
            const xCm = Number(
              Math.max(0.2, Math.min(8.2, ((x - 216) / 264) * 8.4)).toFixed(2)
            );
            const holdMs = 260;
            onDepositSpot(xCm, holdMs);
            setEvapPuff({ x, y: 258 - state.originLineCm * 22, key: Date.now() });
          }
        }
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
        if (x > 380) {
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
      dragItem,
      dragPos,
      onDepositSpot,
      onDipCapillary,
      onDiscardCapillary,
      onDrawOriginLine,
      onInstallWick,
      onMarkWetFront,
      onMovePlateInChamber,
      onMoveRuler,
      onNotifyHint,
      onPlacePlateOnMat,
      onToggleChamberLid,
      onTogglePlateInIodine,
      rulerPreviewZeroMm,
      state.capillaryLoadedVial,
      state.handlingTool,
      state.lidOnChamber,
      state.originLineCm,
      state.originLineDrawn,
      state.plateInChamber,
      state.plateOnMat,
      state.rulerZeroMmFromBottom,
      state.stage,
      state.writingTool,
      stopPourLoop,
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
      // Store xCm in data attribute? Capture closure on window pointerup
      const onUp = () => {
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        const elapsed = Math.max(120, Math.round(performance.now() - holdStartRef.current));
        stopHoldSpot();
        onDepositSpot(xCm, elapsed);
        setEvapPuff({
          x: 216 + (xCm / 8.4) * 264,
          y: 258 - stateRef.current.originLineCm * 22,
          key: Date.now(),
        });
      };
      window.addEventListener('pointerup', onUp, { once: true });
      window.addEventListener('pointercancel', onUp, { once: true });
    },
    [onDepositSpot, onNotifyHint, state.capillaryLoadedVial, state.originLineDrawn, state.plateOnMat, stopHoldSpot]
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
  /* STAGE 2: Plate Handling, Pencil Baseline & Capillary Spotting              */
  /* -------------------------------------------------------------------------- */
  const renderSpotStage = () => {
    const plateX = 216;
    const plateY = 38;
    const plateW = 264;
    const plateH = 220;
    const originY = plateY + plateH - state.originLineCm * 22;

    const capPos =
      dragItem?.kind === 'capillary'
        ? { x: dragPos.x, y: dragPos.y }
        : { x: 462, y: 318 };

    return (
      <g>
        <rect x={14} y={14} width={572} height={362} rx={14} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth={1.5} />

        {/* Left Tool Tray: Handling & Writing tools */}
        <g>
          <rect x={26} y={30} width={154} height={228} rx={12} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.6} />
          <text x={103} y={54} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#0F172A">
            {isAr ? 'أدوات الصفيحة' : 'Plate Tools'}
          </text>

          {/* Handling toggle: Tweezers vs Bare Hand */}
          <g
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectHandlingTool('tweezers')}
          >
            <rect
              x={36}
              y={66}
              width={65}
              height={48}
              rx={9}
              fill={state.handlingTool === 'tweezers' ? '#E0F2FE' : '#F1F5F9'}
              stroke={state.handlingTool === 'tweezers' ? '#0284C7' : '#CBD5E1'}
              strokeWidth={1.8}
            />
            <text x={68.5} y={88} textAnchor="middle" fontSize={15}>🔧</text>
            <text x={68.5} y={106} textAnchor="middle" fontSize={11} fontWeight={800} fill="#0F172A">
              {isAr ? 'ملقط' : 'Tweezers'}
            </text>
          </g>
          <g
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectHandlingTool('bare_hand')}
          >
            <rect
              x={106}
              y={66}
              width={65}
              height={48}
              rx={9}
              fill={state.handlingTool === 'bare_hand' ? '#FEE2E2' : '#F1F5F9'}
              stroke={state.handlingTool === 'bare_hand' ? '#DC2626' : '#CBD5E1'}
              strokeWidth={1.8}
            />
            <text x={138.5} y={88} textAnchor="middle" fontSize={15}>✋</text>
            <text x={138.5} y={106} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0F172A">
              {isAr ? 'يد عارية' : 'Bare hand'}
            </text>
          </g>

          {/* Writing tool toggle: Graphite Pencil vs Ballpoint Ink Pen */}
          <g
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectWritingTool('pencil')}
          >
            <rect
              x={36}
              y={124}
              width={65}
              height={48}
              rx={9}
              fill={state.writingTool === 'pencil' ? '#DCFCE7' : '#F1F5F9'}
              stroke={state.writingTool === 'pencil' ? '#16A34A' : '#CBD5E1'}
              strokeWidth={1.8}
            />
            <text x={68.5} y={146} textAnchor="middle" fontSize={15}>✏️</text>
            <text x={68.5} y={164} textAnchor="middle" fontSize={11} fontWeight={800} fill="#0F172A">
              {isAr ? 'رصاص' : 'Pencil'}
            </text>
          </g>
          <g
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectWritingTool('ink_pen')}
          >
            <rect
              x={106}
              y={124}
              width={65}
              height={48}
              rx={9}
              fill={state.writingTool === 'ink_pen' ? '#FEE2E2' : '#F1F5F9'}
              stroke={state.writingTool === 'ink_pen' ? '#DC2626' : '#CBD5E1'}
              strokeWidth={1.8}
            />
            <text x={138.5} y={146} textAnchor="middle" fontSize={15}>🖊️</text>
            <text x={138.5} y={164} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0F172A">
              {isAr ? 'قلم حبر' : 'Ink pen'}
            </text>
          </g>

          {/* Draggable writer handle */}
          <g
            style={{ cursor: state.plateOnMat ? 'grab' : 'not-allowed' }}
            onPointerDown={(e) => {
              if (!state.plateOnMat) {
                onNotifyHint?.('ضع الصفيحة على البساط أولاً.', 'Place the plate onto the mat first.');
                return;
              }
              beginDrag(e, { kind: 'origin_writer' }, 103, 212);
            }}
          >
            <rect x={40} y={184} width={126} height={58} rx={10} fill="#0F172A" />
            <text x={103} y={209} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#FFFFFF">
              {state.writingTool === 'pencil'
                ? isAr ? 'اسحب لرسم الخط' : 'Drag to draw line'
                : isAr ? 'اسحب قلم الحبر' : 'Drag ink pen'}
            </text>
            <text x={103} y={228} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#7DD3FC" direction="ltr" unicodeBidi="isolate">
              {state.originLineDrawn
                ? `${state.originLineCm.toFixed(1)} cm`
                : '1.0–1.5 cm'}
            </text>
          </g>
        </g>

        {/* Central Spotting Mat & Silica Plate */}
        <rect x={196} y={28} width={304} height={244} rx={12} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1.2} />
        {!state.plateOnMat ? (
          <g
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => beginDrag(e, { kind: 'plate_to_mat' }, 348, 150)}
          >
            <rect x={274} y={88} width={148} height={120} rx={8} fill="#FFFFFF" stroke="#475569" strokeWidth={2.2} strokeDasharray="6 3" />
            <text x={348} y={138} textAnchor="middle" fontSize={13.5} fontWeight={900} fill="#0F172A" direction="ltr" unicodeBidi="isolate">
              Silica 60 F₂₅₄
            </text>
            <text x={348} y={162} textAnchor="middle" fontSize={12} fontWeight={800} fill="#0369A1">
              {isAr ? 'اسحب للبساط' : 'Drag onto mat'}
            </text>
          </g>
        ) : (
          <g>
            {/* Actual Silica Gel Plate */}
            <rect x={plateX} y={plateY} width={plateW} height={plateH} rx={4} fill="#FFFFFF" stroke="#475569" strokeWidth={2} />

            {/* Subtle edge margin indicator (Training only!) */}
            {state.mode === 'training' && (
              <>
                <rect x={plateX} y={plateY} width={31} height={plateH} fill="#FEF3C7" opacity={0.35} />
                <rect x={plateX + plateW - 31} y={plateY} width={31} height={plateH} fill="#FEF3C7" opacity={0.35} />
                {/* 1.0–1.5 cm target origin band */}
                <rect
                  x={plateX + 2}
                  y={plateY + plateH - TLC_ORIGIN_MAX_CM * 22}
                  width={plateW - 4}
                  height={(TLC_ORIGIN_MAX_CM - TLC_ORIGIN_MIN_CM) * 22}
                  fill="#22C55E"
                  opacity={0.18}
                />
              </>
            )}

            {/* Drawn baseline */}
            {state.originLineDrawn && (
              <line
                x1={plateX + 6}
                y1={originY}
                x2={plateX + plateW - 6}
                y2={originY}
                stroke={state.usedInkPen ? '#2563EB' : '#475569'}
                strokeWidth={state.usedInkPen ? 2.1 : 1.5}
              />
            )}

            {/* Bare-hand fingerprint smudge warning (subtle oily mark) */}
            {state.bareHandSmudge && (
              <g opacity={0.25}>
                <ellipse cx={plateX + 36} cy={plateY + 52} rx={12} ry={16} fill="#D97706" />
                <ellipse cx={plateX + plateW - 34} cy={plateY + 60} rx={12} ry={16} fill="#D97706" />
              </g>
            )}

            {/* Lane ticks (clickable/holdable for spot-dry-spot!) */}
            {state.originLineDrawn &&
              TLC_LANES.map((lane) => {
                const lx = plateX + (lane.xCm / 8.4) * plateW;
                const spot = state.spots.find((s) => s.laneId === lane.id);
                const isHoldingThis = holdingSpotLane === lane.id;
                const liveRadius = isHoldingThis
                  ? Math.min(13, 3.5 + holdElapsedMs / 95)
                  : spot
                  ? spot.overloaded
                    ? 8.5
                    : 4.2
                  : 0;
                const geom = spot ? checkSpotGeometry(spot.xCm, state.spots, lane.id) : null;
                return (
                  <g
                    key={lane.id}
                    style={{ cursor: 'crosshair' }}
                    onPointerDown={(e) => handleLaneTickDown(e, lane.id, lane.xCm)}
                  >
                    <line x1={lx} y1={originY - 5} x2={lx} y2={originY + 5} stroke="#334155" strokeWidth={1.3} />
                    <circle cx={lx} cy={originY} r={14} fill="transparent" />
                    {(spot || isHoldingThis) && (
                      <circle
                        cx={lx}
                        cy={originY}
                        r={liveRadius}
                        fill={
                          isHoldingThis && holdElapsedMs > 700
                            ? '#EF4444'
                            : spot?.overloaded
                            ? '#F59E0B'
                            : '#38BDF8'
                        }
                        fillOpacity={isHoldingThis ? 0.55 : 0.42}
                        stroke={spot?.overloaded ? '#B45309' : '#0284C7'}
                        strokeWidth={1.2}
                      />
                    )}
                    <text x={lx} y={plateY + plateH - 5} textAnchor="middle" fontSize={11.5} fontWeight={900} fill="#0F172A" direction="ltr">
                      {lane.label}
                    </text>
                    {geom?.nearEdge && (
                      <text x={lx} y={originY - 12} textAnchor="middle" fontSize={10} fontWeight={900} fill="#DC2626">
                        !
                      </text>
                    )}
                  </g>
                );
              })}

            {/* Evaporation dry puff animation */}
            {evapPuff && (
              <circle
                key={evapPuff.key}
                cx={evapPuff.x}
                cy={evapPuff.y}
                r={13}
                fill="none"
                stroke="#0EA5E9"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                opacity={0.75}
                pointerEvents="none"
              />
            )}

            {/* Dragged writer preview */}
            {dragItem?.kind === 'origin_writer' && (
              <line
                x1={plateX + 6}
                y1={Math.max(plateY + 140, Math.min(plateY + plateH - 6, dragPos.y))}
                x2={plateX + plateW - 6}
                y2={Math.max(plateY + 140, Math.min(plateY + plateH - 6, dragPos.y))}
                stroke={state.writingTool === 'ink_pen' ? '#2563EB' : '#059669'}
                strokeWidth={2}
                strokeDasharray="4 2"
                pointerEvents="none"
              />
            )}
          </g>
        )}

        {/* Right Info Card: Active Capillary + Waste Bin */}
        <g>
          <rect x={510} y={30} width={66} height={228} rx={11} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.6} />
          <g
            style={{ cursor: 'pointer' }}
            onClick={() => onPickFreshCapillary()}
          >
            <rect
              x={517}
              y={46}
              width={52}
              height={84}
              rx={9}
              fill={state.capillaryFresh ? '#ECFDF5' : '#F1F5F9'}
              stroke={state.capillaryFresh ? '#059669' : '#94A3B8'}
              strokeWidth={1.8}
            />
            <line x1={533} y1={60} x2={533} y2={98} stroke="#475569" strokeWidth={2.2} />
            <line x1={543} y1={60} x2={543} y2={98} stroke="#475569" strokeWidth={2.2} />
            <line x1={553} y1={60} x2={553} y2={98} stroke="#475569" strokeWidth={2.2} />
            <text x={543} y={118} textAnchor="middle" fontSize={10} fontWeight={800} fill="#0F172A">
              {isAr ? 'شعري جديد' : 'Fresh cap.'}
            </text>
          </g>
          <text x={543} y={158} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#475569">
            {isAr ? 'المحمّل:' : 'Loaded:'}
          </text>
          <text x={543} y={178} textAnchor="middle" fontSize={14} fontWeight={900} fill="#0284C7" direction="ltr">
            {state.capillaryLoadedVial ?? '—'}
          </text>
          <text x={543} y={208} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#334155" direction="ltr">
            {state.spots.length}/6
          </text>
        </g>

        {/* Bottom Vial Rack */}
        <rect x={26} y={286} width={376} height={74} rx={12} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1.3} />
        {(Object.keys(VIAL_POSITIONS) as TlcVialId[]).map((vid) => {
          const vp = VIAL_POSITIONS[vid];
          const isLoaded = state.capillaryLoadedVial === vid;
          return (
            <g
              key={vid}
              style={{ cursor: 'pointer' }}
              onClick={() => onDipCapillary(vid)}
            >
              <rect
                x={vp.x - 20}
                y={vp.y - 32}
                width={40}
                height={52}
                rx={7}
                fill="#FFFFFF"
                stroke={isLoaded ? vp.color : '#475569'}
                strokeWidth={isLoaded ? 2.6 : 1.6}
              />
              <rect x={vp.x - 17} y={vp.y - 6} width={34} height={23} rx={4} fill={vp.color} fillOpacity={0.28} />
              <text x={vp.x} y={vp.y - 12} textAnchor="middle" fontSize={12} fontWeight={900} fill="#0F172A" direction="ltr">
                {vid}
              </text>
              <text x={vp.x} y={vp.y + 11} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#1E293B" direction="ltr">
                {vid === 'U' ? '10' : vid === 'Lim' ? '0.1' : '1.0'}
              </text>
            </g>
          );
        })}

        {/* Active Draggable Capillary */}
        <g
          transform={`translate(${capPos.x}, ${capPos.y})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, { kind: 'capillary' }, capPos.x, capPos.y)}
        >
          <rect x={-32} y={-26} width={64} height={52} rx={10} fill="#FFFFFF" stroke="#0284C7" strokeWidth={2} />
          <line x1={0} y1={-17} x2={0} y2={11} stroke="#475569" strokeWidth={3.2} strokeLinecap="round" />
          {state.capillaryLoadedVial && (
            <line x1={0} y1={0} x2={0} y2={11} stroke="#0284C7" strokeWidth={2.6} />
          )}
          <text x={0} y={22} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#0369A1" direction="ltr">
            {state.capillaryLoadedVial ?? (state.capillaryFresh ? 'CLEAN' : 'EMPTY')}
          </text>
        </g>

        {/* Glass Waste Bin */}
        <g
          style={{ cursor: 'pointer' }}
          onClick={() => onDiscardCapillary()}
        >
          <rect x={508} y={286} width={68} height={74} rx={11} fill="#FEF2F2" stroke="#DC2626" strokeWidth={2} />
          <text x={542} y={322} textAnchor="middle" fontSize={20}>🗑</text>
          <text x={542} y={348} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#991B1B">
            {isAr ? 'سلة الزجاج' : 'Glass bin'}
          </text>
        </g>

        {/* Spot hold duration gauge (live visual feedback) */}
        {holdingSpotLane && (
          <g pointerEvents="none">
            <rect x={260} y={4} width={176} height={22} rx={11} fill="#0F172A" />
            <text
              x={348}
              y={18.5}
              textAnchor="middle"
              fontSize={10}
              fontWeight={800}
              fill={holdElapsedMs > 700 ? '#FCA5A5' : '#6EE7B7'}
              direction="ltr"
            >
              {holdElapsedMs} ms {holdElapsedMs > 700 ? '(OVERLOAD!)' : '(OK crisp)'}
            </text>
          </g>
        )}

        {/* Training Mode Ghost Cues */}
        {!state.plateOnMat &&
          renderGhostCue(348, 130, 348, 180, isAr ? 'اسحب الصفيحة' : 'Place plate')}
        {state.plateOnMat &&
          !state.originLineDrawn &&
          renderGhostCue(120, 210, 280, 232, isAr ? 'ارسم خط الأساس' : 'Draw baseline')}
        {state.originLineDrawn &&
          state.spots.length === 0 &&
          !state.capillaryLoadedVial &&
          renderGhostCue(543, 86, 64, 302, isAr ? 'اختر ثم اغمس' : 'Pick & dip S1')}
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
  /* STAGE 4: UV Cabinet (254 / 365 nm) & Reversible Iodine Vapor Chamber       */
  /* -------------------------------------------------------------------------- */
  const renderDetectStage = () => {
    const inIodine = state.plateInIodineJar;
    const platePos =
      dragItem?.kind === 'plate_iodine'
        ? { x: dragPos.x, y: dragPos.y }
        : inIodine
        ? { x: 480, y: 204 }
        : { x: 202, y: 192 };

    const activeViewMode: TlcDetectMode = inIodine ? 'iodine' : state.detectMode;
    const uvActive = !inIodine && (state.detectMode === 'uv254' || state.detectMode === 'uv365');
    const plateBg =
      activeViewMode === 'uv254'
        ? '#4ADE80'
        : activeViewMode === 'uv365'
        ? '#1E1B4B'
        : activeViewMode === 'iodine'
        ? '#FEF3C7'
        : '#FFFFFF';

    const cabinetBg =
      state.detectMode === 'uv254'
        ? '#052E16'
        : state.detectMode === 'uv365'
        ? '#0F0A2C'
        : '#E2E8F0';

    const plateW = 148;
    const plateH = 194;
    const px = platePos.x - plateW / 2;
    const py = platePos.y - plateH / 2;
    const originY = py + plateH - (state.originLineCm / 10) * plateH;
    const frontY = py + plateH - (state.frontPct / 100) * plateH;

    return (
      <g>
        <rect x={14} y={14} width={572} height={362} rx={14} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1.5} />

        {/* Left: Enclosed UV Viewing Cabinet */}
        <g>
          <rect x={42} y={42} width={316} height={272} rx={14} fill={cabinetBg} stroke="#334155" strokeWidth={3} />
          <text x={200} y={67} textAnchor="middle" fontSize={13} fontWeight={900} fill={uvActive ? '#E2E8F0' : '#0F172A'}>
            {isAr ? 'خزانة الكشف بـ ' : 'UV Viewing Cabinet — '}
            <tspan direction="ltr" unicodeBidi="isolate">
              {state.detectMode === 'uv254'
                ? 'UV 254 nm'
                : state.detectMode === 'uv365'
                ? 'UV 365 nm'
                : 'Visible Light'}
            </tspan>
          </text>

          {/* Shield Latch Badge */}
          <g
            style={{ cursor: 'pointer' }}
            onClick={() => onToggleUvShield()}
          >
            <rect
              x={52}
              y={324}
              width={142}
              height={34}
              rx={10}
              fill={state.uvShieldOn ? '#059669' : '#DC2626'}
            />
            <text x={123} y={345} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#FFFFFF">
              {state.uvShieldOn
                ? isAr ? '🛡 درع UV مغلق' : '🛡 UV Shield ON'
                : isAr ? '⚠️ درع UV مفتوح' : '⚠️ UV Shield OFF'}
            </text>
          </g>

          {/* Quick mode pills inside cabinet deck */}
          {(['visible', 'uv254', 'uv365'] as TlcDetectMode[]).map((m, idx) => (
            <g
              key={m}
              style={{ cursor: 'pointer' }}
              onClick={() => onSetDetectMode(m)}
            >
              <rect
                x={200 + idx * 54}
                y={324}
                width={50}
                height={34}
                rx={8}
                fill={state.detectMode === m && !inIodine ? '#0284C7' : '#FFFFFF'}
                stroke="#64748B"
                strokeWidth={1.4}
              />
              <text
                x={225 + idx * 54}
                y={346}
                textAnchor="middle"
                fontSize={11.5}
                fontWeight={900}
                fill={state.detectMode === m && !inIodine ? '#FFFFFF' : '#0F172A'}
                direction="ltr"
              >
                {m === 'visible' ? 'VIS' : m === 'uv254' ? '254' : '365'}
              </text>
            </g>
          ))}
        </g>

        {/* Right: Sealed Amber Iodine (I₂) Vapor Chamber */}
        <g>
          <rect x={392} y={76} width={174} height={238} rx={12} fill="#FEF3C7" fillOpacity={0.62} stroke="#B45309" strokeWidth={2.5} />
          <rect x={384} y={62} width={190} height={18} rx={5} fill="#78350F" />
          {/* I2 crystals */}
          <g fill="#451A03" opacity={0.7}>
            <circle cx={426} cy={302} r={5} />
            <circle cx={444} cy={304} r={4} />
            <circle cx={478} cy={301} r={5.5} />
            <circle cx={512} cy={303} r={4.5} />
            <circle cx={536} cy={302} r={4} />
          </g>
          <text x={479} y={335} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#78350F">
            {isAr ? 'حجرة بخار اليود ' : 'Iodine Vapor '}
            <tspan direction="ltr" unicodeBidi="isolate">I₂</tspan>
          </text>
          <text x={479} y={353} textAnchor="middle" fontSize={11} fontWeight={800} fill="#92400E" direction="ltr" unicodeBidi="isolate">
            Stain: {Math.round(state.iodineStainIntensity * 100)}%
          </text>
        </g>

        {/* Draggable Developed TLC Plate */}
        <g
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, { kind: 'plate_iodine' }, platePos.x, platePos.y)}
        >
          <rect x={px} y={py} width={plateW} height={plateH} rx={4} fill={plateBg} stroke="#334155" strokeWidth={2} />
          <line x1={px + 4} y1={originY} x2={px + plateW - 4} y2={originY} stroke={uvActive ? '#064E3B' : '#475569'} strokeWidth={1.3} strokeDasharray="3 2" />
          <line x1={px + 4} y1={frontY} x2={px + plateW - 4} y2={frontY} stroke={uvActive ? '#064E3B' : '#475569'} strokeWidth={1.3} />

          {/* Bare-hand fingerprint lipid smudges dramatically revealed in I₂ vapor! */}
          {state.bareHandSmudge && activeViewMode === 'iodine' && (
            <g opacity={0.45 * Math.max(0.3, state.iodineStainIntensity)}>
              <ellipse cx={px + 26} cy={py + 46} rx={12} ry={16} fill="#92400E" />
              <ellipse cx={px + plateW - 24} cy={py + 52} rx={12} ry={16} fill="#92400E" />
            </g>
          )}

          {renderBandsOnPlate({
            bands,
            plateX: px,
            plateY: py,
            plateW,
            plateH,
            originCm: state.originLineCm,
            frontPct: state.frontPct,
            mode: activeViewMode,
            iodineIntensity: state.iodineStainIntensity,
            submergedFailure: state.submergedOriginFailure,
            usedInkPen: state.usedInkPen,
            showIdentityTags: state.mode === 'training',
            onBandClick: (band) => {
              if (activeViewMode === 'uv254') {
                const match = state.spots.find((s) => s.laneId === band.laneId);
                if (match) onTraceSpot(match.id);
              }
            },
          })}

          {/* Lane codes along bottom */}
          {TLC_LANES.map((lane) => {
            const lx = px + (lane.xCm / 8.4) * plateW;
            return (
              <text
                key={lane.id}
                x={lx}
                y={py + plateH - 4}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={900}
                fill={activeViewMode === 'uv365' ? '#E0E7FF' : '#0F172A'}
                direction="ltr"
              >
                {lane.label}
              </text>
            );
          })}
        </g>

        {/* Ghost Cues */}
        {!state.uvShieldOn &&
          renderGhostCue(124, 326, 124, 290, isAr ? 'أغلق الدرع أولاً' : 'Close UV shield')}
        {state.uvShieldOn &&
          !state.visitedUv254 &&
          renderGhostCue(279, 326, 202, 232, isAr ? 'شغّل 254 nm' : 'Switch UV 254')}
        {state.visitedUv254 &&
          !state.visitedUv365 &&
          renderGhostCue(333, 326, 212, 165, isAr ? 'اكشف 365 nm' : 'Check UV 365')}
        {state.visitedUv365 &&
          !state.visitedIodine &&
          renderGhostCue(260, 192, 468, 192, isAr ? 'اسحب لليود I₂' : 'Move to I₂ jar')}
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
      ? '12 14 576 358'
      : state.stage === 'develop'
      ? '42 14 528 344'
      : state.stage === 'detect'
      ? '24 28 552 340'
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

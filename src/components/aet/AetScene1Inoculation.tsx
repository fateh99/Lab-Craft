import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { Language } from '../../types/lab';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { clientToSvgPoint as mapClientToSvg } from '../../utils/kineticPointer';
import {
  AET_CATEGORIES,
  AetOrganismId,
  AetState,
  isAetScene1Complete,
} from '../../engine/aetEngine';

interface AetScene1InoculationProps {
  lang: Language;
  state: AetState;
  onUncapBottle: (bottleId: AetOrganismId) => void;
  onAttachTip: () => void;
  onAspirateChallenge: (organism: AetOrganismId) => void;
  onDispenseBottle: (bottleId: AetOrganismId) => void;
  onEjectTip: () => void;
  onShakeBottle: (bottleId: AetOrganismId, deltaDist: number) => void;
  onAdvanceToScene2: () => void;
}

type DragTarget = 'pipette' | 'bottle_pa' | 'bottle_ca' | 'cap_pa' | 'cap_ca' | null;

type HoldZone =
  | { kind: 'vial'; org: AetOrganismId; cx: number; cy: number }
  | { kind: 'bottle'; org: AetOrganismId; cx: number; cy: number }
  | null;

const DESKTOP_VB = { w: 840, h: 420 };
const HOLD_DURATION_MS = 520;
const CAP_SWIPE_THRESHOLD_SVG = 24;

export const AetScene1Inoculation: React.FC<AetScene1InoculationProps> = ({
  lang,
  state,
  onUncapBottle,
  onAttachTip,
  onAspirateChallenge,
  onDispenseBottle,
  onEjectTip,
  onShakeBottle,
  onAdvanceToScene2,
}) => {
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const profile = AET_CATEGORIES[state.categoryId];

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.w;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.h;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<DragTarget>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [capLiftDy, setCapLiftDy] = useState<number>(0);
  const [holdZone, setHoldZone] = useState<HoldZone>(null);
  const [holdProgress, setHoldProgress] = useState<number>(0); // 0..1

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastShakePosRef = useRef<{ x: number; y: number } | null>(null);
  const holdStartMsRef = useRef<number | null>(null);
  const holdCompletedRef = useRef<boolean>(false);
  const holdZoneRef = useRef<HoldZone>(null);

  const sceneComplete = isAetScene1Complete(state);

  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        trayTop: 320, // ~57% top bench, ~43% bottom tools tray
        bottles: {
          pa: { x: 118, y: 176, w: 92, h: 120 },
          ca: { x: 302, y: 176, w: 92, h: 120 },
        },
        volumeBanner: { x: 210, y: 58 },
        tipBox: { x: 74, y: 392 },
        vialPa: { x: 210, y: 392 },
        vialCa: { x: 346, y: 392 },
        pipette: { x: 132, y: 484 },
        ejectBin: { x: 304, y: 484 },
      };
    }
    return {
      trayTop: 256,
      bottles: {
        pa: { x: 266, y: 144, w: 98, h: 114 },
        ca: { x: 574, y: 144, w: 98, h: 114 },
      },
      volumeBanner: { x: 420, y: 44 },
      tipBox: { x: 112, y: 334 },
      vialPa: { x: 266, y: 334 },
      vialCa: { x: 420, y: 334 },
      pipette: { x: 574, y: 334 },
      ejectBin: { x: 728, y: 334 },
    };
  }, [isPortrait]);

  const clientToSvgPoint = (clientX: number, clientY: number, pointerType: string) =>
    mapClientToSvg(svgRef.current, clientX, clientY, pointerType, vbW, vbH);

  // Press-hold timer loop for realistic aspiration & dispensing
  useEffect(() => {
    if (!holdZone || dragging !== 'pipette') {
      setHoldProgress(0);
      holdStartMsRef.current = null;
      holdCompletedRef.current = false;
      return;
    }

    holdStartMsRef.current = performance.now();
    holdCompletedRef.current = false;
    let rafId = 0;

    const tick = (now: number) => {
      if (!holdStartMsRef.current || holdCompletedRef.current) return;
      const elapsed = now - holdStartMsRef.current;
      const pct = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(pct);

      if (pct >= 1) {
        holdCompletedRef.current = true;
        const z = holdZoneRef.current;
        if (z?.kind === 'vial') {
          onAspirateChallenge(z.org);
        } else if (z?.kind === 'bottle') {
          onDispenseBottle(z.org);
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [holdZone, dragging, onAspirateChallenge, onDispenseBottle]);

  const detectPipetteHoldZone = (tipX: number, tipY: number): HoldZone => {
    // Check ATCC vials (when clean tip ready to aspirate)
    if (
      state.s1TipState === 'clean' &&
      !state.bottles.pa.inoculated &&
      Math.hypot(tipX - layout.vialPa.x, tipY - (layout.vialPa.y - 12)) < 48
    ) {
      return { kind: 'vial', org: 'pa', cx: layout.vialPa.x, cy: layout.vialPa.y - 16 };
    }
    if (
      state.s1TipState === 'clean' &&
      !state.bottles.ca.inoculated &&
      Math.hypot(tipX - layout.vialCa.x, tipY - (layout.vialCa.y - 12)) < 48
    ) {
      return { kind: 'vial', org: 'ca', cx: layout.vialCa.x, cy: layout.vialCa.y - 16 };
    }
    // Check uncapped product bottles (when loaded with matching challenge)
    if (
      state.s1TipState === 'loaded_pa' &&
      state.bottles.pa.uncapped &&
      !state.bottles.pa.inoculated &&
      Math.hypot(tipX - layout.bottles.pa.x, tipY - (layout.bottles.pa.y - 54)) < 58
    ) {
      return {
        kind: 'bottle',
        org: 'pa',
        cx: layout.bottles.pa.x,
        cy: layout.bottles.pa.y - 62,
      };
    }
    if (
      state.s1TipState === 'loaded_ca' &&
      state.bottles.ca.uncapped &&
      !state.bottles.ca.inoculated &&
      Math.hypot(tipX - layout.bottles.ca.x, tipY - (layout.bottles.ca.y - 54)) < 58
    ) {
      return {
        kind: 'bottle',
        org: 'ca',
        cx: layout.bottles.ca.x,
        cy: layout.bottles.ca.y - 62,
      };
    }
    return null;
  };

  const updateHoldZone = (nextZone: HoldZone) => {
    const prev = holdZoneRef.current;
    const same =
      prev?.kind === nextZone?.kind && prev?.org === nextZone?.org;
    if (!same) {
      holdZoneRef.current = nextZone;
      setHoldZone(nextZone);
    }
  };

  const startDrag = (target: DragTarget, e: React.PointerEvent<SVGGElement>) => {
    if (!target) return;
    if (target === 'cap_pa' && (state.bottles.pa.uncapped || state.bottles.pa.inoculated)) {
      return;
    }
    if (target === 'cap_ca' && (state.bottles.ca.uncapped || state.bottles.ca.inoculated)) {
      return;
    }
    if (target === 'bottle_pa' && (!state.bottles.pa.inoculated || state.bottles.pa.homogenized)) {
      return;
    }
    if (target === 'bottle_ca' && (!state.bottles.ca.inoculated || state.bottles.ca.homogenized)) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = clientToSvgPoint(e.clientX, e.clientY, e.pointerType);
    setDragging(target);
    setDragPos(pt);
    setCapLiftDy(0);
    dragStartRef.current = pt;
    lastShakePosRef.current = pt;
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    e.preventDefault();
    const pt = clientToSvgPoint(e.clientX, e.clientY, e.pointerType);

    if (dragging === 'cap_pa' || dragging === 'cap_ca') {
      const start = dragStartRef.current;
      if (start) {
        const dy = Math.min(4, Math.max(-44, pt.y - start.y));
        setCapLiftDy(dy);
        if (dy <= -CAP_SWIPE_THRESHOLD_SVG) {
          const bottleId: AetOrganismId = dragging === 'cap_pa' ? 'pa' : 'ca';
          onUncapBottle(bottleId);
          setDragging(null);
          setDragPos(null);
          setCapLiftDy(0);
          dragStartRef.current = null;
        }
      }
      return;
    }

    if (dragging === 'bottle_pa' || dragging === 'bottle_ca') {
      const bottleId: AetOrganismId = dragging === 'bottle_pa' ? 'pa' : 'ca';
      const base = layout.bottles[bottleId];
      // Horizontal shake lane with subtle vertical freedom
      const clampedX = Math.max(base.x - 46, Math.min(base.x + 46, pt.x));
      const clampedY = Math.max(base.y - 16, Math.min(base.y + 16, pt.y));
      setDragPos({ x: clampedX, y: clampedY });

      const prev = lastShakePosRef.current;
      if (prev) {
        const dx = Math.abs(pt.x - prev.x);
        const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
        if (dist >= 4) {
          onShakeBottle(bottleId, Math.max(dx * 1.15, dist));
          lastShakePosRef.current = pt;
        }
      }
      return;
    }

    if (dragging === 'pipette') {
      setDragPos(pt);
      const tipX = pt.x - 14;
      const tipY = pt.y + 26;
      // Instant snap-on when touching sterile Tip Box with no tip
      if (
        state.s1TipState === 'none' &&
        Math.hypot(tipX - layout.tipBox.x, tipY - layout.tipBox.y) < 46
      ) {
        onAttachTip();
      }
      updateHoldZone(detectPipetteHoldZone(tipX, tipY));
      return;
    }

    setDragPos(pt);
  };

  const cancelPointer = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    updateHoldZone(null);
    setDragging(null);
    setDragPos(null);
    setCapLiftDy(0);
    dragStartRef.current = null;
    lastShakePosRef.current = null;
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    e.preventDefault();
    safeReleasePointerCapture(svgRef.current, e.pointerId);

    const pt = dragPos ?? clientToSvgPoint(e.clientX, e.clientY, e.pointerType);

    if (dragging === 'pipette') {
      const tipX = pt.x - 14;
      const tipY = pt.y + 26;
      const alreadyCompletedHold = holdCompletedRef.current;

      if (Math.hypot(tipX - layout.tipBox.x, tipY - layout.tipBox.y) < 54) {
        onAttachTip();
      } else if (Math.hypot(tipX - layout.ejectBin.x, tipY - layout.ejectBin.y) < 58) {
        onEjectTip();
      } else if (!alreadyCompletedHold) {
        // Also evaluate drop targets for mistake detection (tip reuse, capped bottle, wrong bottle)
        if (Math.hypot(tipX - layout.vialPa.x, tipY - layout.vialPa.y) < 54) {
          onAspirateChallenge('pa');
        } else if (Math.hypot(tipX - layout.vialCa.x, tipY - layout.vialCa.y) < 54) {
          onAspirateChallenge('ca');
        } else if (
          Math.hypot(tipX - layout.bottles.pa.x, tipY - (layout.bottles.pa.y - 26)) < 68
        ) {
          onDispenseBottle('pa');
        } else if (
          Math.hypot(tipX - layout.bottles.ca.x, tipY - (layout.bottles.ca.y - 26)) < 68
        ) {
          onDispenseBottle('ca');
        }
      }
    }

    updateHoldZone(null);
    setDragging(null);
    setDragPos(null);
    setCapLiftDy(0);
    dragStartRef.current = null;
    lastShakePosRef.current = null;
  };

  const guidanceText = useMemo(() => {
    if (sceneComplete) {
      return isAr
        ? 'اكتمل التلقيح (0.5% ≤ 1%) والمزج المتجانس للعبوتين ✓ — انتقل للمرحلة 2 (معادلة D/E وقرص 28 يوماً)'
        : 'Both 20 mL bottles inoculated (0.5% vol) & homogenized ✓ — proceed to 28-Day Neutralization';
    }
    if (state.s1TipState === 'used_pa' || state.s1TipState === 'used_ca') {
      return isAr
        ? 'اسحب الماصة إلى سلة الأقماع لتفريغ القمع المستعمل قبل تبديل السلالة'
        : 'Drag the micropipette to the Tip Eject Bin to discard the used tip before switching strains';
    }
    if (!state.bottles.pa.inoculated || !state.bottles.ca.inoculated) {
      const nextOrg: AetOrganismId = !state.bottles.pa.inoculated ? 'pa' : 'ca';
      const nextBottle = state.bottles[nextOrg];
      const nextLabel =
        nextOrg === 'pa' ? 'P. aeruginosa (ATCC 9027)' : 'C. albicans (ATCC 10231)';

      if (!nextBottle.uncapped) {
        return isAr
          ? `اسحب غطاء عبوة ${nextOrg === 'pa' ? 'PA' : 'CA'} (20 mL) للأعلى لفتحها قبل التلقيح`
          : `Swipe/drag the ${nextOrg === 'pa' ? 'PA' : 'CA'} (20 mL) bottle cap upward to uncap it`;
      }
      if (state.s1TipState === 'none') {
        return isAr
          ? 'اسحب الماصة (\u2066100 µL\u2069) إلى صندوق الأقماع المعقّمة لتركيب قمع جديد'
          : 'Drag the 100 µL micropipette onto the Sterile Tip Box to snap on a fresh tip';
      }
      if (state.s1TipState === 'clean') {
        return isAr
          ? `اسحب الماصة داخل قارورة \u2066${nextLabel}\u2069 وثبّت إصبعك لسحب \u2066100 µL (0.1 mL)\u2069`
          : `Drag into ${nextLabel} vial and press-hold to aspirate 100 µL (0.1 mL = 0.5%)`;
      }
      const loadedLabel =
        state.s1TipState === 'loaded_pa' ? 'P. aeruginosa (ATCC 9027)' : 'C. albicans (ATCC 10231)';
      return isAr
        ? `اسحب الماصة فوق عنق عبوة \u2066${loadedLabel}\u2069 المفتوحة وثبّت إصبعك للتفريغ`
        : `Hold the loaded pipette over the uncapped ${loadedLabel} bottle neck to dispense`;
    }
    if (!state.bottles.pa.homogenized || !state.bottles.ca.homogenized) {
      return isAr
        ? 'أمسك كل عبوة مستحضر ملقّحة وهزّها أفقياً يميناً ويساراً حتى تمتلئ حلقة التجانس 100%'
        : 'Grab each inoculated 20 mL bottle and shake horizontally back-and-forth until homogenization hits 100%';
    }
    return isAr
      ? 'أفرغ القمع في سلة الأقماع لإكمال المرحلة الأولى'
      : 'Discard the pipette tip in the Tip Eject Bin to complete Stage 1';
  }, [sceneComplete, state, isAr]);

  const pipettePos =
    dragging === 'pipette' && dragPos ? dragPos : layout.pipette;

  // Compute plunger stroke offset during press-hold
  const plungerPressPx =
    holdZone?.kind === 'bottle'
      ? holdProgress * 7
      : holdZone?.kind === 'vial'
      ? (1 - holdProgress) * 6
      : 0;

  // Compute liquid level inside pipette tip (0..1)
  const tipFillRatio =
    state.s1TipState === 'loaded_pa' || state.s1TipState === 'loaded_ca'
      ? holdZone?.kind === 'bottle'
        ? Math.max(0.1, 1 - holdProgress)
        : 0.9
      : holdZone?.kind === 'vial'
      ? holdProgress * 0.9
      : 0;

  const tipLiquidColor =
    state.s1TipState === 'loaded_pa' || holdZone?.org === 'pa'
      ? '#0d9488'
      : state.s1TipState === 'loaded_ca' || holdZone?.org === 'ca'
      ? '#d97706'
      : '#38bdf8';

  const renderProductBottle = (org: AetOrganismId) => {
    const bState = state.bottles[org];
    const base = layout.bottles[org];
    const isDraggingBottle = dragging === (org === 'pa' ? 'bottle_pa' : 'bottle_ca');
    const isDraggingCap = dragging === (org === 'pa' ? 'cap_pa' : 'cap_ca');
    const pos = isDraggingBottle && dragPos ? dragPos : { x: base.x, y: base.y };
    const tiltDeg = isDraggingBottle
      ? Math.max(-16, Math.min(16, (pos.x - base.x) * 0.38))
      : 0;
    const sloshTilt = isDraggingBottle ? Math.max(-9, Math.min(9, (pos.x - base.x) * 0.24)) : 0;

    const accent = org === 'pa' ? '#0d9488' : '#d97706';
    const strainCode = org === 'pa' ? 'P. aeruginosa' : 'C. albicans';
    const atccCode = org === 'pa' ? 'ATCC 9027' : 'ATCC 10231';
    const canUncap = !bState.uncapped && !bState.inoculated;
    const canShake = bState.inoculated && !bState.homogenized;
    const isDropHighlight =
      dragging === 'pipette' &&
      bState.uncapped &&
      ((org === 'pa' && state.s1TipState === 'loaded_pa') ||
        (org === 'ca' && state.s1TipState === 'loaded_ca'));

    const ringRadius = 64;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringDashOffset = ringCircumference * (1 - bState.homogenizePct / 100);

    const statusLabel = bState.homogenized
      ? isAr
        ? 'متجانس 100% ✓'
        : 'Homogenized 100% ✓'
      : bState.inoculated
      ? isAr
        ? `هزّ أفقياً (${bState.homogenizePct}%)`
        : `Shake Side-to-Side (${bState.homogenizePct}%)`
      : bState.uncapped
      ? isAr
        ? 'مفتوح · بانتظار 100 µL'
        : 'Uncapped · Ready 100 µL'
      : isAr
      ? 'اسحب الغطاء للأعلى ↑'
      : 'Swipe Cap Up ↑';

    return (
      <g key={org} transform={`translate(${pos.x}, ${pos.y})`}>
        {/* Live Circular Homogenization Progress Ring (when inoculated & shaking) */}
        {bState.inoculated && (
          <g>
            <circle
              cx={0}
              cy={4}
              r={ringRadius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth={5.5}
            />
            <circle
              cx={0}
              cy={4}
              r={ringRadius}
              fill="none"
              stroke={bState.homogenized ? '#10b981' : accent}
              strokeWidth={5.5}
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
              transform="rotate(-90 0 4)"
            />
          </g>
        )}

        <g
          data-testid={`aet-bottle-${org}`}
          transform={`rotate(${tiltDeg})`}
          className={canShake ? 'cursor-grab active:cursor-grabbing' : ''}
          onPointerDown={(e) => startDrag(org === 'pa' ? 'bottle_pa' : 'bottle_ca', e)}
        >
          {/* Drop / Shake Highlight Halo */}
          {(isDropHighlight || canShake) && (
            <rect
              x={-base.w / 2 - 8}
              y={-base.h / 2 - 14}
              width={base.w + 16}
              height={base.h + 22}
              rx={18}
              fill={canShake ? '#fef3c7' : '#e0f2fe'}
              fillOpacity={0.48}
              stroke={canShake ? '#f59e0b' : '#0284c7'}
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}

          {/* Ground Contact Shadow */}
          <ellipse cx={0} cy={base.h / 2 + 2} rx={base.w * 0.44} ry={6} fill="#0f172a" fillOpacity={0.1} />

          {/* Threaded Borosilicate Neck */}
          <rect
            x={-16}
            y={-base.h / 2 - 6}
            width={32}
            height={20}
            rx={4}
            fill="url(#aetGlassGrad)"
            stroke="#64748b"
            strokeWidth={1.6}
          />
          {/* Neck Screw Threads */}
          <line x1={-15} y1={-base.h / 2 - 1} x2={15} y2={-base.h / 2 - 1} stroke="#94a3b8" strokeWidth={1.1} />
          <line x1={-15} y1={-base.h / 2 + 4} x2={15} y2={-base.h / 2 + 4} stroke="#94a3b8" strokeWidth={1.1} />
          {/* Open Neck Rim when Uncapped */}
          {bState.uncapped && (
            <ellipse
              cx={0}
              cy={-base.h / 2 - 6}
              rx={15}
              ry={3.8}
              fill="#0f172a"
              fillOpacity={0.22}
              stroke="#0284c7"
              strokeWidth={1.6}
            />
          )}

          {/* Bottle Shoulder & 20 mL Body Silhouette */}
          <path
            d={`M -16 ${-base.h / 2 + 12} Q -42 ${-base.h / 2 + 16} ${-base.w / 2} ${-base.h / 2 + 34} L ${-base.w / 2} ${base.h / 2 - 12} Q ${-base.w / 2} ${base.h / 2} ${-base.w / 2 + 14} ${base.h / 2} L ${base.w / 2 - 14} ${base.h / 2} Q ${base.w / 2} ${base.h / 2} ${base.w / 2} ${base.h / 2 - 12} L ${base.w / 2} ${-base.h / 2 + 34} Q 42 ${-base.h / 2 + 16} 16 ${-base.h / 2 + 12} Z`}
            fill={profile.bottleFill}
            stroke={bState.homogenized ? '#059669' : profile.bottleStroke}
            strokeWidth={bState.homogenized ? 2.4 : 1.8}
          />

          {/* Clipped 20 mL Preserved Liquid with Dynamic Sloshing Meniscus */}
          <g clipPath={`url(#aetBottleClip-${org})`}>
            <path
              d={`M ${-base.w / 2 - 6} ${-base.h / 2 + 44 + sloshTilt} Q 0 ${-base.h / 2 + 38 - sloshTilt * 0.9} ${base.w / 2 + 6} ${-base.h / 2 + 44 - sloshTilt} L ${base.w / 2 + 6} ${base.h / 2 + 4} L ${-base.w / 2 - 6} ${base.h / 2 + 4} Z`}
              fill={profile.liquidFill}
              fillOpacity={0.92}
            />
            {/* Translucent Surface Meniscus */}
            <path
              d={`M ${-base.w / 2 + 4} ${-base.h / 2 + 44 + sloshTilt} Q 0 ${-base.h / 2 + 48 - sloshTilt * 0.6} ${base.w / 2 - 4} ${-base.h / 2 + 44 - sloshTilt}`}
              fill="none"
              stroke="#ffffff"
              strokeWidth={2.2}
              strokeOpacity={0.85}
            />

            {/* Inoculum Plume & Swirling Dispersion */}
            {bState.inoculated && (
              <g>
                <ellipse
                  cx={sloshTilt * 0.9}
                  cy={14}
                  rx={bState.homogenized ? base.w * 0.42 : 11 + (bState.homogenizePct / 100) * 28}
                  ry={bState.homogenized ? 34 : 11 + (bState.homogenizePct / 100) * 20}
                  fill={accent}
                  fillOpacity={bState.homogenized ? 0.25 : 0.44}
                />
                {bState.homogenizePct > 0 && !bState.homogenized && (
                  <path
                    d={`M -24 ${10 + sloshTilt * 0.4} Q 0 ${-6 - sloshTilt * 0.5} 24 ${10 - sloshTilt * 0.4} Q 0 24 -24 10`}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={2.2}
                    strokeOpacity={0.8}
                  />
                )}
              </g>
            )}
          </g>

          {/* Crisp Graduated Volume Markings (positioned cleanly above & below clinical label) */}
          {[
            { y: -base.h / 2 + 37, lbl: '20' },
            { y: base.h / 2 - 11, lbl: '5' },
          ].map((m) => (
            <g key={m.lbl}>
              <line
                x1={-base.w / 2 + 4}
                y1={m.y}
                x2={-base.w / 2 + 12}
                y2={m.y}
                stroke="#475569"
                strokeWidth={1.1}
                strokeOpacity={0.78}
              />
              <text
                x={-base.w / 2 + 14}
                y={m.y + 3}
                fontSize={7.5}
                fontWeight={800}
                fill="#475569"
                direction="ltr"
              >
                {m.lbl}
              </text>
            </g>
          ))}
          {/* Subtle Right-Edge 10 / 15 mL Reference Ticks */}
          {[-base.h / 2 + 52, -base.h / 2 + 68].map((ty, idx) => (
            <line
              key={idx}
              x1={base.w / 2 - 10}
              y1={ty}
              x2={base.w / 2 - 4}
              y2={ty}
              stroke="#475569"
              strokeWidth={1}
              strokeOpacity={0.6}
            />
          ))}

          {/* Left Glass Specular Highlight Strip */}
          <path
            d={`M ${-base.w / 2 + 6} ${-base.h / 2 + 34} L ${-base.w / 2 + 10} ${-base.h / 2 + 34} L ${-base.w / 2 + 10} ${base.h / 2 - 12} L ${-base.w / 2 + 6} ${base.h / 2 - 12} Z`}
            fill="#ffffff"
            fillOpacity={0.55}
            rx={3}
          />
          <path
            d={`M ${base.w / 2 - 8} ${-base.h / 2 + 38} L ${base.w / 2 - 5} ${-base.h / 2 + 38} L ${base.w / 2 - 5} ${base.h / 2 - 16} L ${base.w / 2 - 8} ${base.h / 2 - 16} Z`}
            fill="#ffffff"
            fillOpacity={0.32}
          />

          {/* Clinical Product Label */}
          <rect
            x={-base.w / 2 + 9}
            y={-12}
            width={base.w - 18}
            height={42}
            rx={7}
            fill="#ffffff"
            fillOpacity={0.96}
            stroke="#cbd5e1"
            strokeWidth={1.1}
          />
          <text
            x={0}
            y={1}
            textAnchor="middle"
            fontSize={12.5}
            fontWeight={900}
            fill="#0f172a"
            direction="ltr"
            unicodeBidi="isolate"
          >
            {org === 'pa' ? 'PA · 20 mL' : 'CA · 20 mL'}
          </text>
          <text
            x={0}
            y={14}
            textAnchor="middle"
            fontSize={11}
            fontWeight={800}
            fill={accent}
            direction="ltr"
            unicodeBidi="isolate"
          >
            {atccCode}
          </text>
          <text
            x={0}
            y={25}
            textAnchor="middle"
            fontSize={8.8}
            fontWeight={700}
            fill="#475569"
            direction="ltr"
            unicodeBidi="isolate"
          >
            10⁵–10⁶ CFU/mL
          </text>

          {/* SEPARATE MOVABLE <g> SCREW CAP (Swipe Upward to Uncap — parks cleanly beside bottle base) */}
          <g
            data-testid={`aet-cap-${org}`}
            transform={
              bState.uncapped
                ? `translate(${org === 'pa' ? -(base.w / 2 + 24) : base.w / 2 + 24}, ${base.h})`
                : `translate(0, ${isDraggingCap ? capLiftDy : 0})`
            }
            className={canUncap ? 'cursor-grab active:cursor-grabbing' : ''}
            onPointerDown={(e) => startDrag(org === 'pa' ? 'cap_pa' : 'cap_ca', e)}
          >
            {/* Generous touch target around cap */}
            <rect x={-26} y={-base.h / 2 - 28} width={52} height={36} fill="transparent" />
            {canUncap && !isDraggingCap && (
              <g opacity={0.9}>
                <path
                  d={`M -6 ${-base.h / 2 - 22} L 0 ${-base.h / 2 - 28} L 6 ${-base.h / 2 - 22}`}
                  fill="none"
                  stroke={accent}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}
            <rect
              x={-18}
              y={-base.h / 2 - 18}
              width={36}
              height={16}
              rx={4}
              fill={accent}
              stroke="#0f172a"
              strokeWidth={1.4}
            />
            {/* Knurled cap grip ridges */}
            {[-11, -5, 1, 7, 13].map((rx) => (
              <line
                key={rx}
                x1={rx}
                y1={-base.h / 2 - 16}
                x2={rx}
                y2={-base.h / 2 - 4}
                stroke="#ffffff"
                strokeOpacity={0.45}
                strokeWidth={1.3}
              />
            ))}
          </g>

          {/* Falling droplet animation while press-hold dispensing */}
          {holdZone?.kind === 'bottle' && holdZone.org === org && (
            <circle
              cx={0}
              cy={-base.h / 2 + 4 + holdProgress * 36}
              r={3.8}
              fill={accent}
            />
          )}
        </g>

        {/* Primary & Status Labels Below Bottle */}
        <text
          x={0}
          y={base.h / 2 + 17}
          textAnchor="middle"
          fontSize={14.5}
          fontWeight={800}
          fill="#0f172a"
          direction="ltr"
          unicodeBidi="isolate"
        >
          {strainCode}
        </text>
        <text
          x={0}
          y={base.h / 2 + 33}
          textAnchor="middle"
          fontSize={12.5}
          fontWeight={700}
          fill={
            bState.homogenized
              ? '#059669'
              : canShake
              ? '#b45309'
              : bState.uncapped
              ? '#0369a1'
              : '#475569'
          }
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="isolate"
        >
          {statusLabel}
        </text>
      </g>
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">
      {/* Live Guidance Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              sceneComplete
                ? 'bg-emerald-500'
                : state.s1TipState === 'used_pa' || state.s1TipState === 'used_ca'
                ? 'bg-amber-500'
                : 'bg-sky-500'
            }`}
          />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 line-clamp-2 leading-snug">
            {guidanceText}
          </p>
        </div>

        {sceneComplete && (
          <button
            type="button"
            data-testid="aet-next-scene2"
            onClick={onAdvanceToScene2}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'التالي: المعادلة وقرص 28 يوماً ←' : 'Next: D/E & 28-Day Dial →'}
          </button>
        )}
      </div>

      {/* Tactile SVG Lab Bench */}
      <div className="flex-1 min-h-0 relative rounded-2xl sm:border sm:border-slate-200 bg-transparent sm:bg-slate-50 overflow-hidden sm:shadow-inner">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full touch-none select-none"
          data-testid="aet-scene1-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={cancelPointer}
          onLostPointerCapture={() => cancelPointer()}
        >
          <defs>
            <linearGradient id="aetBenchGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="aetGlassGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="40%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <linearGradient id="aetPipetteBodyGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="65%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            {(['pa', 'ca'] as const).map((org) => {
              const b = layout.bottles[org];
              return (
                <clipPath key={org} id={`aetBottleClip-${org}`}>
                  <path
                    d={`M -14 ${-b.h / 2 + 14} Q -38 ${-b.h / 2 + 18} ${-b.w / 2 + 3} ${-b.h / 2 + 35} L ${-b.w / 2 + 3} ${b.h / 2 - 12} Q ${-b.w / 2 + 3} ${b.h / 2 - 3} ${-b.w / 2 + 14} ${b.h / 2 - 3} L ${b.w / 2 - 14} ${b.h / 2 - 3} Q ${b.w / 2 - 3} ${b.h / 2 - 3} ${b.w / 2 - 3} ${b.h / 2 - 12} L ${b.w / 2 - 3} ${-b.h / 2 + 35} Q 38 ${-b.h / 2 + 18} 14 ${-b.h / 2 + 14} Z`}
                  />
                </clipPath>
              );
            })}
          </defs>

          <rect x={0} y={0} width={vbW} height={vbH} fill="url(#aetBenchGrad)" />

          {/* TOP ZONE (~58%): 20 mL Preserved Product Challenge Containers */}
          <rect
            x={isPortrait ? 3 : 14}
            y={isPortrait ? 3 : 6}
            width={vbW - (isPortrait ? 6 : 28)}
            height={layout.trayTop - (isPortrait ? 9 : 14)}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.5}
          />
          <text
            x={vbW / 2}
            y={isPortrait ? 25 : 24}
            textAnchor="middle"
            fontSize={isPortrait ? 15 : 15.5}
            fontWeight={800}
            fill="#0f172a"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr
              ? `عبوات المستحضر (\u206620 mL\u2069) — ${profile.categoryCode}`
              : `Preserved Product Bottles (20 mL) — ${profile.categoryCode}`}
          </text>

          {/* USP <51> Volume Rule Banner */}
          <g transform={`translate(${layout.volumeBanner.x}, ${layout.volumeBanner.y})`}>
            <rect
              x={isPortrait ? -194 : -224}
              y={-12}
              width={isPortrait ? 388 : 448}
              height={23}
              rx={8}
              fill="#0f172a"
            />
            <text
              x={0}
              y={3.5}
              textAnchor="middle"
              fontSize={12}
              fontWeight={800}
              fill="#38bdf8"
              direction="ltr"
              unicodeBidi="isolate"
            >
              {isPortrait
                ? '100 µL / 20 mL (0.5% ≤ 1%) → 10⁵–10⁶ CFU/mL'
                : 'USP <51> Vol Rule: 100 µL / 20 mL (0.5% ≤ 1%) → 10⁵–10⁶ CFU/mL'}
            </text>
          </g>

          {/* Render PA & CA Product Bottles */}
          {renderProductBottle('pa')}
          {renderProductBottle('ca')}

          {/* BOTTOM ZONE (~42%): Tools & ATCC Challenge Suspensions Tray */}
          <rect
            x={isPortrait ? 3 : 14}
            y={layout.trayTop}
            width={vbW - (isPortrait ? 6 : 28)}
            height={vbH - layout.trayTop - (isPortrait ? 4 : 6)}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.6}
          />
          <text
            x={vbW / 2}
            y={layout.trayTop + 20}
            textAnchor="middle"
            fontSize={14}
            fontWeight={800}
            fill="#475569"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr
              ? 'صينية سلالات التحدي (\u2066~10⁸ CFU/mL\u2069) والماصة (\u2066100 µL\u2069)'
              : 'ATCC Inoculum Vials (~10⁸ CFU/mL) & 100 µL Micropipette Tray'}
          </text>

          {/* 1. High-Detail Sterile Tip Box */}
          <g
            data-testid="aet-tip-box"
            transform={`translate(${layout.tipBox.x}, ${layout.tipBox.y})`}
          >
            {/* Open translucent lid behind rack */}
            <path
              d="M -34 -22 L -28 -36 L 28 -36 L 34 -22 Z"
              fill="#bae6fd"
              fillOpacity={0.55}
              stroke="#0284c7"
              strokeWidth={1.2}
            />
            <rect
              x={-36}
              y={-22}
              width={72}
              height={42}
              rx={8}
              fill="#e0f2fe"
              stroke={state.s1TipState === 'none' ? '#0284c7' : '#94a3b8'}
              strokeWidth={state.s1TipState === 'none' ? 2.5 : 1.5}
            />
            {/* Tip Rack Holes */}
            {[0, 1, 2, 3].map((col) =>
              [0, 1].map((row) => (
                <g key={`${col}-${row}`}>
                  <circle
                    cx={-22.5 + col * 15}
                    cy={-8 + row * 14}
                    r={4.8}
                    fill="#0284c7"
                  />
                  <circle
                    cx={-22.5 + col * 15}
                    cy={-8 + row * 14}
                    r={2.2}
                    fill="#e0f2fe"
                  />
                </g>
              ))
            )}
            <text
              x={0}
              y={38}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'أقماع معقّمة' : 'Tip Box'}
            </text>
            <text
              x={0}
              y={54}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#0369a1"
              direction="ltr"
              unicodeBidi="isolate"
            >
              100 µL
            </text>
          </g>

          {/* 2. High-Detail P. aeruginosa ATCC 9027 Challenge Vial */}
          <g
            data-testid="aet-vial-pa"
            data-tour="aet-vials"
            transform={`translate(${layout.vialPa.x}, ${layout.vialPa.y})`}
          >
            {/* Crimp Septum Cap */}
            <rect x={-13} y={-35} width={26} height={10} rx={3} fill="#0d9488" stroke="#0f172a" strokeWidth={1.1} />
            <ellipse cx={0} cy={-35} rx={11} ry={2.4} fill="#5eead4" />
            {/* Glass Vial Body */}
            <rect
              x={-19}
              y={-25}
              width={38}
              height={47}
              rx={8}
              fill="url(#aetGlassGrad)"
              stroke="#0f766e"
              strokeWidth={1.9}
            />
            {/* Turbid Inoculum Liquid + Meniscus */}
            <rect x={-16} y={-3} width={32} height={22} rx={5} fill="#5eead4" fillOpacity={0.78} />
            <ellipse cx={0} cy={-3} rx={15} ry={2.8} fill="#99f6e4" />
            {/* Glass Specular Highlight */}
            <rect x={-14} y={-21} width={3.5} height={38} rx={1.5} fill="#ffffff" fillOpacity={0.6} />
            <rect x={-16} y={-20} width={32} height={14} rx={3} fill="#0f172a" />
            <text
              x={0}
              y={-10}
              textAnchor="middle"
              fontSize={8.5}
              fontWeight={900}
              fill="#5eead4"
              direction="ltr"
            >
              PA 10⁸
            </text>
            <text
              x={0}
              y={38}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction="ltr"
              unicodeBidi="isolate"
            >
              ATCC 9027
            </text>
            <text
              x={0}
              y={54}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#0f766e"
              direction="ltr"
              unicodeBidi="isolate"
            >
              P. aeruginosa
            </text>
          </g>

          {/* 3. High-Detail C. albicans ATCC 10231 Challenge Vial */}
          <g
            data-testid="aet-vial-ca"
            transform={`translate(${layout.vialCa.x}, ${layout.vialCa.y})`}
          >
            <rect x={-13} y={-35} width={26} height={10} rx={3} fill="#d97706" stroke="#0f172a" strokeWidth={1.1} />
            <ellipse cx={0} cy={-35} rx={11} ry={2.4} fill="#fcd34d" />
            <rect
              x={-19}
              y={-25}
              width={38}
              height={47}
              rx={8}
              fill="url(#aetGlassGrad)"
              stroke="#b45309"
              strokeWidth={1.9}
            />
            <rect x={-16} y={-3} width={32} height={22} rx={5} fill="#fcd34d" fillOpacity={0.78} />
            <ellipse cx={0} cy={-3} rx={15} ry={2.8} fill="#fef3c7" />
            <rect x={-14} y={-21} width={3.5} height={38} rx={1.5} fill="#ffffff" fillOpacity={0.6} />
            <rect x={-16} y={-20} width={32} height={14} rx={3} fill="#0f172a" />
            <text
              x={0}
              y={-10}
              textAnchor="middle"
              fontSize={8.5}
              fontWeight={900}
              fill="#fcd34d"
              direction="ltr"
            >
              CA 10⁸
            </text>
            <text
              x={0}
              y={38}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction="ltr"
              unicodeBidi="isolate"
            >
              ATCC 10231
            </text>
            <text
              x={0}
              y={54}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#b45309"
              direction="ltr"
              unicodeBidi="isolate"
            >
              C. albicans
            </text>
          </g>

          {/* 4. High-Detail Tip Eject Bin */}
          <g
            data-testid="aet-eject-bin"
            transform={`translate(${layout.ejectBin.x}, ${layout.ejectBin.y})`}
          >
            <path
              d="M -24 -20 L 24 -20 L 18 22 L -18 22 Z"
              fill={
                state.s1TipState === 'used_pa' || state.s1TipState === 'used_ca'
                  ? '#fef3c7'
                  : '#f1f5f9'
              }
              stroke={
                state.s1TipState === 'used_pa' || state.s1TipState === 'used_ca'
                  ? '#d97706'
                  : '#64748b'
              }
              strokeWidth={
                state.s1TipState === 'used_pa' || state.s1TipState === 'used_ca' ? 2.5 : 1.7
              }
            />
            <rect x={-28} y={-27} width={56} height={8} rx={3.5} fill="#f59e0b" stroke="#b45309" strokeWidth={1.1} />
            <rect x={-10} y={-24} width={20} height={3} rx={1.5} fill="#78350f" />
            <text
              x={0}
              y={5}
              textAnchor="middle"
              fontSize={11.5}
              fontWeight={900}
              fill="#92400e"
              direction={isAr ? 'rtl' : 'ltr'}
            >
              {isAr ? 'طرد' : 'EJECT'}
            </text>
            <text
              x={0}
              y={37}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'سلة الأقماع' : 'Eject Bin'}
            </text>
            <text
              x={0}
              y={52}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#64748b"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'تخلّص معقّم' : 'Tip waste'}
            </text>
          </g>

          {/* Press-Hold Progress Ring Overlay (Aspirate / Dispense Dwell Feedback) */}
          {holdZone && holdProgress > 0 && (
            <g transform={`translate(${holdZone.cx}, ${holdZone.cy})`} pointerEvents="none">
              <circle
                cx={0}
                cy={0}
                r={26}
                fill="#0f172a"
                fillOpacity={0.12}
                stroke="#cbd5e1"
                strokeWidth={4}
              />
              <circle
                cx={0}
                cy={0}
                r={26}
                fill="none"
                stroke={holdZone.org === 'pa' ? '#0d9488' : '#d97706'}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 26}
                strokeDashoffset={2 * Math.PI * 26 * (1 - holdProgress)}
                transform="rotate(-90)"
              />
              <text
                x={0}
                y={4}
                textAnchor="middle"
                fontSize={11}
                fontWeight={900}
                fill="#0f172a"
                direction="ltr"
              >
                {Math.round(holdProgress * 100)}%
              </text>
            </g>
          )}

          {/* 5. High-Detail Layered Draggable 100 uL Micropipette */}
          <g
            data-testid="aet-pipette"
            data-tour="aet-pipette"
            transform={`translate(${pipettePos.x}, ${pipettePos.y})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => startDrag('pipette', e)}
          >
            <circle cx={0} cy={0} r={42} fill="transparent" />
            <g transform="translate(0, -13) rotate(22)">
              {/* Movable <g> Plunger Rod & Thumb Cap */}
              <g transform={`translate(0, ${plungerPressPx})`}>
                <rect x={-2.5} y={-34} width={5} height={11} fill="#94a3b8" />
                <rect
                  x={-7}
                  y={-41}
                  width={14}
                  height={9}
                  rx={3.5}
                  fill="#0284c7"
                  stroke="#0369a1"
                  strokeWidth={1.3}
                />
              </g>
              {/* Ergonomic Finger Hook */}
              <path
                d="M 8 -23 Q 18 -21 17 -13 Q 15 -9 9 -11 Z"
                fill="#e2e8f0"
                stroke="#334155"
                strokeWidth={1.3}
              />
              {/* Main Pipette Barrel */}
              <rect
                x={-9.5}
                y={-26}
                width={19}
                height={35}
                rx={5.5}
                fill="url(#aetPipetteBodyGrad)"
                stroke="#1e293b"
                strokeWidth={1.8}
              />
              {/* Digital Volume Display */}
              <rect x={-7} y={-20} width={14} height={17} rx={2.5} fill="#0f172a" />
              <text
                x={0}
                y={-9}
                textAnchor="middle"
                fontSize={6.5}
                fontWeight={900}
                fill="#38bdf8"
                direction="ltr"
              >
                100
              </text>
              {/* Tip Ejector Collar & Lower Shaft */}
              <rect x={-8} y={6} width={16} height={4} rx={1.5} fill="#0284c7" />
              <path
                d="M -6 10 L 6 10 L 4 22 L -4 22 Z"
                fill="#cbd5e1"
                stroke="#475569"
                strokeWidth={1.4}
              />
              {/* Attached Translucent Sterile Tip + Animated Liquid Meniscus */}
              {state.s1TipState !== 'none' && (
                <g>
                  <path
                    d="M -4.2 22 L 4.2 22 L 1.4 41 L -1.4 41 Z"
                    fill={
                      state.s1TipState === 'used_pa' || state.s1TipState === 'used_ca'
                        ? '#fecaca'
                        : '#e0f2fe'
                    }
                    fillOpacity={0.85}
                    stroke="#0369a1"
                    strokeWidth={1.2}
                  />
                  {tipFillRatio > 0.04 && (
                    <path
                      d={`M ${-1.4 - tipFillRatio * 2.1} ${40 - tipFillRatio * 14} L ${1.4 + tipFillRatio * 2.1} ${40 - tipFillRatio * 14} L 1.4 40 L -1.4 40 Z`}
                      fill={tipLiquidColor}
                      fillOpacity={0.92}
                    />
                  )}
                </g>
              )}
            </g>

            {dragging !== 'pipette' && (
              <>
                <text
                  x={0}
                  y={37}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'ماصة \u2066100 µL\u2069' : '100 µL Pipette'}
                </text>
                <text
                  x={0}
                  y={52}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={
                    state.s1TipState === 'loaded_pa'
                      ? '#0f766e'
                      : state.s1TipState === 'loaded_ca'
                      ? '#b45309'
                      : state.s1TipState === 'used_pa' || state.s1TipState === 'used_ca'
                      ? '#dc2626'
                      : '#0369a1'
                  }
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.s1TipState === 'none'
                    ? isAr
                      ? 'بدون قمع'
                      : 'No Tip'
                    : state.s1TipState === 'clean'
                    ? isAr
                      ? 'قمع معقّم ✓'
                      : 'Clean Tip ✓'
                    : state.s1TipState === 'loaded_pa'
                    ? isAr
                      ? 'محمّلة PA (100 µL)'
                      : 'PA Loaded (100 µL)'
                    : state.s1TipState === 'loaded_ca'
                    ? isAr
                      ? 'محمّلة CA (100 µL)'
                      : 'CA Loaded (100 µL)'
                    : isAr
                    ? 'قمع مستعمل — أفرغه'
                    : 'Used Tip — Eject'}
                </text>
              </>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
};

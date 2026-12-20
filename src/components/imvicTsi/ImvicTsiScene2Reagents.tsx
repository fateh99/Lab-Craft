import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  ImvicReagentId,
  ImvicTsiState,
  ImvicTubeId,
  REQUIRED_REAGENT_DROPS,
  areAllReagentsComplete,
  getImvicOrganismProfile,
} from '../../engine/imvicTsiEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { ImvicTubeVisual } from './ImvicTubeVisual';
import { BilingualMessage } from '../../utils/bilingualToast';

export interface ImvicTsiScene2ReagentsProps {
  state: ImvicTsiState;
  onDispenseDrop: (
    reagent: ImvicReagentId,
    targetTube: ImvicTubeId
  ) => 'drop-added' | 'reagent-complete' | 'order-error' | 'wrong-tube' | 'already-full';
  onAerateVp: (deltaProgress: number) => 'aerating' | 'aerated' | 'need-reagents' | 'already-done';
  onProceedToReading: () => void;
  onWarn: (msg: BilingualMessage) => void;
}

interface DropperMeta {
  id: ImvicReagentId;
  code: string;
  subEn: string;
  subAr: string;
  targetTube: ImvicTubeId;
  bottleFill: string;
  labelBg: string;
  dropColor: string;
}

const DROPPERS: readonly DropperMeta[] = [
  {
    id: 'kovacs',
    code: "Kovac's",
    subEn: 'Indole (5 drops)',
    subAr: 'للإندول (5 قطرات)',
    targetTube: 'tryptone',
    bottleFill: '#92400E',
    labelBg: '#FEF3C7',
    dropColor: '#D97706',
  },
  {
    id: 'methyl_red',
    code: 'Methyl Red',
    subEn: 'MR pH (5 drops)',
    subAr: 'أحمر الميثيل (5)',
    targetTube: 'mr',
    bottleFill: '#991B1B',
    labelBg: '#FEE2E2',
    dropColor: '#DC2626',
  },
  {
    id: 'barritts_a',
    code: "Barritt's A",
    subEn: 'α-Naphthol (#1)',
    subAr: 'ألفا-نافثول (أولاً)',
    targetTube: 'vp',
    bottleFill: '#B45309',
    labelBg: '#FFEDD5',
    dropColor: '#EA580C',
  },
  {
    id: 'barritts_b',
    code: "Barritt's B",
    subEn: '40% KOH (#2)',
    subAr: 'هيدروكسيد K (ثانياً)',
    targetTube: 'vp',
    bottleFill: '#0E7490',
    labelBg: '#CFFAFE',
    dropColor: '#0284C7',
  },
];

interface TubeSlotSpec {
  id: ImvicTubeId;
  labelEn: string;
  labelAr: string;
  cx: number;
  topY: number;
}

/**
 * Scene 2 — Adding Chemical Reagents & Physical VP Tube Aeration.
 * 100% Tactile Pointer Events with responsive Desktop (840×420) and Mobile Portrait (420×560).
 * - Drag Kovac's -> Tryptone Broth (5 drops)
 * - Drag Methyl Red -> MR Broth (5 drops)
 * - Drag Barritt's A THEN Barritt's B -> VP Broth (5 drops each; strict A->B order enforced)
 * - Physically grab & shake/tilt the VP tube side-to-side to aerate and oxidize acetoin.
 */
export function ImvicTsiScene2Reagents({
  state,
  onDispenseDrop,
  onAerateVp,
  onProceedToReading,
  onWarn,
}: ImvicTsiScene2ReagentsProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const profile = getImvicOrganismProfile(state.targetOrganism);

  const [activeDropper, setActiveDropper] = useState<ImvicReagentId | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoverTube, setHoverTube] = useState<ImvicTubeId | null>(null);
  const [fallingDropTick, setFallingDropTick] = useState(0);

  // Physical VP tube shake/tilt state
  const [shakingVp, setShakingVp] = useState(false);
  const [vpTiltDeg, setVpTiltDeg] = useState(0);
  const lastShakeXRef = useRef<number | null>(null);

  // Avoid warning spam while lingering over the same invalid tube
  const lastWarnKeyRef = useRef<string | null>(null);

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : 840;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : 420;

  // Responsive geometry for 5-tube rack (Top Zone) and 4 dropper bottles (Bottom Zone)
  const layout = useMemo(() => {
    if (isPortrait) {
      const rack = { x: 14, y: 12, w: 392, h: 274 };
      const tubeW = 36;
      const tubeH = 122;
      const tubeTopY = 86;
      const tubes: TubeSlotSpec[] = [
        { id: 'tryptone', labelEn: 'Indole', labelAr: 'الإندول', cx: 58, topY: tubeTopY },
        { id: 'mr', labelEn: 'MR', labelAr: 'MR', cx: 134, topY: tubeTopY },
        { id: 'vp', labelEn: 'VP', labelAr: 'VP', cx: 210, topY: tubeTopY },
        { id: 'citrate', labelEn: 'Citrate', labelAr: 'السترات', cx: 286, topY: tubeTopY },
        { id: 'tsi', labelEn: 'TSI', labelAr: 'TSI', cx: 362, topY: tubeTopY },
      ];
      // Spacious 2×2 grid of large thumb-friendly dropper bottles in Bottom Zone
      const tray = { x: 14, y: 298, w: 392, h: 250 };
      const dropperDocks: Record<ImvicReagentId, { x: number; y: number }> = {
        kovacs: { x: 112, y: 392 },
        methyl_red: { x: 308, y: 392 },
        barritts_a: { x: 112, y: 500 },
        barritts_b: { x: 308, y: 500 },
      };
      return { rack, tray, tubeW, tubeH, tubes, dropperDocks };
    }

    // Desktop Landscape (840×420)
    const rack = { x: 24, y: 14, w: 792, h: 230 };
    const tubeW = 42;
    const tubeH = 124;
    const tubeTopY = 74;
    const tubes: TubeSlotSpec[] = [
      { id: 'tryptone', labelEn: 'Tryptone (I)', labelAr: 'تريبتون (I)', cx: 132, topY: tubeTopY },
      { id: 'mr', labelEn: 'MR Broth (M)', labelAr: 'مرق MR', cx: 276, topY: tubeTopY },
      { id: 'vp', labelEn: 'VP Broth (Vi)', labelAr: 'مرق VP', cx: 420, topY: tubeTopY },
      { id: 'citrate', labelEn: 'Citrate (C)', labelAr: 'السترات (C)', cx: 564, topY: tubeTopY },
      { id: 'tsi', labelEn: 'TSI Slant', labelAr: 'وسط TSI', cx: 708, topY: tubeTopY },
    ];
    const tray = { x: 24, y: 256, w: 792, h: 150 };
    const dropperDocks: Record<ImvicReagentId, { x: number; y: number }> = {
      kovacs: { x: 138, y: 344 },
      methyl_red: { x: 326, y: 344 },
      barritts_a: { x: 514, y: 344 },
      barritts_b: { x: 702, y: 344 },
    };
    return { rack, tray, tubeW, tubeH, tubes, dropperDocks };
  }, [isPortrait]);

  const vpReadyToShake =
    state.barrittsADrops >= REQUIRED_REAGENT_DROPS &&
    state.barrittsBDrops >= REQUIRED_REAGENT_DROPS &&
    !state.vpAerated;
  const allComplete = areAllReagentsComplete(state);

  const getDropsForReagent = (id: ImvicReagentId): number => {
    if (id === 'kovacs') return state.kovacsDrops;
    if (id === 'methyl_red') return state.mrDrops;
    if (id === 'barritts_a') return state.barrittsADrops;
    return state.barrittsBDrops;
  };

  const findTubeUnderTip = useCallback(
    (tipX: number, tipY: number): ImvicTubeId | null => {
      for (const t of layout.tubes) {
        const hitHalfW = isPortrait ? 34 : 50;
        if (
          Math.abs(tipX - t.cx) <= hitHalfW &&
          tipY >= t.topY - 58 &&
          tipY <= t.topY + layout.tubeH + 18
        ) {
          return t.id;
        }
      }
      return null;
    },
    [layout.tubes, layout.tubeH, isPortrait]
  );

  // Trigger a single drop dispense & provide tactile audio/warning feedback
  const attemptDispense = useCallback(
    (reagent: ImvicReagentId, tube: ImvicTubeId) => {
      const res = onDispenseDrop(reagent, tube);
      if (res === 'drop-added' || res === 'reagent-complete') {
        labAudio.playLiquidDrop();
        setFallingDropTick((n) => n + 1);
        lastWarnKeyRef.current = null;
        if (res === 'reagent-complete') {
          labAudio.playSuccess();
        }
      } else if (res === 'order-error') {
        const key = `${reagent}:${tube}:order`;
        if (lastWarnKeyRef.current !== key) {
          lastWarnKeyRef.current = key;
          labAudio.playError();
          onWarn(
            { ar: "مخالفة ترتيب كواشف VP: أضف كاشف Barritt's A (ألفا-نافثول) أولاً قبل Barritt's B (40% KOH)!", en: "VP Reagent Order Error: Add Barritt's A (α-naphthol) FIRST before Barritt's B (40% KOH)!" }
          );
        }
      } else if (res === 'wrong-tube') {
        const key = `${reagent}:${tube}:wrong`;
        if (lastWarnKeyRef.current !== key) {
          lastWarnKeyRef.current = key;
          labAudio.playError();
          onWarn(
            { ar: 'أنبوب غير مطابق لهذا الكاشف! وجّه القطّارة إلى الأنبوب المخصص لها.', en: 'Wrong tube for this reagent! Move the dropper over its designated tube.' }
          );
        }
      }
    },
    [onDispenseDrop, onWarn, isAr]
  );

  // Continuous drop dispensing (and dwell-verified warnings) while holding a dropper over a tube
  useEffect(() => {
    if (!activeDropper || !hoverTube) return;
    const expectedTube: Record<ImvicReagentId, ImvicTubeId> = {
      kovacs: 'tryptone',
      methyl_red: 'mr',
      barritts_a: 'vp',
      barritts_b: 'vp',
    };
    const isMatching = expectedTube[activeDropper] === hoverTube;
    // Only trigger immediately if it's the matching tube (avoid false wrong-tube penalty while dragging across neighbors)
    const firstDelay = isMatching ? 80 : 260;
    let intervalId: number | null = null;
    const startTimer = window.setTimeout(() => {
      attemptDispense(activeDropper, hoverTube);
      intervalId = window.setInterval(() => {
        attemptDispense(activeDropper, hoverTube);
      }, 185);
    }, firstDelay);
    return () => {
      window.clearTimeout(startTimer);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [activeDropper, hoverTube, attemptDispense]);

  const handleDropperDown = (
    reagent: ImvicReagentId,
    e: React.PointerEvent<SVGGElement>
  ) => {
    if (getDropsForReagent(reagent) >= REQUIRED_REAGENT_DROPS) return;
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    labAudio.playClick();
    lastWarnKeyRef.current = null;
    setActiveDropper(reagent);
    setDragPos(pt);
    const hit = findTubeUnderTip(pt.x, pt.y + 30);
    setHoverTube(hit);
  };

  const handleVpTubeDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!vpReadyToShake) {
      if (!state.vpAerated) {
        onWarn(
          { ar: "أضف 5 قطرات من Barritt's A ثم 5 قطرات من Barritt's B إلى أنبوب VP أولاً قبل الرجّ للتهوية.", en: "Add 5 drops of Barritt's A then 5 drops of Barritt's B to the VP tube before shaking to aerate." }
        );
      }
      return;
    }
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    labAudio.playClick();
    setShakingVp(true);
    lastShakeXRef.current = pt.x;
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeDropper && !shakingVp) return;
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);

    if (activeDropper) {
      setDragPos(pt);
      const hit = findTubeUnderTip(pt.x, pt.y + 30);
      if (hit !== hoverTube) {
        setHoverTube(hit);
        lastWarnKeyRef.current = null;
      }
      return;
    }

    if (shakingVp) {
      const prevX = lastShakeXRef.current ?? pt.x;
      const dx = pt.x - prevX;
      lastShakeXRef.current = pt.x;
      const vpSpec = layout.tubes.find((t) => t.id === 'vp');
      const tilt = vpSpec
        ? Math.max(-22, Math.min(22, (pt.x - vpSpec.cx) * 0.45))
        : 0;
      setVpTiltDeg(tilt);

      const moveDist = Math.abs(dx);
      if (moveDist >= 2.2) {
        const res = onAerateVp(Math.min(14, moveDist * 0.72));
        if (res === 'aerated') {
          labAudio.playSuccess();
          setShakingVp(false);
          setVpTiltDeg(0);
          lastShakeXRef.current = null;
        }
      }
    }
  };

  const handleSvgPointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    if (activeDropper) {
      setActiveDropper(null);
      setDragPos(null);
      setHoverTube(null);
      lastWarnKeyRef.current = null;
    }
    if (shakingVp) {
      setShakingVp(false);
      setVpTiltDeg(0);
      lastShakeXRef.current = null;
    }
  };

  const renderDropperBottle = (meta: DropperMeta, cx: number, cy: number, isDragging: boolean) => {
    const drops = getDropsForReagent(meta.id);
    const done = drops >= REQUIRED_REAGENT_DROPS;
    const lockedOrder =
      meta.id === 'barritts_b' && state.barrittsADrops < REQUIRED_REAGENT_DROPS;

    return (
      <g
        transform={`translate(${cx}, ${cy}) ${isDragging ? 'rotate(-16)' : ''}`}
        opacity={done && !isDragging ? 0.62 : 1}
      >
        {/* Amber/tinted reagent bottle body */}
        <rect
          x="-24"
          y="-22"
          width="48"
          height="50"
          rx="10"
          fill={meta.bottleFill}
          stroke={isDragging ? '#0284C7' : done ? '#10B981' : '#0F172A'}
          strokeWidth={isDragging ? '2.5' : '1.6'}
        />
        {/* Pipette dropper cap & squeeze bulb */}
        <rect x="-11" y="-33" width="22" height="12" rx="3" fill="#1E293B" />
        <path
          d="M -7 -33 C -8 -48 8 -48 7 -33 Z"
          fill={isDragging ? '#38BDF8' : '#334155'}
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        {/* Pointed glass dropper tip (visible when inverted/dragging) */}
        {isDragging && (
          <g>
            <polygon points="-4,28 4,28 1,46 -1,46" fill="#E2E8F0" stroke="#475569" strokeWidth="1" />
            {hoverTube && (
              <circle
                key={fallingDropTick}
                cx="0"
                cy="54"
                r="4"
                fill={meta.dropColor}
                opacity="0.95"
              />
            )}
          </g>
        )}
        {/* Clinical Bottle Label */}
        <rect
          x="-20"
          y="-12"
          width="40"
          height="32"
          rx="4"
          fill={meta.labelBg}
          stroke="#94A3B8"
          strokeWidth="0.9"
        />
        <text
          x="0"
          y="2"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="800"
          fill="#0F172A"
          direction="ltr"
          unicodeBidi="isolate"
        >
          {meta.id === 'kovacs'
            ? 'KOV'
            : meta.id === 'methyl_red'
              ? 'MR'
              : meta.id === 'barritts_a'
                ? 'VP-A'
                : 'VP-B'}
        </text>
        <text
          x="0"
          y="15"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="800"
          fill={done ? '#047857' : lockedOrder ? '#B45309' : '#334155'}
          direction="ltr"
          unicodeBidi="isolate"
        >
          {done ? '5/5 ✓' : `${drops}/5`}
        </text>
      </g>
    );
  };

  return (
    <div
      data-testid="imvic-scene2-reagents"
      className="flex-1 min-h-0 flex flex-col items-center justify-center relative overflow-hidden"
    >
      <svg
        ref={svgRef}
        direction="ltr"
        data-testid="imvic-scene2-svg"
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="w-full h-full max-w-5xl max-h-full touch-none select-none"
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerUp}
        onLostPointerCapture={() => handleSvgPointerUp()}
      >
        <defs>
          <linearGradient id="imvicS2RackBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F1F5F9" />
          </linearGradient>
          <linearGradient id="imvicS2TrayBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#E2E8F0" />
          </linearGradient>
        </defs>

        {/* ==================== TOP ZONE: INCUBATED 5-TUBE RACK ==================== */}
        <g data-tour="imvic-reagent-rack">
          <rect
            x={layout.rack.x}
            y={layout.rack.y}
            width={layout.rack.w}
            height={layout.rack.h}
            rx="18"
            fill="url(#imvicS2RackBg)"
            stroke="#CBD5E1"
            strokeWidth="1.6"
          />

          {/* Rack Header */}
          <text
            x={layout.rack.x + layout.rack.w / 2}
            y={layout.rack.y + 24}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fontSize={isPortrait ? '14' : '15'}
            fontWeight="800"
            fill="#0F172A"
          >
            {isAr
              ? 'حامل الأنابيب المحضونة (35–37 °C · 18–24 ساعة)'
              : 'Incubated 5-Tube Rack (35–37 °C · 18–24 h)'}
          </text>
          {!isPortrait && (
            <text
              x={layout.rack.x + layout.rack.w - 16}
              y={layout.rack.y + 24}
              textAnchor="end"
              fontSize="12"
              fontWeight="700"
              fill="#0369A1"
              direction="ltr"
              unicodeBidi="isolate"
            >
              {profile.sampleCode}
            </text>
          )}

          {/* Steel Tube Rack Horizontal Rails */}
          <rect
            x={layout.rack.x + 18}
            y={layout.tubes[0].topY + layout.tubeH - 12}
            width={layout.rack.w - 36}
            height="14"
            rx="6"
            fill="#64748B"
            stroke="#334155"
            strokeWidth="1.2"
          />
          <rect
            x={layout.rack.x + 18}
            y={layout.tubes[0].topY + 26}
            width={layout.rack.w - 36}
            height="8"
            rx="4"
            fill="#94A3B8"
            fillOpacity="0.55"
          />

          {/* 5 Incubated Tubes */}
          {layout.tubes.map((tube) => {
            const isTargetHovered = hoverTube === tube.id;
            const isVpTube = tube.id === 'vp';

            // Determine live drop badge text for each tube
            let statusBadge = '';
            let statusColor = '#475569';
            if (tube.id === 'tryptone') {
              statusBadge = state.kovacsDrops >= 5 ? 'Kovac ✓' : `${state.kovacsDrops}/5`;
              statusColor = state.kovacsDrops >= 5 ? '#047857' : '#B45309';
            } else if (tube.id === 'mr') {
              statusBadge = state.mrDrops >= 5 ? 'MR ✓' : `${state.mrDrops}/5`;
              statusColor = state.mrDrops >= 5 ? '#047857' : '#B91C1C';
            } else if (tube.id === 'vp') {
              statusBadge = state.vpAerated
                ? 'VP ✓'
                : vpReadyToShake
                  ? isAr
                    ? `رجّ ${Math.round(state.vpAerationPct)}%`
                    : `Shake ${Math.round(state.vpAerationPct)}%`
                  : `A:${state.barrittsADrops} B:${state.barrittsBDrops}`;
              statusColor = state.vpAerated
                ? '#047857'
                : vpReadyToShake
                  ? '#7C3AED'
                  : '#6D28D9';
            } else if (tube.id === 'citrate') {
              statusBadge = isAr ? 'جاهز' : 'Ready';
              statusColor = '#047857';
            } else {
              statusBadge = isAr ? 'جاهز' : 'Ready';
              statusColor = '#047857';
            }

            const vpTransform =
              isVpTube && vpTiltDeg !== 0
                ? `rotate(${vpTiltDeg} ${tube.cx} ${tube.topY + layout.tubeH * 0.5})`
                : undefined;

            return (
              <g
                key={tube.id}
                data-testid={isVpTube ? 'imvic-s2-vp-shake' : `imvic-s2-tube-${tube.id}`}
                transform={vpTransform}
                onPointerDown={isVpTube ? handleVpTubeDown : undefined}
                style={{ cursor: isVpTube && vpReadyToShake ? 'grab' : 'default' }}
              >
                {/* Drop target highlight ring */}
                {(isTargetHovered || (isVpTube && vpReadyToShake)) && (
                  <rect
                    x={tube.cx - layout.tubeW / 2 - 9}
                    y={tube.topY - 14}
                    width={layout.tubeW + 18}
                    height={layout.tubeH + 22}
                    rx="14"
                    fill={isVpTube && vpReadyToShake ? '#EDE9FE' : '#E0F2FE'}
                    fillOpacity="0.65"
                    stroke={isVpTube && vpReadyToShake ? '#7C3AED' : '#0284C7'}
                    strokeWidth="2.2"
                    strokeDasharray={isVpTube && vpReadyToShake ? '5 3' : undefined}
                  />
                )}

                {/* Physical Shake Cue Arrow above VP tube once A & B added */}
                {isVpTube && vpReadyToShake && (
                  <g>
                    <rect
                      x={tube.cx - 46}
                      y={tube.topY - 36}
                      width="92"
                      height="20"
                      rx="6"
                      fill="#7C3AED"
                    />
                    <text
                      x={tube.cx}
                      y={tube.topY - 22}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="800"
                      fill="#FFFFFF"
                    >
                      {isAr ? '← رجّ الأنبوب →' : '← Shake VP →'}
                    </text>
                  </g>
                )}

                <ImvicTubeVisual
                  tubeId={tube.id}
                  state={state}
                  profile={profile}
                  cx={tube.cx}
                  topY={tube.topY}
                  width={layout.tubeW}
                  height={layout.tubeH}
                  incubated={true}
                  idPrefix="s2"
                />

                {/* Aeration bubbles during VP shake */}
                {isVpTube && state.vpAerationPct > 5 && !state.vpAerated && (
                  <g fill="#FFFFFF" fillOpacity="0.82" pointerEvents="none">
                    <circle cx={tube.cx - 6} cy={tube.topY + layout.tubeH * 0.56} r="2.8" />
                    <circle cx={tube.cx + 5} cy={tube.topY + layout.tubeH * 0.64} r="2.2" />
                    <circle cx={tube.cx} cy={tube.topY + layout.tubeH * 0.5} r="3" />
                  </g>
                )}

                {/* Tube Primary Label (min 14px bold) */}
                <text
                  x={tube.cx}
                  y={tube.topY + layout.tubeH + 22}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="800"
                  fill="#0F172A"
                >
                  {isAr ? tube.labelAr : tube.labelEn}
                </text>

                {/* Status Sub-label (min 12px semibold) */}
                <text
                  x={tube.cx}
                  y={tube.topY + layout.tubeH + 40}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill={statusColor}
                  direction="ltr"
                  unicodeBidi="isolate"
                >
                  {statusBadge}
                </text>
              </g>
            );
          })}
        </g>

        {/* ==================== BOTTOM ZONE: CHEMICAL REAGENTS TRAY ==================== */}
        <g data-tour="imvic-reagent-tray">
          <rect
            x={layout.tray.x}
            y={layout.tray.y}
            width={layout.tray.w}
            height={layout.tray.h}
            rx="18"
            fill="url(#imvicS2TrayBg)"
            stroke="#CBD5E1"
            strokeWidth="1.6"
          />

          <text
            x={layout.tray.x + layout.tray.w / 2}
            y={layout.tray.y + 24}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fontSize={isPortrait ? '14' : '15'}
            fontWeight="800"
            fill="#0F172A"
          >
            {isAr
              ? 'صينية الكواشف — اسحب القطّارة فوق الأنبوب'
              : 'Reagent Dropper Tray — Drag Dropper Over Matching Tube'}
          </text>

          {DROPPERS.map((meta) => {
            const dock = layout.dropperDocks[meta.id];
            const isBeingDragged = activeDropper === meta.id;
            const drops = getDropsForReagent(meta.id);
            const done = drops >= REQUIRED_REAGENT_DROPS;

            return (
              <g
                key={meta.id}
                data-testid={`imvic-dropper-${meta.id}`}
                onPointerDown={(e) => handleDropperDown(meta.id, e)}
                style={{ cursor: done ? 'default' : 'grab' }}
              >
                {/* Generous thumb-friendly invisible hit pad */}
                <rect
                  x={dock.x - (isPortrait ? 86 : 78)}
                  y={dock.y - 54}
                  width={isPortrait ? 172 : 156}
                  height={isPortrait ? 96 : 112}
                  rx="14"
                  fill="#FFFFFF"
                  fillOpacity={done ? 0.55 : 0.92}
                  stroke={done ? '#10B981' : '#CBD5E1'}
                  strokeWidth="1.4"
                />

                {!isBeingDragged && renderDropperBottle(meta, dock.x - (isPortrait ? 46 : 0), dock.y - (isPortrait ? 6 : 8), false)}

                {/* Labels: beside bottle on Portrait 2×2 grid, or below bottle on Desktop */}
                {isPortrait ? (
                  <g>
                    <text
                      x={dock.x + 30}
                      y={dock.y - 10}
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="800"
                      fill="#0F172A"
                      direction="ltr"
                      unicodeBidi="isolate"
                    >
                      {meta.code}
                    </text>
                    <text
                      x={dock.x + 30}
                      y={dock.y + 10}
                      textAnchor="middle"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="isolate"
                      fontSize="12"
                      fontWeight="600"
                      fill="#475569"
                    >
                      {isAr ? meta.subAr : meta.subEn}
                    </text>
                    <text
                      x={dock.x + 30}
                      y={dock.y + 28}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="800"
                      fill={done ? '#047857' : '#0284C7'}
                      direction="ltr"
                      unicodeBidi="isolate"
                    >
                      {done ? '5/5 ✓' : `${drops}/5`}
                    </text>
                  </g>
                ) : (
                  <g>
                    <text
                      x={dock.x}
                      y={dock.y + 38}
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="800"
                      fill="#0F172A"
                      direction="ltr"
                      unicodeBidi="isolate"
                    >
                      {meta.code}
                    </text>
                    <text
                      x={dock.x}
                      y={dock.y + 54}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="600"
                      fill="#475569"
                    >
                      {isAr ? meta.subAr : meta.subEn}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* FLOATING ACTIVE DRAGGED DROPPER */}
        {activeDropper && dragPos && (
          <g pointerEvents="none">
            {renderDropperBottle(
              DROPPERS.find((d) => d.id === activeDropper) ?? DROPPERS[0],
              dragPos.x,
              dragPos.y,
              true
            )}
          </g>
        )}
      </svg>

      {/* STAGE TRANSITION CTA ONCE ALL REAGENTS & VP AERATION ARE COMPLETE */}
      {allComplete && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            data-testid="imvic-proceed-reading-btn"
            onClick={() => {
              labAudio.playClick();
              onProceedToReading();
            }}
            className="h-11 px-5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-extrabold shadow-lg border border-sky-400 inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
          >
            <span>
              {isAr
                ? 'فحص الأنابيب وتسجيل نتائج IMViC و TSI'
                : 'Inspect Tubes & Record IMViC + TSI'}
            </span>
            <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

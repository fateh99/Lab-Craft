import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  Usp81DilutionSource,
  Usp81DilutionTarget,
  Usp81State,
  areAllDilutionsPrepared,
  getUsp81Profile,
} from '../../engine/usp81Engine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  Rect2D,
  clientToSvgPoint,
  distance2D,
  isPointInRect,
} from '../../utils/kineticPointer';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { BilingualMessage } from '../../utils/bilingualToast';

export interface Usp81Scene2DilutionProps {
  state: Usp81State;
  onAttachTip: () => void;
  onEjectTip: () => void;
  onAspirateSource: (
    source: Usp81DilutionSource
  ) => 'aspirated' | 'no-tip' | 'already-loaded' | 'source-not-ready' | 'carryover-contamination';
  onDispenseTarget: (
    target: Usp81DilutionTarget
  ) => 'dispensed' | 'empty-pipette' | 'already-prepared' | 'wrong-tube';
  onProceedToPlateAssay: () => void;
  onWarn: (msg: BilingualMessage) => void;
}

const DESKTOP_VB = { width: 820, height: 410 };

const TUBE_SPECS: ReadonlyArray<{
  id: 'S3' | 'S2' | 'S1' | 'U';
  concLabel: string;
  ratioLabel: string;
  accentHex: string;
  isUnknown?: boolean;
}> = [
  { id: 'S3', concLabel: '40 µg/mL', ratioLabel: '1:10', accentHex: '#0D9488' },
  { id: 'S2', concLabel: '20 µg/mL', ratioLabel: '1:2', accentHex: '#2563EB' },
  { id: 'S1', concLabel: '10 µg/mL', ratioLabel: '1:2', accentHex: '#0284C7' },
  { id: 'U', concLabel: '20 µg/mL', ratioLabel: 'Lbl', accentHex: '#D97706', isUnknown: true },
];

/**
 * Scene 2 — 1:2 Serial Dilution Series (Stock 400 -> S3 40 -> S2 20 -> S1 10 µg/mL).
 * 100% Zero-Button Tactile Policy:
 * - Attach sterile tip -> aspirate Stock (400 µg/mL) -> dispense into S3 (1:10 -> 40 µg/mL) -> eject tip.
 * - Attach fresh tip -> transfer 1:2 from S3 -> S2 (20 µg/mL) -> eject tip.
 * - Attach fresh tip -> transfer 1:2 from S2 -> S1 (10 µg/mL) -> eject tip.
 * - Reusing tips across dilutions triggers immediate carryover contamination SOP penalty!
 */
export function Usp81Scene2Dilution({
  state,
  onAttachTip,
  onEjectTip,
  onAspirateSource,
  onDispenseTarget,
  onProceedToPlateAssay,
  onWarn,
}: Usp81Scene2DilutionProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const profile = getUsp81Profile(state.mode);
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.width;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.height;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const dragPosRef = useRef<Point2D | null>(null);
  dragPosRef.current = dragPos;
  const lastActionAtRef = useRef(0);
  const justDispensedTubeRef = useRef<Usp81DilutionTarget | null>(null);

  const allPrepared = areAllDilutionsPrepared(state);

  // Next logical step for gentle non-intrusive visual highlight
  const nextRequiredSource: Usp81DilutionSource | null = !state.preparedStandards.S3
    ? 'STOCK'
    : !state.preparedStandards.S2
      ? 'S3'
      : !state.preparedStandards.S1
        ? 'S2'
        : null;

  const nextRequiredTarget: Usp81DilutionTarget | null =
    state.dilutionLoadedSource === 'STOCK'
      ? 'S3'
      : state.dilutionLoadedSource === 'S3'
        ? 'S2'
        : state.dilutionLoadedSource === 'S2'
          ? 'S1'
          : null;

  const needsEject =
    state.dilutionTipAttached &&
    state.dilutionLoadedSource === null &&
    state.dilutionTipUsedFor !== null &&
    !allPrepared;

  const needsFreshTip = !state.dilutionTipAttached && !allPrepared;

  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        stockPos: { x: 112, y: 88 },
        bufferPos: { x: 308, y: 88 },
        tubes: {
          S3: { x: 64, y: 244 },
          S2: { x: 162, y: 244 },
          S1: { x: 260, y: 244 },
          U: { x: 356, y: 244 },
        } as Record<'S3' | 'S2' | 'S1' | 'U', Point2D>,
        tray: { x: 12, y: 348, width: 396, height: 198 } as Rect2D,
        tipBox: { x: 24, y: 382, width: 116, height: 146 } as Rect2D,
        pipetteHome: { x: 210, y: 454 },
        ejectBin: { x: 280, y: 382, width: 116, height: 146 } as Rect2D,
      };
    }
    return {
      stockPos: { x: 108, y: 150 },
      bufferPos: { x: 230, y: 150 },
      tubes: {
        S3: { x: 388, y: 154 },
        S2: { x: 504, y: 154 },
        S1: { x: 620, y: 154 },
        U: { x: 736, y: 154 },
      } as Record<'S3' | 'S2' | 'S1' | 'U', Point2D>,
      tray: { x: 16, y: 286, width: 788, height: 112 } as Rect2D,
      tipBox: { x: 34, y: 300, width: 210, height: 84 } as Rect2D,
      pipetteHome: { x: 410, y: 342 },
      ejectBin: { x: 576, y: 300, width: 210, height: 84 } as Rect2D,
    };
  }, [isPortrait]);

  const safeCapture = (pointerId: number) => {
    safeSetPointerCapture(svgRef.current, pointerId);
  };

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  const tryPipetteInteractions = useCallback(
    (pt: Point2D, isRelease: boolean) => {
      const now = Date.now();
      if (!isRelease && now - lastActionAtRef.current < 220) return;

      // 1. Attach fresh sterile tip over Tip Box
      if (!state.dilutionTipAttached && isPointInRect(pt, layout.tipBox)) {
        lastActionAtRef.current = now;
        labAudio.playPipetteSnap();
        onAttachTip();
        return;
      }

      // 2. Eject used tip over Tip Eject Bin (never accidentally drop unused or loaded tip mid-flight)
      const canEject =
        state.dilutionTipAttached &&
        isPointInRect(pt, layout.ejectBin) &&
        (isRelease ||
          (state.dilutionTipUsedFor !== null && state.dilutionLoadedSource === null));
      if (canEject) {
        lastActionAtRef.current = now;
        justDispensedTubeRef.current = null;
        labAudio.playClick();
        onEjectTip();
        return;
      }

      const hitR = isPortrait ? 38 : 44;

      // Clear just-dispensed guard once the pipette has clearly moved away from that tube
      if (
        justDispensedTubeRef.current &&
        distance2D(pt, layout.tubes[justDispensedTubeRef.current]) > hitR + 18
      ) {
        justDispensedTubeRef.current = null;
      }

      // 3. Dispense into target tube (S3, S2, S1) if pipette is loaded
      if (state.dilutionLoadedSource !== null) {
        const targets: readonly Usp81DilutionTarget[] = ['S3', 'S2', 'S1'];
        for (const tId of targets) {
          if (distance2D(pt, layout.tubes[tId]) <= hitR) {
            // Skip already-prepared tube mid-flight when passing over it to reach S2 or S1
            if (state.preparedStandards[tId] && !isRelease) continue;
            lastActionAtRef.current = now;
            const status = onDispenseTarget(tId);
            if (status === 'dispensed') {
              justDispensedTubeRef.current = tId;
              labAudio.playLiquidPour();
            } else if (status === 'wrong-tube') {
              labAudio.playFailureTone();
              onWarn(
                { ar: `أنبوب خاطئ! اتبع التسلسل: المحلول الأم ← S3 (1:10) ← S2 (1:2) ← S1 (1:2).`, en: 'Wrong dilution tube! Follow sequence: Stock → S3 (1:10) → S2 (1:2) → S1 (1:2).' }
              );
            }
            return;
          }
        }
      }

      // 4. Aspirate from Stock, S3, or S2 if pipette is not yet loaded
      if (state.dilutionLoadedSource === null) {
        const sourceCandidates: Array<{ id: Usp81DilutionSource; pt: Point2D; needed: boolean }> = [
          { id: 'STOCK', pt: layout.stockPos, needed: !state.preparedStandards.S3 },
          {
            id: 'S3',
            pt: layout.tubes.S3,
            needed: state.preparedStandards.S3 && !state.preparedStandards.S2,
          },
          {
            id: 'S2',
            pt: layout.tubes.S2,
            needed: state.preparedStandards.S2 && !state.preparedStandards.S1,
          },
        ];

        for (const cand of sourceCandidates) {
          if (distance2D(pt, cand.pt) <= hitR) {
            // Never trigger false carryover on the exact tube we just dispensed into while lifting away!
            if (cand.id === justDispensedTubeRef.current) continue;
            // Avoid accidental mid-flight pickup from already-finished previous source
            if (!cand.needed && !isRelease) continue;
            lastActionAtRef.current = now;
            const status = onAspirateSource(cand.id);
            if (status === 'no-tip') {
              labAudio.playFailureTone();
              onWarn(
                { ar: 'ثبّت طرفاً معقماً جديداً من علبة الأطراف أولاً.', en: 'Attach a fresh sterile tip from the Tip Box before aspirating.' }
              );
            } else if (status === 'source-not-ready') {
              labAudio.playFailureTone();
              onWarn(
                { ar: `الأنبوب ${cand.id} غير محضّر بعد! حضّر S3 أولاً ثم S2 ثم S1.`, en: `Tube ${cand.id} is not prepared yet! Dilute Stock → S3 → S2 → S1 in sequence.` }
              );
            } else if (status === 'carryover-contamination') {
              labAudio.playFailureTone();
              onWarn(
                { ar: 'تحذير تلوث انتقالي (Carryover)! أعدت استخدام نفس الطرف بين تخفيفين — بدّل الطرف العقيم في كل خطوة!', en: 'Carryover Contamination SOP Penalty! You reused a tip across dilutions — always swap to a fresh sterile tip!' }
              );
            } else if (status === 'aspirated') {
              labAudio.playLiquidPour();
            }
            return;
          }
        }
      }
    },
    [
      state.dilutionTipAttached,
      state.dilutionTipUsedFor,
      state.dilutionLoadedSource,
      state.preparedStandards,
      layout.tipBox,
      layout.ejectBin,
      layout.stockPos,
      layout.tubes,
      isPortrait,
      isAr,
      onAttachTip,
      onEjectTip,
      onAspirateSource,
      onDispenseTarget,
      onWarn,
    ]
  );

  const handleStartPipette = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (allPrepared) return;
    safeCapture(e.pointerId);
    labAudio.playClick();
    setDragPos(toSvgPt(e));
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragPosRef.current) return;
    e.preventDefault();
    const pt = toSvgPt(e);
    tryPipetteInteractions(pt, false);
    setDragPos(pt);
  };

  const handleCancelDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragPos(null);
  };

  const handleFinishDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragPosRef.current;
    if (!cur) return;
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    tryPipetteInteractions(cur, true);
    setDragPos(null);
  };

  const holdingPipette = dragPos !== null;
  const pipettePos = dragPos ?? layout.pipetteHome;
  const stockAccent = state.mode === 'antifungal' ? '#D97706' : '#0284C7';
  const preparedCount =
    (state.preparedStandards.S3 ? 1 : 0) +
    (state.preparedStandards.S2 ? 1 : 0) +
    (state.preparedStandards.S1 ? 1 : 0);

  const loadedColor =
    state.dilutionLoadedSource === 'STOCK'
      ? stockAccent
      : state.dilutionLoadedSource === 'S3'
        ? '#0D9488'
        : state.dilutionLoadedSource === 'S2'
          ? '#2563EB'
          : '#0284C7';

  return (
    <div
      data-testid="usp81-scene-2"
      className="flex-1 min-h-0 flex flex-col items-center justify-between gap-2 overflow-hidden"
    >
      <div
        data-tour="usp81-dilute"
        className="flex-1 min-h-0 w-full max-w-5xl flex items-center justify-center relative"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleFinishDrag}
          onPointerCancel={handleCancelDrag}
          onLostPointerCapture={() => handleCancelDrag()}
          className="w-full h-full max-h-full touch-none select-none rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm"
          role="img"
          aria-label={
            isAr
              ? 'طاولة سلسلة التخفيفات القياسية 1:2 من المحلول الأم 400 ميكروغرام/مل'
              : '1:2 Serial Dilution bench from 400 µg/mL Stock Solution'
          }
        >
          {/* ==================== TOP STAGE: STOCK FLASK, BUFFER & 4-TUBE RACK ==================== */}
          <rect
            x={isPortrait ? 12 : 16}
            y="14"
            width={isPortrait ? 396 : 788}
            height={isPortrait ? 320 : 258}
            rx="18"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* Stage Title & Dilution Progress */}
          <text
            x={vbW / 2}
            y="38"
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize={isPortrait ? '14' : '15.5'}
            fontWeight="800"
          >
            {isAr
              ? `سلسلة التخفيفات القياسية (${preparedCount}/3) · تبديل الطرف إلزامي`
              : `1:2 Serial Dilution Series (${preparedCount}/3) · Fresh Tip Per Transfer`}
          </text>

          {/* 1. Stock Solution Volumetric Flask (400 µg/mL) */}
          <g data-testid="usp81-dil-source-STOCK">
            <rect
              x={layout.stockPos.x - (isPortrait ? 86 : 78)}
              y={layout.stockPos.y - (isPortrait ? 38 : 92)}
              width={isPortrait ? 172 : 156}
              height={isPortrait ? 88 : 196}
              rx="15"
              fill="#FFFFFF"
              stroke={
                holdingPipette && nextRequiredSource === 'STOCK' && state.dilutionTipAttached && !state.dilutionLoadedSource
                  ? stockAccent
                  : '#CBD5E1'
              }
              strokeWidth={nextRequiredSource === 'STOCK' ? '2.2' : '1.5'}
            />
            {isPortrait ? (
              <g>
                {/* Compact Horizontal Stock Flask Card for Mobile Portrait */}
                <path
                  d={`M ${layout.stockPos.x - 56} ${layout.stockPos.y - 26}
                     L ${layout.stockPos.x - 46} ${layout.stockPos.y - 26}
                     L ${layout.stockPos.x - 46} ${layout.stockPos.y - 8}
                     L ${layout.stockPos.x - 32} ${layout.stockPos.y + 24}
                     L ${layout.stockPos.x - 70} ${layout.stockPos.y + 24}
                     L ${layout.stockPos.x - 56} ${layout.stockPos.y - 8} Z`}
                  fill={stockAccent}
                  fillOpacity="0.3"
                  stroke="#334155"
                  strokeWidth="1.6"
                />
                <text
                  x={layout.stockPos.x + 22}
                  y={layout.stockPos.y - 4}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fill="#0F172A"
                  fontSize="14"
                  fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
                  fontWeight="800"
                >
                  {isAr ? 'الأساسي' : 'STOCK'}
                </text>
                <text
                  x={layout.stockPos.x + 22}
                  y={layout.stockPos.y + 16}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill={stockAccent}
                  fontSize="13"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  400 µg/mL
                </text>
              </g>
            ) : (
              <g>
                {/* Tall Volumetric Stock Flask on Desktop */}
                <path
                  d={`M ${layout.stockPos.x - 10} ${layout.stockPos.y - 72}
                     L ${layout.stockPos.x + 10} ${layout.stockPos.y - 72}
                     L ${layout.stockPos.x + 10} ${layout.stockPos.y - 24}
                     C ${layout.stockPos.x + 40} ${layout.stockPos.y - 8}
                       ${layout.stockPos.x + 42} ${layout.stockPos.y + 28}
                       ${layout.stockPos.x + 32} ${layout.stockPos.y + 44}
                     L ${layout.stockPos.x - 32} ${layout.stockPos.y + 44}
                     C ${layout.stockPos.x - 42} ${layout.stockPos.y + 28}
                       ${layout.stockPos.x - 40} ${layout.stockPos.y - 8}
                       ${layout.stockPos.x - 10} ${layout.stockPos.y - 24} Z`}
                  fill={stockAccent}
                  fillOpacity="0.28"
                  stroke="#334155"
                  strokeWidth="2"
                />
                <text
                  x={layout.stockPos.x}
                  y={layout.stockPos.y + 68}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fill="#0F172A"
                  fontSize="14.5"
                  fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
                  fontWeight="800"
                >
                  {isAr ? 'المحلول الأساسي' : 'STOCK'}
                </text>
                <text
                  x={layout.stockPos.x}
                  y={layout.stockPos.y + 88}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill={stockAccent}
                  fontSize="13"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  400 µg/mL
                </text>
              </g>
            )}
          </g>

          {/* 2. USP Buffer Reference Bottle (Pre-filled in S3, S2, S1) */}
          <g>
            <rect
              x={layout.bufferPos.x - (isPortrait ? 86 : 44)}
              y={layout.bufferPos.y - (isPortrait ? 38 : 92)}
              width={isPortrait ? 172 : 88}
              height={isPortrait ? 88 : 196}
              rx="15"
              fill="#FFFFFF"
              stroke="#E2E8F0"
              strokeWidth="1.4"
            />
            <rect
              x={layout.bufferPos.x - (isPortrait ? 64 : 18)}
              y={layout.bufferPos.y - (isPortrait ? 18 : 34)}
              width="36"
              height="44"
              rx="6"
              fill="#E0F2FE"
              stroke="#0369A1"
              strokeWidth="1.5"
            />
            <rect
              x={layout.bufferPos.x - (isPortrait ? 56 : 10)}
              y={layout.bufferPos.y - (isPortrait ? 26 : 42)}
              width="20"
              height="9"
              rx="2"
              fill="#0284C7"
            />
            <text
              x={isPortrait ? layout.bufferPos.x + 24 : layout.bufferPos.x}
              y={isPortrait ? layout.bufferPos.y - 4 : layout.bufferPos.y + 42}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize="12.5"
              fontWeight="800"
            >
              {isAr ? profile.diluentBottleShortAr : profile.diluentBottleShortEn}
            </text>
            <text
              x={isPortrait ? layout.bufferPos.x + 24 : layout.bufferPos.x}
              y={isPortrait ? layout.bufferPos.y + 16 : layout.bufferPos.y + 62}
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#475569"
              fontSize="11.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {profile.mediumPh}
            </text>
          </g>

          {/* 3. Standard & Unknown Tubes (S3, S2, S1, U) */}
          {TUBE_SPECS.map((tube) => {
            const pt = layout.tubes[tube.id];
            const isPrepared = tube.isUnknown
              ? true
              : state.preparedStandards[tube.id as Usp81DilutionTarget];
            const cardW = isPortrait ? 88 : 102;
            const cardH = isPortrait ? 148 : 192;
            const isActiveTarget =
              holdingPipette && nextRequiredTarget === tube.id;
            const isActiveSource =
              holdingPipette &&
              state.dilutionTipAttached &&
              state.dilutionLoadedSource === null &&
              nextRequiredSource === tube.id;

            return (
              <g key={tube.id} data-testid={`usp81-dil-tube-${tube.id}`}>
                <rect
                  x={pt.x - cardW / 2}
                  y={pt.y - cardH / 2}
                  width={cardW}
                  height={cardH}
                  rx="14"
                  fill="#FFFFFF"
                  stroke={
                    isActiveTarget || isActiveSource
                      ? tube.accentHex
                      : isPrepared
                        ? '#10B981'
                        : '#CBD5E1'
                  }
                  strokeWidth={isActiveTarget || isActiveSource ? '2.6' : '1.6'}
                  strokeDasharray={isActiveTarget ? '6 3' : undefined}
                />

                {/* Clean Dilution Factor Badge inside Top of Tube Card */}
                <rect
                  x={pt.x - 24}
                  y={pt.y - cardH / 2 + 6}
                  width="48"
                  height="16"
                  rx="6"
                  fill={isPrepared ? '#ECFDF5' : '#F1F5F9'}
                  stroke={isPrepared ? '#A7F3D0' : '#E2E8F0'}
                  strokeWidth="1"
                />
                <text
                  x={pt.x}
                  y={pt.y - cardH / 2 + 17.5}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill={isPrepared ? '#047857' : '#0369A1'}
                  fontSize="10.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {tube.ratioLabel}
                </text>

                {/* Glass Test Tube */}
                <path
                  d={`M ${pt.x - 14} ${pt.y - (isPortrait ? 46 : 62)}
                     L ${pt.x + 14} ${pt.y - (isPortrait ? 46 : 62)}
                     L ${pt.x + 14} ${pt.y + (isPortrait ? 4 : 12)}
                     A 14 14 0 0 1 ${pt.x - 14} ${pt.y + (isPortrait ? 4 : 12)} Z`}
                  fill="#F8FAFC"
                  stroke="#475569"
                  strokeWidth="1.7"
                />
                {/* Liquid inside Tube (Clear Buffer before dilution; Colored Standard once diluted) */}
                <path
                  d={`M ${pt.x - 11.5} ${pt.y - (isPortrait ? (isPrepared ? 26 : 16) : isPrepared ? 34 : 20)}
                     L ${pt.x + 11.5} ${pt.y - (isPortrait ? (isPrepared ? 26 : 16) : isPrepared ? 34 : 20)}
                     L ${pt.x + 11.5} ${pt.y + (isPortrait ? 2 : 12)}
                     A 11.5 11.5 0 0 1 ${pt.x - 11.5} ${pt.y + (isPortrait ? 2 : 12)} Z`}
                  fill={isPrepared ? tube.accentHex : '#BAE6FD'}
                  fillOpacity={isPrepared ? 0.55 : 0.32}
                />
                {/* Tube Rim */}
                <rect
                  x={pt.x - 17}
                  y={pt.y - (isPortrait ? 56 : 70)}
                  width="34"
                  height="5"
                  rx="2.5"
                  fill={tube.accentHex}
                />

                {/* Tube Primary Code */}
                <text
                  x={pt.x}
                  y={pt.y + (isPortrait ? 34 : 46)}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="15"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {tube.id}
                </text>
                {/* Concentration Sub-label */}
                <text
                  x={pt.x}
                  y={pt.y + (isPortrait ? 51 : 65)}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill={isPrepared ? '#047857' : '#475569'}
                  fontSize="11.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {tube.concLabel}
                </text>
                {/* Status / Ratio */}
                <text
                  x={pt.x}
                  y={pt.y + (isPortrait ? 66 : 82)}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill={tube.isUnknown ? '#B45309' : isPrepared ? '#047857' : '#64748B'}
                  fontSize="11"
                  fontWeight="700"
                >
                  {tube.isUnknown
                    ? isAr
                      ? 'عينة جاهزة ✓'
                      : 'Sample Ready ✓'
                    : isPrepared
                      ? isAr
                        ? 'مُخفّف ✓'
                        : 'Prepared ✓'
                      : isAr
                        ? `منظم (${tube.ratioLabel})`
                        : `Buffer (${tube.ratioLabel})`}
                </text>
              </g>
            );
          })}

          {/* ==================== BOTTOM TRAY: TIP BOX, PIPETTE, EJECT BIN ==================== */}
          <rect
            x={layout.tray.x}
            y={layout.tray.y}
            width={layout.tray.width}
            height={layout.tray.height}
            rx="18"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* 1. Sterile Tip Box */}
          <g data-testid="usp81-dil-tip-box">
            <rect
              x={layout.tipBox.x}
              y={layout.tipBox.y}
              width={layout.tipBox.width}
              height={layout.tipBox.height}
              rx="14"
              fill={holdingPipette && needsFreshTip ? '#E0F2FE' : '#FFFFFF'}
              stroke={needsFreshTip ? '#0284C7' : '#94A3B8'}
              strokeWidth={needsFreshTip ? '2.4' : '1.5'}
              strokeDasharray={holdingPipette && needsFreshTip ? '6 3' : undefined}
            />
            {[0, 1, 2, 3].map((col) => (
              <circle
                key={col}
                cx={layout.tipBox.x + (isPortrait ? 24 + col * 22 : 52 + col * 34)}
                cy={layout.tipBox.y + (isPortrait ? 44 : 26)}
                r={isPortrait ? '6' : '6.5'}
                fill="#BAE6FD"
                stroke="#0284C7"
                strokeWidth="1.5"
              />
            ))}
            <text
              x={layout.tipBox.x + layout.tipBox.width / 2}
              y={layout.tipBox.y + (isPortrait ? 86 : 54)}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize="13.5"
              fontWeight="800"
            >
              {isAr ? 'أطراف معقمة' : 'Sterile Tips'}
            </text>
            <text
              x={layout.tipBox.x + layout.tipBox.width / 2}
              y={layout.tipBox.y + (isPortrait ? 108 : 72)}
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#0369A1"
              fontSize="12"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              1000 µL
            </text>
          </g>

          {/* 2. Pipette Resting Slot */}
          <rect
            x={layout.pipetteHome.x - (isPortrait ? 62 : 112)}
            y={layout.pipetteHome.y - (isPortrait ? 72 : 42)}
            width={isPortrait ? 124 : 224}
            height={isPortrait ? 146 : 84}
            rx="14"
            fill="#FFFFFF"
            stroke={holdingPipette ? '#0284C7' : '#CBD5E1'}
            strokeWidth="1.6"
            strokeDasharray={holdingPipette ? '5 4' : undefined}
          />
          <text
            x={layout.pipetteHome.x}
            y={layout.pipetteHome.y + (isPortrait ? 52 : 30)}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#475569"
            fontSize="12.5"
            fontWeight="800"
          >
            {isAr ? 'ماصة التخفيف الدقيقة' : 'Dilution Micropipette'}
          </text>

          {/* 3. Tip Eject Bin (Far Right — Never in Path Between Tip Box & Tubes!) */}
          <g data-testid="usp81-dil-eject-bin">
            <rect
              x={layout.ejectBin.x}
              y={layout.ejectBin.y}
              width={layout.ejectBin.width}
              height={layout.ejectBin.height}
              rx="14"
              fill={needsEject ? '#FFFBEB' : '#FFFFFF'}
              stroke={needsEject ? '#D97706' : '#94A3B8'}
              strokeWidth={needsEject ? '2.4' : '1.5'}
              strokeDasharray={holdingPipette && needsEject ? '6 3' : undefined}
            />
            <rect
              x={layout.ejectBin.x + layout.ejectBin.width / 2 - 20}
              y={layout.ejectBin.y + (isPortrait ? 32 : 14)}
              width="40"
              height="24"
              rx="5"
              fill="#FEF3C7"
              stroke="#D97706"
              strokeWidth="1.6"
            />
            <text
              x={layout.ejectBin.x + layout.ejectBin.width / 2}
              y={layout.ejectBin.y + (isPortrait ? 86 : 54)}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize="13.5"
              fontWeight="800"
            >
              {isAr ? 'سلة الأطراف' : 'Tip Eject Bin'}
            </text>
            <text
              x={layout.ejectBin.x + layout.ejectBin.width / 2}
              y={layout.ejectBin.y + (isPortrait ? 108 : 72)}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#B45309"
              fontSize="12"
              fontWeight="700"
            >
              {isAr ? 'تبديل الطرف' : 'Drop Used Tip'}
            </text>
          </g>

          {/* ==================== INTERACTIVE DRAGGABLE MICROPIPETTE ==================== */}
          <g
            data-testid="usp81-dil-pipette"
            transform={`translate(${pipettePos.x}, ${holdingPipette ? pipettePos.y : pipettePos.y + 12})`}
            onPointerDown={allPrepared ? undefined : handleStartPipette}
            opacity={allPrepared ? 0.55 : 1}
            style={{ cursor: allPrepared ? 'default' : holdingPipette ? 'grabbing' : 'grab' }}
          >
              <rect x="-46" y="-72" width="92" height="90" fill="transparent" />
              <g transform={holdingPipette ? 'rotate(-16)' : 'scale(0.78) rotate(-14)'}>
                <rect x="-5" y="-76" width="10" height="10" rx="3" fill="#0284C7" />
                <rect
                  x="-9"
                  y="-66"
                  width="18"
                  height="38"
                  rx="6"
                  fill="#F8FAFC"
                  stroke="#334155"
                  strokeWidth="1.6"
                />
                <rect x="-9" y="-54" width="18" height="10" fill="#0284C7" />
                <polygon
                  points="-5,-28 5,-28 3,-14 -3,-14"
                  fill="#CBD5E1"
                  stroke="#475569"
                  strokeWidth="1.2"
                />
                {state.dilutionTipAttached && (
                  <g>
                    <polygon
                      points="-4,-14 4,-14 1.3,3 -1.3,3"
                      fill="#E0F2FE"
                      fillOpacity="0.9"
                      stroke="#0284C7"
                      strokeWidth="1.2"
                    />
                    {state.dilutionLoadedSource && (
                      <polygon
                        points="-3,-9 3,-9 1.1,2 -1.1,2"
                        fill={loadedColor}
                        fillOpacity="0.92"
                      />
                    )}
                  </g>
                )}
              </g>
              {holdingPipette && state.dilutionLoadedSource && (
                <g transform="translate(30, -38)" pointerEvents="none">
                  <rect x="-26" y="-12" width="52" height="20" rx="10" fill={loadedColor} />
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {state.dilutionLoadedSource}
                  </text>
                </g>
              )}
          </g>
        </svg>
      </div>

      {/* PROCEED TO SCENE 3 (WELL PUNCHING, FILLING & INCUBATION) */}
      {allPrepared && (
        <div className="shrink-0 w-full max-w-md px-3 pb-1">
          <button
            type="button"
            data-testid="usp81-proceed-plate-btn"
            onClick={() => {
              labAudio.playClick();
              onProceedToPlateAssay();
            }}
            className="w-full h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition-transform active:scale-[0.99]"
          >
            <span>
              {isAr
                ? 'المتابعة إلى حفر آبار الآغار والملء والحضن'
                : 'Proceed to Agar Well Punching & Incubation'}
            </span>
            <ForwardIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

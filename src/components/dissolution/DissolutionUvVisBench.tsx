import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  ApiSpec,
  DissolutionEvaluation,
  DissolutionState,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  Rect2D,
  RubTrackerState,
  advanceRubProgress,
  clientToSvgPoint,
  createRubTracker,
  distance2D,
  isPointInRect,
} from '../../utils/kineticPointer';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';

export interface DissolutionUvVisBenchProps {
  state: DissolutionState;
  evaluation: DissolutionEvaluation;
  api1: ApiSpec;
  quantified: boolean;
  onResetAnalyzerChoice: () => void;
  onWipeCuvette: () => void;
  onZeroUvBlank: () => void;
  onReadUvSample: () => void;
  onProceedToProfile: () => void;
}

type CuvetteKey = 'blank' | 'sample';

type ActiveDrag =
  | {
      kind: 'tissue';
      pos: Point2D;
    }
  | {
      kind: 'cuvette';
      id: CuvetteKey;
      source: 'tray' | 'chamber';
      pos: Point2D;
    }
  | {
      kind: 'lid';
      startPos: Point2D;
      startOpen: boolean;
      moved: boolean;
    };

const DESKTOP_VB = { width: 820, height: 410 } as const;

/**
 * Tactile Zero-Button UV-Vis Spectrophotometer Optical Bench (USP <711> & Standalone Instrument).
 * - Responsive Portrait (420x560 on mobile < 640px) & Wide Landscape (820x410 on desktop)
 * - Unified Pointer Events with -24px touch Y-offset and touch-none
 * - Draggable Optical Lens Tissue: rub back-and-forth across cuvette optical faces (0 -> 100%)
 * - Interactive Hinged Sample Compartment Lid: drag/flip open to swap cuvettes, close to seal dark chamber
 * - Draggable Blank (Buffer) & Sample Quartz Cuvettes: drag directly into/out of quartz optical slot
 * - Hardware Keys ONLY: ZERO and READ directly on the spectrophotometer digital panel
 */
export function DissolutionUvVisBench({
  state,
  evaluation,
  api1,
  quantified,
  onResetAnalyzerChoice,
  onWipeCuvette,
  onZeroUvBlank,
  onReadUvSample,
  onProceedToProfile,
}: DissolutionUvVisBenchProps) {
  const { t, lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.width;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.height;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [lidOpen, setLidOpen] = useState(true);
  const [slotCuvette, setSlotCuvette] = useState<CuvetteKey | null>(() =>
    state.uvSampleInserted ? 'sample' : state.uvBlankInserted ? 'blank' : null
  );
  const [wipeProgress, setWipeProgress] = useState<Record<CuvetteKey, number>>(() => ({
    blank: state.uvBlankZeroed ? 100 : 0,
    sample: state.uvCuvetteWiped ? 100 : 0,
  }));
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const [beamPulse, setBeamPulse] = useState(false);
  const [strayLightAlarm, setStrayLightAlarm] = useState(false);
  const [benchBanner, setBenchBanner] = useState<{
    tone: 'ok' | 'warn' | 'err';
    message: { ar: string; en: string };
  } | null>(null);

  const rubTrackersRef = useRef<Record<CuvetteKey, RubTrackerState>>({
    blank: createRubTracker(),
    sample: createRubTracker(),
  });
  const dragRef = useRef<ActiveDrag | null>(null);
  dragRef.current = drag;
  const beamTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  // Sync external state reset cleanly
  useEffect(() => {
    if (!state.uvCuvetteWiped && !state.uvBlankZeroed && !state.uvSampleInserted) {
      setWipeProgress({ blank: 0, sample: 0 });
      rubTrackersRef.current = {
        blank: createRubTracker(),
        sample: createRubTracker(),
      };
      setSlotCuvette(null);
      setLidOpen(true);
      setStrayLightAlarm(false);
    }
  }, [state.uvCuvetteWiped, state.uvBlankZeroed, state.uvSampleInserted]);

  useEffect(() => {
    return () => {
      if (beamTimerRef.current !== null) window.clearTimeout(beamTimerRef.current);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const flashBanner = useCallback(
    (tone: 'ok' | 'warn' | 'err', ar: string, en: string) => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      setBenchBanner({ tone, message: { ar, en } });
      bannerTimerRef.current = window.setTimeout(() => setBenchBanner(null), 3200);
    },
    []
  );

  const triggerBeamPulse = useCallback(() => {
    if (beamTimerRef.current !== null) {
      window.clearTimeout(beamTimerRef.current);
    }
    setBeamPulse(true);
    beamTimerRef.current = window.setTimeout(() => setBeamPulse(false), 780);
  }, []);

  // Responsive coordinates (Portrait 420x560 vs Desktop 820x410)
  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        chassis: { x: 14, y: 12, width: 392, height: 356 },
        lcd: { x: 26, y: 38, width: 368, height: 72 },
        zeroKey: { x: 26, y: 118, width: 178, height: 36 },
        readKey: { x: 216, y: 118, width: 178, height: 36 },
        opticalY: 280,
        lampX: 28,
        slitX: 92,
        detectorX: 338,
        chamber: { x: 158, y: 222, width: 104, height: 112 } as Rect2D,
        chamberDrop: { x: 138, y: 200, width: 144, height: 144 } as Rect2D,
        lidHinge: { x: 158, y: 222 },
        lidWidth: 104,
        tray: { x: 14, y: 380, width: 392, height: 170 },
        tissueHome: { x: 80, y: 468 },
        blankHome: { x: 210, y: 468 },
        sampleHome: { x: 340, y: 468 },
        cuvetteHitHalfW: 54,
        cuvetteHitHalfH: 62,
      };
    }
    return {
      chassis: { x: 16, y: 12, width: 788, height: 240 },
      lcd: { x: 522, y: 40, width: 264, height: 122 },
      zeroKey: { x: 522, y: 174, width: 126, height: 46 },
      readKey: { x: 660, y: 174, width: 126, height: 46 },
      opticalY: 150,
      lampX: 34,
      slitX: 112,
      detectorX: 432,
      chamber: { x: 210, y: 88, width: 116, height: 122 } as Rect2D,
      chamberDrop: { x: 188, y: 66, width: 160, height: 154 } as Rect2D,
      lidHinge: { x: 210, y: 88 },
      lidWidth: 116,
      tray: { x: 16, y: 264, width: 788, height: 134 },
      tissueHome: { x: 160, y: 334 },
      blankHome: { x: 410, y: 334 },
      sampleHome: { x: 660, y: 334 },
      cuvetteHitHalfW: 78,
      cuvetteHitHalfH: 52,
    };
  }, [isPortrait]);

  const getCuvetteCenter = useCallback(
    (id: CuvetteKey): Point2D => {
      if (slotCuvette === id) {
        return {
          x: layout.chamber.x + layout.chamber.width / 2,
          y: layout.chamber.y + layout.chamber.height / 2 + 6,
        };
      }
      return id === 'blank' ? layout.blankHome : layout.sampleHome;
    },
    [layout, slotCuvette]
  );

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  // ================= HARDWARE KEY HANDLERS =================

  const handleHardwareZero = () => {
    labAudio.playClick();
    triggerBeamPulse();
    if (lidOpen) {
      setStrayLightAlarm(true);
      labAudio.playFailureTone();
      flashBanner(
        'err',
        'خطأ ضوء شارد! أغلق الغطاء المفصلي أولاً قبل الضغط على ZERO.',
        'Stray Light Error! Close the hinged compartment lid before pressing ZERO.'
      );
      return;
    }
    if (slotCuvette !== 'blank') {
      labAudio.playFailureTone();
      flashBanner(
        'warn',
        'أدخل كيوفيت الشاهد (Buffer) داخل الحجرة أولاً ثم أغلق الغطاء واضغط ZERO.',
        'Drag the Blank (Buffer) cuvette into the slot first, close the lid, then press ZERO.'
      );
      return;
    }
    setStrayLightAlarm(false);
    labAudio.playThermalBeep();
    onZeroUvBlank();
    if (wipeProgress.blank < 100) {
      flashBanner(
        'warn',
        'تم التصفير (0.000 Abs) — نصيحة: امسح أوجه كيوفيت العينة بالمنديل البصري قبل إدخالها.',
        'Zeroed (0.000 Abs) — Tip: wipe the Sample cuvette with Lens Tissue before inserting.'
      );
    } else {
      flashBanner(
        'ok',
        'تم تصفير المطياف عند 0.000 Abs! افتح الغطاء، استبدل الشاهد بكيوفيت العينة، ثم اضغط READ.',
        'Baseline zeroed at 0.000 Abs! Open lid, swap in the wiped Sample cuvette, close lid, and press READ.'
      );
    }
  };

  const handleHardwareRead = () => {
    labAudio.playClick();
    triggerBeamPulse();
    if (lidOpen) {
      setStrayLightAlarm(true);
      labAudio.playFailureTone();
      flashBanner(
        'err',
        'خطأ ضوء شارد محيطي! أغلق الغطاء المفصلي للحجرة قبل القياس (READ).',
        'Ambient Stray Light Error! Close the hinged compartment lid before pressing READ.'
      );
      return;
    }
    if (slotCuvette !== 'sample') {
      labAudio.playFailureTone();
      flashBanner(
        'warn',
        'اسحب كيوفيت العينة داخل حجرة القياس وأغلق الغطاء قبل الضغط على READ.',
        'Drag the Sample Cuvette into the chamber and close the lid before pressing READ.'
      );
      return;
    }
    setStrayLightAlarm(false);
    labAudio.playThermalBeep();
    onReadUvSample();
    if (wipeProgress.sample < 100) {
      flashBanner(
        'err',
        'تنبيه تشتت ضوئي! كيوفيت العينة غير ممسوحة (خطأ بصمة +0.088 Abs). افتح الغطاء وامسحها وأعد القياس.',
        'Light-scatter error! Sample cuvette was unwiped (+0.088 Abs smudge bias). Wipe it and re-read.'
      );
    } else if (!state.uvBlankZeroed) {
      flashBanner(
        'warn',
        'تم القياس لكن الجهاز لم يُصفَّر بالشاهد (Blank)! أدخل الشاهد واضغط ZERO ثم أعد قراءة العينة.',
        'Measured without Blank ZERO! Insert Blank, press ZERO, then re-read Sample for exact Beer-Lambert accuracy.'
      );
    } else {
      flashBanner(
        'ok',
        `تم قياس امتصاصية العينة بدقة عند ${api1.lambdaMaxNm} nm!`,
        `Sample absorbance measured cleanly at ${api1.lambdaMaxNm} nm!`
      );
    }
  };

  // ================= POINTER HANDLERS =================

  const safeCapturePointer = (pointerId: number) => {
    safeSetPointerCapture(svgRef.current, pointerId);
  };

  const handleStartTissue = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeCapturePointer(e.pointerId);
    labAudio.playClick();
    setDrag({ kind: 'tissue', pos: toSvgPt(e) });
  };

  const handleStartCuvette = (
    id: CuvetteKey,
    source: 'tray' | 'chamber',
    e: React.PointerEvent<SVGGElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (source === 'chamber' && !lidOpen) {
      labAudio.playFailureTone();
      flashBanner(
        'warn',
        'افتح الغطاء المفصلي للحجرة أولاً لإخراج الكيوفيت.',
        'Flip open the hinged compartment lid first to remove the cuvette.'
      );
      return;
    }
    safeCapturePointer(e.pointerId);
    labAudio.playClick();
    setDrag({ kind: 'cuvette', id, source, pos: toSvgPt(e) });
  };

  const handleStartLid = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeCapturePointer(e.pointerId);
    setDrag({
      kind: 'lid',
      startPos: toSvgPt(e),
      startOpen: lidOpen,
      moved: false,
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    e.preventDefault();
    const pt = toSvgPt(e);

    if (cur.kind === 'lid') {
      const dy = pt.y - cur.startPos.y;
      const dx = pt.x - cur.startPos.x;
      const dist = distance2D(cur.startPos, pt);
      if (dist > 14) {
        const shouldOpen = dy < -10 || dx < -18;
        const shouldClose = dy > 10 || dx > 18;
        if (shouldOpen && !lidOpen) {
          labAudio.playClick();
          setLidOpen(true);
          setStrayLightAlarm(false);
          setDrag({ ...cur, moved: true });
        } else if (shouldClose && lidOpen) {
          labAudio.playClick();
          setLidOpen(false);
          setStrayLightAlarm(false);
          setDrag({ ...cur, moved: true });
        }
      }
      return;
    }

    if (cur.kind === 'tissue') {
      // Check rubbing against Blank or Sample cuvette (either on tray or inside open chamber)
      (['blank', 'sample'] as CuvetteKey[]).forEach((cid) => {
        const inClosedChamber = slotCuvette === cid && !lidOpen;
        if (inClosedChamber) return;
        const center = getCuvetteCenter(cid);
        const hitRect: Rect2D = {
          x: center.x - layout.cuvetteHitHalfW,
          y: center.y - layout.cuvetteHitHalfH,
          width: layout.cuvetteHitHalfW * 2,
          height: layout.cuvetteHitHalfH * 2,
        };
        const inside = isPointInRect(pt, hitRect);
        const prevTracker = rubTrackersRef.current[cid];
        const nextTracker = advanceRubProgress(prevTracker, pt, inside, 105);
        rubTrackersRef.current[cid] = nextTracker;

        if (nextTracker.progress > prevTracker.progress) {
          const pct = Math.min(100, Math.round(nextTracker.progress * 100));
          setWipeProgress((prev) => {
            if (prev[cid] >= 100) return prev;
            if (pct >= 100 && prev[cid] < 100) {
              labAudio.playPipetteSnap();
              if (cid === 'sample') {
                onWipeCuvette();
              }
              flashBanner(
                'ok',
                cid === 'sample'
                  ? 'تم مسح الأسطح الضوئية لكيوفيت العينة 100%!'
                  : 'تم مسح الأسطح الضوئية لكيوفيت الشاهد 100%!',
                cid === 'sample'
                  ? 'Sample Cuvette optical faces wiped 100% clean!'
                  : 'Blank Cuvette optical faces wiped 100% clean!'
              );
            }
            return { ...prev, [cid]: pct };
          });
        }
      });

      setDrag({ kind: 'tissue', pos: pt });
      return;
    }

    if (cur.kind === 'cuvette') {
      setDrag({ ...cur, pos: pt });
    }
  };

  const cancelDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDrag(null);
  };

  const finishDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }

    if (cur.kind === 'lid') {
      if (!cur.moved) {
        labAudio.playClick();
        setLidOpen((prev) => !prev);
        setStrayLightAlarm(false);
      }
    } else if (cur.kind === 'cuvette') {
      const overChamber = isPointInRect(cur.pos, layout.chamberDrop);
      if (overChamber) {
        if (!lidOpen) {
          labAudio.playFailureTone();
          flashBanner(
            'warn',
            'الغطاء مغلق! اسحب أو انقر الغطاء المفصلي لفتحه أولاً ثم أدخل الكيوفيت.',
            'Lid is closed! Flip open the hinged compartment lid first to insert the cuvette.'
          );
        } else {
          labAudio.playPipetteSnap();
          setSlotCuvette(cur.id);
          flashBanner(
            'ok',
            cur.id === 'blank'
              ? 'تم إدخال الشاهد (Buffer) — أغلق الغطاء الآن واضغط ZERO.'
              : 'تم إدخال كيوفيت العينة — أغلق الغطاء الآن واضغط READ.',
            cur.id === 'blank'
              ? 'Blank (Buffer) seated — close the hinged lid and press ZERO.'
              : 'Sample Cuvette seated — close the hinged lid and press READ.'
          );
        }
      } else if (cur.source === 'chamber') {
        labAudio.playClick();
        setSlotCuvette(null);
      }
    }

    setDrag(null);
  };

  // ================= DERIVED DISPLAY VALUES =================

  const absDisplay = strayLightAlarm
    ? 'ERR'
    : state.uvSampleInserted && state.uvMeasuredAbs !== null
      ? state.uvMeasuredAbs.toFixed(3)
      : state.uvBlankZeroed
        ? '0.000'
        : '---';

  const releaseDisplay =
    state.uvSampleInserted && !strayLightAlarm
      ? `${evaluation.releaseAt30MinPct.toFixed(1)}%`
      : '—';

  const draggingCuvette = drag?.kind === 'cuvette' ? drag : null;
  const draggingTissue = drag?.kind === 'tissue' ? drag : null;
  const isCuvetteOverChamber =
    draggingCuvette !== null && isPointInRect(draggingCuvette.pos, layout.chamberDrop);

  // Reusable Vector Quartz Cuvette renderer
  const renderQuartzCuvette = (
    id: CuvetteKey,
    cx: number,
    cy: number,
    mode: 'tray' | 'chamber' | 'drag'
  ) => {
    const pct = wipeProgress[id];
    const isClean = pct >= 100;
    const smudgeOpacity = Math.max(0, (100 - pct) / 100);
    const isSample = id === 'sample';
    const capColor = isSample ? '#0284C7' : '#64748B';
    const fluidColor = isSample ? '#38BDF8' : '#E0F2FE';

    const showTrayCard = mode === 'tray';
    const scale = mode === 'chamber' ? 0.92 : mode === 'drag' ? 1.04 : 1;

    return (
      <g
        transform={`translate(${cx}, ${cy}) scale(${scale})`}
        style={{
          cursor: mode === 'drag' ? 'grabbing' : 'grab',
          pointerEvents: mode === 'drag' ? 'none' : 'auto',
        }}
      >
        {/* Tray Card Background */}
        {showTrayCard && (
          <rect
            x={isPortrait ? -56 : -106}
            y={isPortrait ? -54 : -48}
            width={isPortrait ? 112 : 212}
            height={isPortrait ? 114 : 96}
            rx="14"
            fill={isClean ? '#ECFDF5' : '#FFFFFF'}
            stroke={
              draggingTissue
                ? '#F59E0B'
                : isClean
                  ? '#10B981'
                  : '#CBD5E1'
            }
            strokeWidth={draggingTissue || isClean ? '2' : '1.5'}
            strokeDasharray={draggingTissue && !isClean ? '5 3' : undefined}
          />
        )}

        {/* Quartz Cuvette Graphic */}
        <g
          transform={
            showTrayCard
              ? isPortrait
                ? 'translate(0, -14)'
                : 'translate(-66, 0)'
              : 'translate(0, 0)'
          }
        >
          {/* Cap */}
          <rect x="-15" y="-36" width="30" height="9" rx="2.5" fill={capColor} />
          {/* Outer Quartz Body */}
          <rect
            x="-17"
            y="-27"
            width="34"
            height="62"
            rx="3.5"
            fill="#FFFFFF"
            stroke={isSample ? '#0284C7' : '#64748B'}
            strokeWidth="1.8"
          />
          {/* Frosted Side Grip Strips */}
          <rect x="-16" y="-25" width="5" height="58" fill="#CBD5E1" opacity="0.7" />
          <rect x="11" y="-25" width="5" height="58" fill="#CBD5E1" opacity="0.7" />
          {/* Aqueous Meniscus Fill */}
          <path
            d="M -11 -4 Q 0 -1 11 -4 L 11 33 L -11 33 Z"
            fill={fluidColor}
            fillOpacity={isSample ? 0.48 : 0.72}
          />
          <path
            d="M -11 -4 Q 0 -1 11 -4"
            fill="none"
            stroke={isSample ? '#0284C7' : '#94A3B8'}
            strokeWidth="1.4"
          />

          {/* Visible Amber Fingerprint Smudge on Clear Optical Face until Wiped 100% */}
          {!isClean && (
            <g
              data-testid={isSample ? 'diss-cuvette-smudge' : undefined}
              opacity={0.9 * smudgeOpacity}
            >
              <ellipse
                cx="0"
                cy="12"
                rx="8.5"
                ry="11.5"
                fill="#F59E0B"
                fillOpacity="0.4"
                stroke="#D97706"
                strokeWidth="1.2"
                strokeDasharray="2.5 2"
              />
              <path
                d="M -4 8 Q 0 5 4 8 M -4.5 13 Q 0 10 4.5 13 M -3.5 18 Q 0 15 3.5 18"
                fill="none"
                stroke="#B45309"
                strokeWidth="1"
              />
            </g>
          )}

          {/* Clean Optical Glint when Wiped */}
          {isClean && (
            <path
              d="M -7 4 L -2 -1 M -7 11 L 2 2"
              stroke="#0EA5E9"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.85"
            />
          )}
        </g>

        {/* Crisp Legible Labels & Wipe Bar on Tray */}
        {showTrayCard && (
          <g>
            <text
              x={isPortrait ? 0 : 28}
              y={isPortrait ? 33 : -14}
              textAnchor="middle"
              fill="#0F172A"
              fontSize={isPortrait ? '13' : '14'}
              fontWeight="800"
            >
              {isSample
                ? isAr
                  ? 'كيوفيت العينة'
                  : 'Sample Cuvette'
                : isAr
                  ? 'كيوفيت الشاهد'
                  : 'Blank (Buffer)'}
            </text>
            {/* Wipe Progress Mini-Bar */}
            <rect
              x={isPortrait ? -42 : -22}
              y={isPortrait ? 40 : 0}
              width={isPortrait ? 84 : 100}
              height="6"
              rx="3"
              fill="#E2E8F0"
            />
            <rect
              x={isPortrait ? -42 : -22}
              y={isPortrait ? 40 : 0}
              width={(isPortrait ? 84 : 100) * (pct / 100)}
              height="6"
              rx="3"
              fill={isClean ? '#10B981' : '#F59E0B'}
            />
            <text
              x={isPortrait ? 0 : 28}
              y={isPortrait ? 55 : 22}
              textAnchor="middle"
              fill={isClean ? '#047857' : '#B45309'}
              fontSize="11"
              fontWeight="800"
            >
              {isClean
                ? isAr
                  ? 'نظيف ✓'
                  : 'Clean 100% ✓'
                : pct === 0
                  ? isAr
                    ? 'توجد بصمة'
                    : 'Smudge 0%'
                  : isAr
                    ? `${pct}%`
                    : `Wiping ${pct}%`}
            </text>
          </g>
        )}
      </g>
    );
  };

  return (
    <div
      data-testid="diss-scene-uv-bench"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2 sm:px-5 py-1 flex flex-col items-center justify-between overflow-hidden select-none touch-none"
    >
      {/* Compact Top Utility Strip (Instrument Title + Switch Analyzer Navigation ONLY) */}
      <div className="shrink-0 w-full flex items-center justify-between gap-2 px-1 pb-0.5">
        <span className="text-[11px] sm:text-xs font-extrabold text-slate-700 truncate">
          {t('dissolution.uvBenchTitle')}
        </span>
        <button
          type="button"
          data-testid="diss-switch-analyzer-btn"
          onClick={() => {
            labAudio.playClick();
            onResetAnalyzerChoice();
          }}
          className="text-[11px] font-extrabold text-sky-700 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('dissolution.routeSwitchBtn')}</span>
        </button>
      </div>

      {/* Inline Feedback Banner (if active) */}
      {benchBanner && (
        <div
          role="status"
          className={`shrink-0 w-full rounded-xl border px-3 py-1.5 mb-1 text-[11px] sm:text-xs font-extrabold text-center ${
            benchBanner.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : benchBanner.tone === 'err'
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          {benchBanner.message[lang]}
        </div>
      )}

      {/* FULL-CANVAS TACTILE UV-VIS OPTICAL BENCH SVG */}
      <div
        dir="ltr"
        className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden touch-none"
      >
        <svg
          ref={svgRef}
          direction="ltr"
          style={{ direction: 'ltr' }}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={cancelDrag}
          onLostPointerCapture={() => cancelDrag()}
          className="w-full h-full block touch-none select-none"
          role="img"
          aria-label={
            isAr
              ? 'مطياف الأشعة فوق البنفسجية التفاعلي مع غطاء مفصلي وكيوفيتات قابلة للسحب ومنديل مسح بصري'
              : 'Interactive UV-Vis Spectrophotometer bench with hinged lid, draggable quartz cuvettes, and optical lens tissue'
          }
        >
          {/* Clean Outer Bench Frame */}
          <rect
            x="4"
            y="4"
            width={vbW - 8}
            height={vbH - 8}
            rx="20"
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />

          {/* ================= TOP ZONE: UV-VIS SPECTROPHOTOMETER CHASSIS ================= */}
          <rect
            x={layout.chassis.x}
            y={layout.chassis.y}
            width={layout.chassis.width}
            height={layout.chassis.height}
            rx="16"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="2"
          />

          {/* Instrument Housing Label */}
          <text
            x={layout.chassis.x + 14}
            y={layout.chassis.y + 18}
            fill="#334155"
            fontSize="12.5"
            fontWeight="800"
          >
            {isAr ? 'مطياف الأشعة فوق البنفسجية' : 'Dual-Beam UV-Vis Spectrophotometer'}
          </text>
          <text
            x={layout.chassis.x + layout.chassis.width - 14}
            y={layout.chassis.y + 18}
            textAnchor="end"
            fill="#64748B"
            fontSize="11.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            b = 1.00 cm
          </text>

          {/* DARK DIGITAL INSTRUMENT READOUT SCREEN */}
          <rect
            x={layout.lcd.x}
            y={layout.lcd.y}
            width={layout.lcd.width}
            height={layout.lcd.height}
            rx="12"
            fill="#0B1220"
            stroke="#334155"
            strokeWidth="1.8"
          />

          {isPortrait ? (
            <g>
              {/* 3-Column Digital Readout on Portrait */}
              <line
                x1={layout.lcd.x + layout.lcd.width / 3}
                y1={layout.lcd.y + 8}
                x2={layout.lcd.x + layout.lcd.width / 3}
                y2={layout.lcd.y + layout.lcd.height - 8}
                stroke="#1E293B"
                strokeWidth="1.5"
              />
              <line
                x1={layout.lcd.x + (layout.lcd.width * 2) / 3}
                y1={layout.lcd.y + 8}
                x2={layout.lcd.x + (layout.lcd.width * 2) / 3}
                y2={layout.lcd.y + layout.lcd.height - 8}
                stroke="#1E293B"
                strokeWidth="1.5"
              />
              {/* Col 1: Lambda */}
              <text
                x={layout.lcd.x + layout.lcd.width / 6}
                y={layout.lcd.y + 22}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="11.5"
                fontWeight="700"
              >
                λmax
              </text>
              <text
                x={layout.lcd.x + layout.lcd.width / 6}
                y={layout.lcd.y + 52}
                textAnchor="middle"
                fill="#C4B5FD"
                fontSize="19"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {api1.lambdaMaxNm} nm
              </text>
              {/* Col 2: Absorbance */}
              <text
                x={layout.lcd.x + layout.lcd.width / 2}
                y={layout.lcd.y + 22}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="11.5"
                fontWeight="700"
              >
                Abs (AU)
              </text>
              <text
                data-testid="diss-uv-abs-val"
                x={layout.lcd.x + layout.lcd.width / 2}
                y={layout.lcd.y + 52}
                textAnchor="middle"
                fill={
                  strayLightAlarm || state.uvMeasuredWithSmudge
                    ? '#FB7185'
                    : state.uvSampleInserted
                      ? '#34D399'
                      : '#38BDF8'
                }
                fontSize="19"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {absDisplay}
              </text>
              {/* Col 3: % Release */}
              <text
                x={layout.lcd.x + (layout.lcd.width * 5) / 6}
                y={layout.lcd.y + 22}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="11.5"
                fontWeight="700"
              >
                {isAr ? 'نسبة التحرر' : 'Release %'}
              </text>
              <text
                data-testid="diss-uv-release-val"
                x={layout.lcd.x + (layout.lcd.width * 5) / 6}
                y={layout.lcd.y + 52}
                textAnchor="middle"
                fill="#6EE7B7"
                fontSize="19"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {releaseDisplay}
              </text>
            </g>
          ) : (
            <g>
              {/* Stacked Telemetry Readout on Desktop Right Panel */}
              <text
                x={layout.lcd.x + 14}
                y={layout.lcd.y + 24}
                fill="#94A3B8"
                fontSize="12"
                fontWeight="700"
              >
                λ = {api1.lambdaMaxNm} nm
              </text>
              <text
                x={layout.lcd.x + layout.lcd.width - 14}
                y={layout.lcd.y + 24}
                textAnchor="end"
                fill={lidOpen ? '#FBBF24' : '#34D399'}
                fontSize="11.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr
                  ? lidOpen
                    ? '● الغطاء مفتوح'
                    : '● إغلاق معتم'
                  : lidOpen
                    ? '● LID OPEN'
                    : '● DARK SEAL'}
              </text>
              <line
                x1={layout.lcd.x + 12}
                y1={layout.lcd.y + 34}
                x2={layout.lcd.x + layout.lcd.width - 12}
                y2={layout.lcd.y + 34}
                stroke="#1E293B"
                strokeWidth="1.4"
              />
              <text
                x={layout.lcd.x + 14}
                y={layout.lcd.y + 56}
                fill="#94A3B8"
                fontSize="11.5"
                fontWeight="700"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr ? 'الامتصاصية (AU)' : 'ABSORBANCE (AU)'}
              </text>
              <text
                data-testid="diss-uv-abs-val"
                x={layout.lcd.x + 14}
                y={layout.lcd.y + 88}
                fill={
                  strayLightAlarm || state.uvMeasuredWithSmudge
                    ? '#FB7185'
                    : state.uvSampleInserted
                      ? '#34D399'
                      : '#38BDF8'
                }
                fontSize="26"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {absDisplay} Abs
              </text>
              <text
                x={layout.lcd.x + 14}
                y={layout.lcd.y + 110}
                fill="#94A3B8"
                fontSize="11.5"
                fontWeight="700"
              >
                {isAr ? 'نسبة التحرر' : 'RELEASE'}
              </text>
              <text
                data-testid="diss-uv-release-val"
                x={layout.lcd.x + layout.lcd.width - 14}
                y={layout.lcd.y + 110}
                textAnchor="end"
                fill="#6EE7B7"
                fontSize="14.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {releaseDisplay}
              </text>
            </g>
          )}

          {/* REAL HARDWARE MEMBRANE KEY 1: ZERO */}
          <g
            role="button"
            tabIndex={0}
            data-testid="diss-uv-hw-zero-btn"
            aria-label={isAr ? 'زر تصفير المطياف ZERO' : 'Spectrophotometer ZERO hardware key'}
            onClick={handleHardwareZero}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleHardwareZero();
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={layout.zeroKey.x}
              y={layout.zeroKey.y}
              width={layout.zeroKey.width}
              height={layout.zeroKey.height}
              rx="10"
              fill={state.uvBlankZeroed ? '#0F766E' : '#1E293B'}
              stroke={state.uvBlankZeroed ? '#14B8A6' : '#475569'}
              strokeWidth="2"
            />
            <text
              x={layout.zeroKey.x + layout.zeroKey.width / 2}
              y={layout.zeroKey.y + layout.zeroKey.height / 2 + 5}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fill="#FFFFFF"
              fontSize="14"
              fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
              fontWeight="800"
            >
              {isAr
                ? state.uvBlankZeroed
                  ? 'تصفير ✓'
                  : 'تصفير'
                : state.uvBlankZeroed
                  ? 'ZERO ✓'
                  : 'ZERO'}
            </text>
          </g>

          {/* REAL HARDWARE MEMBRANE KEY 2: READ */}
          <g
            role="button"
            tabIndex={0}
            data-testid="diss-uv-hw-read-btn"
            aria-label={isAr ? 'زر قياس الامتصاصية READ' : 'Spectrophotometer READ hardware key'}
            onClick={handleHardwareRead}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleHardwareRead();
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={layout.readKey.x}
              y={layout.readKey.y}
              width={layout.readKey.width}
              height={layout.readKey.height}
              rx="10"
              fill="#0284C7"
              stroke="#0369A1"
              strokeWidth="2"
            />
            <text
              x={layout.readKey.x + layout.readKey.width / 2}
              y={layout.readKey.y + layout.readKey.height / 2 + 5}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fill="#FFFFFF"
              fontSize="14"
              fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
              fontWeight="800"
            >
              {isAr ? 'قراءة' : 'READ'}
            </text>
          </g>

          {/* ================= OPTICAL BEAM PATH & HINGED SAMPLE COMPARTMENT ================= */}
          {/* D2 UV Deuterium Lamp */}
          <rect
            x={layout.lampX}
            y={layout.opticalY - 30}
            width="52"
            height="60"
            rx="10"
            fill="#0F172A"
            stroke="#334155"
            strokeWidth="1.6"
          />
          <circle
            cx={layout.lampX + 26}
            cy={layout.opticalY}
            r={beamPulse ? '14' : '11'}
            fill="#A855F7"
            opacity={beamPulse ? 1 : 0.82}
          />
          <text
            x={layout.lampX + 26}
            y={layout.opticalY + 46}
            textAnchor="middle"
            fill="#334155"
            fontSize="11.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            D2 UV
          </text>

          {/* Monochromator Slit */}
          <rect
            x={layout.slitX}
            y={layout.opticalY - 34}
            width="13"
            height="68"
            rx="3"
            fill="#475569"
          />
          <rect
            x={layout.slitX}
            y={layout.opticalY - 6}
            width="13"
            height="12"
            fill="#DDD6FE"
          />

          {/* Incident UV Beam (I0) */}
          <line
            x1={layout.lampX + 52}
            y1={layout.opticalY}
            x2={layout.chamber.x}
            y2={layout.opticalY}
            stroke="#8B5CF6"
            strokeWidth={beamPulse ? '5.5' : '3.5'}
            strokeDasharray={beamPulse ? undefined : '10 5'}
            opacity={beamPulse ? 1 : 0.86}
            style={{ transition: 'stroke-width 180ms ease, opacity 180ms ease' }}
          />

          {/* Transmitted UV Beam (I) */}
          <line
            x1={layout.chamber.x + layout.chamber.width}
            y1={layout.opticalY}
            x2={layout.detectorX}
            y2={layout.opticalY}
            stroke={
              strayLightAlarm
                ? '#F59E0B'
                : slotCuvette === 'sample'
                  ? '#38BDF8'
                  : '#8B5CF6'
            }
            strokeWidth={beamPulse ? '5' : slotCuvette === 'sample' ? '2.8' : '3.5'}
            strokeOpacity={beamPulse ? 0.96 : slotCuvette === 'sample' ? 0.68 : 0.88}
            strokeDasharray={beamPulse ? undefined : '10 5'}
            style={{ transition: 'stroke-width 180ms ease, stroke-opacity 180ms ease' }}
          />

          {/* Sample Compartment Interior */}
          <rect
            x={layout.chamber.x}
            y={layout.chamber.y}
            width={layout.chamber.width}
            height={layout.chamber.height}
            rx="10"
            fill={lidOpen ? '#E2E8F0' : '#0F172A'}
            stroke={
              isCuvetteOverChamber && lidOpen
                ? '#0EA5E9'
                : strayLightAlarm
                  ? '#F43F5E'
                  : '#64748B'
            }
            strokeWidth={isCuvetteOverChamber ? '3' : '2'}
          />

          {/* Ambient Stray Light Glow when Lid is Open */}
          {lidOpen && (
            <rect
              x={layout.chamber.x + 2}
              y={layout.chamber.y + 2}
              width={layout.chamber.width - 4}
              height="34"
              rx="8"
              fill="#FDE68A"
              fillOpacity="0.45"
              pointerEvents="none"
            />
          )}

          {/* Subtle Glowing Quartz Slot Hint ONLY when holding a valid cuvette */}
          {draggingCuvette && lidOpen && (
            <rect
              x={layout.chamber.x + 22}
              y={layout.chamber.y + 22}
              width={layout.chamber.width - 44}
              height={layout.chamber.height - 36}
              rx="8"
              fill="#0EA5E9"
              fillOpacity={isCuvetteOverChamber ? 0.24 : 0.1}
              stroke="#0284C7"
              strokeWidth="2.2"
              strokeDasharray="6 4"
              pointerEvents="none"
            />
          )}

          {/* Seated Cuvette inside Optical Chamber */}
          {slotCuvette &&
            !(draggingCuvette && draggingCuvette.id === slotCuvette) && (
              <g
                data-testid={`diss-uv-chamber-cuvette-${slotCuvette}`}
                onPointerDown={(e) => handleStartCuvette(slotCuvette, 'chamber', e)}
              >
                {renderQuartzCuvette(
                  slotCuvette,
                  layout.chamber.x + layout.chamber.width / 2,
                  layout.chamber.y + layout.chamber.height / 2 + 4,
                  'chamber'
                )}
              </g>
            )}

          {/* Empty Slot Label */}
          {!slotCuvette && (
            <text
              x={layout.chamber.x + layout.chamber.width / 2}
              y={layout.chamber.y + layout.chamber.height / 2 + 4}
              textAnchor="middle"
              fill={lidOpen ? '#475569' : '#94A3B8'}
              fontSize="11.5"
              fontWeight="800"
              pointerEvents="none"
            >
              {lidOpen
                ? isAr
                  ? 'حامل الكيوفيت'
                  : 'Quartz Slot'
                : isAr
                  ? 'حجرة معتمة'
                  : 'Dark Chamber'}
            </text>
          )}

          {/* Red Fingerprint Scatter Rays during Beam Pulse on Unwiped Cuvette */}
          {beamPulse && slotCuvette && wipeProgress[slotCuvette] < 100 && (
            <g stroke="#FB7185" strokeWidth="2" opacity="0.9" pointerEvents="none">
              <line
                x1={layout.chamber.x + layout.chamber.width / 2}
                y1={layout.opticalY}
                x2={layout.chamber.x + layout.chamber.width + 16}
                y2={layout.opticalY - 30}
                strokeDasharray="4 3"
              />
              <line
                x1={layout.chamber.x + layout.chamber.width / 2}
                y1={layout.opticalY}
                x2={layout.chamber.x + layout.chamber.width + 18}
                y2={layout.opticalY + 28}
                strokeDasharray="4 3"
              />
            </g>
          )}

          {/* INTERACTIVE HINGED DARK COMPARTMENT LID (Drag/Flip Open & Closed Directly!) */}
          <g
            data-testid="diss-uv-hinged-lid"
            role="button"
            tabIndex={0}
            aria-label={
              lidOpen
                ? isAr
                  ? 'غطاء الحجرة مفتوح — اسحب للأسفل أو انقر للإغلاق'
                  : 'Compartment lid open — drag down or tap to close'
                : isAr
                  ? 'غطاء الحجرة مغلق — اسحب للأعلى أو انقر للفتح'
                  : 'Compartment lid closed — drag up or tap to open'
            }
            onPointerDown={handleStartLid}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                labAudio.playClick();
                setLidOpen((prev) => !prev);
                setStrayLightAlarm(false);
              }
            }}
            style={{ cursor: 'grab' }}
          >
            {/* Hinged Lid Arm pivoting smoothly around top-left hinge */}
            <g
              transform={`translate(${layout.lidHinge.x}, ${layout.lidHinge.y}) rotate(${lidOpen ? -25 : 0})`}
              style={{ transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            >
              {/* Generous transparent hit target */}
              <rect
                x="-8"
                y="-26"
                width={layout.lidWidth + 24}
                height="46"
                fill="transparent"
              />
              {/* Dark Anodized Compartment Cover */}
              <rect
                x="0"
                y="-12"
                width={layout.lidWidth}
                height="16"
                rx="6"
                fill={lidOpen ? '#475569' : '#1E293B'}
                stroke={lidOpen ? '#F59E0B' : '#10B981'}
                strokeWidth="2"
              />
              {/* Tactile Lift Tab Handle */}
              <rect
                x={layout.lidWidth - 28}
                y="-18"
                width="24"
                height="8"
                rx="4"
                fill={lidOpen ? '#F59E0B' : '#10B981'}
              />
              {/* Hinge Pin */}
              <circle cx="5" cy="-4" r="4" fill="#CBD5E1" stroke="#334155" strokeWidth="1.4" />
            </g>
          </g>

          {/* Lid Status Label directly below Chamber */}
          <text
            x={layout.chamber.x + layout.chamber.width / 2}
            y={layout.chamber.y + layout.chamber.height + 18}
            textAnchor="middle"
            fill={lidOpen ? '#B45309' : '#047857'}
            fontSize="12"
            fontWeight="800"
          >
            {lidOpen
              ? isAr
                ? 'الغطاء مفتوح — اسحب للإغلاق'
                : 'Lid Open — Drag or Tap to Close'
              : isAr
                ? 'الغطاء مغلق بإحكام ✓'
                : 'Dark Lid Sealed ✓'}
          </text>

          {/* Photodiode Detector */}
          <rect
            x={layout.detectorX}
            y={layout.opticalY - 30}
            width="52"
            height="60"
            rx="10"
            fill="#0F172A"
            stroke="#334155"
            strokeWidth="1.6"
          />
          <rect
            x={layout.detectorX + 5}
            y={layout.opticalY - 12}
            width="9"
            height="24"
            rx="2.5"
            fill={beamPulse ? '#34D399' : '#38BDF8'}
          />
          <text
            x={layout.detectorX + 26}
            y={layout.opticalY + 46}
            textAnchor="middle"
            fill="#334155"
            fontSize="11.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="embed"
          >
            {isAr ? 'الكاشف' : 'DETECTOR'}
          </text>

          {/* ================= BOTTOM ZONE: THUMB-FRIENDLY DRAGGABLE TOOLS & CUVETTES TRAY ================= */}
          <rect
            x={layout.tray.x}
            y={layout.tray.y}
            width={layout.tray.width}
            height={layout.tray.height}
            rx="16"
            fill="#F8FAFC"
            stroke="#E2E8F0"
            strokeWidth="1.4"
          />
          <text
            x={vbW / 2}
            y={layout.tray.y + 18}
            textAnchor="middle"
            fill="#475569"
            fontSize="12"
            fontWeight="800"
          >
            {isAr
              ? 'امسح الكيوفيت بالمنديل ثم اسحبها داخل الحجرة وأغلق الغطاء'
              : 'Rub Lens Tissue across cuvette, drag into open slot, close lid, then ZERO / READ'}
          </text>

          {/* 1. DRAGGABLE OPTICAL LENS TISSUE */}
          <g
            data-testid="diss-uv-tool-tissue"
            opacity={draggingTissue ? 0.25 : 1}
            onPointerDown={handleStartTissue}
            style={{ cursor: 'grab' }}
          >
            <rect
              x={layout.tissueHome.x - (isPortrait ? 56 : 106)}
              y={layout.tissueHome.y - (isPortrait ? 54 : 48)}
              width={isPortrait ? 112 : 212}
              height={isPortrait ? 114 : 96}
              rx="14"
              fill="#FFFBEB"
              stroke="#F59E0B"
              strokeWidth="1.8"
            />
            <g
              transform={`translate(${layout.tissueHome.x + (isPortrait ? 0 : -62)}, ${layout.tissueHome.y + (isPortrait ? -14 : 0)})`}
            >
              {/* Folded Optical Lens Paper Graphic */}
              <path
                d="M -26 -20 L 18 -26 L 28 18 L -18 24 Z"
                fill="#FFFFFF"
                stroke="#D97706"
                strokeWidth="1.8"
              />
              <path
                d="M -18 -12 L 10 -16 M -14 0 L 14 -4 M -10 10 L 16 6"
                stroke="#FDE68A"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {/* Sparkle star */}
              <path
                d="M 16 -18 L 19 -12 L 25 -9 L 19 -6 L 16 0 L 13 -6 L 7 -9 L 13 -12 Z"
                fill="#F59E0B"
              />
            </g>
            <text
              x={layout.tissueHome.x + (isPortrait ? 0 : 28)}
              y={layout.tissueHome.y + (isPortrait ? 33 : -6)}
              textAnchor="middle"
              fill="#92400E"
              fontSize={isPortrait ? '13' : '14'}
              fontWeight="800"
            >
              {isAr ? 'منديل بصري' : 'Lens Tissue'}
            </text>
            <text
              x={layout.tissueHome.x + (isPortrait ? 0 : 28)}
              y={layout.tissueHome.y + (isPortrait ? 51 : 14)}
              textAnchor="middle"
              fill="#B45309"
              fontSize="11.5"
              fontWeight="700"
            >
              {isAr ? 'اسحب وافرك' : 'Drag & Rub'}
            </text>
          </g>

          {/* 2. DRAGGABLE BLANK CUVETTE (TRAY) */}
          {slotCuvette !== 'blank' ? (
            <g
              data-testid="diss-uv-cuvette-blank"
              opacity={draggingCuvette?.id === 'blank' ? 0.25 : 1}
              onPointerDown={(e) => handleStartCuvette('blank', 'tray', e)}
            >
              {renderQuartzCuvette('blank', layout.blankHome.x, layout.blankHome.y, 'tray')}
            </g>
          ) : (
            <g>
              <rect
                x={layout.blankHome.x - (isPortrait ? 56 : 106)}
                y={layout.blankHome.y - (isPortrait ? 54 : 48)}
                width={isPortrait ? 112 : 212}
                height={isPortrait ? 114 : 96}
                rx="14"
                fill="#F1F5F9"
                stroke="#CBD5E1"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <text
                x={layout.blankHome.x}
                y={layout.blankHome.y + 4}
                textAnchor="middle"
                fill="#64748B"
                fontSize="12"
                fontWeight="800"
              >
                {isAr ? 'الشاهد داخل الحجرة' : 'Blank in Slot'}
              </text>
            </g>
          )}

          {/* 3. DRAGGABLE SAMPLE CUVETTE (TRAY) */}
          {slotCuvette !== 'sample' ? (
            <g
              data-testid="diss-uv-cuvette-sample"
              opacity={draggingCuvette?.id === 'sample' ? 0.25 : 1}
              onPointerDown={(e) => handleStartCuvette('sample', 'tray', e)}
            >
              {renderQuartzCuvette('sample', layout.sampleHome.x, layout.sampleHome.y, 'tray')}
            </g>
          ) : (
            <g>
              <rect
                x={layout.sampleHome.x - (isPortrait ? 56 : 106)}
                y={layout.sampleHome.y - (isPortrait ? 54 : 48)}
                width={isPortrait ? 112 : 212}
                height={isPortrait ? 114 : 96}
                rx="14"
                fill="#F1F5F9"
                stroke="#CBD5E1"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <text
                x={layout.sampleHome.x}
                y={layout.sampleHome.y + 4}
                textAnchor="middle"
                fill="#64748B"
                fontSize="12"
                fontWeight="800"
              >
                {isAr ? 'العينة داخل الحجرة' : 'Sample in Slot'}
              </text>
            </g>
          )}

          {/* ================= ACTIVELY DRAGGED TOOL / CUVETTE (TOP Z-LAYER) ================= */}
          {draggingCuvette &&
            renderQuartzCuvette(
              draggingCuvette.id,
              draggingCuvette.pos.x,
              draggingCuvette.pos.y,
              'drag'
            )}

          {draggingTissue && (
            <g
              transform={`translate(${draggingTissue.pos.x}, ${draggingTissue.pos.y}) rotate(-12)`}
              pointerEvents="none"
            >
              <path
                d="M -28 -22 L 20 -28 L 30 20 L -20 26 Z"
                fill="#FFFFFF"
                fillOpacity="0.96"
                stroke="#D97706"
                strokeWidth="2.2"
              />
              <path
                d="M -16 -10 L 12 -14 M -12 2 L 16 -2 M -8 12 L 16 8"
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          )}
        </svg>
      </div>

      {/* Smudge Error Banner & Proceed Navigation CTA (Navigation ONLY, zero procedural buttons) */}
      {(state.uvMeasuredWithSmudge || quantified) && (
        <div className="shrink-0 w-full flex flex-wrap items-center justify-center gap-2 pt-1">
          {state.uvMeasuredWithSmudge && (
            <div
              data-testid="diss-uv-smudge-error"
              className="rounded-xl bg-rose-50 border border-rose-300 px-3 py-1.5 text-[11px] font-bold text-rose-900 flex items-center gap-1.5"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{t('dissolution.uvFingerprintErrorBanner')}</span>
            </div>
          )}

          {quantified && (
            <button
              type="button"
              data-testid="diss-goto-profile"
              onClick={() => {
                labAudio.playClick();
                onProceedToProfile();
              }}
              className="tactile-btn h-9 sm:h-10 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{t('dissolution.proceedToProfile')}</span>
              <ForwardIcon className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

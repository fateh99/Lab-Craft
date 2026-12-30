import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  CheckCircle2,
  FlaskConical,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { ChemText } from '../common/ChemText';
import { LabInstructionBanner } from '../common/LabInstructionBanner';
import { LabCalculatorDrawer } from '../common/LabCalculatorDrawer';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { TlcWorkbenchSvg } from './TlcWorkbenchSvg';
import { TlcRealityBridgeCard } from './TlcRealityBridgeCard';
import {
  TLC_COMPOUNDS,
  TLC_LANES,
  TLC_OPTIMAL_FRONT_MAX_PCT,
  TLC_OPTIMAL_FRONT_MIN_PCT,
  TLC_WET_FRONT_FADE_SEC,
  type TlcAnalyteId,
  type TlcDetectMode,
  type TlcEvaluationResult,
  type TlcHandlingTool,
  type TlcMode,
  type TlcPurityDecision,
  type TlcSolventId,
  type TlcStage,
  type TlcState,
  type TlcVialId,
  type TlcWritingTool,
  checkSpotGeometry,
  createInitialTlcState,
  evaluateEluentRatio,
  evaluateTlcRun,
  getChamberDepthCm,
  getCylinderTotalMl,
} from '../../engine/tlcEngine';

export interface TlcWorkbenchProps {
  mode?: TlcMode;
  muted?: boolean;
  onToggleMute?: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

const STAGES: readonly {
  id: TlcStage;
  label: { ar: string; en: string };
}[] = [
  { id: 'chamber', label: { ar: '1. الحجرة', en: '1. Chamber' } },
  { id: 'spot', label: { ar: '2. التنقيط', en: '2. Spot' } },
  { id: 'develop', label: { ar: '3. التطوير', en: '3. Develop' } },
  { id: 'detect', label: { ar: '4. الكشف', en: '4. Detect' } },
  { id: 'rf', label: { ar: '5. Rf', en: '5. Rf' } },
];

export const TlcWorkbench: React.FC<TlcWorkbenchProps> = ({
  mode: initialMode = 'training',
  muted = false,
  onToggleMute,
  onExit,
  onCompleted,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [state, setState] = useState<TlcState>(() => createInitialTlcState(initialMode));
  const [padOpen, setPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [cueActive, setCueActive] = useState(initialMode === 'training');
  const [toast, setToast] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<TlcEvaluationResult | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Switch between Training & Exam cleanly (re-initializes case & clears leaks)
  const switchMode = useCallback((nextMode: TlcMode) => {
    warnedMissingAcidRef.current = false;
    setEvaluation(null);
    setCueActive(nextMode === 'training');
    setState(createInitialTlcState(nextMode));
  }, []);

  const resetLab = useCallback(() => {
    warnedMissingAcidRef.current = false;
    setEvaluation(null);
    setCueActive(state.mode === 'training');
    setState(createInitialTlcState(state.mode));
  }, [state.mode]);

  // Continuous physics timers: saturation, capillary ascent, wet-front fade, iodine staining
  useEffect(() => {
    const interval = window.setInterval(() => {
      setState((prev) => {
        let next = prev;

        // 1. Chamber vapor saturation (0 → 100%) when wick + lid + liquid are present
        if (prev.wickInstalled && prev.lidOnChamber && prev.chamberVolumeMl > 0 && prev.saturationPct < 100) {
          next = {
            ...next,
            saturationPct: Math.min(100, prev.saturationPct + 6.5),
          };
        }

        // 2. Live capillary ascent inside developing chamber
        if (prev.plateInChamber && prev.developmentStarted && !prev.developmentStopped) {
          const step = prev.developmentSpeed === 5 ? 3.8 : 0.85;
          const nextFront = Math.min(100, prev.frontPct + step);
          const hitTop = nextFront >= 100;
          next = {
            ...next,
            frontPct: nextFront,
            frontHitTopFailure: prev.frontHitTopFailure || hitTop,
            developmentStopped: hitTop ? true : prev.developmentStopped,
          };
        }

        // 3. Wet solvent front evaporation countdown on drying mat
        if (
          prev.developmentStopped &&
          !prev.plateInChamber &&
          !prev.wetFrontMarked &&
          !prev.frontFadedFailure &&
          prev.wetFrontFadeSecRemaining > 0
        ) {
          const rem = Math.max(0, prev.wetFrontFadeSecRemaining - 0.25);
          next = {
            ...next,
            wetFrontFadeSecRemaining: rem,
            frontFadedFailure: rem <= 0,
          };
        }

        // 4. Reversible I₂ vapor staining & ambient air fade
        if (prev.plateInIodineJar && prev.iodineStainIntensity < 1) {
          next = {
            ...next,
            iodineStainIntensity: Math.min(1, prev.iodineStainIntensity + 0.08),
          };
        } else if (!prev.plateInIodineJar && prev.iodineStainIntensity > 0) {
          next = {
            ...next,
            iodineStainIntensity: Math.max(0, prev.iodineStainIntensity - 0.02),
          };
        }

        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, []);

  // Handlers passed to TlcWorkbenchSvg
  const handlePourSolvent = useCallback((solventId: TlcSolventId, nextMl: number) => {
    setState((prev) => ({
      ...prev,
      bottleCapped: { ...prev.bottleCapped, [solventId]: false },
      cylinderVolumesMl: { ...prev.cylinderVolumesMl, [solventId]: nextMl },
    }));
  }, []);

  const handleToggleBottleCap = useCallback((solventId: TlcSolventId) => {
    setState((prev) => ({
      ...prev,
      bottleCapped: {
        ...prev.bottleCapped,
        [solventId]: !prev.bottleCapped[solventId],
      },
    }));
  }, []);

  const warnedMissingAcidRef = useRef(false);
  const handlePourCylinderToChamber = useCallback(
    (nextChamberMl: number) => {
      setState((prev) => {
        const missingAcid = evaluateEluentRatio(prev.cylinderVolumesMl).missingAceticAcid;
        if (missingAcid && nextChamberMl >= 1.5 && !warnedMissingAcidRef.current) {
          warnedMissingAcidRef.current = true;
          showToast(
            isAr
              ? '⚠️ لم يُضَف حمض الخليك AcOH (0.2 mL) بعد — سيحدث تذيّل للبقع، ويمكنك إضافته الآن!'
              : 'AcOH (0.2 mL) not poured yet — carboxylic acids will tail. You can still add it now!'
          );
        }
        return {
          ...prev,
          chamberVolumeMl: nextChamberMl,
        };
      });
    },
    [isAr, showToast]
  );

  const handleInstallWick = useCallback(() => {
    setState((prev) => ({ ...prev, wickInstalled: true }));
    showToast(isAr ? 'تم تثبيت ورقة الترشيح لإشباع بخار الحجرة.' : 'Filter paper wick installed.');
  }, [isAr, showToast]);

  const handleToggleChamberLid = useCallback(
    (on: boolean) => {
      setState((prev) => {
        const midRunOpen = !on && prev.plateInChamber && prev.developmentStarted && !prev.developmentStopped;
        if (midRunOpen) {
          showToast(
            isAr
              ? '⚠️ فُتح الغطاء أثناء التطوير — اختل توازن البخار!'
              : 'Lid opened mid-development — vapor equilibrium disrupted!'
          );
        }
        return {
          ...prev,
          lidOnChamber: on,
          lidOpenedMidRun: prev.lidOpenedMidRun || midRunOpen,
          saturationPct: on ? prev.saturationPct : Math.max(0, prev.saturationPct - 18),
        };
      });
    },
    [isAr, showToast]
  );

  const handleSwirlChamber = useCallback(() => {
    setState((prev) => ({
      ...prev,
      swirlCount: prev.swirlCount + 1,
      saturationPct: Math.min(100, prev.saturationPct + (prev.wickInstalled && prev.lidOnChamber ? 18 : 4)),
    }));
  }, []);

  const handleSelectHandlingTool = useCallback((tool: TlcHandlingTool) => {
    setState((prev) => ({ ...prev, handlingTool: tool }));
  }, []);

  const handlePlacePlateOnMat = useCallback(
    (usedBareHand: boolean) => {
      setState((prev) => ({
        ...prev,
        plateOnMat: true,
        bareHandSmudge: prev.bareHandSmudge || usedBareHand,
        smudges: usedBareHand
          ? [...prev.smudges, { id: `sm-${Date.now()}`, xCm: 1.0, yCm: 4.5 }]
          : prev.smudges,
      }));
      if (usedBareHand) {
        showToast(
          isAr
            ? '⚠️ لمس الصفيحة باليد العارية قد يترك بصمات دهنية تظهر في بخار اليود!'
            : 'Bare-hand contact may leave fingerprint oils visible under I₂ vapor!'
        );
      }
    },
    [isAr, showToast]
  );

  const handleSelectWritingTool = useCallback((tool: TlcWritingTool) => {
    setState((prev) => ({ ...prev, writingTool: tool }));
  }, []);

  const handleDrawOriginLine = useCallback(
    (originCm: number, usedInkPen: boolean, gouged: boolean) => {
      setState((prev) => ({
        ...prev,
        originLineDrawn: true,
        originLineCm: originCm,
        usedInkPen: prev.usedInkPen || usedInkPen,
        originLineGouged: prev.originLineGouged || gouged,
        rulerZeroMmFromBottom: originCm * 10,
      }));
      if (usedInkPen) {
        showToast(
          isAr
            ? '⚠️ قلم الحبر ينحلّ في المذيب ويفسد فصل TLC!'
            : 'Ink pen dyes dissolve and streak during TLC development!'
        );
      }
    },
    [isAr, showToast]
  );

  const handlePickFreshCapillary = useCallback(() => {
    setState((prev) => ({
      ...prev,
      capillaryFresh: true,
      capillaryDirtyFromVial: null,
      capillaryLoadedVial: null,
    }));
  }, []);

  const handleDipCapillary = useCallback(
    (vialId: TlcVialId) => {
      setState((prev) => {
        const reused =
          !prev.capillaryFresh &&
          prev.capillaryDirtyFromVial !== null &&
          prev.capillaryDirtyFromVial !== vialId;
        if (reused) {
          showToast(
            isAr
              ? '⚠️ إعادة استخدام أنبوب شعري ملوّث ستُدخل بقعة شبحية!'
              : 'Reusing a dirty capillary contaminates the next lane!'
          );
        }
        return {
          ...prev,
          capillaryLoadedVial: vialId,
          capillaryFresh: false,
          reusedDirtyCapillary: prev.reusedDirtyCapillary || reused,
          capillaryDirtyFromVial: prev.capillaryDirtyFromVial ?? vialId,
        };
      });
    },
    [isAr, showToast]
  );

  const handleDepositSpot = useCallback(
    (xCm: number, holdMs: number) => {
      setState((prev) => {
        if (!prev.capillaryLoadedVial) return prev;
        const vialId = prev.capillaryLoadedVial;
        // Snap lightly to nearest standard lane tick if close
        const nearest = TLC_LANES.reduce((best, lane) =>
          Math.abs(lane.xCm - xCm) < Math.abs(best.xCm - xCm) ? lane : best
        );
        const snappedX = Math.abs(nearest.xCm - xCm) < 0.48 ? nearest.xCm : xCm;
        const geom = checkSpotGeometry(snappedX, prev.spots, vialId);
        const overloaded = holdMs > 720;
        const ghostVial =
          prev.capillaryDirtyFromVial && prev.capillaryDirtyFromVial !== vialId
            ? prev.capillaryDirtyFromVial
            : null;
        const existingIdx = prev.spots.findIndex((s) => s.laneId === vialId);
        const newSpot = {
          id: `spot-${vialId}`,
          laneId: vialId,
          xCm: snappedX,
          depositedFromVial: vialId,
          ghostVial,
          holdMs,
          overloaded,
          diameterMm: overloaded ? 4.2 : 1.8,
          nearEdge: geom.nearEdge,
          traced: false,
        };
        const nextSpots = [...prev.spots];
        if (existingIdx >= 0) nextSpots[existingIdx] = newSpot;
        else nextSpots.push(newSpot);

        return {
          ...prev,
          spots: nextSpots,
          capillaryUsedCount: prev.capillaryUsedCount + 1,
          // Keep dirty source tracked until user discards into waste bin!
          capillaryDirtyFromVial: prev.capillaryDirtyFromVial ?? vialId,
          capillaryLoadedVial: null,
        };
      });
    },
    []
  );

  const handleDiscardCapillary = useCallback(() => {
    setState((prev) => ({
      ...prev,
      capillaryFresh: true,
      capillaryDirtyFromVial: null,
      capillaryLoadedVial: null,
      capillariesDiscarded: prev.capillariesDiscarded + 1,
    }));
    showToast(isAr ? 'تم التخلّص من الأنبوب الشعري وسحب أنبوب نظيف.' : 'Used capillary discarded; fresh capillary ready.');
  }, [isAr, showToast]);

  const handleMovePlateInChamber = useCallback(
    (inChamber: boolean) => {
      setState((prev) => {
        if (inChamber) {
          const depthCm = getChamberDepthCm(prev.chamberVolumeMl);
          const submerged = depthCm >= prev.originLineCm;
          if (submerged) {
            showToast(
              isAr
                ? '⚠️ خط الأساس انغمر في بركة المذيب!'
                : 'Origin line submerged inside solvent pool!'
            );
          }
          return {
            ...prev,
            plateInChamber: true,
            developmentStarted: true,
            developmentStopped: false,
            submergedOriginFailure: prev.submergedOriginFailure || submerged,
            bareHandSmudge: prev.bareHandSmudge || prev.handlingTool === 'bare_hand',
          };
        }
        return {
          ...prev,
          plateInChamber: false,
          developmentStopped: prev.developmentStarted ? true : prev.developmentStopped,
          wetFrontFadeSecRemaining: prev.wetFrontMarked ? prev.wetFrontFadeSecRemaining : TLC_WET_FRONT_FADE_SEC,
        };
      });
    },
    [isAr, showToast]
  );

  const handleMarkWetFront = useCallback(() => {
    setState((prev) => ({
      ...prev,
      wetFrontMarked: true,
      wetFrontMarkedAtPct: prev.frontPct,
    }));
    showToast(isAr ? 'تم تعليم خط الجبهة المبلل بقلم الرصاص.' : 'Wet solvent front marked with graphite pencil.');
  }, [isAr, showToast]);

  const handleToggleUvShield = useCallback(() => {
    setState((prev) => ({ ...prev, uvShieldOn: !prev.uvShieldOn }));
  }, []);

  const handleSetDetectMode = useCallback(
    (nextMode: TlcDetectMode) => {
      setState((prev) => {
        const needsShield = nextMode === 'uv254' || nextMode === 'uv365';
        const unshielded = needsShield && !prev.uvShieldOn;
        if (unshielded) {
          showToast(
            isAr
              ? '⚠️ تحذير أمان: شغّلت UV دون إغلاق الدرع الواقي!'
              : 'Safety error: UV lamp turned on without closing eye shield!'
          );
        }
        return {
          ...prev,
          detectMode: nextMode,
          plateInIodineJar: nextMode === 'iodine',
          uvUnshieldedError: prev.uvUnshieldedError || unshielded,
          visitedUv254: prev.visitedUv254 || nextMode === 'uv254',
          visitedUv365: prev.visitedUv365 || nextMode === 'uv365',
          visitedIodine: prev.visitedIodine || nextMode === 'iodine',
        };
      });
    },
    [isAr, showToast]
  );

  const handleTogglePlateInIodine = useCallback((inJar: boolean) => {
    setState((prev) => ({
      ...prev,
      plateInIodineJar: inJar,
      detectMode: inJar ? 'iodine' : prev.detectMode === 'iodine' ? 'visible' : prev.detectMode,
      visitedIodine: prev.visitedIodine || inJar,
    }));
  }, []);

  const handleTraceSpot = useCallback(
    (spotId: string) => {
      setState((prev) => ({
        ...prev,
        spots: prev.spots.map((s) => (s.id === spotId ? { ...s, traced: true } : s)),
      }));
      showToast(isAr ? 'تم تحديد البقعة بقلم الرصاص.' : 'Spot outline traced in pencil.');
    },
    [isAr, showToast]
  );

  const handleMoveRuler = useCallback(
    (zeroMmFromBottom: number, anchor: 'origin' | 'plate_bottom' | 'free') => {
      setState((prev) => ({
        ...prev,
        rulerZeroMmFromBottom: zeroMmFromBottom,
        rulerAnchor: anchor,
        rulerOffsetErrorLogged: prev.rulerOffsetErrorLogged || anchor === 'plate_bottom',
      }));
      if (anchor === 'plate_bottom') {
        showToast(
          isAr
            ? '⚠️ محاذاة 0 mm لحافة الصفيحة تُدخل خطأً منهجياً!'
            : 'Aligning 0 mm to the bottom plate edge causes a systematic offset error!'
        );
      }
    },
    [isAr, showToast]
  );

  const handleSubmit = useCallback(() => {
    const result = evaluateTlcRun(state);
    setEvaluation(result);
    setState((prev) => ({ ...prev, submitted: true }));
    onCompleted?.(result.score, result.passed);
  }, [onCompleted, state]);

  // Dynamic concise top-pinned instruction for active stage
  const instructionText = useMemo(() => {
    switch (state.stage) {
      case 'chamber':
        return isAr ? (
          <>
            اسحب القناني وأملها فوق الأسطوانة لتحضير{' '}
            <ChemText>70:28:2</ChemText>، اسكب بالحجرة ثم ثبّت ورقة الترشيح والغطاء.
          </>
        ) : (
          'Tilt & pour solvents (70:28:2) into cylinder, pour into chamber, add wick & seal lid.'
        );
      case 'spot':
        return isAr ? (
          <>
            استخدم الملقط لوضع الصفيحة، ارسم خط الرصاص عند{' '}
            <ChemText>1.0–1.5 cm</ChemText>، ثم نقّط القناني بأنبوب شعري جديد لكل عيّنة.
          </>
        ) : (
          'Place plate with tweezers, draw pencil baseline (1.0–1.5 cm), spot vials with fresh capillaries.'
        );
      case 'develop':
        return isAr ? (
          <>
            ارفع الغطاء، أنزل الصفيحة، أوقف التطوير عند{' '}
            <ChemText>80–85%</ChemText>، ثم حدّد الجبهة المبللة بقلم الرصاص فوراً.
          </>
        ) : (
          'Lift lid, lower plate, stop run at 80–85% height, then immediately pencil-mark the wet front.'
        );
      case 'detect':
        return isAr ? (
          <>
            أغلق درع الأمان ثم قارن الصفيحة تحت <ChemText>UV 254 nm</ChemText>،{' '}
            <ChemText>UV 365 nm</ChemText>، وبخار اليود <ChemText>I₂</ChemText>.
          </>
        ) : (
          'Engage UV safety shield, inspect under UV 254 nm, UV 365 nm, and I₂ vapor chamber.'
        );
      case 'rf':
        return isAr ? (
          <>
            حاذِ <ChemText>0 mm</ChemText> لخط الرصاص، قِس{' '}
            <ChemText>d_front</ChemText> والبقع، احسب <ChemText>Rf</ChemText> وشخّص العينة{' '}
            <ChemText>U</ChemText>.
          </>
        ) : (
          'Snap ruler 0 mm to origin line, read distances, calculate Rf, and diagnose Unknown U.'
        );
    }
  }, [isAr, state.stage]);

  const statusPill = useMemo(() => {
    if (state.stage === 'chamber') {
      const total = getCylinderTotalMl(state.cylinderVolumesMl);
      return state.mode === 'training'
        ? `\u2066${total.toFixed(1)}/10.0 mL\u2069`
        : `\u2066${total.toFixed(1)} mL\u2069`;
    }
    if (state.stage === 'spot') return `\u2066${state.spots.length}/6 spots\u2069`;
    if (state.stage === 'develop') return `\u2066${Math.round(state.frontPct)}% front\u2069`;
    if (state.stage === 'detect') return state.uvShieldOn ? '\u2066UV Shield ON\u2069' : '\u2066Shield OFF\u2069';
    return evaluation
      ? `\u2066${evaluation.score}/100\u2069`
      : `\u20660=${state.rulerZeroMmFromBottom.toFixed(0)} mm\u2069`;
  }, [evaluation, state]);

  const ratioSummary = useMemo(() => evaluateEluentRatio(state.cylinderVolumesMl), [state.cylinderVolumesMl]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="tlc-workbench-root"
      className="min-h-[100dvh] w-full bg-slate-100 text-slate-900 flex flex-col"
    >
      {/* Top Header (SINGLE LabPad icon, zero duplicate FAB!) */}
      <header className="shrink-0 bg-slate-900 text-white px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label={isAr ? 'رجوع' : 'Back'}
            className="h-9 w-9 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold truncate">
              {isAr ? (
                <>
                  كروماتوغرافيا <ChemText>TLC</ChemText> وحساب <ChemText>Rf</ChemText>
                </>
              ) : (
                'Thin-Layer Chromatography (TLC) & Rf'
              )}
            </h1>
            <p
              dir="ltr"
              className={`text-[9.5px] sm:text-[10.5px] text-slate-300 font-semibold leading-tight whitespace-normal [unicode-bidi:isolate] ${
                isAr ? 'text-right' : 'text-left'
              }`}
            >
              USP &lt;621&gt; · Ph. Eur. 2.2.27 · Silica 60 F₂₅₄
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Training / Exam mode segmented switch */}
          <div className="flex items-center bg-slate-800 rounded-xl p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => switchMode('training')}
              className={`px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
                state.mode === 'training' ? 'bg-teal-600 text-white' : 'text-slate-300'
              }`}
            >
              {isAr ? 'تدريب' : 'Train'}
            </button>
            <button
              type="button"
              onClick={() => switchMode('exam')}
              className={`px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
                state.mode === 'exam' ? 'bg-amber-600 text-white' : 'text-slate-300'
              }`}
            >
              {isAr ? 'امتحان' : 'Exam'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCalcOpen((v) => !v)}
            aria-label={isAr ? 'الآلة الحاسبة العلمية' : 'Scientific Calculator'}
            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
              calcOpen ? 'bg-sky-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-sky-300'
            }`}
          >
            <Calculator className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setPadOpen(true)}
            aria-label="LabPad"
            data-testid="tlc-labpad-btn"
            className="h-9 px-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">LabPad</span>
          </button>

          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isAr ? 'الصوت' : 'Audio'}
              className="h-9 w-9 rounded-xl bg-slate-800 hover:bg-slate-700 hidden sm:flex items-center justify-center shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </header>

      {/* 5 Short Unclipped Stage Tabs (fits cleanly on 390px!) */}
      <nav
        aria-label={isAr ? 'مراحل التجربة' : 'Lab stages'}
        className="shrink-0 bg-white border-b border-slate-200 px-1.5 py-1.5"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-5 gap-1">
          {STAGES.map((st) => {
            const active = state.stage === st.id;
            return (
              <button
                key={st.id}
                type="button"
                data-testid={`tlc-stage-${st.id}`}
                onClick={() => setState((prev) => ({ ...prev, stage: st.id }))}
                className={`py-1.5 px-1 rounded-xl text-[11px] sm:text-xs font-extrabold text-center whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st.id === 'rf' ? (
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                    5. Rf
                  </span>
                ) : isAr ? (
                  st.label.ar
                ) : (
                  st.label.en
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Top-pinned Instruction Banner (Show Me strictly hidden in Exam Mode!) */}
      <LabInstructionBanner
        mode={state.mode}
        isAr={isAr}
        instruction={instructionText}
        statusPill={statusPill}
        onShowMe={state.mode === 'training' ? () => setCueActive((c) => !c) : undefined}
        tone={state.stage === 'detect' ? 'purple' : state.stage === 'rf' ? 'emerald' : 'sky'}
      />

      {/* Toast alert bar */}
      {toast && (
        <div className="px-3 pt-2 max-w-6xl mx-auto w-full">
          <div className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-1.5 text-xs font-extrabold text-amber-950 text-center">
            {toast}
          </div>
        </div>
      )}

      {/* Main Scrollable Content Area (landscape 844×390 friendly!) */}
      <main className="flex-1 w-full max-w-6xl mx-auto p-2 sm:p-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* Interactive SVG Bench (Generous portrait floor for Stages 1-4; Stage 5 Rf unchanged!) */}
          <div
            className={`${
              state.stage === 'rf'
                ? 'lg:col-span-7 p-1.5 sm:p-2'
                : 'lg:col-span-9 p-1 sm:p-1.5 min-h-[360px] h-[clamp(350px,50dvh,490px)] [@media(max-height:560px)]:min-h-[260px] [@media(max-height:560px)]:h-auto'
            } bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex items-center justify-center`}
          >
            <TlcWorkbenchSvg
              state={state}
              isAr={isAr}
              cueActive={cueActive}
              onPourSolvent={handlePourSolvent}
              onToggleBottleCap={handleToggleBottleCap}
              onPourCylinderToChamber={handlePourCylinderToChamber}
              onInstallWick={handleInstallWick}
              onToggleChamberLid={handleToggleChamberLid}
              onSwirlChamber={handleSwirlChamber}
              onSelectHandlingTool={handleSelectHandlingTool}
              onPlacePlateOnMat={handlePlacePlateOnMat}
              onSelectWritingTool={handleSelectWritingTool}
              onDrawOriginLine={handleDrawOriginLine}
              onPickFreshCapillary={handlePickFreshCapillary}
              onDipCapillary={handleDipCapillary}
              onDepositSpot={handleDepositSpot}
              onDiscardCapillary={handleDiscardCapillary}
              onMovePlateInChamber={handleMovePlateInChamber}
              onMarkWetFront={handleMarkWetFront}
              onToggleUvShield={handleToggleUvShield}
              onSetDetectMode={handleSetDetectMode}
              onTogglePlateInIodine={handleTogglePlateInIodine}
              onTraceSpot={handleTraceSpot}
              onMoveRuler={handleMoveRuler}
              onNotifyHint={(ar, en) => showToast(isAr ? ar : en)}
            />
          </div>

          {/* Right/Side Contextual Telemetry & Stage Controls */}
          <aside className={`${state.stage === 'rf' ? 'lg:col-span-5' : 'lg:col-span-3'} flex flex-col gap-2.5`}>
            {/* Stage 1 Compact High-Readability Grid Card */}
            {state.stage === 'chamber' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-slate-900">
                    {isAr ? 'الطور المتحرك' : 'Mobile Phase'}
                  </span>
                  <span
                    dir="ltr"
                    className={`px-2 py-0.5 rounded-lg text-xs font-black font-mono [unicode-bidi:isolate] ${
                      ratioSummary.ok
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-sky-100 text-sky-900'
                    }`}
                  >
                    {ratioSummary.totalMl.toFixed(1)}
                    {state.mode === 'training' ? ' / 10.0 mL' : ' mL'}
                  </span>
                </div>

                {/* 3-Column Solvent Mini-Cards */}
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    {
                      id: 'ethyl_acetate' as TlcSolventId,
                      name: 'EtOAc',
                      val: state.cylinderVolumesMl.ethyl_acetate,
                      target: 7.0,
                      digits: 1,
                      barPending: 'bg-sky-500',
                    },
                    {
                      id: 'n_hexane' as TlcSolventId,
                      name: 'n-Hex',
                      val: state.cylinderVolumesMl.n_hexane,
                      target: 2.8,
                      digits: 1,
                      barPending: 'bg-amber-500',
                    },
                    {
                      id: 'acetic_acid' as TlcSolventId,
                      name: 'AcOH',
                      val: state.cylinderVolumesMl.acetic_acid,
                      target: 0.2,
                      digits: 2,
                      barPending: 'bg-indigo-500',
                    },
                  ]).map((item) => {
                    const pct = Math.min(100, Math.round((item.val / item.target) * 100));
                    const done = Math.round(item.val * 100) >= Math.round(item.target * 100);
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-2 flex flex-col gap-1 ${
                          done
                            ? 'bg-emerald-50 border-emerald-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-0.5">
                          <ChemText className="text-xs font-black text-slate-900">{item.name}</ChemText>
                          {done && <span className="text-[10px] font-black text-emerald-700">✓</span>}
                        </div>
                        <div dir="ltr" className="text-[11px] font-mono font-extrabold text-slate-800 [unicode-bidi:isolate] whitespace-nowrap">
                          {item.val.toFixed(item.digits)}
                          {state.mode === 'training' ? `/${item.target.toFixed(1)}` : ''} mL
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              done ? 'bg-emerald-500' : item.barPending
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 2-Column Chamber Stat Tiles */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 flex flex-col">
                    <span className="text-[11px] font-bold text-slate-600">
                      {isAr ? 'عمق الحجرة' : 'Chamber Depth'}
                    </span>
                    <ChemText className="text-base sm:text-lg font-black font-mono text-slate-900 leading-tight mt-0.5">
                      {getChamberDepthCm(state.chamberVolumeMl).toFixed(2)} cm
                    </ChemText>
                  </div>
                  <div
                    className={`rounded-xl border px-2.5 py-2 flex flex-col ${
                      ratioSummary.missingAceticAcid && state.chamberVolumeMl > 0
                        ? 'border-amber-300 bg-amber-50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-slate-600">
                        {isAr ? 'إشباع البخار' : 'Vapor Sat.'}
                      </span>
                      {ratioSummary.missingAceticAcid && state.chamberVolumeMl > 0 && (
                        <ChemText className="text-[9.5px] font-black text-amber-800 bg-amber-200/70 px-1 rounded">
                          !AcOH
                        </ChemText>
                      )}
                    </div>
                    <ChemText className="text-base sm:text-lg font-black font-mono text-slate-900 leading-tight mt-0.5">
                      {Math.round(state.saturationPct)}%
                    </ChemText>
                  </div>
                </div>
              </div>
            )}

            {/* Stage 2 Compact 2-Column Vial Grid */}
            {state.stage === 'spot' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {isAr ? 'القناني القياسية الجاهزة' : 'Certified Vial Rack'}
                  </h2>
                  <ChemText className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-900 font-black font-mono">
                    {state.spots.length}/6
                  </ChemText>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    ['S1', 'text-sky-700 bg-sky-50 border-sky-200', isAr ? 'أسبرين' : 'Aspirin', '1.0 mg/mL'],
                    ['S2', 'text-teal-700 bg-teal-50 border-teal-200', isAr ? 'باراسيتامول' : 'Paracetamol', '1.0 mg/mL'],
                    ['S3', 'text-purple-700 bg-purple-50 border-purple-200', isAr ? 'كافيين' : 'Caffeine', '1.0 mg/mL'],
                    ['S4', 'text-pink-700 bg-pink-50 border-pink-200', isAr ? 'ساليسيليك' : 'Salicylic', '1.0 mg/mL'],
                    ['U', 'text-amber-800 bg-amber-50 border-amber-200', isAr ? 'مجهول' : 'Unknown', '10.0 mg/mL'],
                    ['Lim', 'text-emerald-800 bg-emerald-50 border-emerald-200', isAr ? 'حد 1%' : '1% Limit', '0.10 mg/mL'],
                  ] as const).map(([code, cls, label, conc]) => (
                    <div key={code} className={`rounded-xl border px-2 py-1.5 ${cls}`}>
                      <div className="flex items-center justify-between gap-1">
                        <ChemText className="font-black text-xs">{code}</ChemText>
                        <ChemText className="text-[10.5px] font-mono font-bold text-slate-700">{conc}</ChemText>
                      </div>
                      <div className="text-[11px] font-bold text-slate-800 truncate">{label}</div>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                    <span className="block text-[10.5px] font-bold text-slate-500">
                      {isAr ? 'الأنبوب الشعري' : 'Capillary'}
                    </span>
                    <ChemText className="text-sm font-black text-slate-900">
                      {state.capillaryLoadedVial ?? (state.capillaryFresh ? 'CLEAN' : 'EMPTY')}
                    </ChemText>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                    <span className="block text-[10.5px] font-bold text-slate-500">
                      {isAr ? 'خط الأساس' : 'Origin Line'}
                    </span>
                    <ChemText className="text-sm font-black text-slate-900">
                      {state.originLineDrawn ? `${state.originLineCm.toFixed(1)} cm` : '—'}
                    </ChemText>
                  </div>
                </div>
              </div>
            )}

            {/* Stage 3 Compact Playback & Front Status Card */}
            {state.stage === 'develop' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between font-extrabold text-slate-900">
                  <span className="text-sm">{isAr ? 'سرعة التطوير' : 'Run Speed'}</span>
                  <div className="flex gap-1 bg-slate-100 p-0.5 rounded-xl">
                    {([1, 5] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setState((prev) => ({ ...prev, developmentSpeed: sp }))}
                        className={`px-3 py-1 rounded-lg text-xs font-black cursor-pointer ${
                          state.developmentSpeed === sp ? 'bg-slate-900 text-white' : 'text-slate-600'
                        }`}
                      >
                        <ChemText>{sp}×</ChemText>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
                    <span className="block text-[11px] font-bold text-slate-600">
                      {isAr ? 'ارتفاع الجبهة' : 'Front height'}
                    </span>
                    <ChemText className="text-lg font-black font-mono text-slate-900 leading-tight mt-0.5">
                      {Math.round(state.frontPct)}%
                    </ChemText>
                  </div>
                  <div className={`rounded-xl border px-2.5 py-2 ${state.wetFrontMarked ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
                    <span className="block text-[11px] font-bold text-slate-600">
                      {isAr ? 'حالة التعليم' : 'Front mark'}
                    </span>
                    <span className="block text-sm font-black text-slate-900 mt-0.5">
                      {state.wetFrontMarked ? (isAr ? 'تم ✓' : 'Marked ✓') : (isAr ? 'بانتظار القلم' : 'Pending')}
                    </span>
                  </div>
                </div>
                {state.mode === 'training' && (
                  <p className="text-xs font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-center">
                    {isAr ? (
                      <>
                        نافذة الإيقاف المثالية: <ChemText>{TLC_OPTIMAL_FRONT_MIN_PCT}–{TLC_OPTIMAL_FRONT_MAX_PCT}%</ChemText>
                      </>
                    ) : (
                      `Target stop window: ${TLC_OPTIMAL_FRONT_MIN_PCT}–${TLC_OPTIMAL_FRONT_MAX_PCT}%`
                    )}
                  </p>
                )}
              </div>
            )}

            {/* Stage 4 Bold Detection & UV Safety Grid */}
            {state.stage === 'detect' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5 text-xs">
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr ? 'أوضاع الكشف والأمان' : 'Detection & UV Safety'}
                </h2>
                <button
                  type="button"
                  onClick={handleToggleUvShield}
                  className={`w-full py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                    state.uvShieldOn
                      ? 'bg-emerald-600 text-white'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    {state.uvShieldOn
                      ? isAr ? 'درع الوقاية مغلق (آمن)' : 'UV Shield Engaged'
                      : isAr ? 'إغلاق درع الوقاية UV' : 'Engage UV Safety Shield'}
                  </span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['visible', isAr ? 'ضوء مرئي' : 'Visible', true],
                    ['uv254', 'UV 254 nm', state.visitedUv254],
                    ['uv365', 'UV 365 nm', state.visitedUv365],
                    ['iodine', isAr ? 'بخار I₂' : 'I₂ Vapor', state.visitedIodine],
                  ] as [TlcDetectMode, string, boolean][]).map(([m, label, visited]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleSetDetectMode(m)}
                      className={`py-2.5 px-2.5 rounded-xl border text-xs sm:text-[13px] font-black cursor-pointer flex items-center justify-between gap-1 ${
                        state.detectMode === m
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      <ChemText>{label}</ChemText>
                      {visited && m !== 'visible' && (
                        <span className={state.detectMode === m ? 'text-emerald-300' : 'text-emerald-600'}>✓</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stage 5 Quantitative Rf Entry & Diagnosis Form */}
            {state.stage === 'rf' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <FlaskConical className="w-4 h-4 text-sky-600" />
                    <span>{isAr ? 'حساب Rf وتشخيص العينة' : 'Rf Table & Diagnosis'}</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCalcOpen(true)}
                    className="px-2 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>{isAr ? 'حاسبة' : 'Calc'}</span>
                  </button>
                </div>

                {/* d_front input */}
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-700">
                    {isAr ? (
                      <>المسافة إلى الجبهة <ChemText>d_front (mm)</ChemText></>
                    ) : (
                      'Solvent front distance d_front (mm)'
                    )}
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    dir="ltr"
                    value={state.userFrontMmInput}
                    onChange={(e) =>
                      setState((prev) => ({ ...prev, userFrontMmInput: e.target.value }))
                    }
                    placeholder="e.g. 70.0"
                    className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </label>

                {/* Rf inputs for S1..S4 */}
                <div className="grid grid-cols-2 gap-2">
                  {(['aspirin', 'paracetamol', 'caffeine', 'salicylic_acid'] as TlcAnalyteId[]).map(
                    (aid) => {
                      const comp = TLC_COMPOUNDS[aid];
                      return (
                        <label key={aid} className="block space-y-0.5">
                          <span className="text-[10.5px] font-bold text-slate-700">
                            <ChemText>{comp.code} ({comp.shortLabel}) Rf</ChemText>
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="1"
                            dir="ltr"
                            value={state.userRfInputs[aid] ?? ''}
                            onChange={(e) =>
                              setState((prev) => ({
                                ...prev,
                                userRfInputs: {
                                  ...prev.userRfInputs,
                                  [aid]: e.target.value,
                                },
                              }))
                            }
                            placeholder="0.00"
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                        </label>
                      );
                    }
                  )}
                </div>

                {/* Unknown U composition checkboxes */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold text-slate-800">
                    {isAr ? (
                      <>المركبات المكتشفة في المجهول <ChemText>U</ChemText>:</>
                    ) : (
                      'Components present in Unknown U:'
                    )}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['aspirin', 'paracetamol', 'caffeine', 'salicylic_acid'] as TlcAnalyteId[]).map(
                      (aid) => {
                        const checked = state.userIdentifiedAnalytes.includes(aid);
                        return (
                          <button
                            key={aid}
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                userIdentifiedAnalytes: checked
                                  ? prev.userIdentifiedAnalytes.filter((x) => x !== aid)
                                  : [...prev.userIdentifiedAnalytes, aid],
                              }))
                            }
                            className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold text-start cursor-pointer ${
                              checked
                                ? 'bg-sky-600 text-white border-sky-600'
                                : 'bg-slate-50 text-slate-800 border-slate-200'
                            }`}
                          >
                            {isAr
                              ? aid === 'aspirin'
                                ? 'أسبرين (ASA)'
                                : aid === 'paracetamol'
                                ? 'باراسيتامول (PCM)'
                                : aid === 'caffeine'
                                ? 'كافيين (CAF)'
                                : 'ساليسيليك (SA)'
                              : TLC_COMPOUNDS[aid].shortLabel}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Impurity Limit Decision */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold text-slate-800">
                    {isAr ? (
                      <>قرار شائبة الساليسيليك مقابل <ChemText>1% Lim</ChemText>:</>
                    ) : (
                      'Salicylic acid vs. 1% Limit standard:'
                    )}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      ['not_detected', isAr ? 'غير موجود' : 'None'],
                      ['pass', isAr ? 'مطابق ≤1%' : 'Pass ≤1%'],
                      ['fail', isAr ? 'مرفوض >1%' : 'Fail >1%'],
                    ] as [TlcPurityDecision, string][]).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          setState((prev) => ({ ...prev, userPurityDecision: val }))
                        }
                        className={`py-1.5 px-1 rounded-lg border text-[10.5px] font-extrabold cursor-pointer ${
                          state.userPurityDecision === val
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="tlc-submit-btn"
                    onClick={handleSubmit}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isAr ? 'اعتماد التقرير وتشريح الأخطاء' : 'Submit Report & Autopsy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetLab}
                    aria-label={isAr ? 'إعادة التجربة' : 'Reset'}
                    className="px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Post-Lab Error Autopsy & Reality Bridge (Stage 5) */}
        {evaluation && (
          <section
            data-testid="tlc-autopsy-card"
            className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {isAr ? 'تشريح الأخطاء والنتيجة النهائية' : 'Post-Lab Error Autopsy'}
                </h2>
                <p className="text-xs font-semibold text-slate-500">
                  {evaluation.passed
                    ? isAr ? 'ناجح — مطابقة لمعايير الكروماتوغرافيا الدستورية' : 'Passed — Meets pharmacopeial TLC criteria'
                    : isAr ? 'يحتاج إعادة — توجد أخطاء حرجة أو انحراف في Rf' : 'Needs Review — Critical trap or Rf deviation'}
                </p>
              </div>
              <div
                dir="ltr"
                className={`px-3.5 py-1.5 rounded-xl text-base font-black font-mono ${
                  evaluation.passed
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-rose-100 text-rose-900'
                }`}
              >
                {evaluation.score} / 100
              </div>
            </div>

            {evaluation.issues.length > 0 ? (
              <ul className="space-y-2">
                {evaluation.issues.map((issue) => (
                  <li
                    key={issue.code}
                    className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 font-extrabold text-amber-950">
                      <span>{isAr ? issue.title.ar : issue.title.en}</span>
                      <ChemText className="text-rose-700">−{issue.penalty}</ChemText>
                    </div>
                    <p className="text-slate-700 font-medium">
                      {isAr ? issue.consequence.ar : issue.consequence.en}
                    </p>
                    <p className="text-emerald-800 font-bold">
                      {isAr ? 'التصحيح: ' : 'Fix: '}
                      {isAr ? issue.fix.ar : issue.fix.en}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-900">
                {isAr
                  ? 'عمل متقن! لم يُسجّل أي خطأ تقني أو علمي خلال المراحل الخمس.'
                  : 'Flawless run! Zero procedural or scientific traps triggered across all 5 stages.'}
              </p>
            )}
          </section>
        )}

        {state.stage === 'rf' && (
          <TlcRealityBridgeCard
            isAr={isAr}
            mode={state.mode}
            submitted={state.submitted}
          />
        )}
      </main>

      {/* Non-blocking Dockable Scientific Calculator */}
      <LabCalculatorDrawer
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
      />

      {/* Unified LabPad (Single Trigger in Header!) */}
      <UnifiedLabPadModal
        open={padOpen}
        onClose={() => setPadOpen(false)}
        labId="tlc-rf-chromatography"
        mode={state.mode === 'exam' ? 'realistic' : 'guided'}
      />
    </div>
  );
};

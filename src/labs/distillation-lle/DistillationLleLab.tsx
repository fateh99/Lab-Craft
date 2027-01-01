import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  Droplets,
  Flame,
  FlaskConical,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldCheck,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { ChemText, renderChemBidi } from '../../components/common/ChemText';
import { LabCalculatorDrawer } from '../../components/common/LabCalculatorDrawer';
import { LabInstructionBanner } from '../../components/common/LabInstructionBanner';
import { UnifiedLabPadModal } from '../../components/UnifiedLabPadModal';
import { MagneticStirrerBeakerSvg } from '../../components/bench/MagneticStirrerBeaker';
import {
  AnalyticalBalanceChassis,
  StainlessSpatulaGraphic,
  WeighBoatGraphic,
  usePowderGrainCanvas,
} from '../../components/common/AnalyticalBalanceKit';
import {
  RealityBridgeImageSlot,
  RealityBridgeViewer,
} from '../../components/common/RealityBridgeViewer';
import { REALITY_CREDITS } from '../../data/realityCredits';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { labAudio } from '../../utils/audio';
import distillationSetupImg from '../../assets/images/distillation_setup_real_1798842849891.jpg';
import lleSepFunnelImg from '../../assets/images/lle_sep_funnel_real_1798842851298.jpg';
import {
  AZEOTROPE_WT_PCT,
  BENZOIC_ACID_PKA,
  CO2_BLOWOUT_THRESHOLD,
  DRYNESS_THRESHOLD_ML,
  FEED_TOTAL_ML,
  NA2SO4_MAX_OPTIMAL_G,
  NA2SO4_MIN_OPTIMAL_G,
  OPTIMAL_ACID_PH,
  SPATULA_COARSE_STEP_G,
  SPATULA_FINE_STEP_G,
  TARGET_NA2SO4_G,
  WEIGH_BOAT_TARE_OFFSET_G,
  computeAcidificationPh,
  computeBenzoicPrecipitateFraction,
  computeDistillationCurve,
  computeDryingClarityPct,
  computePartitionRemaining,
  computePercentExtracted,
  computeTrueRecoveredBenzoicG,
  createInitialDistillationLleState,
  evaluateDistillationLleRun,
  getLayerOrder,
  getSolventDensity,
  getSolventFormula,
  getThermometerPlacement,
  isCondenserHosesCorrect,
  isCondenserHosesReversed,
  performSepFunnelShake,
  pickNextDistillationCase,
  stepDistillationTick,
  ventSepFunnel,
  type BalanceTargetKind,
  type DistillationLleState,
  type DistillationStage,
  type HosePort,
  type LayerPosition,
  type ReceivingFlaskSlot,
} from './distillationLleEngine';

export interface DistillationLleLabProps {
  mode?: 'training' | 'exam';
  muted?: boolean;
  onToggleMute?: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

const STAGE_TABS: Array<{ id: DistillationStage; ar: string; en: string }> = [
  { id: 1, ar: '1. التركيب', en: '1. Setup' },
  { id: 2, ar: '2. التقطير', en: '2. Distill' },
  { id: 3, ar: '3. الفصل', en: '3. Extract' },
  { id: 4, ar: '4. التجفيف', en: '4. Dry' },
  { id: 5, ar: '5. الحساب', en: '5. Calc' },
];

/** Neutral SVG fallback for Reality Bridge if image fails to load. */
function DistillationFallbackSvg() {
  return (
    <svg viewBox="0 0 320 200" className="w-full h-full bg-slate-900">
      <circle cx="80" cy="145" r="28" fill="#1e293b" stroke="#38bdf8" strokeWidth="2.5" />
      <rect x="70" y="60" width="20" height="58" rx="4" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
      <line x1="90" y1="75" x2="210" y2="115" stroke="#38bdf8" strokeWidth="10" strokeLinecap="round" opacity="0.5" />
      <line x1="90" y1="75" x2="210" y2="115" stroke="#cbd5e1" strokeWidth="3" />
      <circle cx="235" cy="148" r="22" fill="#0f172a" stroke="#10b981" strokeWidth="2" />
      <text x="160" y="185" fill="#cbd5e1" fontSize="12" textAnchor="middle">
        Vigreux Fractional Distillation
      </text>
    </svg>
  );
}

function SepFunnelFallbackSvg() {
  return (
    <svg viewBox="0 0 320 200" className="w-full h-full bg-slate-900">
      <path d="M125 32 L195 32 Q205 90 160 135 Q115 90 125 32 Z" fill="#1e293b" stroke="#cbd5e1" strokeWidth="2.5" />
      <path d="M128 70 L192 70 Q192 92 160 128 Q128 92 128 70 Z" fill="#38bdf8" opacity="0.45" />
      <path d="M125 48 L195 48 Q197 60 192 70 L128 70 Q123 60 125 48 Z" fill="#fde68a" opacity="0.6" />
      <rect x="148" y="138" width="24" height="8" rx="2" fill="#f8fafc" />
      <text x="160" y="185" fill="#cbd5e1" fontSize="12" textAnchor="middle">
        Separatory Funnel — LLE
      </text>
    </svg>
  );
}

export function DistillationLleLab({
  mode: initialMode = 'training',
  muted = false,
  onToggleMute,
  onExit,
  onCompleted,
}: DistillationLleLabProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [state, setState] = useState<DistillationLleState>(() =>
    createInitialDistillationLleState(initialMode)
  );
  const [padOpen, setPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [showCue, setShowCue] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'sky' | 'amber' | 'rose' | 'emerald' } | null>(null);

  // Stage 1 drag state
  const setupSvgRef = useRef<SVGSVGElement | null>(null);
  const [draggingThermometer, setDraggingThermometer] = useState(false);
  const [draggingTool, setDraggingTool] = useState<'chips' | 'column' | 'hoseIn' | 'hoseOut' | null>(null);
  const [dragPointer, setDragPointer] = useState<{ x: number; y: number } | null>(null);

  // Stage 2 dial drag state & rAF loop
  const [draggingMantleDial, setDraggingMantleDial] = useState(false);
  const [bubblePhase, setBubblePhase] = useState(0);

  // Stage 3 hold-to-pour & shake animation
  const [activePourBottle, setActivePourBottle] = useState<'organic' | 'nahco3' | 'brine' | 'hcl' | null>(null);
  const [shakeAnimOffset, setShakeAnimOffset] = useState(0);
  const [blowoutFlash, setBlowoutFlash] = useState(false);
  const [ventHissFlash, setVentHissFlash] = useState(false);
  const pourIntervalRef = useRef<number | null>(null);

  // Stage 4A stirrer dial + swirl phase
  const [draggingStirDial, setDraggingStirDial] = useState(false);
  const [swirlPhase, setSwirlPhase] = useState(0);

  // Stage 4B Standard A balance state
  const powderCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isSpatulaPouring, setIsSpatulaPouring] = useState(false);
  const [boatDraggingToFlask, setBoatDraggingToFlask] = useState(false);
  const flaskDropRef = useRef<HTMLDivElement | null>(null);
  usePowderGrainCanvas(powderCanvasRef, isSpatulaPouring);

  const showNotice = useCallback(
    (text: string, tone: 'sky' | 'amber' | 'rose' | 'emerald' = 'sky') => {
      setToast({ text, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Clear cue when changing stage or switching to exam
  useEffect(() => {
    setShowCue(false);
  }, [state.stage, state.mode]);

  // Stage 2 live distillation animation & physics loop
  useEffect(() => {
    if (state.stage !== 2 || !state.distilling) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      setBubblePhase((p) => (p + dt * (2.5 + state.mantleTempSetting * 0.06)) % (Math.PI * 20));
      setState((prev) => stepDistillationTick(prev, dt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state.stage, state.distilling, state.mantleTempSetting]);

  // Stage 4A stirrer swirl phase loop (drives MagneticStirrerBeakerSvg vortex!)
  useEffect(() => {
    if (state.stage !== 4 || state.stirRpm < 90 || !state.stirBarAdded) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      const speed = (state.stirRpm / 160) * 6.0;
      setSwirlPhase((p) => (p + dt * speed) % (Math.PI * 20));
      setState((prev) => {
        if (prev.stirHomogeneityPct >= 100) return prev;
        return {
          ...prev,
          stirHomogeneityPct: Math.min(100, prev.stirHomogeneityPct + dt * (prev.stirRpm / 38)),
        };
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [state.stage, state.stirRpm, state.stirBarAdded]);

  // Stop any hold-to-pour interval safely on unmount
  useEffect(() => {
    return () => {
      if (pourIntervalRef.current !== null) window.clearInterval(pourIntervalRef.current);
    };
  }, []);

  const startHoldPour = useCallback(
    (bottle: 'organic' | 'nahco3' | 'brine' | 'hcl') => {
      setActivePourBottle(bottle);
      const applyStep = () => {
        setState((prev) => {
          if (bottle === 'organic') {
            if (prev.stopcockState === 'open' && !prev.stopcockSpilled) {
              labAudio.playError();
              showNotice(
                isAr
                  ? '⚠️ الصنبور مفتوح! تسرّب المذيب على المنضدة — أغلق صنبور PTFE أولاً!'
                  : '⚠️ Stopcock is OPEN! Organic mixture leaked — close the PTFE stopcock first!',
                'rose'
              );
              return { ...prev, stopcockSpilled: true };
            }
            if (prev.stopcockState === 'open') return prev;
            if (prev.organicAddedMl >= 40) return prev;
            return { ...prev, organicAddedMl: Math.min(40, prev.organicAddedMl + 4) };
          }
          if (bottle === 'nahco3') {
            if (prev.stopcockState === 'open') {
              if (!prev.stopcockSpilled) {
                showNotice(
                  isAr ? '⚠️ أغلق الصنبور قبل سكب NaHCO₃!' : '⚠️ Close stopcock before pouring NaHCO₃!',
                  'rose'
                );
              }
              return { ...prev, stopcockSpilled: true };
            }
            if (prev.nahco3AddedMl >= 40) return prev;
            return { ...prev, nahco3AddedMl: Math.min(40, prev.nahco3AddedMl + 4) };
          }
          if (bottle === 'brine') {
            if (prev.brineAddedMl >= 15) return prev;
            const nextBrine = Math.min(15, prev.brineAddedMl + 3);
            const cleared = nextBrine >= 6;
            if (cleared && prev.emulsionActive) {
              showNotice(
                isAr
                  ? '✓ كسر محلول NaCl المشبع طبقة المستحلب بنجاح!'
                  : '✓ Saturated NaCl (brine) broke the emulsion layer cleanly!',
                'emerald'
              );
            }
            return {
              ...prev,
              brineAddedMl: nextBrine,
              emulsionActive: cleared ? false : prev.emulsionActive,
            };
          }
          // bottle === 'hcl' (Stage 4A acidification)
          const nextVol = Math.min(20, Math.round((prev.hclVolumeMl + 0.8) * 10) / 10);
          const nextPh = computeAcidificationPh(nextVol);
          const nextPrecip = computeBenzoicPrecipitateFraction(nextPh);
          return {
            ...prev,
            hclVolumeMl: nextVol,
            acidificationPh: nextPh,
            precipitateFraction: nextPrecip,
            acidificationDone: nextPh <= OPTIMAL_ACID_PH,
          };
        });
      };
      applyStep();
      if (pourIntervalRef.current !== null) window.clearInterval(pourIntervalRef.current);
      pourIntervalRef.current = window.setInterval(applyStep, 180);
    },
    [isAr, showNotice]
  );

  const stopHoldPour = useCallback(() => {
    setActivePourBottle(null);
    if (pourIntervalRef.current !== null) {
      window.clearInterval(pourIntervalRef.current);
      pourIntervalRef.current = null;
    }
  }, []);

  const handleSwitchMode = (nextMode: 'training' | 'exam') => {
    if (nextMode === state.mode) return;
    stopHoldPour();
    const nextCase =
      nextMode === 'exam' ? pickNextDistillationCase(state.caseConfig.id) : undefined;
    setState(createInitialDistillationLleState(nextMode, nextCase));
    showNotice(
      nextMode === 'exam'
        ? isAr
          ? 'تم تفعيل وضع الامتحان — أُخفيت التلميحات وتم توليد عيّنة عشوائية جديدة.'
          : 'Exam Mode active — hints hidden and a fresh randomized case loaded.'
        : isAr
          ? 'تم تفعيل وضع التدريب — التلميحات المرئية مفعّلة.'
          : 'Training Mode active — guided visual cues enabled.',
      'sky'
    );
  };

  const handleNewRandomCase = () => {
    stopHoldPour();
    const nextCase = pickNextDistillationCase(state.caseConfig.id);
    setState(createInitialDistillationLleState(state.mode, nextCase));
    showNotice(
      isAr ? 'تم تحميل تحدٍ عشوائي جديد بنسب ومذيب مختلف.' : 'Loaded a fresh randomized challenge.',
      'emerald'
    );
  };

  // Stage 3 shake action
  const handleShakeFunnel = () => {
    if (state.organicAddedMl < 10 || state.nahco3AddedMl < 10) {
      showNotice(
        isAr
          ? 'اسكب الخليط العضوي ومحلول 5.0% w/v NaHCO₃ أولاً!'
          : 'Pour both organic mixture and 5.0% w/v NaHCO₃ first!',
        'amber'
      );
      return;
    }
    const { nextState, didBlowout, emulsionJustFormed } = performSepFunnelShake(state);
    setState(nextState);
    setShakeAnimOffset(1);
    window.setTimeout(() => setShakeAnimOffset(-1), 90);
    window.setTimeout(() => setShakeAnimOffset(0.7), 180);
    window.setTimeout(() => setShakeAnimOffset(0), 280);

    if (didBlowout) {
      setBlowoutFlash(true);
      labAudio.playError();
      window.setTimeout(() => setBlowoutFlash(false), 900);
      showNotice(
        isAr
          ? '💥 POP! انفلتت السدادة بسبب تراكم CO₂ دون تنفيس (3 رجّات)! نفّس بعد كل رجّتين.'
          : '💥 POP! Stopper blew off from unvented CO₂ pressure! Vent after shaking.',
        'rose'
      );
    } else if (emulsionJustFormed) {
      showNotice(
        isAr
          ? '⚠️ تكوّن مستحلب ضبابي بين الطبقتين! أضف محلول Brine (NaCl المشبع) لكسره.'
          : '⚠️ Cloudy emulsion band formed! Add Saturated NaCl (Brine) to break it.',
        'amber'
      );
    }
  };

  const handleVentFunnel = () => {
    setState((prev) => ventSepFunnel(prev));
    setVentHissFlash(true);
    window.setTimeout(() => setVentHissFlash(false), 650);
    showNotice(
      isAr ? '💨 تم تنفيس غاز CO₂ بأمان — الضغط عاد إلى 0%.' : '💨 CO₂ vented safely — pressure at 0%.',
      'sky'
    );
  };

  const handleWaterDropTest = () => {
    if (state.organicAddedMl < 10 || state.nahco3AddedMl < 10) return;
    const order = getLayerOrder(state.caseConfig.solvent);
    const sank = order.aqueous === 'bottom';
    setState((prev) => ({
      ...prev,
      waterDropTestDone: true,
      waterDropSank: sank,
    }));
    showNotice(
      sank
        ? isAr
          ? 'قطرة الماء عبرت الطبقة العليا واندمجت في الطبقة السفلى (السفلى مائية!).'
          : 'Water drop passed through top and merged into BOTTOM layer (bottom is aqueous!).'
        : isAr
          ? 'قطرة الماء بقيت واندمجت في الطبقة العليا (العليا مائية!).'
          : 'Water drop merged directly into TOP layer (top is aqueous!).',
      'sky'
    );
  };

  const handleDrainBottomStep = () => {
    if (state.organicAddedMl < 10 || state.nahco3AddedMl < 10) return;
    if (state.stopperInserted) {
      setState((prev) => ({ ...prev, vacuumErrorOccurred: true }));
      labAudio.playError();
      showNotice(
        isAr
          ? '⚠️ أزل السدادة الزجاجية العلوية قبل فتح الصنبور لمنع انحباس الفراغ!'
          : '⚠️ Remove top glass stopper before draining to prevent vacuum lock!',
        'rose'
      );
      return;
    }
    setState((prev) => {
      const nextDrained = Math.min(40, prev.drainedBottomMl + 10);
      return {
        ...prev,
        stopcockState: nextDrained >= 40 ? 'closed' : 'open',
        drainedBottomMl: nextDrained,
        bottomLayerFullyDrained: nextDrained >= 40,
      };
    });
  };

  const handleSelectCollectedLayer = (choice: LayerPosition) => {
    const order = getLayerOrder(state.caseConfig.solvent);
    const isCorrect = choice === order.aqueous;
    setState((prev) => ({
      ...prev,
      collectedLayerChoice: choice,
      wrongLayerCollected: !isCorrect,
      extractionCompleted: true,
    }));
    if (state.mode === 'training') {
      showNotice(
        isCorrect
          ? isAr
            ? '✓ اختيار صحيح! هذه هي الطبقة المائية الحاملة للبنزوات للانتقال للمرحلة 4.'
            : '✓ Correct! This aqueous layer carries benzoate into Stage 4.'
          : isAr
            ? `خطأ! مع ${getSolventFormula(state.caseConfig.solvent)} الطبقة المائية في ${
                order.aqueous === 'top' ? 'الأعلى' : 'الأسفل'
              }.`
            : `Incorrect! With ${getSolventFormula(state.caseConfig.solvent)}, the aqueous layer is ${order.aqueous.toUpperCase()}.`,
        isCorrect ? 'emerald' : 'rose'
      );
    }
  };

  // Stage 4B Standard A Balance handlers
  const activeBalanceTarget: BalanceTargetKind = state.balanceTarget;
  const trueRecoveredG = useMemo(() => computeTrueRecoveredBenzoicG(state), [state]);
  const balanceBoatG =
    activeBalanceTarget === 'na2so4' ? state.na2so4BoatMassG : state.recoveryBoatMassG;
  const balanceTared =
    activeBalanceTarget === 'na2so4' ? state.na2so4TareDone : state.recoveryTareDone;
  const displayedBalanceG = balanceTared
    ? balanceBoatG
    : balanceBoatG + WEIGH_BOAT_TARE_OFFSET_G;

  const handleBalanceTare = () => {
    setState((prev) =>
      prev.balanceTarget === 'na2so4'
        ? { ...prev, na2so4TareDone: true, na2so4SkippedTare: false }
        : { ...prev, recoveryTareDone: true, recoverySkippedTare: false }
    );
    showNotice(
      isAr ? '✓ تم تصفير الميزان (0.000 g TARE).' : '✓ Analytical balance tared to 0.000 g.',
      'emerald'
    );
  };

  const handleSpatulaDose = (deltaG: number) => {
    setIsSpatulaPouring(deltaG > 0);
    window.setTimeout(() => setIsSpatulaPouring(false), 320);
    setState((prev) => {
      if (prev.balanceTarget === 'na2so4') {
        const skipped = !prev.na2so4TareDone;
        const nextBoat = Math.max(
          0,
          Math.min(4.0, Math.round((prev.na2so4BoatMassG + deltaG) * 100) / 100)
        );
        return {
          ...prev,
          na2so4BoatMassG: nextBoat,
          na2so4SkippedTare: prev.na2so4SkippedTare || skipped,
        };
      }
      // Recovered benzoic acid solid loading onto weigh boat (snaps cleanly around trueRecoveredG)
      const skipped = !prev.recoveryTareDone;
      const nextBoat = Math.max(
        0,
        Math.min(trueRecoveredG, Math.round((prev.recoveryBoatMassG + deltaG) * 100) / 100)
      );
      return {
        ...prev,
        recoveryBoatMassG: nextBoat,
        recoverySkippedTare: prev.recoverySkippedTare || skipped,
      };
    });
  };

  const handleTransferWeighBoat = () => {
    if (balanceBoatG <= 0.05) {
      showNotice(
        isAr ? 'أضف المسحوق بالملعقة أولاً قبل النقل!' : 'Scoop powder onto the boat first!',
        'amber'
      );
      return;
    }
    setState((prev) => {
      if (prev.balanceTarget === 'na2so4') {
        const mass = prev.na2so4BoatMassG;
        const under = mass < NA2SO4_MIN_OPTIMAL_G;
        const over = mass > NA2SO4_MAX_OPTIMAL_G;
        showNotice(
          under
            ? isAr
              ? '⚠️ كمية Na₂SO₄ غير كافية — بقي أثر عكارة.'
              : '⚠️ Under-dosed Na₂SO₄ — slight cloudiness remains.'
            : over
              ? isAr
                ? '⚠️ إفراط في Na₂SO₄ — قد يمتص جزءاً من المردود.'
                : '⚠️ Over-dosed Na₂SO₄ — may adsorb product.'
              : isAr
                ? '✓ أصبح الطور العضوي رائقاً تماماً وجافاً!'
                : '✓ Organic layer is now sparkling clear and dry!',
          under || over ? 'amber' : 'emerald'
        );
        return {
          ...prev,
          na2so4TransferredG: mass,
          na2so4Underdosed: under,
          na2so4Overdosed: over,
          na2so4BoatMassG: 0,
          balanceTarget: 'benzoic',
        };
      }
      const measured = prev.recoveryTareDone
        ? prev.recoveryBoatMassG
        : Math.round((prev.recoveryBoatMassG + WEIGH_BOAT_TARE_OFFSET_G) * 1000) / 1000;
      showNotice(
        isAr
          ? `تم تسجيل وزن حمض البنزويك الجاف (${measured.toFixed(2)} g) — انتقل للمرحلة 5 للحساب.`
          : `Recorded dried benzoic acid mass (${measured.toFixed(2)} g) — continue to Stage 5.`,
        'emerald'
      );
      return {
        ...prev,
        recoveryMeasuredG: measured,
        recoveryTransferred: true,
      };
    });
  };

  const handleSubmitReport = () => {
    const evalRes = evaluateDistillationLleRun(state);
    setState((prev) => ({
      ...prev,
      submitted: true,
      attemptCount: prev.attemptCount + 1,
    }));
    onCompleted?.(evalRes.totalScore, evalRes.passed);
    if (evalRes.passed) {
      labAudio.playSuccess();
    } else {
      labAudio.playError();
    }
  };

  const evaluation = useMemo(() => evaluateDistillationLleRun(state), [state]);
  const layerOrder = useMemo(() => getLayerOrder(state.caseConfig.solvent), [state.caseConfig.solvent]);
  const idealCurve = useMemo(
    () =>
      computeDistillationCurve(
        state.caseConfig.ethanolFeedPct,
        state.columnType,
        0,
        FEED_TOTAL_ML
      ),
    [state.caseConfig.ethanolFeedPct, state.columnType]
  );
  const dryingClarityPct = useMemo(
    () => computeDryingClarityPct(state.na2so4TransferredG),
    [state.na2so4TransferredG]
  );

  // Generic textbook KD bar chart data (NEVER uses Exam Case secret answers!)
  const genericKdChart = useMemo(() => {
    const q0 = 10;
    const kd = 4;
    const vAq = 100;
    return [1, 2, 3].map((n) => {
      const qn = computePartitionRemaining(q0, kd, 100 / n, vAq, n);
      return { n, label: `${n}×${Math.round(100 / n)} mL`, pct: computePercentExtracted(q0, qn), qn };
    });
  }, []);

  const bannerInstruction = useMemo(() => {
    if (state.stage === 1) {
      return isAr
        ? 'الهدف: اسحب أحجار الغليان، ثبّت العمود، اضبط بصيلة الترمومتر بمحاذاة الذراع الجانبي، وصل IN أسفل وOUT أعلى، وأبقِ التنفيس مفتوحاً.'
        : 'Goal: Add boiling chips, attach column, align thermometer bulb to side-arm, connect IN bottom / OUT top, and keep vent open.';
    }
    if (state.stage === 2) {
      return isAr
        ? 'الهدف: أدر قرص السخّان لبدء التقطير، راقب ثبات الحرارة، بدّل قارورة الاستقبال بين الأجزاء، وأوقف قبل الجفاف (<5 mL متبقي).'
        : 'Goal: Turn the rotary mantle dial to distill, monitor vapor plateau, swap receiving flasks, and stop before dryness (<5 mL heel).';
    }
    if (state.stage === 3) {
      return isAr
        ? 'الهدف: أغلق الصنبور، اسكب العضوي و 5.0% w/v NaHCO₃، رجّ ثم نفّس CO₂، اختبر قطرة الماء إن لزم، واجمع الطبقة المائية.'
        : 'Goal: Close stopcock, pour organic + 5.0% w/v NaHCO₃, shake & vent CO₂, run water-drop test if unsure, and collect aqueous layer.';
    }
    if (state.stage === 4) {
      return isAr
        ? 'الهدف: حمّض الطبقة المائية بـ 2.0 M HCl حتى pH ≤ 2.5 على المحرك المغناطيسي، ثم زن Na₂SO₄ وحمض البنزويك الجاف مع TARE.'
        : 'Goal: Acidify with 2.0 M HCl to pH ≤ 2.5 on the magnetic stirrer, then weigh Na₂SO₄ and dried solid with explicit TARE.';
    }
    return isAr
      ? 'الهدف: احسب نسبة الاسترداد والمتبقي q_n وحدد الطبقة المائية ونقاوة الأزيوتروب ثم اعتمد التقرير النهائي.'
      : 'Goal: Compute % Recovery, q_n remaining, aqueous layer side, and azeotrope purity, then submit the final report.';
  }, [state.stage, isAr]);

  const bannerStatus = useMemo(() => {
    if (state.stage === 1) {
      const checks = [
        state.boilingChipsAdded,
        state.columnAttached,
        getThermometerPlacement(state.thermometerOffsetMm) === 'optimal',
        isCondenserHosesCorrect(state.hoseInPort, state.hoseOutPort),
        state.ventOpen,
      ].filter(Boolean).length;
      return `${checks}/5 OK`;
    }
    if (state.stage === 2) return `${state.observedVaporTempC.toFixed(1)} °C • ${state.distilledMl.toFixed(1)} mL`;
    if (state.stage === 3) return `CO₂ ${state.co2PressurePct}%`;
    if (state.stage === 4) return `pH ${state.acidificationPh.toFixed(2)}`;
    return state.submitted ? `${evaluation.totalScore}/100` : isAr ? 'بانتظار الاعتماد' : 'Pending';
  }, [state, evaluation.totalScore, isAr]);

  const heelMl = Math.max(0, FEED_TOTAL_ML - state.distilledMl);
  const thermPos = getThermometerPlacement(state.thermometerOffsetMm);
  const hosesReversed = isCondenserHosesReversed(state.hoseInPort, state.hoseOutPort);
  const hosesOk = isCondenserHosesCorrect(state.hoseInPort, state.hoseOutPort);

  // Stage 1 pointer dragging handlers
  const handleSetupPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = setupSvgRef.current;
    if (!svg) return;
    if (draggingThermometer) {
      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      const offsetMm = Math.round(Math.max(-18, Math.min(18, (88 - pt.y) * 0.85)));
      setState((prev) => ({
        ...prev,
        thermometerAttached: true,
        thermometerOffsetMm: offsetMm,
      }));
    } else if (draggingTool) {
      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      setDragPointer(pt);
    }
  };

  const handleSetupPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = setupSvgRef.current;
    if (draggingThermometer) {
      setDraggingThermometer(false);
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
      return;
    }
    if (draggingTool && svg) {
      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      if (draggingTool === 'chips' && pt.x >= 110 && pt.x <= 255 && pt.y >= 220 && pt.y <= 355) {
        setState((prev) => ({ ...prev, boilingChipsAdded: true }));
        showNotice(isAr ? '✓ أُضيفت أحجار الغليان إلى الدورق.' : '✓ Boiling chips added to RBF.', 'emerald');
      } else if (draggingTool === 'column' && pt.x >= 120 && pt.x <= 245 && pt.y >= 110 && pt.y <= 265) {
        setState((prev) => ({ ...prev, columnAttached: true, keckClipCount: Math.max(prev.keckClipCount, 2) }));
        showNotice(isAr ? '✓ تم تركيب عمود التقطير ومشابك Keck.' : '✓ Distillation column & Keck clips attached.', 'emerald');
      } else if (draggingTool === 'hoseIn' || draggingTool === 'hoseOut') {
        const hitBottom = pt.x >= 355 && pt.x <= 465 && pt.y >= 180 && pt.y <= 275;
        const hitTop = pt.x >= 265 && pt.x <= 365 && pt.y >= 110 && pt.y <= 190;
        const port: HosePort | null = hitBottom ? 'bottom' : hitTop ? 'top' : null;
        if (port) {
          setState((prev) => ({
            ...prev,
            hoseInPort: draggingTool === 'hoseIn' ? port : prev.hoseInPort,
            hoseOutPort: draggingTool === 'hoseOut' ? port : prev.hoseOutPort,
          }));
        }
      }
      setDraggingTool(null);
      setDragPointer(null);
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
    }
  };

  // Stage 2 rotary heating mantle dial handler
  const updateMantleDialFromPointer = (clientX: number, clientY: number, el: Element) => {
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 135;
    const norm = ((deg + 360) % 360) / 270;
    const pct = Math.max(0, Math.min(100, Math.round(norm * 100)));
    setState((prev) => ({ ...prev, mantleTempSetting: pct }));
  };

  // Stage 4A rotary RPM dial handler (for MagneticStirrerBeakerSvg)
  const handleStirKnobPointer = (e: React.PointerEvent<SVGGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 135;
    const norm = ((deg + 360) % 360) / 270;
    const rpm = Math.max(0, Math.min(600, Math.round(norm * 600)));
    setState((prev) => ({ ...prev, stirRpm: rpm }));
  };

  const renderSetupAndDistillSvg = (interactiveMode: 'setup' | 'distill') => {
    const isDistill = interactiveMode === 'distill';
    const bulbY = 88 - state.thermometerOffsetMm * 1.15;
    const liquidLevelPct = Math.max(0.06, (FEED_TOTAL_ML - state.distilledMl) / 100);
    const rbfLiquidTopY = 318 - liquidLevelPct * 58;
    const boilingActive = isDistill && state.distilling && state.mantleTempSetting >= 25;
    const ethFill = Math.min(1, state.collectedEthanolMl / 30);
    const trFill = Math.min(1, state.collectedTransitionMl / 15);
    const watFill = Math.min(1, state.collectedWaterMl / 30);

    return (
      <svg
        ref={setupSvgRef}
        viewBox="0 0 680 400"
        preserveAspectRatio="xMidYMid meet"
        onPointerMove={interactiveMode === 'setup' ? handleSetupPointerMove : undefined}
        onPointerUp={interactiveMode === 'setup' ? handleSetupPointerUp : undefined}
        onPointerCancel={interactiveMode === 'setup' ? handleSetupPointerUp : undefined}
        className="w-full min-h-[370px] sm:min-h-[390px] landscape:min-h-[260px] rounded-2xl border border-slate-300 bg-slate-100 select-none touch-pan-y shadow-inner"
      >
        <defs>
          <linearGradient id="hoodBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="78%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
          <linearGradient id="glassTint" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="45%" stopColor="#e0f2fe" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id="mantleGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <clipPath id="rbfClip">
            <circle cx="185" cy="292" r="40" />
          </clipPath>
        </defs>

        {/* Fume-hood backdrop & benchtop */}
        <rect x="0" y="0" width="680" height="332" fill="url(#hoodBg)" />
        <rect x="0" y="332" width="680" height="68" fill="#475569" />
        <rect x="0" y="332" width="680" height="6" fill="#64748b" />
        {/* Subtle fume-hood glass sash lines */}
        <line x1="20" y1="18" x2="660" y2="18" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="6 6" opacity="0.5" />
        <text x="34" y="36" fontSize="12" fontWeight="700" fill="#475569" direction="ltr">
          {isDistill ? 'FUME HOOD • LIVE RUN' : 'FUME HOOD • 100 mL RBF SETUP'}
        </text>

        {/* Ring stands */}
        <rect x="92" y="54" width="7" height="278" fill="#94a3b8" rx="2" />
        <rect x="74" y="324" width="46" height="10" fill="#334155" rx="2" />
        <rect x="492" y="130" width="6" height="202" fill="#94a3b8" rx="2" />

        {/* Heating Mantle */}
        <path d="M132 332 L145 292 L225 292 L238 332 Z" fill="url(#mantleGrad)" stroke="#0f172a" strokeWidth="2" />
        <rect x="148" y="302" width="74" height="18" rx="4" fill="#020617" stroke="#475569" />
        <text x="185" y="315" fontSize="12" fontWeight="700" fill={boilingActive ? '#fb923c' : '#38bdf8'} textAnchor="middle" direction="ltr">
          {isDistill ? `${state.potTempC.toFixed(0)}°C` : `${state.mantleTempSetting}%`}
        </text>
        {/* Glow beneath RBF when heating */}
        {isDistill && state.mantleTempSetting >= 25 && (
          <ellipse
            cx="185"
            cy="296"
            rx="34"
            ry="10"
            fill={state.distilledToDryness ? '#ef4444' : '#f97316'}
            opacity={0.3 + (state.mantleTempSetting / 100) * 0.45}
          />
        )}

        {/* 100 mL Round-Bottom Flask (RBF) */}
        <circle cx="185" cy="292" r="40" fill="url(#glassTint)" stroke="#334155" strokeWidth="2.5" />
        <g clipPath="url(#rbfClip)">
          <rect x="140" y={rbfLiquidTopY} width="90" height="80" fill="#38bdf8" opacity="0.52" />
          <line x1="140" y1={rbfLiquidTopY} x2="230" y2={rbfLiquidTopY} stroke="#0284c7" strokeWidth="2" />
          {/* Boiling chips */}
          {state.boilingChipsAdded && (
            <>
              <circle cx="172" cy="322" r="3" fill="#475569" />
              <circle cx="184" cy="325" r="3.2" fill="#334155" />
              <circle cx="196" cy="321" r="2.8" fill="#64748b" />
            </>
          )}
          {/* Animated boiling bubbles */}
          {boilingActive &&
            [0, 1, 2, 3, 4].map((i) => {
              const bx = 165 + i * 10 + Math.sin(bubblePhase + i) * 3;
              const by =
                324 - ((bubblePhase * 18 + i * 14) % Math.max(12, 324 - rbfLiquidTopY));
              return (
                <circle
                  key={i}
                  cx={bx}
                  cy={by}
                  r={!state.boilingChipsAdded ? 5.2 : 2.8}
                  fill="#ffffff"
                  opacity={0.8}
                />
              );
            })}
        </g>
        {/* Violent bumping warning splash */}
        {isDistill && state.bumpingOccurred && (
          <text x="185" y="248" fontSize="12" fontWeight="800" fill="#dc2626" textAnchor="middle">
            BUMPING!
          </text>
        )}
        {/* Dryness scorching warning */}
        {isDistill && state.distilledToDryness && (
          <text x="185" y="352" fontSize="12" fontWeight="800" fill="#fef08a" textAnchor="middle">
            ⚠ DRYNESS &lt;10%!
          </text>
        )}

        {/* Distillation Column (Vigreux vs Simple) */}
        <rect
          x="171"
          y={state.columnType === 'vigreux' && state.columnAttached ? 128 : 186}
          width="28"
          height={state.columnType === 'vigreux' && state.columnAttached ? 125 : 67}
          rx="4"
          fill={state.columnAttached ? 'url(#glassTint)' : 'none'}
          stroke={state.columnAttached ? '#334155' : '#94a3b8'}
          strokeWidth={state.columnAttached ? 2.4 : 2}
          strokeDasharray={state.columnAttached ? undefined : '5 4'}
        />
        {/* Vigreux indentations */}
        {state.columnAttached && state.columnType === 'vigreux' && (
          <g stroke="#64748b" strokeWidth="1.8" fill="none">
            {[146, 166, 186, 206, 226].map((yy) => (
              <React.Fragment key={yy}>
                <path d={`M171 ${yy} L181 ${yy + 4} L171 ${yy + 8}`} />
                <path d={`M199 ${yy + 6} L189 ${yy + 10} L199 ${yy + 14}`} />
              </React.Fragment>
            ))}
          </g>
        )}
        {/* Vapor condensation glow rising through column */}
        {boilingActive && state.columnAttached && (
          <rect
            x="175"
            y={128 + (1 - Math.min(1, state.distilledMl / 15 + 0.35)) * 100}
            width="20"
            height="28"
            rx="6"
            fill="#bae6fd"
            opacity="0.45"
          />
        )}
        {/* Keck clips */}
        {state.columnAttached && (
          <>
            <rect x="167" y="246" width="36" height="8" rx="2" fill="#0284c7" />
            <rect x="167" y="124" width="36" height="8" rx="2" fill="#f59e0b" />
          </>
        )}

        {/* Still Head & Side-Arm */}
        <path
          d="M172 128 L172 78 L198 78 L198 102 L262 132 L254 148 L198 122 L198 128 Z"
          fill="url(#glassTint)"
          stroke="#334155"
          strokeWidth="2.3"
        />

        {/* Training-only thermometer alignment cue */}
        {state.mode === 'training' && interactiveMode === 'setup' && (
          <line
            x1="138"
            y1="115"
            x2="232"
            y2="115"
            stroke="#10b981"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        )}

        {/* Draggable Thermometer */}
        <g
          className={interactiveMode === 'setup' ? 'cursor-ns-resize' : undefined}
          style={{ touchAction: interactiveMode === 'setup' ? 'none' : undefined }}
          onPointerDown={
            interactiveMode === 'setup'
              ? (e) => {
                  e.stopPropagation();
                  setDraggingThermometer(true);
                  safeSetPointerCapture(e.currentTarget, e.pointerId);
                }
              : undefined
          }
        >
          <rect x="182" y={bulbY - 58} width="6" height="88" rx="3" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" />
          <line
            x1="185"
            y1={bulbY + 26}
            x2="185"
            y2={Math.max(bulbY - 48, bulbY + 26 - Math.min(68, (state.observedVaporTempC / 110) * 68))}
            stroke="#ef4444"
            strokeWidth="2.6"
          />
          <circle
            cx="185"
            cy={bulbY + 27}
            r="6"
            fill={thermPos === 'optimal' ? '#10b981' : '#ef4444'}
            stroke="#0f172a"
            strokeWidth="1.5"
          />
          {interactiveMode === 'setup' && (
            <rect x="166" y={bulbY - 66} width="38" height="106" fill="transparent" />
          )}
        </g>
        <text x="160" y="64" fontSize="12" fontWeight="700" fill="#0f172a" textAnchor="end" direction="ltr">
          {isDistill ? `${state.observedVaporTempC.toFixed(1)} °C` : thermPos === 'optimal' ? 'OK' : `${state.thermometerOffsetMm > 0 ? '+' : ''}${state.thermometerOffsetMm}mm`}
        </text>

        {/* Liebig Condenser Jacket & Inner Tube */}
        <g transform="rotate(24 258 140)">
          <rect x="256" y="122" width="186" height="36" rx="10" fill={hosesOk ? '#bae6fd' : hosesReversed ? '#fecaca' : '#e2e8f0'} fillOpacity="0.45" stroke="#334155" strokeWidth="2.4" />
          <rect x="250" y="135" width="198" height="10" fill="#f8fafc" fillOpacity="0.5" stroke="#475569" strokeWidth="1.8" />
          {/* Condensed drops inside tube */}
          {boilingActive && (
            <circle cx={275 + ((bubblePhase * 28) % 150)} cy="140" r="3" fill="#0284c7" />
          )}
        </g>

        {/* Condenser Water Ports (Top = OUT target, Bottom = IN target) */}
        <circle
          cx="296"
          cy="146"
          r="9"
          fill={state.hoseOutPort === 'top' ? '#ef4444' : state.hoseInPort === 'top' ? '#0284c7' : '#cbd5e1'}
          stroke="#0f172a"
          strokeWidth="2"
        />
        <text x="296" y="126" fontSize="12" fontWeight="700" fill="#334155" textAnchor="middle" direction="ltr">
          {state.mode === 'training' ? 'TOP (OUT)' : 'PORT B'}
        </text>

        <circle
          cx="412"
          cy="224"
          r="9"
          fill={state.hoseInPort === 'bottom' ? '#0284c7' : state.hoseOutPort === 'bottom' ? '#ef4444' : '#cbd5e1'}
          stroke="#0f172a"
          strokeWidth="2"
        />
        <text x="412" y="252" fontSize="12" fontWeight="700" fill="#334155" textAnchor="middle" direction="ltr">
          {state.mode === 'training' ? 'BOT (IN)' : 'PORT A'}
        </text>

        {/* Connected silicone hoses */}
        {state.hoseInPort && (
          <path
            d={
              state.hoseInPort === 'bottom'
                ? 'M412 224 Q435 280 390 332'
                : 'M296 146 Q270 90 340 42'
            }
            fill="none"
            stroke="#0284c7"
            strokeWidth="5"
            strokeLinecap="round"
          />
        )}
        {state.hoseOutPort && (
          <path
            d={
              state.hoseOutPort === 'top'
                ? 'M296 146 Q320 84 395 42'
                : 'M412 224 Q455 270 435 332'
            }
            fill="none"
            stroke="#ef4444"
            strokeWidth="5"
            strokeLinecap="round"
          />
        )}

        {/* Receiving Adapter & Vent Stopper */}
        <path
          d="M440 206 L464 218 L464 252 L454 252 L454 224 L436 216 Z"
          fill="url(#glassTint)"
          stroke="#334155"
          strokeWidth="2"
        />
        {/* Vent nipple & rubber stopper hazard */}
        <rect
          x="458"
          y="196"
          width="16"
          height="14"
          rx="3"
          fill={state.ventOpen ? '#10b981' : '#ef4444'}
          stroke="#0f172a"
          strokeWidth="1.5"
          className="cursor-pointer"
          onClick={() => setState((prev) => ({ ...prev, ventOpen: !prev.ventOpen }))}
        />
        <text x="492" y="206" fontSize="12" fontWeight="700" fill={state.ventOpen ? '#047857' : '#dc2626'}>
          {state.ventOpen ? (isAr ? 'تنفيس مفتوح' : 'Vent OPEN') : (isAr ? 'مغلق! خطر' : 'CLOSED!')}
        </text>
        {isDistill && (!state.ventOpen || state.overpressureOccurred) && (
          <text x="470" y="182" fontSize="12" fontWeight="800" fill="#dc2626" textAnchor="middle">
            ⚠ PRESSURE!
          </text>
        )}
        {isDistill && hosesReversed && boilingActive && (
          <text x="454" y="160" fontSize="12" fontWeight="800" fill="#dc2626" textAnchor="middle">
            VAPOR LOSS!
          </text>
        )}

        {/* Falling distillate drop */}
        {boilingActive && (
          <circle
            cx="459"
            cy={255 + ((bubblePhase * 22) % 34)}
            r="3.2"
            fill="#0284c7"
          />
        )}

        {/* Receiving Flask (active cut) */}
        <path
          d="M446 286 L472 286 L488 330 L430 330 Z"
          fill="url(#glassTint)"
          stroke="#334155"
          strokeWidth="2.4"
        />
        {(() => {
          const fill =
            state.activeReceivingFlask === 'ethanol'
              ? ethFill
              : state.activeReceivingFlask === 'transition'
                ? trFill
                : watFill;
          const h = Math.round(fill * 36);
          return h > 1 ? (
            <rect x="434" y={328 - h} width="50" height={h} rx="2" fill="#38bdf8" opacity="0.6" />
          ) : null;
        })()}
        <text x="459" y="355" fontSize="12" fontWeight="700" fill="#f8fafc" textAnchor="middle">
          {state.activeReceivingFlask === 'ethanol'
            ? isAr ? 'إيثانول' : 'Ethanol'
            : state.activeReceivingFlask === 'transition'
              ? isAr ? 'انتقالي' : 'Trans.'
              : isAr ? 'ماء' : 'Water'}
        </text>

        {/* Stage 1 Right-Side Draggable Tool Rack */}
        {interactiveMode === 'setup' && (
          <g>
            <rect x="526" y="42" width="138" height="274" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
            <text x="595" y="66" fontSize="12" fontWeight="800" fill="#0f172a" textAnchor="middle">
              {isAr ? 'أدوات التركيب' : 'Setup Rack'}
            </text>

            {/* Draggable Boiling Chips */}
            <g
              className="cursor-grab"
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingTool('chips');
                setDragPointer(getSvgPoint(setupSvgRef.current!, e.clientX, e.clientY));
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onClick={() => setState((prev) => ({ ...prev, boilingChipsAdded: true }))}
            >
              <rect x="540" y="80" width="110" height="44" rx="10" fill={state.boilingChipsAdded ? '#ecfdf5' : '#f8fafc'} stroke={state.boilingChipsAdded ? '#10b981' : '#94a3b8'} strokeWidth="1.8" />
              <circle cx="556" cy="102" r="4" fill="#475569" />
              <circle cx="566" cy="105" r="3.5" fill="#64748b" />
              <text x="606" y="106" fontSize="12" fontWeight="700" fill="#0f172a" textAnchor="middle">
                {state.boilingChipsAdded ? '✓ OK' : isAr ? 'أحجار' : 'Chips'}
              </text>
            </g>

            {/* Draggable Column */}
            <g
              className="cursor-grab"
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingTool('column');
                setDragPointer(getSvgPoint(setupSvgRef.current!, e.clientX, e.clientY));
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onClick={() => setState((prev) => ({ ...prev, columnAttached: true, keckClipCount: 3 }))}
            >
              <rect x="540" y="136" width="110" height="44" rx="10" fill={state.columnAttached ? '#ecfdf5' : '#f8fafc'} stroke={state.columnAttached ? '#10b981' : '#94a3b8'} strokeWidth="1.8" />
              <text x="595" y="162" fontSize="12" fontWeight="700" fill="#0f172a" textAnchor="middle">
                {state.columnAttached ? '✓ Column' : state.columnType === 'vigreux' ? 'Vigreux' : isAr ? 'بسيط' : 'Simple'}
              </text>
            </g>

            {/* Draggable Water Hose IN */}
            <g
              className="cursor-grab"
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingTool('hoseIn');
                setDragPointer(getSvgPoint(setupSvgRef.current!, e.clientX, e.clientY));
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onClick={() => setState((prev) => ({ ...prev, hoseInPort: prev.hoseInPort === 'bottom' ? 'top' : 'bottom' }))}
            >
              <rect x="540" y="192" width="110" height="44" rx="10" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.8" />
              <text x="595" y="218" fontSize="12" fontWeight="800" fill="#0369a1" textAnchor="middle" direction="ltr">
                {`IN → ${state.hoseInPort ?? '?'}`}
              </text>
            </g>

            {/* Draggable Water Hose OUT */}
            <g
              className="cursor-grab"
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingTool('hoseOut');
                setDragPointer(getSvgPoint(setupSvgRef.current!, e.clientX, e.clientY));
                safeSetPointerCapture(e.currentTarget, e.pointerId);
              }}
              onClick={() => setState((prev) => ({ ...prev, hoseOutPort: prev.hoseOutPort === 'top' ? 'bottom' : 'top' }))}
            >
              <rect x="540" y="248" width="110" height="44" rx="10" fill="#fee2e2" stroke="#dc2626" strokeWidth="1.8" />
              <text x="595" y="274" fontSize="12" fontWeight="800" fill="#b91c1c" textAnchor="middle" direction="ltr">
                {`OUT → ${state.hoseOutPort ?? '?'}`}
              </text>
            </g>
          </g>
        )}

        {/* Active dragging ghost */}
        {draggingTool && dragPointer && (
          <circle cx={dragPointer.x} cy={dragPointer.y} r="14" fill="#38bdf8" opacity="0.55" pointerEvents="none" />
        )}

        {/* GhostDragCue ONLY in Training when user clicks Show Me */}
        {showCue && state.mode === 'training' && interactiveMode === 'setup' && (
          <g pointerEvents="none">
            <circle cx="185" cy="292" r="24" fill="none" stroke="#10b981" strokeWidth="3" strokeDasharray="6 4" />
            <circle cx="412" cy="224" r="18" fill="none" stroke="#0284c7" strokeWidth="3" strokeDasharray="5 3" />
          </g>
        )}
      </svg>
    );
  };

  const renderDistillationChart = () => {
    const w = 320;
    const h = 190;
    const padL = 38;
    const padR = 14;
    const padT = 18;
    const padB = 30;
    const xOf = (v: number) => padL + (v / FEED_TOTAL_ML) * (w - padL - padR);
    const yOf = (t: number) => h - padB - ((t - 70) / 36) * (h - padT - padB);

    const idealPath = idealCurve
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.volumeMl).toFixed(1)},${yOf(p.trueTempC).toFixed(1)}`)
      .join(' ');
    const obsPath = state.curveSamples
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.volumeMl).toFixed(1)},${yOf(p.observedTempC).toFixed(1)}`)
      .join(' ');

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto rounded-xl border border-slate-200 bg-white">
        {/* Grid lines */}
        {[78, 88, 100].map((t) => (
          <g key={t}>
            <line x1={padL} y1={yOf(t)} x2={w - padR} y2={yOf(t)} stroke="#e2e8f0" strokeDasharray="3 3" />
            <text x={padL - 5} y={yOf(t) + 4} fontSize="12" fill="#475569" textAnchor="end" direction="ltr">
              {t}°
            </text>
          </g>
        ))}
        <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="#475569" strokeWidth="1.5" />
        <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="#475569" strokeWidth="1.5" />
        <text x={w / 2} y={h - 6} fontSize="12" fill="#334155" textAnchor="middle" direction="ltr">
          V_distilled (mL)
        </text>
        {/* Ideal curve shown ONLY in Training */}
        {state.mode === 'training' && (
          <path d={idealPath} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
        )}
        {/* Live observed points */}
        {obsPath && <path d={obsPath} fill="none" stroke="#0284c7" strokeWidth="2.8" />}
        {state.curveSamples.length > 0 && (() => {
          const last = state.curveSamples[state.curveSamples.length - 1];
          return <circle cx={xOf(last.volumeMl)} cy={yOf(last.observedTempC)} r="4.5" fill="#0ea5e9" stroke="#ffffff" strokeWidth="1.5" />;
        })()}
      </svg>
    );
  };

  const renderSepFunnelStage = () => {
    const totalFill = Math.min(80, state.organicAddedMl + state.nahco3AddedMl + state.brineAddedMl);
    const remainingMl = Math.max(0, totalFill - state.drainedBottomMl);
    const topIsOrganic = layerOrder.organic === 'top';
    const topColor = topIsOrganic ? '#fde68a' : '#bae6fd';
    const botColor = topIsOrganic ? '#bae6fd' : '#fde68a';
    const bottomVol = Math.max(0, Math.min(40, state.nahco3AddedMl) - state.drainedBottomMl);
    const topVol = Math.max(0, remainingMl - bottomVol);

    return (
      <div className="space-y-3">
        <svg
          viewBox="0 0 680 400"
          preserveAspectRatio="xMidYMid meet"
          className="w-full min-h-[370px] sm:min-h-[390px] landscape:min-h-[260px] rounded-2xl border border-slate-300 bg-gradient-to-b from-slate-100 to-slate-200 select-none touch-pan-y"
        >
          <defs>
            <clipPath id="sepFunnelClip">
              <path d="M276 80 L384 80 Q416 176 330 250 Q244 176 276 80 Z" />
            </clipPath>
          </defs>

          {/* Bench & Ring Stand */}
          <rect x="0" y="346" width="680" height="54" fill="#334155" />
          <rect x="190" y="42" width="10" height="304" fill="#94a3b8" rx="2" />
          <rect x="165" y="336" width="90" height="12" fill="#1e293b" rx="3" />
          <rect x="196" y="176" width="166" height="8" rx="4" fill="#64748b" />

          {/* Separatory Funnel Group (shakes gently!) */}
          <g transform={`translate(0, ${shakeAnimOffset * 10})`}>
            {/* Glass pear body */}
            <path
              d="M276 80 L384 80 Q416 176 330 250 Q244 176 276 80 Z"
              fill="#ffffff"
              fillOpacity="0.65"
              stroke="#334155"
              strokeWidth="2.8"
            />
            <g clipPath="url(#sepFunnelClip)">
              {/* Bottom layer */}
              {bottomVol > 0 && (
                <rect x="240" y={250 - bottomVol * 2.1} width="180" height={bottomVol * 2.1 + 10} fill={botColor} opacity="0.88" />
              )}
              {/* Top layer */}
              {topVol > 0 && (
                <rect x="240" y={250 - (bottomVol + topVol) * 2.1} width="180" height={topVol * 2.1} fill={topColor} opacity="0.82" />
              )}
              {/* Crisp meniscus interface line */}
              {bottomVol > 0 && topVol > 0 && (
                <line x1="255" y1={250 - bottomVol * 2.1} x2="405" y2={250 - bottomVol * 2.1} stroke="#0f172a" strokeWidth="1.5" opacity="0.45" />
              )}
              {/* Cloudy emulsion band */}
              {state.emulsionActive && (
                <rect x="250" y={250 - bottomVol * 2.1 - 12} width="160" height="24" fill="#f8fafc" opacity="0.92" stroke="#cbd5e1" strokeDasharray="3 3" />
              )}
            </g>

            {/* Layer density labels hidden in Exam Mode! */}
            {remainingMl > 15 && state.mode === 'training' && (
              <>
                <text x="415" y="138" fontSize="12" fontWeight="700" fill="#0f172a" direction="ltr">
                  {topIsOrganic
                    ? `ORG (${getSolventFormula(state.caseConfig.solvent)} ${getSolventDensity(state.caseConfig.solvent).toFixed(2)})`
                    : 'AQ (NaHCO₃ 1.00)'}
                </text>
                <text x="415" y="205" fontSize="12" fontWeight="700" fill="#0f172a" direction="ltr">
                  {topIsOrganic
                    ? 'AQ (NaHCO₃ 1.00)'
                    : `ORG (${getSolventFormula(state.caseConfig.solvent)} ${getSolventDensity(state.caseConfig.solvent).toFixed(2)})`}
                </text>
              </>
            )}

            {/* Top Glass Stopper (clickable toggle) */}
            <g
              className="cursor-pointer"
              onClick={() => setState((prev) => ({ ...prev, stopperInserted: !prev.stopperInserted }))}
            >
              <rect
                x={state.stopperInserted ? 308 : 244}
                y={state.stopperInserted ? 58 : 300}
                width="44"
                height="24"
                rx="6"
                fill="#f1f5f9"
                stroke="#334155"
                strokeWidth="2.2"
              />
              {!state.stopperInserted && (
                <text x="266" y="294" fontSize="12" fontWeight="700" fill="#f8fafc" textAnchor="middle">
                  {isAr ? 'سدادة' : 'Stopper'}
                </text>
              )}
            </g>

            {/* CO2 blowout burst visual */}
            {blowoutFlash && (
              <text x="330" y="42" fontSize="16" fontWeight="900" fill="#dc2626" textAnchor="middle">
                💥 POP! CO₂
              </text>
            )}
            {ventHissFlash && (
              <text x="330" y="280" fontSize="13" fontWeight="800" fill="#0284c7" textAnchor="middle">
                💨 PSSSHT (CO₂)
              </text>
            )}

            {/* Neck & White PTFE Rotary Stopcock */}
            <rect x="321" y="248" width="18" height="44" fill="#e2e8f0" stroke="#334155" strokeWidth="2" />
            <g
              className="cursor-pointer"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  stopcockState: prev.stopcockState === 'closed' ? 'open' : 'closed',
                }))
              }
            >
              <rect
                x="302"
                y="262"
                width="56"
                height="14"
                rx="5"
                fill={state.stopcockState === 'open' ? '#ef4444' : state.stopcockState === 'vent' ? '#0ea5e9' : '#f8fafc'}
                stroke="#0f172a"
                strokeWidth="2"
                transform={state.stopcockState === 'open' ? 'rotate(90 330 269)' : undefined}
              />
            </g>
            <text x="378" y="274" fontSize="12" fontWeight="700" fill="#0f172a" direction="ltr">
              {state.stopcockState.toUpperCase()}
            </text>
          </g>

          {/* Draining Erlenmeyer Flask */}
          <path d="M312 300 L348 300 L368 346 L292 346 Z" fill="#ffffff" fillOpacity="0.7" stroke="#334155" strokeWidth="2.2" />
          {state.drainedBottomMl > 0 && (
            <rect
              x="298"
              y={346 - Math.min(34, state.drainedBottomMl * 0.85)}
              width="64"
              height={Math.min(34, state.drainedBottomMl * 0.85)}
              fill={botColor}
              opacity="0.85"
            />
          )}

          {/* CO2 Pressure Gauge (Left Side) */}
          <g>
            <rect x="34" y="82" width="102" height="148" rx="14" fill="#0f172a" stroke="#334155" strokeWidth="2" />
            <text x="85" y="108" fontSize="12" fontWeight="700" fill="#94a3b8" textAnchor="middle" direction="ltr">
              CO₂ GAUGE
            </text>
            <rect x="64" y="122" width="42" height="78" rx="8" fill="#1e293b" />
            <rect
              x="66"
              y={200 - Math.min(76, (state.co2PressurePct / 100) * 76)}
              width="38"
              height={Math.min(76, (state.co2PressurePct / 100) * 76)}
              rx="6"
              fill={state.co2PressurePct >= 66 ? '#ef4444' : state.co2PressurePct >= 33 ? '#f59e0b' : '#10b981'}
            />
            <text x="85" y="220" fontSize="12" fontWeight="800" fill="#f8fafc" textAnchor="middle" direction="ltr">
              {state.co2PressurePct}%
            </text>
          </g>

          {/* Right Side Pouring Status */}
          <g>
            <rect x="520" y="82" width="136" height="148" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
            <text x="588" y="106" fontSize="12" fontWeight="800" fill="#0f172a" textAnchor="middle">
              {isAr ? 'محتويات القمع' : 'Funnel Load'}
            </text>
            <text x="588" y="136" fontSize="12" fontWeight="700" fill="#334155" textAnchor="middle" direction="ltr">
              {`${getSolventFormula(state.caseConfig.solvent)}: ${state.organicAddedMl} mL`}
            </text>
            <text x="588" y="160" fontSize="12" fontWeight="700" fill="#0369a1" textAnchor="middle" direction="ltr">
              {`NaHCO₃: ${state.nahco3AddedMl} mL`}
            </text>
            <text x="588" y="184" fontSize="12" fontWeight="700" fill="#047857" textAnchor="middle" direction="ltr">
              {`Brine: ${state.brineAddedMl} mL`}
            </text>
            <text x="588" y="210" fontSize="12" fontWeight="700" fill="#7c2d12" textAnchor="middle" direction="ltr">
              {`Shakes: ${state.totalShakes}`}
            </text>
          </g>

          {/* Water-drop test badge */}
          {state.waterDropTestDone && (
            <text x="330" y="378" fontSize="12.5" fontWeight="800" fill="#38bdf8" textAnchor="middle">
              {state.waterDropSank
                ? isAr ? 'اختبار الماء: القطرة غاصت للطبقة السفلى' : 'Water drop: SANK to bottom layer'
                : isAr ? 'اختبار الماء: القطرة اندمجت بالطبقة العليا' : 'Water drop: STAYED in top layer'}
            </text>
          )}
        </svg>

        {/* Tactile Hold-to-Pour Bottle Shelf & Sep Funnel Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onPointerDown={() => startHoldPour('organic')}
            onPointerUp={stopHoldPour}
            onPointerLeave={stopHoldPour}
            onPointerCancel={stopHoldPour}
            className={`rounded-xl border-2 p-2.5 text-xs font-extrabold transition cursor-pointer ${
              activePourBottle === 'organic' ? 'border-amber-500 bg-amber-100 scale-[0.98]' : 'border-amber-300 bg-amber-50 hover:bg-amber-100'
            } text-amber-950`}
          >
            <Droplets className="w-4 h-4 mx-auto mb-1 text-amber-600" />
            {isAr ? 'اسكب باستمرار: ' : 'Hold Pour: '}
            <ChemText>{getSolventFormula(state.caseConfig.solvent)}</ChemText>
          </button>

          <button
            type="button"
            onPointerDown={() => startHoldPour('nahco3')}
            onPointerUp={stopHoldPour}
            onPointerLeave={stopHoldPour}
            onPointerCancel={stopHoldPour}
            className={`rounded-xl border-2 p-2.5 text-xs font-extrabold transition cursor-pointer ${
              activePourBottle === 'nahco3' ? 'border-sky-500 bg-sky-100 scale-[0.98]' : 'border-sky-300 bg-sky-50 hover:bg-sky-100'
            } text-sky-950`}
          >
            <Droplets className="w-4 h-4 mx-auto mb-1 text-sky-600" />
            {isAr ? 'اسكب: ' : 'Hold: '}
            <ChemText>5.0% w/v NaHCO₃</ChemText>
          </button>

          <button
            type="button"
            onPointerDown={() => startHoldPour('brine')}
            onPointerUp={stopHoldPour}
            onPointerLeave={stopHoldPour}
            onPointerCancel={stopHoldPour}
            className={`rounded-xl border-2 p-2.5 text-xs font-extrabold transition cursor-pointer ${
              state.emulsionActive ? 'border-emerald-500 bg-emerald-100 ring-2 ring-emerald-400' : 'border-emerald-300 bg-emerald-50'
            } text-emerald-950`}
          >
            <Droplets className="w-4 h-4 mx-auto mb-1 text-emerald-600" />
            <ChemText>Brine (NaCl)</ChemText>
          </button>

          <button
            type="button"
            onClick={handleWaterDropTest}
            className="rounded-xl border-2 border-indigo-300 bg-indigo-50 hover:bg-indigo-100 p-2.5 text-xs font-extrabold text-indigo-950 cursor-pointer"
          >
            <FlaskConical className="w-4 h-4 mx-auto mb-1 text-indigo-600" />
            {isAr ? 'اختبار قطرة الماء' : 'Water-Drop Test'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={handleShakeFunnel}
            className="rounded-xl bg-slate-800 hover:bg-slate-700 text-white p-2.5 text-xs font-extrabold cursor-pointer"
          >
            {isAr ? `رجّ القمع (${state.unventedShakes}/${CO2_BLOWOUT_THRESHOLD})` : `Shake (${state.unventedShakes}/${CO2_BLOWOUT_THRESHOLD})`}
          </button>
          <button
            type="button"
            onClick={handleVentFunnel}
            className="rounded-xl bg-sky-600 hover:bg-sky-500 text-white p-2.5 text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1"
          >
            <Wind className="w-3.5 h-3.5" />
            {isAr ? 'تنفيس CO₂' : 'Vent CO₂'}
          </button>
          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, stopperInserted: !prev.stopperInserted }))}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 p-2.5 text-xs font-extrabold cursor-pointer"
          >
            {state.stopperInserted
              ? isAr ? 'إزالة السدادة العلوية' : 'Remove Stopper'
              : isAr ? 'تركيب السدادة العلوية' : 'Insert Stopper'}
          </button>
          <button
            type="button"
            onClick={handleDrainBottomStep}
            className="rounded-xl bg-amber-600 hover:bg-amber-500 text-white p-2.5 text-xs font-extrabold cursor-pointer"
          >
            {isAr ? `تصريف السفلى (${state.drainedBottomMl} mL)` : `Drain Bottom (${state.drainedBottomMl} mL)`}
          </button>
        </div>

        {/* Layer selection for Stage 4 */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-slate-800">
            {renderChemBidi(
              isAr
                ? 'أي طبقة تحتوي على البنزوات المائي لنقلها إلى مرحلة التحميض (المرحلة 4)؟'
                : 'Which layer holds aqueous benzoate to carry into acidification (Stage 4)?',
              isAr
            )}
          </p>
          <div className="flex gap-2 shrink-0">
            {(['top', 'bottom'] as LayerPosition[]).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => handleSelectCollectedLayer(pos)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 cursor-pointer transition ${
                  state.collectedLayerChoice === pos
                    ? 'bg-sky-600 border-sky-700 text-white'
                    : 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100'
                }`}
              >
                {pos === 'top' ? (isAr ? 'الطبقة العليا' : 'TOP Layer') : (isAr ? 'الطبقة السفلية' : 'BOTTOM Layer')}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderStage4AcidAndBalance = () => {
    const precipOpacity = Math.min(0.85, state.precipitateFraction * 0.85);
    return (
      <div className="space-y-4">
        {/* Part 4A: VERBATIM Standard B MagneticStirrerBeakerSvg */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr ? '4أ. التحميض والترسيب البلوري' : '4A. Acidification & Crystallization'}
            </h3>
            <span
              dir="ltr"
              className={`px-2.5 py-1 rounded-lg font-lab-mono text-xs font-extrabold border ${
                state.acidificationPh <= OPTIMAL_ACID_PH
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              {`pH ${state.acidificationPh.toFixed(2)} • ${Math.round(state.precipitateFraction * 100)}% solid`}
            </span>
          </div>

          <svg
            viewBox="0 0 600 320"
            preserveAspectRatio="xMidYMid meet"
            className="w-full min-h-[290px] sm:min-h-[320px] rounded-2xl border border-slate-300 bg-gradient-to-b from-slate-100 to-slate-200 select-none touch-pan-y"
          >
            <rect x="0" y="274" width="600" height="46" fill="#334155" />

            {/* VERBATIM Standard B MagneticStirrerBeakerSvg (DO NOT REPLACE!) */}
            <MagneticStirrerBeakerSvg
              cx={260}
              plateTopY={198}
              beakerWidth={136}
              beakerHeight={132}
              vesselShape="beaker"
              volumeMl={Math.min(250, 90 + state.hclVolumeMl * 3)}
              maxVolumeMl={250}
              rpm={state.stirRpm}
              maxRpm={600}
              minSpinRpm={90}
              homogeneityPct={Math.round(state.stirHomogeneityPct)}
              hasStirBar={state.stirBarAdded}
              swirlPhase={swirlPhase}
              liquidColor="#e0f2fe"
              liquidOpacity={0.78}
              cloudOpacity={precipOpacity}
              showElectrode
              electrodeDocked={state.electrodeDocked}
              electrodeBulbColor={state.acidificationPh <= OPTIMAL_ACID_PH ? '#ef4444' : '#38bdf8'}
              isAr={isAr}
              highlightRpmKnob={showCue && state.mode === 'training' && state.stirRpm < 150}
              knobDragging={draggingStirDial}
              onKnobPointerDown={(e) => {
                setDraggingStirDial(true);
                safeSetPointerCapture(e.currentTarget, e.pointerId);
                handleStirKnobPointer(e);
              }}
              onKnobPointerMove={(e) => {
                if (draggingStirDial) handleStirKnobPointer(e);
              }}
              onKnobPointerUp={(e) => {
                setDraggingStirDial(false);
                safeReleasePointerCapture(e.currentTarget, e.pointerId);
              }}
              onElectrodePointerDown={() =>
                setState((prev) => ({ ...prev, electrodeDocked: !prev.electrodeDocked }))
              }
            >
              {/* Precipitated white Benzoic acid crystals inside the swirling liquid */}
              {state.precipitateFraction > 0.15 &&
                Array.from({ length: Math.round(state.precipitateFraction * 22) }).map((_, idx) => {
                  const angle = swirlPhase + idx * 0.9;
                  const rx = Math.cos(angle) * (14 + (idx % 5) * 9);
                  const cy = 148 + (idx % 6) * 7;
                  return (
                    <circle
                      key={idx}
                      cx={260 + rx}
                      cy={cy}
                      r="2.4"
                      fill="#ffffff"
                      stroke="#cbd5e1"
                      strokeWidth="0.6"
                      pointerEvents="none"
                    />
                  );
                })}
              {/* Pouring stream while holding 2.0 M HCl bottle */}
              {activePourBottle === 'hcl' && (
                <line x1="295" y1="30" x2="295" y2="112" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
              )}
            </MagneticStirrerBeakerSvg>

            {/* Right-side readout */}
            <g>
              <rect x="420" y="54" width="154" height="160" rx="14" fill="#0f172a" stroke="#334155" strokeWidth="2" />
              <text x="497" y="80" fontSize="12" fontWeight="700" fill="#94a3b8" textAnchor="middle" direction="ltr">
                pH METER
              </text>
              <text
                x="497"
                y="116"
                fontSize="24"
                fontWeight="900"
                fill={state.acidificationPh <= OPTIMAL_ACID_PH ? '#34d399' : '#38bdf8'}
                textAnchor="middle"
                direction="ltr"
              >
                {state.acidificationPh.toFixed(2)}
              </text>
              <text x="497" y="142" fontSize="12" fontWeight="700" fill="#cbd5e1" textAnchor="middle" direction="ltr">
                {`2.0 M HCl: ${state.hclVolumeMl.toFixed(1)} mL`}
              </text>
              {state.mode === 'training' && (
                <text x="497" y="170" fontSize="12" fontWeight="700" fill="#fbbf24" textAnchor="middle" direction="ltr">
                  {`Target: pH ≤ ${OPTIMAL_ACID_PH}`}
                </text>
              )}
              <text x="497" y="196" fontSize="12" fontWeight="700" fill="#f8fafc" textAnchor="middle">
                {state.acidificationPh < BENZOIC_ACID_PKA
                  ? isAr ? 'بلورات بيضاء!' : 'Crystals!'
                  : isAr ? 'ذائب (بنزوات)' : 'Dissolved'}
              </text>
            </g>
          </svg>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, stirBarAdded: true, stirRpm: Math.max(prev.stirRpm, 280) }))}
              className="rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 p-2 text-xs font-extrabold text-slate-900 cursor-pointer"
            >
              {state.stirBarAdded ? (isAr ? '✓ قضيب مغناطيسي' : '✓ Stir Bar') : (isAr ? 'أضف قضيب التحريك' : 'Drop Stir Bar')}
            </button>
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, electrodeDocked: !prev.electrodeDocked }))}
              className="rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 p-2 text-xs font-extrabold text-sky-900 cursor-pointer"
            >
              {state.electrodeDocked ? (isAr ? '✓ قطب pH مغمور' : '✓ pH Docked') : (isAr ? 'اغمر قطب pH' : 'Dock pH Probe')}
            </button>
            <button
              type="button"
              onPointerDown={() => startHoldPour('hcl')}
              onPointerUp={stopHoldPour}
              onPointerLeave={stopHoldPour}
              onPointerCancel={stopHoldPour}
              className={`rounded-xl border-2 p-2 text-xs font-extrabold cursor-pointer ${
                activePourBottle === 'hcl' ? 'border-indigo-600 bg-indigo-200' : 'border-indigo-400 bg-indigo-50 hover:bg-indigo-100'
              } text-indigo-950`}
            >
              {isAr ? 'اسكب ' : 'Hold '}
              <ChemText>2.0 M HCl</ChemText>
            </button>
          </div>
        </div>

        {/* Part 4B: Mandatory Standard A — AnalyticalBalanceKit */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-sky-600" />
              {isAr ? '4ب. الميزان التحليلي (Standard A)' : '4B. Analytical Balance (Standard A)'}
            </h3>
            <div className="flex gap-1.5">
              {([
                { id: 'na2so4' as const, label: isAr ? '1. Na₂SO₄ لامائي' : '1. Na₂SO₄ Dry' },
                { id: 'benzoic' as const, label: isAr ? '2. البنزويك الجاف' : '2. Dried Solid' },
              ]).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, balanceTarget: t.id }))}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                    activeBalanceTarget === t.id
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-300 text-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-center">
            <div className="relative rounded-2xl border-2 border-slate-200 bg-gradient-to-b from-slate-50 to-slate-100 p-3 flex flex-col items-center gap-2 min-h-[210px] justify-end overflow-hidden">
              <canvas
                ref={powderCanvasRef}
                width={180}
                height={110}
                className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2"
              />
              <StainlessSpatulaGraphic loaded={isSpatulaPouring} compact />
              <div
                draggable={balanceBoatG > 0.05}
                onDragStart={() => setBoatDraggingToFlask(true)}
                onDragEnd={() => {
                  setBoatDraggingToFlask(false);
                  handleTransferWeighBoat();
                }}
                className={balanceBoatG > 0.05 ? 'cursor-grab active:cursor-grabbing' : ''}
              >
                <WeighBoatGraphic
                  label={activeBalanceTarget === 'na2so4' ? 'Na₂SO₄' : 'C₆H₅COOH'}
                  moundRatio={
                    activeBalanceTarget === 'na2so4'
                      ? balanceBoatG / 3.0
                      : balanceBoatG / Math.max(1, trueRecoveredG)
                  }
                  highlightReady={balanceBoatG > 0.5}
                  compact
                />
              </div>
              <AnalyticalBalanceChassis
                chassisLabel="ANALYTICAL • 0.001 g"
                primaryReadout={`${displayedBalanceG.toFixed(3)} g`}
                secondaryReadout={
                  activeBalanceTarget === 'na2so4'
                    ? state.mode === 'training'
                      ? `Target ~${TARGET_NA2SO4_G.toFixed(1)} g`
                      : balanceTared ? 'TARE OK' : 'NO TARE'
                    : balanceTared ? 'TARE OK' : 'NO TARE'
                }
                toneClass={balanceTared ? 'text-emerald-400' : 'text-amber-300'}
                tared={balanceTared}
                onTare={handleBalanceTare}
                compact
              />
            </div>

            {/* Destination drying / recording flask + spatula controls */}
            <div className="flex flex-col gap-2 w-full sm:w-52">
              <div
                ref={flaskDropRef}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleTransferWeighBoat}
                onClick={handleTransferWeighBoat}
                className={`rounded-2xl border-2 border-dashed p-3 text-center cursor-pointer transition ${
                  boatDraggingToFlask || balanceBoatG > 0.5
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-300 bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <FlaskConical className="w-7 h-7 mx-auto mb-1 text-sky-600" />
                <p className="text-xs font-extrabold text-slate-900">
                  {activeBalanceTarget === 'na2so4'
                    ? isAr ? 'اسحب القارب للدورق العضوي' : 'Drop Boat → Organic Flask'
                    : isAr ? 'اسحب لتسجيل الوزن النهائي' : 'Drop → Record Final Mass'}
                </p>
                {activeBalanceTarget === 'na2so4' && (
                  <p className="text-[11px] font-bold text-slate-600 mt-1" dir="ltr">
                    {`Clarity: ${dryingClarityPct}%`}
                  </p>
                )}
                {activeBalanceTarget === 'benzoic' && state.recoveryTransferred && (
                  <p className="text-[11px] font-bold text-emerald-700 mt-1" dir="ltr">
                    {`Recorded: ${state.recoveryMeasuredG.toFixed(2)} g`}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSpatulaDose(SPATULA_COARSE_STEP_G)}
                  className="rounded-lg bg-slate-800 hover:bg-slate-700 text-white py-2 text-[11px] font-extrabold cursor-pointer"
                >
                  {isAr ? '+غرف' : '+Scoop'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSpatulaDose(SPATULA_FINE_STEP_G)}
                  className="rounded-lg bg-sky-600 hover:bg-sky-500 text-white py-2 text-[11px] font-extrabold cursor-pointer"
                >
                  {isAr ? '+دقيق' : '+Fine'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSpatulaDose(-SPATULA_FINE_STEP_G)}
                  className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 py-2 text-[11px] font-extrabold cursor-pointer"
                >
                  {isAr ? '−إرجاع' : '−Back'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderStage5CalcAndReport = () => {
    const c = state.caseConfig;
    const calc = evaluation.calculations;

    return (
      <div className="space-y-4">
        {/* Generic KD Multi-Extraction Comparison Chart (zero Exam leaks!) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr ? 'كفاءة الاستخلاص المتعدد مقابل المفرد (مثال مرجعي عام)' : 'Multi-Step vs. Single Extraction (Generic Example)'}
            </h3>
            <span dir="ltr" className="text-[11px] font-lab-mono font-bold text-slate-500">
              q₀=10 g • V_aq=100 mL • K_D=4.0
            </span>
          </div>
          <div className="space-y-2">
            {genericKdChart.map((row) => (
              <div key={row.n} className="grid grid-cols-[88px_1fr_64px] gap-2 items-center text-xs">
                <span dir="ltr" className="font-lab-mono font-bold text-slate-700">{row.label}</span>
                <div className="h-5 rounded-lg bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-lg ${row.n === 3 ? 'bg-emerald-500' : row.n === 2 ? 'bg-sky-500' : 'bg-slate-400'}`}
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900 text-end">
                  {row.pct.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Quantitative Calculation Inputs */}
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">
            {isAr ? 'البيانات الكمية المطلوبة للتقرير' : 'Required Report Calculations'}
          </h3>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs font-semibold text-slate-700 flex flex-wrap gap-3" dir="ltr">
            <span>{`Solvent: ${getSolventFormula(c.solvent)}`}</span>
            <span>{`m_initial: ${c.initialBenzoicMassG.toFixed(2)} g`}</span>
            <span>{`m_measured: ${calc.measuredRecoveredG.toFixed(2)} g`}</span>
            <span>{`q₀=${c.extractionQ0G}g, K_D=${c.extractionKd}, V_aq=${c.extractionVaqMl}mL, ${c.extractionSteps}×${c.extractionVorgStepMl}mL`}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs font-extrabold text-slate-800 block">
                {renderChemBidi(isAr ? 'نسبة الاسترداد % Recovery' : '% Recovery', isAr)}
              </span>
              <input
                type="number"
                step="0.1"
                dir="ltr"
                value={state.answerRecoveryPct}
                onChange={(e) => setState((prev) => ({ ...prev, answerRecoveryPct: e.target.value }))}
                placeholder="e.g. 86.0"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-lab-mono font-bold text-slate-900"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-extrabold text-slate-800 block">
                {renderChemBidi(isAr ? 'الكتلة المتبقية في الطور المائي q_n (g)' : 'Remaining aqueous mass q_n (g)', isAr)}
              </span>
              <input
                type="number"
                step="0.01"
                dir="ltr"
                value={state.answerQnRemaining}
                onChange={(e) => setState((prev) => ({ ...prev, answerQnRemaining: e.target.value }))}
                placeholder="e.g. 1.11"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-lab-mono font-bold text-slate-900"
              />
            </label>

            <div className="space-y-1">
              <span className="text-xs font-extrabold text-slate-800 block">
                {renderChemBidi(
                  isAr ? `موضع الطبقة المائية مع ${getSolventFormula(c.solvent)}` : `Aqueous layer position with ${getSolventFormula(c.solvent)}`,
                  isAr
                )}
              </span>
              <div className="flex gap-2">
                {(['top', 'bottom'] as LayerPosition[]).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, answerAqueousLayer: pos }))}
                    className={`flex-1 py-2 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                      state.answerAqueousLayer === pos
                        ? 'bg-sky-600 border-sky-700 text-white'
                        : 'bg-slate-50 border-slate-300 text-slate-800'
                    }`}
                  >
                    {pos === 'top' ? (isAr ? 'أعلى' : 'TOP') : (isAr ? 'أسفل' : 'BOTTOM')}
                  </button>
                ))}
              </div>
            </div>

            <label className="space-y-1">
              <span className="text-xs font-extrabold text-slate-800 block">
                {renderChemBidi(isAr ? 'أقصى نقاوة للأزيوتروب (% w/w)' : 'Azeotrope purity limit (% w/w)', isAr)}
              </span>
              <input
                type="number"
                step="0.1"
                dir="ltr"
                value={state.answerAzeotropePct}
                onChange={(e) => setState((prev) => ({ ...prev, answerAzeotropePct: e.target.value }))}
                placeholder="e.g. 95.6"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-lab-mono font-bold text-slate-900"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleSubmitReport}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              {state.submitted
                ? isAr ? 'تحديث التقييم' : 'Re-Evaluate'
                : isAr ? 'اعتماد التقرير النهائي' : 'Submit Final Report'}
            </button>
            <button
              type="button"
              onClick={handleNewRandomCase}
              className="px-4 py-2.5 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-extrabold cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {isAr ? 'جرّب تحدياً جديداً (عشوائي)' : 'Try Random Challenge'}
            </button>
          </div>
        </section>

        {/* Evaluation Hero Card & Error Autopsy */}
        {state.submitted && (
          <section className="rounded-2xl border-2 border-slate-200 bg-white p-4 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-16 h-16 rounded-full border-4 flex flex-col items-center justify-center font-lab-mono font-black ${
                    evaluation.passed ? 'border-emerald-500 text-emerald-700 bg-emerald-50' : 'border-rose-500 text-rose-700 bg-rose-50'
                  }`}
                >
                  <span className="text-lg leading-none">{evaluation.totalScore}</span>
                  <span className="text-[10px]">/100</span>
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-slate-900">
                    {evaluation.passed
                      ? isAr ? 'نجاح متميّز في التقطير والاستخلاص' : 'Passed Distillation & LLE'
                      : isAr ? 'يحتاج مراجعة الأخطاء المخبرية' : 'Needs Review of Lab Errors'}
                  </h4>
                  <p className="text-xs font-bold text-amber-600 flex items-center gap-1 mt-0.5">
                    <Award className="w-3.5 h-3.5" />
                    <ChemText>{`+${evaluation.xpEarned} XP`}</ChemText>
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1.5 w-full sm:w-auto">
                {[20, 20, 25, 20, 15].map((maxPts, idx) => (
                  <div key={idx} className="rounded-xl bg-slate-50 border border-slate-200 px-2 py-1.5 text-center">
                    <div className="text-[10px] font-bold text-slate-500">S{idx + 1}</div>
                    <div className="text-xs font-lab-mono font-extrabold text-slate-900" dir="ltr">
                      {evaluation.stageScores[idx]}/{maxPts}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Error Autopsy */}
            {evaluation.mistakes.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-xs font-extrabold text-rose-800 flex items-center gap-1">
                  <AlertTriangle className="w-4 h-4" />
                  {isAr ? 'تشريح الأخطاء' : 'Error Autopsy'}
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {evaluation.mistakes.map((m) => (
                    <div key={m.id} className="rounded-xl border border-rose-200 bg-rose-50/70 p-2.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-rose-950">
                        <span>{isAr ? m.title.ar : m.title.en}</span>
                        <ChemText className="text-rose-700 shrink-0">{`−${m.penalty}`}</ChemText>
                      </div>
                      <p className="text-[11px] font-semibold text-rose-900/90 leading-snug">
                        {renderChemBidi(isAr ? m.detail.ar : m.detail.en, isAr)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Verified Strengths */}
            {evaluation.strengths.length > 0 && (
              <div className="space-y-1.5">
                <h5 className="text-xs font-extrabold text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  {isAr ? 'نقاط القوة المتحققة' : 'Verified Strengths'}
                </h5>
                <div className="flex flex-wrap gap-1.5">
                  {evaluation.strengths.map((s) => (
                    <span key={s.id} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
                      {renderChemBidi(isAr ? s.title.ar : s.title.en, isAr)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Transparent Reference Derivation */}
            <div className="rounded-xl bg-slate-900 text-slate-100 p-3 text-xs font-lab-mono space-y-1" dir="ltr">
              <div>{`% Recovery = (${calc.trueRecoveredG.toFixed(2)} / ${c.initialBenzoicMassG.toFixed(2)}) × 100 = ${calc.trueRecoveryPct.toFixed(1)}%`}</div>
              <div>{`q_n = ${c.extractionQ0G} × [${c.extractionVaqMl} / (${c.extractionVaqMl} + ${c.extractionKd}×${c.extractionVorgStepMl})]^${c.extractionSteps} = ${calc.expectedQnG.toFixed(2)} g (${calc.expectedExtractedPct.toFixed(1)}% extracted)`}</div>
              <div>{`Aqueous layer: ${calc.expectedAqueousLayer.toUpperCase()} | Azeotrope limit: ~${AZEOTROPE_WT_PCT}% w/w (1 atm)`}</div>
            </div>
          </section>
        )}

        {/* Photorealistic AI-labeled Reality Bridge (strictly locked in Exam until Submit) */}
        <RealityBridgeViewer
          isAr={isAr}
          mode={state.mode}
          submitted={state.submitted}
          subtitle={
            isAr
              ? 'مقارنة مرجعية بأسلوب تصوير مخبري واقعي للتركيب الفعلي'
              : 'Photorealistic illustrative lab photography reference'
          }
        >
          <RealityBridgeImageSlot
            credit={{ ...REALITY_CREDITS['distillation-setup'], path: distillationSetupImg }}
            isAr={isAr}
            alt="Fractional distillation apparatus with Vigreux column"
            heading={
              isAr
                ? 'منظومة التقطير التجزيئي بعمود Vigreux'
                : 'Vigreux Fractional Distillation Setup'
            }
            fallbackSvg={<DistillationFallbackSvg />}
          />
          <RealityBridgeImageSlot
            credit={{ ...REALITY_CREDITS['lle-sep-funnel'], path: lleSepFunnelImg }}
            isAr={isAr}
            alt="Separatory funnel showing two liquid layers"
            heading={
              isAr
                ? 'قمع الفصل وحدود الطبقات غير الممتزجة'
                : 'Separatory Funnel & Layer Boundary'
            }
            fallbackSvg={<SepFunnelFallbackSvg />}
          />
        </RealityBridgeViewer>
      </div>
    );
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="min-h-[100dvh] bg-slate-100 text-slate-900 flex flex-col">
      {/* Shared Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label={isAr ? 'رجوع' : 'Back'}
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
              {isAr ? 'التقطير التجزيئي والاستخلاص السائل-السائل' : 'Fractional Distillation & LLE'}
            </h1>
            <p className="text-[10.5px] font-bold text-slate-500 truncate" dir="ltr">
              Ethanol/H₂O • Benzoic Acid • {getSolventFormula(state.caseConfig.solvent)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Training / Exam Switcher */}
          <div className="rounded-xl bg-slate-100 border border-slate-200 p-0.5 flex text-[11px] font-extrabold">
            <button
              type="button"
              onClick={() => handleSwitchMode('training')}
              className={`px-2 py-1 rounded-lg cursor-pointer transition ${
                state.mode === 'training' ? 'bg-sky-600 text-white' : 'text-slate-600'
              }`}
            >
              {isAr ? 'تدريب' : 'Train'}
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('exam')}
              className={`px-2 py-1 rounded-lg cursor-pointer transition ${
                state.mode === 'exam' ? 'bg-amber-500 text-slate-950' : 'text-slate-600'
              }`}
            >
              {isAr ? 'امتحان' : 'Exam'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCalcOpen((v) => !v)}
            className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer"
            aria-label={isAr ? 'الحاسبة العلمية' : 'Calculator'}
          >
            <Calculator className="w-4 h-4 text-slate-700" />
          </button>

          <button
            type="button"
            onClick={() => setPadOpen(true)}
            className="h-9 px-2.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">LabPad</span>
          </button>

          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer"
              aria-label="Audio"
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-slate-700" />}
            </button>
          )}
        </div>
      </header>

      {/* Unclipped 5-Tab Stage Dock (fits 390px cleanly) */}
      <nav className="bg-white border-b border-slate-200 px-1.5 sm:px-4 py-1.5">
        <div className="grid grid-cols-5 gap-1 max-w-5xl mx-auto">
          {STAGE_TABS.map((tab) => {
            const active = state.stage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setState((prev) => ({ ...prev, stage: tab.id }))}
                className={`py-2 px-0.5 rounded-xl text-[10.5px] sm:text-xs font-extrabold transition cursor-pointer whitespace-nowrap truncate ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {isAr ? tab.ar : tab.en}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Naturally Scrolling Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-2.5 sm:px-4 py-3 space-y-3 pb-10">
        <LabInstructionBanner
          mode={state.mode}
          isAr={isAr}
          instruction={renderChemBidi(bannerInstruction, isAr)}
          statusPill={bannerStatus}
          onShowMe={state.mode === 'training' ? () => setShowCue((v) => !v) : undefined}
        />

        {toast && (
          <div
            className={`rounded-xl border px-3 py-2 text-xs font-extrabold ${
              toast.tone === 'rose'
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : toast.tone === 'amber'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : toast.tone === 'emerald'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-sky-50 border-sky-300 text-sky-900'
            }`}
          >
            {renderChemBidi(toast.text, isAr)}
          </div>
        )}

        {/* Stage 1: Assembly */}
        {state.stage === 1 && (
          <div className="space-y-3">
            {renderSetupAndDistillSvg('setup')}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Vigreux vs Simple toggle (Training Mode only) */}
              {state.mode === 'training' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800">
                    {isAr ? 'نوع التقطير:' : 'Column Type:'}
                  </span>
                  <div className="flex gap-1.5">
                    {(['vigreux', 'simple'] as const).map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setState((prev) => ({ ...prev, columnType: col, columnAttached: true }))}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer ${
                          state.columnType === col
                            ? 'bg-sky-600 border-sky-700 text-white'
                            : 'bg-slate-50 border-slate-300 text-slate-700'
                        }`}
                      >
                        {col === 'vigreux' ? (isAr ? 'تجزئة (Vigreux)' : 'Vigreux') : (isAr ? 'بسيط' : 'Simple')}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-slate-800">
                  {isAr ? 'صمام تنفيس محوّل الاستقبال:' : 'Adapter Vent Stopper:'}
                </span>
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, ventOpen: !prev.ventOpen }))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer ${
                    state.ventOpen
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-rose-600 border-rose-700 text-white'
                  }`}
                >
                  {state.ventOpen ? (isAr ? 'مفتوح (آمن)' : 'OPEN (Safe)') : (isAr ? 'مغلق (خطر!)' : 'CLOSED (Hazard!)')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stage 2: Live Distillation Run */}
        {state.stage === 2 && (
          <div className="space-y-3">
            {renderSetupAndDistillSvg('distill')}

            <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3">
              {/* Rotary Heating Mantle Dial (NO HTML range slider!) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-3 flex flex-col items-center gap-2">
                <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                  <Flame className="w-4 h-4 text-orange-500" />
                  {isAr ? 'قرص تسخين الوشاح' : 'Heating Mantle Dial'}
                </div>
                <svg
                  viewBox="0 0 110 110"
                  className="w-24 h-24 cursor-pointer select-none"
                  style={{ touchAction: 'none' }}
                  onPointerDown={(e) => {
                    setDraggingMantleDial(true);
                    safeSetPointerCapture(e.currentTarget, e.pointerId);
                    updateMantleDialFromPointer(e.clientX, e.clientY, e.currentTarget);
                  }}
                  onPointerMove={(e) => {
                    if (draggingMantleDial) updateMantleDialFromPointer(e.clientX, e.clientY, e.currentTarget);
                  }}
                  onPointerUp={(e) => {
                    setDraggingMantleDial(false);
                    safeReleasePointerCapture(e.currentTarget, e.pointerId);
                  }}
                >
                  <circle cx="55" cy="55" r="46" fill="#0f172a" stroke="#334155" strokeWidth="4" />
                  <circle cx="55" cy="55" r="34" fill="#1e293b" stroke={state.mantleTempSetting >= 25 ? '#f97316' : '#38bdf8'} strokeWidth="2.5" />
                  <line
                    x1="55"
                    y1="55"
                    x2="55"
                    y2="25"
                    stroke="#fb923c"
                    strokeWidth="4"
                    strokeLinecap="round"
                    transform={`rotate(${-135 + state.mantleTempSetting * 2.7} 55 55)`}
                  />
                  <text x="55" y="60" fontSize="13" fontWeight="800" fill="#f8fafc" textAnchor="middle" direction="ltr">
                    {state.mantleTempSetting}%
                  </text>
                </svg>

                <div className="flex gap-1.5 w-full">
                  <button
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, distilling: !prev.distilling, mantleTempSetting: Math.max(prev.mantleTempSetting, 62) }))}
                    className={`flex-1 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer flex items-center justify-center gap-1 ${
                      state.distilling ? 'bg-amber-600' : 'bg-emerald-600'
                    }`}
                  >
                    {state.distilling ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {state.distilling ? (isAr ? 'إيقاف' : 'Pause') : (isAr ? 'تشغيل' : 'Heat')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, speedMultiplier: prev.speedMultiplier === 1 ? 5 : 1 }))}
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-lab-mono font-extrabold text-slate-900 cursor-pointer"
                    dir="ltr"
                  >
                    {state.speedMultiplier}×
                  </button>
                </div>

                {/* Receiving Flask Swap */}
                <div className="grid grid-cols-3 gap-1 w-full">
                  {([
                    { id: 'ethanol' as ReceivingFlaskSlot, ar: 'إيثانول', en: 'EtOH' },
                    { id: 'transition' as ReceivingFlaskSlot, ar: 'انتقالي', en: 'Trans' },
                    { id: 'water' as ReceivingFlaskSlot, ar: 'ماء', en: 'H₂O' },
                  ]).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setState((prev) => ({ ...prev, activeReceivingFlask: f.id }))}
                      className={`py-1.5 rounded-lg text-[10.5px] font-extrabold border cursor-pointer ${
                        state.activeReceivingFlask === f.id
                          ? 'bg-sky-600 border-sky-700 text-white'
                          : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      {isAr ? f.ar : f.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live T vs V Curve */}
              <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-1 text-xs font-extrabold">
                  <span className="text-slate-900">
                    {isAr ? 'منحنى التقطير الحي T (°C) مقابل V' : 'Live Distillation Curve T (°C) vs V'}
                  </span>
                  <span dir="ltr" className={`font-lab-mono ${heelMl < DRYNESS_THRESHOLD_ML ? 'text-rose-600' : 'text-slate-600'}`}>
                    {`Heel: ${heelMl.toFixed(1)} mL`}
                  </span>
                </div>
                {renderDistillationChart()}
              </div>
            </div>
          </div>
        )}

        {/* Stage 3: Liquid-Liquid Extraction */}
        {state.stage === 3 && renderSepFunnelStage()}

        {/* Stage 4: Acidification + Standard A Balance */}
        {state.stage === 4 && renderStage4AcidAndBalance()}

        {/* Stage 5: Calculations + Report + Reality Bridge */}
        {state.stage === 5 && renderStage5CalcAndReport()}

        {/* Subtle Reset Trigger */}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={() => {
              stopHoldPour();
              setState(createInitialDistillationLleState(state.mode, state.caseConfig));
            }}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isAr ? 'إعادة ضبط المحاولة الحالية' : 'Reset Current Run'}
          </button>
        </div>
      </main>

      <LabCalculatorDrawer open={calcOpen} onClose={() => setCalcOpen(false)} />
      <UnifiedLabPadModal
        open={padOpen}
        labId="distillation-lle"
        mode={state.mode === 'exam' ? 'realistic' : 'guided'}
        onClose={() => setPadOpen(false)}
      />
    </div>
  );
}

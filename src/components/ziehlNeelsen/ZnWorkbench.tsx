import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Microscope } from 'lucide-react';
import {
  ZN_SPECIMENS,
  ZN_XP_REWARD,
  ZnAfbResult,
  ZnEvaluationResult,
  ZnState,
  ZnWhoGrade,
  adjustZnFineFocus,
  applyZnAcidAlcohol,
  applyZnCarbolFuchsin,
  applyZnImmersionOil,
  applyZnMethyleneBlue,
  applyZnWaterRinse,
  createInitialZnState,
  dipZnLoopInSample,
  evaluateZiehlNeelsenRun,
  isZnScene1Complete,
  isZnScene2Complete,
  mountZnSlideOnStage,
  panZnMicroscopeField,
  parseZnSpecimenOverride,
  registerZnHeatFixPass,
  rubZnSmear,
  selectZnVerdict,
  tickZnFlameDwell,
  tickZnSteaming,
  toggleZnBurner,
} from '../../engine/ziehlNeelsenEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import { StudioTopBar } from '../studio/StudioTopBar';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { ZnLabPadModal } from './ZnLabPadModal';
import { ZnScene1SmearFix } from './ZnScene1SmearFix';
import { ZnScene2HotStaining } from './ZnScene2HotStaining';
import { ZnScene3Microscopy } from './ZnScene3Microscopy';

export interface ZnWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

interface ToastState {
  id: number;
  tone: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

function resolveSampleParam() {
  if (typeof window === 'undefined') return undefined;
  const param = new URLSearchParams(window.location.search).get('sample');
  return parseZnSpecimenOverride(param) ?? undefined;
}

/**
 * 3-Scene 100% Tactile Clinical Microbiology Simulation:
 * Ziehl-Neelsen Acid-Fast Staining (WHO / CLSI M48).
 */
export function ZnWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: ZnWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [state, setState] = useState<ZnState>(() =>
    createInitialZnState(resolveSampleParam())
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<ZnEvaluationResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const lastSoundRef = useRef(0);

  const specimen = ZN_SPECIMENS[state.specimenId];

  const showToast = useCallback((tone: ToastState['tone'], text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Welcome narration on launch & cleanup
  useEffect(() => {
    void narrateCue('welcome_ziehl_neelsen', lang);
    return () => {
      stopNarration();
      labAudio.stopFlameLoop();
    };
  }, [lang]);

  // History API integration for back gesture / overlays
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'zn_overlay'),
        ''
      );
      overlayHistoryDepthRef.current += 1;
    } catch {
      // Ignore restricted iframe history
    }
  }, []);

  const closeOverlayCleanly = useCallback((closeFn: () => void) => {
    closeFn();
    if (overlayHistoryDepthRef.current > 0) {
      overlayHistoryDepthRef.current -= 1;
      ignoringPopRef.current = true;
      try {
        window.history.back();
      } catch {
        ignoringPopRef.current = false;
      }
    }
  }, []);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      if (ignoringPopRef.current) {
        ignoringPopRef.current = false;
        return;
      }
      if (resultModalOpen) {
        overlayHistoryDepthRef.current = Math.max(0, overlayHistoryDepthRef.current - 1);
        setResultModalOpen(false);
        return;
      }
      if (labPadOpen) {
        overlayHistoryDepthRef.current = Math.max(0, overlayHistoryDepthRef.current - 1);
        setLabPadOpen(false);
        return;
      }
      if (!isLabCraftHistoryState(e.state) || e.state.route === 'dashboard') {
        onExit();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [labPadOpen, resultModalOpen, onExit]);

  // Milestone voice cues
  const prevS1DoneRef = useRef(false);
  const prevS2DoneRef = useRef(false);
  useEffect(() => {
    const s1Done = isZnScene1Complete(state);
    const s2Done = isZnScene2Complete(state);
    if (s1Done && !prevS1DoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_zn_fixed', lang);
    }
    if (s2Done && !prevS2DoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_zn_stained', lang);
    }
    prevS1DoneRef.current = s1Done;
    prevS2DoneRef.current = s2Done;
  }, [state, lang]);

  // ==================== SCENE 1 HANDLERS ====================
  const handleToggleBurner = useCallback(() => {
    setState((prev) => {
      const next = toggleZnBurner(prev);
      if (next.burnerOn) {
        labAudio.startFlameLoop();
      } else {
        labAudio.stopFlameLoop();
      }
      return next;
    });
  }, []);

  const handleDipLoop = useCallback(() => {
    setState((prev) => {
      const res = dipZnLoopInSample(prev);
      if (res.event === 'dipped') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          isAr
            ? 'تم التقاط عينة البلغم بالحلقة ✓ — افردها بحركة بيضاوية على الشريحة.'
            : 'Sputum collected on sterile loop ✓ — rub in an oval smear on the slide.'
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleRubSmear = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = rubZnSmear(prev, deltaPct);
        if (res.event === 'completed') {
          labAudio.playSuccess();
          showToast(
            'success',
            isAr
              ? 'اكتمل فرد المسحة البيضاوية ✓ — أشعل اللهب ومرّر الشريحة بالملقط 3 مرات.'
              : 'Oval smear complete ✓ — ignite burner and pass slide 3 times through flame.'
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleHeatFixPass = useCallback(() => {
    setState((prev) => {
      const res = registerZnHeatFixPass(prev);
      if (res.event === 'pass') {
        labAudio.playClick();
        showToast(
          'info',
          isAr
            ? `تمريرة تثبيت حراري ${res.state.fixPasses}/3 ✓`
            : `Heat fixation pass ${res.state.fixPasses}/3 ✓`
        );
      } else if (res.event === 'completed') {
        labAudio.stopFlameLoop();
        showToast(
          'success',
          isAr
            ? 'تم التثبيت الحراري 3/3 بنجاح ✓ — انتقل إلى التلوين الساخن.'
            : 'Heat fixation complete (3/3) ✓ — proceed to Hot Carbol Fuchsin Staining.'
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleFlameDwell = useCallback(
    (dtMs: number, stationaryInFlame: boolean) => {
      setState((prev) => {
        const res = tickZnFlameDwell(prev, dtMs, stationaryInFlame);
        if (res.scorched) {
          labAudio.playSizzle();
          showToast(
            'error',
            isAr
              ? 'تحذير: احتراق المسحة! حرّك الشريحة بسلاسة ولا تثبّتها فوق اللهب.'
              : 'Scorch warning! Keep the slide moving smoothly across the flame.'
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.stopFlameLoop();
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 2, burnerOn: false }));
  }, []);

  // ==================== SCENE 2 HANDLERS ====================
  const playSoftPourSound = useCallback(() => {
    const now = Date.now();
    if (now - lastSoundRef.current > 450) {
      lastSoundRef.current = now;
      labAudio.playLiquidDrop();
    }
  }, []);

  const handleApplyCarbol = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = applyZnCarbolFuchsin(prev, deltaPct);
        if (res.event === 'flooding') {
          playSoftPourSound();
        } else if (res.event === 'ready-to-steam') {
          labAudio.playSuccess();
          showToast(
            'success',
            isAr
              ? 'تم غمر الشريحة بكاربول فوكسين ✓ — حرّك اللهب اليدوي أسفل الشريحة للتبخير (60–70°م).'
              : 'Slide flooded with Carbol Fuchsin ✓ — sweep handheld flame gently underneath (60–70 °C).'
          );
        } else if (res.event === 'wrong-stage') {
          labAudio.playError();
          showToast(
            'warning',
            isAr
              ? 'تُستخدم صبغة كاربول فوكسين في مرحلة الغمر الأولي فقط.'
              : 'Carbol Fuchsin is applied during the primary flooding stage.'
          );
        }
        return res.state;
      });
    },
    [isAr, playSoftPourSound, showToast]
  );

  const handleTickSteam = useCallback(
    (dtMs: number, flameUnderSlide: boolean, isSweeping: boolean) => {
      setState((prev) => {
        const res = tickZnSteaming(prev, dtMs, flameUnderSlide, isSweeping);
        if (res.event === 'boiled') {
          labAudio.playSizzle();
          showToast(
            'error',
            isAr
              ? 'غليان الصبغة — ترسّب كاذب! أعد الغمر بكاربول فوكسين وحرّك اللهب ذهاباً وإياباً.'
              : 'Stain boiled dry — false precipitate! Re-flood with Carbol Fuchsin and keep flame sweeping.'
          );
        } else if (res.event === 'completed') {
          labAudio.playSuccess();
          showToast(
            'success',
            isAr
              ? 'اكتمل التبخير اللطيف 5 دقائق دون غليان ✓ — اشطف بالماء المقطر الآن.'
              : 'Gentle 5-min steaming complete ✓ — rinse excess stain with Distilled Water.'
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleApplyWater = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = applyZnWaterRinse(prev, deltaPct);
        if (res.event === 'rinsing') {
          playSoftPourSound();
        } else if (res.event === 'rinse1-done') {
          labAudio.playSuccess();
          showToast(
            'info',
            isAr
              ? 'تم الشطف الأول ✓ — اسحب الآن حمض–كحول 3% لمدة 15–30 ثانية.'
              : 'Rinse 1 complete ✓ — decolorize with 3% Acid-Alcohol (15–30 s).'
          );
        } else if (res.event === 'rinse2-done-optimal') {
          labAudio.playSuccess();
          showToast(
            'success',
            isAr
              ? 'إزالة لون مثالية وشطف نظيف ✓ — لوّن الآن بأزرق الميثيلين (0.3%).'
              : 'Optimal decolorization & rinse ✓ — apply 0.3% Methylene Blue counterstain.'
          );
        } else if (res.event === 'rinse2-done-under' || res.event === 'rinse2-done-over') {
          labAudio.playError();
          showToast(
            'warning',
            res.event === 'rinse2-done-under'
              ? isAr
                ? 'تم الشطف مبكراً (<15 ث) — أكمل التلوين المضاد بأزرق الميثيلين.'
                : 'Rinsed early (<15 s) — proceed with 0.3% Methylene Blue counterstain.'
              : isAr
              ? 'طالت مدة الحمض–كحول (>30 ث) — أكمل التلوين المضاد بأزرق الميثيلين.'
              : 'Extended decolorization (>30 s) — proceed with 0.3% Methylene Blue counterstain.'
          );
        } else if (res.event === 'rinse3-done') {
          showToast(
            'success',
            isAr
              ? 'اكتملت جميع خطوات تسيل–نيلسن ✓ — انتقل إلى الفحص بالعدسة الزيتية 100×.'
              : 'All Ziehl-Neelsen staining steps complete ✓ — proceed to 100× Oil Microscopy.'
          );
        } else if (res.event === 'wrong-stage') {
          labAudio.playError();
          showToast(
            'warning',
            isAr
              ? 'أكمل الخطوة الكيميائية الحالية قبل الشطف بالماء المقطر.'
              : 'Complete the active staining step before rinsing with Distilled Water.'
          );
        }
        return res.state;
      });
    },
    [isAr, playSoftPourSound, showToast]
  );

  const handleApplyAcidAlcohol = useCallback(
    (deltaSec: number) => {
      setState((prev) => {
        const res = applyZnAcidAlcohol(prev, deltaSec);
        if (res.event === 'decolorizing' || res.event === 'optimal-window') {
          playSoftPourSound();
        } else if (res.event === 'over-decolorized') {
          labAudio.playError();
          showToast(
            'warning',
            isAr
              ? 'تجاوزت 30 ثانية! ارفع الزجاجة واشطف بالماء المقطر فوراً.'
              : 'Exceeded 30 s! Lift bottle and rinse with Distilled Water immediately.'
          );
        } else if (res.event === 'wrong-stage') {
          labAudio.playError();
          showToast(
            'warning',
            isAr
              ? 'يُضاف حمض–كحول 3% فقط بعد التبخير اللطيف والشطف الأول بالماء.'
              : 'Apply 3% Acid-Alcohol only after gentle steaming and the first water rinse.'
          );
        }
        return res.state;
      });
    },
    [isAr, playSoftPourSound, showToast]
  );

  const handleApplyMethyleneBlue = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = applyZnMethyleneBlue(prev, deltaPct);
        if (res.event === 'flooding') {
          playSoftPourSound();
        } else if (res.event === 'completed') {
          labAudio.playSuccess();
          showToast(
            'success',
            isAr
              ? 'اكتمل التلوين المضاد بأزرق الميثيلين ✓ — نفّذ الشطف النهائي بالماء المقطر.'
              : 'Methylene Blue counterstain complete ✓ — perform final gentle water rinse.'
          );
        } else if (res.event === 'wrong-stage') {
          labAudio.playError();
          showToast(
            'warning',
            isAr
              ? 'أكمل إزالة اللون بحمض–كحول 3% والشطف بالماء قبل إضافة أزرق الميثيلين.'
              : 'Complete 3% Acid-Alcohol decolorization and rinsing before Methylene Blue.'
          );
        }
        return res.state;
      });
    },
    [isAr, playSoftPourSound, showToast]
  );

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 3 }));
  }, []);

  // ==================== SCENE 3 HANDLERS ====================
  const handleApplyOil = useCallback(() => {
    setState((prev) => {
      const res = applyZnImmersionOil(prev);
      if (res.event === 'applied') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          isAr
            ? 'تم وضع قطرة زيت الغمر ✓ — اسحب الشريحة الآن إلى منضدة المجهر.'
            : '1 drop of Immersion Oil applied ✓ — drag slide onto Microscope Stage.'
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleMountSlide = useCallback(() => {
    setState((prev) => {
      const res = mountZnSlideOnStage(prev);
      if (res.event === 'mounted') {
        labAudio.playPipetteSnap();
        showToast(
          'success',
          isAr
            ? 'الشريحة جاهزة تحت عدسة 100× الزيتية ✓ — اسحب عجلة الضابط الدقيق للتوضيح.'
            : 'Slide mounted under 100× oil objective ✓ — drag Fine Focus Wheel vertically.'
        );
      } else if (res.event === 'needs-oil') {
        labAudio.playError();
        showToast(
          'warning',
          isAr
            ? 'ضع قطرة زيت الغمر على الشريحة أولاً!'
            : 'Apply 1 drop of Immersion Oil to the slide first!'
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleAdjustFocus = useCallback((nextFocus: number) => {
    setState((prev) => adjustZnFineFocus(prev, nextFocus));
  }, []);

  const handlePanField = useCallback((nextX: number, nextY: number) => {
    setState((prev) => panZnMicroscopeField(prev, nextX, nextY));
  }, []);

  const handleSelectVerdict = useCallback(
    (result: ZnAfbResult | null, grade: ZnWhoGrade | null) => {
      labAudio.playClick();
      setState((prev) => selectZnVerdict(prev, result, grade));
    },
    []
  );

  const handleSubmitVerdict = useCallback(() => {
    if (state.selectedResult === null || state.selectedGrade === null) return;
    const res = evaluateZiehlNeelsenRun(state);
    setState((prev) => ({ ...prev, submitted: true }));
    setEvaluation(res);
    setResultModalOpen(true);
    pushOverlayHistory();
    if (res.passed) {
      labAudio.playSuccess();
      void narrateCue('verdict_zn_pass', lang);
    } else {
      labAudio.playError();
      void narrateCue('verdict_zn_fail', lang);
    }
    onCompleted(res.accuracyScore, res.passed);
  }, [state, pushOverlayHistory, lang, onCompleted]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.stopFlameLoop();
    labAudio.playClick();
    setState(createInitialZnState(resolveSampleParam()));
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
  }, []);

  // Top bar compact goal text
  const goalText = useMemo(() => {
    if (state.activeScene === 1) {
      return isAr
        ? 'المرحلة 1: فرد مسحة البلغم البيضاوية وتثبيتها باللهب 3 مرات'
        : 'Stage 1: Spread oval sputum smear & heat-fix with 3 flame passes';
    }
    if (state.activeScene === 2) {
      return isAr
        ? 'المرحلة 2: كاربول فوكسين الساخن (60–70°م) · حمض–كحول 3% · أزرق الميثيلين'
        : 'Stage 2: Hot Carbol Fuchsin (60–70 °C) · 3% Acid-Alcohol · Methylene Blue';
    }
    return isAr
      ? 'المرحلة 3: الفحص بالعدسة الزيتية 100× وتحديد درجة WHO / IUATLD'
      : 'Stage 3: 100× Oil-Immersion Microscopy & WHO / IUATLD Smear Grading';
  }, [state.activeScene, isAr]);

  // Standardized StudioResultModal rows & diagnoses
  const { resultRows, resultDiagnoses } = useMemo(() => {
    if (!evaluation) {
      return {
        resultRows: [] as StudioComparisonRow[],
        resultDiagnoses: [] as StudioDiagnosisItem[],
      };
    }

    const rows: StudioComparisonRow[] = evaluation.rows.map((r, idx) => ({
      id: `zn-row-${idx}`,
      parameter: r.label[lang],
      target:
        idx === 0
          ? specimen.afbResult === 'positive'
            ? 'AFB Positive'
            : 'AFB Negative'
          : idx === 1
          ? specimen.whoGrade.toUpperCase()
          : idx === 2
          ? '3/3 (0 scorch)'
          : idx === 3
          ? '60–70 °C (0 boil)'
          : idx === 4
          ? '15–30 s'
          : '≥ 2 / 5 fields',
      yours: r.value[lang],
      inSpec: r.status === 'good',
      monoValues: idx === 1 || idx === 4,
    }));

    const diags: StudioDiagnosisItem[] = evaluation.diagnoses.map((d, idx) => ({
      id: `zn-diag-${idx}`,
      severity: d.severity,
      title:
        idx === 0
          ? isAr
            ? 'التفسير الميكروبيولوجي — أحماض الميكوليك (WHO / CLSI M48)'
            : 'Microbiological Basis — Mycolic Acids (WHO / CLSI M48)'
          : isAr
          ? 'ملاحظة ضبط الجودة المخبرية'
          : 'Laboratory QC SOP Note',
      body: d.text[lang],
    }));

    return { resultRows: rows, resultDiagnoses: diags };
  }, [evaluation, isAr, lang, specimen]);

  const sceneSteps = [
    { id: 1, num: '1', ar: 'المسحة والتثبيت', en: 'Smear & Fix' },
    { id: 2, num: '2', ar: 'التلوين الساخن', en: 'Hot Staining' },
    { id: 3, num: '3', ar: 'مجهر 100× و WHO', en: '100× Oil & WHO' },
  ] as const;

  return (
    <div
      data-testid="zn-workbench"
      className="h-[100dvh] w-full overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      {/* UNIFIED STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={isAr ? 'المختبر' : 'Labs'}
        onBack={onExit}
        onReset={handleReset}
        resetLabel={isAr ? 'إعادة' : 'Reset'}
        goalText={goalText}
        goalIcon={<Microscope className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />}
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="zn-back-btn"
        resetTestId="zn-reset-btn"
        goalTestId="zn-goal-pill"
        extraRightSlot={
          <button
            type="button"
            data-testid="zn-labpad-btn"
            data-tour="labpad-trigger"
            onClick={() => {
              labAudio.playClick();
              setLabPadOpen(true);
              pushOverlayHistory();
            }}
            className="h-9 px-2.5 sm:px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-400/70 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-transform duration-150 active:scale-95"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
        }
      />

      {/* COMPACT 3-SCENE STEP INDICATOR */}
      <div className="shrink-0 px-3 pt-1.5 pb-1 flex items-center justify-center">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/90 border border-slate-200 shadow-xs max-w-full overflow-x-auto scrollbar-none">
          {sceneSteps.map((step) => {
            const isCurrent = state.activeScene === step.id;
            const isPast = state.activeScene > step.id;
            return (
              <div
                key={step.id}
                data-testid={`zn-step-${step.id}`}
                className={`px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isCurrent
                    ? 'bg-sky-600 text-white shadow-xs'
                    : isPast
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'text-slate-500'
                }`}
              >
                <span
                  dir="ltr"
                  className={`w-4 h-4 rounded-full font-lab-mono text-[10px] flex items-center justify-center shrink-0 ${
                    isCurrent
                      ? 'bg-white/20 text-white'
                      : isPast
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isPast ? '✓' : step.num}
                </span>
                <span>{isAr ? step.ar : step.en}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* FLOATING TOAST FEEDBACK */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="zn-toast"
          className={`fixed bottom-20 sm:bottom-14 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[92vw] px-3.5 py-1.5 rounded-2xl border-2 shadow-lg text-xs font-extrabold text-center leading-snug ${
            toast.tone === 'success'
              ? 'bg-emerald-600 border-emerald-700 text-white'
              : toast.tone === 'warning'
              ? 'bg-amber-400 border-amber-600 text-slate-950'
              : toast.tone === 'error'
              ? 'bg-rose-600 border-rose-700 text-white'
              : 'bg-slate-900 border-slate-700 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* MAIN WORKSPACE STAGE */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col px-2.5 sm:px-5 pb-2 pt-1">
        {state.activeScene === 1 && (
          <ZnScene1SmearFix
            lang={lang}
            state={state}
            onToggleBurner={handleToggleBurner}
            onDipLoop={handleDipLoop}
            onRubSmear={handleRubSmear}
            onHeatFixPass={handleHeatFixPass}
            onFlameDwell={handleFlameDwell}
            onAdvanceToScene2={handleAdvanceToScene2}
            onToast={(msg, tone) => showToast(tone ?? 'info', msg)}
          />
        )}

        {state.activeScene === 2 && (
          <ZnScene2HotStaining
            lang={lang}
            state={state}
            onApplyCarbol={handleApplyCarbol}
            onTickSteam={handleTickSteam}
            onApplyWater={handleApplyWater}
            onApplyAcidAlcohol={handleApplyAcidAlcohol}
            onApplyMethyleneBlue={handleApplyMethyleneBlue}
            onAdvanceToScene3={handleAdvanceToScene3}
          />
        )}

        {state.activeScene === 3 && (
          <ZnScene3Microscopy
            lang={lang}
            state={state}
            onApplyOil={handleApplyOil}
            onMountSlide={handleMountSlide}
            onAdjustFocus={handleAdjustFocus}
            onPanField={handlePanField}
            onSelectVerdict={handleSelectVerdict}
            onSubmitVerdict={handleSubmitVerdict}
            onToast={(msg, tone) => showToast(tone ?? 'info', msg)}
          />
        )}
      </main>

      {/* LABPAD MODAL */}
      <ZnLabPadModal
        open={labPadOpen}
        lang={lang}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* STANDARDIZED STUDIO RESULT MODAL */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          testId="zn-result-modal"
          passed={evaluation.passed}
          accuracyScore={evaluation.accuracyScore}
          xpBadge={evaluation.passed ? `+${ZN_XP_REWARD} XP` : undefined}
          title={
            evaluation.passed
              ? isAr
                ? `تقرير صبغة تسيل–نيلسن معتمد (${specimen.whoGrade.toUpperCase()})`
                : `Ziehl-Neelsen AFB Report Verified (${specimen.whoGrade.toUpperCase()})`
              : isAr
              ? 'راجع قراءة العصيات المقاومة للحمض أو خطوات التلوين'
              : 'Review AFB Smear Grading & Staining SOP'
          }
          subtitle={
            isAr
              ? `WHO / CLSI M48 · ${specimen.organismName.ar} (${specimen.sampleCode})`
              : `WHO / CLSI M48 · ${specimen.organismName.en} (${specimen.sampleCode})`
          }
          rows={resultRows}
          diagnoses={resultDiagnoses}
          compendialReference={{
            standardCode: 'WHO / IUATLD · CLSI M48',
            standardTitle: {
              ar: 'الفحص المجهري المباشر للعصيات المقاومة للحمض بصبغة تسيل–نيلسن',
              en: 'Direct Acid-Fast Bacilli (AFB) Microscopy — Ziehl-Neelsen Method',
            },
            summary: {
              ar: 'يعتمد التلوين الساخن بكاربول فوكسين على تليين أحماض الميكوليك الشمعية في جدار المتفطرات ثم مقاومة إزالة اللون بحمض–كحول 3% وتلوين الخلفية بأزرق الميثيلين.',
              en: 'Hot Carbol Fuchsin softens waxy mycolic acids in mycobacterial cell walls so bacilli resist 3% Acid-Alcohol decolorization and contrast sharply against Methylene Blue.',
            },
            whyWeTest: {
              ar: 'يُعد الفحص المجهري لصبغة تسيل–نيلسن الأداة المرجعية السريعة لتشخيص السل الرئوي وتقدير شدة العدوى عبر مقياس WHO / IUATLD.',
              en: 'Ziehl-Neelsen smear microscopy provides rapid point-of-care detection of pulmonary tuberculosis and quantifies bacillary burden via WHO / IUATLD grading.',
            },
            industries: {
              ar: 'المختبرات السريرية · مستشفيات الأمراض الصدرية · الصحة العامة والجامعات',
              en: 'Clinical Microbiology · TB Reference Labs · Public Health & University Teaching',
            },
          }}
          retryLabel={isAr ? 'عينة بلغم جديدة عشوائية' : 'New Random Sputum Sample'}
          backLabel={isAr ? 'العودة إلى المختبرات' : 'Back to Labs'}
          onRetry={() => closeOverlayCleanly(handleReset)}
          onBack={() => closeOverlayCleanly(onExit)}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
        />
      )}
    </div>
  );
}

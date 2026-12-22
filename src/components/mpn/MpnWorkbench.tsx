import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Droplets,
  FlaskConical,
  Milk,
  ShieldCheck,
} from 'lucide-react';
import {
  MPN_TRACKS,
  MPN_XP_REWARD,
  MpnEvaluationResult,
  MpnState,
  MpnTrackId,
  MpnVerdictChoice,
  advanceToBglbConfirmation,
  aspirateMpnSource,
  attachMpnTip,
  coolMpnLoop,
  createInitialMpnState,
  dipLoopInLstTube,
  dispenseMpnIntoTube,
  ejectMpnTip,
  evaluateMpnRun,
  expelDurhamBubble,
  heatMpnLoop,
  incubateBglbRack,
  incubateLstRack,
  markTubeInspected,
  parseMpnScenarioOverride,
  parseMpnSceneOverride,
  parseMpnTrackOverride,
  selectMpnResultChoice,
  selectMpnTrack,
  selectMpnVerdict,
  setSelectedMpnCodeDigit,
  togglePresumptiveFlag,
  transferLoopToBglbTube,
} from '../../engine/mpnEngine';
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
import { MpnLabPadModal } from './MpnLabPadModal';
import { MpnScene1Presumptive } from './MpnScene1Presumptive';
import { MpnScene2Confirmation } from './MpnScene2Confirmation';
import { MpnScene3Verdict } from './MpnScene3Verdict';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface MpnWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

function resolveMpnQueryParams() {
  if (typeof window === 'undefined') {
    return { track: null, scenario: null, scene: null, autostart: false };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    track: parseMpnTrackOverride(params.get('track')),
    scenario: parseMpnScenarioOverride(params.get('scenario')),
    scene: parseMpnSceneOverride(params.get('scene')),
    autostart: params.get('autostart') === '1',
  };
}

/**
 * 100% Tactile Food, Dairy & Water QC Simulation:
 * Most Probable Number (MPN) Coliform Detection — 3×3 Serial Dilution & Durham Tubes
 * (ISO 4831 / FDA BAM Ch. 4 / APHA 9221).
 */
export function MpnWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: MpnWorkbenchProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [state, setState] = useState<MpnState>(() => {
    const q = resolveMpnQueryParams();
    if (q.autostart) {
      return createInitialMpnState(q.track ?? 'water', q.scene ?? 1, q.scenario);
    }
    return createInitialMpnState(q.track ?? 'water', 'track-select', q.scenario);
  });

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<MpnEvaluationResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const lastHeatSoundMsRef = useRef(0);

  const track = MPN_TRACKS[state.trackId];

  const showToast = useCallback((tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
      setToast({ id: Date.now(), tone, message: toLocalizedToast(msgOrAr, en) });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Welcome narration on mount & cleanup
  useEffect(() => {
    void narrateCue('welcome_mpn_coliform', lang);
    return () => {
      stopNarration();
    };
  }, [lang]);

  // History API integration for overlays
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'mpn_overlay'),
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
        setResultModalOpen(false);
        overlayHistoryDepthRef.current = Math.max(0, overlayHistoryDepthRef.current - 1);
        return;
      }
      if (labPadOpen) {
        setLabPadOpen(false);
        overlayHistoryDepthRef.current = Math.max(0, overlayHistoryDepthRef.current - 1);
        return;
      }
      if (!isLabCraftHistoryState(e.state) || e.state.route === 'dashboard') {
        onExit();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [resultModalOpen, labPadOpen, onExit]);

  // Pre-bench Industry Track Selector handler
  const handleSelectTrack = useCallback(
    (trackId: MpnTrackId) => {
      labAudio.playClick();
      diagnostics?.resetDiagnostics();
      const q = resolveMpnQueryParams();
      setState(selectMpnTrack(trackId, q.scenario));
      showToast(
        'info',
        { ar: `تم اختيار مسار ${MPN_TRACKS[trackId].title.ar}`, en: `Selected ${MPN_TRACKS[trackId].title.en}` }
      );
      void narrateCue('mpn_scene1_start', lang);
    },
    [lang, showToast, diagnostics]
  );

  // ============================================================================
  // SCENE 1 HANDLERS: BUBBLE EXPULSION, 3x3 PIPETTING & LST INCUBATION
  // ============================================================================

  const handleExpelBubble = useCallback(
    (tubeId: string) => {
      setState((prev) => {
        const res = expelDurhamBubble(prev, tubeId);
        if (res.expelled) {
          labAudio.playSoftPop();
          showToast(
            'success',
            { ar: 'تم طرد فقاعة الهواء المسبقة من أنبوب درهام ✓ — الأنبوب جاهز للتلقيح', en: 'Pre-existing Durham air bubble expelled ✓ — tube cleared for inoculation' }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleS1AttachTip = useCallback(() => {
    const res = attachMpnTip(state);
    if (res.changed) {
      labAudio.playPipetteSnap();
      setState(res.next);
      showToast(
        'info',
        { ar: 'تم تركيب قمع معقّم ✓ — اسحب الماصة إلى عينة التخفيف المطلوبة', en: 'Sterile pipette tip snapped on ✓ — move pipette to target dilution source' }
      );
    } else if (res.reason === 'eject_first') {
      labAudio.playBeep(440, 0.08);
      showToast(
        'warning',
        { ar: 'تخلّص من القمع المستعمل في سلة الأقماع أولاً لمنع الترحيل!', en: 'Eject the used tip into the Eject Bin first to prevent carryover!' }
      );
    }
  }, [state, isAr, showToast]);

  const handleS1AspirateSource = useCallback(
    (setIndex: 0 | 1 | 2) => {
      const res = aspirateMpnSource(state, setIndex);
      setState(res.next);
      const spec = track.sets[setIndex];
      if (res.status === 'aspirated') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          { ar: `تم سحب ${spec.shortLabel} ✓ — ثبّت الماصة فوق أنابيب المجموعة ${setIndex + 1} (${spec.brothLabel}) للتفريغ`, en: `Aspirated ${spec.shortLabel} ✓ — hold pipette over Set ${setIndex + 1} (${spec.brothLabel}) tubes to dispense` }
        );
      } else if (res.status === 'no_tip') {
        logMistakeByCode?.('no-sterile-tip', { stepNumber: 1 });
        if (shouldShowAlert) {
          labAudio.playBeep(440, 0.08);
          showToast(
            'warning',
            { ar: 'ركّب قمعاً معقّماً من صندوق الأقماع أولاً!', en: 'Attach a sterile tip from the Tip Box first!' }
          );
        }
      } else if (res.status === 'reused_tip_violation') {
        logMistakeByCode?.('reused-contaminated-tip', { stepNumber: 1 });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'تحذير ترحيل! ممنوع إعادة استخدام القمع بين مستويات التخفيف — أفرغه في السلة أولاً', en: 'Carryover Violation! Never reuse a pipette tip across dilution sets — eject it first' }
          );
        }
      } else if (res.status === 'set_already_done') {
        labAudio.playBeep(520, 0.06);
        showToast(
          'info',
          { ar: `اكتمل تلقيح المجموعة ${setIndex + 1} مسبقاً ✓`, en: `Set ${setIndex + 1} is already fully inoculated ✓` }
        );
      }
    },
    [state, track, showToast, shouldShowAlert, logMistakeByCode]
  );

  const handleS1DispenseTube = useCallback(
    (tubeId: string) => {
      const res = dispenseMpnIntoTube(state, tubeId);
      setState(res.next);
      if (res.status === 'dispensed') {
        labAudio.playLiquidDrop();
        showToast(
          'info',
          { ar: 'تم تفريغ العينة في أنبوب LST ✓', en: 'Dispensed into LST tube ✓' }
        );
      } else if (res.status === 'set_complete') {
        labAudio.playSuccess();
        showToast(
          'success',
          { ar: 'اكتملت الأنابيب الـ 3 لهذه المجموعة ✓ — أفرغ القمع في السلة قبل المجموعة التالية', en: 'All 3 replicate tubes inoculated ✓ — eject tip before starting the next set' }
        );
      } else if (res.status === 'dispensed_with_bubble_warning') {
        logMistakeByCode?.('mpn-durham-bubble-error', {
          severity: 'critical',
          stepNumber: 1,
          whatWentWrong: {
            ar: 'تم تلقيح أنبوب LST مع بقاء فقاعة هواء مسبقة محتجزة داخل أنبوب درهام المقلوب.',
            en: 'An LST tube was inoculated while a pre-existing air bubble remained inside the inverted Durham vial.',
          },
          whyThisHappened: {
            ar: 'وجود فقاعة هواء مسبقة قبل التحضين يُقرأ خطأً كغاز تخمّر لاكتوز بعد 48 ساعة، مما يُنتج نتيجة موجبة كاذبة.',
            en: 'A pre-existing headspace bubble cannot be distinguished from fermentation gas after 48 h, creating a false-positive coliform reading.',
          },
          whatIsCorrect: {
            ar: 'اقلب الأنبوب برفق لطرد أي فقاعة هواء داخل أنبوب درهام 100% قبل بدء التلقيح.',
            en: 'Tilt/tap the tube to expel 100% of trapped air from the inverted Durham vial prior to inoculation.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'تحذير SOP: لقّحت أنبوباً به فقاعة هواء مسبقة داخل درهام (تسبب نتيجة موجبة كاذبة)!', en: 'SOP Warning: Inoculated tube still had a trapped pre-existing Durham air bubble!' }
          );
          void narrateCue('mpn_bubble_warning', lang);
        }
      } else if (res.status === 'wrong_strength_1x' || res.status === 'wrong_dilution_set') {
        logMistakeByCode?.('mpn-wrong-broth-strength', {
          severity: 'critical',
          stepNumber: 1,
          whatWentWrong: {
            ar: res.status === 'wrong_strength_1x'
              ? 'تمت محاولة تفريغ حجم 10 mL في مرق أحادي القوة (1× LST) بدلاً من مضاعف القوة (2× LST).'
              : 'تم تفريغ التخفيف في مجموعة أنابيب غير مطابقة.',
            en: res.status === 'wrong_strength_1x'
              ? 'Attempted to dispense a 10 mL sample into Single-Strength (1× LST) instead of Double-Strength (2× LST).'
              : 'Sample aliquot was targeted to a mismatched MPN dilution tube set.',
          },
          whyThisHappened: {
            ar: 'إضافة 10 mL ماء إلى 10 mL مرق 1× يخفف الوسط للنصف ويفقد القولونيات المغذيات الكافية؛ كما يفسد خلط التخفيفات جدول MPN الثلاثي.',
            en: 'Adding 10 mL water into 10 mL of 1× broth halves nutrient concentration; mis-routing sets breaks the 3×3 MPN matrix.',
          },
          whatIsCorrect: {
            ar: 'وزّع حجم 10 mL حصراً في المجموعة 1 (2× LST)، وأحجام 1.0 mL و 0.1 mL في مجموعتي 1× LST بالترتيب.',
            en: 'Dispense 10 mL strictly into Set 1 (2× LST), and 1.0 mL / 0.1 mL into Sets 2 & 3 (1× LST).',
          },
        });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'error',
            res.status === 'wrong_strength_1x'
              ? { ar: 'خطأ في تركيز الوسط! عينة 10 mL يجب تفريغها في مرق مضاعف القوة (2× LST) فقط!', en: 'Broth Strength Error! 10 mL aliquots must be dispensed into 2× Double-Strength LST!' }
              : { ar: 'مجموعة تخفيف خاطئة! فرّغ العينة في أنابيب المجموعة المطابقة فقط', en: 'Wrong dilution set! Dispense into the matching labeled tube set only' }
          );
        }
      } else if (res.status === 'not_loaded') {
        if (shouldShowAlert) {
          labAudio.playBeep(440, 0.08);
          showToast(
            'warning',
            { ar: 'اسحب العينة أولاً من قارورة التخفيف بالماصة', en: 'Aspirate from a dilution source first' }
          );
        }
      }
    },
    [state, lang, showToast, shouldShowAlert, logMistakeByCode]
  );

  const handleS1EjectTip = useCallback(() => {
    const res = ejectMpnTip(state);
    if (res.ejected) {
      labAudio.playTipEject();
      setState(res.next);
      showToast(
        'info',
        { ar: 'تم التخلص من القمع المستعمل في السلة ✓', en: 'Used tip ejected into biohazard bin ✓' }
      );
    }
  }, [state, showToast]);

  const handleS1IncubateRack = useCallback(() => {
    const res = incubateLstRack(state);
    if (res.status === 'incubated') {
      labAudio.playClockTick(1.1);
      labAudio.playSuccess();
      setState(res.next);
      showToast(
        'success',
        { ar: 'اكتمل تحضين أنابيب LST عند 35 °C لمدة 48 ساعة ✓ — انتقل لفحص غاز درهام وتأكيد BGLB', en: '35 °C / 48 h LST incubation complete ✓ — proceed to Durham inspection & BGLB confirmation' }
      );
    } else if (res.status === 'eject_tip_first') {
      if (shouldShowAlert) {
        labAudio.playBeep(440, 0.08);
        showToast(
          'warning',
          { ar: 'أفرغ القمع المستعمل قبل نقل الحامل إلى الحاضنة!', en: 'Eject the used tip before incubating the rack!' }
        );
      }
    }
  }, [state, showToast, shouldShowAlert]);

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 2 }));
    void narrateCue('mpn_scene2_confirm', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 2 HANDLERS: DURHAM LENS, FLAME LOOP & BGLB 2% CONFIRMATION
  // ============================================================================

  const handleS2InspectTube = useCallback((tubeId: string) => {
    labAudio.playGlassClink();
    setState((prev) => markTubeInspected(prev, tubeId));
  }, []);

  const handleS2TogglePresumptive = useCallback(
    (tubeId: string) => {
      const res = togglePresumptiveFlag(state, tubeId);
      setState(res.next);
      if (res.flagged) {
        if (res.isActualGasPositive) {
          if (shouldShowAlert) {
            labAudio.playSuccess();
            showToast(
              'success',
              { ar: `تم تمييز ${tubeId.toUpperCase()} كموجب احتمالي (عكارة + غاز ≥ 10%) ✓`, en: `Flagged ${tubeId.toUpperCase()} as Presumptive + (Turbidity + Gas ≥ 10%) ✓` }
            );
          } else {
            labAudio.playClick();
          }
        } else {
          logMistakeByCode?.('mpn-false-presumptive-flag', {
            severity: 'major',
            stepNumber: 2,
            whatWentWrong: {
              ar: `تم تمييز الأنبوب ${tubeId.toUpperCase()} كموجب احتمالي رغم عدم وجود غاز ≥ 10% داخل أنبوب درهام.`,
              en: `Tube ${tubeId.toUpperCase()} was flagged Presumptive + despite lacking ≥ 10% gas inside the Durham tube.`,
            },
            whyThisHappened: {
              ar: 'العكارة وحدها دون إنتاج غاز مخمّر للاكتوز لا تُعد إيجابية للقولونيات وفق APHA 9221 و ISO 4831.',
              en: 'Turbidity alone without lactose fermentation gas (≥ 10% displacement) does not qualify as Presumptive Positive per APHA 9221 / ISO 4831.',
            },
            whatIsCorrect: {
              ar: 'ميّز فقط الأنابيب التي تجمع بين العكارة ووجود جيب غازي واضح ≥ 10% في أنبوب درهام المقلوب.',
              en: 'Flag only tubes exhibiting both broth turbidity and a clear ≥ 10% gas pocket in the inverted Durham vial.',
            },
          });
          if (shouldShowAlert) {
            labAudio.playBeep(360, 0.12);
            showToast(
              'warning',
              { ar: 'انتبه! لا يوجد غاز محتجز ≥ 10% داخل أنبوب درهام — العكارة وحدها لا تكفي!', en: 'Look closely! No gas pocket ≥ 10% inside the Durham tube — turbidity alone is Negative!' }
            );
          } else {
            labAudio.playClick();
          }
        }
      } else {
        labAudio.playClick();
      }
    },
    [state, showToast, shouldShowAlert, logMistakeByCode]
  );

  const handleS2EnterBglbPhase = useCallback(() => {
    const res = advanceToBglbConfirmation(state);
    if (res.ready) {
      labAudio.playSterileChime();
      setState(res.next);
      showToast(
        'success',
        { ar: 'تم فرز الأنابيب الاحتمالية ✓ — لهّب العروة في موقد بنزن حتى الاحمرار ثم انقلها إلى BGLB 2%', en: 'Presumptive + tubes verified ✓ — flame loop in Bunsen burner until red-hot, cool & transfer to BGLB 2%' }
      );
    }
  }, [state, isAr, showToast]);

  const handleS2HeatLoop = useCallback((deltaPct: number) => {
    const now = performance.now();
    if (now - lastHeatSoundMsRef.current > 320) {
      lastHeatSoundMsRef.current = now;
      labAudio.playIgnition();
    }
    setState((prev) => {
      const res = heatMpnLoop(prev, deltaPct);
      if (res.reachedRedHot) {
        labAudio.playSterileChime();
      }
      return res.next;
    });
  }, []);

  const handleS2CoolLoop = useCallback(() => {
    setState((prev) => {
      if (prev.loopState !== 'hot') return prev;
      labAudio.playSoftPop();
      showToast(
        'info',
        { ar: 'بردت العروة المعقّمة ✓ — اغمسها في أنبوب LST الموجب ثم انقلها إلى أنبوب BGLB الأخضر', en: 'Sterile loop cooled ✓ — dip into a Presumptive + LST tube then transfer to matching BGLB 2%' }
      );
      return coolMpnLoop(prev);
    });
  }, [isAr, showToast]);

  const handleS2DipLstTube = useCallback(
    (tubeId: string) => {
      const res = dipLoopInLstTube(state, tubeId);
      setState(res.next);
      if (res.status === 'loaded') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          { ar: `تم سحب عروة من ${tubeId.toUpperCase()} ✓ — اغمسها الآن في أنبوب BGLB 2% المطابق`, en: `Loopful collected from ${tubeId.toUpperCase()} ✓ — transfer into matching emerald BGLB 2% tube` }
        );
      } else if (res.status === 'loop_too_hot') {
        logMistakeByCode?.('unsterile-loop-or-sizzle', { stepNumber: 2 });
        if (shouldShowAlert) {
          labAudio.playSizzle();
          showToast(
            'error',
            { ar: 'العروة ساخنة جداً! انتظر لحظة لتبريدها بعد اللهب حتى لا تقتل البكتيريا', en: 'Loop is red-hot! Pull away from flame and let it cool briefly so cells survive' }
          );
        }
      } else if (res.status === 'loop_unsterile') {
        logMistakeByCode?.('unsterile-loop-or-sizzle', { stepNumber: 2 });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'العروة غير معقّمة! ثبّت العروة داخل لهب بنزن الأزرق حتى 100% أولاً', en: 'Loop is unsterile! Flame the inoculating loop in the Bunsen burner to 100% first' }
          );
        }
      }
    },
    [state, showToast, shouldShowAlert, logMistakeByCode]
  );

  const handleS2TransferBglbTube = useCallback(
    (tubeId: string) => {
      const res = transferLoopToBglbTube(state, tubeId);
      setState(res.next);
      if (res.status === 'transferred') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          { ar: `تم تلقيح أنبوب BGLB 2% (${tubeId.toUpperCase()}) ✓ — أعد تلهيب العروة للأنبوب التالي`, en: `Transferred into BGLB 2% (${tubeId.toUpperCase()}) ✓ — re-flame loop before next tube` }
        );
      } else if (res.status === 'wrong_bglb_tube') {
        logMistakeByCode?.('mpn-wrong-bglb-tube', {
          severity: 'major',
          stepNumber: 2,
          whatWentWrong: {
            ar: `تم نقل اللقاح إلى أنبوب BGLB (${tubeId.toUpperCase()}) غير مطابق للرمز المأخوذ من LST.`,
            en: `Loopful was transferred into a mismatched BGLB 2% tube (${tubeId.toUpperCase()}).`,
          },
          whyThisHappened: {
            ar: 'نقل عينة إلى رمز مختلف يبدّل عدد الأنابيب المؤكدة بين مستويات التخفيف الثلاثة ويشوّه رمز MPN.',
            en: 'Cross-transferring between replicate positions corrupts the 3-digit positive pattern used to read the MPN table.',
          },
          whatIsCorrect: {
            ar: 'انقل كل أنبوب LST موجب احتمالي إلى أنبوب BGLB 2% الذي يحمل نفس الرمز والتخفيف تماماً.',
            en: 'Transfer each Presumptive + LST tube strictly into its identically labeled BGLB 2% replicate tube.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'أنبوب BGLB غير مطابق! انقل العروة إلى الأنبوب الذي يحمل نفس الرمز فقط', en: 'Mismatched BGLB tube! Transfer into the matching labeled BGLB tube only' }
          );
        }
      }
    },
    [state, showToast, shouldShowAlert, logMistakeByCode]
  );

  const handleS2IncubateBglb = useCallback(() => {
    const res = incubateBglbRack(state);
    if (res.status === 'incubated') {
      labAudio.playClockTick(1.15);
      labAudio.playSuccess();
      setState(res.next);
      showToast(
        'success',
        { ar: 'اكتمل تحضين BGLB 2% عند 35 °C ✓ — لاحظ تثبيط الأنبوب الكاذب، ثم انتقل لجدول MPN', en: '35 °C BGLB 2% incubation complete ✓ — note the suppressed false-positive, then open MPN table' }
      );
    }
  }, [state, isAr, showToast]);

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 3 }));
    void narrateCue('mpn_scene3_verdict', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 3 HANDLERS: 3-DIGIT CODE, MPN TABLE & FINAL QC VERDICT
  // ============================================================================

  const handleSetCodeDigit = useCallback((setIndex: 0 | 1 | 2, value: number) => {
    labAudio.playClick();
    setState((prev) => setSelectedMpnCodeDigit(prev, setIndex, value));
  }, []);

  const handleSelectResult = useCallback((value: string) => {
    labAudio.playClick();
    setState((prev) => selectMpnResultChoice(prev, value));
  }, []);

  const handleSelectVerdict = useCallback((verdict: MpnVerdictChoice) => {
    labAudio.playClick();
    setState((prev) => selectMpnVerdict(prev, verdict));
  }, []);

  const handleSubmitVerdict = useCallback(() => {
    const res = evaluateMpnRun(state);
    if (!res.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    setEvaluation(res);
    setResultModalOpen(true);
    pushOverlayHistory();
    if (res.passed) {
      labAudio.playSuccess();
      void narrateCue('verdict_mpn_pass', lang);
    } else {
      labAudio.playError();
      void narrateCue('verdict_mpn_fail', lang);
    }
    onCompleted(res.accuracyScore, res.passed);
  }, [state, pushOverlayHistory, lang, onCompleted, logMistakeByCode]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    const q = resolveMpnQueryParams();
    setState(createInitialMpnState(state.trackId, 'track-select', q.scenario));
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
  }, [state.trackId, diagnostics]);

  useEffect(() => {
    if (typeof state.activeScene === 'number' && state.activeScene >= 2) {
      markStepDone?.('inoculate-3x3-durham');
    }
    if (state.bglbIncubated || state.activeScene === 3) {
      markStepDone?.('incubate-confirm-bglb');
    }
    if (evaluation !== null) {
      markStepDone?.('read-mpn-code');
    }
  }, [state.activeScene, state.bglbIncubated, evaluation, markStepDone]);

  const goalText = useMemo(() => {
    if (state.activeScene === 'track-select') {
      return isAr
        ? 'اختر مسار العينة (\u2066APHA 9221\u2069 مياه أو \u2066ISO 4831\u2069 أغذية وألبان)'
        : 'Select Sample Track (APHA 9221 Water or ISO 4831 Food & Dairy)';
    }
    if (state.activeScene === 1) {
      return isAr
        ? 'المرحلة 1: طرد فقاعة درهام · تلقيح \u20663×3 LST\u2069 · تحضين \u206635 °C\u2069'
        : 'Stage 1: Expel Durham Bubble · 3×3 LST Inoculation · 35 °C Incubation';
    }
    if (state.activeScene === 2) {
      return isAr
        ? 'المرحلة 2: فحص غاز درهام · تلهيب العروة · تأكيد \u2066BGLB 2%\u2069'
        : 'Stage 2: Durham Gas Lens · Flame Loop · BGLB 2% Confirmation';
    }
    return isAr
      ? 'المرحلة 3: الرمز الثلاثي · جدول \u2066MPN\u2069 الرسمي وقرار الجودة'
      : 'Stage 3: 3-Digit MPN Code · Official Statistical Table & QC Verdict';
  }, [state.activeScene, isAr]);

  const { resultRows, resultDiagnoses } = useMemo(() => {
    if (!evaluation) {
      return {
        resultRows: [] as StudioComparisonRow[],
        resultDiagnoses: [] as StudioDiagnosisItem[],
      };
    }
    const rows: StudioComparisonRow[] = evaluation.rows.map((r, idx) => ({
      id: `mpn-row-${idx}`,
      parameter: r.label[lang],
      target: r.target[lang],
      yours: r.yours[lang],
      inSpec: r.inSpec,
      monoValues: r.monoValues,
    }));
    const diagnoses: StudioDiagnosisItem[] = evaluation.diagnoses.map((d, idx) => ({
      id: `mpn-diag-${idx}`,
      severity:
        d.severity === 'critical'
          ? 'error'
          : d.severity === 'ok'
          ? 'success'
          : 'warning',
      title: d.title[lang],
      body: d.body[lang],
    }));
    return { resultRows: rows, resultDiagnoses: diagnoses };
  }, [evaluation, lang]);

  const sceneSteps = [
    { id: 1, num: '1', ar: 'التخفيف و LST', en: '3×3 LST Assay' },
    { id: 2, num: '2', ar: 'درهام و BGLB 2%', en: 'Durham & BGLB' },
    { id: 3, num: '3', ar: 'جدول MPN والقرار', en: 'MPN Table & QC' },
  ] as const;

  const numericScene = state.activeScene === 'track-select' ? 0 : state.activeScene;

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isExamMode || resultModalOpen || labPadOpen) return null;

    if (state.activeScene === 'track-select') {
      return {
        stepKey: 'mpn-select-track',
        fromSelector: '[data-testid="mpn-select-water"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.activeScene === 1) {
      const nextTube = state.tubes.find((t) => !t.inoculated);
      if (nextTube) {
        if (nextTube.hasPreExistingBubble && !nextTube.bubbleExpelled) {
          return {
            stepKey: `mpn-s1-bubble-${nextTube.id}`,
            fromSelector: `[data-testid="mpn-s1-tube-${nextTube.id}"]`,
            actionType: 'tap',
            label: isAr ? 'أخرج الفقاعة' : 'Expel bubble',
          };
        }
        if (state.pipetteState.startsWith('used_')) {
          return {
            stepKey: `mpn-s1-eject-${nextTube.id}`,
            fromSelector: '[data-testid="mpn-s1-pipette"]',
            toSelector: '[data-testid="mpn-s1-eject-bin"]',
            actionType: 'drag',
            label: isAr ? 'تخلّص هنا' : 'Eject here',
          };
        }
        if (state.pipetteState === 'none') {
          return {
            stepKey: `mpn-s1-tip-${nextTube.id}`,
            fromSelector: '[data-testid="mpn-s1-pipette"]',
            toSelector: '[data-testid="mpn-s1-tip-box"]',
            actionType: 'drag',
            label: isAr ? 'ركّب هنا' : 'Attach tip',
          };
        }
        if (state.pipetteState === 'clean') {
          return {
            stepKey: `mpn-s1-asp-${nextTube.id}`,
            fromSelector: '[data-testid="mpn-s1-pipette"]',
            toSelector: `[data-testid="mpn-source-s${nextTube.setIndex}"]`,
            actionType: 'drag',
            label: isAr ? 'اسحب هنا' : 'Aspirate here',
          };
        }
        return {
          stepKey: `mpn-s1-disp-${nextTube.id}`,
          fromSelector: '[data-testid="mpn-s1-pipette"]',
          toSelector: `[data-testid="mpn-s1-tube-${nextTube.id}"]`,
          actionType: 'drag',
          label: isAr ? 'اسكب هنا' : 'Dispense here',
        };
      }
      if (!state.lstIncubated) {
        return {
          stepKey: 'mpn-s1-incubate',
          fromSelector: '[data-testid="mpn-s1-incubator"]',
          actionType: 'tap',
          label: isAr ? 'اضغط هنا' : 'Incubate here',
        };
      }
      return {
        stepKey: 'mpn-s1-next',
        fromSelector: '[data-testid="mpn-next-scene2"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.activeScene === 2) {
      if (state.s2Phase === 'inspect') {
        const uninspected = state.tubes.find((t) => !t.inspected);
        if (uninspected) {
          return {
            stepKey: `mpn-s2-inspect-${uninspected.id}`,
            fromSelector: `[data-testid="mpn-inspect-tube-${uninspected.id}"]`,
            actionType: 'tap',
            label: isAr ? 'افحص الأنبوب' : 'Inspect tube',
          };
        }
        return {
          stepKey: 'mpn-s2-enter-bglb',
          fromSelector: '[data-testid="mpn-enter-bglb"]',
          actionType: 'tap',
          label: isAr ? 'اضغط هنا' : 'Tap here',
        };
      }
      const nextPos = state.tubes.find(
        (t) => t.isPresumptivePositive && !t.bglbInoculated
      );
      if (nextPos) {
        if (state.loopState === 'unflamed' || state.loopState === 'used') {
          return {
            stepKey: `mpn-s2-flame-${nextPos.id}`,
            fromSelector: '[data-testid="mpn-inoculating-loop"]',
            toSelector: '[data-testid="mpn-bunsen-burner"]',
            actionType: 'drag',
            label: isAr ? 'عقّم هنا' : 'Flame here',
          };
        }
        if (state.loopState === 'hot') {
          return {
            stepKey: `mpn-s2-cool-${nextPos.id}`,
            fromSelector: '[data-testid="mpn-inoculating-loop"]',
            actionType: 'tap',
            label: isAr ? 'برّد الحلقة' : 'Cool loop',
          };
        }
        if (state.loopState === 'cooled') {
          return {
            stepKey: `mpn-s2-dip-${nextPos.id}`,
            fromSelector: '[data-testid="mpn-inoculating-loop"]',
            toSelector: `[data-testid="mpn-bglb-src-${nextPos.id}"]`,
            actionType: 'drag',
            label: isAr ? 'اغمس هنا' : 'Dip here',
          };
        }
        return {
          stepKey: `mpn-s2-inoc-${nextPos.id}`,
          fromSelector: '[data-testid="mpn-inoculating-loop"]',
          toSelector: `[data-testid="mpn-bglb-dest-${nextPos.id}"]`,
          actionType: 'drag',
          label: isAr ? 'انقل هنا' : 'Transfer here',
        };
      }
      if (!state.bglbIncubated) {
        return {
          stepKey: 'mpn-s2-incubate',
          fromSelector: '[data-testid="mpn-s2-incubator"]',
          actionType: 'tap',
          label: isAr ? 'اضغط هنا' : 'Incubate here',
        };
      }
      return {
        stepKey: 'mpn-s2-next',
        fromSelector: '[data-testid="mpn-next-scene3"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.selectedMpnResult === null) {
      return {
        stepKey: 'mpn-s3-table',
        fromSelector: '[data-testid="mpn-reference-table"]',
        actionType: 'tap',
        label: isAr ? 'اختر النتيجة' : 'Pick MPN',
      };
    }
    if (state.selectedVerdict === null) {
      return {
        stepKey: 'mpn-s3-verdict',
        fromSelector: '[data-testid="mpn-verdict-pass"]',
        actionType: 'tap',
        label: isAr ? 'اختر القرار' : 'Select verdict',
      };
    }
    return {
      stepKey: 'mpn-s3-submit',
      fromSelector: '[data-testid="mpn-submit-verdict"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [
    isExamMode,
    resultModalOpen,
    labPadOpen,
    isAr,
    state.activeScene,
    state.tubes,
    state.pipetteState,
    state.lstIncubated,
    state.s2Phase,
    state.loopState,
    state.bglbIncubated,
    state.selectedMpnResult,
    state.selectedVerdict,
  ]);

  return (
    <div
      data-testid="mpn-workbench"
      className="h-[100dvh] w-full overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      {/* UNIFIED STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={isAr ? 'المختبر' : 'Labs'}
        onBack={onExit}
        onReset={handleReset}
        resetLabel={isAr ? 'إعادة' : 'Reset'}
        goalText={goalText}
        goalIcon={
          <FlaskConical className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="mpn-back-btn"
        resetTestId="mpn-reset-btn"
        goalTestId="mpn-goal-pill"
        extraRightSlot={
          <button
            type="button"
            data-testid="mpn-labpad-btn"
            data-tour="mpn-labpad"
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
      {state.activeScene !== 'track-select' && (
        <div className="shrink-0 px-3 pt-1.5 pb-1 flex items-center justify-center">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/90 border border-slate-200 shadow-xs max-w-full overflow-x-auto scrollbar-none">
            {sceneSteps.map((step) => {
              const isCurrent = numericScene === step.id;
              const isPast = numericScene > step.id;
              return (
                <div
                  key={step.id}
                  data-testid={`mpn-step-${step.id}`}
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
      )}

      {/* FLOATING TOAST FEEDBACK */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="mpn-toast"
          className={`fixed bottom-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[92vw] px-3.5 py-1.5 rounded-2xl border-2 shadow-lg text-xs font-extrabold text-center leading-snug ${
            toast.tone === 'success'
              ? 'bg-emerald-600 border-emerald-700 text-white'
              : toast.tone === 'warning'
              ? 'bg-amber-400 border-amber-600 text-slate-950'
              : toast.tone === 'error'
              ? 'bg-rose-600 border-rose-700 text-white'
              : 'bg-slate-900 border-slate-700 text-white'
          }`}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* MAIN WORKSPACE STAGE */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col px-1.5 sm:px-5 pb-1.5 sm:pb-2 pt-1">
        {state.activeScene === 'track-select' && (
          <div className="flex-1 min-h-0 overflow-y-auto pb-8 flex items-start sm:items-center justify-center">
            <div className="w-full max-w-4xl mx-auto py-3 space-y-5">
              <div className="text-center space-y-1.5">
                <div className="text-xs font-extrabold text-emerald-700 tracking-wide">
                  ISO 4831 · FDA BAM Ch. 4 · APHA 9221
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {isAr
                    ? 'كشف القولونيات بطريقة العدد الأكثر احتمالاً (\u2066MPN — 3×3 Durham Tubes\u2069)'
                    : 'Most Probable Number (MPN) Coliform Detection — 3×3 Durham Tubes'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto">
                  {isAr
                    ? 'اختر مسار العينة لبدء التخفيف المتسلسل 3×3 في مرق \u2066LST\u2069 مع أنابيب درهام والتأكيد باللهب في \u2066BGLB 2%\u2069:'
                    : 'Select your Food, Dairy & Water QC track to perform 3×3 LST presumptive dilution, inverted Durham gas inspection, and BGLB 2% confirmation:'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(['water', 'food'] as const).map((tid) => {
                  const tProfile = MPN_TRACKS[tid];
                  const Icon = tid === 'water' ? Droplets : Milk;
                  return (
                    <button
                      key={tid}
                      type="button"
                      data-testid={`mpn-select-${tid}`}
                      onClick={() => handleSelectTrack(tid)}
                      className="group text-start rounded-2xl bg-white border-2 border-slate-200 hover:border-sky-500 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500">
                          <span className="inline-flex items-center gap-1.5 text-sky-700 font-extrabold">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{tProfile.standardCode}</span>
                          </span>
                          <span dir="ltr" className="font-lab-mono font-extrabold text-slate-700">
                            {tProfile.unit}
                          </span>
                        </div>

                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-sky-700 transition-colors">
                          {tProfile.title[lang]}
                        </h2>

                        <div className="space-y-1.5 text-xs text-slate-700 pt-1">
                          <div>
                            <span className="font-extrabold text-slate-900">
                              {isAr ? 'تخفيفات 3×3: ' : '3×3 Inoculation Sets: '}
                            </span>
                            <span dir="ltr" className="font-lab-mono font-bold text-sky-800">
                              {tProfile.sets.map((s) => s.volumeLabel).join(' · ')}
                            </span>
                          </div>
                          <div>
                            <span className="font-extrabold text-emerald-800">
                              {isAr ? 'معيار القبول: ' : 'QC Limit: '}
                            </span>
                            <span>{tProfile.qcLimitText[lang]}</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-extrabold text-sky-700">
                        <span>
                          {isAr ? 'ابدأ اختبار \u2066MPN 3×3\u2069 الآن' : 'Start 3×3 MPN Assay'}
                        </span>
                        <ForwardIcon className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 3-Phase Microbiology Reference Strip */}
              <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'تسلسل اختبار القولونيات المعياري (\u2066ISO 4831 / FDA BAM / APHA 9221\u2069)'
                      : 'Official Coliform MPN Protocol Chain (ISO 4831 / FDA BAM / APHA 9221)'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg px-3 py-2 bg-amber-950/60 border border-amber-500/40">
                    <div className="font-extrabold text-amber-300">
                      1. {isAr ? 'الاحتمالي (LST Broth)' : 'Presumptive (LST Broth)'}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {isAr
                        ? '\u206635 °C / 24–48 h\u2069 · عكارة + غاز درهام \u2066≥ 10%\u2069'
                        : '35 °C / 24–48 h · Turbidity + Durham gas ≥ 10%'}
                    </div>
                  </div>
                  <div className="rounded-lg px-3 py-2 bg-emerald-950/60 border border-emerald-500/40">
                    <div className="font-extrabold text-emerald-300">
                      2. {isAr ? 'التأكيدي (BGLB 2%)' : 'Confirmed (BGLB 2%)'}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {isAr
                        ? 'عروة ملهّبة · أملاح صفراء + أخضر لامع لتثبيط الكاذب'
                        : 'Flamed loop · Bile + Brilliant Green blocks Gram+'}
                    </div>
                  </div>
                  <div className="rounded-lg px-3 py-2 bg-sky-950/60 border border-sky-500/40">
                    <div className="font-extrabold text-sky-300">
                      3. {isAr ? 'المكتمل / EC Broth' : 'Completed / EC 44.5 °C'}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {isAr
                        ? 'جدول MPN + فاصل ثقة 95% · EC 44.5 °C لـ E. coli'
                        : 'MPN Table + 95% CI · EC 44.5 °C for E. coli'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {state.activeScene === 1 && (
          <MpnScene1Presumptive
            lang={lang}
            state={state}
            onExpelBubble={handleExpelBubble}
            onAttachTip={handleS1AttachTip}
            onAspirateSource={handleS1AspirateSource}
            onDispenseTube={handleS1DispenseTube}
            onEjectTip={handleS1EjectTip}
            onIncubateRack={handleS1IncubateRack}
            onAdvanceToScene2={handleAdvanceToScene2}
          />
        )}

        {state.activeScene === 2 && (
          <MpnScene2Confirmation
            lang={lang}
            state={state}
            onInspectTube={handleS2InspectTube}
            onTogglePresumptive={handleS2TogglePresumptive}
            onEnterBglbPhase={handleS2EnterBglbPhase}
            onHeatLoop={handleS2HeatLoop}
            onCoolLoop={handleS2CoolLoop}
            onDipLstTube={handleS2DipLstTube}
            onTransferBglbTube={handleS2TransferBglbTube}
            onIncubateBglb={handleS2IncubateBglb}
            onAdvanceToScene3={handleAdvanceToScene3}
          />
        )}

        {state.activeScene === 3 && (
          <MpnScene3Verdict
            lang={lang}
            state={state}
            onSetCodeDigit={handleSetCodeDigit}
            onSelectResult={handleSelectResult}
            onSelectVerdict={handleSelectVerdict}
            onSubmitVerdict={handleSubmitVerdict}
          />
        )}
      </main>

      {/* LABPAD MODAL */}
      <MpnLabPadModal
        open={labPadOpen}
        lang={lang}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* STANDARDIZED MPN RESULT & COMPENDIAL SOP DEBRIEF MODAL */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="mpn-coliform-detection"
          testId="mpn-result-modal"
          passed={evaluation.passed}
          accuracyScore={evaluation.accuracyScore}
          xpBadge={evaluation.passed ? `+${MPN_XP_REWARD} XP` : undefined}
          title={
            evaluation.passed
              ? isAr
                ? 'تم اعتماد تقرير MPN للقولونيات بنجاح'
                : 'MPN Coliform Report Verified'
              : isAr
              ? 'تقرير MPN يحتاج مراجعة — تحقق من BGLB 2%'
              : 'MPN Report Needs Review — Verify BGLB 2%'
          }
          subtitle={`${track.standardCode} · Confirmed Code ${evaluation.expectedCode} · 95% CI: ${evaluation.expectedEntry.ciLow}–${evaluation.expectedEntry.ciHigh} ${track.unit}`}
          rows={resultRows}
          diagnoses={resultDiagnoses}
          compendialReference={{
            standardCode: 'ISO 4831 · FDA BAM Ch. 4 · APHA 9221',
            standardTitle: {
              ar: 'تقدير القولونيات بطريقة العدد الأكثر احتمالاً (MPN 3×3 Durham Tubes)',
              en: 'Most Probable Number (MPN) Coliform Enumeration — 3×3 Fermentation Tubes',
            },
            summary: {
              ar: 'تُلقَّح 3 مجموعات تخفيف متسلسلة (3 أنابيب لكل تخفيف) في مرق LST مع أنابيب درهام المقلوبة (35 °C، 24–48 ساعة)، ثم تُؤكَّد الأنابيب الموجبة للغاز في مرق BGLB 2% الأخضر الزمردي لتثبيط البكتيريا موجبة الغرام. وللتحقق من القولونيات البرازية والإشريكية القولونية (E. coli)، تُنقل الأنابيب الموجبة إلى مرق EC Broth عند 44.5 °C لمدة 24 ساعة.',
              en: 'Three serial dilutions (3 replicates each) are inoculated into LST broth with inverted Durham tubes (35 °C, 24–48 h), followed by aseptic loop transfer of gas-positive tubes into selective emerald-green BGLB 2% broth to eliminate false-positive Gram-positive gas producers. For Fecal Coliforms / E. coli confirmation, transfer positive tubes into EC Broth at 44.5 °C for 24 h.',
            },
            whyWeTest: {
              ar: 'توفر تقنية MPN حساسية إحصائية عالية لكشف التلوث الميكروبي المنخفض جداً بالقولونيات في مياه الشرب والحليب المبستر والمنتجات الغذائية قبل طرحها للمستهلك.',
              en: 'The MPN fermentation technique provides high statistical sensitivity for detecting low-level coliform contamination in potable water, pasteurized milk, and processed foods prior to batch release.',
            },
            industries: {
              ar: 'مختبرات مراقبة جودة المياه · مصانع الألبان والبسترة · سلامة الأغذية والمشروبات',
              en: 'Water QC Utilities · Dairy & Pasteurization Plants · Food & Beverage Safety Laboratories',
            },
          }}
          retryLabel={isAr ? 'اختبار MPN عشوائي جديد' : 'New Random MPN Assay'}
          backLabel={isAr ? 'العودة إلى المختبرات' : 'Back to Labs'}
          onRetry={() => closeOverlayCleanly(handleReset)}
          onBack={() => closeOverlayCleanly(onExit)}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
        />
      )}

      <DomGhostDragCue
        active={!isExamMode && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isRtl ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="mpn-ghost-cue"
      />
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Microscope,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MIC_FINAL_CONCENTRATIONS,
  MIC_TRACKS,
  MIC_WELL_IDS,
  MIC_XP_REWARD,
  MicEvaluation,
  MicMicrodilutionState,
  MicScenarioId,
  MicSceneId,
  MicTrackId,
  advanceToInoculationScene,
  advanceToReadingScene,
  aspirateAntibioticStock,
  aspirateBacterialInoculum,
  aspirateCamhbReservoir,
  aspirateSerial50FromWell,
  attachSterileTip,
  completeMicIncubation,
  createInitialMicState,
  dispenseCamhbToWell,
  dispenseSerial50ToWell,
  dispenseStockToA1,
  ejectPipetteToWaste,
  evaluateMicReport,
  inoculateWell,
  markWellInspectedWithMirror,
  pumpMixSerialWell,
  sealMicroplate,
  selectMicVerdict,
  selectMicWell,
  setControlReadings,
  startMicRun,
} from '../../engine/micMicrodilutionEngine';
import { createHistoryState, isLabCraftHistoryState } from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { MicLabPadModal } from './MicLabPadModal';
import { MicScene1SerialDilution } from './MicScene1SerialDilution';
import { MicScene2Inoculate } from './MicScene2Inoculate';
import { MicScene3Reading } from './MicScene3Reading';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { LabModeToggle } from '../LabModeToggle';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface MicMicrodilutionWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

type ToastState = BilingualToastState;

function parseInitialParams(): {
  trackId: MicTrackId;
  scene: MicSceneId;
  scenario: MicScenarioId | null;
} {
  if (typeof window === 'undefined') {
    return { trackId: 'saureus-vancomycin', scene: 'setup', scenario: null };
  }
  const params = new URLSearchParams(window.location.search);
  const tParam = params.get('track');
  const trackId: MicTrackId =
    tParam === 'ecoli-meropenem' ? 'ecoli-meropenem' : 'saureus-vancomycin';

  const sParam = params.get('scene');
  let scene: MicSceneId = 'setup';
  if (sParam === '1') scene = 1;
  else if (sParam === '2') scene = 2;
  else if (sParam === '3') scene = 3;

  const scParam = params.get('scenario');
  const validScenarios: MicScenarioId[] = [
    'susceptible',
    'intermediate',
    'resistant',
    'invalid-sc-turbid',
    'invalid-gc-clear',
  ];
  const scenario = validScenarios.includes(scParam as MicScenarioId)
    ? (scParam as MicScenarioId)
    : null;

  return { trackId, scene, scenario };
}

export function MicMicrodilutionWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}: MicMicrodilutionWorkbenchProps) {
  const { lang, toggleLang } = useI18n();
  const isAr = lang === 'ar';

  const init = useMemo(() => parseInitialParams(), []);
  const [pendingTrack, setPendingTrack] = useState<MicTrackId>(init.trackId);
  const [state, setState] = useState<MicMicrodilutionState>(() =>
    createInitialMicState(init.trackId, init.scene, init.scenario)
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<MicEvaluation | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const overlayPushedRef = useRef(false);
  const diagnostics = useLabDiagnosticsOptional();
  const { isRealistic, shouldShowAlert, logMistake, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount, triggerShowMe } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (
      isRealistic ||
      resultModalOpen ||
      labPadOpen ||
      state.submitted ||
      state.scene === 'setup'
    ) {
      return null;
    }

    if (state.scene === 1) {
      if (!state.pipette.hasTip) {
        return {
          stepKey: 'mic-s1-tip',
          fromSelector: '[data-testid="mic-pipette"]',
          toSelector: '[data-testid="mic-tip-box"]',
          actionType: 'drag',
          label: isAr ? 'ركّب رأساً معقماً' : 'Mount sterile tip',
        };
      }
      if (!state.camhbLoadedAll) {
        const nextCamhbWell = state.wells.find((w) => !w.hasCamhb);
        if (state.pipette.liquid !== 'camhb') {
          return {
            stepKey: 'mic-s1-asp-camhb',
            fromSelector: '[data-testid="mic-pipette"]',
            toSelector: '[data-testid="mic-camhb-reservoir"]',
            actionType: 'drag',
            label: isAr ? 'اسحب CAMHB' : 'Aspirate CAMHB',
          };
        }
        if (nextCamhbWell) {
          return {
            stepKey: `mic-s1-disp-camhb-${nextCamhbWell.id}`,
            fromSelector: '[data-testid="mic-pipette"]',
            toSelector: `[data-testid="mic-well-${nextCamhbWell.id}"]`,
            actionType: 'drag',
            label: isAr ? 'وزّع المرق' : 'Dispense broth',
          };
        }
      }
      if (!state.stockLoadedA1) {
        if (
          state.pipette.tipKind !== 'stock' &&
          state.pipette.tipKind !== 'none'
        ) {
          return {
            stepKey: 'mic-s1-eject-for-stock',
            fromSelector: '[data-testid="mic-pipette"]',
            toSelector: '[data-testid="mic-waste-bin"]',
            actionType: 'drag',
            label: isAr ? 'تخلّص من الرأس' : 'Eject tip',
          };
        }
        if (state.pipette.liquid !== 'stock') {
          return {
            stepKey: 'mic-s1-asp-stock',
            fromSelector: '[data-testid="mic-pipette"]',
            toSelector: '[data-testid="mic-stock-vial"]',
            actionType: 'drag',
            label: isAr ? 'اسحب المضاد' : 'Aspirate stock',
          };
        }
        const a1Id = MIC_WELL_IDS[0];
        return {
          stepKey: 'mic-s1-disp-a1',
          fromSelector: '[data-testid="mic-pipette"]',
          toSelector: `[data-testid="mic-well-${a1Id}"]`,
          actionType: 'drag',
          label: isAr ? 'أضف لـ A1' : 'Add to A1',
        };
      }
      if (state.pendingMixWell !== null) {
        const mw = state.wells[state.pendingMixWell];
        if (mw) {
          return {
            stepKey: `mic-s1-mix-${mw.id}`,
            fromSelector: `[data-testid="mic-well-${mw.id}"]`,
            actionType: 'tap',
            label: isAr ? 'امزج 3 مرات' : 'Mix 3×',
          };
        }
      }
      if (!state.final50DiscardedToWaste) {
        if (state.serialCursor < 10) {
          const srcId = MIC_WELL_IDS[state.serialCursor];
          if (state.pipette.liquid !== 'serial-50') {
            return {
              stepKey: `mic-s1-asp-ser-${srcId}`,
              fromSelector: '[data-testid="mic-pipette"]',
              toSelector: `[data-testid="mic-well-${srcId}"]`,
              actionType: 'drag',
              label: isAr ? 'اسحب 50 µL' : 'Aspirate 50 µL',
            };
          }
          if (state.serialCursor < 9) {
            const dstId = MIC_WELL_IDS[state.serialCursor + 1];
            return {
              stepKey: `mic-s1-disp-ser-${dstId}`,
              fromSelector: '[data-testid="mic-pipette"]',
              toSelector: `[data-testid="mic-well-${dstId}"]`,
              actionType: 'drag',
              label: isAr ? 'انقل 50 µL' : 'Transfer 50 µL',
            };
          }
        }
        return {
          stepKey: 'mic-s1-discard-50',
          fromSelector: '[data-testid="mic-pipette"]',
          toSelector: '[data-testid="mic-waste-bin"]',
          actionType: 'drag',
          label: isAr ? 'تخلّص من 50 µL' : 'Discard 50 µL',
        };
      }
      return {
        stepKey: 'mic-s1-next',
        fromSelector: '[data-testid="mic-advance-scene2-btn"]',
        actionType: 'tap',
        label: isAr ? 'المشهد التالي' : 'Next scene',
      };
    }

    if (state.scene === 2) {
      if (state.inoculatedCount < 11) {
        if (!state.pipette.hasTip) {
          return {
            stepKey: 'mic-s2-tip',
            fromSelector: '[data-testid="mic-s2-pipette"]',
            toSelector: '[data-testid="mic-s2-tip-box"]',
            actionType: 'drag',
            label: isAr ? 'ركّب رأساً' : 'Mount tip',
          };
        }
        if (state.pipette.liquid !== 'inoculum') {
          return {
            stepKey: 'mic-s2-asp-inoc',
            fromSelector: '[data-testid="mic-s2-pipette"]',
            toSelector: '[data-testid="mic-inoculum-tube"]',
            actionType: 'drag',
            label: isAr ? 'اسحب اللقاح' : 'Aspirate inoculum',
          };
        }
        const dstId = MIC_WELL_IDS[state.inoculatedCount];
        return {
          stepKey: `mic-s2-inoc-${dstId}`,
          fromSelector: '[data-testid="mic-s2-pipette"]',
          toSelector: `[data-testid="mic-well-${dstId}"]`,
          actionType: 'drag',
          label: isAr ? 'لقّح البئر' : 'Inoculate well',
        };
      }
      if (!state.plateSealed) {
        const midWellId = MIC_WELL_IDS[5];
        return {
          stepKey: 'mic-s2-seal',
          fromSelector: '[data-testid="mic-plate-seal"]',
          toSelector: `[data-testid="mic-well-${midWellId}"]`,
          actionType: 'drag',
          label: isAr ? 'أغلق الصفيحة' : 'Seal plate',
        };
      }
      if (!state.plateIncubated) {
        return {
          stepKey: 'mic-s2-incubate',
          fromSelector: '[data-testid="mic-sealed-plate-drag"]',
          toSelector: '[data-testid="mic-incubator"]',
          actionType: 'drag',
          label: isAr ? 'أدخل الحاضنة' : 'Incubate plate',
        };
      }
      return {
        stepKey: 'mic-s2-next',
        fromSelector: '[data-testid="mic-advance-scene3-btn"]',
        actionType: 'tap',
        label: isAr ? 'اقرأ MIC' : 'Read MIC',
      };
    }

    if (state.inspectedWellIndices.length < 2) {
      const gcId = MIC_WELL_IDS[10];
      return {
        stepKey: 'mic-s3-inspect',
        fromSelector: `[data-testid="mic-read-well-${gcId}"]`,
        actionType: 'tap',
        label: isAr ? 'افحص الآبار' : 'Inspect wells',
      };
    }
    if (
      state.selectedVerdict === null ||
      state.gcControlReport === null ||
      state.scControlReport === null
    ) {
      return {
        stepKey: 'mic-s3-report',
        fromSelector: '[data-testid="mic-open-report-cta"]',
        actionType: 'tap',
        label: isAr ? 'افتح التقرير' : 'Open report',
      };
    }
    return {
      stepKey: 'mic-s3-submit',
      fromSelector: '[data-testid="mic-submit-report-btn"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [isRealistic, resultModalOpen, labPadOpen, isAr, state]);

  const showToast = useCallback((tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
    if ((tone === 'warning' || tone === 'error') && !shouldShowAlert) return;
    setToast({ id: Date.now(), tone, message: toLocalizedToast(msgOrAr, en) });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3800);
  }, [shouldShowAlert]);

  useEffect(() => {
    return () => {
      stopNarration();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Browser back-button safe overlay stack
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(createHistoryState(2, 'mic_overlay'), '');
      overlayPushedRef.current = true;
    } catch {
      // ignore
    }
  }, []);

  const closeOverlayCleanly = useCallback((closeFn: () => void) => {
    closeFn();
    if (overlayPushedRef.current) {
      overlayPushedRef.current = false;
      try {
        window.history.back();
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (labPadOpen) {
        overlayPushedRef.current = false;
        setLabPadOpen(false);
        return;
      }
      if (resultModalOpen) {
        overlayPushedRef.current = false;
        setResultModalOpen(false);
        return;
      }
      if (isLabCraftHistoryState(e.state) && e.state.route === 'dashboard') {
        onExit();
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [labPadOpen, resultModalOpen, onExit]);

  const track = MIC_TRACKS[state.trackId];

  // ============================================================================
  // RUN LAUNCH & SCENE 1 HANDLERS
  // ============================================================================

  useEffect(() => {
    if (state.camhbLoadedAll && state.stockLoadedA1) {
      markStepDone?.('load-camhb-and-drug');
    }
    if (state.serialCursor >= 10 && state.final50DiscardedToWaste) {
      markStepDone?.('serial-dilute-and-discard');
    }
    if (state.plateSealed && state.plateIncubated) {
      markStepDone?.('inoculate-and-seal');
    }
    if (evaluation !== null) {
      markStepDone?.('mirror-read-mic');
    }
  }, [
    markStepDone,
    state.camhbLoadedAll,
    state.stockLoadedA1,
    state.serialCursor,
    state.final50DiscardedToWaste,
    state.plateSealed,
    state.plateIncubated,
    evaluation,
  ]);

  const handleStartRun = useCallback(() => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setEvaluation(null);
    setResultModalOpen(false);
    setState(startMicRun(pendingTrack, init.scenario));
    void narrateCue('mic_scene1_dilute', lang);
  }, [diagnostics, pendingTrack, init.scenario, lang]);

  const handleAttachTip = useCallback(() => {
    setState((prev) => {
      const res = attachSterileTip(prev);
      if (res.changed) labAudio.playPipetteSnap();
      return res.next;
    });
  }, []);

  const handleEjectToWaste = useCallback(() => {
    setState((prev) => {
      const res = ejectPipetteToWaste(prev);
      if (res.changed) {
        labAudio.playTipEject();
        if (res.feedbackKey === 'final_50_discarded') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'تم التخلص من آخر 50 µL من A10 في سلة النفايات ✓ (جميع الآبار عند 50 µL)', en: 'Final 50 µL from A10 discarded to biohazard waste ✓ (equal 50 µL per well)' }
          );
          void narrateCue('step_mic_serial_ready', lang);
        }
      }
      return res.next;
    });
  }, [isAr, lang, showToast]);

  const handleAspirateCamhb = useCallback(() => {
    setState((prev) => {
      const res = aspirateCamhbReservoir(prev);
      if (res.changed) {
        labAudio.playLiquidDrop();
        showToast(
          'info',
          { ar: 'تم سحب وسط CAMHB — مرّر الماصّة عبر A2–A11 (50 µL) و A12 (100 µL)', en: 'CAMHB aspirated — glide smoothly across A2–A11 (50 µL) and A12 SC (100 µL)' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleDispenseCamhb = useCallback(
    (wellIndex: number) => {
      setState((prev) => {
        const res = dispenseCamhbToWell(prev, wellIndex);
        if (res.changed) {
          labAudio.playSoftPop();
          if (res.feedbackKey === 'camhb_all_loaded') {
            labAudio.playSuccess();
            showToast(
              'success',
              { ar: 'تم تحميل CAMHB في A2–A12 ✓ — بدّل الطرف في سلة النفايات قبل سحب المضاد 2×', en: 'CAMHB loaded in A2–A12 ✓ — eject tip in waste bin before aspirating 2× antibiotic stock' }
            );
          }
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleAspirateStock = useCallback(() => {
    setState((prev) => {
      const res = aspirateAntibioticStock(prev);
      if (res.violation) {
        if (!isRealistic) labAudio.playError();
        logMistake?.({
          id: `mistake-mic-${res.violation.code}`,
          code: res.violation.code,
          severity: 'major',
          stepNumber: 1,
          whatWentWrong: res.violation.label,
          whyThisHappened: {
            ar: 'استخدام طرف ملوث أو خطوة غير مرتبة يفسد تدرج التراكيز 1:2 في آبار CLSI M07.',
            en: 'Tip carryover or out-of-order pipetting corrupts the 1:2 antibiotic dilution gradient.',
          },
          whatIsCorrect: {
            ar: 'تخلص من الطرف بعد تحميل CAMHB وركّب طرفاً معقماً جديداً لسحب المضاد 2×.',
            en: 'Eject the CAMHB tip to biohazard waste and mount a fresh sterile tip for 2× antibiotic stock.',
          },
        });
        showToast('warning', res.violation.label);
      } else if (res.changed) {
        labAudio.playLiquidDrop();
        showToast(
          'info',
          { ar: 'تم سحب 100 µL من محلول المضاد الحيوي 2× (64 µg/mL) — فرّغه في A1', en: '100 µL of 2× Antibiotic Stock (64 µg/mL) aspirated — dispense into A1' }
        );
      }
      return res.next;
    });
  }, [isRealistic, logMistake, showToast]);

  const handleDispenseStockA1 = useCallback(() => {
    setState((prev) => {
      const res = dispenseStockToA1(prev);
      if (res.changed) {
        labAudio.playSuccess();
        showToast(
          'success',
          { ar: 'تم وضع 100 µL في A1 (64 µg/mL 2×) — ابدأ التخفيف 1:2 من A1 إلى A10 مع المزج 3 مرات', en: '100 µL loaded in A1 (64 µg/mL 2×) — begin 1:2 serial dilution A1 → A10 with 3× mixing' }
        );
      }
      return res.next;
    });
  }, [showToast]);

  const handleAspirateSerial = useCallback((wellIndex: number) => {
    setState((prev) => {
      const res = aspirateSerial50FromWell(prev, wellIndex);
      if (res.changed) labAudio.playLiquidDrop();
      return res.next;
    });
  }, []);

  const handleDispenseSerial = useCallback(
    (wellIndex: number) => {
      setState((prev) => {
        const res = dispenseSerial50ToWell(prev, wellIndex);
        if (res.violation) {
          if (!isRealistic) labAudio.playError();
          logMistake?.({
            id: `mistake-mic-${res.violation.code}`,
            code: res.violation.code,
            severity: 'major',
            stepNumber: 2,
            whatWentWrong: res.violation.label,
            whyThisHappened: {
              ar: 'نقل حجم غير ممزوج أو تجاوز A10 يخرّب سلسلة التراكيز النصفية 1:2 (32 → 0.06 µg/mL).',
              en: 'Transferring unmixed fluid or skipping A10 waste disposal distorts the 1:2 serial dilution series.',
            },
            whatIsCorrect: {
              ar: 'امزج كل بئر 3 مرات قبل سحب 50 µL إلى البئر التالي وتخلّص من آخر 50 µL من A10 في النفايات.',
              en: 'Mix each well 3× before aspirating 50 µL to the next well and discard final 50 µL from A10.',
            },
          });
          showToast('error', res.violation.label);
        } else if (res.changed) {
          labAudio.playSoftPop();
        }
        return res.next;
      });
    },
    [isRealistic, logMistake, showToast]
  );

  const handlePumpMixWell = useCallback((wellIndex: number) => {
    setState((prev) => {
      const res = pumpMixSerialWell(prev, wellIndex);
      if (res.changed) {
        if (res.feedbackKey === 'serial_well_mixed') {
          labAudio.playSuccess();
        } else {
          labAudio.playSoftPop();
        }
      }
      return res.next;
    });
  }, []);

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToInoculationScene(prev));
    void narrateCue('mic_scene2_inoculate', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 2 HANDLERS
  // ============================================================================

  const handleAspirateInoculum = useCallback(() => {
    setState((prev) => {
      const res = aspirateBacterialInoculum(prev);
      if (res.changed) {
        labAudio.playLiquidDrop();
        showToast(
          'info',
          { ar: 'تم سحب 50 µL لقاح معايَر — مرّر الماصّة عبر A11 (GC) ثم A10 ← A1 وتجنّب A12 (SC)', en: '50 µL inoculum aspirated — dispense into A11 (GC) & A10 → A1 (keep A12 SC sterile!)' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleInoculateWell = useCallback(
    (wellIndex: number) => {
      setState((prev) => {
        const res = inoculateWell(prev, wellIndex);
        if (res.violation) {
          if (!isRealistic) labAudio.playError();
          logMistake?.({
            id: `mistake-mic-${res.violation.code}`,
            code: res.violation.code,
            severity: 'critical',
            stepNumber: 3,
            whatWentWrong: res.violation.label,
            whyThisHappened: {
              ar: 'تلقيح بئر شاهد العقامة A12 (SC) أو التلقيح من التركيز الأعلى للأقل ينقل مضاداً أو يلوّث الشاهد.',
              en: 'Inoculating Sterility Control A12 or inoculating high-to-low carries antibiotic backward or ruins SC.',
            },
            whatIsCorrect: {
              ar: 'ابدأ من A11 (GC) ثم A10 نحو A1 من الأقل تركيزاً للأعلى واترك A12 (SC) خالياً من البكتيريا.',
              en: 'Inoculate A11 (GC) then A10 → A1 (lowest to highest drug) and leave A12 (SC) strictly sterile.',
            },
          });
          showToast('error', res.violation.label);
        } else if (res.changed) {
          labAudio.playSoftPop();
          if (res.feedbackKey === 'inoculation_all_done') {
            labAudio.playSuccess();
            showToast(
              'success',
              { ar: 'تم تلقيح الآبار A1–A11 (100 µL · 5×10⁵ CFU/mL) ✓ — اسحب الغطاء اللاصق للصفيحة', en: 'All 11 wells inoculated (100 µL · 5×10⁵ CFU/mL) ✓ — drag adhesive seal onto plate' }
            );
          }
        }
        return res.next;
      });
    },
    [isRealistic, logMistake, showToast]
  );

  const handleSealPlate = useCallback(() => {
    setState((prev) => {
      const res = sealMicroplate(prev);
      if (res.changed) {
        labAudio.playSuccess();
        showToast(
          'success',
          { ar: 'تم ختم الصفيحة لمنع التبخّر ✓ — اسحبها الآن إلى حاضنة 35 °C الهوائية', en: 'Microplate sealed against evaporation ✓ — drag sealed plate into 35 °C Incubator' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleCompleteIncubation = useCallback(() => {
    setState((prev) => {
      const res = completeMicIncubation(prev);
      if (res.changed) {
        labAudio.playSuccess();
        showToast(
          'success',
          { ar: 'اكتمل الحضن الهوائي عند 35 °C ✓ — افتح مرآة القراءة السفلية لتحديد MIC', en: '35 °C incubation complete ✓ — advance to Dark-Field Reading Mirror & MIC Verdict' }
        );
        void narrateCue('step_mic_incubated', lang);
      }
      return res.next;
    });
  }, [isAr, lang, showToast]);

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToReadingScene(prev));
    void narrateCue('mic_scene3_mirror', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 3 HANDLERS & EVALUATION
  // ============================================================================

  const handleSubmitReport = useCallback(() => {
    const res = evaluateMicReport(state);
    for (const v of res.evaluation.violations) {
      logMistake?.({
        id: `mistake-mic-${v.code}`,
        code: v.code,
        severity: v.points >= 15 ? 'critical' : 'major',
        pointsLost: v.points,
        whatWentWrong: v.label,
        whyThisHappened: {
          ar: 'الخطأ في التخفيف المتسلسل 1:2 أو تلقيح الشاهد العقيم A12 أو قراءة MIC يؤثر على اختيار الجرعة العلاجية.',
          en: 'Serial dilution errors, A12 SC contamination, or misreading MIC alters clinical dose selection.',
        },
        whatIsCorrect: {
          ar: 'نفّذ التخفيف 1:2 بدقة، القّح من A10 نحو A1، واقرأ أول بئر رائق بعد التحقق من A11 GC و A12 SC.',
          en: 'Perform 1:2 serial dilution, inoculate A10 → A1, and pick the lowest clear well after validating GC & SC.',
        },
      });
    }
    if (!res.evaluation.micWellCorrect || !res.evaluation.verdictCorrect || !res.evaluation.controlsMarkedCorrect) {
      logMistake?.({
        id: 'mistake-mic-verdict',
        code: 'wrong-submission-verdict',
        severity: 'critical',
        stepNumber: 4,
        whatWentWrong: {
          ar: 'تحديد بئر MIC أو حالة الشواهد (GC/SC) أو تصنيف CLSI M100 (S/I/R) غير مطابق للصفيحة.',
          en: 'Selected MIC well, QC control status (GC/SC), or CLSI M100 category (S/I/R) did not match plate growth.',
        },
        whyThisHappened: {
          ar: 'MIC هو أقل تركيز يُظهر صفاءً تاماً؛ اختيار أعلى بئر عكر أو تجاهل عكارة A12 يُصدر تقريراً سريرياً خاطئاً.',
          en: 'Confusing the highest turbid well with the lowest completely clear well or ignoring invalid QC leads to therapy failure.',
        },
        whatIsCorrect: {
          ar: 'تحقق من A11 (+) و A12 (−) أولاً ثم اختر أول بئر رائق وحدد فئة CLSI M100 وفق جدول نقاط القطع.',
          en: 'Confirm A11 (+) and A12 (−) first, then pick the lowest clear well and match CLSI M100 breakpoints.',
        },
      });
    }
    setState(res.next);
    setEvaluation(res.evaluation);
    pushOverlayHistory();
    setResultModalOpen(true);

    if (res.evaluation.passed) {
      labAudio.playSuccessFanfare();
      void narrateCue('verdict_mic_pass', lang);
    } else {
      labAudio.playFailureTone();
      void narrateCue('verdict_mic_fail', lang);
    }
    onCompleted(res.evaluation.score, res.evaluation.passed);
  }, [state, logMistake, pushOverlayHistory, lang, onCompleted]);

  const handleRetryNewSample = useCallback(() => {
    closeOverlayCleanly(() => setResultModalOpen(false));
    diagnostics?.resetDiagnostics();
    setEvaluation(null);
    setState(createInitialMicState(state.trackId, 'setup', null));
  }, [closeOverlayCleanly, diagnostics, state.trackId]);

  const verdictLabel = (v: MicMicrodilutionState['selectedVerdict']) => {
    if (v === 'S') return isAr ? 'حساس — Susceptible (S)' : 'Susceptible (S)';
    if (v === 'I') return isAr ? 'متوسط — Intermediate (I)' : 'Intermediate (I)';
    if (v === 'R') return isAr ? 'مقاوم — Resistant (R)' : 'Resistant (R)';
    if (v === 'invalid-qc') return isAr ? 'فشل ضبط الجودة — Invalid QC' : 'Invalid QC Run — Repeat';
    return '—';
  };

  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    if (!evaluation) return [];
    const expectedMicText =
      evaluation.expectedMicWellIndex !== null && evaluation.expectedMicValueUgMl !== null
        ? `${MIC_WELL_IDS[evaluation.expectedMicWellIndex]} (${evaluation.expectedMicValueUgMl} µg/mL)`
        : isAr
        ? 'غير صالح (فشل QC)'
        : 'N/A (Invalid QC)';
    const userMicText =
      state.selectedVerdict === 'invalid-qc'
        ? isAr
          ? 'غير مطبق (فشل QC)'
          : 'N/A (Invalid QC)'
        : state.selectedMicWellIndex !== null
        ? `${MIC_WELL_IDS[state.selectedMicWellIndex]} (${MIC_FINAL_CONCENTRATIONS[state.selectedMicWellIndex]} µg/mL)`
        : '—';

    return [
      {
        id: 'track-qc',
        parameter: isAr ? 'المسار السريري وسلالة QC' : 'Clinical Pairing & QC Ref',
        target: `${track.shortBadge[lang]} · ${track.qcStrain}`,
        yours: track.incubationHoursLabel[lang],
        inSpec: true,
        monoValues: false,
      },
      {
        id: 'controls',
        parameter: isAr ? 'شواهد الجودة (A11 GC / A12 SC)' : 'Controls (A11 GC / A12 SC)',
        target: evaluation.controlsValidExpected
          ? 'GC (+) · SC (−)'
          : state.scenarioId === 'invalid-sc-turbid'
          ? 'GC (+) · SC (+) [Invalid]'
          : 'GC (−) · SC (−) [Invalid]',
        yours: `GC (${state.gcControlReport === 'positive' ? '+' : '−'}) · SC (${
          state.scControlReport === 'turbid' ? '+' : '−'
        })`,
        inSpec: evaluation.controlsMarkedCorrect,
      },
      {
        id: 'mic-well',
        parameter: isAr ? 'بئر التركيز المثبّط الأصغري (MIC)' : 'Exact MIC Well',
        target: expectedMicText,
        yours: userMicText,
        inSpec: evaluation.micWellCorrect,
      },
      {
        id: 'clsi-verdict',
        parameter: isAr ? 'تصنيف CLSI M100 النهائي' : 'CLSI M100 Category',
        target: verdictLabel(evaluation.expectedVerdict),
        yours: verdictLabel(state.selectedVerdict),
        inSpec: evaluation.verdictCorrect,
        monoValues: false,
      },
    ];
  }, [evaluation, track, state, lang, isAr]);

  const diagnosisItems: StudioDiagnosisItem[] = useMemo(() => {
    if (!evaluation) return [];
    const items: StudioDiagnosisItem[] = [
      {
        id: 'clinical-debrief',
        severity: evaluation.passed ? 'success' : 'error',
        title: isAr ? 'التقييم الميكروبيولوجي السريري (CLSI M07 / M100)' : 'Clinical Debrief (CLSI M07 / M100)',
        body: evaluation.debriefSummary[lang],
      },
    ];

    if (evaluation.clickedHighestTurbidMistake) {
      items.push({
        id: 'highest-turbid-mistake',
        severity: 'warning',
        title: isAr
          ? 'انتبه للخطأ الأشهر في قراءة MIC!'
          : 'Classic MIC Reading Pitfall Detected!',
        body: isAr
          ? 'اخترتَ أعلى بئر عكر يحتوي على زر جرثومي بدلاً من أقل بئر رائق تماماً. تذكّر دائماً: MIC هو أقل تركيز يُثبّط النمو المرئي بالكامل (أول بئر رائق قبل ظهور الأزرار الجرثومية).'
          : 'You tapped the highest turbid well showing a bacterial button instead of the lowest crystal-clear well. Remember: MIC is strictly defined as the lowest concentration with complete visual inhibition.',
      });
    }

    items.push({
      id: 'mic-vs-mbc',
      severity: 'success',
      title: isAr
        ? 'التمييز السريري بين MIC و MBC'
        : 'Clinical Distinction: MIC vs. MBC',
      body: isAr
        ? 'يقيس MIC (التركيز المثبّط الأصغري) أقل تركيز يوقف النمو المرئي في المرق، أما MBC (التركيز القاتل الأصغري) فهو أقل تركيز يقتل ≥ 99.9% من الجراثيم ويُحدَّد بإعادة زرع الآبار الرائقة على وسط آغار صلب خالٍ من المضاد الحيوي.'
        : 'MIC (Minimum Inhibitory Concentration) measures the lowest concentration inhibiting visible broth growth, whereas MBC (Minimum Bactericidal Concentration) is the lowest concentration killing ≥ 99.9% of viable cells, verified by subculturing clear wells onto drug-free agar.',
    });

    for (const v of evaluation.violations) {
      items.push({
        id: `violation-${v.code}`,
        severity: 'warning',
        title: isAr ? `مخالفة بروتوكول (−${v.points} نقطة)` : `SOP Deviation (−${v.points} pts)`,
        body: v.label[lang],
      });
    }
    return items;
  }, [evaluation, lang, isAr]);

  const progressSteps = [
    { id: 1 as const, label: isAr ? '١. التخفيف 1:2' : '1. 1:2 Dilution' },
    { id: 2 as const, label: isAr ? '٢. التلقيح والحضن' : '2. Inoculate & Incubate' },
    { id: 3 as const, label: isAr ? '٣. المرآة و MIC' : '3. Mirror & MIC' },
  ];

  return (
    <div
      className="h-[100dvh] w-full flex flex-col bg-slate-50 overflow-hidden select-none"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* ================= TOP NAVIGATION HEADER ================= */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            data-testid="mic-exit-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-extrabold cursor-pointer shrink-0"
          >
            {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{isAr ? 'الكتالوج' : 'Catalog'}</span>
          </button>

          {state.scene !== 'setup' && (
            <button
              type="button"
              onClick={() => setState(createInitialMicState(state.trackId, 'setup', null))}
              title={isAr ? 'تبديل المسار السريري' : 'Switch Pathogen Track'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isAr ? 'تبديل المسار' : 'Switch Track'}</span>
            </button>
          )}
        </div>

        {/* Center Clinical Pairing Indicator */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-extrabold truncate max-w-[40%]">
          <FlaskConical className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          <span className="truncate" dir="ltr">
            MIC · {track.shortBadge[lang]}
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="hidden md:block">
            <LabModeToggle compact testIdPrefix="mic-header-mode" />
          </div>

          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              pushOverlayHistory();
              setLabPadOpen(true);
            }}
            data-tour="labpad-trigger"
            data-testid="mic-labpad-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">LabPad</span>
          </button>

          {!isRealistic && state.scene !== 'setup' && (
            <button
              type="button"
              onClick={triggerShowMe}
              data-testid="mic-show-me-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-extrabold cursor-pointer"
            >
              <span>{isAr ? '؟ أرني' : '? Show Me'}</span>
            </button>
          )}

          {onRequestTour && (
            <button
              type="button"
              onClick={onRequestTour}
              title={isAr ? 'دليل المختبر' : 'Lab Guide'}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'دليل' : 'Guide'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              diagnostics?.resetDiagnostics();
              setState(
                state.scene === 'setup'
                  ? createInitialMicState(pendingTrack, 'setup', null)
                  : startMicRun(state.trackId, null)
              );
            }}
            title={isAr ? 'إعادة التجربة' : 'Reset'}
            className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sky-700 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-extrabold cursor-pointer"
          >
            {isAr ? 'EN' : 'عربي'}
          </button>
        </div>
      </header>

      {/* Mobile Compact Track Strip */}
      <div className="sm:hidden shrink-0 bg-slate-100 border-b border-slate-200 px-3 py-1 flex items-center justify-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-extrabold" dir="ltr">
          <FlaskConical className="w-3 h-3 text-teal-400" />
          <span>MIC · {track.shortBadge[lang]}</span>
        </span>
      </div>

      {/* 3-Stage Single-Row Progress Strip */}
      {state.scene !== 'setup' && (
        <div className="shrink-0 bg-white border-b border-slate-200 px-2 sm:px-4 py-1.5 flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto">
          {progressSteps.map((item) => {
            const active = state.scene === item.id;
            const completed = typeof state.scene === 'number' && state.scene > item.id;
            return (
              <div
                key={item.id}
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] sm:text-xs font-extrabold border whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                    : completed
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                {completed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl shadow-lg border text-xs sm:text-sm font-extrabold max-w-[92vw] text-center pointer-events-none"
          style={{
            backgroundColor:
              toast.tone === 'success'
                ? '#ecfdf5'
                : toast.tone === 'warning'
                ? '#fffbeb'
                : toast.tone === 'error'
                ? '#fff1f2'
                : '#f0fdfa',
            borderColor:
              toast.tone === 'success'
                ? '#6ee7b7'
                : toast.tone === 'warning'
                ? '#fcd34d'
                : toast.tone === 'error'
                ? '#fda4af'
                : '#5eead4',
            color:
              toast.tone === 'success'
                ? '#065f46'
                : toast.tone === 'warning'
                ? '#92400e'
                : toast.tone === 'error'
                ? '#9f1239'
                : '#115e59',
          }}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* ================= PRE-BENCH CLINICAL TRACK SELECTOR ================= */}
      {state.scene === 'setup' && (
        <div
          data-testid="mic-track-selector"
          className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6"
        >
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-2">
              <div className="flex items-center gap-2 text-teal-700 text-xs font-black">
                <ShieldCheck className="w-4 h-4" />
                <span>CLSI M07 · CLSI M100 · 96-Well Broth Microdilution</span>
              </div>
              <h1 className="text-lg sm:text-2xl font-black text-slate-900">
                {isAr
                  ? 'اختر المسار السريري ونقاط القطع (CLSI M100)'
                  : 'Select Clinical Pathogen / Antibiotic Track (CLSI M100)'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isAr
                  ? 'تُخصّص كل جلسة بشكل عشوائي عزلة سريرية حقيقية: حساسة (S)، متوسطة (I)، مقاومة (R)، أو فشل ضبط جودة نادر (SC عكر أو GC رائق) لاختبار يقظتك المخبرية.'
                  : 'Each run randomizes a realistic clinical isolate — Susceptible (S), Intermediate (I), Resistant (R), or an occasional Invalid QC run (turbid SC or failed GC) to train authentic QC vigilance.'}
              </p>
              <div className="mt-2 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  {isAr ? 'اختر وضع التشغيل:' : 'Select Execution Mode:'}
                </span>
                <LabModeToggle testIdPrefix="mic-setup-mode" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['saureus-vancomycin', 'ecoli-meropenem'] as const).map((tId) => {
                const spec = MIC_TRACKS[tId];
                const selected = pendingTrack === tId;
                return (
                  <button
                    key={tId}
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      setPendingTrack(tId);
                    }}
                    data-testid={`mic-track-${tId}`}
                    className={`text-start rounded-2xl border-2 p-4 transition cursor-pointer flex flex-col gap-2.5 ${
                      selected
                        ? 'bg-teal-50/70 border-teal-500 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                          tId === 'saureus-vancomycin'
                            ? 'bg-sky-50 border-sky-200 text-sky-700'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}
                      >
                        <Microscope className="w-5 h-5" />
                      </div>
                      <span
                        className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono text-xs font-black"
                        dir="ltr"
                      >
                        QC · {spec.qcStrain}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-black text-slate-900">
                        {spec.title[lang]}
                      </h2>
                      <p className="text-xs font-extrabold text-teal-800 mt-1">
                        {spec.breakpointsSummary[lang]}
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {spec.description[lang]}
                    </p>
                    <div className="text-[11px] font-mono font-bold text-slate-500 pt-1 border-t border-slate-200/70" dir="ltr">
                      A1→A10: 32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 0.06 µg/mL
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Workflow Summary & Launch Button */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-teal-400">
                  {isAr ? 'مراحل المختبر اليدوي (100% باللمس والسحب):' : '100% Tactile Zero-Button Workflow:'}
                </div>
                <div className="text-xs sm:text-sm font-mono text-slate-200" dir="ltr">
                  1. CAMHB + 1:2 Serial (A1→A10→Waste) → 2. 5×10⁵ Inoculum & Seal → 3. Dark-Field Mirror & CLSI M100
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartRun}
                data-testid="mic-start-run-btn"
                className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-sm shadow-sm cursor-pointer"
              >
                <span>{isAr ? 'بدء اختبار التخفيف الميكروي MIC' : 'Start Broth Microdilution MIC'}</span>
                {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SCENE 1 ================= */}
      {state.scene === 1 && (
        <MicScene1SerialDilution
          state={state}
          onAttachTip={handleAttachTip}
          onEjectToWaste={handleEjectToWaste}
          onAspirateCamhb={handleAspirateCamhb}
          onDispenseCamhb={handleDispenseCamhb}
          onAspirateStock={handleAspirateStock}
          onDispenseStockA1={handleDispenseStockA1}
          onAspirateSerial={handleAspirateSerial}
          onDispenseSerial={handleDispenseSerial}
          onPumpMixWell={handlePumpMixWell}
          onAdvanceToScene2={handleAdvanceToScene2}
        />
      )}

      {/* ================= SCENE 2 ================= */}
      {state.scene === 2 && (
        <MicScene2Inoculate
          state={state}
          onAttachTip={handleAttachTip}
          onAspirateInoculum={handleAspirateInoculum}
          onInoculateWell={handleInoculateWell}
          onSealPlate={handleSealPlate}
          onCompleteIncubation={handleCompleteIncubation}
          onAdvanceToScene3={handleAdvanceToScene3}
        />
      )}

      {/* ================= SCENE 3 ================= */}
      {state.scene === 3 && (
        <MicScene3Reading
          state={state}
          onInspectWell={(idx) => setState((prev) => markWellInspectedWithMirror(prev, idx))}
          onSetControlReadings={(gc, sc) => {
            labAudio.playClick();
            setState((prev) => setControlReadings(prev, gc, sc));
          }}
          onSelectMicWell={(idx) => {
            labAudio.playSoftPop();
            setState((prev) => selectMicWell(prev, idx));
          }}
          onSelectVerdict={(v) => {
            labAudio.playClick();
            setState((prev) => selectMicVerdict(prev, v));
          }}
          onSubmitReport={handleSubmitReport}
        />
      )}

      {/* Bilingual LabPad Modal */}
      <MicLabPadModal
        open={labPadOpen}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
        state={state}
      />

      {/* CLSI M07 / M100 Clinical Debrief Modal */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="mic-broth-microdilution"
          passed={evaluation.passed}
          accuracyScore={evaluation.score}
          xpBadge={evaluation.passed ? `+${MIC_XP_REWARD} XP` : undefined}
          title={
            evaluation.passed
              ? isAr
                ? 'تقرير MIC السريري معتمد (CLSI M100)'
                : 'CLSI M100 MIC Report Approved'
              : isAr
              ? 'يتطلب مراجعة قراءة MIC وضبط الجودة'
              : 'MIC Reading & QC Protocol Review Required'
          }
          subtitle={`${track.title[lang]} · QC ${track.qcStrain}`}
          rows={comparisonRows}
          diagnoses={diagnosisItems}
          compendialReference={{
            standardCode: 'CLSI M07 / CLSI M100',
            standardTitle: {
              ar: 'تحديد التركيز المثبّط الأصغري MIC بطريقة التخفيف الميكروي في المرق (صفيحة 96 بئراً)',
              en: 'Broth Microdilution Minimum Inhibitory Concentration (MIC) Testing in 96-Well Plates',
            },
            summary: {
              ar: 'يُجرى التخفيف المتسلسل 1:2 لتركيز المضاد الحيوي المضاعف (2×) في وسط CAMHB مع التخلص من آخر 50 µL من البئر A10 في النفايات، ثم إضافة 50 µL لقاح معايَر (نهائي 5×10⁵ CFU/mL و 100 µL/بئر)، يلي ذلك الحضن الهوائي عند 35 °C وفحص قاع الآبار بمرآة القراءة السفلية بعد التحقق من A11 GC (+) و A12 SC (−).',
              en: 'Two-fold serial dilution of 2× antibiotic stock in CAMHB (discarding final 50 µL from A10 to waste), followed by 50 µL standardized inoculum addition (final 100 µL/well, 5×10⁵ CFU/mL), 35 °C ambient-air incubation, and dark-field bottom-mirror MIC reading after validating A11 GC (+) and A12 SC (−).',
            },
            whyWeTest: {
              ar: 'توفّر قيمة MIC الكمية الدقيقة (بالميكروغرام/مل) أساساً حاسماً لاختيار الجرعة العلاجية المثلى في الإنتانات الخطيرة وكشف المقاومة الصاعدة مثل VISA/VRSA و CRE، حيث لا يكفي فحص الانتشار القرصي وحده.',
              en: 'Quantitative MIC values (µg/mL) guide precision antimicrobial dosing in severe infections and detect emerging resistance phenotypes (VISA/VRSA, CRE) where qualitative disk diffusion alone is insufficient.',
            },
            industries: {
              ar: 'المخابر الطبية والسريرية، مختبرات الأحياء الدقيقة بالمستشفيات، برامج الإشراف على المضادات الحيوية، ومراكز البحث الدوائي',
              en: 'Hospital Clinical Microbiology Laboratories, Antimicrobial Stewardship Programs & Pharmaceutical R&D Labs',
            },
          }}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={handleRetryNewSample}
          onBack={onExit}
        />
      )}

      <DomGhostDragCue
        active={!isRealistic && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isAr ? 'rtl' : 'ltr'}
        idleDelayMs={6000}
        forceShowTrigger={triggerCount}
        testId="mic-ghost-cue"
      />
    </div>
  );
}

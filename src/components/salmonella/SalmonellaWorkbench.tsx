import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Egg,
  FlaskConical,
  Milk,
  ShieldCheck,
  UtensilsCrossed,
} from 'lucide-react';
import {
  SALMONELLA_MATRICES,
  SALMONELLA_PROFILES,
  SALMONELLA_XP_REWARD,
  SalmonellaEvaluation,
  SalmonellaMatrixId,
  SalmonellaState,
  SalmonellaVerdictChoice,
  XldMorphologyChoice,
  advanceToSelectiveScene,
  advanceToXldScene,
  aspirateFromBpw,
  attachSelectiveTip,
  completeSelectiveIncubation,
  coolFlamedLoop,
  createInitialSalmonellaState,
  dipLoopInEnrichedBroth,
  dispenseIntoSelectiveTube,
  dispenseSampleScoop,
  ejectSelectiveTip,
  evaluateSalmonellaRun,
  flameLoopInBurner,
  homogenizeBpwBag,
  incubateBpwPreEnrichment,
  incubateXldPlate,
  markXldPlateInspected,
  parseMatrixOverride,
  parseProfileOverride,
  parseSceneOverride,
  placeBpwBagOnBalance,
  placeSelectiveTubeInIncubator,
  recordXldStreak,
  runBiochemicalConfirmation,
  selectSalmonellaVerdict,
  selectXldMorphology,
  setPipetteVolumeDial,
  startSalmonellaRun,
  swirlMkttnTube,
  tareAnalyticalBalance,
  toggleBunsenBurner,
} from '../../engine/salmonellaIsoEngine';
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
import { SalmonellaLabPadModal } from './SalmonellaLabPadModal';
import { SalmonellaScene1PreEnrichment } from './SalmonellaScene1PreEnrichment';
import { SalmonellaScene2Selective } from './SalmonellaScene2Selective';
import { SalmonellaScene3XldVerdict } from './SalmonellaScene3XldVerdict';

export interface SalmonellaWorkbenchProps {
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

function resolveSalmonellaQueryParams() {
  if (typeof window === 'undefined') {
    return {
      matrix: null,
      profile: null,
      scene: null,
      autostart: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    matrix: parseMatrixOverride(params.get('matrix')),
    profile: parseProfileOverride(params.get('profile')),
    scene: parseSceneOverride(params.get('scene')),
    autostart: params.get('autostart') === '1',
  };
}

/**
 * 100% Tactile Zero-Button Simulation:
 * Detection of Salmonella spp. (ISO 6579-1 / USP <62> Aligned)
 * — Food, Dairy & Water QC Track.
 */
export function SalmonellaWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: SalmonellaWorkbenchProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const [pendingMatrix, setPendingMatrix] = useState<SalmonellaMatrixId>(() => {
    const q = resolveSalmonellaQueryParams();
    return q.matrix ?? 'raw-poultry';
  });

  const [state, setState] = useState<SalmonellaState>(() => {
    const q = resolveSalmonellaQueryParams();
    if (q.autostart) {
      return createInitialSalmonellaState(
        q.matrix ?? 'raw-poultry',
        q.scene ?? 1,
        q.profile
      );
    }
    return createInitialSalmonellaState(
      q.matrix ?? 'raw-poultry',
      'setup',
      q.profile
    );
  });

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<SalmonellaEvaluation | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const lastAudioMsRef = useRef(0);

  const matrix = SALMONELLA_MATRICES[state.matrixId];
  const profile = SALMONELLA_PROFILES[state.profileId];

  const showToast = useCallback((tone: ToastState['tone'], text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Welcome narration on mount & cleanup
  useEffect(() => {
    void narrateCue('welcome_salmonella_iso6579', lang);
    return () => {
      stopNarration();
    };
  }, [lang]);

  // Browser history management for LabPad / Result Modal
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'salmonella_overlay'),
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

  const handleStartMatrix = useCallback(() => {
    labAudio.playClick();
    const q = resolveSalmonellaQueryParams();
    setState(startSalmonellaRun(pendingMatrix, q.profile));
    showToast(
      'info',
      isAr
        ? `بدأت جلسة ${SALMONELLA_MATRICES[pendingMatrix].badge.ar} — ضع كيس 225 mL BPW على الميزان واضغط TARE`
        : `Started ${SALMONELLA_MATRICES[pendingMatrix].badge.en} run — place 225 mL BPW bag on balance & press TARE`
    );
    void narrateCue('sal_scene1_bpw', lang);
  }, [pendingMatrix, isAr, lang, showToast]);

  // ============================================================================
  // SCENE 1 HANDLERS (BPW PRE-ENRICHMENT)
  // ============================================================================

  const handlePlaceBag = useCallback(() => {
    setState((prev) => {
      const res = placeBpwBagOnBalance(prev);
      if (res.changed) {
        labAudio.playPipetteSnap();
        showToast(
          'info',
          isAr
            ? 'وُضع كيس BPW (225 mL) على الميزان ✓ — اضغط TARE لتصفير القراءة'
            : '225 mL BPW bag seated on balance ✓ — tap TARE to zero to 0.0 g'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleTare = useCallback(() => {
    setState((prev) => {
      const res = tareAnalyticalBalance(prev);
      if (res.changed) {
        labAudio.playClick();
        showToast(
          'success',
          isAr
            ? 'تم التصفير (0.0 g) ✓ — اسحب الملعقة المعقّمة فوق الكيس لوزن 25.0 g'
            : 'Balance tared (0.0 g) ✓ — drag & tilt Sterile Scoop over bag to weigh 25.0 g'
        );
      } else if (res.reason === 'no_bag') {
        labAudio.playBeep(420, 0.08);
        showToast(
          'warning',
          isAr
            ? 'ضع كيس BPW (225 mL) على كفّة الميزان قبل الضغط على TARE!'
            : 'Place the 225 mL BPW bag onto the balance pan before pressing TARE!'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleDispenseScoop = useCallback(
    (grams: number) => {
      setState((prev) => {
        const res = dispenseSampleScoop(prev, grams);
        if (res.changed) {
          labAudio.playSoftPop();
          if (res.reason === 'target_reached') {
            labAudio.playSuccessFanfare();
            showToast(
              'success',
              isAr
                ? 'تم وزن 25.0 g في 225 mL BPW (نسبة 1:10 القياسية) ✓ — جانِس الكيس الآن'
                : 'Weighed 25.0 g into 225 mL BPW (1:10 ISO ratio) ✓ — homogenize bag now'
            );
          }
        } else if (res.reason === 'not_tared') {
          labAudio.playFailureTone();
          showToast(
            'warning',
            isAr
              ? 'مخالفة وزن! اضغط TARE على الميزان لتصفير وزن كيس BPW قبل إضافة العينة'
              : 'SOP Warning! Press TARE to zero the BPW bag weight before adding sample'
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleHomogenize = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = homogenizeBpwBag(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            isAr
              ? 'اكتمل التجانس 100% ✓ — اسحب كيس BPW داخل حاضنة 37 °C (18 ساعة)'
              : '100% homogenized ✓ — drag BPW bag into the 37 °C Incubator (18 h)'
          );
        } else if (res.next.homogenizePct > prev.homogenizePct) {
          const now = Date.now();
          if (now - lastAudioMsRef.current > 240) {
            lastAudioMsRef.current = now;
            labAudio.playLiquidDrop();
          }
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleIncubateBpw = useCallback(() => {
    setState((prev) => {
      const res = incubateBpwPreEnrichment(prev);
      if (res.changed) {
        labAudio.playSuccessFanfare();
        showToast(
          'success',
          isAr
            ? 'اكتمل الإثراء الأولي في BPW (18 ساعة @ 37 °C) ✓'
            : 'BPW Pre-Enrichment complete (18 h @ 37 °C) ✓'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToSelectiveScene(prev));
    void narrateCue('sal_scene2_selective', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 2 HANDLERS (DUAL SELECTIVE: RVS @ 41.5 °C & MKTTn @ 37 °C)
  // ============================================================================

  const handleSetVolume = useCallback(
    (vol: 0.1 | 1.0) => {
      labAudio.playClick();
      setState((prev) => setPipetteVolumeDial(prev, vol));
      showToast(
        'info',
        isAr
          ? `ضُبطت الماصة على ${vol.toFixed(1)} mL (${vol === 0.1 ? '100 µL لوسط RVS' : '1000 µL لوسط MKTTn'})`
          : `Pipette dial set to ${vol.toFixed(1)} mL (${vol === 0.1 ? '100 µL for RVS' : '1000 µL for MKTTn'})`
      );
    },
    [isAr, showToast]
  );

  const handleAttachTip = useCallback(() => {
    setState((prev) => {
      const res = attachSelectiveTip(prev);
      if (res.changed) {
        labAudio.playPipetteSnap();
        showToast(
          'info',
          isAr
            ? 'تم تركيب قمع معقّم ✓ — اسحب المرق من دورق BPW المخصّب'
            : 'Sterile tip attached ✓ — aspirate from the incubated BPW flask'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleAspirateBpw = useCallback(() => {
    setState((prev) => {
      const res = aspirateFromBpw(prev);
      if (res.changed) {
        labAudio.playLiquidDrop();
        showToast(
          'info',
          isAr
            ? `تم سحب ${res.next.pipetteLoadedMl.toFixed(1)} mL من BPW ✓ — فرّغها في الأنبوب المناسب`
            : `Aspirated ${res.next.pipetteLoadedMl.toFixed(1)} mL from BPW ✓ — dispense into matching selective tube`
        );
      } else if (res.reason === 'tip_used') {
        labAudio.playFailureTone();
        showToast(
          'warning',
          isAr
            ? 'تخلّص من القمع المستعمل في سلة الأقماع وركّب قمعاً جديداً منعاً للتلوث المتبادل!'
            : 'Eject the used tip into the Eject Bin and attach a fresh sterile tip first!'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleDispenseSelective = useCallback(
    (target: 'rvs' | 'mkttn') => {
      setState((prev) => {
        const res = dispenseIntoSelectiveTube(prev, target);
        if (res.changed) {
          labAudio.playLiquidDrop();
          if (target === 'rvs') {
            showToast(
              'success',
              isAr
                ? 'تم تلقيح RVS بـ 0.1 mL ✓ — تخلّص من القمع المستعمل ثم اضبط الماصة على 1.0 mL لـ MKTTn'
                : 'Inoculated RVS with 0.1 mL ✓ — eject used tip, then dial 1.0 mL for MKTTn'
            );
          } else {
            showToast(
              'success',
              isAr
                ? 'تم تلقيح MKTTn بـ 1.0 mL ✓ — تخلّص من القمع وحرّك أنبوب MKTTn لتعليق CaCO₃'
                : 'Inoculated MKTTn with 1.0 mL ✓ — eject tip & gently swirl MKTTn to suspend CaCO₃'
            );
          }
        } else if (res.reason === 'rvs_excess_volume') {
          labAudio.playFailureTone();
          void narrateCue('sal_rvs_volume_warning', lang);
          showToast(
            'error',
            isAr
              ? 'تحذير ISO 6579-1: الكمية الزائدة تضعف انتقائية وسط RVS — الحد الصحيح 0.1 mL فقط!'
              : 'ISO 6579-1 SOP Alert: Excess volume (1.0 mL) weakens RVS selectivity — strictly 0.1 mL only!'
          );
        } else if (res.reason === 'mkttn_wrong_volume') {
          labAudio.playFailureTone();
          showToast(
            'warning',
            isAr
              ? 'تحذير ISO 6579-1: وسط MKTTn يتطلب لقاح 1.0 mL (1000 µL) وليس 0.1 mL!'
              : 'ISO 6579-1 Alert: MKTTn requires 1.0 mL (1000 µL) inoculum, not 0.1 mL!'
          );
        }
        return res.next;
      });
    },
    [isAr, lang, showToast]
  );

  const handleEjectTip = useCallback(() => {
    setState((prev) => {
      const res = ejectSelectiveTip(prev);
      if (res.changed) {
        labAudio.playTipEject();
        showToast(
          'info',
          isAr ? 'تم التخلص من القمع المستعمل ✓' : 'Used pipette tip ejected ✓'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleSwirlMkttn = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = swirlMkttnTube(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            isAr
              ? 'تعلّق راسب CaCO₃ بالكامل ✓ — اسحب RVS إلى 41.5 °C و MKTTn إلى 37 °C'
              : 'CaCO₃ sediment suspended ✓ — drag RVS to 41.5 °C & MKTTn to 37 °C'
          );
        } else if (res.next.mkttnSwirlPct > prev.mkttnSwirlPct) {
          labAudio.playLiquidDrop();
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handlePlaceSelectiveInIncubator = useCallback(
    (tube: 'rvs' | 'mkttn', chamberTempC: 41.5 | 37) => {
      setState((prev) => {
        const res = placeSelectiveTubeInIncubator(prev, tube, chamberTempC);
        if (res.changed) {
          labAudio.playPipetteSnap();
          showToast(
            'success',
            tube === 'rvs'
              ? isAr
                ? 'وُضع أنبوب RVS في حجرة 41.5 °C الصحيحة ✓'
                : 'RVS seated in 41.5 °C compartment ✓'
              : isAr
              ? 'وُضع أنبوب MKTTn في حجرة 37.0 °C الصحيحة ✓'
              : 'MKTTn seated in 37.0 °C compartment ✓'
          );
        } else if (res.reason === 'wrong_temp') {
          labAudio.playFailureTone();
          void narrateCue('sal_temp_mismatch_warning', lang);
          showToast(
            'error',
            tube === 'rvs'
              ? isAr
                ? 'خطأ حراري ISO 6579-1! يجب حضن RVS عند 41.5 °C (يسار) وليس 37 °C!'
                : 'Temperature Mismatch! RVS MUST be incubated at 41.5 °C (Left), not 37 °C!'
              : isAr
              ? 'خطأ حراري ISO 6579-1! يجب حضن MKTTn عند 37.0 °C (يمين) وليس 41.5 °C!'
              : 'Temperature Mismatch! MKTTn MUST be incubated at 37.0 °C (Right), not 41.5 °C!'
          );
        } else if (res.reason === 'mkttn_not_swirled') {
          labAudio.playBeep(440, 0.08);
          showToast(
            'warning',
            isAr
              ? 'حرّك أنبوب MKTTn بلطف أولاً لتعليق راسب CaCO₃ الأبيض قبل الحضن!'
              : 'Swirl the MKTTn tube first to suspend the white CaCO₃ sediment before incubating!'
          );
        }
        return res.next;
      });
    },
    [isAr, lang, showToast]
  );

  const handleCompleteSelectiveIncubation = useCallback(() => {
    setState((prev) => {
      const res = completeSelectiveIncubation(prev);
      if (res.changed) {
        labAudio.playSuccessFanfare();
        showToast(
          'success',
          isAr
            ? 'اكتمل الإثراء الانتقائي (24 ساعة) ✓ — انتقل للتخطيط على آغار XLD'
            : '24 h Dual Selective Enrichment complete ✓ — proceed to XLD Agar'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToXldScene(prev));
    void narrateCue('sal_scene3_xld', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 3 HANDLERS (XLD STREAKING, MAGNIFIED LENS, CONFIRMATION & VERDICT)
  // ============================================================================

  const handleToggleBurner = useCallback(() => {
    labAudio.playClick();
    setState((prev) => toggleBunsenBurner(prev));
  }, []);

  const handleFlameLoop = useCallback(() => {
    setState((prev) => {
      const res = flameLoopInBurner(prev);
      if (res.changed) {
        labAudio.playFlameIgnite();
        showToast(
          'info',
          isAr
            ? 'توهّجت العروة بالاحمرار 🔥 — انتظر ثانية لتبرد قبل غمسها في RVS أو MKTTn'
            : 'Loop flamed red-hot 🔥 — cooling briefly in air before dipping'
        );
      } else if (res.reason === 'burner_off') {
        labAudio.playBeep(420, 0.08);
        showToast(
          'warning',
          isAr ? 'أشعل موقد بنزن أولاً بالنقر على صمام الغاز!' : 'Ignite the Bunsen burner first by tapping its valve!'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleCoolLoop = useCallback(() => {
    setState((prev) => {
      const res = coolFlamedLoop(prev);
      if (res.changed) {
        labAudio.playSterileChime();
        showToast(
          'success',
          isAr
            ? 'بردت العروة المعقّمة ✓ — اغمسها الآن في أنبوب RVS أو MKTTn'
            : 'Sterile loop cooled ✓ — dip into enriched RVS or MKTTn broth'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleDipLoop = useCallback(
    (source: 'rvs' | 'mkttn') => {
      setState((prev) => {
        const res = dipLoopInEnrichedBroth(prev, source);
        if (res.changed) {
          labAudio.playLiquidDrop();
          showToast(
            'success',
            isAr
              ? `تم تحميل اللقاح من ${source.toUpperCase()} ✓ — خطّط وسط XLD بحركة متعرجة رباعية`
              : `Loop loaded from ${source.toUpperCase()} ✓ — swipe a multi-quadrant zigzag across XLD Agar`
          );
        } else if (res.reason === 'not_flamed') {
          labAudio.playFailureTone();
          showToast(
            'warning',
            isAr
              ? 'مخالفة تعقيم! لهّب العروة في موقد بنزن حتى الاحمرار قبل غمسها في المرق'
              : 'Aseptic violation! Flame the loop red-hot in the Bunsen burner before dipping'
          );
        } else if (res.reason === 'too_hot') {
          labAudio.playSizzle();
          showToast(
            'warning',
            isAr
              ? 'العروة ساخنة جداً (أزيز حراري)! انتظر لحظة لتبرد قبل أخذ اللقاح'
              : 'Hot loop sizzle! Let the loop cool for a moment before sampling broth'
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleStreakXld = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = recordXldStreak(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            isAr
              ? 'اكتمل التخطيط الرباعي على XLD (100%) ✓ — اسحب الطبق إلى حاضنة 37 °C'
              : 'XLD 4-quadrant isolation streak complete (100%) ✓ — drag plate to 37 °C Incubator'
          );
        } else if (res.next.xldStreakPct > prev.xldStreakPct) {
          const now = Date.now();
          if (now - lastAudioMsRef.current > 240) {
            lastAudioMsRef.current = now;
            labAudio.playSwabRub();
          }
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleIncubateXld = useCallback(() => {
    setState((prev) => {
      const res = incubateXldPlate(prev);
      if (res.changed) {
        labAudio.playSuccessFanfare();
        showToast(
          'success',
          isAr
            ? 'اكتمل حضن طبق XLD (24 ساعة @ 37 °C) ✓ — انقر على الطبق لفحص المستعمرات'
            : 'XLD plate incubated (24 h @ 37 °C) ✓ — tap plate to open Magnified Colony Lens'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleRunConfirmation = useCallback(() => {
    setState((prev) => {
      const res = runBiochemicalConfirmation(prev);
      if (res.changed) {
        labAudio.playSterileChime();
        showToast(
          'info',
          isAr
            ? 'ظهرت تفاعلات شريط التأكيد (TSI + Urea + LDC) — تحقّق من اليوريا قبل القرار!'
            : 'Confirmation Strip (TSI + Urea + LDC) developed — check Urea & LDC before deciding!'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleSubmitVerdict = useCallback(() => {
    const ev = evaluateSalmonellaRun(state);
    setEvaluation(ev);
    setState((prev) => ({ ...prev, submitted: true }));
    pushOverlayHistory();
    setResultModalOpen(true);

    if (ev.passed) {
      labAudio.playSuccessFanfare();
      void narrateCue('verdict_salmonella_pass', lang);
    } else {
      labAudio.playFailureTone();
      void narrateCue('verdict_salmonella_fail', lang);
    }
    onCompleted(ev.score, ev.passed);
  }, [state, pushOverlayHistory, lang, onCompleted]);

  const handleRetryNewSample = useCallback(() => {
    closeOverlayCleanly(() => {
      setResultModalOpen(false);
      setEvaluation(null);
      setState(createInitialSalmonellaState(state.matrixId, 'setup', null));
    });
  }, [closeOverlayCleanly, state.matrixId]);

  const morphLabel = (m: XldMorphologyChoice | null): string => {
    if (m === 'red-black') return isAr ? 'حمراء / مشتبهة بمركز أسود' : 'Red with Black Center';
    if (m === 'yellow-colonies') return isAr ? 'مستعمرات صفراء بهالة صفراء' : 'Yellow Colonies';
    if (m === 'no-typical') return isAr ? 'لا توجد مستعمرات نموذجية' : 'No Typical Colonies';
    return '—';
  };

  const verdictLabel = (v: SalmonellaVerdictChoice | null): string => {
    if (v === 'absent-pass')
      return isAr ? 'غائبة في 25 g — مطابق (PASS)' : 'Absent in 25 g (PASS)';
    if (v === 'detected-fail')
      return isAr ? 'موجودة في 25 g — مرفوض (FAIL / RECALL)' : 'Detected in 25 g (FAIL / RECALL)';
    return '—';
  };

  const comparisonRows: StudioComparisonRow[] = evaluation
    ? [
        {
          id: 'sample-matrix',
          parameter: isAr ? 'العينة والكائن الحقيقي' : 'Food Matrix & Actual Profile',
          yours: matrix.badge[lang],
          target: `${profile.organismName} (${profile.atccRef})`,
          inSpec: true,
          monoValues: false,
        },
        {
          id: 'xld-morph',
          parameter: isAr ? 'مورفولوجيا وسط XLD Agar' : 'XLD Agar Morphology',
          yours: morphLabel(state.selectedMorphology),
          target: morphLabel(evaluation.expectedMorphology),
          inSpec: evaluation.morphologyCorrect,
          monoValues: false,
        },
        {
          id: 'biochem-confirm',
          parameter: isAr ? 'التأكيد (TSI / Urea / LDC)' : 'Confirmation (TSI / Urea / LDC)',
          yours: state.confirmationRun
            ? `${profile.confirmation.tsi.code} | Urea ${profile.confirmation.urea.positive ? '+' : '−'} | LDC ${profile.confirmation.ldc.positive ? '+' : '−'}`
            : isAr
            ? 'لم يُجرَ'
            : 'Not run',
          target: `${profile.confirmation.tsi.code} | Urea ${profile.confirmation.urea.positive ? '+' : '−'} | LDC ${profile.confirmation.ldc.positive ? '+' : '−'}`,
          inSpec: evaluation.confirmationChecked,
          monoValues: true,
        },
        {
          id: 'iso-verdict',
          parameter: isAr ? 'قرار ISO 6579-1 (25 g)' : 'ISO 6579-1 Verdict (25 g)',
          yours: verdictLabel(state.selectedVerdict),
          target: verdictLabel(evaluation.expectedVerdict),
          inSpec: evaluation.verdictCorrect,
          monoValues: false,
        },
      ]
    : [];

  const diagnosisItems: StudioDiagnosisItem[] = evaluation
    ? [
        {
          id: 'case-finding',
          severity: evaluation.passed ? 'success' : 'warning',
          title: isAr ? 'النتيجة الميكروبيولوجية للعينة' : 'Microbiological Profile Finding',
          body: profile.debriefSummary[lang],
        },
        {
          id: 'xld-biochem',
          severity: 'success',
          title: isAr
            ? 'لماذا XLD + إثراء مزدوج (RVS 41.5 °C و MKTTn 37 °C)؟'
            : 'Why XLD Chemistry + Dual RVS (41.5 °C) & MKTTn (37 °C)?',
          body: isAr
            ? 'تخمّر السالمونيلا الزيلوز ثم تنزع كربوكسيل اللايسين لتعيد اللون الأحمر القلوي على XLD وتُرسّب مركز FeS أسود من Na₂S₂O₃ + سترات الحديديك الأمونيومي. ويُشترط الإثراء المزدوج لأن RVS (0.1 mL @ 41.5 °C) يقمع البكتيريا المنافسة بقوة بينما يحمي MKTTn (1.0 mL @ 37 °C) السلالات الحساسة للحرارة والمالاكيت.'
            : 'Salmonella ferments xylose, then decarboxylates lysine to revert XLD alkaline red while precipitating jet-black FeS centers from Na₂S₂O₃ + Ferric Ammonium Citrate. Dual enrichment is mandatory because RVS (0.1 mL @ 41.5 °C) suppresses heavy background flora while MKTTn (1.0 mL @ 37 °C) rescues heat- and malachite-sensitive serovars.',
        },
        ...evaluation.penalties.map((p) => ({
          id: p.code,
          severity: 'error' as const,
          title: isAr ? 'خصم بروتوكول ISO 6579-1' : 'ISO 6579-1 Protocol Deduction',
          body: `${p.label[lang]} (−${p.points})`,
        })),
      ]
    : [];

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-slate-50 overflow-hidden">
      {/* Unified Studio Top Bar */}
      <StudioTopBar
        backLabel={isAr ? 'الكتالوج' : 'Catalog'}
        onBack={onExit}
        onReset={() => {
          labAudio.playClick();
          setEvaluation(null);
          setResultModalOpen(false);
          setState(createInitialSalmonellaState(state.matrixId, 'setup', null));
        }}
        goalText={
          state.scene === 'setup'
            ? isAr
              ? 'كشف السالمونيلا (ISO 6579-1 / USP <62>)'
              : 'Salmonella spp. Detection (ISO 6579-1)'
            : `${matrix.badge[lang]} · ISO 6579-1`
        }
        goalIcon={<FlaskConical className="w-4 h-4 text-rose-400" />}
        muted={muted}
        onToggleMute={onToggleMute}
        extraRightSlot={
          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              pushOverlayHistory();
              setLabPadOpen(true);
            }}
            data-tour="sal-labpad"
            data-testid="salmonella-labpad-btn"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-sky-600" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
        }
      />

      {/* 3-Step Workflow Strip */}
      {state.scene !== 'setup' && (
        <div className="shrink-0 px-3 sm:px-4 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center justify-center gap-2 sm:gap-4 text-[11px] sm:text-xs font-extrabold">
          {[
            { step: 1 as const, label: isAr ? '١. BPW (25g+225mL)' : '1. BPW 1:10' },
            { step: 2 as const, label: isAr ? '٢. RVS و MKTTn' : '2. RVS & MKTTn' },
            { step: 3 as const, label: isAr ? '٣. XLD والتأكيد' : '3. XLD & Verdict' },
          ].map((item) => {
            const active = state.scene === item.step;
            const completed = typeof state.scene === 'number' && state.scene > item.step;
            return (
              <div
                key={item.step}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                  active
                    ? 'bg-sky-600 text-white border-sky-700 shadow-xs'
                    : completed
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-white text-slate-500 border-slate-200'
                }`}
              >
                {completed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Toast Notification Overlay (Bottom-anchored so top bar & strip never get covered) */}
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
                : '#f0f9ff',
            borderColor:
              toast.tone === 'success'
                ? '#6ee7b7'
                : toast.tone === 'warning'
                ? '#fcd34d'
                : toast.tone === 'error'
                ? '#fda4af'
                : '#7dd3fc',
            color:
              toast.tone === 'success'
                ? '#065f46'
                : toast.tone === 'warning'
                ? '#92400e'
                : toast.tone === 'error'
                ? '#9f1239'
                : '#0c4a6e',
          }}
        >
          {toast.text}
        </div>
      )}

      {/* ================= PRE-BENCH FOOD MATRIX SELECTOR ================= */}
      {state.scene === 'setup' && (
        <div
          className="flex-1 min-h-0 overflow-y-auto pb-8 px-3 sm:px-6 py-4 sm:py-6"
          data-testid="salmonella-matrix-selector"
        >
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
              <div className="flex items-center gap-2 text-rose-700 text-xs font-extrabold mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span dir="ltr">ISO 6579-1 · USP &lt;62&gt; · Zero-Tolerance (Absent / 25 g)</span>
              </div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900">
                {isAr
                  ? 'اختر المصفوفة الغذائية لفحص كشف السالمونيلا (ISO 6579-1)'
                  : 'Select Food Matrix for Salmonella spp. Detection (ISO 6579-1)'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                {isAr
                  ? 'تُخصّص كل جلسة بشكل عشوائي إحدى 3 حالات ميكروبيولوجية حقيقية: سالمونيلا إيجابية (ATCC 14028)، فلورا قولونية (E. coli)، أو مشابه إيجابي كاذب (Proteus mirabilis · Urea +).'
                  : 'Each run randomizes among 3 authentic profiles: True Salmonella enterica (ATCC 14028), Coliform flora (E. coli ATCC 8739), or an H₂S+ False-Positive Mimic (Proteus mirabilis · Urea +).'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['raw-poultry', 'milk-powder', 'egg-product'] as const).map((mId) => {
                const spec = SALMONELLA_MATRICES[mId];
                const active = pendingMatrix === mId;
                const Icon =
                  mId === 'raw-poultry'
                    ? UtensilsCrossed
                    : mId === 'milk-powder'
                    ? Milk
                    : Egg;
                return (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      setPendingMatrix(mId);
                    }}
                    data-testid={`select-matrix-${mId}`}
                    className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer space-y-2.5 ${
                      active
                        ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-200 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          active ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      {active && <CheckCircle2 className="w-5 h-5 text-sky-600 shrink-0" />}
                    </div>
                    <div className="font-extrabold text-sm text-slate-900">
                      {spec.title[lang]}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {spec.subtitle[lang]}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Workflow Overview Strip */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="font-mono font-black text-amber-300" dir="ltr">
                  1. BPW · 37 °C (18 h)
                </div>
                <div className="text-slate-300 mt-0.5">
                  {isAr ? 'وزن 25 g في 225 mL والتجانس' : 'Weigh 25 g + 225 mL & homogenize'}
                </div>
              </div>
              <div>
                <div className="font-mono font-black text-sky-300" dir="ltr">
                  2. RVS 41.5 °C &amp; MKTTn 37 °C
                </div>
                <div className="text-slate-300 mt-0.5" dir="ltr">
                  0.1 mL → RVS · 1.0 mL → MKTTn
                </div>
              </div>
              <div>
                <div className="font-mono font-black text-rose-300" dir="ltr">
                  3. XLD + TSI / Urea / LDC
                </div>
                <div className="text-slate-300 mt-0.5">
                  {isAr ? 'التخطيط والعدسة المكبّرة والقرار' : 'Streak, Magnified Lens & Verdict'}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleStartMatrix}
                data-testid="salmonella-start-run-btn"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm sm:text-base font-extrabold shadow-md transition-colors cursor-pointer"
              >
                <span>
                  {isAr ? 'ابدأ بروتوكول ISO 6579-1' : 'Launch ISO 6579-1 Bench'}
                </span>
                <ForwardIcon className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SCENE 1: BPW PRE-ENRICHMENT ================= */}
      {state.scene === 1 && (
        <SalmonellaScene1PreEnrichment
          state={state}
          onPlaceBagOnBalance={handlePlaceBag}
          onTareBalance={handleTare}
          onDispenseScoop={handleDispenseScoop}
          onHomogenizeBag={handleHomogenize}
          onIncubateBpw={handleIncubateBpw}
          onAdvanceToScene2={handleAdvanceToScene2}
        />
      )}

      {/* ================= SCENE 2: DUAL SELECTIVE ENRICHMENT ================= */}
      {state.scene === 2 && (
        <SalmonellaScene2Selective
          state={state}
          onSetPipetteVolume={handleSetVolume}
          onAttachTip={handleAttachTip}
          onAspirateBpw={handleAspirateBpw}
          onDispenseTube={handleDispenseSelective}
          onEjectTip={handleEjectTip}
          onSwirlMkttn={handleSwirlMkttn}
          onPlaceTubeInIncubator={handlePlaceSelectiveInIncubator}
          onCompleteSelectiveIncubation={handleCompleteSelectiveIncubation}
          onAdvanceToScene3={handleAdvanceToScene3}
        />
      )}

      {/* ================= SCENE 3: XLD AGAR, LENS, CONFIRMATION & VERDICT ================= */}
      {state.scene === 3 && (
        <SalmonellaScene3XldVerdict
          state={state}
          onToggleBurner={handleToggleBurner}
          onFlameLoop={handleFlameLoop}
          onCoolLoop={handleCoolLoop}
          onDipLoop={handleDipLoop}
          onStreakXld={handleStreakXld}
          onIncubateXld={handleIncubateXld}
          onMarkInspected={() => setState((prev) => markXldPlateInspected(prev))}
          onRunConfirmation={handleRunConfirmation}
          onSelectMorphology={(m) => {
            labAudio.playClick();
            setState((prev) => selectXldMorphology(prev, m));
          }}
          onSelectVerdict={(v) => {
            labAudio.playClick();
            setState((prev) => selectSalmonellaVerdict(prev, v));
          }}
          onSubmitVerdict={handleSubmitVerdict}
        />
      )}

      {/* LabPad Reference Modal */}
      <SalmonellaLabPadModal
        open={labPadOpen}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
        state={state}
      />

      {/* ISO 6579-1 Compendial Debrief Result Modal */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          passed={evaluation.passed}
          accuracyScore={evaluation.score}
          xpBadge={evaluation.passed ? `+${SALMONELLA_XP_REWARD} XP` : undefined}
          title={
            evaluation.passed
              ? isAr
                ? 'تقرير كشف السالمونيلا معتمد'
                : 'ISO 6579-1 Report Approved'
              : isAr
              ? 'يتطلب مراجعة بروتوكول ISO 6579-1'
              : 'ISO 6579-1 Review Required'
          }
          subtitle={`${matrix.badge[lang]} · ${profile.organismName}`}
          rows={comparisonRows}
          diagnoses={diagnosisItems}
          compendialReference={{
            standardCode: 'ISO 6579-1 / USP <62>',
            standardTitle: {
              ar: 'الطريقة الأفقية لكشف السالمونيلا في السلسلة الغذائية (غياب في 25 غرام)',
              en: 'Horizontal Method for the Detection of Salmonella spp. (Absent / 25 g)',
            },
            summary: {
              ar: 'يعتمد ISO 6579-1 على 4 مراحل متتالية: الإثراء الأولي في BPW (37 °C)، والإثراء الانتقائي المزدوج في RVS (0.1 mL @ 41.5 °C) و MKTTn (1.0 mL @ 37 °C)، والعزل على XLD + وسط انتقائي ثانٍ، والتأكيد الكيميائي الحيوي (TSI / Urea / LDC) لاستبعاد Proteus.',
              en: 'ISO 6579-1 mandates 4 sequential phases: BPW pre-enrichment (37 °C), dual selective enrichment in RVS (0.1 mL @ 41.5 °C) and MKTTn (1.0 mL @ 37 °C), selective isolation on XLD + a second medium, and TSI/Urea/LDC confirmation to exclude Proteus.',
            },
            whyWeTest: {
              ar: 'لضمان سلامة الأغذية عالية الخطورة (الدواجن، الحليب المجفف، منتجات البيض) وفق سياسة الصفر تسامح ضد التسمم الغذائي بالسالمونيلا.',
              en: 'To protect consumers from foodborne salmonellosis in high-risk poultry, dried dairy, and egg lots under strict zero-tolerance regulations.',
            },
            industries: {
              ar: 'مصانع الدواجن واللحوم، الألبان والحليب المجفف، منتجات البيض، ومختبرات سلامة الأغذية (غياب في 25 غرام)',
              en: 'Poultry & Meat Plants, Dairy & Milk Powder, Egg Products & Food Safety QC Labs (Absent / 25 g)',
            },
          }}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={handleRetryNewSample}
          onBack={onExit}
        />
      )}
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Info,
  Microscope,
  Sparkles,
} from 'lucide-react';
import {
  CompendialOrganismId,
  MicroscopeStainType,
  getCompendialOrganism,
} from '../../data/compendialOrganisms';
import {
  STAIN_TIMING_TARGETS,
  StainingOutcome,
  advanceStainTimer,
  applyStainReagent,
  createInitialStainingState,
  evaluateStainingRun,
  getNextGramStage,
  getNextLpcbStage,
  lowerCoverslipOntoSlide,
  recordHeatFixDwell,
  rinseSlideWithWater,
} from '../../engine/stainingEngine';
import { useI18n } from '../../i18n/I18nContext';
import type { TranslationKey } from '../../i18n/translations';
import { labAudio } from '../../utils/audio';
import { playError, playSuccess } from '../../utils/soundEngine';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { StudioTopBar } from '../studio/StudioTopBar';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface StainingBenchProps {
  protocol: MicroscopeStainType;
  organismId: CompendialOrganismId;
  muted: boolean;
  onToggleMute: () => void;
  onBack: () => void;
  onComplete: (outcome: StainingOutcome) => void;
}

type DraggableBenchTool =
  | 'slide'
  | 'crystal-violet'
  | 'iodine'
  | 'decolorizer'
  | 'safranin'
  | 'water'
  | 'blot'
  | 'lpcb'
  | 'coverslip'
  | null;

interface DropParticle {
  id: number;
  x: number;
  y: number;
  color: string;
}

/**
 * Dedicated Hands-On Staining Workbench (Gram Stain & Fungal LPCB).
 * STRICTLY ZERO LAB ACTION BUTTONS: Every physical action (heat fixing by
 * passing slide through flame, tilting reagent droppers, rinsing with water
 * wash bottle, blotting dry, lowering 45-degree LPCB coverslip) is performed
 * directly via pointer drag & tilt.
 */
export function StainingBench({
  protocol,
  organismId,
  muted,
  onToggleMute,
  onBack,
  onComplete,
}: StainingBenchProps) {
  const { t, lang } = useI18n();
  const organism = getCompendialOrganism(organismId);
  const { isRealistic, shouldShowAlert, logMistake, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [stainState, setStainState] = useState(() =>
    createInitialStainingState(organismId, protocol)
  );
  const [activeTool, setActiveTool] = useState<DraggableBenchTool>(null);
  const [equippedReagent, setEquippedReagent] =
    useState<Exclude<DraggableBenchTool, 'slide'>>(null);
  const [pointerPos, setPointerPos] = useState({ x: 0, y: 0 });
  const [hoverZone, setHoverZone] = useState<'flame' | 'slide' | null>(null);
  const [drops, setDrops] = useState<DropParticle[]>([]);
  const [banner, setBanner] = useState<{
    key: TranslationKey;
    tone: 'info' | 'warning' | 'success';
  } | null>(null);
  const [liveCoverslipDeg, setLiveCoverslipDeg] = useState<number>(45);

  const slideZoneRef = useRef<HTMLDivElement | null>(null);
  const flameZoneRef = useRef<HTMLDivElement | null>(null);
  const inFlameRef = useRef(false);
  const lastFrameRef = useRef<number>(0);
  const dragTrailRef = useRef<Array<{ x: number; y: number }>>([]);
  const dropIdRef = useRef(1);
  const bannerTimerRef = useRef<number | null>(null);

  const nextStage = useMemo(
    () =>
      protocol === 'gram'
        ? getNextGramStage(stainState)
        : getNextLpcbStage(stainState),
    [protocol, stainState]
  );

  const outcome = useMemo(
    () => evaluateStainingRun(stainState),
    [stainState]
  );

  const showNotice = (
    key: TranslationKey,
    tone: 'info' | 'warning' | 'success' = 'info'
  ) => {
    if (tone === 'warning' && !shouldShowAlert) return;
    setBanner({ key, tone });
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBanner(null), 3600);
  };

  useEffect(() => {
    if (stainState.heatFixed || (protocol === 'lpcb' && stainState.lpcbDropApplied)) {
      markStepDone?.('heat-fix-smear');
    }
    if (
      (stainState.crystalVioletSec >= 10 && stainState.iodineSec >= 10) ||
      (protocol === 'lpcb' && stainState.lpcbDropApplied)
    ) {
      markStepDone?.('primary-and-mordant');
    }
    if (
      (stainState.appliedSafranin && stainState.blottedDry) ||
      (protocol === 'lpcb' && stainState.coverslipPlaced)
    ) {
      markStepDone?.('decolorize-and-counterstain');
    }
  }, [
    markStepDone,
    protocol,
    stainState.heatFixed,
    stainState.crystalVioletSec,
    stainState.iodineSec,
    stainState.appliedSafranin,
    stainState.blottedDry,
    stainState.lpcbDropApplied,
    stainState.coverslipPlaced,
  ]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  // Accelerated Reaction Timer (~12x speed for stains; ~4.5x speed for critical 10-15s Alcohol Decolorizer)
  useEffect(() => {
    if (stainState.activeReagent === 'none' || stainState.activeReagent === 'lpcb') {
      return;
    }
    const rate = stainState.activeReagent === 'decolorizer' ? 4.5 : 12;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      setStainState((prev) => advanceStainTimer(prev, dt * rate));
    }, 90);
    return () => window.clearInterval(id);
  }, [stainState.activeReagent]);

  // Trigger real-time warning banner if decolorizer crosses >20s
  const prevOverDecolRef = useRef(false);
  useEffect(() => {
    if (outcome.overDecolorized && !prevOverDecolRef.current) {
      prevOverDecolRef.current = true;
      logMistake?.({
        id: 'mistake-gram-over-decolorized',
        code: 'gram-over-decolorized',
        severity: 'critical',
        stepNumber: 3,
        whatWentWrong: {
          ar: 'تمت إزالة اللون بالكحول لأكثر من 20 ثانية مما جرّد البكتيريا موجبة الغرام من معقد البنفسجي.',
          en: 'Alcohol-acetone decolorization exceeded 20 seconds, stripping Crystal Violet-Iodine from Gram-positive walls.',
        },
        whyThisHappened: {
          ar: 'الإفراط في مزيل اللون يكسر احتباس الصبغة داخل طبقة الببتيدوغليكان فتظهر الخلايا وردية كسالبة الغرام كذباً.',
          en: 'Over-decolorization washes dye complex from peptidoglycan, causing Gram-positive cocci/rods to falsely stain pink/red.',
        },
        whatIsCorrect: {
          ar: 'اكتفِ بـ 10–15 ثانية من الكحول-أسيتون واشطف بالماء المقطر فوراً لإيقاف التفاعل.',
          en: 'Limit decolorization strictly to 10–15 seconds and rinse immediately with distilled water.',
        },
      });
      if (!isRealistic) {
        playError();
        showNotice('staining.warnOverDecolorized', 'warning');
      }
    }
  }, [outcome.overDecolorized, isRealistic, logMistake]);

  // Spawn animated reagent / water drops while hovering over the glass slide
  const spawnDrop = (color: string) => {
    const rect = slideZoneRef.current?.getBoundingClientRect();
    if (!rect) return;
    const id = dropIdRef.current++;
    const x = rect.left + rect.width * (0.35 + Math.random() * 0.3);
    const y = rect.top + rect.height * 0.35;
    setDrops((prev) => [...prev.slice(-8), { id, x, y, color }]);
    window.setTimeout(() => {
      setDrops((prev) => prev.filter((d) => d.id !== id));
    }, 450);
  };

  // Global pointer drag engine for all staining tools & glass slide
  useEffect(() => {
    if (!activeTool) return;

    const hitRect = (
      el: HTMLElement | null,
      x: number,
      y: number,
      pad = 22
    ): boolean => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return (
        x >= r.left - pad &&
        x <= r.right + pad &&
        y >= r.top - pad &&
        y <= r.bottom + pad
      );
    };

    lastFrameRef.current = performance.now();

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      const dtMs = Math.min(120, Math.max(10, now - lastFrameRef.current));
      lastFrameRef.current = now;

      setPointerPos({ x: e.clientX, y: e.clientY });
      dragTrailRef.current.push({ x: e.clientX, y: e.clientY });
      if (dragTrailRef.current.length > 8) dragTrailRef.current.shift();

      if (activeTool === 'coverslip' && dragTrailRef.current.length >= 2) {
        const first = dragTrailRef.current[0];
        const last = dragTrailRef.current[dragTrailRef.current.length - 1];
        const dx = Math.abs(last.x - first.x);
        const dy = Math.abs(last.y - first.y);
        if (dx + dy > 8) {
          const deg = Math.round((Math.atan2(dy, Math.max(1, dx)) * 180) / Math.PI);
          setLiveCoverslipDeg(deg);
        }
      }

      if (activeTool === 'slide' && protocol === 'gram') {
        const overFlame = hitRect(flameZoneRef.current, e.clientX, e.clientY, 26);
        setHoverZone(overFlame ? 'flame' : null);

        if (overFlame) {
          const enteredNow = !inFlameRef.current;
          inFlameRef.current = true;
          if (enteredNow) {
            labAudio.playSterileChime();
          }
          setStainState((prev) => {
            const next = recordHeatFixDwell(prev, dtMs, enteredNow);
            if (!prev.heatScorched && next.heatScorched) {
              logMistake?.({
                id: 'mistake-gram-heat-scorched',
                code: 'gram-heat-scorched',
                severity: 'major',
                stepNumber: 1,
                whatWentWrong: {
                  ar: 'تم حرق اللطاخة البكتيرية في اللهب (Heat Scorching) أثناء التثبيت.',
                  en: 'Bacterial smear was heat-scorched inside the Bunsen flame during fixation.',
                },
                whyThisHappened: {
                  ar: 'تجاوز زمن المكوث في اللهب يتلف مورفولوجيا الخلية ويفجّر الجدار البكتيري.',
                  en: 'Excessive flame dwell lyses cell walls and distorts cellular morphology.',
                },
                whatIsCorrect: {
                  ar: 'مرّر الشريحة 3 تمريرات سريعة لطيفة فوق اللهب فقط دون إبقائها ثابتة.',
                  en: 'Pass the slide gently 3 quick times through the flame without dwelling.',
                },
              });
              if (!isRealistic) {
                playError();
                showNotice('staining.warnScorched', 'warning');
              }
            }
            return next;
          });
        } else {
          inFlameRef.current = false;
        }
      } else {
        const overSlide = hitRect(slideZoneRef.current, e.clientX, e.clientY, 26);
        setHoverZone(overSlide ? 'slide' : null);
      }
    };

    const onUp = (e: PointerEvent) => {
      const overSlide = hitRect(slideZoneRef.current, e.clientX, e.clientY, 28);
      inFlameRef.current = false;

      if (overSlide) {
        if (
          activeTool === 'crystal-violet' ||
          activeTool === 'iodine' ||
          activeTool === 'decolorizer' ||
          activeTool === 'safranin' ||
          activeTool === 'lpcb'
        ) {
          const dropColor =
            activeTool === 'crystal-violet'
              ? '#6D28D9'
              : activeTool === 'iodine'
                ? '#92400E'
                : activeTool === 'decolorizer'
                  ? '#BAE6FD'
                  : activeTool === 'safranin'
                    ? '#E11D48'
                    : '#1D4ED8';
          spawnDrop(dropColor);
          labAudio.playSterileChime();
          setStainState((prev) => applyStainReagent(prev, activeTool));
        } else if (activeTool === 'water') {
          spawnDrop('#38BDF8');
          labAudio.playClick();
          setStainState((prev) => {
            const next = rinseSlideWithWater(prev);
            if (
              !prev.heatFixed &&
              prev.heatPasses === 0 &&
              prev.activeReagent !== 'none'
            ) {
              logMistake?.({
                id: 'mistake-gram-unfixed-wash',
                code: 'gram-unfixed-wash',
                severity: 'critical',
                stepNumber: 1,
                whatWentWrong: {
                  ar: 'تم شطف الشريحة بالماء قبل التثبيت الحراري فانجرفت اللطاخة من على الزجاج.',
                  en: 'Slide was rinsed with water before heat fixation, washing the smear off the glass.',
                },
                whyThisHappened: {
                  ar: 'التثبيت الحراري يلصق البروتينات البكتيرية بالزجاج؛ بدونه يزيل تيار الماء كل الخلايا.',
                  en: 'Heat fixation coagulates surface proteins onto glass; without it, rinsing removes the entire specimen.',
                },
                whatIsCorrect: {
                  ar: 'ثبّت اللطاخة بتمرير الشريحة 3 مرات فوق لهب بنزن قبل إضافة الصبغات والشطف.',
                  en: 'Heat-fix the smear with 3 quick flame passes prior to staining and rinsing.',
                },
              });
              if (!isRealistic) {
                playError();
                showNotice('staining.warnNoHeatFix', 'warning');
              }
            }
            return next;
          });
        } else if (activeTool === 'blot') {
          labAudio.playSterileChime();
          setStainState((prev) => ({
            ...prev,
            blottedDry: true,
            activeReagent: 'none',
            activeReagentSec: 0,
          }));
          playSuccess();
        } else if (activeTool === 'coverslip' && protocol === 'lpcb') {
          let angleDeg = 45;
          if (dragTrailRef.current.length >= 2) {
            const a = dragTrailRef.current[0];
            const b = dragTrailRef.current[dragTrailRef.current.length - 1];
            const dx = Math.abs(b.x - a.x);
            const dy = Math.abs(b.y - a.y);
            angleDeg =
              dx + dy > 10
                ? (Math.atan2(dy, Math.max(1, dx)) * 180) / Math.PI
                : 88;
          }
          setStainState((prev) => {
            const next = lowerCoverslipOntoSlide(prev, angleDeg);
            if (next.airBubbles) {
              logMistake?.({
                id: 'mistake-lpcb-air-bubbles',
                code: 'lpcb-air-bubbles',
                severity: 'minor',
                stepNumber: 3,
                whatWentWrong: {
                  ar: 'انحصرت فقاعات هواء تحت ساترة الشريحة عند إنزالها بزاوية خاطئة.',
                  en: 'Air bubbles were trapped beneath the coverslip during steep/flat placement.',
                },
                whyThisHappened: {
                  ar: 'إنزال الساترة عمودياً يحبس الهواء ويشابه الأبواغ الدائرية فيحجب تفاصيل الخيوط الفطرية.',
                  en: 'Dropping the coverslip flat traps air pockets that mimic conidia under microscopy.',
                },
                whatIsCorrect: {
                  ar: 'أنزل الساترة بزاوية 45° مائلة لطرد الهواء تدريجياً خارج قطرة LPCB.',
                  en: 'Lower the coverslip gently at a 45° angle to expel air smoothly.',
                },
              });
              if (!isRealistic) {
                playError();
                showNotice('staining.warnAirBubbles', 'warning');
              }
            } else {
              playSuccess();
              showNotice('staining.cleanCoverslipOk', 'success');
            }
            return next;
          });
        }
      }

      setActiveTool(null);
      setHoverZone(null);
      dragTrailRef.current = [];
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [activeTool, protocol, t]);

  const startDrag = (tool: DraggableBenchTool) => (e: React.PointerEvent) => {
    e.preventDefault();
    labAudio.playClick();
    dragTrailRef.current = [{ x: e.clientX, y: e.clientY }];
    setPointerPos({ x: e.clientX, y: e.clientY });
    setActiveTool(tool);
  };

  // Tap-to-Apply the equipped reagent directly onto the hero Glass Slide (zero drag/scroll conflict!)
  const handleApplyEquippedToSlide = () => {
    if (!equippedReagent) return;
    if (
      equippedReagent === 'crystal-violet' ||
      equippedReagent === 'iodine' ||
      equippedReagent === 'decolorizer' ||
      equippedReagent === 'safranin' ||
      equippedReagent === 'lpcb'
    ) {
      const dropColor =
        equippedReagent === 'crystal-violet'
          ? '#6D28D9'
          : equippedReagent === 'iodine'
            ? '#92400E'
            : equippedReagent === 'decolorizer'
              ? '#BAE6FD'
              : equippedReagent === 'safranin'
                ? '#E11D48'
                : '#1D4ED8';
      spawnDrop(dropColor);
      labAudio.playSterileChime();
      setStainState((prev) => applyStainReagent(prev, equippedReagent));
      setEquippedReagent(null);
      return;
    }
    if (equippedReagent === 'water') {
      spawnDrop('#38BDF8');
      labAudio.playClick();
      setStainState((prev) => {
        const next = rinseSlideWithWater(prev);
        if (
          !prev.heatFixed &&
          prev.heatPasses === 0 &&
          prev.activeReagent !== 'none'
        ) {
          logMistake?.({
            id: 'mistake-gram-unfixed-wash',
            code: 'gram-unfixed-wash',
            severity: 'critical',
            stepNumber: 1,
            whatWentWrong: {
              ar: 'تم شطف الشريحة بالماء قبل التثبيت الحراري فانجرفت اللطاخة من على الزجاج.',
              en: 'Slide was rinsed with water before heat fixation, washing the smear off the glass.',
            },
            whyThisHappened: {
              ar: 'التثبيت الحراري يلصق البروتينات البكتيرية بالزجاج؛ بدونه يزيل تيار الماء كل الخلايا.',
              en: 'Heat fixation coagulates surface proteins onto glass; without it, rinsing removes the entire specimen.',
            },
            whatIsCorrect: {
              ar: 'ثبّت اللطاخة بتمرير الشريحة 3 مرات فوق لهب بنزن قبل إضافة الصبغات والشطف.',
              en: 'Heat-fix the smear with 3 quick flame passes prior to staining and rinsing.',
            },
          });
          if (!isRealistic) {
            playError();
            showNotice('staining.warnNoHeatFix', 'warning');
          }
        }
        return next;
      });
      setEquippedReagent(null);
      return;
    }
    if (equippedReagent === 'blot') {
      labAudio.playSterileChime();
      setStainState((prev) => ({
        ...prev,
        blottedDry: true,
        activeReagent: 'none',
        activeReagentSec: 0,
      }));
      playSuccess();
      setEquippedReagent(null);
      return;
    }
    if (equippedReagent === 'coverslip' && protocol === 'lpcb') {
      setStainState((prev) => {
        const next = lowerCoverslipOntoSlide(prev, 45);
        playSuccess();
        showNotice('staining.cleanCoverslipOk', 'success');
        return next;
      });
      setEquippedReagent(null);
    }
  };

  // Quick tactile flame pass when tapping the Bunsen burner during Gram heat-fixation
  const handleTapFlameHeatFix = () => {
    if (protocol !== 'gram') return;
    labAudio.playSterileChime();
    setStainState((prev) => {
      const next = recordHeatFixDwell(prev, 260, true);
      if (!prev.heatScorched && next.heatScorched) {
        logMistake?.({
          id: 'mistake-gram-heat-scorched',
          code: 'gram-heat-scorched',
          severity: 'major',
          stepNumber: 1,
          whatWentWrong: {
            ar: 'تم حرق اللطاخة البكتيرية في اللهب (Heat Scorching) أثناء التثبيت.',
            en: 'Bacterial smear was heat-scorched inside the Bunsen flame during fixation.',
          },
          whyThisHappened: {
            ar: 'تجاوز زمن المكوث في اللهب يتلف مورفولوجيا الخلية ويفجّر الجدار البكتيري.',
            en: 'Excessive flame dwell lyses cell walls and distorts cellular morphology.',
          },
          whatIsCorrect: {
            ar: 'مرّر الشريحة 3 تمريرات سريعة لطيفة فوق اللهب فقط دون إبقائها ثابتة.',
            en: 'Pass the slide gently 3 quick times through the flame without dwelling.',
          },
        });
        if (!isRealistic) {
          playError();
          showNotice('staining.warnScorched', 'warning');
        }
      }
      return next;
    });
  };

  // Current guided instruction + concise scientific "Why & Timing" note
  const { goalText, whyText, highlightedTool } = (() => {
    if (protocol === 'lpcb') {
      if (nextStage === 'lpcb-drop') {
        return {
          goalText: t('staining.stepLpcbDrop'),
          whyText: t('staining.whyLpcb'),
          highlightedTool: 'lpcb' as DraggableBenchTool,
        };
      }
      if (nextStage === 'coverslip') {
        return {
          goalText: t('staining.stepLpcbCoverslip'),
          whyText: t('staining.whyCoverslip'),
          highlightedTool: 'coverslip' as DraggableBenchTool,
        };
      }
      return {
        goalText: t('staining.stepReady'),
        whyText: t('staining.whyLpcb'),
        highlightedTool: null,
      };
    }

    switch (nextStage) {
      case 'heat-fix':
        return {
          goalText: t('staining.stepHeatFix'),
          whyText: t('staining.whyHeatFix'),
          highlightedTool: 'slide' as DraggableBenchTool,
        };
      case 'crystal-violet':
        return {
          goalText: t('staining.stepCrystalViolet'),
          whyText: t('staining.whyCrystalViolet'),
          highlightedTool: 'crystal-violet' as DraggableBenchTool,
        };
      case 'rinse-1':
        return {
          goalText: t('staining.stepRinse1'),
          whyText: t('staining.whyCrystalViolet'),
          highlightedTool: 'water' as DraggableBenchTool,
        };
      case 'iodine':
        return {
          goalText: t('staining.stepIodine'),
          whyText: t('staining.whyIodine'),
          highlightedTool: 'iodine' as DraggableBenchTool,
        };
      case 'rinse-2':
        return {
          goalText: t('staining.stepRinse2'),
          whyText: t('staining.whyIodine'),
          highlightedTool: 'water' as DraggableBenchTool,
        };
      case 'decolorizer':
        return {
          goalText: t('staining.stepDecolorizer'),
          whyText: t('staining.whyDecolorizer'),
          highlightedTool: 'decolorizer' as DraggableBenchTool,
        };
      case 'rinse-3':
        return {
          goalText: t('staining.stepRinse3'),
          whyText: t('staining.whyDecolorizer'),
          highlightedTool: 'water' as DraggableBenchTool,
        };
      case 'safranin':
        return {
          goalText: t('staining.stepSafranin'),
          whyText: t('staining.whySafranin'),
          highlightedTool: 'safranin' as DraggableBenchTool,
        };
      case 'rinse-4':
        return {
          goalText: t('staining.stepRinse4'),
          whyText: t('staining.whySafranin'),
          highlightedTool: 'water' as DraggableBenchTool,
        };
      case 'blot-dry':
        return {
          goalText: t('staining.stepBlot'),
          whyText: t('staining.whyBlot'),
          highlightedTool: 'blot' as DraggableBenchTool,
        };
      default:
        return {
          goalText: t('staining.stepReady'),
          whyText: t('staining.whyBlot'),
          highlightedTool: null,
        };
    }
  })();

  // Slide liquid puddle tint reflecting current physical chemistry on the glass slide
  const puddleVisual = (() => {
    if (stainState.activeReagent === 'crystal-violet') {
      return { bg: 'rgba(109, 40, 217, 0.72)', border: '#5B21B6' };
    }
    if (stainState.activeReagent === 'iodine') {
      return { bg: 'rgba(146, 64, 14, 0.68)', border: '#78350F' };
    }
    if (stainState.activeReagent === 'decolorizer') {
      return { bg: 'rgba(186, 230, 253, 0.56)', border: '#0284C7' };
    }
    if (stainState.activeReagent === 'safranin') {
      return { bg: 'rgba(225, 29, 72, 0.66)', border: '#9F1239' };
    }
    if (stainState.activeReagent === 'lpcb' || stainState.lpcbDropApplied) {
      return { bg: 'rgba(37, 99, 235, 0.52)', border: '#1D4ED8' };
    }
    if (stainState.safraninSec > 0) {
      return { bg: 'rgba(168, 85, 247, 0.28)', border: '#7E22CE' };
    }
    if (stainState.crystalVioletSec > 0) {
      return { bg: 'rgba(109, 40, 217, 0.34)', border: '#5B21B6' };
    }
    return { bg: 'rgba(203, 213, 225, 0.45)', border: '#94A3B8' };
  })();

  const activeTargetLabel = (() => {
    switch (stainState.activeReagent) {
      case 'crystal-violet':
        return `${STAIN_TIMING_TARGETS.crystalVioletMinSec}–${STAIN_TIMING_TARGETS.crystalVioletTargetSec}s`;
      case 'iodine':
        return `${STAIN_TIMING_TARGETS.iodineMinSec}–${STAIN_TIMING_TARGETS.iodineTargetSec}s`;
      case 'decolorizer':
        return `${STAIN_TIMING_TARGETS.decolorizerMinSec}–${STAIN_TIMING_TARGETS.decolorizerMaxSec}s`;
      case 'safranin':
        return `${STAIN_TIMING_TARGETS.safraninMinSec}–60s`;
      default:
        return null;
    }
  })();

  const canMoveToMicroscope =
    protocol === 'lpcb'
      ? stainState.lpcbDropApplied && stainState.coverslipPlaced
      : stainState.safraninSec > 0 || stainState.blottedDry;

  const handleReset = () => {
    prevOverDecolRef.current = false;
    setBanner(null);
    setEquippedReagent(null);
    setStainState(createInitialStainingState(organismId, protocol));
  };

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    const isAr = lang === 'ar';

    if (equippedReagent) {
      return {
        stepKey: `stain-apply-${equippedReagent}`,
        fromSelector: `[data-testid="stain-drag-${equippedReagent}"]`,
        toSelector: '[data-testid="staining-slide-zone"]',
        actionType: 'drag',
        label: isAr ? 'طبّق على الشريحة' : 'Apply to slide',
      };
    }

    if (highlightedTool === 'slide') {
      return {
        stepKey: 'stain-heat-fix',
        fromSelector: '[data-testid="staining-slide-zone"]',
        toSelector: '[data-testid="staining-bunsen-zone"]',
        actionType: 'drag',
        label: isAr ? 'مرّر باللهب' : 'Pass in flame',
      };
    }

    if (highlightedTool) {
      return {
        stepKey: `stain-pick-${highlightedTool}`,
        fromSelector: `[data-testid="stain-drag-${highlightedTool}"]`,
        actionType: 'tap',
        label: isAr ? 'اختر الأداة' : 'Pick tool',
      };
    }

    if (canMoveToMicroscope) {
      return {
        stepKey: 'stain-to-microscope',
        fromSelector: '[data-testid="move-slide-to-microscope-btn"]',
        actionType: 'tap',
        label: isAr ? 'للمجهر' : 'To microscope',
      };
    }

    return null;
  }, [canMoveToMicroscope, equippedReagent, highlightedTool, lang]);

  return (
    <div
      data-testid="staining-bench-view"
      className="h-dvh w-screen overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      <StudioTopBar
        backLabel={t('staining.backToMicroscope')}
        onBack={onBack}
        onReset={handleReset}
        goalText={goalText}
        goalIcon={
          <Sparkles className="w-3.5 h-3.5 text-violet-400 shrink-0" />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="staining-back-btn"
        resetTestId="staining-reset-btn"
        goalTestId="staining-goal-pill"
      />

      {/* Main Zero-Scroll Hands-On Staining Bench */}
      <main className="flex-1 min-h-0 overflow-hidden relative flex flex-col justify-between px-3 sm:px-6 pt-11 lg:pt-3 pb-3 gap-2.5">
        {/* Warning / Confirmation Banner */}
        {banner && (
          <div
            role="status"
            data-testid="staining-alert"
            className={`absolute top-12 lg:top-3 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] px-3.5 py-2 rounded-xl border-2 shadow-xl text-xs font-extrabold flex items-center gap-2 ${
              banner.tone === 'warning'
                ? 'bg-amber-400 border-amber-600 text-slate-950'
                : banner.tone === 'success'
                  ? 'bg-emerald-500 border-emerald-700 text-white'
                  : 'bg-slate-900 border-slate-700 text-white'
            }`}
          >
            {banner.tone === 'warning' && (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{t(banner.key)}</span>
          </div>
        )}

        {/* Compact Scientific "Why & Timing" Header Strip */}
        <div className="w-full max-w-4xl mx-auto rounded-2xl bg-white/95 border border-slate-200 px-3.5 py-2 shadow-xs flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-slate-900 truncate">
                {protocol === 'gram'
                  ? t('staining.titleGram')
                  : t('staining.titleLpcb')}{' '}
                ·{' '}
                <span className="text-sky-700">
                  {organism.shortName} (
                  {lang === 'ar' ? organism.arabicName : organism.scientificName}
                  )
                </span>
              </div>
              <p
                data-testid="staining-why-note"
                className="text-[11px] text-slate-600 leading-snug"
              >
                {whyText}
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[10px] font-extrabold text-slate-600 shrink-0">
            {equippedReagent
              ? t('staining.tapSlideToApply')
              : protocol === 'gram' && !stainState.heatFixed
                ? t('staining.tapFlameToHeatFix')
                : t('staining.tapToEquipReagent')}
          </span>
        </div>

        {/* CENTER WORKBENCH: Bunsen Burner (Gram) + Glass Slide on Stainless Staining Rack + Live Reaction Timer */}
        <div className="flex-1 min-h-0 w-full max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8 relative">
          {/* Lit Bunsen Burner (Only for Gram Stain heat fixation — tap or drag slide through flame) */}
          {protocol === 'gram' && (
            <div
              ref={flameZoneRef}
              data-testid="staining-bunsen-zone"
              role="button"
              tabIndex={0}
              onClick={handleTapFlameHeatFix}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleTapFlameHeatFix();
                }
              }}
              className={`relative flex flex-col items-center justify-end p-3 rounded-3xl border-2 transition-all shrink-0 cursor-pointer ${
                hoverZone === 'flame'
                  ? 'border-amber-400 bg-amber-50/80 scale-105 shadow-lg'
                  : highlightedTool === 'slide'
                    ? 'border-sky-400 bg-sky-50/40 shadow-sm hover:border-amber-400'
                    : 'border-slate-200/80 bg-white/60 hover:border-sky-300'
              }`}
            >
              {/* Animated Bunsen Flame SVG */}
              <div className="relative w-16 h-24 flex items-end justify-center">
                <svg
                  viewBox="0 0 64 96"
                  className="w-16 h-24 overflow-visible"
                  aria-hidden="true"
                >
                  <path
                    d="M32 6 C46 28, 48 52, 32 62 C16 52, 18 28, 32 6 Z"
                    fill="rgba(56, 189, 248, 0.78)"
                  />
                  <path
                    d="M32 24 C40 38, 40 52, 32 60 C24 52, 24 38, 32 24 Z"
                    fill="#E0F2FE"
                  />
                  <rect x="26" y="60" width="12" height="24" rx="2" fill="#475569" />
                  <rect x="14" y="84" width="36" height="8" rx="4" fill="#1E293B" />
                </svg>
              </div>
              <div className="mt-1 text-[11px] font-extrabold text-slate-800 inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>{t('staining.toolFlame')}</span>
              </div>
              <div
                data-testid="staining-flame-passes"
                className="font-lab-mono text-[10px] font-extrabold text-sky-700"
              >
                {t('staining.passesLabel')}: {stainState.heatPasses}/3
              </div>
            </div>
          )}

          {/* Stainless Steel Staining Rack + Draggable Glass Microscope Slide */}
          <div className="flex flex-col items-center gap-3">
            {/* Live Accelerated Timer Readout */}
            {protocol === 'gram' && (
              <div
                data-testid="staining-timer-readout"
                className={`px-3.5 py-1.5 rounded-xl border-2 font-lab-mono text-xs font-extrabold inline-flex items-center gap-2 transition-colors ${
                  stainState.activeReagent === 'decolorizer' &&
                  stainState.activeReagentSec > 20
                    ? 'bg-rose-600 border-rose-800 text-white animate-pulse'
                    : stainState.activeReagent !== 'none'
                      ? 'bg-slate-900 border-sky-500 text-sky-300'
                      : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{t('staining.timerLabel')}:</span>
                <span dir="ltr" className="tabular-nums text-sm">
                  {stainState.activeReagentSec.toFixed(1)}s
                </span>
                {activeTargetLabel && (
                  <span dir="ltr" className="text-[10px] opacity-80">
                    ({activeTargetLabel})
                  </span>
                )}
              </div>
            )}

            {/* Staining Rack & Hero Glass Slide (Tap to apply equipped reagent, or drag to flame to heat-fix) */}
            <div
              ref={slideZoneRef}
              data-testid="staining-slide-zone"
              onClick={equippedReagent ? handleApplyEquippedToSlide : undefined}
              onPointerDown={
                !equippedReagent && protocol === 'gram'
                  ? startDrag('slide')
                  : undefined
              }
              className={`relative w-[275px] sm:w-[340px] h-[112px] sm:h-[126px] rounded-3xl bg-slate-800/90 border-4 p-3 flex items-center justify-center shadow-[0_24px_45px_-16px_rgba(15,23,42,0.45)] transition-all touch-none ${
                equippedReagent
                  ? 'border-emerald-400 scale-[1.03] ring-4 ring-emerald-300/60 cursor-pointer'
                  : hoverZone === 'slide'
                    ? 'border-emerald-400 scale-[1.03] ring-4 ring-emerald-300/50'
                    : highlightedTool === 'slide'
                      ? 'border-sky-400 ring-4 ring-sky-300/40 cursor-grab active:cursor-grabbing'
                      : protocol === 'gram'
                        ? 'border-slate-600 cursor-grab active:cursor-grabbing'
                        : 'border-slate-600'
              }`}
            >
              {/* Twin Stainless Rack Rods */}
              <div className="pointer-events-none absolute inset-x-4 top-3 h-1.5 rounded-full bg-gradient-to-r from-slate-400 via-slate-200 to-slate-400" />
              <div className="pointer-events-none absolute inset-x-4 bottom-3 h-1.5 rounded-full bg-gradient-to-r from-slate-400 via-slate-200 to-slate-400" />

              {/* Borosilicate Microscope Glass Slide */}
              <div className="relative w-[236px] sm:w-[290px] h-[72px] sm:h-[82px] rounded-lg bg-gradient-to-br from-sky-50/95 via-white/90 to-sky-100/90 border-2 border-sky-200 shadow-inner flex items-center justify-center overflow-hidden">
                {/* Frosted glass label edge */}
                <div className="absolute inset-y-0 start-0 w-12 sm:w-14 bg-slate-200/80 border-e border-slate-300 flex flex-col items-center justify-center p-1 text-center">
                  <span className="font-lab-mono text-[8px] font-extrabold text-slate-700 leading-tight">
                    {organism.shortName}
                  </span>
                  {stainState.heatFixed && (
                    <span className="mt-0.5 px-1 rounded bg-emerald-100 text-emerald-800 text-[7px] font-extrabold">
                      FIX ✓
                    </span>
                  )}
                </div>

                {/* Central Bacterial / Fungal Smear & Live Stain Puddle */}
                <div
                  className="ms-10 w-24 h-12 rounded-full border transition-all duration-300 flex items-center justify-center"
                  style={{
                    backgroundColor: puddleVisual.bg,
                    borderColor: puddleVisual.border,
                  }}
                >
                  <span className="font-lab-mono text-[9px] font-extrabold text-slate-900/80">
                    {stainState.blottedDry
                      ? 'DRY ✓'
                      : stainState.coverslipPlaced
                        ? stainState.airBubbles
                          ? 'BUBBLES!'
                          : '45° OK ✓'
                        : stainState.activeReagent !== 'none'
                          ? stainState.activeReagent.toUpperCase()
                          : protocol === 'lpcb'
                            ? 'FUNGI'
                            : 'SMEAR'}
                  </span>
                </div>

                {/* Mounted Glass Coverslip Overlay (LPCB) */}
                {stainState.coverslipPlaced && (
                  <div className="pointer-events-none absolute ms-10 w-20 h-14 rounded-sm border-2 border-sky-300/90 bg-sky-100/25 shadow-sm">
                    {stainState.airBubbles && (
                      <>
                        <span className="absolute top-2 left-3 w-3 h-3 rounded-full border-2 border-slate-900 bg-white/80" />
                        <span className="absolute bottom-2 right-4 w-2.5 h-2.5 rounded-full border-2 border-slate-900 bg-white/80" />
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Compact Step Progress Checklist Dots */}
            {protocol === 'gram' ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold">
                {[
                  { label: 'Flame', done: stainState.heatFixed },
                  { label: 'CV', done: stainState.crystalVioletSec > 0 },
                  { label: 'I₂', done: stainState.iodineSec > 0 },
                  {
                    label: '95% Alc',
                    done: stainState.decolorizerSec > 0,
                    warn: outcome.overDecolorized,
                  },
                  { label: 'Safranin', done: stainState.safraninSec > 0 },
                  { label: 'Blot', done: stainState.blottedDry },
                ].map((s) => (
                  <span
                    key={s.label}
                    className={`px-2 py-0.5 rounded-md border font-lab-mono ${
                      s.warn
                        ? 'bg-rose-100 border-rose-400 text-rose-800'
                        : s.done
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-white border-slate-200 text-slate-500'
                    }`}
                  >
                    {s.done ? '✓ ' : ''}
                    {s.label}
                  </span>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span
                  className={`px-2.5 py-0.5 rounded-md border font-lab-mono ${
                    stainState.lpcbDropApplied
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  {stainState.lpcbDropApplied ? '✓ ' : ''}LPCB
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-md border font-lab-mono ${
                    stainState.coverslipPlaced
                      ? stainState.airBubbles
                        ? 'bg-amber-100 border-amber-400 text-amber-900'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  {stainState.coverslipPlaced ? '✓ ' : ''}45° Coverslip
                </span>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM TACTILE REAGENT RACK (Smooth touch-pan-x horizontal scroll + Tap-to-Equip, ZERO pointerdown hijack!) */}
        <div className="w-full max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <div
            data-testid="staining-reagent-dock"
            className="w-full sm:flex-1 rounded-2xl bg-white/95 border border-slate-200 px-3 py-2 shadow-sm flex items-center gap-3 overflow-x-auto touch-pan-x"
          >
            {protocol === 'gram' ? (
              <>
                {(
                  [
                    {
                      id: 'crystal-violet',
                      label: t('staining.toolCrystalViolet'),
                      color: 'bg-violet-600',
                      ring: 'border-violet-400',
                      time: '60s',
                    },
                    {
                      id: 'iodine',
                      label: t('staining.toolIodine'),
                      color: 'bg-amber-800',
                      ring: 'border-amber-500',
                      time: '60s',
                    },
                    {
                      id: 'decolorizer',
                      label: t('staining.toolDecolorizer'),
                      color: 'bg-sky-200',
                      ring: 'border-sky-400',
                      time: '10-15s',
                    },
                    {
                      id: 'safranin',
                      label: t('staining.toolSafranin'),
                      color: 'bg-rose-600',
                      ring: 'border-rose-400',
                      time: '45-60s',
                    },
                    {
                      id: 'water',
                      label: t('staining.toolWater'),
                      color: 'bg-cyan-400',
                      ring: 'border-cyan-500',
                      time: 'Rinse',
                    },
                    {
                      id: 'blot',
                      label: t('staining.toolBlot'),
                      color: 'bg-amber-100',
                      ring: 'border-amber-300',
                      time: 'Dry',
                    },
                  ] as const
                ).map((item) => {
                  const isEquipped = equippedReagent === item.id;
                  const glow = !equippedReagent && highlightedTool === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isEquipped}
                      data-testid={`stain-drag-${item.id}`}
                      onClick={() => {
                        labAudio.playClick();
                        setEquippedReagent((prev) =>
                          prev === item.id ? null : item.id
                        );
                      }}
                      className={`touch-pan-x flex flex-col items-center justify-center px-3 py-1.5 rounded-xl border-2 cursor-pointer transition-all shrink-0 min-w-[78px] ${
                        isEquipped
                          ? 'border-sky-500 bg-sky-600 text-white ring-2 ring-sky-300 shadow-md -translate-y-0.5'
                          : glow
                            ? 'border-emerald-500 bg-emerald-50/80 text-slate-900 shadow-sm'
                            : 'border-slate-200 bg-slate-50/90 text-slate-800 hover:border-sky-300'
                      }`}
                    >
                      <div className="flex flex-col items-center">
                        <div className="w-2.5 h-2 rounded-t bg-slate-700" />
                        <div
                          className={`w-6 h-7 rounded-md border ${item.ring} ${item.color} shadow-inner`}
                        />
                      </div>
                      <span
                        className={`mt-1 text-[10px] font-extrabold whitespace-nowrap ${
                          isEquipped ? 'text-white' : 'text-slate-800'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span
                        className={`font-lab-mono text-[9px] font-bold ${
                          isEquipped ? 'text-sky-100' : 'text-slate-500'
                        }`}
                      >
                        {isEquipped ? t('staining.reagentInHandBadge') : item.time}
                      </span>
                    </button>
                  );
                })}
              </>
            ) : (
              <>
                <button
                  type="button"
                  aria-pressed={equippedReagent === 'lpcb'}
                  data-testid="stain-drag-lpcb"
                  onClick={() => {
                    labAudio.playClick();
                    setEquippedReagent((prev) => (prev === 'lpcb' ? null : 'lpcb'));
                  }}
                  className={`touch-pan-x flex flex-col items-center justify-center px-4 py-2 rounded-xl border-2 cursor-pointer transition-all shrink-0 ${
                    equippedReagent === 'lpcb'
                      ? 'border-sky-500 bg-sky-600 text-white ring-2 ring-sky-300 shadow-md -translate-y-0.5'
                      : highlightedTool === 'lpcb'
                        ? 'border-emerald-500 bg-emerald-50/80 text-slate-900 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="w-3 h-2.5 rounded-t bg-slate-800" />
                  <div className="w-7 h-8 rounded-md bg-blue-600 border border-blue-400 shadow-inner" />
                  <span
                    className={`mt-1 text-[11px] font-extrabold whitespace-nowrap ${
                      equippedReagent === 'lpcb' ? 'text-white' : 'text-slate-800'
                    }`}
                  >
                    {t('staining.toolLpcb')}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={equippedReagent === 'coverslip'}
                  data-testid="stain-drag-coverslip"
                  onClick={() => {
                    labAudio.playClick();
                    setEquippedReagent((prev) =>
                      prev === 'coverslip' ? null : 'coverslip'
                    );
                  }}
                  className={`touch-pan-x flex flex-col items-center justify-center px-4 py-2 rounded-xl border-2 cursor-pointer transition-all shrink-0 ${
                    equippedReagent === 'coverslip'
                      ? 'border-sky-500 bg-sky-600 text-white ring-2 ring-sky-300 shadow-md -translate-y-0.5'
                      : highlightedTool === 'coverslip'
                        ? 'border-emerald-500 bg-emerald-50/80 text-slate-900 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="w-9 h-9 rounded-sm border-2 border-sky-400 bg-sky-100/70 rotate-12 shadow-xs" />
                  <span
                    className={`mt-1 text-[11px] font-extrabold whitespace-nowrap ${
                      equippedReagent === 'coverslip'
                        ? 'text-white'
                        : 'text-slate-800'
                    }`}
                  >
                    {t('staining.toolCoverslip')}
                  </span>
                </button>
              </>
            )}
          </div>

          {/* Navigation Handoff to 3D Microscope */}
          <button
            type="button"
            data-testid="move-slide-to-microscope-btn"
            disabled={!canMoveToMicroscope}
            onClick={() => {
              labAudio.playSuccessFanfare();
              onComplete(outcome);
            }}
            className={`tactile-btn h-14 px-4 rounded-2xl border-2 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shrink-0 w-full sm:w-auto cursor-pointer ${
              canMoveToMicroscope
                ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-700 text-white shadow-md'
                : 'bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed'
            }`}
          >
            {canMoveToMicroscope ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <Microscope className="w-4 h-4 shrink-0" />
            )}
            <span>{t('staining.moveSlideBtn')}</span>
            <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" />
          </button>
        </div>
      </main>

      {/* Falling Reagent / Water Drop Particles */}
      {drops.map((d) => (
        <div
          key={d.id}
          className="fixed z-50 w-3 h-4 rounded-full pointer-events-none animate-bounce"
          style={{
            left: d.x,
            top: d.y,
            backgroundColor: d.color,
          }}
        />
      ))}

      {/* Floating Tilted Tool Ghost Under Pointer */}
      {activeTool && (
        <div
          className="fixed z-50 pointer-events-none px-3 py-1.5 rounded-xl bg-slate-900/95 border-2 border-sky-400 text-white text-xs font-extrabold shadow-2xl flex items-center gap-2"
          style={{
            left: pointerPos.x,
            top: pointerPos.y,
            transform:
              activeTool === 'coverslip'
                ? `translate(-50%, -120%) rotate(-${Math.min(60, Math.max(8, liveCoverslipDeg))}deg)`
                : activeTool === 'slide'
                  ? 'translate(-50%, -50%)'
                  : 'translate(-50%, -120%) rotate(-28deg)',
          }}
        >
          <span>
            {activeTool === 'slide'
              ? t('staining.toolSlide')
              : activeTool === 'crystal-violet'
                ? t('staining.toolCrystalViolet')
                : activeTool === 'iodine'
                  ? t('staining.toolIodine')
                  : activeTool === 'decolorizer'
                    ? t('staining.toolDecolorizer')
                    : activeTool === 'safranin'
                      ? t('staining.toolSafranin')
                      : activeTool === 'water'
                        ? t('staining.toolWater')
                        : activeTool === 'blot'
                          ? t('staining.toolBlot')
                          : activeTool === 'lpcb'
                            ? t('staining.toolLpcb')
                            : `${t('staining.toolCoverslip')} (${liveCoverslipDeg}°)`}
          </span>
        </div>
      )}

      {/* Training-Only Universal Ghost-Hand Guidance Overlay */}
      <DomGhostDragCue
        active={!isRealistic && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={lang === 'ar' ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="staining-ghost-cue"
      />
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Microscope,
  Sparkles,
  X,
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
import {
  BlottingPaperSvg,
  BunsenBurnerSvg,
  CoverslipSvg,
  DropperBottleSvg,
  GRAM_BOTTLE_SPECS,
  GlassSlideArtwork,
  LPCB_BOTTLE_SPEC,
  ReactionTimerRing,
  WashBottleSvg,
} from './StainingLabSvgs';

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

interface ActiveDragState {
  tool: Exclude<DraggableBenchTool, null>;
  pointerId: number;
  sourceEl: HTMLElement | null;
  /** Visual center of dragged object in viewport coords (thumb-lift applied) */
  x: number;
  y: number;
  /** Resting slot center for smooth spring-back */
  originX: number;
  originY: number;
  /** Initial pointer-to-center grab offset so item never jumps sideways */
  grabOffsetX: number;
  grabOffsetY: number;
  /** Raw pointer start coords for tap vs drag discrimination */
  startClientX: number;
  startClientY: number;
  /** Upward clearance for touch pointers so finger doesn't hide object */
  thumbLiftY: number;
  /** Exact pixel dimensions matching resting slot */
  width: number;
  height: number;
  /** True once user moves >= 7px from touch-down */
  hasMoved: boolean;
}

interface SpringBackState {
  tool: Exclude<DraggableBenchTool, null>;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  width: number;
  height: number;
  started: boolean;
}

const TOUCH_THUMB_LIFT_PX = 22;

const GRAM_SHELF_ITEMS: ReadonlyArray<{
  id: 'crystal-violet' | 'iodine' | 'decolorizer' | 'safranin';
  labelAr: string;
  labelEn: string;
  time: string;
  badgeClass: string;
}> = [
  {
    id: 'crystal-violet',
    labelAr: 'بنفسج بلوري',
    labelEn: 'Crystal Violet',
    time: '60s',
    badgeClass: 'bg-violet-100 text-violet-900 border border-violet-300',
  },
  {
    id: 'iodine',
    labelAr: 'يود غرام',
    labelEn: 'Iodine',
    time: '60s',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
  },
  {
    id: 'decolorizer',
    labelAr: 'كحول مزيل',
    labelEn: 'Alcohol',
    time: '10–15s',
    badgeClass: 'bg-rose-100 text-rose-800 border border-rose-300',
  },
  {
    id: 'safranin',
    labelAr: 'صفرانين',
    labelEn: 'Safranin',
    time: '45–60s',
    badgeClass: 'bg-pink-100 text-pink-900 border border-pink-300',
  },
];

const REAGENT_COLORS: Record<string, string> = {
  'crystal-violet': '#6D28D9',
  iodine: '#B45309',
  decolorizer: '#38BDF8',
  safranin: '#E11D48',
  water: '#38BDF8',
  lpcb: '#2563EB',
};

function getTargetSecondsForReagent(
  reagent: 'none' | 'crystal-violet' | 'iodine' | 'decolorizer' | 'safranin' | 'lpcb'
): number {
  switch (reagent) {
    case 'crystal-violet':
      return STAIN_TIMING_TARGETS.crystalVioletTargetSec;
    case 'iodine':
      return STAIN_TIMING_TARGETS.iodineTargetSec;
    case 'decolorizer':
      return STAIN_TIMING_TARGETS.decolorizerTargetSec;
    case 'safranin':
      return STAIN_TIMING_TARGETS.safraninTargetSec;
    default:
      return 60;
  }
}

/**
 * Dedicated Hands-On Staining Workbench (Gram Stain & Fungal LPCB).
 * Clean 5-zone zero-overlap mobile-first flex layout with true 1:1 physical
 * drag-and-drop in an unclipped topmost fixed layer.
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
  const isAr = lang === 'ar';
  const organism = getCompendialOrganism(organismId);
  const { isRealistic, shouldShowAlert, logMistake, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [stainState, setStainState] = useState(() =>
    createInitialStainingState(organismId, protocol)
  );
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const [springBack, setSpringBack] = useState<SpringBackState | null>(null);
  const [equippedReagent, setEquippedReagent] =
    useState<Exclude<DraggableBenchTool, 'slide'>>(null);
  const [hoverZone, setHoverZone] = useState<'flame' | 'slide' | null>(null);
  const [drops, setDrops] = useState<DropParticle[]>([]);
  const [infoOpen, setInfoOpen] = useState(false);
  const [heatPulse, setHeatPulse] = useState(false);
  const [rinsePulse, setRinsePulse] = useState(false);
  const [blotPulse, setBlotPulse] = useState(false);
  const [banner, setBanner] = useState<{
    key: TranslationKey;
    tone: 'info' | 'warning' | 'success';
  } | null>(null);
  const [liveCoverslipDeg, setLiveCoverslipDeg] = useState<number>(45);

  const slideZoneRef = useRef<HTMLDivElement | null>(null);
  const flameZoneRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveDragState | null>(null);
  const hoverZoneRef = useRef<'flame' | 'slide' | null>(null);
  const inFlameRef = useRef(false);
  const lastFrameRef = useRef<number>(0);
  const lastHoverDropRef = useRef<number>(0);
  const dragTrailRef = useRef<Array<{ x: number; y: number }>>([]);
  const dropIdRef = useRef(1);
  const bannerTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const springTimerRef = useRef<number | null>(null);
  const infoPopoverRef = useRef<HTMLDivElement | null>(null);

  dragRef.current = dragState;
  hoverZoneRef.current = hoverZone;

  const airborneTool: DraggableBenchTool = dragState?.hasMoved
    ? dragState.tool
    : springBack
      ? springBack.tool
      : null;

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

  const triggerPulse = (kind: 'heat' | 'rinse' | 'blot', ms = 480) => {
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    if (kind === 'heat') setHeatPulse(true);
    if (kind === 'rinse') setRinsePulse(true);
    if (kind === 'blot') setBlotPulse(true);
    pulseTimerRef.current = window.setTimeout(() => {
      setHeatPulse(false);
      setRinsePulse(false);
      setBlotPulse(false);
    }, ms);
  };

  const showNotice = (
    key: TranslationKey,
    tone: 'info' | 'warning' | 'success' = 'info'
  ) => {
    if (tone === 'warning' && !shouldShowAlert) return;
    setBanner({ key, tone });
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBanner(null), 3400);
  };

  // Close info popover automatically when switching to Exam Mode or clicking outside
  useEffect(() => {
    if (isRealistic) setInfoOpen(false);
  }, [isRealistic]);

  useEffect(() => {
    if (!infoOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (
        infoPopoverRef.current &&
        !infoPopoverRef.current.contains(e.target as Node)
      ) {
        setInfoOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, [infoOpen]);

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
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
      if (springTimerRef.current) window.clearTimeout(springTimerRef.current);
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

  // Real-time warning if decolorizer crosses >20s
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

  // Spawn animated reagent / water drops falling onto the glass slide
  const spawnDrop = (color: string, fromX?: number, fromY?: number) => {
    const rect = slideZoneRef.current?.getBoundingClientRect();
    const id = dropIdRef.current++;
    const x =
      fromX ??
      (rect ? rect.left + rect.width * (0.4 + Math.random() * 0.25) : 200);
    const y = fromY ?? (rect ? rect.top + rect.height * 0.25 : 300);
    setDrops((prev) => [...prev.slice(-8), { id, x, y, color }]);
    window.setTimeout(() => {
      setDrops((prev) => prev.filter((d) => d.id !== id));
    }, 440);
  };

  const logScorchedMistake = () => {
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
  };

  const logUnfixedWashMistake = () => {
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
  };

  const applyToolOntoSlide = (
    tool: Exclude<DraggableBenchTool, null | 'slide'>,
    dropOrigin?: { x: number; y: number }
  ) => {
    if (
      tool === 'crystal-violet' ||
      tool === 'iodine' ||
      tool === 'decolorizer' ||
      tool === 'safranin' ||
      tool === 'lpcb'
    ) {
      const dropColor = REAGENT_COLORS[tool] ?? '#6D28D9';
      spawnDrop(dropColor, dropOrigin?.x, dropOrigin?.y);
      spawnDrop(dropColor, dropOrigin ? dropOrigin.x + 8 : undefined, dropOrigin ? dropOrigin.y + 6 : undefined);
      labAudio.playSterileChime();
      setStainState((prev) => applyStainReagent(prev, tool));
      setEquippedReagent(null);
      return;
    }

    if (tool === 'water') {
      spawnDrop('#38BDF8', dropOrigin?.x, dropOrigin?.y);
      spawnDrop('#7DD3FC', dropOrigin ? dropOrigin.x - 10 : undefined, dropOrigin ? dropOrigin.y + 4 : undefined);
      triggerPulse('rinse', 520);
      labAudio.playClick();
      setStainState((prev) => {
        const next = rinseSlideWithWater(prev);
        if (
          !prev.heatFixed &&
          prev.heatPasses === 0 &&
          prev.activeReagent !== 'none'
        ) {
          logUnfixedWashMistake();
        }
        return next;
      });
      setEquippedReagent(null);
      return;
    }

    if (tool === 'blot') {
      triggerPulse('blot', 520);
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

    if (tool === 'coverslip' && protocol === 'lpcb') {
      let angleDeg = 45;
      if (dragTrailRef.current.length >= 2) {
        const a = dragTrailRef.current[0];
        const b = dragTrailRef.current[dragTrailRef.current.length - 1];
        const dx = Math.abs(b.x - a.x);
        const dy = Math.abs(b.y - a.y);
        angleDeg =
          dx + dy > 10
            ? (Math.atan2(dy, Math.max(1, dx)) * 180) / Math.PI
            : 45;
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
      setEquippedReagent(null);
    }
  };

  const launchSpringBack = (
    current: ActiveDragState,
    toX = current.originX,
    toY = current.originY
  ) => {
    if (springTimerRef.current) window.clearTimeout(springTimerRef.current);
    setSpringBack({
      tool: current.tool,
      fromX: current.x,
      fromY: current.y,
      toX,
      toY,
      width: current.width,
      height: current.height,
      started: false,
    });
    // Kick CSS transition on next frame so browser animates from exact release point
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setSpringBack((prev) => (prev ? { ...prev, started: true } : null));
      });
    });
    springTimerRef.current = window.setTimeout(() => {
      setSpringBack(null);
    }, 200);
  };

  // Hit-testing helper using the exact visual center of the dragged object
  const hitRect = (
    el: HTMLElement | null,
    x: number,
    y: number,
    pad = 26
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

  // Begin true 1:1 physical drag with source pointer capture + grab offset preservation
  const handleToolPointerDown =
    (tool: Exclude<DraggableBenchTool, null>) =>
    (e: React.PointerEvent<HTMLElement>) => {
      // Allow primary button / touch only
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (tool === 'slide' && equippedReagent) return;
      if (tool === 'slide' && protocol !== 'gram') return;

      e.stopPropagation();
      const sourceEl = e.currentTarget;
      const rect = sourceEl.getBoundingClientRect();
      const originX = rect.left + rect.width / 2;
      const originY = rect.top + rect.height / 2;
      const thumbLiftY = e.pointerType === 'touch' ? TOUCH_THUMB_LIFT_PX : 0;

      // Capture pointer on the original resting slot so mobile Safari/Chrome never cancel mid-drag
      try {
        sourceEl.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events may throw
      }

      if (springTimerRef.current) {
        window.clearTimeout(springTimerRef.current);
        setSpringBack(null);
      }

      const initial: ActiveDragState = {
        tool,
        pointerId: e.pointerId,
        sourceEl,
        x: originX,
        y: originY,
        originX,
        originY,
        grabOffsetX: e.clientX - originX,
        grabOffsetY: e.clientY - originY,
        startClientX: e.clientX,
        startClientY: e.clientY,
        thumbLiftY,
        width: rect.width,
        height: rect.height,
        hasMoved: false,
      };

      lastFrameRef.current = performance.now();
      dragTrailRef.current = [{ x: e.clientX, y: e.clientY }];
      setDragState(initial);
    };

  // Global pointer move/up/cancel engine synced with captured pointerId
  useEffect(() => {
    if (!dragState) return;

    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;

      const now = performance.now();
      const dtMs = Math.min(120, Math.max(10, now - lastFrameRef.current));
      lastFrameRef.current = now;

      const dist = Math.hypot(
        e.clientX - cur.startClientX,
        e.clientY - cur.startClientY
      );
      const hasMoved = cur.hasMoved || dist >= 7;

      // Visual center subtracts grab offset AND applies upward thumb clearance on touch
      const nextX = e.clientX - cur.grabOffsetX;
      const nextY = e.clientY - cur.grabOffsetY - (hasMoved ? cur.thumbLiftY : 0);

      if (hasMoved) {
        dragTrailRef.current.push({ x: nextX, y: nextY });
        if (dragTrailRef.current.length > 8) dragTrailRef.current.shift();
      }

      if (hasMoved && cur.tool === 'coverslip' && dragTrailRef.current.length >= 2) {
        const first = dragTrailRef.current[0];
        const last = dragTrailRef.current[dragTrailRef.current.length - 1];
        const dx = Math.abs(last.x - first.x);
        const dy = Math.abs(last.y - first.y);
        if (dx + dy > 8) {
          setLiveCoverslipDeg(
            Math.round((Math.atan2(dy, Math.max(1, dx)) * 180) / Math.PI)
          );
        }
      }

      setDragState((prev) =>
        prev && prev.pointerId === cur.pointerId
          ? { ...prev, x: nextX, y: nextY, hasMoved }
          : prev
      );

      if (!hasMoved) return;

      if (cur.tool === 'slide' && protocol === 'gram') {
        const overFlame = hitRect(flameZoneRef.current, nextX, nextY, 34);
        setHoverZone(overFlame ? 'flame' : null);

        if (overFlame) {
          const enteredNow = !inFlameRef.current;
          inFlameRef.current = true;
          if (enteredNow) {
            labAudio.playSterileChime();
            triggerPulse('heat', 420);
            try {
              navigator.vibrate?.(18);
            } catch {
              // ignore unsupported browsers
            }
          }
          setStainState((prev) => {
            const next = recordHeatFixDwell(prev, dtMs, enteredNow);
            if (!prev.heatScorched && next.heatScorched) {
              logScorchedMistake();
            }
            return next;
          });
        } else {
          inFlameRef.current = false;
        }
      } else {
        const overSlide = hitRect(slideZoneRef.current, nextX, nextY, 34);
        setHoverZone(overSlide ? 'slide' : null);

        // Emit subtle animated preview droplets while holding a tilted bottle over the slide
        if (
          overSlide &&
          REAGENT_COLORS[cur.tool] &&
          now - lastHoverDropRef.current > 320
        ) {
          lastHoverDropRef.current = now;
          spawnDrop(REAGENT_COLORS[cur.tool], nextX + 8, nextY + 24);
        }
      }
    };

    const onUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;

      try {
        cur.sourceEl?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }

      const wasDrag = cur.hasMoved;
      const dropX = cur.x;
      const dropY = cur.y;
      inFlameRef.current = false;
      setHoverZone(null);
      setDragState(null);

      if (!wasDrag) {
        // Quick tap: toggle equip on reagent tools for accessible tap-to-apply fallback
        if (cur.tool !== 'slide') {
          const tappedTool = cur.tool;
          labAudio.playClick();
          setEquippedReagent((prev) => (prev === tappedTool ? null : tappedTool));
        }
        dragTrailRef.current = [];
        return;
      }

      if (cur.tool === 'slide') {
        launchSpringBack(cur);
        dragTrailRef.current = [];
        return;
      }

      const overSlide = hitRect(slideZoneRef.current, dropX, dropY, 38);
      if (overSlide) {
        applyToolOntoSlide(cur.tool, { x: dropX + 8, y: dropY + 22 });
      }
      launchSpringBack(cur);
      dragTrailRef.current = [];
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(dragState), protocol, isRealistic, shouldShowAlert]);

  // Tap-to-Apply fallback when user tapped a tool then tapped the slide
  const handleSlideClick = () => {
    if (!equippedReagent) return;
    applyToolOntoSlide(equippedReagent);
  };

  // Quick tactile flame pass when tapping the Bunsen burner during Gram heat-fixation
  const handleTapFlameHeatFix = () => {
    if (protocol !== 'gram') return;
    labAudio.playSterileChime();
    triggerPulse('heat', 420);
    setStainState((prev) => {
      const next = recordHeatFixDwell(prev, 260, true);
      if (!prev.heatScorched && next.heatScorched) {
        logScorchedMistake();
      }
      return next;
    });
  };

  // Current guided instruction + concise scientific note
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

  const activeReagentTargetSec = getTargetSecondsForReagent(
    stainState.activeReagent
  );
  const activeReagentAccent =
    REAGENT_COLORS[stainState.activeReagent] ?? '#0D9488';
  const isOverDecolNow =
    stainState.activeReagent === 'decolorizer' &&
    stainState.activeReagentSec > 20;

  const canMoveToMicroscope =
    protocol === 'lpcb'
      ? stainState.lpcbDropApplied && stainState.coverslipPlaced
      : stainState.safraninSec > 0 || stainState.blottedDry;

  const handleReset = () => {
    prevOverDecolRef.current = false;
    setBanner(null);
    setInfoOpen(false);
    setEquippedReagent(null);
    setDragState(null);
    setSpringBack(null);
    setStainState(createInitialStainingState(organismId, protocol));
  };

  // Pre-touch Training Ghost-Hand cue — hidden instantly while dragging or springing back
  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (dragState || springBack) return null;

    if (equippedReagent) {
      return {
        stepKey: `stain-apply-${equippedReagent}`,
        fromSelector: `[data-testid="stain-drag-${equippedReagent}"]`,
        toSelector: '[data-testid="staining-slide-zone"]',
        actionType: 'drag',
        label: isAr ? 'اسحب للشريحة' : 'Drag to slide',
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
        toSelector: '[data-testid="staining-slide-zone"]',
        actionType: 'drag',
        label: isAr ? 'اسحب للشريحة' : 'Drag to slide',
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
  }, [canMoveToMicroscope, dragState, equippedReagent, highlightedTool, isAr, springBack]);

  // Compact 6-step localized progress stepper definitions
  const gramSteps = [
    {
      key: 'flame',
      label: isAr ? 'اللهب' : 'Flame',
      done: stainState.heatFixed,
      current: nextStage === 'heat-fix',
      warn: stainState.heatScorched,
    },
    {
      key: 'cv',
      label: isAr ? 'بنفسج' : 'CV',
      done: stainState.crystalVioletSec > 0 && stainState.activeReagent !== 'crystal-violet',
      current: nextStage === 'crystal-violet' || nextStage === 'rinse-1',
      warn: false,
    },
    {
      key: 'i2',
      label: isAr ? 'يود' : 'I₂',
      done: stainState.iodineSec > 0 && stainState.activeReagent !== 'iodine',
      current: nextStage === 'iodine' || nextStage === 'rinse-2',
      warn: false,
    },
    {
      key: 'alc',
      label: isAr ? 'كحول' : 'Alc 95%',
      done: stainState.decolorizerSec > 0 && stainState.activeReagent !== 'decolorizer',
      current: nextStage === 'decolorizer' || nextStage === 'rinse-3',
      warn: outcome.overDecolorized,
    },
    {
      key: 'saf',
      label: isAr ? 'صفرانين' : 'Safranin',
      done: stainState.safraninSec > 0 && stainState.activeReagent !== 'safranin',
      current: nextStage === 'safranin' || nextStage === 'rinse-4',
      warn: false,
    },
    {
      key: 'blot',
      label: isAr ? 'تجفيف' : 'Blot',
      done: stainState.blottedDry,
      current: nextStage === 'blot-dry',
      warn: false,
    },
  ];

  // Visual artwork renderer shared identically between resting slot & topmost drag portal
  const renderToolGraphic = (
    tool: Exclude<DraggableBenchTool, null>,
    opts: { tilted?: boolean; overFlame?: boolean; inPortal?: boolean } = {}
  ) => {
    if (tool === 'slide') {
      return (
        <GlassSlideArtwork
          organismShortName={organism.shortName}
          stainState={stainState}
          protocol={protocol}
          isAr={isAr}
          heatingShimmer={heatPulse || Boolean(opts.overFlame)}
          rinseAnim={rinsePulse && !opts.inPortal}
          blotAnim={blotPulse && !opts.inPortal}
          className="w-[244px] h-[74px] sm:w-[296px] sm:h-[88px]"
        />
      );
    }
    if (tool === 'water') {
      return (
        <WashBottleSvg
          pouring={Boolean(opts.tilted)}
          className={opts.inPortal ? 'w-14 h-16' : 'w-11 h-12 sm:w-12 sm:h-14'}
        />
      );
    }
    if (tool === 'blot') {
      return (
        <BlottingPaperSvg
          className={opts.inPortal ? 'w-14 h-16' : 'w-9 h-11 sm:w-11 sm:h-13'}
        />
      );
    }
    if (tool === 'coverslip') {
      return (
        <CoverslipSvg
          className={opts.inPortal ? 'w-14 h-14' : 'w-11 h-11 sm:w-12 sm:h-12'}
        />
      );
    }
    const spec =
      tool === 'lpcb' ? LPCB_BOTTLE_SPEC : GRAM_BOTTLE_SPECS[tool];
    return (
      <DropperBottleSvg
        spec={spec}
        tilted={Boolean(opts.tilted)}
        className={opts.inPortal ? 'w-12 h-16' : 'w-9 h-11 sm:w-11 sm:h-14'}
      />
    );
  };

  // Topmost unclipped portal rendering the ACTUAL real dragged or springing-back tool
  const activePortalVisual = (() => {
    if (dragState && dragState.hasMoved) {
      const isTiltedOverSlide =
        dragState.tool !== 'slide' && hoverZone === 'slide';
      const isSlideOverFlame =
        dragState.tool === 'slide' && hoverZone === 'flame';

      const rotateDeg =
        dragState.tool === 'coverslip'
          ? -Math.min(55, Math.max(12, liveCoverslipDeg))
          : dragState.tool === 'slide'
            ? isSlideOverFlame
              ? -3
              : 0
            : isTiltedOverSlide
              ? dragState.tool === 'water'
                ? 28
                : 24
              : 0;

      return (
        <div
          className="fixed inset-0 z-50 pointer-events-none select-none overflow-hidden"
          style={{ pointerEvents: 'none' }}
          aria-hidden="true"
        >
          <div
            data-testid="staining-active-drag-object"
            style={{
              position: 'fixed',
              left: 0,
              top: 0,
              transform: `translate3d(${dragState.x.toFixed(1)}px, ${dragState.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(1.06) rotate(${rotateDeg}deg)`,
              transformOrigin: 'center center',
              transition: 'filter 120ms ease-out',
              filter: 'drop-shadow(0 18px 22px rgba(15, 23, 42, 0.28))',
              willChange: 'transform',
            }}
          >
            {renderToolGraphic(dragState.tool, {
              tilted: isTiltedOverSlide,
              overFlame: isSlideOverFlame,
              inPortal: true,
            })}
          </div>
        </div>
      );
    }

    if (springBack) {
      const tx = springBack.started ? springBack.toX : springBack.fromX;
      const ty = springBack.started ? springBack.toY : springBack.fromY;
      return (
        <div
          className="fixed inset-0 z-50 pointer-events-none select-none overflow-hidden"
          style={{ pointerEvents: 'none' }}
          aria-hidden="true"
        >
          <div
            style={{
              position: 'fixed',
              left: 0,
              top: 0,
              transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) translate(-50%, -50%) scale(${springBack.started ? 1 : 1.04})`,
              transformOrigin: 'center center',
              transition: 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1)',
              filter: 'drop-shadow(0 10px 16px rgba(15, 23, 42, 0.16))',
              willChange: 'transform',
            }}
          >
            {renderToolGraphic(springBack.tool, { inPortal: true })}
          </div>
        </div>
      );
    }

    return null;
  })();

  const isSlideAirborne = airborneTool === 'slide';
  const showTrainingHighlights = !isRealistic;
  const displayedHeatPasses = Math.min(3, stainState.heatPasses);

  return (
    <div
      data-testid="staining-bench-view"
      className="h-[100dvh] w-screen overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      {/* ZONE 1A: Shared Compact Top Bar + Mobile Step Banner & Training/Exam Toggle */}
      <StudioTopBar
        backLabel={t('staining.backToMicroscope')}
        onBack={onBack}
        onReset={handleReset}
        goalText={goalText}
        goalIcon={<Sparkles className="w-3.5 h-3.5 text-teal-400 shrink-0" />}
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="staining-back-btn"
        resetTestId="staining-reset-btn"
        goalTestId="staining-goal-pill"
      />

      {/* Non-overlapping 5-Zone Main Vertical Column */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden relative px-2 sm:px-5 pb-2.5 pt-1.5 gap-2">
        {/* Ephemeral Warning / Confirmation Toast */}
        {banner && (
          <div
            role="status"
            data-testid="staining-alert"
            className={`fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-3.5 py-2 rounded-xl border-2 shadow-xl text-xs font-extrabold flex items-center gap-2 ${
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

        {/* ZONE 1B: Sleek Horizontal Progress Stepper directly below Top Toggle */}
        <section
          aria-label={isAr ? 'مراحل الصبغ' : 'Staining steps'}
          className="shrink-0 w-full max-w-3xl mx-auto"
        >
          {protocol === 'gram' ? (
            <ol className="grid grid-cols-6 gap-1 sm:gap-2">
              {gramSteps.map((step) => {
                const isActive = step.current && !step.done;
                return (
                  <li
                    key={step.key}
                    className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl border transition-colors ${
                      step.warn
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : isActive && showTrainingHighlights
                          ? 'bg-teal-50 border-teal-400 ring-2 ring-teal-300/60 text-teal-900'
                          : step.done
                            ? 'bg-emerald-50/90 border-emerald-300 text-emerald-800'
                            : 'bg-white/75 border-slate-200/80 text-slate-500'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-extrabold mb-0.5 ${
                        step.warn
                          ? 'bg-rose-500 text-white'
                          : step.done
                            ? 'bg-emerald-500 text-white'
                            : isActive && showTrainingHighlights
                              ? 'bg-teal-500 text-white'
                              : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {step.done ? (
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      ) : step.warn ? (
                        '!'
                      ) : (
                        ''
                      )}
                    </span>
                    <span
                      dir={isAr ? 'rtl' : 'ltr'}
                      className="text-[9.5px] sm:text-[11px] font-extrabold leading-none whitespace-nowrap"
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <ol className="grid grid-cols-2 gap-2 max-w-xs mx-auto">
              {[
                {
                  key: 'lpcb',
                  label: isAr ? 'قطرة LPCB' : 'LPCB Drop',
                  done: stainState.lpcbDropApplied,
                  current: nextStage === 'lpcb-drop',
                  warn: false,
                },
                {
                  key: 'cover',
                  label: isAr ? 'غطاء 45°' : '45° Coverslip',
                  done: stainState.coverslipPlaced,
                  current: nextStage === 'coverslip',
                  warn: stainState.airBubbles,
                },
              ].map((step) => (
                <li
                  key={step.key}
                  className={`flex items-center justify-center gap-1.5 py-1 px-2.5 rounded-xl border text-[11px] font-extrabold ${
                    step.warn
                      ? 'bg-amber-50 border-amber-400 text-amber-900'
                      : step.current && !step.done && showTrainingHighlights
                        ? 'bg-teal-50 border-teal-400 ring-2 ring-teal-300/60 text-teal-900'
                        : step.done
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-white/75 border-slate-200 text-slate-500'
                  }`}
                >
                  {step.done && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                  <span>{step.label}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* ZONE 2: Upper Processing Bench — Burner + Reaction Timer + Water Rinse + Training Info Pill */}
        <section
          ref={infoPopoverRef}
          className="shrink-0 relative w-full max-w-3xl mx-auto rounded-2xl bg-slate-100/80 border border-slate-200/90 px-2.5 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2"
        >
          {/* Left/Start: Bunsen Burner Station (Gram only) */}
          {protocol === 'gram' ? (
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
              aria-label={t('staining.toolFlame')}
              className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded-xl transition-all cursor-pointer shrink-0 ${
                hoverZone === 'flame'
                  ? 'bg-amber-100/80 ring-2 ring-amber-400 scale-[1.03]'
                  : showTrainingHighlights && highlightedTool === 'slide'
                    ? 'bg-teal-50/70 ring-1 ring-teal-300/80'
                    : 'hover:bg-white/60'
              }`}
            >
              <BunsenBurnerSvg
                hot={hoverZone === 'flame' || heatPulse}
                guided={showTrainingHighlights && highlightedTool === 'slide'}
              />
              <div className="flex flex-col items-start leading-tight">
                <span className="text-[10.5px] sm:text-xs font-extrabold text-slate-800 whitespace-nowrap">
                  {t('staining.toolFlame')}
                </span>
                <span
                  data-testid="staining-flame-passes"
                  dir="ltr"
                  className={`mt-0.5 inline-block [unicode-bidi:isolate] font-lab-mono text-[10.5px] font-extrabold px-1.5 py-0.5 rounded-md ${
                    stainState.heatScorched
                      ? 'bg-rose-100 text-rose-700'
                      : stainState.heatFixed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {displayedHeatPasses}/3
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 min-w-0">
              <span
                dir="ltr"
                className="inline-block [unicode-bidi:isolate] font-lab-mono text-sky-700"
              >
                {organism.shortName}
              </span>
              <span className="hidden sm:inline text-slate-400">·</span>
              <span className="truncate text-[11px] text-slate-600">
                {isAr ? organism.arabicName : organism.scientificName}
              </span>
            </div>
          )}

          {/* Center: Compact Integrated Reaction Timer Pill + Radial Progress Ring */}
          <div className="flex items-center gap-1.5 min-w-0 justify-center">
            {protocol === 'gram' ? (
              <div
                data-testid="staining-timer-readout"
                className={`flex items-center gap-1.5 px-2 py-1 rounded-full border transition-colors ${
                  isOverDecolNow
                    ? 'bg-rose-600 border-rose-700 text-white'
                    : stainState.activeReagent !== 'none'
                      ? 'bg-slate-900 border-slate-700 text-white'
                      : 'bg-white/95 border-slate-200 text-slate-700'
                }`}
              >
                {stainState.activeReagent !== 'none' ? (
                  <ReactionTimerRing
                    elapsedSec={stainState.activeReagentSec}
                    targetSec={activeReagentTargetSec}
                    accentColor={activeReagentAccent}
                    size={26}
                    warn={isOverDecolNow}
                  />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                )}
                <span
                  dir="ltr"
                  className="inline-block [unicode-bidi:isolate] font-lab-mono text-[11.5px] sm:text-xs font-extrabold tabular-nums"
                >
                  {stainState.activeReagentSec.toFixed(1)} s
                </span>
              </div>
            ) : (
              <div className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-extrabold text-slate-700">
                {isAr ? 'زاوية' : 'Angle'}{' '}
                <span
                  dir="ltr"
                  className="inline-block [unicode-bidi:isolate] font-lab-mono text-sky-700"
                >
                  45°
                </span>
              </div>
            )}

            {/* Tiny Training-Only Info Pill (opens compact science popover on tap) */}
            {showTrainingHighlights && (
              <button
                type="button"
                data-testid="staining-info-pill"
                aria-expanded={infoOpen}
                aria-label={isAr ? 'معلومة علمية للخطوة الحالية' : 'Step science info'}
                onClick={() => {
                  labAudio.playClick();
                  setInfoOpen((v) => !v);
                }}
                className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  infoOpen
                    ? 'bg-sky-600 border-sky-700 text-white'
                    : 'bg-white border-sky-300 text-sky-700 hover:bg-sky-50'
                }`}
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right/End: Draggable Water Rinse Wash Bottle (Gram only) */}
          {protocol === 'gram' ? (
            <div
              data-testid="stain-drag-water"
              role="button"
              tabIndex={0}
              aria-pressed={equippedReagent === 'water'}
              aria-label={t('staining.toolWater')}
              onPointerDown={handleToolPointerDown('water')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setEquippedReagent((p) => (p === 'water' ? null : 'water'));
                }
              }}
              style={{ touchAction: 'none', userSelect: 'none' }}
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded-xl transition-all cursor-grab active:cursor-grabbing shrink-0 ${
                equippedReagent === 'water'
                  ? 'bg-sky-100 ring-2 ring-sky-500'
                  : showTrainingHighlights && highlightedTool === 'water'
                    ? 'bg-teal-50 ring-2 ring-teal-400/80'
                    : 'hover:bg-white/60'
              }`}
            >
              <div className="flex flex-col items-end leading-tight">
                <span className="text-[10.5px] sm:text-xs font-extrabold text-slate-800 whitespace-nowrap">
                  {isAr ? 'شطف ماء' : 'Rinse'}
                </span>
                <span
                  dir="ltr"
                  className="mt-0.5 inline-block [unicode-bidi:isolate] font-lab-mono text-[9.5px] font-bold text-sky-700"
                >
                  H₂O
                </span>
              </div>
              <div
                className={
                  airborneTool === 'water'
                    ? 'opacity-30 border border-dashed border-sky-500 rounded-lg p-0.5'
                    : ''
                }
              >
                <WashBottleSvg className="w-10 h-12 sm:w-11 sm:h-13" />
              </div>
            </div>
          ) : (
            <div className="w-7 shrink-0" aria-hidden="true" />
          )}

          {/* Compact Training-Mode Science Popover */}
          {showTrainingHighlights && infoOpen && (
            <div
              role="dialog"
              data-testid="staining-why-note"
              className="absolute top-[calc(100%+6px)] inset-x-2 sm:inset-x-auto sm:end-3 sm:w-80 z-40 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 text-start"
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <span className="text-xs font-extrabold text-slate-900">
                  {protocol === 'gram'
                    ? isAr
                      ? 'المبدأ العلمي للخطوة'
                      : 'Step Science'
                    : isAr
                      ? 'تحضير صبغة الفطور'
                      : 'LPCB Mount'}{' '}
                  ·{' '}
                  <span
                    dir="ltr"
                    className="inline-block [unicode-bidi:isolate] text-sky-700 font-lab-mono"
                  >
                    {organism.shortName}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setInfoOpen(false)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11.5px] leading-relaxed text-slate-600">
                {whyText}
              </p>
            </div>
          )}
        </section>

        {/* ZONE 3: Dedicated Center Slide Stage (Generous open clearance, light metallic two-rod rack) */}
        <section className="flex-1 min-h-0 flex flex-col items-center justify-center relative py-2">
          {/* Quiet organism cue above the rack */}
          <div className="mb-2 flex items-center gap-2 text-[11px] font-bold text-slate-500">
            <span
              dir="ltr"
              className="inline-block [unicode-bidi:isolate] font-lab-mono text-slate-700 font-extrabold"
            >
              {organism.shortName}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {equippedReagent
                ? isAr
                  ? 'انقر الشريحة لتطبيق الأداة'
                  : 'Tap slide to apply tool'
                : protocol === 'gram' && !stainState.heatFixed
                  ? isAr
                    ? 'اسحب الشريحة فوق اللهب'
                    : 'Drag slide across flame'
                  : isAr
                    ? 'اسحب الأداة مباشرة فوق الشريحة'
                    : 'Drag any tool onto the slide'}
            </span>
          </div>

          {/* Sleek Light Metallic Two-Rod Staining Rack */}
          <div
            className={`relative w-[286px] sm:w-[348px] h-[116px] sm:h-[132px] rounded-2xl bg-gradient-to-b from-slate-200/80 via-slate-100/90 to-slate-200/95 border border-slate-300/90 flex items-center justify-center transition-all ${
              equippedReagent || hoverZone === 'slide'
                ? 'ring-3 ring-emerald-400/75 border-emerald-400 shadow-[0_18px_36px_-18px_rgba(16,185,129,0.5)]'
                : showTrainingHighlights && highlightedTool === 'slide'
                  ? 'ring-2 ring-teal-400/60 shadow-[0_18px_36px_-18px_rgba(15,23,42,0.28)]'
                  : 'shadow-[0_18px_36px_-18px_rgba(15,23,42,0.24)]'
            }`}
          >
            {/* Subtle recessed stainless drain tray interior */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-xl bg-gradient-to-b from-slate-300/55 via-slate-200/35 to-slate-300/60"
            />

            {/* Two parallel brushed metallic support rods */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 top-[18px] h-2 rounded-full bg-gradient-to-b from-white via-slate-300 to-slate-500 shadow-xs"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 bottom-[18px] h-2 rounded-full bg-gradient-to-b from-white via-slate-300 to-slate-500 shadow-xs"
            />

            {/* Radial countdown ring anchored neatly on the rack edge while actively staining */}
            {stainState.activeReagent !== 'none' &&
              stainState.activeReagent !== 'lpcb' && (
                <div className="pointer-events-none absolute -top-3.5 end-3 z-20 flex items-center gap-1 bg-white rounded-full p-0.5 shadow-md border border-slate-200">
                  <ReactionTimerRing
                    elapsedSec={stainState.activeReagentSec}
                    targetSec={activeReagentTargetSec}
                    accentColor={activeReagentAccent}
                    size={30}
                    warn={isOverDecolNow}
                  />
                </div>
              )}

            {/* Draggable Frosted Glass Slide Slot */}
            <div
              ref={slideZoneRef}
              data-testid="staining-slide-zone"
              onClick={handleSlideClick}
              onPointerDown={handleToolPointerDown('slide')}
              style={{ touchAction: 'none', userSelect: 'none' }}
              className={`relative z-10 flex items-center justify-center rounded-[10px] transition-transform ${
                equippedReagent
                  ? 'cursor-pointer scale-[1.02]'
                  : protocol === 'gram'
                    ? 'cursor-grab active:cursor-grabbing'
                    : ''
              }`}
            >
              {isSlideAirborne ? (
                /* Dashed ghost outline left in rack while real slide is airborne */
                <div className="w-[244px] h-[74px] sm:w-[296px] sm:h-[88px] rounded-[10px] border-2 border-dashed border-slate-500/60 bg-slate-300/20 opacity-45 flex items-center justify-center">
                  <span className="text-[10px] font-bold text-slate-600">
                    {isAr ? 'الشريحة محمولة' : 'Slide in hand'}
                  </span>
                </div>
              ) : (
                <GlassSlideArtwork
                  organismShortName={organism.shortName}
                  stainState={stainState}
                  protocol={protocol}
                  isAr={isAr}
                  heatingShimmer={heatPulse}
                  rinseAnim={rinsePulse}
                  blotAnim={blotPulse}
                  className="w-[244px] h-[74px] sm:w-[296px] sm:h-[88px]"
                />
              )}
            </div>
          </div>

          {/* Grounded ambient contact shadow beneath rack */}
          <div
            aria-hidden="true"
            className="w-[260px] sm:w-[320px] h-3 mt-1 rounded-full studio-contact-shadow opacity-70"
          />
        </section>

        {/* ZONE 4: Dedicated Bottom Reagent Shelf (4 Stain Dropper Bottles + Blotting Paper in clean grid-cols-5) */}
        <section
          data-testid="staining-reagent-dock"
          className="shrink-0 w-full max-w-3xl mx-auto rounded-2xl bg-white/95 border border-slate-200/90 border-t-[3px] border-t-slate-300 px-1 sm:px-3 pt-2 pb-1.5 shadow-sm"
        >
          {protocol === 'gram' ? (
            <div className="grid grid-cols-5 gap-1 sm:gap-2.5 items-stretch">
              {GRAM_SHELF_ITEMS.map((item) => {
                const spec = GRAM_BOTTLE_SPECS[item.id];
                const isEquipped = equippedReagent === item.id;
                const isAirborne = airborneTool === item.id;
                const glow =
                  showTrainingHighlights &&
                  !equippedReagent &&
                  highlightedTool === item.id;

                return (
                  <div
                    key={item.id}
                    data-testid={`stain-drag-${item.id}`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isEquipped}
                    onPointerDown={handleToolPointerDown(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setEquippedReagent((p) => (p === item.id ? null : item.id));
                      }
                    }}
                    style={{ touchAction: 'none', userSelect: 'none' }}
                    className={`flex flex-col items-center justify-between py-1.5 px-0.5 rounded-xl border transition-all cursor-grab active:cursor-grabbing ${
                      isEquipped
                        ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-300/70 -translate-y-0.5'
                        : glow
                          ? 'bg-teal-50/85 border-teal-400 ring-2 ring-teal-300/70'
                          : 'bg-slate-50/60 border-transparent hover:border-slate-200'
                    }`}
                  >
                    <div
                      className={`h-11 sm:h-14 flex items-end justify-center ${
                        isAirborne
                          ? 'opacity-30 border border-dashed border-slate-400 rounded-lg px-1.5'
                          : ''
                      }`}
                    >
                      <DropperBottleSvg
                        spec={spec}
                        className="w-9 h-11 sm:w-11 sm:h-14"
                      />
                    </div>
                    <div className="mt-1 w-full text-center leading-tight flex flex-col items-center justify-between gap-1">
                      <span className="text-[9.5px] sm:text-[11px] font-extrabold text-slate-800 leading-[1.15] line-clamp-2 min-h-[22px] flex items-center justify-center">
                        {isAr ? item.labelAr : item.labelEn}
                      </span>
                      <span
                        className={`inline-flex items-center justify-center rounded-full px-1.5 py-1 text-[12.5px] sm:text-[13px] font-extrabold leading-none tabular-nums whitespace-nowrap ${item.badgeClass}`}
                      >
                        <span
                          dir="ltr"
                          className="inline-block [unicode-bidi:isolate]"
                        >
                          {item.time}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* 5th slot: Blotting Paper Pad */}
              <div
                data-testid="stain-drag-blot"
                role="button"
                tabIndex={0}
                aria-pressed={equippedReagent === 'blot'}
                onPointerDown={handleToolPointerDown('blot')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setEquippedReagent((p) => (p === 'blot' ? null : 'blot'));
                  }
                }}
                style={{ touchAction: 'none', userSelect: 'none' }}
                className={`flex flex-col items-center justify-between py-1.5 px-0.5 rounded-xl border transition-all cursor-grab active:cursor-grabbing ${
                  equippedReagent === 'blot'
                    ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-300/70 -translate-y-0.5'
                    : showTrainingHighlights &&
                        !equippedReagent &&
                        highlightedTool === 'blot'
                      ? 'bg-teal-50/85 border-teal-400 ring-2 ring-teal-300/70'
                      : 'bg-slate-50/60 border-transparent hover:border-slate-200'
                }`}
              >
                <div
                  className={`h-11 sm:h-14 flex items-end justify-center ${
                    airborneTool === 'blot'
                      ? 'opacity-30 border border-dashed border-amber-500 rounded-lg px-1.5'
                      : ''
                  }`}
                >
                  <BlottingPaperSvg className="w-9 h-11 sm:w-11 sm:h-13" />
                </div>
                <div className="mt-1 w-full text-center leading-tight flex flex-col items-center justify-between gap-1">
                  <span className="text-[9.5px] sm:text-[11px] font-extrabold text-slate-800 leading-[1.15] line-clamp-2 min-h-[22px] flex items-center justify-center">
                    {isAr ? 'ورق تنشيف' : 'Blot Paper'}
                  </span>
                  <span className="inline-flex items-center justify-center rounded-full px-1.5 py-1 text-[12.5px] sm:text-[13px] font-extrabold leading-none tabular-nums whitespace-nowrap bg-slate-100 text-slate-800 border border-slate-300">
                    {isAr ? 'تجفيف' : 'Dry'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
              <div
                data-testid="stain-drag-lpcb"
                role="button"
                tabIndex={0}
                aria-pressed={equippedReagent === 'lpcb'}
                onPointerDown={handleToolPointerDown('lpcb')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setEquippedReagent((p) => (p === 'lpcb' ? null : 'lpcb'));
                  }
                }}
                style={{ touchAction: 'none', userSelect: 'none' }}
                className={`flex flex-col items-center justify-center py-2 px-3 rounded-xl border transition-all cursor-grab active:cursor-grabbing ${
                  equippedReagent === 'lpcb'
                    ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-300/70'
                    : showTrainingHighlights &&
                        !equippedReagent &&
                        highlightedTool === 'lpcb'
                      ? 'bg-teal-50 border-teal-400 ring-2 ring-teal-300/70'
                      : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div
                  className={
                    airborneTool === 'lpcb'
                      ? 'opacity-30 border border-dashed border-blue-400 rounded-lg px-2'
                      : ''
                  }
                >
                  <DropperBottleSvg spec={LPCB_BOTTLE_SPEC} className="w-10 h-13" />
                </div>
                <span className="mt-1 text-[11px] font-extrabold text-slate-800 whitespace-nowrap">
                  {t('staining.toolLpcb')}
                </span>
              </div>

              <div
                data-testid="stain-drag-coverslip"
                role="button"
                tabIndex={0}
                aria-pressed={equippedReagent === 'coverslip'}
                onPointerDown={handleToolPointerDown('coverslip')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setEquippedReagent((p) => (p === 'coverslip' ? null : 'coverslip'));
                  }
                }}
                style={{ touchAction: 'none', userSelect: 'none' }}
                className={`flex flex-col items-center justify-center py-2 px-3 rounded-xl border transition-all cursor-grab active:cursor-grabbing ${
                  equippedReagent === 'coverslip'
                    ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-300/70'
                    : showTrainingHighlights &&
                        !equippedReagent &&
                        highlightedTool === 'coverslip'
                      ? 'bg-teal-50 border-teal-400 ring-2 ring-teal-300/70'
                      : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div
                  className={
                    airborneTool === 'coverslip'
                      ? 'opacity-30 border border-dashed border-sky-400 rounded-lg p-1'
                      : ''
                  }
                >
                  <CoverslipSvg className="w-12 h-12" />
                </div>
                <span className="mt-1 text-[11px] font-extrabold text-slate-800 whitespace-nowrap">
                  {t('staining.toolCoverslip')}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* ZONE 5: Slim Full-Width Action Footer */}
        <footer className="shrink-0 w-full max-w-3xl mx-auto">
          <button
            type="button"
            data-testid="move-slide-to-microscope-btn"
            disabled={!canMoveToMicroscope}
            onClick={() => {
              labAudio.playSuccessFanfare();
              onComplete(outcome);
            }}
            className={`w-full h-11 sm:h-12 px-4 rounded-xl border text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-all ${
              canMoveToMicroscope
                ? 'bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-500 hover:to-emerald-400 border-emerald-700 text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.55)] cursor-pointer active:scale-[0.99]'
                : 'bg-slate-200/90 border-slate-300 text-slate-500 cursor-not-allowed'
            }`}
          >
            {canMoveToMicroscope ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <Microscope className="w-4 h-4 shrink-0" />
            )}
            <span className="whitespace-nowrap">{t('staining.moveSlideBtn')}</span>
            <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" />
          </button>
        </footer>
      </main>

      {/* Scoped droplet fall animation (respects reduced motion) */}
      <style>{`
        @keyframes staining-drop-fall {
          0% { transform: translate(-50%, -50%) scale(0.85); opacity: 0.95; }
          75% { transform: translate(-50%, 34px) scale(1.05); opacity: 0.9; }
          100% { transform: translate(-50%, 46px) scale(0.5); opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-stain-drop="true"] { animation: none !important; opacity: 0 !important; }
        }
      `}</style>

      {/* Falling Reagent / Water Droplets */}
      {drops.map((d) => (
        <div
          key={d.id}
          data-stain-drop="true"
          aria-hidden="true"
          className="fixed z-50 w-2.5 h-3.5 rounded-full pointer-events-none"
          style={{
            left: d.x,
            top: d.y,
            backgroundColor: d.color,
            transform: 'translate(-50%, -50%)',
            boxShadow: '0 2px 6px rgba(15,23,42,0.2)',
            animation: 'staining-drop-fall 440ms cubic-bezier(0.3, 0, 0.8, 0.6) forwards',
          }}
        />
      ))}

      {/* Topmost Unclipped Drag & Spring-Back Portal (REAL object moves 1:1!) */}
      {typeof document !== 'undefined' && activePortalVisual
        ? createPortal(activePortalVisual, document.body)
        : null}

      {/* Training-Only Universal Pre-Touch Ghost-Hand Guide */}
      <DomGhostDragCue
        active={!isRealistic && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isAr ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="staining-ghost-cue"
      />
    </div>
  );
}

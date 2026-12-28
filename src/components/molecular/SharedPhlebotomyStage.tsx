import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, ArrowLeft, ArrowRight, ScanLine } from 'lucide-react';
import { labAudio } from '../../utils/audio';
import { getSvgPoint } from '../../utils/svgInteraction';
import { GhostDragCue } from '../common/GhostDragCue';
import type { LabMode } from '../../types/labDiagnostics';
import type { VacutainerTubeType } from '../../data/molecularCases';
import {
  AlcoholSwabSVG,
  ButterflyNeedleSVG,
  EmptyDashedSlotSVG,
  PhlebotomyArmSVG,
  SterileGauzeSVG,
  TourniquetBandSVG,
  VacutainerTubeSVG,
  getPhysicalDragStyle,
} from './MolecularPrimitives';
import {
  ALCOHOL_SCRUB_RADIUS,
  DOCK_SNAP_RADIUS,
  GAUZE_SNAP_RADIUS,
  NEEDLE_INSERT_RADIUS,
  NEEDLE_PULL_DISTANCE,
  PHLEB_ANCHORS,
  PHLEB_ARM_TRANSFORM,
  PHLEB_VIEWBOX_H,
  PHLEB_VIEWBOX_H_JOURNEY,
  PHLEB_VIEWBOX_W,
  SHORT_TUBE_ORDER,
  SWIPE_INVERT_MIN_DY_PX,
  TAP_MAX_DISTANCE_PX,
  TOURNIQUET_SNAP_RADIUS,
  TUBE_META,
  canInsertNeedle,
  canPlaceGauze,
  canPullNeedle,
  canUntieTourniquet,
  computePhlebotomyCue,
  evaluateTubeSelection,
  getNextUnmixedJourneyTube,
  isAlcoholComplete,
  isPhlebotomyComplete,
  shortCodeToVacutainer,
  vacutainerToShortCode,
  type PhlebotomySnapshot,
  type ShortTubeCode,
} from './phlebotomyEngine';

export interface JourneyRoomAssignmentConfig {
  rooms: Array<{
    id: 'elisa' | 'pcr' | 'karyotype';
    labelAr: string;
    labelEn: string;
    requiredTube: ShortTubeCode;
    assignedTube: ShortTubeCode;
  }>;
  onAssignTube: (roomId: 'elisa' | 'pcr' | 'karyotype', tube: ShortTubeCode) => void;
}

export interface SharedPhlebotomyStageProps {
  mode: LabMode;
  isAr: boolean;
  /** Required specimen tube for single-tube labs (e.g., HEP, EDTA, SST) */
  requiredTube: ShortTubeCode;
  requiredTubeReasonAr?: string;
  requiredTubeReasonEn?: string;
  hasTourniquet?: boolean;
  /** Optional patient barcode verification banner (ELISA / PCR) */
  requiresBarcode?: boolean;
  barcodeVerified?: boolean;
  onVerifyBarcode?: () => void;
  patientName?: string;
  patientSubline?: string;
  patientBadge?: string;
  /** Current state (controlled by caller lab so scoring & post-phleb stay intact) */
  tourniquetApplied: boolean;
  tourniquetRemoved: boolean;
  tourniquetSeconds: number;
  alcoholWiped: boolean;
  needleInserted: boolean;
  needleRemoved: boolean;
  selectedTube: VacutainerTubeType | null;
  tubeFillPct: number;
  gauzeApplied: boolean;
  inversionCount: number;
  requiredInversions: number;
  hemolyzed?: boolean;
  /** Callbacks fired on validated tactile interactions */
  onTourniquetApply: () => void;
  onTourniquetRemove: () => void;
  onAlcoholComplete: () => void;
  onNeedleInsert: () => void;
  onNeedleRemove: () => void;
  onTubeMount: (tubeType: VacutainerTubeType, isWrong: boolean) => void;
  onGauzeApply: () => void;
  onInvertStep: (vigorous: boolean) => void;
  /** Multi-tube CLSI journey support (FullPatientJourneyLab) */
  multiTubeMode?: boolean;
  drawnSequence?: ShortTubeCode[];
  drawnFillByCode?: Record<ShortTubeCode, number>;
  hemolyzedByCode?: Record<ShortTubeCode, boolean>;
  inversionsByCode?: Record<ShortTubeCode, number>;
  onJourneyDrawTube?: (code: ShortTubeCode) => void;
  onJourneyInvertTube?: (code: ShortTubeCode, vigorous: boolean) => void;
  onJourneyUnmixedRouteWarning?: (code: ShortTubeCode) => void;
  journeyRooms?: JourneyRoomAssignmentConfig;
  /** Optional next-stage button shown strictly gated inside the footer row */
  nextButtonLabel?: string;
  onNextStage?: () => void;
  showMeTrigger?: number;
  onNotice?: (message: string, tone?: 'info' | 'warn' | 'ok') => void;
  /** Override to render extra top feedback or keep internal compact chip */
  className?: string;
}

type ActiveDragKind =
  | 'tourniquet'
  | 'tourniquet-remove'
  | 'alcohol'
  | 'needle'
  | 'needle-remove'
  | 'gauze'
  | 'invert-dock'
  | `tube-${ShortTubeCode}`
  | `assign-${ShortTubeCode}`;

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export const SharedPhlebotomyStage: React.FC<SharedPhlebotomyStageProps> = ({
  mode,
  isAr,
  requiredTube,
  requiredTubeReasonAr,
  requiredTubeReasonEn,
  hasTourniquet = true,
  requiresBarcode = false,
  barcodeVerified = true,
  onVerifyBarcode,
  patientName,
  patientSubline,
  patientBadge,
  tourniquetApplied,
  tourniquetRemoved,
  tourniquetSeconds,
  alcoholWiped,
  needleInserted,
  needleRemoved,
  selectedTube,
  tubeFillPct,
  gauzeApplied,
  inversionCount,
  requiredInversions,
  hemolyzed = false,
  onTourniquetApply,
  onTourniquetRemove,
  onAlcoholComplete,
  onNeedleInsert,
  onNeedleRemove,
  onTubeMount,
  onGauzeApply,
  onInvertStep,
  multiTubeMode = false,
  drawnSequence = [],
  drawnFillByCode,
  hemolyzedByCode,
  inversionsByCode,
  onJourneyDrawTube,
  onJourneyInvertTube,
  onJourneyUnmixedRouteWarning,
  journeyRooms,
  nextButtonLabel,
  onNextStage,
  showMeTrigger = 0,
  onNotice,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [alcoholPct, setAlcoholPct] = useState<number>(alcoholWiped ? 100 : 0);
  const [alcoholDrying, setAlcoholDrying] = useState(false);
  const alcoholCompletedRef = useRef(alcoholWiped);
  const dryingTimerRef = useRef<number | null>(null);

  const [activeDrag, setActiveDrag] = useState<ActiveDragKind | null>(null);
  const [dragPt, setDragPt] = useState<{ x: number; y: number } | null>(null);
  const [needleOffset, setNeedleOffset] = useState<{ x: number; y: number } | undefined>(undefined);
  const [dockFlipDeg, setDockFlipDeg] = useState<0 | 180>(0);
  const [tubeFlipDeg, setTubeFlipDeg] = useState<Record<ShortTubeCode, 0 | 180>>({
    SST: 0,
    HEP: 0,
    EDTA: 0,
  });
  const [localBanner, setLocalBanner] = useState<{ text: string; tone: 'info' | 'warn' | 'ok' } | null>(null);

  const lastScrubPtRef = useRef<{ x: number; y: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; ts: number } | null>(null);
  const lastInvertDirRef = useRef<1 | -1 | 0>(0);
  const lastInvertTsRef = useRef(0);
  const lastInvertYRef = useRef<number | null>(null);
  const movedDuringDragRef = useRef(false);
  const swipeInvertedRef = useRef(false);
  const tubeFlipLockRef = useRef<Record<ShortTubeCode, number>>({ SST: 0, HEP: 0, EDTA: 0 });
  const flipTimersRef = useRef<number[]>([]);

  // Sync external alcohol reset (e.g. mode switch or lab reset)
  useEffect(() => {
    if (alcoholWiped) {
      setAlcoholPct(100);
      alcoholCompletedRef.current = true;
    } else if (alcoholPct >= 100) {
      setAlcoholPct(0);
      alcoholCompletedRef.current = false;
      setAlcoholDrying(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alcoholWiped]);

  useEffect(() => {
    const timers = flipTimersRef.current;
    return () => {
      if (dryingTimerRef.current !== null) window.clearTimeout(dryingTimerRef.current);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const showFeedback = useCallback(
    (text: string, tone: 'info' | 'warn' | 'ok' = 'info') => {
      setLocalBanner({ text, tone });
      onNotice?.(text, tone);
      window.setTimeout(() => {
        setLocalBanner((prev) => (prev?.text === text ? null : prev));
      }, 3200);
    },
    [onNotice]
  );

  const effectiveAlcoholPct = alcoholWiped ? 100 : Math.min(100, Math.round(alcoholPct));
  const selectedShort: ShortTubeCode | null = selectedTube
    ? vacutainerToShortCode(selectedTube)
    : null;

  const nextJourneyTube: ShortTubeCode | null = multiTubeMode
    ? SHORT_TUBE_ORDER.find((c) => !drawnSequence.includes(c)) ?? null
    : null;

  const journeyMinInversions = multiTubeMode && inversionsByCode
    ? Math.min(...SHORT_TUBE_ORDER.map((c) => inversionsByCode[c] ?? 0))
    : inversionCount;

  const totalJourneyInversions = multiTubeMode && inversionsByCode
    ? SHORT_TUBE_ORDER.reduce((sum, c) => sum + Math.min(requiredInversions, inversionsByCode[c] ?? 0), 0)
    : inversionCount;

  const totalJourneyRequiredInversions = multiTubeMode ? requiredInversions * 3 : requiredInversions;

  const journeyCueRooms = useMemo(
    () =>
      journeyRooms?.rooms.map((rm) => ({
        roomId: rm.id,
        assignedTube: rm.assignedTube,
        requiredTube: rm.requiredTube,
        labelAr: rm.labelAr,
        labelEn: rm.labelEn,
      })),
    [journeyRooms]
  );

  const snapshot: PhlebotomySnapshot = useMemo(
    () => ({
      mode,
      hasTourniquet,
      requiresBarcode,
      barcodeVerified,
      tourniquetApplied,
      tourniquetRemoved,
      alcoholPct: effectiveAlcoholPct,
      needleInserted,
      needleRemoved,
      selectedTube: selectedShort,
      tubeFillPct: multiTubeMode ? (drawnSequence.length >= 3 ? 100 : 0) : tubeFillPct,
      gauzeApplied,
      inversionsDone: multiTubeMode ? journeyMinInversions : inversionCount,
      requiredInversions,
      expectedTubeCount: multiTubeMode ? 3 : 1,
      drawnCount: multiTubeMode ? drawnSequence.length : tubeFillPct >= 100 ? 1 : 0,
      targetTube: multiTubeMode ? nextJourneyTube ?? 'SST' : requiredTube,
      multiTubeMode,
      nextJourneyTube,
      drawnSequence: multiTubeMode ? drawnSequence : undefined,
      inversionsByCode: multiTubeMode ? inversionsByCode : undefined,
      journeyRooms: multiTubeMode ? journeyCueRooms : undefined,
    }),
    [
      mode,
      hasTourniquet,
      requiresBarcode,
      barcodeVerified,
      tourniquetApplied,
      tourniquetRemoved,
      effectiveAlcoholPct,
      needleInserted,
      needleRemoved,
      selectedShort,
      multiTubeMode,
      drawnSequence,
      tubeFillPct,
      gauzeApplied,
      journeyMinInversions,
      inversionCount,
      requiredInversions,
      nextJourneyTube,
      requiredTube,
      inversionsByCode,
      journeyCueRooms,
    ]
  );

  const allowInsertNeedle = canInsertNeedle(snapshot);
  const allowUntieTourniquet = canUntieTourniquet(snapshot);
  const allowPullNeedle = canPullNeedle(snapshot);
  const allowPlaceGauze = canPlaceGauze(snapshot);
  const stageComplete = isPhlebotomyComplete(snapshot);

  const cue = useMemo(() => computePhlebotomyCue(snapshot, isAr), [snapshot, isAr]);

  // Reset dock / rack tube flip cleanly upright once complete
  useEffect(() => {
    if (inversionCount >= requiredInversions && !multiTubeMode) {
      setDockFlipDeg(0);
    }
  }, [inversionCount, requiredInversions, multiTubeMode]);

  useEffect(() => {
    if (!multiTubeMode || !inversionsByCode) return;
    setTubeFlipDeg((prev) => {
      let changed = false;
      const next = { ...prev };
      SHORT_TUBE_ORDER.forEach((code) => {
        if ((inversionsByCode[code] ?? 0) >= requiredInversions && next[code] !== 0) {
          next[code] = 0;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [multiTubeMode, inversionsByCode, requiredInversions]);

  const triggerFlip = useCallback(
    (vigorous: boolean, targetCode?: ShortTubeCode) => {
      if (multiTubeMode && targetCode && onJourneyInvertTube) {
        const now = performance.now();
        if (now - tubeFlipLockRef.current[targetCode] < 220) return;
        tubeFlipLockRef.current[targetCode] = now;
        setTubeFlipDeg((prev) => ({ ...prev, [targetCode]: 180 }));
        const timerId = window.setTimeout(() => {
          setTubeFlipDeg((prev) => ({ ...prev, [targetCode]: 0 }));
        }, 210);
        flipTimersRef.current.push(timerId);
        labAudio.playClick();
        onJourneyInvertTube(targetCode, vigorous);
        return;
      }

      setDockFlipDeg((prev) => (prev === 0 ? 180 : 0));
      const timerId = window.setTimeout(() => {
        setDockFlipDeg(0);
      }, 260);
      flipTimersRef.current.push(timerId);
      labAudio.playClick();
      onInvertStep(vigorous);
    },
    [multiTubeMode, onInvertStep, onJourneyInvertTube]
  );

  const startDrag = useCallback(
    (kind: ActiveDragKind) => (e: React.PointerEvent<SVGElement>) => {
      if (!svgRef.current) return;
      e.stopPropagation();
      try {
        svgRef.current.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported in synthetic test events
      }
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      setActiveDrag(kind);
      setDragPt(pt);
      lastScrubPtRef.current = pt;
      dragStartRef.current = { x: pt.x, y: pt.y, ts: performance.now() };
      lastInvertYRef.current = pt.y;
      lastInvertTsRef.current = performance.now();
      lastInvertDirRef.current = 0;
      movedDuringDragRef.current = false;
      swipeInvertedRef.current = false;
    },
    []
  );

  const advanceAlcoholBy = useCallback(
    (delta: number) => {
      if (alcoholCompletedRef.current) return;
      setAlcoholPct((prev) => {
        const next = Math.min(100, prev + delta);
        if (next >= 100 && !alcoholCompletedRef.current) {
          alcoholCompletedRef.current = true;
          setAlcoholDrying(true);
          labAudio.playSuccess();
          onAlcoholComplete();
          showFeedback(
            isAr ? 'اكتمل التعقيم 100% — جاري الجفاف…' : '100% disinfected — drying…',
            'ok'
          );
          dryingTimerRef.current = window.setTimeout(() => {
            setAlcoholDrying(false);
          }, 950);
        }
        return next;
      });
    },
    [isAr, onAlcoholComplete, showFeedback]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!activeDrag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      setDragPt(pt);

      if (dragStartRef.current && dist(pt, dragStartRef.current) > TAP_MAX_DISTANCE_PX) {
        movedDuringDragRef.current = true;
      }

      if (activeDrag === 'alcohol') {
        const prev = lastScrubPtRef.current;
        if (prev && dist(pt, PHLEB_ANCHORS.punctureSite) <= ALCOHOL_SCRUB_RADIUS) {
          const moveDist = dist(pt, prev);
          if (moveDist > 1.2) {
            advanceAlcoholBy(Math.min(16, moveDist * 1.15));
          }
        }
        lastScrubPtRef.current = pt;
      } else if (activeDrag === 'needle-remove') {
        // Compute offset inside arm local coordinate space so needle tracks finger 1:1
        const dx = (pt.x - PHLEB_ANCHORS.punctureSite.x) / PHLEB_ARM_TRANSFORM.scale;
        const dy = (pt.y - PHLEB_ANCHORS.punctureSite.y) / PHLEB_ARM_TRANSFORM.scale;
        setNeedleOffset({ x: dx, y: dy });
      } else if (activeDrag === 'invert-dock' && tubeFillPct >= 100 && needleRemoved) {
        const lastY = lastInvertYRef.current ?? pt.y;
        const dy = pt.y - lastY;
        if (Math.abs(dy) >= 20) {
          const dir: 1 | -1 = dy > 0 ? 1 : -1;
          const now = performance.now();
          const dt = Math.max(16, now - lastInvertTsRef.current);
          const velocity = Math.abs(dy) / dt;
          if (dir !== lastInvertDirRef.current) {
            lastInvertDirRef.current = dir;
            lastInvertTsRef.current = now;
            lastInvertYRef.current = pt.y;
            triggerFlip(velocity > 0.65);
          }
        }
      } else if (activeDrag.startsWith('tube-') && multiTubeMode && needleRemoved) {
        const code = activeDrag.replace('tube-', '') as ShortTubeCode;
        const invDoneCount = inversionsByCode?.[code] ?? 0;
        const isDrawn = drawnSequence.includes(code);
        const insideRoomDragZone = journeyRooms && pt.y >= PHLEB_ANCHORS.roomBay.y - 16;
        if (isDrawn && invDoneCount < requiredInversions && !insideRoomDragZone) {
          const lastY = lastInvertYRef.current ?? pt.y;
          const dy = pt.y - lastY;
          if (Math.abs(dy) >= SWIPE_INVERT_MIN_DY_PX) {
            const now = performance.now();
            const dt = Math.max(16, now - lastInvertTsRef.current);
            const velocity = Math.abs(dy) / dt;
            lastInvertYRef.current = pt.y;
            lastInvertTsRef.current = now;
            swipeInvertedRef.current = true;
            triggerFlip(velocity > 0.9, code);
          }
        }
      }
    },
    [
      activeDrag,
      advanceAlcoholBy,
      drawnSequence,
      inversionsByCode,
      journeyRooms,
      multiTubeMode,
      needleRemoved,
      requiredInversions,
      triggerFlip,
      tubeFillPct,
    ]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!activeDrag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      const currentDrag = activeDrag;
      const wasMoved = movedDuringDragRef.current;

      setActiveDrag(null);
      setDragPt(null);
      lastScrubPtRef.current = null;
      dragStartRef.current = null;

      if (currentDrag === 'tourniquet') {
        if (dist(pt, PHLEB_ANCHORS.tourniquetOnArm) <= TOURNIQUET_SNAP_RADIUS) {
          if (requiresBarcode && !barcodeVerified) {
            showFeedback(isAr ? 'تحقق من الباركود أولاً' : 'Verify barcode first', 'warn');
            return;
          }
          onTourniquetApply();
          labAudio.playClick();
          showFeedback(
            isAr ? 'تم ربط الذراع — امسح الوريد بكحول 70%' : 'Tourniquet tied — scrub vein with 70% alcohol',
            'ok'
          );
        }
        return;
      }

      if (currentDrag === 'tourniquet-remove') {
        if (pt.y > 142 || pt.x < 56) {
          onTourniquetRemove();
          labAudio.playClick();
          showFeedback(
            isAr
              ? 'تم فك الرباط — اسحب إبرة الفراشة للخارج الآن'
              : 'Tourniquet untied — pull butterfly needle out now',
            'ok'
          );
        }
        return;
      }

      if (currentDrag === 'alcohol') {
        if (dist(pt, PHLEB_ANCHORS.punctureSite) <= ALCOHOL_SCRUB_RADIUS && !alcoholCompletedRef.current) {
          advanceAlcoholBy(20);
          if (alcoholPct + 20 < 100) {
            showFeedback(
              isAr ? 'استمر بالمسح فوق الوريد للوصول إلى 100%' : 'Keep scrubbing over the vein to reach 100%',
              'info'
            );
          }
        }
        return;
      }

      if (currentDrag === 'needle') {
        if (dist(pt, PHLEB_ANCHORS.punctureSite) <= NEEDLE_INSERT_RADIUS) {
          if (requiresBarcode && !barcodeVerified) {
            showFeedback(isAr ? 'تحقق من الباركود أولاً' : 'Verify barcode first', 'warn');
            return;
          }
          if (hasTourniquet && !tourniquetApplied && mode === 'training') {
            showFeedback(isAr ? 'اربط الذراع بالرباط أولاً' : 'Apply the tourniquet first', 'warn');
            return;
          }
          if (!isAlcoholComplete(effectiveAlcoholPct) && mode === 'training') {
            showFeedback(
              isAr ? 'أكمل تعقيم الوريد بكحول 70% إلى 100% أولاً' : 'Complete 70% alcohol scrubbing to 100% first',
              'warn'
            );
            return;
          }
          onNeedleInsert();
          labAudio.playSuccess();
          showFeedback(
            multiTubeMode
              ? isAr
                ? 'دخلت الإبرة — اسحب الأنابيب الثلاثة إلى منفذ السحب'
                : 'Needle seated — dock all 3 tubes in CLSI order'
              : isAr
                ? 'دخلت الإبرة في الوريد — اسحب الأنبوب المناسب إلى المنفذ'
                : 'Needle in vein — drag the required tube into the dock',
            'ok'
          );
        }
        return;
      }

      if (currentDrag === 'needle-remove') {
        const pullDist = dist(pt, PHLEB_ANCHORS.punctureSite);
        if (pullDist >= NEEDLE_PULL_DISTANCE || pt.x >= PHLEB_ANCHORS.punctureSite.x + 26) {
          if (hasTourniquet && !tourniquetRemoved && mode === 'training') {
            setNeedleOffset(undefined);
            showFeedback(
              isAr ? 'فك الرباط أولاً قبل سحب الإبرة!' : 'Untie the tourniquet before removing the needle!',
              'warn'
            );
            return;
          }
          if (!multiTubeMode && tubeFillPct < 100 && mode === 'training') {
            setNeedleOffset(undefined);
            showFeedback(
              isAr ? 'املأ الأنبوب إلى 100% أولاً قبل سحب الإبرة' : 'Fill the tube to 100% before withdrawing needle',
              'warn'
            );
            return;
          }
          setNeedleOffset(undefined);
          onNeedleRemove();
          labAudio.playSuccess();
          showFeedback(
            isAr ? 'أُخرجت الإبرة ✓ — ضع الشاش المعقّم على نقطة الوخز' : 'Needle removed ✓ — place sterile gauze over puncture dot',
            'ok'
          );
        } else {
          setNeedleOffset(undefined);
        }
        return;
      }

      if (currentDrag === 'gauze') {
        if (dist(pt, PHLEB_ANCHORS.punctureSite) <= GAUZE_SNAP_RADIUS) {
          if (!needleRemoved) {
            showFeedback(
              isAr ? 'اسحب الإبرة للخارج أولاً قبل وضع الشاش!' : 'Pull the needle out before placing gauze!',
              'warn'
            );
            return;
          }
          onGauzeApply();
          labAudio.playSuccess();
          showFeedback(
            isAr ? 'تم الضغط بالشاش ✓ — اقلب الأنبوب بلطف 8 مرات' : 'Gauze pressure applied ✓ — gently invert tube 8×',
            'ok'
          );
        }
        return;
      }

      if (currentDrag.startsWith('tube-')) {
        const code = currentDrag.replace('tube-', '') as ShortTubeCode;
        const isDrawn = multiTubeMode && drawnSequence.includes(code);
        const invCount = inversionsByCode?.[code] ?? 0;

        // Multi-tube Journey: dragging onto room bay assigns tube to room (gated by inversions in Training!)
        if (multiTubeMode && journeyRooms && pt.y >= PHLEB_ANCHORS.roomBay.y - 10) {
          if (isDrawn && invCount < requiredInversions && mode === 'training') {
            showFeedback(
              isAr
                ? `اقلب الأنبوب أولاً ${invCount}/${requiredInversions}`
                : `Invert ${code} first (${invCount}/${requiredInversions})`,
              'warn'
            );
            return;
          }
          const roomIdx = Math.max(0, Math.min(2, Math.floor(((pt.x - 8) / 374) * 3)));
          const targetRoom = journeyRooms.rooms[roomIdx];
          if (targetRoom) {
            if (isDrawn && invCount < requiredInversions && mode === 'exam') {
              onJourneyUnmixedRouteWarning?.(code);
            }
            journeyRooms.onAssignTube(targetRoom.id, code);
            labAudio.playClick();
          }
          return;
        }

        // Multi-tube Journey: if already drawn, tapping in rack flips & inverts it directly!
        if (isDrawn) {
          if (!wasMoved && !swipeInvertedRef.current) {
            if (!needleRemoved && mode === 'training') {
              showFeedback(
                isAr ? 'أخرج الإبرة من الوريد أولاً قبل قلب الأنبوب' : 'Remove the needle before inverting the tube',
                'warn'
              );
              return;
            }
            if (needleRemoved && invCount < requiredInversions) {
              triggerFlip(false, code);
            }
          }
          return;
        }

        // Docking into right-side draw port
        if (dist(pt, PHLEB_ANCHORS.dockCenter) <= DOCK_SNAP_RADIUS) {
          if (!needleInserted) {
            showFeedback(
              isAr ? 'أدخل إبرة الفراشة في الوريد أولاً!' : 'Insert butterfly needle into the vein first!',
              'warn'
            );
            return;
          }

          if (multiTubeMode) {
            onJourneyDrawTube?.(code);
            labAudio.playSuccess();
            return;
          }

          const check = evaluateTubeSelection(
            code,
            requiredTube,
            mode,
            requiredTubeReasonAr,
            requiredTubeReasonEn
          );
          if (!check.accepted) {
            labAudio.playError();
            if (check.feedback) {
              showFeedback(isAr ? check.feedback.ar : check.feedback.en, 'warn');
            }
            return;
          }

          onTubeMount(shortCodeToVacutainer(code), check.isWrong);
          labAudio.playSuccess();
          if (check.feedback && mode === 'training') {
            showFeedback(isAr ? check.feedback.ar : check.feedback.en, 'ok');
          }
        }
        return;
      }

      if (currentDrag.startsWith('assign-') && journeyRooms && pt.y >= PHLEB_ANCHORS.roomBay.y - 14) {
        const code = currentDrag.replace('assign-', '') as ShortTubeCode;
        const roomIdx = Math.max(0, Math.min(2, Math.floor(((pt.x - 8) / 374) * 3)));
        const targetRoom = journeyRooms.rooms[roomIdx];
        if (targetRoom) {
          journeyRooms.onAssignTube(targetRoom.id, code);
          labAudio.playClick();
        }
        return;
      }

      if (currentDrag === 'invert-dock' && !wasMoved && tubeFillPct >= 100) {
        if (!needleRemoved && mode === 'training') {
          showFeedback(
            isAr ? 'أخرج الإبرة من الوريد أولاً قبل قلب الأنبوب' : 'Remove the needle before inverting the tube',
            'warn'
          );
          return;
        }
        if (inversionCount < requiredInversions) {
          triggerFlip(false);
        }
      }
    },
    [
      activeDrag,
      advanceAlcoholBy,
      alcoholPct,
      barcodeVerified,
      drawnSequence,
      effectiveAlcoholPct,
      hasTourniquet,
      inversionCount,
      isAr,
      inversionsByCode,
      journeyRooms,
      mode,
      multiTubeMode,
      needleInserted,
      needleRemoved,
      onGauzeApply,
      onJourneyDrawTube,
      onJourneyUnmixedRouteWarning,
      onNeedleInsert,
      onNeedleRemove,
      onTourniquetApply,
      onTourniquetRemove,
      onTubeMount,
      requiredInversions,
      requiredTube,
      requiredTubeReasonAr,
      requiredTubeReasonEn,
      requiresBarcode,
      showFeedback,
      tourniquetApplied,
      tourniquetRemoved,
      triggerFlip,
      tubeFillPct,
    ]
  );

  const highlightZone: 'tourniquet' | 'vein' | 'remove-needle' | 'gauze' | null =
    mode === 'exam'
      ? null
      : hasTourniquet && !tourniquetApplied && (!requiresBarcode || barcodeVerified)
        ? 'tourniquet'
        : !isAlcoholComplete(effectiveAlcoholPct) || (!needleInserted && allowInsertNeedle)
          ? 'vein'
          : allowPullNeedle
            ? 'remove-needle'
            : allowPlaceGauze
              ? 'gauze'
              : null;

  const viewBoxH = journeyRooms ? PHLEB_VIEWBOX_H_JOURNEY : PHLEB_VIEWBOX_H;

  const requiredMeta = TUBE_META[requiredTube];
  const reqReason = isAr
    ? requiredTubeReasonAr ?? requiredMeta.defaultReasonAr
    : requiredTubeReasonEn ?? requiredMeta.defaultReasonEn;

  const drawnTubeDisplayPct = multiTubeMode
    ? `${drawnSequence.length}/3`
    : selectedShort
      ? `${Math.round(tubeFillPct)}%`
      : isAr
        ? 'لم يُختر'
        : 'None';

  const needleStatusText = needleRemoved
    ? isAr
      ? 'أُخرجت ✓'
      : 'Out ✓'
    : needleInserted
      ? isAr
        ? 'داخل الوريد'
        : 'In vein'
      : isAr
        ? 'غير مدخلة'
        : 'Not in';

  const alcoholChipText = alcoholDrying
    ? isAr
      ? 'جفاف…'
      : 'Drying…'
    : effectiveAlcoholPct >= 100
      ? isAr
        ? 'معقّم ✓'
        : 'Clean ✓'
      : `${effectiveAlcoholPct}%`;

  const gauzeChipText = gauzeApplied
    ? isAr
      ? 'تم الضغط ✓'
      : 'Pressed ✓'
    : isAr
      ? 'بانتظار'
      : 'Pending';

  const invChipDone = multiTubeMode
    ? journeyMinInversions >= requiredInversions
    : inversionCount >= requiredInversions;

  const invChipText = multiTubeMode
    ? `${totalJourneyInversions}/${totalJourneyRequiredInversions}${invChipDone ? ' ✓' : ''}`
    : `${inversionCount}/${requiredInversions}${invChipDone ? ' ✓' : ''}`;

  const renderDraggedToolTopLayer = () => {
    if (!activeDrag || !dragPt) return null;
    if (activeDrag === 'tourniquet' || activeDrag === 'tourniquet-remove') {
      return (
        <TourniquetBandSVG
          x={dragPt.x}
          y={dragPt.y}
          dragging
          showLabel={false}
          isAr={isAr}
          tiltDeg={dist(dragPt, PHLEB_ANCHORS.tourniquetOnArm) < 55 ? -8 : 0}
        />
      );
    }
    if (activeDrag === 'alcohol') {
      return (
        <AlcoholSwabSVG
          x={dragPt.x}
          y={dragPt.y}
          dragging
          showLabel={false}
          isAr={isAr}
          tiltDeg={dist(dragPt, PHLEB_ANCHORS.punctureSite) < 55 ? -14 : 0}
        />
      );
    }
    if (activeDrag === 'needle') {
      return (
        <ButterflyNeedleSVG
          x={dragPt.x}
          y={dragPt.y}
          dragging
          showLabel={false}
          isAr={isAr}
          tiltDeg={dist(dragPt, PHLEB_ANCHORS.punctureSite) < 58 ? -16 : 0}
        />
      );
    }
    if (activeDrag === 'gauze') {
      return (
        <SterileGauzeSVG
          x={dragPt.x}
          y={dragPt.y}
          dragging
          showLabel={false}
          isAr={isAr}
          tiltDeg={dist(dragPt, PHLEB_ANCHORS.punctureSite) < 50 ? 6 : 0}
        />
      );
    }
    if (activeDrag.startsWith('tube-') || activeDrag.startsWith('assign-')) {
      const code = activeDrag.replace(/^(tube|assign)-/, '') as ShortTubeCode;
      const vacType = shortCodeToVacutainer(code);
      const fill = multiTubeMode ? (drawnFillByCode?.[code] ?? 0) : 0;
      const hemo = multiTubeMode ? (hemolyzedByCode?.[code] ?? false) : false;
      return (
        <g pointerEvents="none" style={{ filter: 'drop-shadow(0 8px 10px rgba(15,23,42,0.28))' }}>
          <VacutainerTubeSVG
            type={vacType}
            x={dragPt.x}
            y={dragPt.y - 38}
            scale={0.86}
            fillPct={fill}
            hemolyzed={hemo}
            label={code}
          />
        </g>
      );
    }
    return null;
  };

  return (
    <div className={`w-full h-full flex flex-col min-h-0 gap-1.5 ${className}`}>
      {/* Optional Compact Patient Barcode Check Strip (PCR / ELISA) */}
      {requiresBarcode && patientName && (
        <button
          type="button"
          data-testid="phleb-barcode-check"
          onClick={() => {
            if (!barcodeVerified) {
              labAudio.playSuccess();
              onVerifyBarcode?.();
            }
          }}
          className={`shrink-0 w-full rounded-xl border px-2.5 py-1.5 flex items-center justify-between gap-2 text-start transition-colors cursor-pointer ${
            barcodeVerified
              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
              : 'bg-white border-sky-400 hover:bg-sky-50 text-slate-900'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[12px] font-black leading-tight truncate">
              {patientName}
            </div>
            {patientSubline && (
              <div className="text-[10.5px] font-bold text-slate-600 truncate" dir="ltr">
                {patientSubline}
              </div>
            )}
          </div>
          <span
            className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold whitespace-nowrap ${
              barcodeVerified ? 'bg-emerald-600 text-white' : 'bg-sky-600 text-white'
            }`}
          >
            {barcodeVerified ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isAr ? 'تم التحقق' : 'Verified'}
              </>
            ) : (
              <>
                <ScanLine className="w-3.5 h-3.5" />
                {patientBadge ?? (isAr ? 'فحص الباركود' : 'Scan ID')}
              </>
            )}
          </span>
        </button>
      )}

      {/* Compact Horizontal Live Status Strip right above the arm */}
      <div
        className="shrink-0 flex flex-wrap items-center justify-center gap-1 px-1"
        data-testid="phleb-status-strip"
      >
        <StatusPill
          label={isAr ? 'التعقيم' : 'Prep'}
          value={alcoholChipText}
          done={effectiveAlcoholPct >= 100 && !alcoholDrying}
          active={!alcoholDrying && effectiveAlcoholPct > 0 && effectiveAlcoholPct < 100}
        />
        <StatusPill
          label={isAr ? 'الأنبوب' : 'Tube'}
          value={drawnTubeDisplayPct}
          done={multiTubeMode ? drawnSequence.length >= 3 : tubeFillPct >= 100}
          active={Boolean(selectedShort) && !stageComplete}
        />
        <StatusPill
          label={isAr ? 'الإبرة' : 'Needle'}
          value={needleStatusText}
          done={needleRemoved}
          active={needleInserted && !needleRemoved}
        />
        <StatusPill
          label={isAr ? 'الشاش' : 'Gauze'}
          value={gauzeChipText}
          done={gauzeApplied}
        />
        <StatusPill
          label={isAr ? 'القلب' : 'Invert'}
          value={invChipText}
          done={invChipDone}
        />
      </div>

      {/* Training-ONLY Tube Selection Hint Chip (STRICTLY null in Exam Mode!) */}
      {mode === 'training' && !multiTubeMode && (
        <div
          className="shrink-0 mx-1 rounded-lg border border-sky-200 bg-sky-50/90 px-2.5 py-1 flex items-center gap-1.5 text-[11px] font-bold text-slate-900 leading-snug"
          data-testid="phleb-tube-hint"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 border border-slate-800/20"
            style={{ backgroundColor: requiredMeta.capHex }}
          />
          <span className="truncate">
            {isAr ? (
              <>
                {'الأنبوب المطلوب '}
                <span dir="ltr" className="font-mono font-black [unicode-bidi:isolate]">{requiredTube}</span>
                {': '}
                {reqReason}
              </>
            ) : (
              <>
                <span dir="ltr" className="font-mono font-black">{requiredTube}</span>
                {`: ${reqReason}`}
              </>
            )}
          </span>
        </div>
      )}

      {/* Transient tactile feedback banner (educational wrong-tube warning / step confirm) */}
      {localBanner && (
        <div
          data-testid="phleb-feedback-banner"
          className={`shrink-0 mx-1 rounded-lg border px-2.5 py-1 flex items-center gap-1.5 text-[11px] font-extrabold leading-snug ${
            localBanner.tone === 'warn'
              ? 'bg-amber-50 border-amber-400 text-amber-950'
              : localBanner.tone === 'ok'
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                : 'bg-sky-50 border-sky-300 text-sky-950'
          }`}
        >
          {localBanner.tone === 'warn' ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          ) : localBanner.tone === 'ok' ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          ) : (
            <Info className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          )}
          <span className="flex-1 min-w-0">{localBanner.text}</span>
        </div>
      )}

      {/* Main Tactile Phlebotomy SVG Canvas (fills remaining height with crisp readability!) */}
      <div className="flex-1 min-h-0 w-full rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex items-center justify-center">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${PHLEB_VIEWBOX_W} ${viewBoxH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full select-none touch-none"
          style={{ touchAction: 'none', userSelect: 'none', direction: 'ltr' }}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <rect x="0" y="0" width={PHLEB_VIEWBOX_W} height={viewBoxH} fill="#F8FAFC" />

          {/* Flexible curved tubing linking butterfly needle to right-side dock */}
          {needleInserted && !needleRemoved && (
            <path
              d={`M ${PHLEB_ANCHORS.tubingExit.x} ${PHLEB_ANCHORS.tubingExit.y} C ${PHLEB_ANCHORS.tubingExit.x + 34} ${PHLEB_ANCHORS.tubingExit.y + 4}, ${PHLEB_ANCHORS.dockBox.x - 16} ${PHLEB_ANCHORS.dockCenter.y}, ${PHLEB_ANCHORS.dockBox.x + 2} ${PHLEB_ANCHORS.dockCenter.y}`}
              fill="none"
              stroke={tubeFillPct > 0 || drawnSequence.length > 0 ? '#B91C1C' : '#94A3B8'}
              strokeWidth="3.6"
              strokeLinecap="round"
              pointerEvents="none"
            />
          )}

          {/* Dedicated Right-Side Tube Docking Bay (NEVER overlaps bottom tray!) */}
          <g
            data-testid="phleb-tube-dock"
            transform={`translate(${PHLEB_ANCHORS.dockBox.x}, ${PHLEB_ANCHORS.dockBox.y})`}
          >
            <rect
              x="0"
              y="0"
              width={PHLEB_ANCHORS.dockBox.w}
              height={PHLEB_ANCHORS.dockBox.h}
              rx="14"
              fill="#FFFFFF"
              stroke={
                selectedShort || (multiTubeMode && drawnSequence.length > 0)
                  ? '#0D9488'
                  : mode === 'training' && needleInserted
                    ? '#0284C7'
                    : '#94A3B8'
              }
              strokeWidth="2"
              strokeDasharray={selectedShort || (multiTubeMode && drawnSequence.length > 0) ? undefined : '5 3'}
            />
            <text
              x={PHLEB_ANCHORS.dockBox.w / 2}
              y="18"
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill="#0F172A"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="plaintext"
              pointerEvents="none"
            >
              {isAr ? 'منفذ الأنبوب' : 'Draw Port'}
            </text>

            {multiTubeMode ? (
              drawnSequence.length >= 3 ? (
                <g
                  data-testid="phleb-dock-complete"
                  transform={`translate(${PHLEB_ANCHORS.dockBox.w / 2}, 74)`}
                  pointerEvents="none"
                >
                  <circle cx="0" cy="-14" r="16" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.2" />
                  <text x="0" y="-8.5" textAnchor="middle" fontSize="15" fontWeight="900" fill="#059669">
                    ✓
                  </text>
                  <text
                    x="0"
                    y="16"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="800"
                    fill="#047857"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {isAr ? 'تم السحب' : 'Drawn'}
                  </text>
                  <text
                    x="0"
                    y="33"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="800"
                    fill="#0F172A"
                    fontFamily="ui-monospace, monospace"
                    direction="ltr"
                    unicodeBidi="isolate"
                  >
                    CLSI 3/3
                  </text>
                </g>
              ) : (
                <g transform={`translate(${PHLEB_ANCHORS.dockBox.w / 2}, 70)`} pointerEvents="none">
                  <text
                    x="0"
                    y="-16"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="800"
                    fill="#0F172A"
                    fontFamily="ui-monospace, monospace"
                    direction="ltr"
                    unicodeBidi="isolate"
                  >
                    {`CLSI ${drawnSequence.length}/3`}
                  </text>
                  {SHORT_TUBE_ORDER.map((c, idx) => {
                    const drawn = drawnSequence[idx];
                    return (
                      <g key={c} transform={`translate(${-26 + idx * 26}, 10)`}>
                        <circle
                          cx="0"
                          cy="0"
                          r="9.5"
                          fill={drawn ? TUBE_META[drawn].capHex : '#E2E8F0'}
                          stroke="#334155"
                          strokeWidth="1.4"
                        />
                        {drawn && (
                          <text x="0" y="3" textAnchor="middle" fontSize="6.6" fontWeight="900" fill="#FFFFFF" direction="ltr">
                            {drawn}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  <text
                    x="0"
                    y="39"
                    textAnchor="middle"
                    fontSize="9.8"
                    fontWeight="700"
                    fill="#475569"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {isAr ? 'اسحب هنا' : 'Drop here'}
                  </text>
                </g>
              )
            ) : selectedTube && selectedShort ? (
              <g
                data-testid="active-drawn-tube"
                style={{
                  cursor: tubeFillPct >= 100 && needleRemoved && inversionCount < requiredInversions ? 'grab' : 'default',
                  touchAction: 'none',
                }}
                onPointerDown={
                  tubeFillPct >= 100 && needleRemoved && inversionCount < requiredInversions
                    ? startDrag('invert-dock')
                    : undefined
                }
              >
                <rect x="6" y="22" width={PHLEB_ANCHORS.dockBox.w - 12} height="110" fill="transparent" />
                <g
                  style={{
                    transformOrigin: `${PHLEB_ANCHORS.dockBox.w / 2}px 74px`,
                    transform: `rotate(${inversionCount >= requiredInversions ? 0 : dockFlipDeg}deg)`,
                    transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <VacutainerTubeSVG
                    type={selectedTube}
                    x={PHLEB_ANCHORS.dockBox.w / 2}
                    y={28}
                    scale={0.86}
                    fillPct={tubeFillPct}
                    hemolyzed={hemolyzed}
                    label={selectedShort}
                  />
                </g>
                <text
                  x={PHLEB_ANCHORS.dockBox.w / 2}
                  y="124"
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="800"
                  fill={hemolyzed ? '#DC2626' : inversionCount >= requiredInversions ? '#047857' : '#0F172A'}
                  fontFamily="ui-monospace, monospace"
                  direction="ltr"
                  pointerEvents="none"
                >
                  {`${Math.round(tubeFillPct)}% · ${inversionCount}/${requiredInversions}`}
                </text>
              </g>
            ) : (
              <g pointerEvents="none">
                <rect
                  x="22"
                  y="32"
                  width="46"
                  height="78"
                  rx="10"
                  fill="#F1F5F9"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  strokeDasharray="5 3"
                />
                <text
                  x={PHLEB_ANCHORS.dockBox.w / 2}
                  y="75"
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill="#475569"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="plaintext"
                >
                  {isAr ? 'اسحب هنا' : 'Drop'}
                </text>
              </g>
            )}
          </g>

          {/* Row 1: Big Readable Tool Tray (y: 164..242) */}
          <rect
            x={PHLEB_ANCHORS.toolsRow.x}
            y={PHLEB_ANCHORS.toolsRow.y}
            width={PHLEB_ANCHORS.toolsRow.w}
            height={PHLEB_ANCHORS.toolsRow.h}
            rx="14"
            fill="#E2E8F0"
            stroke="#CBD5E1"
            strokeWidth="1.2"
          />

          {/* Tool tile backdrops for crisp contrast */}
          {[
            PHLEB_ANCHORS.toolSlots.tourniquet,
            PHLEB_ANCHORS.toolSlots.alcohol,
            PHLEB_ANCHORS.toolSlots.needle,
            PHLEB_ANCHORS.toolSlots.gauze,
          ].map((slot, idx) => (
            <rect
              key={idx}
              x={slot.x - 41}
              y={PHLEB_ANCHORS.toolsRow.y + 6}
              width="82"
              height="66"
              rx="11"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.2"
              pointerEvents="none"
            />
          ))}

          {/* Tourniquet tool */}
          {hasTourniquet &&
            (activeDrag === 'tourniquet' || (tourniquetApplied && !tourniquetRemoved) ? (
              <EmptyDashedSlotSVG
                x={PHLEB_ANCHORS.toolSlots.tourniquet.x}
                y={PHLEB_ANCHORS.toolSlots.tourniquet.y}
                w={56}
                h={32}
                rx={8}
                isAr={isAr}
              />
            ) : (
              <TourniquetBandSVG
                x={PHLEB_ANCHORS.toolSlots.tourniquet.x}
                y={PHLEB_ANCHORS.toolSlots.tourniquet.y}
                scale={0.96}
                completed={tourniquetRemoved}
                isAr={isAr}
                onPointerDown={startDrag('tourniquet')}
                testId="phleb-tool-tourniquet"
              />
            ))}

          {/* 70% Alcohol Swab */}
          {activeDrag === 'alcohol' ? (
            <EmptyDashedSlotSVG
              x={PHLEB_ANCHORS.toolSlots.alcohol.x}
              y={PHLEB_ANCHORS.toolSlots.alcohol.y}
              w={48}
              h={34}
              rx={7}
              isAr={isAr}
            />
          ) : (
            <AlcoholSwabSVG
              x={PHLEB_ANCHORS.toolSlots.alcohol.x}
              y={PHLEB_ANCHORS.toolSlots.alcohol.y}
              scale={0.96}
              completed={effectiveAlcoholPct >= 100 && !alcoholDrying}
              isAr={isAr}
              onPointerDown={startDrag('alcohol')}
              testId="phleb-tool-alcohol"
            />
          )}

          {/* Butterfly Needle */}
          {activeDrag === 'needle' || (needleInserted && !needleRemoved) ? (
            <EmptyDashedSlotSVG
              x={PHLEB_ANCHORS.toolSlots.needle.x}
              y={PHLEB_ANCHORS.toolSlots.needle.y}
              w={58}
              h={30}
              rx={7}
              isAr={isAr}
            />
          ) : (
            <ButterflyNeedleSVG
              x={PHLEB_ANCHORS.toolSlots.needle.x}
              y={PHLEB_ANCHORS.toolSlots.needle.y}
              scale={0.96}
              completed={needleRemoved}
              isAr={isAr}
              onPointerDown={startDrag('needle')}
              testId="phleb-tool-needle"
            />
          )}

          {/* Sterile Gauze (solid crisp white pad!) */}
          {activeDrag === 'gauze' || gauzeApplied ? (
            <EmptyDashedSlotSVG
              x={PHLEB_ANCHORS.toolSlots.gauze.x}
              y={PHLEB_ANCHORS.toolSlots.gauze.y}
              w={46}
              h={34}
              rx={7}
              isAr={isAr}
            />
          ) : (
            <SterileGauzeSVG
              x={PHLEB_ANCHORS.toolSlots.gauze.x}
              y={PHLEB_ANCHORS.toolSlots.gauze.y}
              scale={0.96}
              isAr={isAr}
              onPointerDown={startDrag('gauze')}
              testId="phleb-tool-gauze"
            />
          )}

          {/* Row 2: Spacious 3-Tube Vacutainer Rack (y: 252..362) */}
          <rect
            x={PHLEB_ANCHORS.tubesRow.x}
            y={PHLEB_ANCHORS.tubesRow.y}
            width={PHLEB_ANCHORS.tubesRow.w}
            height={PHLEB_ANCHORS.tubesRow.h}
            rx="14"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1.4"
          />

          {SHORT_TUBE_ORDER.map((code) => {
            const meta = TUBE_META[code];
            const slot = PHLEB_ANCHORS.tubeSlots[code];
            const isDraggingThis = activeDrag === `tube-${code}` || activeDrag === `assign-${code}`;
            const isDockedSingle = !multiTubeMode && selectedShort === code;
            const isDrawnJourney = multiTubeMode && drawnSequence.includes(code);
            const invCount = inversionsByCode?.[code] ?? 0;
            const invDone = multiTubeMode ? invCount >= requiredInversions : false;
            const nextUnmixedCode =
              mode === 'training' && multiTubeMode && needleRemoved && gauzeApplied
                ? getNextUnmixedJourneyTube(drawnSequence, inversionsByCode, requiredInversions)
                : null;
            const showInvertRing = nextUnmixedCode === code;
            const showRequiredRing =
              mode === 'training' &&
              !multiTubeMode &&
              code === requiredTube &&
              !isDockedSingle;
            const fill = multiTubeMode ? (drawnFillByCode?.[code] ?? 0) : 0;
            const hemo = multiTubeMode ? (hemolyzedByCode?.[code] ?? false) : false;
            // While tapping or vertically swiping an un-inverted drawn tube, keep it visible right in the rack so the 180° flip shines!
            const showAirborneSlot =
              isDockedSingle ||
              (isDraggingThis &&
                (!isDrawnJourney || invDone || Boolean(dragPt && dragPt.y >= PHLEB_ANCHORS.roomBay.y - 24)));
            const flipDeg = isDrawnJourney && !invDone ? tubeFlipDeg[code] : 0;

            return (
              <g key={code}>
                {/* Subtle tile frame (training-only ring highlights next tube to draw/invert; identical in Exam Mode!) */}
                <rect
                  x={slot.x - 54}
                  y={PHLEB_ANCHORS.tubesRow.y + 6}
                  width="108"
                  height="98"
                  rx="12"
                  fill={showInvertRing ? '#F0FDFA' : showRequiredRing ? meta.softBg : '#F8FAFC'}
                  stroke={showInvertRing ? '#0D9488' : showRequiredRing ? meta.accentRing : invDone ? '#10B981' : '#E2E8F0'}
                  strokeWidth={showInvertRing || showRequiredRing ? 2.2 : invDone ? 1.5 : 1.1}
                  pointerEvents="none"
                />

                {/* Single-copy guarantee: docked OR airborne tube renders an empty dashed ghost slot! */}
                {showAirborneSlot ? (
                  <g pointerEvents="none">
                    <rect
                      x={slot.x - 16}
                      y={slot.y + 2}
                      width="32"
                      height="68"
                      rx="8"
                      fill="#FFFFFF"
                      stroke="#94A3B8"
                      strokeWidth="1.6"
                      strokeDasharray="5 3"
                    />
                  </g>
                ) : (
                  <g
                    data-testid={`tray-tube-${meta.vacType}`}
                    data-tube-code={code}
                    data-inversions={invCount}
                    data-ready-to-route={invDone ? 'true' : 'false'}
                    data-flip-deg={flipDeg}
                    style={getPhysicalDragStyle(false, isDrawnJourney && !invDone ? 'pointer' : 'grab')}
                    onPointerDown={startDrag(`tube-${code}`)}
                  >
                    <rect x={slot.x - 46} y={slot.y - 6} width="92" height="86" fill="transparent" />
                    <g
                      style={{
                        transformOrigin: `${slot.x}px ${slot.y + 34}px`,
                        transform: `rotate(${flipDeg}deg)`,
                        transition: 'transform 210ms cubic-bezier(0.37, 0, 0.63, 1)',
                      }}
                    >
                      <VacutainerTubeSVG
                        type={meta.vacType}
                        x={slot.x}
                        y={slot.y}
                        scale={0.78}
                        fillPct={fill}
                        hemolyzed={hemo}
                        label={code}
                      />
                    </g>
                    {isDrawnJourney && (
                      <g
                        data-testid={`tray-tube-badge-${code.toLowerCase()}`}
                        transform={`translate(${slot.x + 21}, ${slot.y + 8})`}
                        pointerEvents="none"
                      >
                        <circle
                          cx="0"
                          cy="0"
                          r="9"
                          fill={invDone ? '#10B981' : '#0284C7'}
                          stroke="#FFFFFF"
                          strokeWidth="1.6"
                        />
                        <text
                          x="0"
                          y="3.2"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="900"
                          fill="#FFFFFF"
                          direction="ltr"
                          unicodeBidi="isolate"
                        >
                          {invDone ? '✓' : `${invCount}`}
                        </text>
                      </g>
                    )}
                  </g>
                )}

                {/* Crisp horizontal bilingual labels BELOW each tube (never vertical inside glass!) */}
                <text
                  x={slot.x}
                  y="347"
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill="#0F172A"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="plaintext"
                  pointerEvents="none"
                >
                  {code === 'EDTA' ? (
                    <tspan direction="ltr" fontFamily="ui-monospace, monospace" fontWeight="800">
                      EDTA
                    </tspan>
                  ) : (
                    <>
                      {isAr ? `${meta.arSubLabel} ` : `${meta.enSubLabel} `}
                      <tspan
                        direction="ltr"
                        unicodeBidi="isolate"
                        fontFamily="ui-monospace, monospace"
                        fontWeight="800"
                        fill={meta.textHex}
                      >
                        {code}
                      </tspan>
                    </>
                  )}
                </text>
              </g>
            );
          })}

          {/* Optional Room Tube Label Assignment Bay (FullPatientJourneyLab only) */}
          {journeyRooms && (
            <g>
              <rect
                x={PHLEB_ANCHORS.roomBay.x}
                y={PHLEB_ANCHORS.roomBay.y}
                width={PHLEB_ANCHORS.roomBay.w}
                height={PHLEB_ANCHORS.roomBay.h}
                rx="12"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />
              <text
                x="195"
                y={PHLEB_ANCHORS.roomBay.y + 15}
                textAnchor="middle"
                fontSize="10.2"
                fontWeight="800"
                fill="#334155"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="plaintext"
              >
                {isAr
                  ? 'توزيع الأنابيب على الغرف (اسحب أي أنبوب إلى الغرفة)'
                  : 'Assign Tubes to Rooms (drag any tube onto a room)'}
              </text>
              {journeyRooms.rooms.map((rm, idx) => {
                const rx = 18 + idx * 120;
                const assignedMeta = TUBE_META[rm.assignedTube];
                const isMatch = rm.assignedTube === rm.requiredTube;
                const badgeBorder =
                  mode === 'training'
                    ? isMatch
                      ? '#10B981'
                      : '#F59E0B'
                    : '#94A3B8';
                return (
                  <g key={rm.id} transform={`translate(${rx}, ${PHLEB_ANCHORS.roomBay.y + 22})`}>
                    <rect
                      x="0"
                      y="0"
                      width="112"
                      height="36"
                      rx="9"
                      fill="#F8FAFC"
                      stroke={badgeBorder}
                      strokeWidth="1.6"
                    />
                    <text
                      x="56"
                      y="15"
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill="#0F172A"
                      direction="ltr"
                      unicodeBidi="isolate"
                    >
                      {isAr ? rm.labelAr : rm.labelEn}
                    </text>
                    <g
                      transform="translate(56, 26)"
                      style={getPhysicalDragStyle(false, 'grab')}
                      onPointerDown={startDrag(`assign-${rm.assignedTube}`)}
                    >
                      <rect
                        x="-32"
                        y="-7"
                        width="64"
                        height="15"
                        rx="7.5"
                        fill={assignedMeta.capHex}
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="900"
                        fill="#FFFFFF"
                        fontFamily="ui-monospace, monospace"
                        direction="ltr"
                      >
                        {rm.assignedTube}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>
          )}

          {/* Phlebotomy Forearm rendered right above background so inserted needle & pull arrow sit on TOP! */}
          <PhlebotomyArmSVG
            x={PHLEB_ARM_TRANSFORM.x}
            y={PHLEB_ARM_TRANSFORM.y}
            scale={PHLEB_ARM_TRANSFORM.scale}
            tourniquetApplied={tourniquetApplied}
            tourniquetRemoved={tourniquetRemoved}
            tourniquetSeconds={tourniquetSeconds}
            alcoholWiped={effectiveAlcoholPct >= 100}
            alcoholProgressPct={effectiveAlcoholPct}
            alcoholDrying={alcoholDrying}
            needleInserted={needleInserted}
            needleRemoved={needleRemoved}
            canRemoveNeedle={allowPullNeedle}
            showPullNeedleArrow={mode === 'training' && allowPullNeedle}
            punctureHighlight={mode === 'training' && allowPlaceGauze}
            needleOffset={needleOffset}
            onNeedlePointerDown={
              needleInserted && !needleRemoved ? startDrag('needle-remove') : undefined
            }
            onTourniquetPointerDown={
              hasTourniquet && tourniquetApplied && !tourniquetRemoved
                ? startDrag('tourniquet-remove')
                : undefined
            }
            bloodFlash={tubeFillPct > 0 || drawnSequence.length > 0}
            gauzeApplied={gauzeApplied}
            isAr={isAr}
            highlightZone={highlightZone}
          />

          {/* GhostDragCue (strictly Training Mode only, null when exam or complete!) */}
          {cue && !activeDrag && (
            <GhostDragCue
              active={mode === 'training'}
              from={cue.from}
              to={cue.to}
              actionType={cue.actionType}
              targetLabel={cue.targetLabel}
              stepKey={cue.stepKey}
              forceShowTrigger={showMeTrigger}
              idleDelayMs={6000}
            />
          )}

          {/* Absolute Top-Most Layer: Real 1:1 Dragged Tool SVG */}
          {renderDraggedToolTopLayer()}
        </svg>
      </div>

      {/* Strictly Gated Next-Stage Footer Button (NEVER unlocked while needle in vein or gauze missing!) */}
      {onNextStage && nextButtonLabel && (
        <div className="shrink-0 flex justify-end px-1 pt-0.5">
          <button
            type="button"
            data-testid="phleb-next-stage-btn"
            disabled={!stageComplete}
            onClick={() => {
              if (!stageComplete) return;
              labAudio.playSuccess();
              onNextStage();
            }}
            className={`h-10 px-4 rounded-xl text-[12.5px] font-black inline-flex items-center gap-1.5 transition-all ${
              stageComplete
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed opacity-75'
            }`}
          >
            <span>{nextButtonLabel}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      )}
    </div>
  );
};

const StatusPill: React.FC<{
  label: string;
  value: string;
  done?: boolean;
  active?: boolean;
}> = ({ label, value, done = false, active = false }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold border whitespace-nowrap tabular-nums ${
      done
        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
        : active
          ? 'bg-sky-50 border-sky-300 text-sky-900'
          : 'bg-white border-slate-200 text-slate-800'
    }`}
  >
    <span className="text-slate-600 font-semibold">{label}:</span>
    <span dir="ltr" className="font-extrabold [unicode-bidi:isolate]">
      {value}
    </span>
  </span>
);

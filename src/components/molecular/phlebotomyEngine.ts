import type { VacutainerTubeType } from '../../data/molecularCases';
import type { LabMode } from '../../types/labDiagnostics';

export type ShortTubeCode = 'SST' | 'HEP' | 'EDTA';

export const SHORT_TUBE_ORDER: readonly ShortTubeCode[] = ['SST', 'HEP', 'EDTA'] as const;

/** Single source of truth for gentle inversions required per tube in CLSI journey (3 × 3 = 9). */
export const REQUIRED_INVERSIONS = 3;

/** Tap-to-invert allows small finger wobble (< 12 px) before treating gesture as a drag/swipe. */
export const TAP_MAX_DISTANCE_PX = 12;

/** Vertical swipe distance (|dy| >= 22 px) triggering 1 gentle inversion flip on a drawn rack tube. */
export const SWIPE_INVERT_MIN_DY_PX = 22;

export function shortCodeToVacutainer(code: ShortTubeCode): VacutainerTubeType {
  if (code === 'HEP') return 'heparin-green';
  if (code === 'EDTA') return 'edta-purple';
  return 'sst-yellow';
}

export function vacutainerToShortCode(type: VacutainerTubeType): ShortTubeCode {
  if (type === 'heparin-green') return 'HEP';
  if (type === 'edta-purple') return 'EDTA';
  return 'SST';
}

export const TUBE_META: Record<
  ShortTubeCode,
  {
    vacType: VacutainerTubeType;
    arSubLabel: string;
    enSubLabel: string;
    capHex: string;
    accentRing: string;
    softBg: string;
    textHex: string;
    defaultReasonAr: string;
    defaultReasonEn: string;
  }
> = {
  SST: {
    vacType: 'sst-yellow',
    arSubLabel: 'مصل',
    enSubLabel: 'Serum',
    capHex: '#EAB308',
    accentRing: '#CA8A04',
    softBg: '#FEFCE8',
    textHex: '#854D0E',
    defaultReasonAr: 'الأنبوب الأصفر (SST) يحتوي على جل فاصل للحصول على المصل الصافي',
    defaultReasonEn: 'Yellow SST gel separator yields clean serum for immunoassays',
  },
  HEP: {
    vacType: 'heparin-green',
    arSubLabel: 'هيبارين',
    enSubLabel: 'Heparin',
    capHex: '#16A34A',
    accentRing: '#15803D',
    softBg: '#F0FDF4',
    textHex: '#166534',
    defaultReasonAr: 'هيبارين الصوديوم الأخضر يُبقي الخلايا حيّة للانقسام والزراعة',
    defaultReasonEn: 'Green Sodium Heparin preserves live lymphocytes for culture & mitosis',
  },
  EDTA: {
    vacType: 'edta-purple',
    arSubLabel: 'دم كامل',
    enSubLabel: 'Whole Blood',
    capHex: '#7C3AED',
    accentRing: '#6D28D9',
    softBg: '#F5F3FF',
    textHex: '#5B21B6',
    defaultReasonAr: 'الأنبوب البنفسجي (EDTA) يحمي الدم الكامل والـ DNA من التجلط والتكسّر',
    defaultReasonEn: 'Purple EDTA prevents clotting and protects whole-blood DNA integrity',
  },
};

export const TUBE_MISMATCH_WHY: Record<ShortTubeCode, { ar: string; en: string }> = {
  SST: {
    ar: 'أنبوب SST يُجلّط الدم ويفصل المصل فقط (لا يصلح لزراعة الخلايا أو DNA الدم الكامل).',
    en: 'SST clots blood to yield serum only (unsuitable for live cell culture or whole-blood DNA).',
  },
  HEP: {
    ar: 'الهيبارين (HEP) يُستخدم للخلايا الحيّة وقد يُثبّط تفاعل PCR أو لا يفصل المصل للـ ELISA.',
    en: 'Heparin preserves live cells but can inhibit PCR enzymes and does not yield clotted serum.',
  },
  EDTA: {
    ar: 'مادة EDTA تُوقف انقسام الخلايا اللمفاوية وتُسحب للمادة الوراثية DNA فقط.',
    en: 'EDTA chelates calcium and halts lymphocyte mitosis — reserved for DNA/hematology.',
  },
};

/* -------------------------------------------------------------------------- */
/* Canonical Coordinate Map (viewBox="0 0 390 368", 1 SVG unit ≈ 1px @ 390px) */
/* -------------------------------------------------------------------------- */

export const PHLEB_VIEWBOX_W = 390;
export const PHLEB_VIEWBOX_H = 368;
export const PHLEB_VIEWBOX_H_JOURNEY = 446;

export const PHLEB_ARM_TRANSFORM = { x: 2, y: 12, scale: 0.78 } as const;

const armToWorld = (ax: number, ay: number) => ({
  x: PHLEB_ARM_TRANSFORM.x + ax * PHLEB_ARM_TRANSFORM.scale,
  y: PHLEB_ARM_TRANSFORM.y + ay * PHLEB_ARM_TRANSFORM.scale,
});

export const PHLEB_ANCHORS = {
  // Arm landmarks (derived directly from PhlebotomyArmSVG internal geometry)
  tourniquetOnArm: armToWorld(103, 93), // ~(82.3, 84.5)
  punctureSite: armToWorld(204, 94), // ~(161.1, 85.3)
  needlePullTarget: armToWorld(258, 72), // ~(203.2, 68.2) outward along -14° axis
  tubingExit: armToWorld(264, 84), // ~(207.9, 77.5)

  // Dedicated right-side tube docking bay (completely clear of bottom tray!)
  dockBox: { x: 292, y: 12, w: 90, h: 138 } as const,
  dockCenter: { x: 337, y: 80 } as const,
  dockTubeOrigin: { x: 337, y: 40 } as const,

  // Bottom tray Row 1: Tools (y: 164..242)
  toolsRow: { x: 8, y: 164, w: 374, h: 78 } as const,
  toolSlots: {
    tourniquet: { x: 56, y: 198 },
    alcohol: { x: 148, y: 198 },
    needle: { x: 242, y: 198 },
    gauze: { x: 334, y: 198 },
  },

  // Bottom tray Row 2: 3 Vacutainer Tubes (y: 252..362)
  tubesRow: { x: 8, y: 252, w: 374, h: 110 } as const,
  tubeSlots: {
    SST: { x: 72, y: 262, centerY: 300 },
    HEP: { x: 195, y: 262, centerY: 300 },
    EDTA: { x: 318, y: 262, centerY: 300 },
  },

  // Optional Journey room assignment bay (y: 372..440)
  roomBay: { x: 8, y: 372, w: 374, h: 66 } as const,
} as const;

export const ALCOHOL_SCRUB_RADIUS = 58;
export const NEEDLE_INSERT_RADIUS = 56;
export const NEEDLE_PULL_DISTANCE = 32;
export const GAUZE_SNAP_RADIUS = 46;
export const DOCK_SNAP_RADIUS = 62;
export const TOURNIQUET_SNAP_RADIUS = 64;

/* -------------------------------------------------------------------------- */
/* Strict Ordered Phlebotomy State Machine                                    */
/* -------------------------------------------------------------------------- */

export interface JourneyRoomCueTarget {
  roomId: 'elisa' | 'pcr' | 'karyotype';
  assignedTube: ShortTubeCode;
  requiredTube: ShortTubeCode;
  labelAr: string;
  labelEn: string;
}

export interface PhlebotomySnapshot {
  mode: LabMode;
  hasTourniquet: boolean;
  requiresBarcode?: boolean;
  barcodeVerified?: boolean;
  tourniquetApplied: boolean;
  tourniquetRemoved: boolean;
  alcoholPct: number; // 0..100
  needleInserted: boolean;
  needleRemoved: boolean;
  selectedTube: ShortTubeCode | null;
  tubeFillPct: number; // 0..100
  gauzeApplied: boolean;
  inversionsDone: number;
  requiredInversions: number;
  /** Single-tube mode = 1; CLSI multi-tube journey = 3 */
  expectedTubeCount?: number;
  drawnCount?: number;
  /** Next expected tube code for GhostDragCue */
  targetTube: ShortTubeCode;
  /** Multi-tube mode only */
  multiTubeMode?: boolean;
  nextJourneyTube?: ShortTubeCode | null;
  drawnSequence?: readonly ShortTubeCode[];
  inversionsByCode?: Record<ShortTubeCode, number>;
  journeyRooms?: readonly JourneyRoomCueTarget[];
}

export function getTubeSlotCenter(code: ShortTubeCode): { x: number; y: number } {
  const slot = PHLEB_ANCHORS.tubeSlots[code];
  return { x: slot.x, y: slot.centerY };
}

export function getJourneyRoomAnchor(roomIdx: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(2, roomIdx));
  return { x: 18 + clamped * 120 + 56, y: PHLEB_ANCHORS.roomBay.y + 40 };
}

export function getNextUnmixedJourneyTube(
  drawnSequence: readonly ShortTubeCode[],
  inversionsByCode: Record<ShortTubeCode, number> | undefined,
  requiredInversions: number
): ShortTubeCode | null {
  if (!inversionsByCode) return null;
  return (
    SHORT_TUBE_ORDER.find(
      (code) => drawnSequence.includes(code) && (inversionsByCode[code] ?? 0) < requiredInversions
    ) ?? null
  );
}

export function canInvertJourneyTube(
  code: ShortTubeCode,
  drawnSequence: readonly ShortTubeCode[],
  needleRemoved: boolean,
  inversionsDone: number,
  requiredInversions: number
): boolean {
  return drawnSequence.includes(code) && needleRemoved && inversionsDone < requiredInversions;
}

export function isAlcoholComplete(alcoholPct: number): boolean {
  return alcoholPct >= 100;
}

export function canInsertNeedle(snap: PhlebotomySnapshot): boolean {
  if (snap.requiresBarcode && !snap.barcodeVerified) return false;
  if (snap.hasTourniquet && !snap.tourniquetApplied) return false;
  return isAlcoholComplete(snap.alcoholPct);
}

export function canUntieTourniquet(snap: PhlebotomySnapshot): boolean {
  if (!snap.hasTourniquet) return false;
  return snap.tourniquetApplied && !snap.tourniquetRemoved && snap.tubeFillPct >= 100;
}

export function canPullNeedle(snap: PhlebotomySnapshot): boolean {
  if (!snap.needleInserted || snap.needleRemoved) return false;
  if (snap.tubeFillPct < 100) return false;
  if (snap.hasTourniquet && !snap.tourniquetRemoved) return false;
  return true;
}

export function canPlaceGauze(snap: PhlebotomySnapshot): boolean {
  return snap.needleInserted && snap.needleRemoved && !snap.gauzeApplied;
}

export function canInvertTube(snap: PhlebotomySnapshot): boolean {
  return snap.tubeFillPct >= 100 && snap.needleRemoved;
}

export function isPhlebotomyComplete(snap: PhlebotomySnapshot): boolean {
  const expected = snap.expectedTubeCount ?? 1;
  const drawn = snap.drawnCount ?? (snap.tubeFillPct >= 100 ? 1 : 0);
  if (snap.requiresBarcode && !snap.barcodeVerified) return false;
  if (snap.hasTourniquet && (!snap.tourniquetApplied || !snap.tourniquetRemoved)) return false;
  if (!isAlcoholComplete(snap.alcoholPct)) return false;
  if (!snap.needleInserted || !snap.needleRemoved) return false;
  if (!snap.gauzeApplied) return false;
  if (drawn < expected) return false;
  if (snap.inversionsDone < snap.requiredInversions) return false;
  return true;
}

export interface TubeSelectionResult {
  accepted: boolean;
  isWrong: boolean;
  shouldLogViolation: boolean;
  feedback?: { ar: string; en: string };
}

export function evaluateTubeSelection(
  chosen: ShortTubeCode,
  required: ShortTubeCode,
  mode: LabMode,
  customReasonAr?: string,
  customReasonEn?: string
): TubeSelectionResult {
  const isWrong = chosen !== required;
  if (!isWrong) {
    return {
      accepted: true,
      isWrong: false,
      shouldLogViolation: false,
      feedback: {
        ar: `اختيار صحيح: ${TUBE_META[chosen].arSubLabel} (${chosen})`,
        en: `Correct tube: ${TUBE_META[chosen].enSubLabel} (${chosen})`,
      },
    };
  }

  if (mode === 'training') {
    const why = TUBE_MISMATCH_WHY[chosen];
    const needAr = customReasonAr ?? TUBE_META[required].defaultReasonAr;
    const needEn = customReasonEn ?? TUBE_META[required].defaultReasonEn;
    return {
      accepted: false,
      isWrong: true,
      shouldLogViolation: false,
      feedback: {
        ar: `أنبوب غير مناسب (${chosen})! ${why.ar} استخدم ${required}: ${needAr}.`,
        en: `Wrong tube (${chosen})! ${why.en} Use ${required}: ${needEn}.`,
      },
    };
  }

  // Exam mode: allow attachment silently and log violation quantitatively for post-lab autopsy!
  return {
    accepted: true,
    isWrong: true,
    shouldLogViolation: true,
  };
}

export interface PhlebotomyCue {
  stepKey: string;
  instruction: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  actionType: 'drag' | 'tap' | 'swirl';
  targetLabel: string;
}

export function computePhlebotomyCue(
  snap: PhlebotomySnapshot,
  isAr: boolean
): PhlebotomyCue | null {
  if (snap.mode === 'exam') return null;

  // In multi-tube mode, after all 9 inversions finish, still guide any misrouted room card before returning null.
  if (isPhlebotomyComplete(snap)) {
    if (snap.multiTubeMode && snap.journeyRooms) {
      const mismatchIdx = snap.journeyRooms.findIndex((r) => r.assignedTube !== r.requiredTube);
      if (mismatchIdx !== -1) {
        const rm = snap.journeyRooms[mismatchIdx];
        const fromPt = getTubeSlotCenter(rm.requiredTube);
        const toPt = getJourneyRoomAnchor(mismatchIdx);
        return {
          stepKey: `route-${rm.roomId}-${rm.requiredTube.toLowerCase()}`,
          instruction: isAr
            ? `اسحب ${rm.requiredTube} إلى ${rm.labelAr}`
            : `Drag ${rm.requiredTube} onto ${rm.labelEn}`,
          from: fromPt,
          to: toPt,
          actionType: 'drag',
          targetLabel: `${rm.requiredTube} → ${isAr ? rm.labelAr : rm.labelEn}`,
        };
      }
    }
    return null;
  }

  if (snap.requiresBarcode && !snap.barcodeVerified) {
    return {
      stepKey: 'phleb-barcode',
      instruction: isAr
        ? 'اضغط على بطاقة المريض للتحقق من الباركود أولاً'
        : 'Tap patient wristband to verify barcode first',
      from: PHLEB_ANCHORS.punctureSite,
      to: PHLEB_ANCHORS.punctureSite,
      actionType: 'tap',
      targetLabel: isAr ? 'تحقق' : 'Scan',
    };
  }

  if (snap.hasTourniquet && !snap.tourniquetApplied) {
    return {
      stepKey: 'phleb-tourniquet-on',
      instruction: isAr ? 'اسحب الرباط إلى أعلى الذراع' : 'Drag tourniquet onto upper arm',
      from: PHLEB_ANCHORS.toolSlots.tourniquet,
      to: PHLEB_ANCHORS.tourniquetOnArm,
      actionType: 'drag',
      targetLabel: isAr ? 'الرباط' : 'Band',
    };
  }

  if (!isAlcoholComplete(snap.alcoholPct)) {
    return {
      stepKey: 'phleb-alcohol',
      instruction: isAr
        ? `امسح الوريد المرفقي بكحول 70% (${Math.round(snap.alcoholPct)}%)`
        : `Scrub vein with 70% alcohol (${Math.round(snap.alcoholPct)}%)`,
      from: PHLEB_ANCHORS.toolSlots.alcohol,
      to: PHLEB_ANCHORS.punctureSite,
      actionType: 'swirl',
      targetLabel: '70%',
    };
  }

  if (!snap.needleInserted) {
    return {
      stepKey: 'phleb-needle-in',
      instruction: isAr
        ? 'اسحب إبرة الفراشة إلى الوريد المرفقي المتوسط'
        : 'Insert butterfly needle into Median Cubital Vein',
      from: PHLEB_ANCHORS.toolSlots.needle,
      to: PHLEB_ANCHORS.punctureSite,
      actionType: 'drag',
      targetLabel: isAr ? 'الوريد' : 'Vein',
    };
  }

  if (snap.multiTubeMode) {
    const nextTube = snap.nextJourneyTube;
    if (nextTube) {
      const slot = PHLEB_ANCHORS.tubeSlots[nextTube];
      return {
        stepKey: `phleb-draw-${nextTube}`,
        instruction: isAr
          ? `اسحب أنبوب ${TUBE_META[nextTube].arSubLabel} (${nextTube}) إلى منفذ السحب`
          : `Drag ${TUBE_META[nextTube].enSubLabel} (${nextTube}) tube to the draw port`,
        from: { x: slot.x, y: slot.centerY },
        to: PHLEB_ANCHORS.dockCenter,
        actionType: 'drag',
        targetLabel: nextTube,
      };
    }
  } else if (!snap.selectedTube || snap.tubeFillPct < 100) {
    const slot = PHLEB_ANCHORS.tubeSlots[snap.targetTube];
    return {
      stepKey: 'phleb-tube-dock',
      instruction: isAr
        ? `اسحب أنبوب ${TUBE_META[snap.targetTube].arSubLabel} (${snap.targetTube}) إلى منفذ السحب`
        : `Attach ${TUBE_META[snap.targetTube].enSubLabel} (${snap.targetTube}) tube to draw dock`,
      from: { x: slot.x, y: slot.centerY },
      to: PHLEB_ANCHORS.dockCenter,
      actionType: 'drag',
      targetLabel: snap.targetTube,
    };
  }

  if (snap.hasTourniquet && !snap.tourniquetRemoved) {
    return {
      stepKey: 'phleb-tourniquet-off',
      instruction: isAr
        ? 'فك الرباط بسحبه بعيداً عن الذراع قبل سحب الإبرة'
        : 'Untie tourniquet by pulling it off the arm',
      from: PHLEB_ANCHORS.tourniquetOnArm,
      to: PHLEB_ANCHORS.toolSlots.tourniquet,
      actionType: 'drag',
      targetLabel: isAr ? 'فك' : 'Untie',
    };
  }

  if (!snap.needleRemoved) {
    return {
      stepKey: 'phleb-needle-out',
      instruction: isAr
        ? 'اسحب إبرة الفراشة للخارج من الوريد'
        : 'Pull butterfly needle outward from vein',
      from: PHLEB_ANCHORS.punctureSite,
      to: PHLEB_ANCHORS.needlePullTarget,
      actionType: 'drag',
      targetLabel: isAr ? 'اسحب' : 'Pull',
    };
  }

  if (!snap.gauzeApplied) {
    return {
      stepKey: 'phleb-gauze',
      instruction: isAr
        ? 'اسحب الشاش المعقّم وضعه فوق موضع الوخز'
        : 'Place sterile gauze directly over puncture dot',
      from: PHLEB_ANCHORS.toolSlots.gauze,
      to: PHLEB_ANCHORS.punctureSite,
      actionType: 'drag',
      targetLabel: isAr ? 'شاش' : 'Gauze',
    };
  }

  if (snap.multiTubeMode) {
    const seq = snap.drawnSequence ?? SHORT_TUBE_ORDER;
    const unmixedTube = getNextUnmixedJourneyTube(seq, snap.inversionsByCode, snap.requiredInversions);
    if (unmixedTube) {
      const done = snap.inversionsByCode?.[unmixedTube] ?? 0;
      const slotPt = getTubeSlotCenter(unmixedTube);
      return {
        stepKey: `invert-${unmixedTube.toLowerCase()}`,
        instruction: isAr
          ? `انقر للقلب ${unmixedTube} (${done}/${snap.requiredInversions})`
          : `Tap to invert ${unmixedTube} (${done}/${snap.requiredInversions})`,
        from: slotPt,
        to: { x: slotPt.x, y: slotPt.y - 34 },
        actionType: 'tap',
        targetLabel: isAr
          ? `انقر للقلب (${done}/${snap.requiredInversions})`
          : `Tap to invert (${done}/${snap.requiredInversions})`,
      };
    }
  }

  if (snap.inversionsDone < snap.requiredInversions) {
    return {
      stepKey: 'phleb-invert',
      instruction: isAr
        ? `اقلب الأنبوب بلطف للمزج (${snap.inversionsDone}/${snap.requiredInversions})`
        : `Gently invert tube to mix (${snap.inversionsDone}/${snap.requiredInversions})`,
      from: PHLEB_ANCHORS.dockCenter,
      to: { x: PHLEB_ANCHORS.dockCenter.x, y: PHLEB_ANCHORS.dockCenter.y + 38 },
      actionType: 'tap',
      targetLabel: `${snap.inversionsDone}/${snap.requiredInversions}`,
    };
  }

  return null;
}

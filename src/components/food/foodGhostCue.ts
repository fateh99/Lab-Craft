import type {
  DilutionLevelId,
  FoodPlateCountState,
} from '../../engine/foodPlateCountEngine';
import {
  areAllDilutionsComplete,
  areAllPlatesInoculated,
  areAllPlatesPoured,
  areAllPlatesSwirled,
} from '../../engine/foodPlateCountEngine';

export interface FoodGhostCueSpec {
  stepId: string;
  stepKey: string;
  fromSelector: string;
  toSelector?: string;
  actionType: 'drag' | 'tap';
  label: string;
}

export interface FoodGhostCueContext {
  state: FoodPlateCountState;
  isAr: boolean;
  isExamMode: boolean;
  isBlocked: boolean; // modal open, LabPad open, submitted, or actively dragging
  aspiratedSource: '10-1' | DilutionLevelId | null;
  loadedPlatesInIncubator: Record<DilutionLevelId, boolean>;
}

interface CueStep {
  stepId: string;
  isDone: (ctx: FoodGhostCueContext) => boolean;
  build: (ctx: FoodGhostCueContext) => Omit<FoodGhostCueSpec, 'stepId' | 'stepKey'>;
}

const PIPETTE = '[data-testid="food-pipette-tool"]';
const TIP_BOX = '[data-testid="food-tip-box"]';
const WASTE_BIN = '[data-testid="food-waste-bin"]';
const PCA_BOTTLE = '[data-testid="food-pca-bottle"]';
const PLATES_ZONE = '[data-testid="food-pour-plates-zone"]';

const DILUTION_TRANSFERS: ReadonlyArray<{
  from: '10-1' | DilutionLevelId;
  fromSelector: string;
  to: DilutionLevelId;
  fromLabel: string;
  toLabel: string;
}> = [
  {
    from: '10-1',
    fromSelector: '[data-testid="food-bag-10-1"]',
    to: '10-2',
    fromLabel: '10⁻¹',
    toLabel: '10⁻²',
  },
  {
    from: '10-2',
    fromSelector: '[data-testid="food-tube-10-2"]',
    to: '10-3',
    fromLabel: '10⁻²',
    toLabel: '10⁻³',
  },
  {
    from: '10-3',
    fromSelector: '[data-testid="food-tube-10-3"]',
    to: '10-4',
    fromLabel: '10⁻³',
    toLabel: '10⁻⁴',
  },
];

const PLATE_LEVELS: ReadonlyArray<{ id: DilutionLevelId; label: string }> = [
  { id: '10-2', label: '10⁻²' },
  { id: '10-3', label: '10⁻³' },
  { id: '10-4', label: '10⁻⁴' },
];

/**
 * Pure state-driven ordered CueStep[] sequence for Scene 2 of ISO 4833-1 / ISO 6887.
 * Every micro-step has a unique stepId and resolves cleanly via `steps.find(s => !s.isDone(ctx))`.
 */
export function buildFoodScene2CueSteps(): CueStep[] {
  const steps: CueStep[] = [];

  // 1) Serial Dilutions: attach tip -> aspirate -> dispense -> vortex -> eject tip (x3)
  for (const xfer of DILUTION_TRANSFERS) {
    steps.push({
      stepId: `food-s2-attach-${xfer.to}`,
      isDone: ({ state }) =>
        state.dilutions[xfer.to].transferred || state.tipMounted,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE,
        toSelector: TIP_BOX,
        actionType: 'drag',
        label: isAr ? 'ركّب طرفاً' : 'Attach tip',
      }),
    });

    steps.push({
      stepId: `food-s2-aspirate-${xfer.from}-for-${xfer.to}`,
      isDone: ({ state, aspiratedSource }) =>
        state.dilutions[xfer.to].transferred ||
        aspiratedSource === xfer.from ||
        state.tipContaminated,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE,
        toSelector: xfer.fromSelector,
        actionType: 'drag',
        label: isAr ? `اسحب من ${xfer.fromLabel}` : `Aspirate ${xfer.fromLabel}`,
      }),
    });

    steps.push({
      stepId: `food-s2-dispense-${xfer.to}`,
      isDone: ({ state }) => state.dilutions[xfer.to].transferred,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE,
        toSelector: `[data-testid="food-tube-${xfer.to}"]`,
        actionType: 'drag',
        label: isAr ? `أفرغ في ${xfer.toLabel}` : `Dispense → ${xfer.toLabel}`,
      }),
    });

    steps.push({
      stepId: `food-s2-vortex-${xfer.to}`,
      isDone: ({ state }) =>
        !state.dilutions[xfer.to].transferred || state.dilutions[xfer.to].vortexed,
      build: ({ isAr }) => ({
        fromSelector: `[data-testid="food-tube-${xfer.to}"]`,
        actionType: 'tap',
        label: isAr ? `امزج ${xfer.toLabel}` : `Mix ${xfer.toLabel}`,
      }),
    });

    steps.push({
      stepId: `food-s2-eject-${xfer.to}`,
      isDone: ({ state }) =>
        !state.dilutions[xfer.to].transferred ||
        !state.tipMounted ||
        !state.tipContaminated,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE,
        toSelector: WASTE_BIN,
        actionType: 'drag',
        label: isAr ? 'اطرد الطرف' : 'Eject tip',
      }),
    });
  }

  // 2) Pour-plate inoculation: mount tip if missing -> aspirate matching tube -> dispense into PCA dish
  for (const plate of PLATE_LEVELS) {
    steps.push({
      stepId: `food-s2-plate-tip-${plate.id}`,
      isDone: ({ state }) =>
        !areAllDilutionsComplete(state) ||
        state.plates[plate.id].inoculated ||
        state.tipMounted,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE,
        toSelector: TIP_BOX,
        actionType: 'drag',
        label: isAr ? 'طرف معقّم' : 'Fresh tip',
      }),
    });

    steps.push({
      stepId: `food-s2-plate-asp-${plate.id}`,
      isDone: ({ state, aspiratedSource }) =>
        !areAllDilutionsComplete(state) ||
        state.plates[plate.id].inoculated ||
        aspiratedSource === plate.id,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE,
        toSelector: `[data-testid="food-tube-${plate.id}"]`,
        actionType: 'drag',
        label: isAr ? `اسحب ${plate.label}` : `Aspirate ${plate.label}`,
      }),
    });

    steps.push({
      stepId: `food-s2-plate-disp-${plate.id}`,
      isDone: ({ state }) =>
        !areAllDilutionsComplete(state) || state.plates[plate.id].inoculated,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE,
        toSelector: `[data-testid="food-plate-${plate.id}"]`,
        actionType: 'drag',
        label: isAr ? `لقّح طبق ${plate.label}` : `Plate ${plate.label}`,
      }),
    });
  }

  // 3) Pour molten PCA (45 °C) onto dishes
  steps.push({
    stepId: 'food-s2-pour-pca',
    isDone: ({ state }) =>
      !areAllPlatesInoculated(state) || areAllPlatesPoured(state),
    build: ({ isAr }) => ({
      fromSelector: PCA_BOTTLE,
      toSelector: PLATES_ZONE,
      actionType: 'drag',
      label: isAr ? 'اسكب PCA' : 'Pour PCA',
    }),
  });

  // 4) Figure-8 swirl
  steps.push({
    stepId: 'food-s2-swirl-plates',
    isDone: ({ state }) =>
      !areAllPlatesPoured(state) || areAllPlatesSwirled(state),
    build: ({ isAr }) => ({
      fromSelector: PLATES_ZONE,
      actionType: 'tap',
      label: isAr ? 'دوّر بشكل 8' : 'Figure-8 swirl',
    }),
  });

  // 5) Drag each filled Petri dish into its 30.0 °C incubator slot
  for (const plate of PLATE_LEVELS) {
    steps.push({
      stepId: `food-s2-incubate-plate-${plate.id}`,
      isDone: ({ state, loadedPlatesInIncubator }) =>
        !areAllPlatesSwirled(state) ||
        state.incubating ||
        state.incubationDone ||
        Boolean(loadedPlatesInIncubator[plate.id]),
      build: ({ isAr }) => ({
        fromSelector: `[data-testid="food-plate-${plate.id}"]`,
        toSelector: `[data-testid="food-incubator-slot-${plate.id}"]`,
        actionType: 'drag',
        label: isAr ? `أدخل ${plate.label} للحاضنة` : `${plate.label} → 30 °C`,
      }),
    });
  }

  // 6) Advance to Scene 3 once incubation finishes
  steps.push({
    stepId: 'food-s2-next-scene3',
    isDone: ({ state }) => !state.incubationDone,
    build: ({ isAr }) => ({
      fromSelector: '[data-testid="food-goto-scene3-btn"]',
      actionType: 'tap',
      label: isAr ? 'اقرأ الأطباق' : 'Count plates',
    }),
  });

  return steps;
}

const SCENE2_CUE_STEPS = buildFoodScene2CueSteps();

/**
 * Resolves the active Ghost-Hand guidance cue across Scenes 1, 2, and 3.
 * Strictly returns null in Exam Mode, during active drags, or when overlays are open.
 */
export function getFoodNextGhostCue(ctx: FoodGhostCueContext): FoodGhostCueSpec | null {
  if (ctx.isExamMode || ctx.isBlocked) return null;
  const { state, isAr } = ctx;

  if (state.scene === 1) {
    if (!state.bagOnBalance) {
      return {
        stepId: 'food-s1-bag',
        stepKey: 'food-s1-bag',
        fromSelector: '[data-testid="food-bag-source"]',
        toSelector: '[data-testid="food-balance-unit"]',
        actionType: 'drag',
        label: isAr ? 'ضع الكيس' : 'Place bag',
      };
    }
    if (!state.balanceTared) {
      return {
        stepId: 'food-s1-tare',
        stepKey: 'food-s1-tare',
        fromSelector: '[data-testid="food-tare-btn"]',
        actionType: 'tap',
        label: isAr ? 'صفّر الميزان' : 'Tare balance',
      };
    }
    if (state.sampleMassG < 25) {
      return {
        stepId: 'food-s1-scoop',
        stepKey: 'food-s1-scoop',
        fromSelector: '[data-testid="food-sample-scoop"]',
        toSelector: '[data-testid="food-bag-on-pan"]',
        actionType: 'drag',
        label: isAr ? 'أضف 25 غ' : 'Add 25 g',
      };
    }
    if (state.bpwVolumeMl < 225) {
      return {
        stepId: 'food-s1-bpw',
        stepKey: 'food-s1-bpw',
        fromSelector: '[data-testid="food-bpw-bottle-svg"]',
        toSelector: '[data-testid="food-bag-on-pan"]',
        actionType: 'drag',
        label: isAr ? 'اسكب 225 مل' : 'Pour 225 mL',
      };
    }
    if (!state.bagInBlender) {
      return {
        stepId: 'food-s1-load',
        stepKey: 'food-s1-load',
        fromSelector: '[data-testid="food-bag-on-pan"]',
        toSelector: '[data-testid="food-blender-chamber"]',
        actionType: 'drag',
        label: isAr ? 'أدخل للخالط' : 'Load blender',
      };
    }
    if (!state.blenderDoorClosed) {
      return {
        stepId: 'food-s1-door',
        stepKey: 'food-s1-door',
        fromSelector: '[data-testid="food-latch-door-btn"]',
        actionType: 'tap',
        label: isAr ? 'أغلق الباب' : 'Latch door',
      };
    }
    if (!state.homogenizationDone) {
      return {
        stepId: 'food-s1-blend',
        stepKey: 'food-s1-blend',
        fromSelector: '[data-testid="food-start-blender-btn"]',
        actionType: 'tap',
        label: isAr ? 'ابدأ التجانس' : 'Start blender',
      };
    }
    return {
      stepId: 'food-s1-next',
      stepKey: 'food-s1-next',
      fromSelector: '[data-testid="food-goto-scene2-btn"]',
      actionType: 'tap',
      label: isAr ? 'المشهد التالي' : 'Next scene',
    };
  }

  if (state.scene === 2) {
    // Wait silently while the 72h accelerated incubation runs
    if (state.incubating) return null;

    // Recovery: if user holds an already-aspirated sample while serial dilutions are incomplete,
    // point directly at the right target tube so the hand never contradicts the pipette contents.
    if (ctx.aspiratedSource && !areAllDilutionsComplete(state)) {
      const targetMap: Record<'10-1' | DilutionLevelId, DilutionLevelId | null> = {
        '10-1': '10-2',
        '10-2': '10-3',
        '10-3': '10-4',
        '10-4': null,
      };
      const target = targetMap[ctx.aspiratedSource];
      if (target && !state.dilutions[target].transferred) {
        const labelMap: Record<DilutionLevelId, string> = {
          '10-2': '10⁻²',
          '10-3': '10⁻³',
          '10-4': '10⁻⁴',
        };
        return {
          stepId: `food-s2-dispense-active-${target}`,
          stepKey: `food-s2-dispense-active-${target}`,
          fromSelector: PIPETTE,
          toSelector: `[data-testid="food-tube-${target}"]`,
          actionType: 'drag',
          label: isAr ? `أفرغ في ${labelMap[target]}` : `Dispense → ${labelMap[target]}`,
        };
      }
    }

    // Recovery: if dilutions are complete and user holds an aspirated tube for plating
    if (
      ctx.aspiratedSource &&
      ctx.aspiratedSource !== '10-1' &&
      areAllDilutionsComplete(state) &&
      !state.plates[ctx.aspiratedSource].inoculated
    ) {
      const lbl = ctx.aspiratedSource === '10-2' ? '10⁻²' : ctx.aspiratedSource === '10-3' ? '10⁻³' : '10⁻⁴';
      return {
        stepId: `food-s2-plate-active-${ctx.aspiratedSource}`,
        stepKey: `food-s2-plate-active-${ctx.aspiratedSource}`,
        fromSelector: PIPETTE,
        toSelector: `[data-testid="food-plate-${ctx.aspiratedSource}"]`,
        actionType: 'drag',
        label: isAr ? `لقّح طبق ${lbl}` : `Plate ${lbl}`,
      };
    }

    // Guard: if a dirty tip is mounted after a completed transfer & vortex, eject it before next dilution
    const pendingDilution = (['10-2', '10-3', '10-4'] as DilutionLevelId[]).find(
      (id) => !state.dilutions[id].transferred
    );
    const awaitingVortex = (['10-2', '10-3', '10-4'] as DilutionLevelId[]).find(
      (id) => state.dilutions[id].transferred && !state.dilutions[id].vortexed
    );
    if (pendingDilution && !awaitingVortex && state.tipMounted && state.tipContaminated) {
      return {
        stepId: `food-s2-eject-before-${pendingDilution}`,
        stepKey: `food-s2-eject-before-${pendingDilution}`,
        fromSelector: PIPETTE,
        toSelector: WASTE_BIN,
        actionType: 'drag',
        label: isAr ? 'اطرد الطرف المستعمل' : 'Eject used tip',
      };
    }

    const next = SCENE2_CUE_STEPS.find((s) => !s.isDone(ctx));
    if (!next) return null;
    return {
      stepId: next.stepId,
      stepKey: next.stepId,
      ...next.build(ctx),
    };
  }

  // Scene 3 cues preserved exactly as before
  if (!state.selectedPlate) {
    const targetPlate: DilutionLevelId = '10-3';
    return {
      stepId: 'food-s3-select-plate',
      stepKey: 'food-s3-select-plate',
      fromSelector: `[data-testid="food-select-plate-${targetPlate}"]`,
      actionType: 'tap',
      label: isAr ? 'اختر طبقاً للعدّ' : 'Select plate',
    };
  }
  if (state.autoScannedCount === null && state.countedDotIds.length === 0) {
    return {
      stepId: 'food-s3-count',
      stepKey: 'food-s3-count',
      fromSelector: '[data-testid="food-open-magnifier-btn"]',
      actionType: 'tap',
      label: isAr ? 'عدّ المستعمرات' : 'Count colonies',
    };
  }
  if (state.selectedVerdict === null) {
    return {
      stepId: 'food-s3-verdict',
      stepKey: 'food-s3-verdict',
      fromSelector: '[data-testid="food-verdict-pass"]',
      actionType: 'tap',
      label: isAr ? 'اختر القرار' : 'Select verdict',
    };
  }
  return {
    stepId: 'food-s3-submit',
    stepKey: 'food-s3-submit',
    fromSelector: '[data-testid="food-submit-verdict-btn"]',
    actionType: 'tap',
    label: isAr ? 'اعتمد التقرير' : 'Submit report',
  };
}

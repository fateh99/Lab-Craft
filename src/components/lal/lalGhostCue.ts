import type {
  LalEndotoxinState,
  LalSourceId,
  LalTubeId,
} from '../../engine/lalEndotoxinEngine';
import { areAllLalTubesPrepared } from '../../engine/lalEndotoxinEngine';

export interface LalGhostCueSpec {
  stepId: string;
  stepKey: string;
  fromSelector: string;
  toSelector?: string;
  actionType: 'drag' | 'tap';
  label: string;
}

export interface LalGhostCueContext {
  state: LalEndotoxinState;
  activeTubeId: LalTubeId;
  seatedInIncubator: Record<LalTubeId, boolean>;
  isAr: boolean;
  isExamMode: boolean;
  isBlocked: boolean; // modal open, LabPad open, or actively dragging / springing back
}

interface CueStep {
  stepId: string;
  isDone: (ctx: LalGhostCueContext) => boolean;
  build: (ctx: LalGhostCueContext) => Omit<LalGhostCueSpec, 'stepId' | 'stepKey'>;
}

const SOURCE_ORDER: ReadonlyArray<{
  tube: LalTubeId;
  source: Exclude<LalSourceId, 'lal'>;
  ar: string;
  en: string;
}> = [
  { tube: 'nc', source: 'lrw', ar: 'LRW', en: 'LRW' },
  { tube: 'pc', source: 'cse', ar: '2λ CSE', en: '2λ CSE' },
  { tube: 's', source: 'sample', ar: 'S (1:8)', en: 'Sample' },
];

const PIPETTE_TESTID = '[data-testid="lal-draggable-pipette"]';
const TIP_BOX_TESTID = '[data-testid="lal-tip-box"]';
const WASTE_BIN_TESTID = '[data-testid="lal-eject-tip"]';

function tubeHasReagent(state: LalEndotoxinState, tube: LalTubeId, source: LalSourceId): boolean {
  return source === 'lal'
    ? state.tubes[tube].lalAdded
    : state.tubes[tube].baseSource !== null;
}

/**
 * Pure state-driven ordered CueStep[] sequence for USP <85> LAL Gel-Clot.
 * Guarantees unique stepIds across every micro-step:
 * tip pickup -> reagent -> tube -> waste bin eject -> next tip -> ... -> LAL -> tubes ->
 * incubator wells -> lift rack -> 180° inversion -> QC verdict -> null.
 */
export function buildLalCueSteps(): CueStep[] {
  const steps: CueStep[] = [];

  // Phase 1: Base solutions (LRW -> NC, 2λ CSE -> PC, Sample -> S)
  for (const item of SOURCE_ORDER) {
    const labelSuffix = `${item.tube.toUpperCase()}`;
    steps.push({
      stepId: `lal-attach-${item.source}`,
      isDone: ({ state }) =>
        tubeHasReagent(state, item.tube, item.source) ||
        state.pipette.hasTip,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE_TESTID,
        toSelector: TIP_BOX_TESTID,
        actionType: 'drag',
        label: isAr ? 'ركّب طرفاً' : 'Attach tip',
      }),
    });

    steps.push({
      stepId: `lal-asp-${item.source}`,
      isDone: ({ state }) =>
        tubeHasReagent(state, item.tube, item.source) ||
        state.pipette.loadedSource !== null ||
        state.pipette.tipContactHistory.length > 0,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE_TESTID,
        toSelector: `[data-testid="lal-vial-${item.source}"]`,
        actionType: 'drag',
        label: isAr ? `اسحب ${item.ar}` : `Aspirate ${item.en}`,
      }),
    });

    steps.push({
      stepId: `lal-disp-${item.source}-${item.tube}`,
      isDone: ({ state }) =>
        tubeHasReagent(state, item.tube, item.source) ||
        state.pipette.loadedSource !== item.source,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE_TESTID,
        toSelector: `[data-testid="lal-tube-${item.tube}"]`,
        actionType: 'drag',
        label: isAr ? `أفرغ في ${labelSuffix}` : `Dispense → ${labelSuffix}`,
      }),
    });

    steps.push({
      stepId: `lal-eject-${item.source}`,
      isDone: ({ state }) =>
        !tubeHasReagent(state, item.tube, item.source) ||
        !state.pipette.hasTip ||
        state.pipette.tipContactHistory.length === 0 ||
        !state.pipette.tipContactHistory.includes(item.tube),
      build: ({ isAr }) => ({
        fromSelector: PIPETTE_TESTID,
        toSelector: WASTE_BIN_TESTID,
        actionType: 'drag',
        label: isAr ? 'اطرد الطرف' : 'Eject tip',
      }),
    });
  }

  // Phase 2: LAL Reagent (100 µL) into NC, PC, S with fresh tips
  for (const tube of ['nc', 'pc', 's'] as LalTubeId[]) {
    const code = tube.toUpperCase();
    steps.push({
      stepId: `lal-attach-lal-${tube}`,
      isDone: ({ state }) =>
        state.tubes[tube].lalAdded || state.pipette.hasTip,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE_TESTID,
        toSelector: TIP_BOX_TESTID,
        actionType: 'drag',
        label: isAr ? 'طرف جديد' : 'Fresh tip',
      }),
    });

    steps.push({
      stepId: `lal-asp-lal-${tube}`,
      isDone: ({ state }) =>
        state.tubes[tube].lalAdded ||
        state.pipette.loadedSource !== null ||
        state.pipette.tipContactHistory.length > 0,
      build: ({ isAr }) => ({
        fromSelector: PIPETTE_TESTID,
        toSelector: '[data-testid="lal-vial-lal"]',
        actionType: 'drag',
        label: isAr ? 'اسحب LAL' : 'Aspirate LAL',
      }),
    });

    steps.push({
      stepId: `lal-disp-lal-${tube}`,
      isDone: ({ state }) =>
        state.tubes[tube].lalAdded || state.pipette.loadedSource !== 'lal',
      build: ({ isAr }) => ({
        fromSelector: PIPETTE_TESTID,
        toSelector: `[data-testid="lal-tube-${tube}"]`,
        actionType: 'drag',
        label: isAr ? `أضف LAL إلى ${code}` : `LAL → ${code}`,
      }),
    });

    steps.push({
      stepId: `lal-eject-lal-${tube}`,
      isDone: ({ state }) =>
        !state.tubes[tube].lalAdded ||
        !state.pipette.hasTip ||
        state.pipette.tipContactHistory.length === 0 ||
        !state.pipette.tipContactHistory.includes(tube),
      build: ({ isAr }) => ({
        fromSelector: PIPETTE_TESTID,
        toSelector: WASTE_BIN_TESTID,
        actionType: 'drag',
        label: isAr ? 'اطرد الطرف' : 'Eject tip',
      }),
    });
  }

  // Phase 3: Transfer each prepared tube into its recessed 37.0 °C Dry-Block heating well
  for (const tube of ['nc', 'pc', 's'] as LalTubeId[]) {
    const code = tube.toUpperCase();
    steps.push({
      stepId: `lal-transfer-${tube}`,
      isDone: ({ state, seatedInIncubator }) =>
        state.scene !== 'setup' ||
        !areAllLalTubesPrepared(state) ||
        Boolean(seatedInIncubator[tube]),
      build: ({ isAr }) => ({
        fromSelector: `[data-testid="lal-tube-${tube}"]`,
        toSelector: `[data-testid="lal-incubator-well-${tube}"]`,
        actionType: 'drag',
        label: isAr ? `ضع ${code} بالحاضنة` : `${code} → Incubator`,
      }),
    });
  }

  return steps;
}

const ORDERED_SETUP_STEPS = buildLalCueSteps();

/**
 * Resolves the active Ghost-Hand guidance cue for the current LAL workbench state.
 * Strictly returns null in Exam Mode, while dragging, or when modals are open.
 */
export function getLalNextGhostCue(ctx: LalGhostCueContext): LalGhostCueSpec | null {
  if (ctx.isExamMode || ctx.isBlocked) return null;

  const { state, activeTubeId, isAr } = ctx;

  if (state.scene === 'setup') {
    // Recovery if user holds a dirty empty tip that belongs to an earlier or different tube
    const dirtyEmptyTip =
      state.pipette.hasTip &&
      state.pipette.loadedSource === null &&
      state.pipette.tipContactHistory.length > 0;

    if (dirtyEmptyTip && !areAllLalTubesPrepared(state)) {
      return {
        stepId: 'lal-eject-used-tip',
        stepKey: `lal-eject-used-tip-${state.pipette.tipsUsedCount}`,
        fromSelector: PIPETTE_TESTID,
        toSelector: WASTE_BIN_TESTID,
        actionType: 'drag',
        label: isAr ? 'اطرد الطرف المستعمل' : 'Eject used tip',
      };
    }

    // Recovery if user already aspirated any reagent -> guide straight to best matching tube
    if (state.pipette.hasTip && state.pipette.loadedSource !== null && !areAllLalTubesPrepared(state)) {
      const src = state.pipette.loadedSource;
      const targetTube: LalTubeId =
        src === 'lrw'
          ? 'nc'
          : src === 'cse'
            ? 'pc'
            : src === 'sample'
              ? 's'
              : !state.tubes.nc.lalAdded
                ? 'nc'
                : !state.tubes.pc.lalAdded
                  ? 'pc'
                  : 's';
      const code = targetTube.toUpperCase();
      return {
        stepId: `lal-disp-active-${src}-${targetTube}`,
        stepKey: `lal-disp-active-${src}-${targetTube}`,
        fromSelector: PIPETTE_TESTID,
        toSelector: `[data-testid="lal-tube-${targetTube}"]`,
        actionType: 'drag',
        label: isAr ? `أفرغ في ${code}` : `Dispense → ${code}`,
      };
    }

    const next = ORDERED_SETUP_STEPS.find((s) => !s.isDone(ctx));
    if (!next) return null;
    const spec = next.build(ctx);
    return {
      stepId: next.stepId,
      stepKey: next.stepId,
      ...spec,
    };
  }

  if (state.scene === 'incubate') {
    if (!state.incubationComplete) return null;
    return {
      stepId: 'lal-lift-rack',
      stepKey: 'lal-lift-rack',
      fromSelector: '[data-testid="lal-lift-rack"]',
      actionType: 'tap',
      label: isAr ? 'أخرج الحامل' : 'Lift rack',
    };
  }

  // Scene 3: 180° inversion -> verdict -> null
  const unreadTube = (['nc', 'pc', 's'] as LalTubeId[]).find(
    (id) => !state.tubes[id].invertedRead
  );
  if (unreadTube) {
    if (activeTubeId !== unreadTube) {
      return {
        stepId: `lal-select-${unreadTube}`,
        stepKey: `lal-select-${unreadTube}`,
        fromSelector: `[data-testid="lal-select-tube-${unreadTube}"]`,
        actionType: 'tap',
        label: isAr ? `اختر ${unreadTube.toUpperCase()}` : `Select ${unreadTube.toUpperCase()}`,
      };
    }
    return {
      stepId: `lal-invert-${unreadTube}`,
      stepKey: `lal-invert-${unreadTube}`,
      fromSelector: '[data-testid="lal-inversion-tube"]',
      toSelector: '[data-testid="lal-inversion-slider"]',
      actionType: 'drag',
      label: isAr ? 'اقلب 180°' : 'Invert 180°',
    };
  }

  if (state.selectedVerdict === null) {
    return {
      stepId: 'lal-verdict',
      stepKey: 'lal-verdict',
      fromSelector: '[data-testid="lal-verdict-pass"]',
      actionType: 'tap',
      label: isAr ? 'سجّل القرار' : 'Submit verdict',
    };
  }

  return null;
}

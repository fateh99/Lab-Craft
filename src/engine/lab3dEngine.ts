import {
  FirstPersonHplcState,
  HplcEvaluationResult,
  classifyFoilMass,
} from './hplcBenchEngine';
import { LabBenchItemId } from './labBenchConfig';

export type LabStationId = 'overview' | 'weighing' | 'prep' | 'hplc';

export interface CameraPreset3D {
  station: LabStationId;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  mobileFov: number;
}

export const LAB_3D_CAMERA_PRESETS: Record<LabStationId, CameraPreset3D> = {
  overview: {
    station: 'overview',
    position: [0, 2.02, 4.65],
    target: [0, 0.86, -0.15],
    fov: 42,
    mobileFov: 60,
  },
  weighing: {
    station: 'weighing',
    position: [-2.48, 1.52, 1.96],
    target: [-2.48, 0.84, 0.06],
    fov: 38,
    mobileFov: 68,
  },
  prep: {
    station: 'prep',
    position: [0.06, 1.74, 2.62],
    target: [0.06, 0.84, 0.02],
    fov: 42,
    mobileFov: 66,
  },
  hplc: {
    station: 'hplc',
    position: [2.4, 1.62, 2.58],
    target: [2.45, 1.06, -0.08],
    fov: 42,
    mobileFov: 64,
  },
};

export const WORKSTATION_ORDER: Array<Exclude<LabStationId, 'overview'>> = [
  'weighing',
  'prep',
  'hplc',
];

export function getStationForItem(
  itemId: LabBenchItemId
): Exclude<LabStationId, 'overview'> {
  switch (itemId) {
    case 'raw_bottle':
    case 'spatula':
    case 'balance_foil':
      return 'weighing';
    case 'hplc_instrument':
      return 'hplc';
    case 'volumetric_flask':
    case 'solvent_bottle':
    case 'ultrasonic_bath':
    case 'filter_paper':
    case 'funnel_beaker':
    case 'syringe_kit':
    case 'hplc_vial':
    default:
      return 'prep';
  }
}

/**
 * Recommends which 3D station should show the subtle cyan/emerald focus cue next.
 */
export function getSuggestedStation(
  state: FirstPersonHplcState
): Exclude<LabStationId, 'overview'> {
  if (!state.foilTransferredToFlask && state.foilPowderMg < 47.5) {
    return 'weighing';
  }
  if (state.vialVolumePct < 100) {
    return 'prep';
  }
  return 'hplc';
}

export interface HplcLabPadMissionStep {
  id:
    | 'open_cap'
    | 'weigh_50mg'
    | 'transfer_dilute'
    | 'sonicate'
    | 'fold_filter'
    | 'syringe_045'
    | 'inject_hplc';
  labelKey:
    | 'stepOpenCap'
    | 'stepWeigh50mg'
    | 'stepTransferDilute'
    | 'stepSonicate'
    | 'stepFoldFilter'
    | 'stepSyringe045'
    | 'stepInjectHplc';
  station: Exclude<LabStationId, 'overview'>;
  done: boolean;
}

export function buildHplcLabPadChecklist(
  state: FirstPersonHplcState,
  hasRunHplc: boolean
): {
  steps: HplcLabPadMissionStep[];
  completedCount: number;
  progressPct: number;
} {
  const steps: HplcLabPadMissionStep[] = [
    {
      id: 'open_cap',
      labelKey: 'stepOpenCap',
      station: 'weighing',
      done: state.bottleCapOpen,
    },
    {
      id: 'weigh_50mg',
      labelKey: 'stepWeigh50mg',
      station: 'weighing',
      done:
        state.balanceTared &&
        (state.foilTransferredToFlask || state.foilPowderMg >= 47.5),
    },
    {
      id: 'transfer_dilute',
      labelKey: 'stepTransferDilute',
      station: 'prep',
      done: state.foilTransferredToFlask && state.flaskSolventMl >= 100,
    },
    {
      id: 'sonicate',
      labelKey: 'stepSonicate',
      station: 'prep',
      done: state.sonicated,
    },
    {
      id: 'fold_filter',
      labelKey: 'stepFoldFilter',
      station: 'prep',
      done:
        state.filterFoldStage >= 2 &&
        state.conePlacedInFunnel &&
        state.beakerFiltratePct >= 100,
    },
    {
      id: 'syringe_045',
      labelKey: 'stepSyringe045',
      station: 'prep',
      done: state.vialVolumePct >= 100 && state.vialFilteredWith045,
    },
    {
      id: 'inject_hplc',
      labelKey: 'stepInjectHplc',
      station: 'hplc',
      done: state.vialLoadedInHplc && hasRunHplc,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const progressPct = Math.round((completedCount / steps.length) * 100);
  return { steps, completedCount, progressPct };
}

export type LabPadTheoryNoteId = 'dosage_math' | 'solvent_why' | 'filter045_why';

export function getUnlockedTheoryNotes(
  state: FirstPersonHplcState
): LabPadTheoryNoteId[] {
  const notes: LabPadTheoryNoteId[] = ['dosage_math'];
  if (state.flaskSolventMl >= 100 || state.solventEduShown) {
    notes.push('solvent_why');
  }
  if (
    state.vialVolumePct >= 100 ||
    state.syringeFilterAttached ||
    state.filterEduShown
  ) {
    notes.push('filter045_why');
  }
  return notes;
}

export type LabBotMood = 'guide' | 'success' | 'warning' | 'danger';

export type LabBotMessageKey =
  | 'botWelcomeOverview'
  | 'botWeighStart'
  | 'botOverWeighed'
  | 'botWeighReadyTransfer'
  | 'botAddSolvent'
  | 'botSolventDone'
  | 'botSonicateDone'
  | 'botFilterDone'
  | 'botFilterSkippedWarn'
  | 'botReadyForHplc'
  | 'botHplcPass'
  | 'botHplcOverpressure'
  | 'botHplcFault';

export interface LabBotReaction {
  id: string;
  messageKey: LabBotMessageKey;
  mood: LabBotMood;
}

/**
 * Deterministic Dr. One-style LabBot reactive feedback engine.
 * Emits a concise 1-sentence reaction tailored to the user's latest physical action.
 */
export function getLabBotReaction(
  state: FirstPersonHplcState,
  runStatus: 'idle' | 'running' | 'complete' | 'alarm_overpressure',
  evaluation: HplcEvaluationResult | null,
  activeStation: LabStationId
): LabBotReaction {
  if (runStatus === 'alarm_overpressure') {
    return {
      id: 'alarm_overpressure',
      messageKey: 'botHplcOverpressure',
      mood: 'danger',
    };
  }
  if (runStatus === 'complete' && evaluation) {
    if (evaluation.passed) {
      return {
        id: 'hplc_pass',
        messageKey: 'botHplcPass',
        mood: 'success',
      };
    }
    return {
      id: 'hplc_fault',
      messageKey: 'botHplcFault',
      mood: 'warning',
    };
  }
  if (state.vialVolumePct >= 100) {
    if (!state.vialFilteredWith045) {
      return {
        id: 'filter_skipped_warn',
        messageKey: 'botFilterSkippedWarn',
        mood: 'warning',
      };
    }
    return {
      id: 'ready_for_hplc',
      messageKey: 'botReadyForHplc',
      mood: 'success',
    };
  }
  if (state.beakerFiltratePct >= 100) {
    return {
      id: 'primary_filter_done',
      messageKey: 'botFilterDone',
      mood: 'guide',
    };
  }
  if (state.sonicated) {
    return {
      id: 'sonicate_done',
      messageKey: 'botSonicateDone',
      mood: 'success',
    };
  }
  if (state.flaskSolventMl >= 100) {
    return {
      id: 'solvent_done',
      messageKey: 'botSolventDone',
      mood: 'success',
    };
  }
  if (state.foilTransferredToFlask) {
    return {
      id: 'add_solvent',
      messageKey: 'botAddSolvent',
      mood: 'guide',
    };
  }

  const massClass = classifyFoilMass(state.foilPowderMg);
  if (massClass === 'over') {
    return {
      id: 'over_weighed',
      messageKey: 'botOverWeighed',
      mood: 'warning',
    };
  }
  if (massClass === 'ideal') {
    return {
      id: 'weigh_ideal',
      messageKey: 'botWeighReadyTransfer',
      mood: 'success',
    };
  }

  if (activeStation === 'overview') {
    return {
      id: 'welcome_overview',
      messageKey: 'botWelcomeOverview',
      mood: 'guide',
    };
  }

  return {
    id: 'weigh_start',
    messageKey: 'botWeighStart',
    mood: 'guide',
  };
}

export type PcrGelSceneId = 'prep' | 'cycler' | 'gel';

export type PcrReagentId = 'master_mix' | 'primers';
export type PcrTubeId = 'sample' | 'neg_control';
export type GelSourceId = 'ladder' | 'sample' | 'neg_control';
export type GelWellId = 'ladder' | 'sample' | 'neg_control';
export type ElectrodePolarity = 'disconnected' | 'correct' | 'reversed';
export type ElectrodeColor = 'black' | 'red';
export type TankTerminalId = 'top' | 'bottom';

export const PCR_TARGET_DENATURATION_C = 95;
export const PCR_TARGET_ANNEALING_C = 58;
export const PCR_TARGET_EXTENSION_C = 72;
export const PCR_TOTAL_CYCLES = 30;
export const PCR_TARGET_AMPLICON_BP = 500;
export const GEL_LADDER_BANDS_BP = [1000, 750, 500, 250, 100] as const;

export interface PcrTubeContents {
  hasMasterMix: boolean;
  hasPrimers: boolean;
}

export interface PcrGelState {
  // Scene 1: Micropipette & PCR Reaction Prep on Ice
  pipetteTipAttached: boolean;
  pipetteLoadedReagent: PcrReagentId | null;
  /** Tracks whether the currently attached tip has already touched a tube or reagent */
  tipTouchedSampleTube: boolean;
  tipTouchedNegTube: boolean;
  tipTouchedReagent: PcrReagentId | null;
  tipsAttachedCount: number;
  tipsEjectedCount: number;
  tubes: Record<PcrTubeId, PcrTubeContents>;
  /** Silently logged if user reuses a tip between Sample DNA and Negative Control */
  crossContaminated: boolean;
  /** Minor aseptic warning if user switches Master Mix <-> Primers with same tip */
  reagentTipReused: boolean;

  // Scene 2: 96-Well PCR Thermal Cycler
  tubesInBlock: boolean;
  lidClosed: boolean;
  denaturationC: number;
  annealingC: number;
  extensionC: number;
  cyclerStatus: 'idle' | 'running' | 'complete';
  currentCycle: number;

  // Scene 3: Agarose Gel Electrophoresis & UV Transilluminator
  gelPipetteLoaded: GelSourceId | null;
  loadedWells: Record<GelWellId, boolean>;
  /** Individual cable terminals so user can connect Black (-) and Red (+) freely (or accidentally reverse!) */
  topTerminalWire: ElectrodeColor | null;
  bottomTerminalWire: ElectrodeColor | null;
  voltageOn: boolean;
  migrationProgress: number; // 0..100
  uvMode: boolean;
}

export function createInitialPcrGelState(): PcrGelState {
  return {
    pipetteTipAttached: false,
    pipetteLoadedReagent: null,
    tipTouchedSampleTube: false,
    tipTouchedNegTube: false,
    tipTouchedReagent: null,
    tipsAttachedCount: 0,
    tipsEjectedCount: 0,
    tubes: {
      sample: { hasMasterMix: false, hasPrimers: false },
      neg_control: { hasMasterMix: false, hasPrimers: false },
    },
    crossContaminated: false,
    reagentTipReused: false,

    tubesInBlock: false,
    lidClosed: false,
    denaturationC: 92,
    annealingC: 54,
    extensionC: 68,
    cyclerStatus: 'idle',
    currentCycle: 0,

    gelPipetteLoaded: null,
    loadedWells: {
      ladder: false,
      sample: false,
      neg_control: false,
    },
    topTerminalWire: null,
    bottomTerminalWire: null,
    voltageOn: false,
    migrationProgress: 0,
    uvMode: false,
  };
}

export function isPcrPrepComplete(state: PcrGelState): boolean {
  return (
    state.tubes.sample.hasMasterMix &&
    state.tubes.sample.hasPrimers &&
    state.tubes.neg_control.hasMasterMix &&
    state.tubes.neg_control.hasPrimers
  );
}

export function attachFreshTip(state: PcrGelState): PcrGelState {
  if (state.pipetteTipAttached) return state;
  return {
    ...state,
    pipetteTipAttached: true,
    pipetteLoadedReagent: null,
    tipTouchedSampleTube: false,
    tipTouchedNegTube: false,
    tipTouchedReagent: null,
    tipsAttachedCount: state.tipsAttachedCount + 1,
  };
}

export function ejectPipetteTip(state: PcrGelState): PcrGelState {
  if (!state.pipetteTipAttached) return state;
  return {
    ...state,
    pipetteTipAttached: false,
    pipetteLoadedReagent: null,
    tipTouchedSampleTube: false,
    tipTouchedNegTube: false,
    tipTouchedReagent: null,
    tipsEjectedCount: state.tipsEjectedCount + 1,
  };
}

export function aspiratePcrReagent(
  state: PcrGelState,
  reagent: PcrReagentId
): PcrGelState {
  if (!state.pipetteTipAttached) return state;
  const switchedReagentWithoutEject =
    state.tipTouchedReagent !== null && state.tipTouchedReagent !== reagent;
  return {
    ...state,
    pipetteLoadedReagent: reagent,
    tipTouchedReagent: reagent,
    reagentTipReused: state.reagentTipReused || switchedReagentWithoutEject,
  };
}

export function dispenseIntoPcrTube(
  state: PcrGelState,
  tube: PcrTubeId
): PcrGelState {
  if (!state.pipetteTipAttached || !state.pipetteLoadedReagent) return state;

  const reagent = state.pipetteLoadedReagent;
  const prevTube = state.tubes[tube];

  // Silent Cross-Contamination check:
  // Reusing a tip that touched Sample DNA into Negative Control (or vice versa) contaminates Negative Control!
  const contaminatedNow =
    (tube === 'neg_control' && state.tipTouchedSampleTube) ||
    (tube === 'sample' && state.tipTouchedNegTube);

  const nextTube: PcrTubeContents = {
    hasMasterMix: prevTube.hasMasterMix || reagent === 'master_mix',
    hasPrimers: prevTube.hasPrimers || reagent === 'primers',
  };

  return {
    ...state,
    pipetteLoadedReagent: null,
    tipTouchedSampleTube: state.tipTouchedSampleTube || tube === 'sample',
    tipTouchedNegTube: state.tipTouchedNegTube || tube === 'neg_control',
    crossContaminated: state.crossContaminated || contaminatedNow,
    tubes: {
      ...state.tubes,
      [tube]: nextTube,
    },
  };
}

export function placeTubesInThermalBlock(state: PcrGelState): PcrGelState {
  if (state.tubesInBlock) return state;
  return { ...state, tubesInBlock: true };
}

export function toggleThermalLid(state: PcrGelState): PcrGelState {
  if (!state.tubesInBlock || state.cyclerStatus === 'running') return state;
  return { ...state, lidClosed: !state.lidClosed };
}

export function adjustThermalStageTemp(
  state: PcrGelState,
  stage: 'denaturation' | 'annealing' | 'extension',
  deltaC: number
): PcrGelState {
  if (state.cyclerStatus === 'running') return state;
  if (stage === 'denaturation') {
    return {
      ...state,
      denaturationC: Math.max(85, Math.min(99, state.denaturationC + deltaC)),
    };
  }
  if (stage === 'annealing') {
    return {
      ...state,
      annealingC: Math.max(42, Math.min(72, state.annealingC + deltaC)),
    };
  }
  return {
    ...state,
    extensionC: Math.max(60, Math.min(78, state.extensionC + deltaC)),
  };
}

export function getElectrodePolarity(
  state: Pick<PcrGelState, 'topTerminalWire' | 'bottomTerminalWire'>
): ElectrodePolarity {
  if (!state.topTerminalWire || !state.bottomTerminalWire) {
    return 'disconnected';
  }
  if (state.topTerminalWire === 'black' && state.bottomTerminalWire === 'red') {
    return 'correct';
  }
  if (state.topTerminalWire === 'red' && state.bottomTerminalWire === 'black') {
    return 'reversed';
  }
  return 'disconnected';
}

export function connectElectrodeWire(
  state: PcrGelState,
  wire: ElectrodeColor,
  terminal: TankTerminalId
): PcrGelState {
  if (state.voltageOn || state.migrationProgress > 0) return state;
  const otherWire: ElectrodeColor = wire === 'black' ? 'red' : 'black';
  if (terminal === 'top') {
    return {
      ...state,
      topTerminalWire: wire,
      bottomTerminalWire:
        state.bottomTerminalWire === wire ? null : state.bottomTerminalWire,
    };
  }
  return {
    ...state,
    bottomTerminalWire: wire,
    topTerminalWire:
      state.topTerminalWire === wire ? null : state.topTerminalWire ?? otherWire,
  };
}

export function loadGelSourceIntoPipette(
  state: PcrGelState,
  source: GelSourceId
): PcrGelState {
  if (state.voltageOn || state.migrationProgress > 0) return state;
  return {
    ...state,
    gelPipetteLoaded: source,
  };
}

export function dispenseGelWell(
  state: PcrGelState,
  well: GelWellId
): PcrGelState {
  if (state.voltageOn || state.migrationProgress > 0) return state;
  if (!state.gelPipetteLoaded) return state;
  return {
    ...state,
    gelPipetteLoaded: null,
    loadedWells: {
      ...state.loadedWells,
      [well]: true,
    },
  };
}

export function areAllGelWellsLoaded(
  state: Pick<PcrGelState, 'loadedWells'>
): boolean {
  return (
    state.loadedWells.ladder &&
    state.loadedWells.sample &&
    state.loadedWells.neg_control
  );
}

export type AnnealingDiagnosis = 'optimal' | 'too_low_nonspecific' | 'too_high_no_amp';

export type PcrGelFaultCode =
  | 'cross_contamination'
  | 'reversed_electrodes'
  | 'annealing_too_low'
  | 'annealing_too_high'
  | 'denaturation_off'
  | 'extension_off';

export interface GelBandSpec {
  bp: number;
  /** Vertical migration position along gel lane (0.0 = well top, 1.0 = bottom) */
  yNorm: number;
  intensity: number; // 0..1
  fuzzy?: boolean;
}

export interface PcrGelEvaluation {
  passed: boolean;
  accuracyScore: number; // 0..100
  annealingDiagnosis: AnnealingDiagnosis;
  polarity: ElectrodePolarity;
  crossContaminated: boolean;
  denaturationInSpec: boolean;
  annealingInSpec: boolean;
  extensionInSpec: boolean;
  faults: PcrGelFaultCode[];
  primaryFault: PcrGelFaultCode | null;
  lanes: {
    ladder: GelBandSpec[];
    sample: GelBandSpec[];
    negControl: GelBandSpec[];
  };
}

/**
 * Maps DNA fragment length (bp) logarithmically onto vertical agarose gel position (0.14..0.84).
 * Smaller fragments migrate faster toward the Red (+) anode at the bottom.
 */
export function bpToGelYNorm(bp: number): number {
  const clamped = Math.max(80, Math.min(1200, bp));
  // log10(1000)=3.0 -> y=0.16; log10(100)=2.0 -> y=0.82
  const logVal = Math.log10(clamped);
  const norm = (3.0 - logVal) / (3.0 - 2.0);
  return Number((0.16 + Math.max(0, Math.min(1, norm)) * 0.66).toFixed(3));
}

export function classifyAnnealingTemp(annealingC: number): AnnealingDiagnosis {
  if (annealingC < 52) return 'too_low_nonspecific';
  if (annealingC > 65) return 'too_high_no_amp';
  return 'optimal';
}

/**
 * Evaluates the entire 3-scene PCR + Gel Electrophoresis workflow into
 * exact UV Transilluminator DNA bands, cause-and-effect faults, and 0-100% accuracy.
 */
export function evaluatePcrGelRun(state: PcrGelState): PcrGelEvaluation {
  const polarity = getElectrodePolarity(state);
  const annealingDiagnosis = classifyAnnealingTemp(state.annealingC);

  const denaturationInSpec =
    state.denaturationC >= 94 && state.denaturationC <= 96;
  const annealingInSpec = state.annealingC >= 56 && state.annealingC <= 60;
  const extensionInSpec = state.extensionC >= 70 && state.extensionC <= 74;

  const faults: PcrGelFaultCode[] = [];
  if (polarity === 'reversed') faults.push('reversed_electrodes');
  if (state.crossContaminated) faults.push('cross_contamination');
  if (annealingDiagnosis === 'too_low_nonspecific') {
    faults.push('annealing_too_low');
  } else if (annealingDiagnosis === 'too_high_no_amp') {
    faults.push('annealing_too_high');
  }
  if (!denaturationInSpec) faults.push('denaturation_off');
  if (!extensionInSpec) faults.push('extension_off');

  // Synthesize UV bands based on physical cause-and-effect
  let ladderBands: GelBandSpec[] = [];
  let sampleBands: GelBandSpec[] = [];
  let negControlBands: GelBandSpec[] = [];

  if (polarity === 'reversed') {
    // Negatively charged DNA migrated backward out of the top wells into the TBE buffer -> empty gel!
    ladderBands = [];
    sampleBands = [];
    negControlBands = [];
  } else if (polarity === 'correct') {
    if (state.loadedWells.ladder) {
      ladderBands = GEL_LADDER_BANDS_BP.map((bp) => ({
        bp,
        yNorm: bpToGelYNorm(bp),
        intensity: bp === 500 ? 0.98 : 0.82,
      }));
    }

    const thermalYield =
      (denaturationInSpec ? 1 : 0.65) * (extensionInSpec ? 1 : 0.7);

    if (state.loadedWells.sample && state.cyclerStatus === 'complete') {
      if (annealingDiagnosis === 'optimal') {
        sampleBands = [
          {
            bp: PCR_TARGET_AMPLICON_BP,
            yNorm: bpToGelYNorm(PCR_TARGET_AMPLICON_BP),
            intensity: Number((0.96 * thermalYield).toFixed(2)),
          },
        ];
      } else if (annealingDiagnosis === 'too_low_nonspecific') {
        // Low annealing causes non-specific primer binding: multiple extra off-target bands + faint smear
        sampleBands = [
          { bp: 920, yNorm: bpToGelYNorm(920), intensity: 0.45, fuzzy: true },
          { bp: 680, yNorm: bpToGelYNorm(680), intensity: 0.58, fuzzy: true },
          {
            bp: PCR_TARGET_AMPLICON_BP,
            yNorm: bpToGelYNorm(PCR_TARGET_AMPLICON_BP),
            intensity: 0.72,
            fuzzy: true,
          },
          { bp: 310, yNorm: bpToGelYNorm(310), intensity: 0.62, fuzzy: true },
          { bp: 170, yNorm: bpToGelYNorm(170), intensity: 0.5, fuzzy: true },
        ];
      } else {
        // Annealing too high (>65 °C): primers cannot anneal -> empty sample lane!
        sampleBands = [];
      }
    }

    // Cross-contamination: false-positive band appears in Negative Control!
    if (
      state.loadedWells.neg_control &&
      state.crossContaminated &&
      state.cyclerStatus === 'complete' &&
      annealingDiagnosis !== 'too_high_no_amp'
    ) {
      negControlBands =
        annealingDiagnosis === 'too_low_nonspecific'
          ? [
              {
                bp: PCR_TARGET_AMPLICON_BP,
                yNorm: bpToGelYNorm(PCR_TARGET_AMPLICON_BP),
                intensity: 0.68,
                fuzzy: true,
              },
              { bp: 310, yNorm: bpToGelYNorm(310), intensity: 0.45, fuzzy: true },
            ]
          : [
              {
                bp: PCR_TARGET_AMPLICON_BP,
                yNorm: bpToGelYNorm(PCR_TARGET_AMPLICON_BP),
                intensity: 0.85,
              },
            ];
    }
  }

  // Deterministic 0-100% Accuracy Scoring
  let score = 100;
  if (!isPcrPrepComplete(state)) score -= 20;
  if (state.crossContaminated) score -= 35;
  if (state.reagentTipReused && !state.crossContaminated) score -= 5;
  if (!denaturationInSpec) score -= 12;
  if (annealingDiagnosis !== 'optimal') {
    score -= 30;
  } else if (!annealingInSpec) {
    score -= 10;
  }
  if (!extensionInSpec) score -= 10;
  if (polarity === 'reversed') score -= 45;
  else if (polarity === 'disconnected') score -= 30;
  if (!areAllGelWellsLoaded(state)) score -= 15;

  const accuracyScore = Math.max(0, Math.min(100, Math.round(score)));
  const primaryFault = faults[0] ?? null;
  const passed =
    polarity === 'correct' &&
    !state.crossContaminated &&
    annealingDiagnosis === 'optimal' &&
    denaturationInSpec &&
    extensionInSpec &&
    isPcrPrepComplete(state) &&
    areAllGelWellsLoaded(state) &&
    state.cyclerStatus === 'complete' &&
    accuracyScore >= 85;

  return {
    passed,
    accuracyScore,
    annealingDiagnosis,
    polarity,
    crossContaminated: state.crossContaminated,
    denaturationInSpec,
    annealingInSpec,
    extensionInSpec,
    faults,
    primaryFault,
    lanes: {
      ladder: ladderBands,
      sample: sampleBands,
      negControl: negControlBands,
    },
  };
}

export interface PcrLabPadStep {
  id:
    | 'prep_mix'
    | 'tip_hygiene'
    | 'load_cycler'
    | 'run_pcr'
    | 'load_gel'
    | 'wire_and_run'
    | 'inspect_uv';
  scene: PcrGelSceneId;
  done: boolean;
}

export function buildPcrLabPadChecklist(state: PcrGelState): {
  steps: PcrLabPadStep[];
  completedCount: number;
  progressPct: number;
} {
  const prepDone = isPcrPrepComplete(state);
  const steps: PcrLabPadStep[] = [
    { id: 'prep_mix', scene: 'prep', done: prepDone },
    {
      id: 'tip_hygiene',
      scene: 'prep',
      done: prepDone && state.tipsEjectedCount >= 1 && !state.crossContaminated,
    },
    {
      id: 'load_cycler',
      scene: 'cycler',
      done: state.tubesInBlock && state.lidClosed,
    },
    {
      id: 'run_pcr',
      scene: 'cycler',
      done: state.cyclerStatus === 'complete',
    },
    {
      id: 'load_gel',
      scene: 'gel',
      done: areAllGelWellsLoaded(state),
    },
    {
      id: 'wire_and_run',
      scene: 'gel',
      done: state.migrationProgress >= 100,
    },
    {
      id: 'inspect_uv',
      scene: 'gel',
      done: state.uvMode && state.migrationProgress >= 100,
    },
  ];
  const completedCount = steps.filter((s) => s.done).length;
  return {
    steps,
    completedCount,
    progressPct: Math.round((completedCount / steps.length) * 100),
  };
}

export type PcrTheoryNoteId =
  | 'aseptic_tips'
  | 'annealing_tm'
  | 'run_to_red';

export function getUnlockedPcrTheoryNotes(
  state: PcrGelState
): PcrTheoryNoteId[] {
  const notes: PcrTheoryNoteId[] = ['aseptic_tips'];
  if (isPcrPrepComplete(state) || state.tubesInBlock) {
    notes.push('annealing_tm');
  }
  if (state.cyclerStatus === 'complete' || state.loadedWells.ladder) {
    notes.push('run_to_red');
  }
  return notes;
}

export type PcrGelBackAction =
  | { type: 'close_result' }
  | { type: 'close_labpad' }
  | { type: 'prev_scene'; target: PcrGelSceneId }
  | { type: 'exit_to_dashboard' };

export function resolvePcrGelBackAction(ctx: {
  showResult: boolean;
  labPadOpen: boolean;
  activeScene: PcrGelSceneId;
}): PcrGelBackAction {
  if (ctx.showResult) return { type: 'close_result' };
  if (ctx.labPadOpen) return { type: 'close_labpad' };
  if (ctx.activeScene === 'gel') return { type: 'prev_scene', target: 'cycler' };
  if (ctx.activeScene === 'cycler') return { type: 'prev_scene', target: 'prep' };
  return { type: 'exit_to_dashboard' };
}

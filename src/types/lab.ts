export type Language = 'ar' | 'en';

export type LocalizedText = {
  ar: string;
  en: string;
};

export type MissionCategory = 'tests' | 'instruments';

export type LabTrack =
  | 'microbiology'
  | 'pharma-qc'
  | 'medical'
  | 'food-safety';

export type LabDiscipline =
  | 'microbiology'
  | 'industrial'
  | 'analytical-chemistry'
  | 'biochemistry'
  | 'biology'
  | 'physics'
  | 'anatomy-physiology'
  | 'instrument-troubleshooting';

export type SimulationLevel = 'beginner' | 'university' | 'professional';

export type CatalogSubCategory =
  | 'microbiology'
  | 'analytical-chemistry'
  | 'biochem-immunology'
  | 'pharma-qc'
  | 'water-food'
  | 'safety-basics'
  | 'basic-microscopy'
  | 'titration'
  | 'molecular-biology'
  | 'immunology-biochem'
  | 'clinical-medical'
  | 'water-environment'
  | 'food-dairy';

export type ThumbnailKey =
  | 'micro-streak'
  | 'fungal-mycology'
  | 'analytical-hplc'
  | 'biochem-elisa'
  | 'bio-physics'
  | 'mobile-phase'
  | 'pcr-gel'
  | 'usp-dissolution'
  | 'acid-base-titration'
  | 'sterility-filtration'
  | 'water-membrane-filtration'
  | 'sandwich-elisa'
  | 'rapid-biochem-bench'
  | 'food-plate-count'
  | 'kirby-bauer-ast'
  | 'usp81-well-diffusion'
  | 'imvic-tsi-id'
  | 'ziehl-neelsen-afb'
  | 'growth-promotion-test'
  | 'antimicrobial-effectiveness-test'
  | 'mpn-coliform-detection'
  | 'surface-hygiene-swabbing'
  | 'salmonella-detection'
  | 'urine-culture-cled'
  | 'mic-broth-microdilution'
  | 'cosmetics-iso11930-challenge'
  | 'cleanroom-em-usp1116'
  | 'cosmetics-iso21149-enumeration'
  | 'bod5-water-demand'
  | 'disinfectant-efficacy-en1276'
  | 'legionella-iso11731'
  | 'standard-solution-dilution'
  | 'calorimetry-thermochemistry'
  | 'iodine-clock-kinetics'
  | 'equilibrium-ksp-qualitative'
  | 'redox-titration'
  | 'uv-vis-beer-lambert'
  | 'biomolecules-qualitative-tests'
  | 'bradford-protein-assay'
  | 'tlc-rf-chromatography'
  | 'aspirin-synthesis-lab'
  | 'plasmid-genetic-circuits'
  | 'enzyme-engineering-lab'
  | 'distillation-lle'
  | 'patient-diagnostic-journey';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export interface LabQuizQuestion {
  id: string;
  /** Minimum workbench completion percentage (0..100) to unlock this question */
  unlockAtPct: number;
  question: LocalizedText;
  options: LocalizedText[];
  correctIndex: number;
  explanation: LocalizedText;
}

export interface LabChecklistStep {
  id: string;
  label: LocalizedText;
  done: boolean;
  /** DOM selector used by driver.js spotlight hints */
  selector: string;
  hintDesc: LocalizedText;
  weight: number;
}

export type InoculumSourceId =
  | 'tsb-broth'
  | 'slant-agar'
  | 'master-plate'
  | 'clinical-swab';

export type CultureMediumId =
  | 'tsa'
  | 'msa'
  | 'macconkey'
  | 'xld'
  | 'cetrimide'
  | 'sda';

export type MicroWorkflowGroup = 'general' | 'differential';

export type OrganismType = 'bacteria' | 'fungus';

export type MissionMode = 'guided' | 'exam';

export type OrganismId =
  | 'bacillus-pure'
  | 'staph-aureus-mixed'
  | 'ecoli-salmonella-mixed'
  | 'ecoli-pure'
  | 'pseudomonas-aeruginosa'
  | 'salmonella-enterica'
  | 'candida-yeast'
  | 'aspergillus-mold';

export type LabPhase = 'preparation' | 'workbench' | 'incubator' | 'debrief';

export type QuadrantNumber = 1 | 2 | 3 | 4;

export type LoopThermalState = 'cold' | 'red-hot' | 'cooling';

export type ActiveTool = 'loop' | 'swab';

export interface MissionDefinition {
  id: string;
  category: MissionCategory;
  track: LabTrack;
  discipline: LabDiscipline;
  secondaryDisciplines?: LabDiscipline[];
  subCategories?: CatalogSubCategory[];
  level: SimulationLevel;
  secondaryLevels?: SimulationLevel[];
  thumbnailKey: ThumbnailKey;
  techniques: LocalizedText[];
  order: number;
  title: LocalizedText;
  subtitle: LocalizedText;
  difficulty: Difficulty;
  isFree: boolean;
  /** True when a free preview instrument opens the info preview modal until its dedicated simulator launches */
  comingSoonPreview?: boolean;
  xpReward: number;
  estimatedMinutes: number;
  scientificBrief: LocalizedText;
  storyCase?: LocalizedText;
  source?: InoculumSourceId;
  expectedSource?: InoculumSourceId;
  expectedMedium?: CultureMediumId;
  organism?: OrganismId;
  organismType?: OrganismType;
  incubation?: {
    tempC: number;
    hours: number;
    minTempC?: number;
    maxTempC?: number;
    minHours?: number;
    maxHours?: number;
  };
  mode?: MissionMode;
  passScore?: number;
  optimalTempC?: number;
  optimalHours?: number;
  learningObjectives: LocalizedText[];
  quizQuestions?: LabQuizQuestion[];
  proPreviewHighlights?: LocalizedText[];
  subculturingGuide?: {
    reactionTitle: LocalizedText;
    reactionExplanation: LocalizedText;
    steps: LocalizedText[];
  };
}

export interface CultureMediumSpec {
  id: CultureMediumId;
  code: string;
  name: LocalizedText;
  category: LocalizedText;
  agarColor: string;
  agarRimColor: string;
  agarHighlight: string;
  description: LocalizedText;
  selectiveAgent: LocalizedText;
  differentialIndicator: LocalizedText;
}

export interface InoculumSourceSpec {
  id: InoculumSourceId;
  code: string;
  name: LocalizedText;
  shortDesc: LocalizedText;
  asepticRule: LocalizedText;
}

export interface StrokePoint {
  /** Normalized coordinates from -1 to 1 relative to Petri dish center */
  x: number;
  y: number;
  /** Timestamp in ms */
  t: number;
}

export interface StreakStroke {
  id: string;
  quadrant: QuadrantNumber;
  tool: ActiveTool;
  points: StrokePoint[];
  /** 0 to 1 bacterial load carried at the start of this stroke */
  bacterialLoad: number;
  /** Whether the loop was sterilized cleanly before entering this quadrant */
  sterilizedBeforeQuadrant: boolean;
  /** Whether erratic/heavy gouging motion was detected during this stroke */
  gouged: boolean;
  /** Whether inoculum was actually present on the tool */
  hasInoculum: boolean;
}

export interface ColonySpeciesAppearance {
  id: string;
  speciesName: LocalizedText;
  fillColor: string;
  strokeColor: string;
  highlightColor: string;
  /** Optional dark central precipitate (e.g., black FeS / H2S center on XLD for Salmonella) */
  coreColor?: string;
  haloColor?: string;
  haloRadiusFactor?: number;
  morphology?: 'bacterial' | 'yeast-creamy' | 'mold-fuzzy';
  sizeMin: number;
  sizeMax: number;
}

export interface RenderedColony {
  x: number;
  y: number;
  radius: number;
  quadrant: QuadrantNumber;
  isolated: boolean;
  speciesIndex: number;
  appearance: ColonySpeciesAppearance;
  opacity: number;
}

export interface AsepticLog {
  loopSterilizations: number;
  sizzleIncidents: number;
  unsterileDips: number;
  gougeCount: number;
  swabDisposedProperly: boolean;
  tubeFlamedProperly: boolean;
  tubeNeckFlamedBefore?: boolean;
  tubeNeckFlamedAfter?: boolean;
  tubeRecapped?: boolean;
  masterLidContaminated?: boolean;
  targetLidClosed?: boolean;
  plateInvertedBeforeIncubation?: boolean;
  finalLoopSterilized?: boolean;
  disinfectedBench?: boolean;
  plateEdgeCooled: boolean;
  inoculumPicked: boolean;
  sterilizedBetweenQuadrants: Record<QuadrantNumber, boolean>;
}

export interface IncubationParams {
  temperatureC: number;
  durationHours: number;
  inverted: boolean;
}

export interface EvaluationMistake {
  code: string;
  severity: 'critical' | 'major' | 'minor';
  penalty: number;
  title: LocalizedText;
  whyItMatters: LocalizedText;
  correctStep: LocalizedText;
}

export interface EvaluationResult {
  passed: boolean;
  mode: MissionMode;
  passScore: number;
  overallScore: number;
  asepticScore: number;
  dilutionScore: number;
  mediaScore: number;
  isolatedColonyCount: number;
  totalColonyCount: number;
  colonies: RenderedColony[];
  outcomeCode:
    | 'success-isolated'
    | 'fail-overcrowded'
    | 'fail-no-inoculum'
    | 'fail-incinerated'
    | 'fail-inhibited-medium'
    | 'fail-non-differential-medium'
    | 'fail-wrong-temp'
    | 'fail-incomplete-quadrants';
  headline: LocalizedText;
  diagnosis: LocalizedText;
  mistakes: EvaluationMistake[];
  feedbackItems: Array<{
    type: 'success' | 'warning' | 'error';
    text: LocalizedText;
  }>;
  xpEarned: number;
}

export interface ScorchMark {
  id: string;
  /** Normalized Petri coordinates -1..1 */
  x: number;
  y: number;
  radius: number;
}

export type WorkflowEventType =
  | 'placedPlate'
  | 'discardedPlate'
  | 'ignitedBurner'
  | 'flamedLoop'
  | 'finalFlamedLoop'
  | 'loopParkedSterile'
  | 'cooledLoop'
  | 'cooledOnEdge'
  | 'uncappedTube'
  | 'flamedTubeNeckBefore'
  | 'flamedTubeNeckAfter'
  | 'recappedTube'
  | 'dippedTSB'
  | 'pickedSlantGrowth'
  | 'sizzleSlant'
  | 'openedMasterLid'
  | 'masterLidOnBench'
  | 'closedMasterLid'
  | 'pickedColony'
  | 'swabbedQ1'
  | 'disposedSwab'
  | 'sizzleTSB'
  | 'sizzleMasterPlate'
  | 'scorchedAgar'
  | 'unsterileDip'
  | 'openedTargetLid'
  | 'closedTargetLid'
  | 'invertedPlate'
  | 'incubatedUpright'
  | 'streakedQ1'
  | 'streakedQ2'
  | 'streakedQ3'
  | 'streakedQ4'
  | 'disinfectedBench'
  | 'incubatedPlate';

export interface WorkflowEvent {
  type: WorkflowEventType;
  t: number;
  detail?: string;
}

export interface SteamParticle {
  id: string;
  x: number;
  y: number;
  kind: 'steam' | 'spark';
}

export interface PlayerProgress {
  completedMissionIds: string[];
  bestScores: Record<string, number>;
  totalXp: number;
}

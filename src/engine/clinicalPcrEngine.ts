import {
  DNA_LADDER_BP,
  getMolecularCase,
  type MolecularCaseId,
  type PcrClinicalDecisionId,
  type PcrLabVerdictId,
  type VacutainerTubeType,
} from '../data/molecularCases';
import type { LocalizedText } from '../types/lab';
import type { LabMode } from '../types/labDiagnostics';

export type ClinicalPcrSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';
export type PcrScene1Stage = 'phlebotomy' | 'extraction';
export type PcrTubeId = 'ntc' | 'pc' | 'pt';
export type GelWellId = 'ladder' | 'ntc' | 'pc' | 'pt';
export type ElectrodeSocket = 'top' | 'bottom' | null;

export type PcrTipState =
  | 'none'
  | 'clean'
  | 'buffy'
  | 'lysis'
  | 'ethanol'
  | 'elution'
  | 'dna-drop'
  | 'master-mix'
  | 'taq'
  | 'h2o'
  | 'pc-dna'
  | 'pt-dna'
  | 'gel-ladder'
  | 'gel-ntc'
  | 'gel-pc'
  | 'gel-pt';

export interface PcrTubeState {
  masterMixAdded: boolean;
  taqAdded: boolean;
  templateAdded: boolean;
  templateSource: 'h2o' | 'pc-dna' | 'pt-dna' | null;
  contaminatedByPositive: boolean;
}

export interface GelWellState {
  loaded: boolean;
  source: GelWellId | null;
}

export interface MicroUvReadings {
  a260: number;
  a280: number;
  concNgUl: number;
  purityRatio: number;
}

export interface GelBandSpec {
  bp: number;
  intensity: 'strong' | 'weak' | 'ghost' | 'smear';
  isControl?: boolean;
  isNonSpecific?: boolean;
}

export interface GelLaneResult {
  bands: GelBandSpec[];
  smeared: boolean;
  migratedBackward: boolean;
}

export interface ClinicalPcrState {
  mode: LabMode;
  caseId: MolecularCaseId;
  scene: ClinicalPcrSceneId;
  scene1Stage: PcrScene1Stage;

  // Scene 1A: Phlebotomy
  barcodeVerified: boolean;
  tourniquetApplied: boolean;
  tourniquetSeconds: number;
  tourniquetRemoved: boolean;
  tourniquetExceeded60s: boolean;
  alcoholWiped: boolean;
  selectedTube: VacutainerTubeType | null;
  needleInserted: boolean;
  needleInsertedWithoutAlcohol: boolean;
  tubeFillPct: number;
  gauzeApplied: boolean;
  inversionCount: number; // target 8 gentle inversions for EDTA
  vigorousShakeCount: number;
  hemolyzed: boolean;

  // Scene 1B: DNA Spin Column Extraction & Micro-UV
  buffyLoaded: boolean;
  lysisAdded: boolean;
  ethanolAdded: boolean;
  columnSpun: boolean;
  elutionAdded: boolean;
  dnaEluted: boolean;
  microUvLoaded: boolean;
  microUvMeasured: boolean;
  extractionSpinPct: number;
  extractionSpinning: boolean;
  extractionBalanceLoaded: boolean;
  unbalancedExtractionSpin: boolean;
  skippedEthanolWash: boolean;

  // Scene 2: Ice-Block PCR Setup & Thermal Cycler
  tipState: PcrTipState;
  tipsUsedCount: number;
  reusedTipEvents: number;
  pcrTubes: Record<PcrTubeId, PcrTubeState>;
  stripInCycler: boolean;
  cyclerLidClosed: boolean;
  annealingTempC: number; // 42..72, optimal 58
  cyclerRunning: boolean;
  currentCycle: number; // 0..35
  cyclerComplete: boolean;

  // Scene 3: Agarose Gel Electrophoresis & UV Transilluminator
  combRemoved: boolean;
  gelWells: Record<GelWellId, GelWellState>;
  blackPlugSocket: ElectrodeSocket; // Should be 'top' (near wells)
  redPlugSocket: ElectrodeSocket;   // Should be 'bottom' (Run to Red)
  electrophoresisRunning: boolean;
  electrophoresisProgressPct: number; // 0..100
  electrophoresisComplete: boolean;
  gelOnUv: boolean;
  uvShieldClosed: boolean;
  rulerBp: number; // 100..1000 interactive ruler readout

  // Scene 4: Purity Math, Band Sizing, Dual Decision & Submission
  enteredPurity: string;
  enteredTargetBp: string;
  labVerdictChoice: PcrLabVerdictId | null;
  clinicalActionChoice: PcrClinicalDecisionId | null;
  submitted: boolean;

  violations: string[];
}

export const REQUIRED_EDTA_INVERSIONS = 8;
export const OPTIMAL_ANNEALING_C = 58;
export const ANNEALING_HIGH_FAIL_C = 65;
export const ANNEALING_LOW_FAIL_C = 50;
export const PURITY_TOLERANCE = 0.08;
export const BAND_BP_TOLERANCE = 25;

function createEmptyPcrTube(): PcrTubeState {
  return {
    masterMixAdded: false,
    taqAdded: false,
    templateAdded: false,
    templateSource: null,
    contaminatedByPositive: false,
  };
}

export function createInitialClinicalPcrState(
  mode: LabMode,
  caseId: MolecularCaseId
): ClinicalPcrState {
  return {
    mode,
    caseId,
    scene: 'scene1',
    scene1Stage: 'phlebotomy',

    barcodeVerified: false,
    tourniquetApplied: false,
    tourniquetSeconds: 0,
    tourniquetRemoved: false,
    tourniquetExceeded60s: false,
    alcoholWiped: false,
    selectedTube: null,
    needleInserted: false,
    needleInsertedWithoutAlcohol: false,
    tubeFillPct: 0,
    gauzeApplied: false,
    inversionCount: 0,
    vigorousShakeCount: 0,
    hemolyzed: false,

    buffyLoaded: false,
    lysisAdded: false,
    ethanolAdded: false,
    columnSpun: false,
    elutionAdded: false,
    dnaEluted: false,
    microUvLoaded: false,
    microUvMeasured: false,
    extractionSpinPct: 0,
    extractionSpinning: false,
    extractionBalanceLoaded: false,
    unbalancedExtractionSpin: false,
    skippedEthanolWash: false,

    tipState: 'none',
    tipsUsedCount: 0,
    reusedTipEvents: 0,
    pcrTubes: {
      ntc: createEmptyPcrTube(),
      pc: createEmptyPcrTube(),
      pt: createEmptyPcrTube(),
    },
    stripInCycler: false,
    cyclerLidClosed: false,
    annealingTempC: 54, // Starts slightly off so student dials it to 58 °C
    cyclerRunning: false,
    currentCycle: 0,
    cyclerComplete: false,

    combRemoved: false,
    gelWells: {
      ladder: { loaded: false, source: null },
      ntc: { loaded: false, source: null },
      pc: { loaded: false, source: null },
      pt: { loaded: false, source: null },
    },
    blackPlugSocket: null,
    redPlugSocket: null,
    electrophoresisRunning: false,
    electrophoresisProgressPct: 0,
    electrophoresisComplete: false,
    gelOnUv: false,
    uvShieldClosed: false,
    rulerBp: 385,

    enteredPurity: '',
    enteredTargetBp: '',
    labVerdictChoice: null,
    clinicalActionChoice: null,
    submitted: false,
    violations: [],
  };
}

/**
 * Logarithmic DNA fragment migration helper (0 = top well edge, 1 = bottom edge).
 * Shorter fragments (100 bp) migrate much faster than longer fragments (1000 bp).
 */
export function bpToMigrationFraction(bp: number): number {
  const clamped = Math.max(80, Math.min(1200, bp));
  const logMin = Math.log10(100);
  const logMax = Math.log10(1000);
  const norm = (logMax - Math.log10(clamped)) / (logMax - logMin); // 1000 -> 0, 100 -> 1
  return 0.12 + norm * 0.78;
}

export function migrationFractionToBp(fraction: number): number {
  const norm = Math.max(0, Math.min(1, (fraction - 0.12) / 0.78));
  const logMin = Math.log10(100);
  const logMax = Math.log10(1000);
  const bp = Math.pow(10, logMax - norm * (logMax - logMin));
  return Math.round(bp / 5) * 5;
}

export function computeMicroUvReadings(state: ClinicalPcrState): MicroUvReadings {
  if (state.selectedTube === 'sst-yellow') {
    return { a260: 0.08, a280: 0.06, concNgUl: 4.0, purityRatio: 1.33 };
  }
  const washMissing = state.skippedEthanolWash || !state.ethanolAdded;
  if (washMissing) {
    return { a260: 1.12, a280: 0.81, concNgUl: 56.0, purityRatio: 1.38 };
  }
  if (state.selectedTube === 'heparin-green') {
    // Heparin extracts DNA normally on Micro-UV, hiding Taq inhibition until Scene 3!
    return { a260: 1.18, a280: 0.64, concNgUl: 59.0, purityRatio: 1.84 };
  }
  return { a260: 1.24, a280: 0.67, concNgUl: 62.0, purityRatio: 1.85 };
}

export function arePcrMasterMixLoaded(state: ClinicalPcrState): boolean {
  return (['ntc', 'pc', 'pt'] as PcrTubeId[]).every(
    (id) => state.pcrTubes[id].masterMixAdded && state.pcrTubes[id].taqAdded
  );
}

export function arePcrTemplatesLoaded(state: ClinicalPcrState): boolean {
  return (['ntc', 'pc', 'pt'] as PcrTubeId[]).every(
    (id) => state.pcrTubes[id].templateAdded
  );
}

export function isElectrodePolarityReversed(state: ClinicalPcrState): boolean {
  return state.redPlugSocket === 'top' && state.blackPlugSocket === 'bottom';
}

export function isElectrodePolarityCorrect(state: ClinicalPcrState): boolean {
  return state.blackPlugSocket === 'top' && state.redPlugSocket === 'bottom';
}

export function computeGelSimulation(state: ClinicalPcrState): Record<GelWellId, GelLaneResult> {
  const c = getMolecularCase(state.caseId);
  const reversed = isElectrodePolarityReversed(state);
  const ladderLoaded = state.gelWells.ladder.loaded;
  const ntcLoaded = state.gelWells.ntc.loaded;
  const pcLoaded = state.gelWells.pc.loaded;
  const ptLoaded = state.gelWells.pt.loaded;

  const missingTaqAll =
    !state.pcrTubes.ntc.taqAdded &&
    !state.pcrTubes.pc.taqAdded &&
    !state.pcrTubes.pt.taqAdded;
  const highTempFail = state.annealingTempC > ANNEALING_HIGH_FAIL_C;
  const lowTempSmear = state.annealingTempC < ANNEALING_LOW_FAIL_C;
  const heparinPoisoned = state.selectedTube === 'heparin-green';
  const sstNoDna = state.selectedTube === 'sst-yellow';
  const proteinContam = state.skippedEthanolWash || !state.ethanolAdded;
  const ntcContaminated = state.pcrTubes.ntc.contaminatedByPositive;

  if (reversed) {
    return {
      ladder: { bands: [], smeared: false, migratedBackward: true },
      ntc: { bands: [], smeared: false, migratedBackward: true },
      pc: { bands: [], smeared: false, migratedBackward: true },
      pt: { bands: [], smeared: false, migratedBackward: true },
    };
  }

  // Ladder lane runs independently of Taq/templates
  const ladderBands: GelBandSpec[] = ladderLoaded
    ? DNA_LADDER_BP.map((bp) => ({
        bp,
        intensity: bp === 500 || bp === 250 ? 'strong' : 'weak',
        isControl: true,
      }))
    : [];

  // NTC lane
  const ntcBands: GelBandSpec[] = [];
  if (ntcLoaded && !missingTaqAll && !highTempFail && ntcContaminated) {
    ntcBands.push({ bp: c.pcr.targetBandBp, intensity: 'strong' });
    if (c.pcr.targetCode === 'BCR-ABL1') {
      ntcBands.push({ bp: c.pcr.internalControlBp, intensity: 'weak', isControl: true });
    }
  }

  // PC lane
  const pcBands: GelBandSpec[] = [];
  if (pcLoaded && !missingTaqAll && !highTempFail) {
    c.pcr.pcBandsBp.forEach((bp) => {
      pcBands.push({
        bp,
        intensity: lowTempSmear ? 'weak' : 'strong',
        isControl: bp === c.pcr.internalControlBp,
      });
    });
    if (lowTempSmear) {
      [140, 460, 620, 840].forEach((bp) =>
        pcBands.push({ bp, intensity: 'smear', isNonSpecific: true })
      );
    }
  }

  // Patient lane
  const ptBands: GelBandSpec[] = [];
  if (
    ptLoaded &&
    !missingTaqAll &&
    !highTempFail &&
    !heparinPoisoned &&
    !sstNoDna
  ) {
    c.pcr.cleanPatientBandsBp.forEach((bp) => {
      ptBands.push({
        bp,
        intensity: proteinContam || lowTempSmear ? 'weak' : 'strong',
        isControl: bp === c.pcr.internalControlBp,
      });
    });
    if (lowTempSmear) {
      [155, 440, 590, 810].forEach((bp) =>
        ptBands.push({ bp, intensity: 'smear', isNonSpecific: true })
      );
    }
  }

  return {
    ladder: { bands: ladderBands, smeared: false, migratedBackward: false },
    ntc: { bands: ntcBands, smeared: false, migratedBackward: false },
    pc: { bands: pcBands, smeared: lowTempSmear, migratedBackward: false },
    pt: { bands: ptBands, smeared: proteinContam || lowTempSmear, migratedBackward: false },
  };
}

export interface PcrAutopsyFinding {
  code: string;
  severity: 'critical' | 'warning';
  title: LocalizedText;
  whatHappened: LocalizedText;
  whyItMatters: LocalizedText;
  correctAction: LocalizedText;
}

export interface ClinicalPcrEvaluation {
  score: number;
  passed: boolean;
  microUv: MicroUvReadings;
  gel: Record<GelWellId, GelLaneResult>;
  runValid: boolean;
  wrongTubeHeparin: boolean;
  wrongTubeSst: boolean;
  proteinContaminated: boolean;
  ntcContaminated: boolean;
  annealingHighFail: boolean;
  annealingLowSmear: boolean;
  missingTaq: boolean;
  electrodesReversed: boolean;
  ladderSkipped: boolean;
  purityCorrect: boolean;
  targetBpCorrect: boolean;
  expectedLabVerdict: PcrLabVerdictId;
  expectedClinicalAction: PcrClinicalDecisionId;
  labVerdictCorrect: boolean;
  clinicalActionCorrect: boolean;
  autopsyFindings: PcrAutopsyFinding[];
}

export function evaluateClinicalPcr(state: ClinicalPcrState): ClinicalPcrEvaluation {
  const c = getMolecularCase(state.caseId);
  const microUv = computeMicroUvReadings(state);
  const gel = computeGelSimulation(state);

  const wrongTubeHeparin = state.selectedTube === 'heparin-green';
  const wrongTubeSst = state.selectedTube === 'sst-yellow';
  const proteinContaminated = state.skippedEthanolWash || !state.ethanolAdded;
  const ntcContaminated = state.pcrTubes.ntc.contaminatedByPositive;
  const annealingHighFail = state.annealingTempC > ANNEALING_HIGH_FAIL_C;
  const annealingLowSmear = state.annealingTempC < ANNEALING_LOW_FAIL_C;
  const missingTaq = !state.pcrTubes.pt.taqAdded || !state.pcrTubes.pc.taqAdded;
  const electrodesReversed = isElectrodePolarityReversed(state);
  const ladderSkipped = !state.gelWells.ladder.loaded;

  const runValid =
    !wrongTubeHeparin &&
    !wrongTubeSst &&
    !proteinContaminated &&
    !ntcContaminated &&
    !annealingHighFail &&
    !annealingLowSmear &&
    !missingTaq &&
    !electrodesReversed &&
    !ladderSkipped;

  const expectedLabVerdict: PcrLabVerdictId = runValid
    ? c.pcr.expectedVerdict
    : 'reject-rerun';
  const expectedClinicalAction: PcrClinicalDecisionId = runValid
    ? c.pcr.correctClinicalAction
    : 'defer-redraw-or-repeat';

  const parsedPurity = Number.parseFloat(state.enteredPurity.replace(',', '.'));
  const purityCorrect =
    Number.isFinite(parsedPurity) &&
    Math.abs(parsedPurity - microUv.purityRatio) <= PURITY_TOLERANCE;

  const parsedBp = Number.parseFloat(state.enteredTargetBp.replace(',', '.'));
  const targetBpCorrect = !runValid
    ? true // Don't penalize sizing when gel is legitimately empty/invalid
    : Number.isFinite(parsedBp) &&
      Math.abs(parsedBp - c.pcr.targetBandBp) <= BAND_BP_TOLERANCE;

  const labVerdictCorrect = state.labVerdictChoice === expectedLabVerdict;
  const clinicalActionCorrect =
    state.clinicalActionChoice === expectedClinicalAction;

  const findings: PcrAutopsyFinding[] = [];

  if (wrongTubeHeparin) {
    findings.push({
      code: 'heparin-inhibition',
      severity: 'critical',
      title: {
        ar: 'سحب أنبوب Heparin الأخضر — تثبيط كامل لإنزيم Taq',
        en: 'Green Heparin Tube Drawn — Complete Taq Inhibition',
      },
      whatHappened: {
        ar: 'ظهر تركيز DNA طبيعياً على قارئ Micro-UV لكن بقايا الهيبارين انتقلت مع الحمض النووي المستخلص.',
        en: 'Micro-UV showed normal DNA concentration, yet residual heparin co-eluted with the sample.',
      },
      whyItMatters: {
        ar: 'يرتبط الهيبارين بإنزيم Taq Polymerase ويعطّل التفاعل كلياً (اختفت حتى حزمة الشاهد الداخلي في مسار المريض).',
        en: 'Heparin binds Taq Polymerase and blocks PCR completely — even the internal control band vanished.',
      },
      correctAction: {
        ar: 'اسحب دائماً أنبوب EDTA البنفسجي لاستخلاص DNA وتفاعلات PCR.',
        en: 'Always draw a Purple EDTA tube for genomic DNA extraction and PCR.',
      },
    });
  }

  if (wrongTubeSst) {
    findings.push({
      code: 'sst-no-dna',
      severity: 'critical',
      title: {
        ar: 'سحب أنبوب SST الأصفر — نقص حاد في الحمض النووي',
        en: 'Yellow SST Tube Drawn — Negligible Genomic DNA',
      },
      whatHappened: {
        ar: 'احتُجزت خلايا الدم البيضاء داخل الجلطة في المصل فهبط التركيز إلى 4 ng/µL (A₂₆₀ = 0.08).',
        en: 'White blood cells remained trapped inside the clot, dropping yield to 4 ng/µL (A₂₆₀ = 0.08).',
      },
      whyItMatters: {
        ar: 'لا يكفي المصل لإجراء تضخيم PCR، مما أدى إلى فشل مسار المريض.',
        en: 'Clotted serum cannot supply enough template DNA for reliable PCR amplification.',
      },
      correctAction: {
        ar: 'استخدم أنبوب EDTA البنفسجي (وليس SST) لإعادة السحب والفحص.',
        en: 'Redraw in a Purple EDTA tube (reserve Yellow SST for ELISA/serology).',
      },
    });
  }

  if (proteinContaminated) {
    findings.push({
      code: 'protein-contamination',
      severity: 'warning',
      title: {
        ar: 'تلوّث بروتيني بسبب تجاوز غسيل الإيثانول البارد',
        en: 'Protein Contamination From Skipped Ethanol Wash',
      },
      whatHappened: {
        ar: 'انخفضت نسبة النقاء A₂₆₀/A₂₈₀ إلى 1.38 نتيجة بقاء بروتينات وأملاح في عمود الاستخلاص.',
        en: 'Purity ratio A₂₆₀/A₂₈₀ fell to 1.38 due to retained proteins and salts.',
      },
      whyItMatters: {
        ar: 'ضعفت شدة الحزم الجزيئية وظهر تشوّه خفيف (Smear) في مسار المريض.',
        en: 'Residual protein weakens PCR amplification and causes faint smearing.',
      },
      correctAction: {
        ar: 'أضف الإيثانول البارد لغسل العمود واستعادة نسبة نقاء نقية بين 1.80–2.00.',
        en: 'Complete the cold ethanol wash step to reach 1.80–2.00 purity.',
      },
    });
  }

  if (ntcContaminated) {
    findings.push({
      code: 'ntc-amplicon-carryover',
      severity: 'critical',
      title: {
        ar: 'تلوّث الشاهد السلبي (NTC) — نتيجة إيجابية كاذبة!',
        en: 'Negative Control (NTC) Contaminated — False-Positive Signal!',
      },
      whatHappened: {
        ar: 'أُعيد استخدام طرف ملوّث بعينة موجبة أو PC داخل أنبوب NTC المخصّص للماء الخالي من النوكلياز.',
        en: 'A tip carrying PC or positive DNA entered the NTC tube.',
      },
      whyItMatters: {
        ar: 'ظهور أي حزمة مضيئة في مسار NTC يُبطل صلاحية التشغيل المخبري بالكامل.',
        en: 'Any glowing band in the NTC lane invalidates the entire clinical PCR run.',
      },
      correctAction: {
        ar: 'بدّل الطرف المعقّم وتخلّص منه في سلة النفايات قبل كل عملية نقل.',
        en: 'Eject and mount a fresh sterile tip between every sample and reagent.',
      },
    });
  }

  if (annealingHighFail) {
    findings.push({
      code: 'annealing-too-high',
      severity: 'critical',
      title: {
        ar: `درجة حرارة الالتحام مرتفعة جداً (${state.annealingTempC} °C)`,
        en: `Annealing Temperature Too High (${state.annealingTempC} °C)`,
      },
      whatHappened: {
        ar: 'تجاوزت حرارة الالتحام قدرة البادئات (Primers) على الارتباط بالحمض النووي.',
        en: 'Temperature exceeded primer melting affinity, preventing hybridization.',
      },
      whyItMatters: {
        ar: 'لم يظهر أي تضخيم في مسار PC أو مسار المريض.',
        en: 'Zero amplification occurred in both PC and patient lanes.',
      },
      correctAction: {
        ar: 'اضبط قرص المبرمج الحراري عند الدرجة المثلى 58 °C.',
        en: 'Dial the thermal cycler annealing stage to optimal 58 °C.',
      },
    });
  }

  if (annealingLowSmear) {
    findings.push({
      code: 'annealing-too-low',
      severity: 'critical',
      title: {
        ar: `درجة حرارة الالتحام منخفضة جداً (${state.annealingTempC} °C)`,
        en: `Annealing Temperature Too Low (${state.annealingTempC} °C)`,
      },
      whatHappened: {
        ar: 'ارتبطت البادئات عشوائياً بمواقع غير مستهدفة على الحمض النووي.',
        en: 'Primers bound non-specifically to off-target genomic loci.',
      },
      whyItMatters: {
        ar: 'ظهرت حزم فوضوية متعددة وتشوّه واضح (Smear) عبر PC والمريض.',
        en: 'Non-specific chaotic smear bands obscured true target sizing.',
      },
      correctAction: {
        ar: 'ارفع حرارة الالتحام إلى 58 °C لضمان دقة الترابط.',
        en: 'Raise annealing temperature to 58 °C for specific binding.',
      },
    });
  }

  if (missingTaq) {
    findings.push({
      code: 'missing-taq',
      severity: 'critical',
      title: {
        ar: 'نسيان إضافة إنزيم Taq Polymerase',
        en: 'Missing Taq Polymerase Enzyme',
      },
      whatHappened: {
        ar: 'لم يُضَف إنزيم البلمرة الحراري لأنابيب التفاعل.',
        en: 'Taq Polymerase was omitted from PCR reaction tubes.',
      },
      whyItMatters: {
        ar: 'لا يمكن بناء أشرطة DNA جديدة بدون إنزيم Taq فاختفت جميع الحزم.',
        en: 'No DNA extension occurs without Taq; all PCR lanes came out blank.',
      },
      correctAction: {
        ar: 'أضف Master Mix متبوعاً بإنزيم Taq Polymerase لجميع الأنابيب الثلاثة.',
        en: 'Dispense Master Mix and Taq Polymerase into NTC, PC, and Pt.',
      },
    });
  }

  if (electrodesReversed) {
    findings.push({
      code: 'reversed-electrodes',
      severity: 'critical',
      title: {
        ar: 'عكس قطبية الأقطاب الكهربائية (الأحمر + قرب الآبار)',
        en: 'Reversed Electrode Polarity (Red + Near Wells)',
      },
      whatHappened: {
        ar: 'وُصل القابس الأحمر (+) في الأعلى قرب الآبار والأسود (−) في الأسفل.',
        en: 'The Red (+) anode was plugged near the wells instead of the far end.',
      },
      whyItMatters: {
        ar: 'لأن شحنة DNA سالبة، هاجرت العينات عكسياً إلى الخلف خارج الهلام وظهر الهلام فارغاً تحت UV.',
        en: 'Negatively charged DNA migrated backward off the gel top, leaving the UV view blank.',
      },
      correctAction: {
        ar: 'تذكّر قاعدة Run to Red: الأسود (−) قرب الآبار والأحمر (+) في الطرف البعيد.',
        en: 'Follow "Run to Red": Black (−) at the well end, Red (+) at the far end.',
      },
    });
  }

  if (ladderSkipped) {
    findings.push({
      code: 'ladder-skipped',
      severity: 'warning',
      title: {
        ar: 'نسيان تحميل مسطّرة DNA (DNA Ladder)',
        en: 'DNA Ladder Omitted From Lane L',
      },
      whatHappened: {
        ar: 'تُرك بئر المسطّرة (L) فارغاً أثناء تحميل الهلام.',
        en: 'Lane L was left unloaded during gel electrophoresis.',
      },
      whyItMatters: {
        ar: 'لا يمكن تحديد أحجام الحزم بوحدة bp بدقة مرجعية دون Ladder.',
        en: 'Fragment sizes (bp) cannot be verified accurately without a size standard.',
      },
      correctAction: {
        ar: 'حمّل دائماً 100–1000 bp DNA Ladder في البئر الأول (L).',
        en: 'Always load the 100–1000 bp DNA Ladder into Lane L.',
      },
    });
  }

  let score = 100;
  if (wrongTubeHeparin || wrongTubeSst) score -= 24;
  if (proteinContaminated) score -= 12;
  if (ntcContaminated) score -= 24;
  if (annealingHighFail || annealingLowSmear) score -= 20;
  if (missingTaq) score -= 24;
  if (electrodesReversed) score -= 22;
  if (ladderSkipped) score -= 10;
  if (state.unbalancedExtractionSpin) score -= 6;
  if (state.tourniquetExceeded60s) score -= 5;
  if (!purityCorrect) score -= 10;
  if (!targetBpCorrect) score -= 10;
  if (!labVerdictCorrect) score -= 15;
  if (!clinicalActionCorrect) score -= 15;
  score = Math.max(0, Math.min(100, Math.round(score)));

  const passed = score >= 65 && labVerdictCorrect && clinicalActionCorrect;

  return {
    score,
    passed,
    microUv,
    gel,
    runValid,
    wrongTubeHeparin,
    wrongTubeSst,
    proteinContaminated,
    ntcContaminated,
    annealingHighFail,
    annealingLowSmear,
    missingTaq,
    electrodesReversed,
    ladderSkipped,
    purityCorrect,
    targetBpCorrect,
    expectedLabVerdict,
    expectedClinicalAction,
    labVerdictCorrect,
    clinicalActionCorrect,
    autopsyFindings: findings,
  };
}

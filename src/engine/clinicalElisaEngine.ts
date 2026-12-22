import {
  getMolecularCase,
  type ClinicalDecisionId,
  type LabQualityVerdictId,
  type MolecularCaseId,
  type VacutainerTubeType,
} from '../data/molecularCases';
import type { LocalizedText } from '../types/lab';
import type { LabMode } from '../types/labDiagnostics';

export type ClinicalElisaSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';

export type ElisaWellId = 'blank' | 'nc' | 'pc' | 'pt1' | 'pt2';

export type PipetteTipState =
  | 'none'
  | 'clean'
  | 'nc'
  | 'pc'
  | 'patient'
  | 'conjugate'
  | 'tmb'
  | 'stop';

export type ElisaAssayPhase =
  | 'sample-loading'
  | 'incubate-1'
  | 'wash-1'
  | 'conjugate'
  | 'incubate-2'
  | 'wash-2'
  | 'tmb'
  | 'stop'
  | 'read'
  | 'done';

export type SerumQualityStatus =
  | 'pending'
  | 'normal'
  | 'hemolyzed'
  | 'plasma-interference'
  | 'clotted-incomplete';

export interface ElisaWellState {
  id: ElisaWellId;
  sampleAdded: boolean;
  sampleSource: 'blank' | 'nc' | 'pc' | 'patient' | null;
  contaminatedByPositive: boolean;
  contaminatedByNc: boolean;
  washCount1: number; // 0..3
  conjugateAdded: boolean;
  washCount2: number; // 0..3
  tmbAdded: boolean;
  stopAdded: boolean;
}

export interface MeasuredOdSet {
  blank: number;
  nc: number;
  pc: number;
  pt1: number;
  pt2: number;
}

export interface ClinicalElisaState {
  mode: LabMode;
  caseId: MolecularCaseId;
  scene: ClinicalElisaSceneId;

  // Scene 1: Patient ID & Phlebotomy
  barcodeVerified: boolean;
  tourniquetApplied: boolean;
  tourniquetSeconds: number;
  tourniquetRemoved: boolean;
  tourniquetExceeded60s: boolean;
  tourniquetLeftOnDuringDraw: boolean;
  alcoholWiped: boolean;
  selectedTube: VacutainerTubeType | null;
  needleInserted: boolean;
  needleInsertedWithoutAlcohol: boolean;
  needleRemoved: boolean;
  tubeFillPct: number; // 0..100
  gauzeApplied: boolean;
  inversionCount: number; // 0..5 gentle inversions
  vigorousShakeCount: number;
  hemolyzed: boolean;

  // Scene 2: Clotting & Centrifugation
  tubeOnClotRack: boolean;
  clotProgressPct: number; // 0..100
  sampleLoadedInRotor: boolean;
  balanceLoadedInRotor: boolean;
  rotorLidClosed: boolean;
  centrifugeRunning: boolean;
  centrifugeProgressPct: number; // 0..100
  centrifugeUnbalanced: boolean;
  serumSeparated: boolean;

  // Scene 3: 96-Well ELISA Execution
  tipState: PipetteTipState;
  tipsUsedCount: number;
  reusedTipEvents: number;
  crossContaminationLogged: boolean;
  wells: Record<ElisaWellId, ElisaWellState>;
  plateInIncubator: boolean;
  incubation1Pct: number; // 0..100
  incubation1Done: boolean;
  incubation2Pct: number; // 0..100
  incubation2Done: boolean;
  plateInReader: boolean;
  readComplete: boolean;
  skippedStopSolution: boolean;
  measuredOd: MeasuredOdSet | null;

  // Scene 4: Calculation, Dual Decision & Submission
  enteredSco: string;
  labVerdictChoice: LabQualityVerdictId | null;
  clinicalActionChoice: ClinicalDecisionId | null;
  submitted: boolean;

  // Event log for autopsy diagnostics (no raw IDs shown to users)
  violations: string[];
}

export const WELL_ORDER: readonly ElisaWellId[] = ['blank', 'nc', 'pc', 'pt1', 'pt2'];
export const REQUIRED_WASH_PASSES = 3;
export const REQUIRED_INVERSIONS = 3;
export const MAX_TOURNIQUET_SAFE_SECONDS = 60;
export const ELISA_QC_NC_MAX_OD = 0.20;
export const ELISA_QC_PC_MIN_OD = 1.00;
export const ELISA_SCO_TOLERANCE = 0.15;

function createEmptyWell(id: ElisaWellId): ElisaWellState {
  return {
    id,
    sampleAdded: false,
    sampleSource: null,
    contaminatedByPositive: false,
    contaminatedByNc: false,
    washCount1: 0,
    conjugateAdded: false,
    washCount2: 0,
    tmbAdded: false,
    stopAdded: false,
  };
}

export function createInitialClinicalElisaState(
  mode: LabMode,
  caseId: MolecularCaseId
): ClinicalElisaState {
  return {
    mode,
    caseId,
    scene: 'scene1',
    barcodeVerified: false,
    tourniquetApplied: false,
    tourniquetSeconds: 0,
    tourniquetRemoved: false,
    tourniquetExceeded60s: false,
    tourniquetLeftOnDuringDraw: false,
    alcoholWiped: false,
    selectedTube: null,
    needleInserted: false,
    needleInsertedWithoutAlcohol: false,
    needleRemoved: false,
    tubeFillPct: 0,
    gauzeApplied: false,
    inversionCount: 0,
    vigorousShakeCount: 0,
    hemolyzed: false,

    tubeOnClotRack: false,
    clotProgressPct: 0,
    sampleLoadedInRotor: false,
    balanceLoadedInRotor: false,
    rotorLidClosed: false,
    centrifugeRunning: false,
    centrifugeProgressPct: 0,
    centrifugeUnbalanced: false,
    serumSeparated: false,

    tipState: 'none',
    tipsUsedCount: 0,
    reusedTipEvents: 0,
    crossContaminationLogged: false,
    wells: {
      blank: createEmptyWell('blank'),
      nc: createEmptyWell('nc'),
      pc: createEmptyWell('pc'),
      pt1: createEmptyWell('pt1'),
      pt2: createEmptyWell('pt2'),
    },
    plateInIncubator: false,
    incubation1Pct: 0,
    incubation1Done: false,
    incubation2Pct: 0,
    incubation2Done: false,
    plateInReader: false,
    readComplete: false,
    skippedStopSolution: false,
    measuredOd: null,

    enteredSco: '',
    labVerdictChoice: null,
    clinicalActionChoice: null,
    submitted: false,
    violations: [],
  };
}

export function getSerumQualityStatus(state: ClinicalElisaState): SerumQualityStatus {
  if (!state.serumSeparated) return 'pending';
  if (state.hemolyzed) return 'hemolyzed';
  if (state.selectedTube && state.selectedTube !== 'sst-yellow') {
    return 'plasma-interference';
  }
  if (state.clotProgressPct < 80) {
    return 'clotted-incomplete';
  }
  return 'normal';
}

export function areSamplesLoaded(state: ClinicalElisaState): boolean {
  return (
    state.wells.nc.sampleAdded &&
    state.wells.pc.sampleAdded &&
    state.wells.pt1.sampleAdded &&
    state.wells.pt2.sampleAdded
  );
}

export function isWash1Complete(state: ClinicalElisaState): boolean {
  return (['nc', 'pc', 'pt1', 'pt2'] as ElisaWellId[]).every(
    (id) => state.wells[id].washCount1 >= REQUIRED_WASH_PASSES
  );
}

export function isConjugateComplete(state: ClinicalElisaState): boolean {
  return (['nc', 'pc', 'pt1', 'pt2'] as ElisaWellId[]).every(
    (id) => state.wells[id].conjugateAdded
  );
}

export function isWash2Complete(state: ClinicalElisaState): boolean {
  return (['nc', 'pc', 'pt1', 'pt2'] as ElisaWellId[]).every(
    (id) => state.wells[id].washCount2 >= REQUIRED_WASH_PASSES
  );
}

export function isTmbComplete(state: ClinicalElisaState): boolean {
  return (['nc', 'pc', 'pt1', 'pt2'] as ElisaWellId[]).every(
    (id) => state.wells[id].tmbAdded
  );
}

export function isStopComplete(state: ClinicalElisaState): boolean {
  return (['nc', 'pc', 'pt1', 'pt2'] as ElisaWellId[]).every(
    (id) => state.wells[id].stopAdded
  );
}

export function getElisaAssayPhase(state: ClinicalElisaState): ElisaAssayPhase {
  if (state.readComplete) return 'done';
  if (!areSamplesLoaded(state)) return 'sample-loading';
  if (!state.incubation1Done) return 'incubate-1';
  if (!isWash1Complete(state)) return 'wash-1';
  if (!isConjugateComplete(state)) return 'conjugate';
  if (!state.incubation2Done) return 'incubate-2';
  if (!isWash2Complete(state)) return 'wash-2';
  if (!isTmbComplete(state)) return 'tmb';
  if (!isStopComplete(state) && !state.plateInReader) return 'stop';
  return 'read';
}

export function getWellDisplayColor(
  well: ElisaWellState,
  phase: ElisaAssayPhase,
  hemolyzedSerum: boolean
): string {
  if (well.stopAdded && well.tmbAdded) {
    if (well.id === 'blank') return 'rgba(226,232,240,0.45)';
    const isPositiveColor =
      well.id === 'pc' ||
      well.contaminatedByPositive ||
      ((well.id === 'pt1' || well.id === 'pt2') && hemolyzedSerum);
    if (well.id === 'nc' && !well.contaminatedByPositive) {
      return 'rgba(254,249,195,0.45)';
    }
    return isPositiveColor ? '#EAB308' : '#FDE047';
  }
  if (well.tmbAdded) {
    if (well.id === 'blank') return 'rgba(219,234,254,0.35)';
    if (well.id === 'nc' && !well.contaminatedByPositive) {
      return 'rgba(191,219,254,0.55)';
    }
    return '#2563EB';
  }
  if (well.conjugateAdded) {
    return 'rgba(251,191,36,0.35)';
  }
  if (well.sampleAdded) {
    if ((well.id === 'pt1' || well.id === 'pt2') && hemolyzedSerum) {
      return 'rgba(244,63,94,0.55)';
    }
    if (well.id === 'nc' || well.id === 'blank') {
      return 'rgba(226,232,240,0.6)';
    }
    return 'rgba(253,230,138,0.65)';
  }
  if (phase === 'read' && well.tmbAdded && !well.stopAdded) return '#2563EB';
  return 'rgba(241,245,249,0.55)';
}

function addViolation(violations: string[], code: string): string[] {
  return violations.includes(code) ? violations : [...violations, code];
}

export function applyDispenseToWell(
  state: ClinicalElisaState,
  targetWell: ElisaWellId,
  reagent: 'nc' | 'pc' | 'patient' | 'conjugate' | 'tmb' | 'stop'
): ClinicalElisaState {
  const prevWell = state.wells[targetWell];
  let violations = state.violations;
  let crossContaminationLogged = state.crossContaminationLogged;
  let reusedTipEvents = state.reusedTipEvents;

  const isSampleReagent = reagent === 'nc' || reagent === 'pc' || reagent === 'patient';
  const nextWell: ElisaWellState = { ...prevWell };

  if (isSampleReagent) {
    // Detect cross-contamination if a tip from PC or a positive patient sample enters NC or blank
    const caseData = getMolecularCase(state.caseId);
    const patientIsPositive = caseData.elisa.cleanExpectedVerdict === 'valid-positive';

    if (
      (reagent === 'pc' || (reagent === 'patient' && patientIsPositive)) &&
      (targetWell === 'nc' || targetWell === 'blank')
    ) {
      nextWell.contaminatedByPositive = true;
      crossContaminationLogged = true;
      reusedTipEvents += 1;
      violations = addViolation(violations, 'nc-cross-contamination');
    }

    nextWell.sampleAdded = true;
    nextWell.sampleSource = reagent;
  } else if (reagent === 'conjugate') {
    nextWell.conjugateAdded = true;
  } else if (reagent === 'tmb') {
    nextWell.tmbAdded = true;
  } else if (reagent === 'stop') {
    nextWell.stopAdded = true;
  }

  return {
    ...state,
    reusedTipEvents,
    crossContaminationLogged,
    violations,
    wells: {
      ...state.wells,
      [targetWell]: nextWell,
    },
  };
}

export function computeElisaOdReadings(state: ClinicalElisaState): MeasuredOdSet {
  const spec = getMolecularCase(state.caseId).elisa;

  const minWash1 = Math.min(
    state.wells.nc.washCount1,
    state.wells.pc.washCount1,
    state.wells.pt1.washCount1,
    state.wells.pt2.washCount1
  );
  const minWash2 = Math.min(
    state.wells.nc.washCount2,
    state.wells.pc.washCount2,
    state.wells.pt1.washCount2,
    state.wells.pt2.washCount2
  );
  const missedWashCount = Math.max(
    REQUIRED_WASH_PASSES - minWash1,
    REQUIRED_WASH_PASSES - minWash2
  );

  // Incomplete wash → unbound HRP background up to +0.55 OD₄₅₀
  const washBackground =
    missedWashCount >= 3
      ? 0.55
      : missedWashCount === 2
        ? 0.40
        : missedWashCount === 1
          ? 0.24
          : 0;

  // Hemolysis → hemoglobin spectral interference (+0.42 OD₄₅₀)
  const hemolysisOffset = state.hemolyzed ? 0.42 : 0;

  // Tourniquet > 60 s → mild hemoconcentration (+0.12 OD₄₅₀)
  const tourniquetOffset = state.tourniquetExceeded60s ? 0.12 : 0;

  // Wrong tube matrix effect
  const tubeOffset =
    state.selectedTube === 'heparin-green'
      ? 0.34
      : state.selectedTube === 'edta-purple'
        ? -0.28
        : 0;

  // Cross-contamination into NC via reused PC/positive tip → NC jumps to ≈0.92
  const ncContaminated =
    state.wells.nc.contaminatedByPositive || state.crossContaminationLogged;

  // Stop solution check
  const stopComplete = isStopComplete(state);
  const stopMultiplier = stopComplete ? 1.0 : 0.42;

  const rawBlank = spec.blankBaselineOd + (washBackground > 0 ? washBackground * 0.12 : 0);
  const rawNc = ncContaminated
    ? Math.max(0.92, spec.ncBaselineOd + washBackground)
    : spec.ncBaselineOd + washBackground;
  const rawPc = Math.min(2.65, spec.pcBaselineOd + washBackground * 0.65);

  const rawPtBase = Math.max(
    0.04,
    spec.cleanPatientOd + hemolysisOffset + tourniquetOffset + tubeOffset + washBackground
  );
  const rawPt1 = Math.min(2.65, rawPtBase);
  const rawPt2 = Math.min(
    2.65,
    Math.max(0.04, rawPtBase + spec.cleanPatientOdDuplicateOffset)
  );

  const r = (val: number) => Number((val * stopMultiplier).toFixed(2));

  return {
    blank: r(rawBlank),
    nc: r(rawNc),
    pc: r(rawPc),
    pt1: r(rawPt1),
    pt2: r(rawPt2),
  };
}

export interface AutopsyFinding {
  code: string;
  severity: 'critical' | 'warning' | 'info';
  title: LocalizedText;
  whatHappened: LocalizedText;
  whyItMatters: LocalizedText;
  correctAction: LocalizedText;
}

export interface ClinicalElisaEvaluation {
  score: number;
  passed: boolean;
  qcValid: boolean;
  preanalyticalOk: boolean;
  wrongTube: boolean;
  washIncomplete: boolean;
  ncContaminated: boolean;
  stopSkipped: boolean;
  patientMeanOd: number;
  computedSco: number;
  estimatedTshValue: number | null;
  expectedLabVerdict: LabQualityVerdictId;
  expectedClinicalAction: ClinicalDecisionId;
  scoEnteredCorrect: boolean;
  labVerdictCorrect: boolean;
  clinicalActionCorrect: boolean;
  autopsyFindings: AutopsyFinding[];
}

export function evaluateClinicalElisa(state: ClinicalElisaState): ClinicalElisaEvaluation {
  const caseData = getMolecularCase(state.caseId);
  const spec = caseData.elisa;
  const od = state.measuredOd ?? computeElisaOdReadings(state);

  const wrongTube = state.selectedTube !== 'sst-yellow';
  const minWash1 = Math.min(
    state.wells.nc.washCount1,
    state.wells.pc.washCount1,
    state.wells.pt1.washCount1,
    state.wells.pt2.washCount1
  );
  const minWash2 = Math.min(
    state.wells.nc.washCount2,
    state.wells.pc.washCount2,
    state.wells.pt1.washCount2,
    state.wells.pt2.washCount2
  );
  const washIncomplete =
    minWash1 < REQUIRED_WASH_PASSES || minWash2 < REQUIRED_WASH_PASSES;
  const ncContaminated =
    state.wells.nc.contaminatedByPositive ||
    state.crossContaminationLogged ||
    od.nc > ELISA_QC_NC_MAX_OD;
  const stopSkipped = state.skippedStopSolution || !isStopComplete(state);
  const pcLow = od.pc < ELISA_QC_PC_MIN_OD;

  const qcValid = !ncContaminated && !washIncomplete && !stopSkipped && !pcLow;
  const preanalyticalOk = !state.hemolyzed && !wrongTube;

  const patientMeanOd = Number(((od.pt1 + od.pt2) / 2).toFixed(2));
  const computedSco = Number((patientMeanOd / spec.cutoffOd).toFixed(2));

  // For quantitative TSH case, scale cleanNumericValue cleanly around cleanPatientOd
  const estimatedTshValue =
    spec.cleanNumericValue != null
      ? Number(
          Math.max(
            0.2,
            (patientMeanOd / spec.cleanPatientOd) * spec.cleanNumericValue
          ).toFixed(1)
        )
      : null;

  // Determine the scientifically valid Lab Quality Verdict given the actual run state
  let expectedLabVerdict: LabQualityVerdictId;
  if (!preanalyticalOk) {
    expectedLabVerdict = 'reject-preanalytical-redraw';
  } else if (!qcValid) {
    expectedLabVerdict = 'invalid-qc-repeat';
  } else {
    expectedLabVerdict = computedSco >= 1.0 ? 'valid-positive' : 'valid-negative';
  }

  const parsedSco = Number.parseFloat(state.enteredSco.replace(',', '.'));
  const scoEnteredCorrect =
    Number.isFinite(parsedSco) &&
    Math.abs(parsedSco - computedSco) <= ELISA_SCO_TOLERANCE;

  const labVerdictCorrect = state.labVerdictChoice === expectedLabVerdict;
  const clinicalActionCorrect =
    state.clinicalActionChoice === spec.correctClinicalAction;

  // Build autopsy findings
  const findings: AutopsyFinding[] = [];

  if (state.tourniquetExceeded60s) {
    findings.push({
      code: 'tourniquet-time',
      severity: 'warning',
      title: {
        ar: 'بقاء الرباط الضاغط أكثر من 60 ثانية',
        en: 'Tourniquet Applied Over 60 Seconds',
      },
      whatHappened: {
        ar: 'أدّى تأخير فك الرباط الضاغط إلى ركود وريدي موضعي وتركّز طفيف للمصل.',
        en: 'Delayed tourniquet release caused venous stasis and mild hemoconcentration.',
      },
      whyItMatters: {
        ar: 'يرفع قراءة البروتينات والهرمونات والمؤشرات المناعية بنحو ‎+0.12 OD₄₅₀‎.',
        en: 'Slightly elevates serum analytes and absorbance (+0.12 OD₄₅₀ bias).',
      },
      correctAction: {
        ar: 'فكّ الرباط الضاغط فور بدء تدفق الدم وقبل تجاوز 60 ثانية.',
        en: 'Release the tourniquet as soon as blood flows, always within 60 seconds.',
      },
    });
  }

  if (state.needleInsertedWithoutAlcohol) {
    findings.push({
      code: 'no-alcohol',
      severity: 'warning',
      title: {
        ar: 'سحب الدم دون تطهير بالكحول 70%',
        en: 'Venipuncture Without 70% Alcohol Antisepsis',
      },
      whatHappened: {
        ar: 'أُدخلت الإبرة قبل مسح موضع الوريد بمسحة الكحول المعقّمة.',
        en: 'The needle entered the vein prior to 70% isopropyl alcohol cleansing.',
      },
      whyItMatters: {
        ar: 'يزيد خطر التلوّث الجرثومي للموقع وتغيّر جودة العينة.',
        en: 'Increases risk of skin flora contamination and patient infection.',
      },
      correctAction: {
        ar: 'امسح الجلد بالكحول 70% دائرياً واتركه يجف تماماً قبل الوخز.',
        en: 'Swab concentrically with 70% alcohol and allow to air-dry before puncture.',
      },
    });
  }

  if (wrongTube) {
    findings.push({
      code: 'wrong-tube',
      severity: 'critical',
      title: {
        ar: 'اختيار أنبوب دم غير مناسب لفحص ELISA',
        en: 'Wrong Vacutainer Tube Selected for ELISA',
      },
      whatHappened: {
        ar: 'استُخدم أنبوب مضاد تجلّط بدلاً من الأنبوب الأصفر SST المخصّص للمصل.',
        en: 'An anticoagulant tube was drawn instead of the yellow SST serum tube.',
      },
      whyItMatters: {
        ar: 'EDTA يسحب أيونات المعادن الضرورية للإنزيمات ويُخفض الإشارة، بينما Heparin قد يُدخل تداخلاً مصفوفياً إيجابياً كاذباً.',
        en: 'EDTA chelates divalent cations depressing enzyme signal; Heparin adds plasma matrix bias.',
      },
      correctAction: {
        ar: 'اسحب أنبوب أصفر SST لمقايسات المصل (وأنبوب EDTA للـ PCR وأخضر Heparin للـ Karyotyping).',
        en: 'Use Yellow SST for ELISA serum (reserve Purple EDTA for PCR & Green Heparin for Karyotyping).',
      },
    });
  }

  if (state.hemolyzed) {
    findings.push({
      code: 'hemolysis',
      severity: 'critical',
      title: {
        ar: 'انحلال دموي (Hemolysis) بسبب الرجّ العنيف',
        en: 'Sample Hemolysis From Vigorous Shaking',
      },
      whatHappened: {
        ar: 'تسبّب الرجّ العنيف للأنبوب في تكسّر كريات الدم الحمراء وتلوّن المصل بالوردي.',
        en: 'Aggressive shaking lysed red blood cells, tinting the serum pink-red.',
      },
      whyItMatters: {
        ar: 'يحرّر الهيموغلوبين والإنزيمات الداخلية مما يرفع الامتصاصية بنحو ‎+0.42 OD₄₅₀‎ ويُنتج إيجابية كاذبة.',
        en: 'Free hemoglobin and peroxidases elevate absorbance by +0.42 OD₄₅₀ (false-positive bias).',
      },
      correctAction: {
        ar: 'اقلب الأنبوب بلطف ‎3–5‎ مرات فقط دون رجّ، وارفض العينة المنحلّة وأعد السحب.',
        en: 'Invert gently 3–5 times only; reject visibly hemolyzed serum and redraw.',
      },
    });
  }

  if (state.centrifugeUnbalanced) {
    findings.push({
      code: 'unbalanced-rotor',
      severity: 'warning',
      title: {
        ar: 'تشغيل جهاز الطرد المركزي دون موازنة مقابلة',
        en: 'Unbalanced Centrifuge Rotor Operation',
      },
      whatHappened: {
        ar: 'دار الدوّار دون وضع أنبوب موازنة بالماء في التجويف المقابل.',
        en: 'The rotor ran without a water counterbalance tube placed opposite the sample.',
      },
      whyItMatters: {
        ar: 'يسبب اهتزازاً خطراً وقد يكسر الأنبوب الزجاجي ويفسد الفصل.',
        en: 'Causes dangerous vibration, rotor wear, and risk of sample tube breakage.',
      },
      correctAction: {
        ar: 'ضع دائماً أنبوب موازنة مساوياً في الحجم في الجهة المقابلة تماماً.',
        en: 'Always place an equal-volume counterbalance tube directly opposite.',
      },
    });
  }

  if (ncContaminated) {
    findings.push({
      code: 'nc-contamination',
      severity: 'critical',
      title: {
        ar: 'تلوّث الضابط السلبي (NC) بسبب إعادة استخدام الطرف',
        en: 'Negative Control (NC) Cross-Contamination',
      },
      whatHappened: {
        ar: 'انتقلت كمية دقيقة من الضابط الإيجابي أو عينة إيجابية إلى بئر NC بسبب عدم تغيير الـ Tip.',
        en: 'Carryover from a reused positive tip contaminated the NC well.',
      },
      whyItMatters: {
        ar: 'ارتفع ‎OD₄₅₀‎ للضابط السلبي إلى نحو ‎' + od.nc.toFixed(2) + '‎ (فوق حد ‎0.20‎)، مما يُبطل صلاحية اللوحة كاملة.',
        en: `NC OD₄₅₀ jumped to ${od.nc.toFixed(2)} (exceeding 0.20 limit), invalidating the entire plate.`,
      },
      correctAction: {
        ar: 'تخلّص من الـ Tip في سلة النفايات وركّب طرفاً نظيفاً جديداً لكل بئر وكاشف.',
        en: 'Eject into waste and mount a fresh sterile tip between every well and reagent.',
      },
    });
  }

  if (washIncomplete) {
    findings.push({
      code: 'wash-incomplete',
      severity: 'critical',
      title: {
        ar: 'غسيل غير مكتمل لصفيحة ELISA',
        en: 'Incomplete Plate Washing (< 3 Cycles)',
      },
      whatHappened: {
        ar: 'أُجريت أقل من 3 دورات غسيل كاملة بمحلول PBST قبل الكاشف التالي أو TMB.',
        en: 'Fewer than 3 complete PBST wash cycles were performed between binding steps.',
      },
      whyItMatters: {
        ar: 'بقي إنزيم HRP غير المرتبط في الآبار مما أضاف خلفية لونية عالية تصل إلى ‎+0.55 OD₄₅₀‎.',
        en: 'Unbound HRP conjugate remained in wells, adding up to +0.55 OD₄₅₀ background noise.',
      },
      correctAction: {
        ar: 'نفّذ 3 تمريرات غسيل كاملة بمشط الغسيل بعد العينة وبعد إضافة HRP-Conjugate.',
        en: 'Perform 3 full wash passes after both the sample and HRP-Conjugate incubations.',
      },
    });
  }

  if (stopSkipped) {
    findings.push({
      code: 'stop-skipped',
      severity: 'critical',
      title: {
        ar: 'قراءة الصفيحة دون إضافة محلول الإيقاف H₂SO₄',
        en: 'Plate Read Without H₂SO₄ Stop Solution',
      },
      whatHappened: {
        ar: 'أُدخلت الصفيحة للقارئ والآبار لا تزال زرقاء قبل تثبيت التفاعل بحمض الكبريتيك.',
        en: 'The plate entered the reader while wells remained blue prior to acid stop.',
      },
      whyItMatters: {
        ar: 'يمتص اللون الأزرق ضعيفاً عند طول الموجة ‎450 nm‎ مما خفّض الامتصاصية بنحو ‎58%‎ (×0.42).',
        en: 'Blue TMB absorbs poorly at 450 nm, depressing measured OD₄₅₀ by ~58% (×0.42).',
      },
      correctAction: {
        ar: 'أضف حمض H₂SO₄ لتحويل اللون من الأزرق إلى الأصفر المستقر قبل قراءة OD₄₅₀.',
        en: 'Dispense H₂SO₄ stop solution to shift blue to stable yellow before reading OD₄₅₀.',
      },
    });
  }

  // Scoring breakdown (100 total)
  let score = 100;
  if (wrongTube) score -= 22;
  if (state.hemolyzed) score -= 20;
  if (ncContaminated) score -= 22;
  if (washIncomplete) score -= 18;
  if (stopSkipped) score -= 18;
  if (state.tourniquetExceeded60s) score -= 6;
  if (state.needleInsertedWithoutAlcohol) score -= 6;
  if (state.centrifugeUnbalanced) score -= 8;
  if (!scoEnteredCorrect) score -= 10;
  if (!labVerdictCorrect) score -= 15;
  if (!clinicalActionCorrect) score -= 15;
  score = Math.max(0, Math.min(100, Math.round(score)));

  // Pass requires solid technical score OR accurate rejection when faults were made, plus correct decisions
  const passed =
    score >= 70 && labVerdictCorrect && clinicalActionCorrect;

  return {
    score,
    passed,
    qcValid,
    preanalyticalOk,
    wrongTube,
    washIncomplete,
    ncContaminated,
    stopSkipped,
    patientMeanOd,
    computedSco,
    estimatedTshValue,
    expectedLabVerdict,
    expectedClinicalAction: spec.correctClinicalAction,
    scoEnteredCorrect,
    labVerdictCorrect,
    clinicalActionCorrect,
    autopsyFindings: findings,
  };
}

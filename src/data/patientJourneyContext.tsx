import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  getMolecularCase,
  type ClinicalDecisionId,
  type DecisionOption,
  type IscnFormulaOptionId,
  type KaryotypeClinicalDecisionId,
  type KaryotypeLabVerdictId,
  type LabQualityVerdictId,
  type MolecularCaseId,
  type PcrClinicalDecisionId,
  type PcrLabVerdictId,
} from './molecularCases';
import type { LocalizedText } from '../types/lab';
import type { LabMode } from '../types/labDiagnostics';

export type JourneyTubeType = 'yellow-sst' | 'green-heparin' | 'purple-edta';
export type JourneyRoomId = 'elisa' | 'pcr' | 'karyotype';
export type JourneyStageId = 'intake' | JourneyRoomId | 'report';

export interface InjectedTubeState {
  tubeType: JourneyTubeType;
  hemolyzed: boolean;
  clsiOrderOk: boolean;
}

export interface ElisaRoomResult {
  score: number;
  passed: boolean;
  tubeUsed: JourneyTubeType;
  odBlank: number;
  odNc: number;
  odPc: number;
  odPtMean: number;
  scoRatio: number;
  verdict: LabQualityVerdictId | null;
  clinicalDecision: ClinicalDecisionId | null;
  errors: string[];
}

export interface PcrRoomResult {
  score: number;
  passed: boolean;
  tubeUsed: JourneyTubeType;
  purityRatio: number;
  concNgUl: number;
  patientBandsBp: number[];
  verdict: PcrLabVerdictId | null;
  clinicalDecision: PcrClinicalDecisionId | null;
  errors: string[];
}

export interface KaryotypeRoomResult {
  score: number;
  passed: boolean;
  tubeUsed: JourneyTubeType;
  mitoticIndexPct: number;
  chromosomeCount: number;
  iscn: IscnFormulaOptionId | null;
  verdict: KaryotypeLabVerdictId | null;
  clinicalDecision: KaryotypeClinicalDecisionId | null;
  errors: string[];
}

export type IntegratedClinicalDecisionId =
  | 'cml-tki-with-hbv-prophylaxis'
  | 'down-trisomy21-endo-counseling'
  | 'healthy-reassure-archive'
  | 'reject-redraw-affected-tube';

export const EXPECTED_CLSI_ORDER: readonly JourneyTubeType[] = [
  'yellow-sst',
  'green-heparin',
  'purple-edta',
];

export const ROOM_REQUIRED_TUBE: Readonly<Record<JourneyRoomId, JourneyTubeType>> = {
  elisa: 'yellow-sst',
  pcr: 'purple-edta',
  karyotype: 'green-heparin',
};

export const INTEGRATED_DECISION_OPTIONS: readonly DecisionOption<IntegratedClinicalDecisionId>[] = [
  {
    id: 'cml-tki-with-hbv-prophylaxis',
    label: {
      ar: 'تأكيد CML بـ BCR-ABL1 و t(9;22) + بدء وقاية فيروس الكبد B (HBsAg+) قبل علاج TKI',
      en: 'Confirm CML (BCR-ABL1 / t(9;22)) & Initiate Antiviral Prophylaxis for HBsAg+ Before TKI',
    },
    description: {
      ar: 'دمج نتائج ELISA (HBsAg+) و RT-PCR وصبغي فيلادلفيا لحماية الكبد قبل Imatinib',
      en: 'Integrates HBsAg+ ELISA, BCR-ABL1 PCR, and Philadelphia t(9;22) karyotype prior to TKI',
    },
  },
  {
    id: 'down-trisomy21-endo-counseling',
    label: {
      ar: 'تأكيد متلازمة داون (D21S11 / 47,XX,+21) + إحالة للغدد الصماء لعلاج ارتفاع TSH',
      en: 'Confirm Trisomy 21 (D21S11 / 47,XX,+21) & Refer to Pediatric Endocrinology for Elevated TSH',
    },
    description: {
      ar: 'ربط ارتفاع هرمون TSH بالتثلث الثلاثي D21S11 ومخطط 47,XX,+21 مع استشارة وراثية',
      en: 'Links elevated TSH ELISA, tri-allelic D21S11 PCR, and 47,XX,+21 karyotype with counseling',
    },
  },
  {
    id: 'healthy-reassure-archive',
    label: {
      ar: 'فحص سليم بالكامل (HBsAg سلبي، BCR-ABL1 سلبي، 46,XY) — طمأنة المريض وأرشفة الملف',
      en: 'All Modalities Normal (HBsAg−, BCR-ABL1−, 46,XY) — Reassure Patient & Archive File',
    },
    description: {
      ar: 'العينات مطابقة للـ CLSI وجميع الاختبارات الثلاثة ضمن الطبيعي',
      en: 'CLSI-compliant draw and all three diagnostic assays within normal reference limits',
    },
  },
  {
    id: 'reject-redraw-affected-tube',
    label: {
      ar: 'رفض العينة المتأثرة وإعادة السحب بالترتيب الصحيح CLSI (أو الأنبوب المطابق للغرفة)',
      en: 'Reject Affected Specimen & Redraw Using Correct CLSI Order / Matching Tube',
    },
    description: {
      ar: 'وجود خطأ في ترتيب CLSI، أو انحلال دموي، أو تبديل أنبوب إحدى الغرف الثلاث',
      en: 'Triggered by CLSI carryover violation, hemolysis, or wrong tube assigned to a room',
    },
  },
];

export interface PatientJourneyState {
  mode: LabMode;
  caseId: MolecularCaseId;
  stage: JourneyStageId;

  // Stage 0: Single CLSI 3-Tube Phlebotomy
  tourniquetApplied: boolean;
  tourniquetRemoved: boolean;
  tourniquetSeconds: number;
  alcoholWiped: boolean;
  needleInserted: boolean;
  gauzeApplied: boolean;
  drawSequence: JourneyTubeType[];
  drawnFillPct: Record<JourneyTubeType, number>;
  inversionCounts: Record<JourneyTubeType, number>;
  hemolyzedByTube: Record<JourneyTubeType, boolean>;
  unmixedByTube?: Record<JourneyTubeType, boolean>;
  clsiOrderOk: boolean;
  tubeAssignments: Record<JourneyRoomId, JourneyTubeType>;

  // Room Results
  elisaResult: ElisaRoomResult | null;
  pcrResult: PcrRoomResult | null;
  karyotypeResult: KaryotypeRoomResult | null;

  // Final Integrated Decision
  selectedIntegratedDecision: IntegratedClinicalDecisionId | null;
  submitted: boolean;
}

export function evaluateClsiDrawOrder(sequence: readonly JourneyTubeType[]): {
  ok: boolean;
  reason: LocalizedText | null;
} {
  if (sequence.length === 0) return { ok: true, reason: null };

  const edtaIdx = sequence.indexOf('purple-edta');
  const sstIdx = sequence.indexOf('yellow-sst');
  const hepIdx = sequence.indexOf('green-heparin');

  if (edtaIdx !== -1 && ((sstIdx !== -1 && edtaIdx < sstIdx) || (hepIdx !== -1 && edtaIdx < hepIdx))) {
    return {
      ok: false,
      reason: {
        ar: 'سُحب أنبوب EDTA البنفسجي قبل SST أو Heparin — تلوّث متبادل بـ K⁺/EDTA يُفسد المصل والزراعة!',
        en: 'Purple EDTA was drawn before SST/Heparin — K₂-EDTA carryover compromises downstream serum & culture!',
      },
    };
  }

  if (hepIdx !== -1 && sstIdx !== -1 && hepIdx < sstIdx) {
    return {
      ok: false,
      reason: {
        ar: 'سُحب أنبوب Heparin قبل SST — يجب سحب الأصفر SST أولاً وفق ترتيب CLSI.',
        en: 'Green Heparin was drawn before Yellow SST — CLSI requires SST first.',
      },
    };
  }

  return { ok: true, reason: null };
}

export function createInitialJourneyState(
  mode: LabMode,
  caseId: MolecularCaseId
): PatientJourneyState {
  return {
    mode,
    caseId,
    stage: 'intake',
    tourniquetApplied: false,
    tourniquetRemoved: false,
    tourniquetSeconds: 0,
    alcoholWiped: false,
    needleInserted: false,
    gauzeApplied: false,
    drawSequence: [],
    drawnFillPct: {
      'yellow-sst': 0,
      'green-heparin': 0,
      'purple-edta': 0,
    },
    inversionCounts: {
      'yellow-sst': 0,
      'green-heparin': 0,
      'purple-edta': 0,
    },
    hemolyzedByTube: {
      'yellow-sst': false,
      'green-heparin': false,
      'purple-edta': false,
    },
    unmixedByTube: {
      'yellow-sst': false,
      'green-heparin': false,
      'purple-edta': false,
    },
    clsiOrderOk: true,
    tubeAssignments: {
      elisa: 'yellow-sst',
      pcr: 'purple-edta',
      karyotype: 'green-heparin',
    },
    elisaResult: null,
    pcrResult: null,
    karyotypeResult: null,
    selectedIntegratedDecision: null,
    submitted: false,
  };
}

export function getInjectedTubeForRoom(
  state: PatientJourneyState,
  room: JourneyRoomId
): InjectedTubeState {
  const tubeType = state.tubeAssignments[room];
  return {
    tubeType,
    hemolyzed: state.hemolyzedByTube[tubeType],
    clsiOrderOk: state.clsiOrderOk,
  };
}

export function getRoomTubeAudit(state: PatientJourneyState): Record<
  JourneyRoomId,
  { assigned: JourneyTubeType; required: JourneyTubeType; correctTube: boolean; hemolyzed: boolean }
> {
  return {
    elisa: {
      assigned: state.tubeAssignments.elisa,
      required: ROOM_REQUIRED_TUBE.elisa,
      correctTube: state.tubeAssignments.elisa === ROOM_REQUIRED_TUBE.elisa,
      hemolyzed: state.hemolyzedByTube[state.tubeAssignments.elisa],
    },
    pcr: {
      assigned: state.tubeAssignments.pcr,
      required: ROOM_REQUIRED_TUBE.pcr,
      correctTube: state.tubeAssignments.pcr === ROOM_REQUIRED_TUBE.pcr,
      hemolyzed: state.hemolyzedByTube[state.tubeAssignments.pcr],
    },
    karyotype: {
      assigned: state.tubeAssignments.karyotype,
      required: ROOM_REQUIRED_TUBE.karyotype,
      correctTube: state.tubeAssignments.karyotype === ROOM_REQUIRED_TUBE.karyotype,
      hemolyzed: state.hemolyzedByTube[state.tubeAssignments.karyotype],
    },
  };
}

export function hasPreAnalyticalDefect(state: PatientJourneyState): boolean {
  const audit = getRoomTubeAudit(state);
  return (
    !state.clsiOrderOk ||
    !audit.elisa.correctTube ||
    !audit.pcr.correctTube ||
    !audit.karyotype.correctTube ||
    audit.elisa.hemolyzed ||
    audit.pcr.hemolyzed ||
    audit.karyotype.hemolyzed
  );
}

export function getExpectedIntegratedDecision(
  state: PatientJourneyState
): IntegratedClinicalDecisionId {
  if (hasPreAnalyticalDefect(state)) {
    return 'reject-redraw-affected-tube';
  }
  if (state.caseId === 'cml-hbsag') return 'cml-tki-with-hbv-prophylaxis';
  if (state.caseId === 'down-tsh') return 'down-trisomy21-endo-counseling';
  return 'healthy-reassure-archive';
}

export interface IntegratedJourneyEvaluation {
  score: number;
  passed: boolean;
  clsiOrderOk: boolean;
  hasDefect: boolean;
  expectedDecision: IntegratedClinicalDecisionId;
  decisionOk: boolean;
  tubeAudit: ReturnType<typeof getRoomTubeAudit>;
  findings: Array<{
    severity: 'critical' | 'warning';
    title: LocalizedText;
    detail: LocalizedText;
  }>;
}

export function evaluateIntegratedJourney(
  state: PatientJourneyState
): IntegratedJourneyEvaluation {
  const tubeAudit = getRoomTubeAudit(state);
  const hasDefect = hasPreAnalyticalDefect(state);
  const expectedDecision = getExpectedIntegratedDecision(state);
  const decisionOk = state.selectedIntegratedDecision === expectedDecision;
  const findings: IntegratedJourneyEvaluation['findings'] = [];

  const clsiCheck = evaluateClsiDrawOrder(state.drawSequence);
  if (!state.clsiOrderOk || !clsiCheck.ok) {
    findings.push({
      severity: 'critical',
      title: {
        ar: 'مخالفة ترتيب السحب CLSI',
        en: 'CLSI Order-of-Draw Violation',
      },
      detail: clsiCheck.reason ?? {
        ar: 'يجب السحب بالترتيب: الأصفر SST → الأخضر Heparin → البنفسجي EDTA.',
        en: 'Required CLSI order: Yellow SST → Green Sodium Heparin → Purple EDTA.',
      },
    });
  }

  (['elisa', 'pcr', 'karyotype'] as const).forEach((room) => {
    const entry = tubeAudit[room];
    if (!entry.correctTube) {
      findings.push({
        severity: 'critical',
        title: {
          ar: `أنبوب خاطئ لغرفة ${room.toUpperCase()}`,
          en: `Wrong Tube Assigned to ${room.toUpperCase()}`,
        },
        detail: {
          ar: `استُخدم ${entry.assigned} بدلاً من ${entry.required}.`,
          en: `Assigned ${entry.assigned} instead of required ${entry.required}.`,
        },
      });
    }
    if (entry.hemolyzed) {
      findings.push({
        severity: 'critical',
        title: {
          ar: `انحلال دموي في أنبوب ${room.toUpperCase()}`,
          en: `Hemolyzed Specimen in ${room.toUpperCase()}`,
        },
        detail: {
          ar: 'الرجّ العنيف يكسّر كريات الدم الحمراء ويشوّه قراءات التحليل.',
          en: 'Vigorous shaking ruptured RBCs and compromised downstream analytical accuracy.',
        },
      });
    }
    if (state.unmixedByTube?.[entry.assigned]) {
      findings.push({
        severity: 'warning',
        title: {
          ar: `نقل أنبوب غير مقلوب لغرفة ${room.toUpperCase()}`,
          en: `Unmixed Tube Routed to ${room.toUpperCase()}`,
        },
        detail: {
          ar: 'عدم قلب الأنبوب بلطف يسبّب تجلطات دقيقة (Microclots) أو عدم تجانس المضافات.',
          en: 'Routing a tube before complete gentle inversion risks microclots or uneven additive mixing.',
        },
      });
    }
  });

  if (!decisionOk) {
    const c = getMolecularCase(state.caseId);
    findings.push({
      severity: 'critical',
      title: {
        ar: 'القرار السريري الموحّد غير مطابق للحالة',
        en: 'Integrated Clinical Decision Mismatch',
      },
      detail: {
        ar: `للحالة (${c.patientName.ar}): راجع سلامة العينات ونتائج الفحوصات الثلاثة معاً قبل القرار.`,
        en: `For ${c.patientName.en}: integrate pre-analytical QC and all three room findings before selecting the clinical action.`,
      },
    });
  }

  const completedScores = [
    state.elisaResult?.score ?? 0,
    state.pcrResult?.score ?? 0,
    state.karyotypeResult?.score ?? 0,
  ];
  const roomsAvg = (completedScores[0] + completedScores[1] + completedScores[2]) / 3;
  const preAnalyticalScore = state.clsiOrderOk ? (hasDefect ? 10 : 20) : 0;
  const decisionScore = decisionOk ? 25 : 0;
  const rawScore = roomsAvg * 0.55 + preAnalyticalScore + decisionScore;
  const score = Math.round(Math.max(0, Math.min(100, rawScore)));
  const passed = decisionOk && score >= 70;

  return {
    score,
    passed,
    clsiOrderOk: state.clsiOrderOk,
    hasDefect,
    expectedDecision,
    decisionOk,
    tubeAudit,
    findings,
  };
}

interface PatientJourneyContextValue {
  journey: PatientJourneyState;
  setJourney: React.Dispatch<React.SetStateAction<PatientJourneyState>>;
}

const PatientJourneyContext = createContext<PatientJourneyContextValue | null>(null);

export const PatientJourneyProvider: React.FC<{
  initialState: PatientJourneyState;
  children: React.ReactNode;
}> = ({ initialState, children }) => {
  const [journey, setJourney] = useState<PatientJourneyState>(initialState);
  const value = useMemo(() => ({ journey, setJourney }), [journey]);
  return (
    <PatientJourneyContext.Provider value={value}>
      {children}
    </PatientJourneyContext.Provider>
  );
};

export function usePatientJourney(): PatientJourneyContextValue {
  const ctx = useContext(PatientJourneyContext);
  if (!ctx) throw new Error('usePatientJourney must be used within PatientJourneyProvider');
  return ctx;
}

export function usePatientJourneyOptional(): PatientJourneyContextValue | null {
  return useContext(PatientJourneyContext);
}

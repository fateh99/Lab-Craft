import type {
  AutopsySynthesisDiagnosis,
  AutopsySynthesisRow,
  LabMistakeEntry,
  LabRunMode,
} from '../types/labDiagnostics';
import { createMistakeEntryFromCode } from './labMistakeCatalog';

export function appendUniqueMistake(
  list: LabMistakeEntry[],
  entry: LabMistakeEntry
): LabMistakeEntry[] {
  if (list.some((item) => item.code === entry.code)) {
    return list;
  }
  return [...list, entry];
}

export function shouldShowGuidedAlert(mode: LabRunMode): boolean {
  return mode === 'guided';
}

export function buildAutopsyFromRow(
  row: AutopsySynthesisRow,
  standardCode?: string
): LabMistakeEntry {
  const stdLabel = standardCode ? ` (${standardCode})` : '';
  return {
    id: `row-autopsy-${row.id}`,
    code: `spec-mismatch-${row.id}`,
    severity: 'critical',
    whatWentWrong: {
      ar: `النتيجة في «${row.parameter}» كانت (${row.yours}) بدلاً من القيمة المطابقة للمعيار (${row.target}).`,
      en: `For "${row.parameter}", recorded result was (${row.yours}) instead of the compendial target (${row.target}).`,
    },
    whyThisHappened: {
      ar: `انحراف هذه القراءة أو القرار عن النطاق المعتمد${stdLabel} يغيّر تقييم المطابقة المخبرية أو صلاحية الشواهد القياسية.`,
      en: `Deviation from the validated acceptance range${stdLabel} compromises analytical accuracy, control validity, or batch release compliance.`,
    },
    whatIsCorrect: {
      ar: `يجب أن يطابق «${row.parameter}» المعيار المعتمد (${row.target}) وفق خطوات التشغيل في LabPad.`,
      en: `Verify "${row.parameter}" meets the compendial requirement (${row.target}) using the equation and limits in LabPad.`,
    },
  };
}

export function buildAutopsyFromDiagnosis(
  diag: AutopsySynthesisDiagnosis,
  index: number
): LabMistakeEntry {
  const label = diag.title?.trim() || `#${index + 1}`;
  const isDed = /^-\d+%$|^خصم\s+\d+%$/.test(label);
  return {
    id: `diag-autopsy-${diag.id}`,
    code: diag.id,
    severity: diag.severity === 'error' ? 'critical' : 'major',
    whatWentWrong: {
      ar: isDed ? `مخالفة مخبرية (${label}): ${diag.body}` : `${label}: ${diag.body}`,
      en: isDed ? `Procedural / QC deduction (${label}): ${diag.body}` : `${label}: ${diag.body}`,
    },
    whyThisHappened: {
      ar: 'تراكم الانحرافات الإجرائية أو الحسابية عن المنهج القياسي يؤدي إلى تشوّه القراءات المخبرية وفشل التحقق من الجودة.',
      en: 'Procedural or analytical deviations from the standard method skew quantitative measurements and invalidate QC acceptance criteria.',
    },
    whatIsCorrect: {
      ar: 'راجع تسلسل الخطوات في تبويب «المهام المطلوبة» والحدود القياسية في «النظرية والمعايير» داخل LabPad ثم أعد التنفيذ بدقة.',
      en: 'Follow the exact step sequence in LabPad Missions and verify all acceptance thresholds in the Theory tab before final submission.',
    },
  };
}

/**
 * Merges explicitly logged procedural mistakes, lab-supplied autopsy entries,
 * and failed comparison rows/diagnoses into one deduplicated, ordered 3-part
 * Post-Lab Autopsy list. Returns `[]` when execution is flawless and passed.
 */
export function mergePostLabAutopsy(params: {
  loggedMistakes?: LabMistakeEntry[];
  explicitEntries?: LabMistakeEntry[];
  rows?: AutopsySynthesisRow[];
  diagnoses?: AutopsySynthesisDiagnosis[];
  passed: boolean;
  standardCode?: string;
}): LabMistakeEntry[] {
  const {
    loggedMistakes = [],
    explicitEntries = [],
    rows = [],
    diagnoses = [],
    passed,
    standardCode,
  } = params;

  let merged: LabMistakeEntry[] = [];

  for (const item of explicitEntries) {
    merged = appendUniqueMistake(merged, item);
  }
  for (const item of loggedMistakes) {
    merged = appendUniqueMistake(merged, item);
  }

  for (const row of rows) {
    if (!row.inSpec) {
      merged = appendUniqueMistake(merged, buildAutopsyFromRow(row, standardCode));
    }
  }

  // Only synthesize from error diagnoses if no explicit/logged mistakes already explain them
  const errorDiagnoses = diagnoses.filter((d) => d.severity === 'error');
  if (merged.length === 0 && errorDiagnoses.length > 0) {
    errorDiagnoses.forEach((diag, idx) => {
      // Skip pure summary blurbs if passed === true; when failed, include structured reason
      if (!passed || diag.id !== 'scenario-summary') {
        const mapped = createMistakeEntryFromCode(diag.id, {
          whatWentWrong: {
            ar: diag.title ? `${diag.title}: ${diag.body}` : diag.body,
            en: diag.title ? `${diag.title}: ${diag.body}` : diag.body,
          },
        });
        const isGenericFallback =
          mapped.whatIsCorrect.en.startsWith('Follow the ordered SOP steps');
        const resolved = isGenericFallback
          ? buildAutopsyFromDiagnosis(diag, idx)
          : mapped;
        merged = appendUniqueMistake(merged, resolved);
      }
    });
  }

  if (!passed && merged.length === 0) {
    merged = [createMistakeEntryFromCode('wrong-submission-verdict')];
  }

  return merged;
}

/**
 * Computes Realistic-Mode physical carryover effects on BOD5 Scenario readings
 * so mistakes committed silently during Scene 1 & Scene 2 visibly distort
 * Day-5 DO5 readings and BOD5 results in Scene 3!
 */
export function applyBod5RealisticConsequences<
  T extends {
    blankDo1: number;
    blankDo5: number;
    sampleDo1: number;
    sampleDo5: number;
    dilutionFraction: number;
  },
>(scenario: T, mistakes: string[]): {
  blankDo1: number;
  blankDo5: number;
  sampleDo1: number;
  sampleDo5: number;
} {
  let blankDo1 = scenario.blankDo1;
  let blankDo5 = scenario.blankDo5;
  let sampleDo1 = scenario.sampleDo1;
  let sampleDo5 = scenario.sampleDo5;

  if (mistakes.includes('sample-in-blank')) {
    // Organic matter leaked into Blank: severe blank depletion (> 0.20 mg/L)
    blankDo5 = Math.max(4.8, Number((blankDo1 - 1.9).toFixed(2)));
  }
  if (
    mistakes.includes('skipped-ph-check') ||
    mistakes.includes('skipped-ph-neutralization')
  ) {
    // Un-neutralized pH inhibits aerobic bacteria -> reduced sample depletion
    sampleDo5 = Math.min(sampleDo1 - 0.8, Number((sampleDo5 + 2.4).toFixed(2)));
  }
  if (
    mistakes.includes('air-bubble-trapped') ||
    mistakes.includes('incubated-without-water-seal') ||
    mistakes.includes('dial-without-dark-door')
  ) {
    // Atmospheric O2 ingress or algal photosynthesis adds spurious oxygen
    sampleDo5 = Math.min(sampleDo1 - 0.4, Number((sampleDo5 + 1.8).toFixed(2)));
  }

  return {
    blankDo1: Number(blankDo1.toFixed(1)),
    blankDo5: Number(blankDo5.toFixed(1)),
    sampleDo1: Number(sampleDo1.toFixed(1)),
    sampleDo5: Number(sampleDo5.toFixed(1)),
  };
}

import {
  MitosisPhaseId,
  MitosisSpecimenId,
  getMitosisSpecimen,
} from '../data/mitosisSpecimens';
import { MicroscopeState, ObjectivePower } from './microscopeEngine';
import { LocalizedText } from '../types/lab';

export type RootCutZone = 'none' | 'apical-meristem' | 'elongation-zone';
export type SquashQuality = 'none' | 'under' | 'optimal' | 'crushed';

export interface MitosisSlidePrepState {
  specimenId: MitosisSpecimenId;
  // Plant root tip workflow
  cutZone: RootCutZone;
  cutMm: number | null;
  hclApplied: boolean;
  // Animal blastula workflow
  sectionMounted: boolean;
  // Shared staining & mounting steps
  rinsed: boolean;
  stainApplied: boolean;
  coverslipPlaced: boolean;
  coverslipAngleOk: boolean;
  // Plant squash gauge
  squashPressurePct: number;
  squashQuality: SquashQuality;
}

export interface MitosisCellItem {
  id: string;
  /** Normalized field coordinates (-0.88 .. +0.88) */
  x: number;
  y: number;
  truePhase: MitosisPhaseId;
  rotation: number;
  scale: number;
  /** Offset factor used when HCl hydrolysis was skipped (overlapping clumps) */
  clumpShiftX: number;
  clumpShiftY: number;
  /** True when excessive squash pressure ruptured this cell */
  ruptured: boolean;
}

export interface MitosisAirBubble {
  x: number;
  y: number;
  radius: number;
}

export interface MitosisTagSummary {
  totalTagged: number;
  correctCount: number;
  incorrectCount: number;
  countsByPhase: Record<MitosisPhaseId, number>;
  mitoticCount: number;
  mitoticIndexPct: number;
  phasesCoveredCount: number;
  missingPhases: MitosisPhaseId[];
}

export interface MitosisDiagnosisItem {
  severity: 'ok' | 'warn' | 'error';
  title: LocalizedText;
  detail: LocalizedText;
}

export interface MitosisEvaluationReport {
  overallScore: number;
  prepScore: number;
  identificationAccuracy: number;
  microscopeScore: number;
  passed: boolean;
  mitoticIndexPct: number;
  fieldMitoticIndexPct: number;
  totalTagged: number;
  correctTagged: number;
  phasesCoveredCount: number;
  diagnoses: MitosisDiagnosisItem[];
}

export const MITOSIS_OBJECTIVES: ObjectivePower[] = [4, 10, 40];

export const OPTIMAL_FOCUS_BY_OBJECTIVE: Record<ObjectivePower, number> = {
  4: 34,
  10: 52,
  40: 68,
  100: 76,
};

export function createInitialMitosisPrep(
  specimenId: MitosisSpecimenId = 'onion-root'
): MitosisSlidePrepState {
  return {
    specimenId,
    cutZone: 'none',
    cutMm: null,
    hclApplied: false,
    sectionMounted: false,
    rinsed: false,
    stainApplied: false,
    coverslipPlaced: false,
    coverslipAngleOk: true,
    squashPressurePct: 0,
    squashQuality: 'none',
  };
}

export function createInitialMitosisMicroscopeState(): MicroscopeState {
  return {
    organismId: 'staph-aureus',
    fromPetriDish: false,
    preCleanedOcular: true,
    preCleanedObjective: true,
    colonyPicked: true,
    stainApplied: 'none',
    slideMounted: false,
    powerOn: false,
    illuminationPct: 68,
    objective: 4,
    visitedObjectives: [4],
    coarseFocus: 16,
    fineFocus: 50,
    oilApplied: false,
    oilWarningTriggered: false,
    viewedSharpAt100x: false,
    stageX: 0,
    stageY: 0,
    identifiedOrganismId: null,
    postCleaned100x: false,
    stageLoweredPostUse: false,
    lampTurnedOffPostUse: false,
  };
}

/**
 * Classifies scalpel cut position in millimeters from the root cap tip.
 * 0.6 – 2.2 mm isolates the actively dividing Apical Meristem.
 * > 2.2 mm cuts into the Zone of Elongation (mostly Interphase cells).
 */
export function classifyRootCutPosition(cutMm: number): RootCutZone {
  const clamped = Math.max(0.4, Math.min(6.0, cutMm));
  return clamped <= 2.2 ? 'apical-meristem' : 'elongation-zone';
}

/**
 * Evaluates thumb-squash pressure percentage (0..100).
 * 42..78% spreads cells into a crisp optical monolayer.
 * < 42% leaves thick multi-layered tissue.
 * > 78% crushes cell walls and scatters ruptured chromatin.
 */
export function classifySquashPressure(pressurePct: number): SquashQuality {
  if (pressurePct < 10) return 'none';
  if (pressurePct < 42) return 'under';
  if (pressurePct <= 78) return 'optimal';
  return 'crushed';
}

/**
 * Returns true once the specimen is physically on the slide with a coverslip
 * mounted, allowing the learner to move to the 3D Microscope even if they
 * skipped hydrolysis/staining or made a squash/angle error (so they witness
 * the authentic microscopic consequence!).
 */
export function isMitosisSlideReadyForMicroscope(
  prep: MitosisSlidePrepState
): boolean {
  const spec = getMitosisSpecimen(prep.specimenId);
  if (spec.kind === 'plant') {
    return prep.cutZone !== 'none' && prep.coverslipPlaced;
  }
  return prep.sectionMounted && prep.coverslipPlaced;
}

/**
 * Deterministic PRNG (Mulberry32) so cell fields are reproducible per specimen
 * and prep state across tests and re-renders.
 */
function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMitosisCellField(
  prep: MitosisSlidePrepState
): { cells: MitosisCellItem[]; bubbles: MitosisAirBubble[] } {
  const spec = getMitosisSpecimen(prep.specimenId);
  const seedBase =
    prep.specimenId === 'onion-root'
      ? 104729
      : prep.specimenId === 'whitefish-blastula'
        ? 224737
        : 350377;
  const rng = createSeededRng(seedBase);

  const isElongation = spec.kind === 'plant' && prep.cutZone === 'elongation-zone';
  const isClumped =
    spec.kind === 'plant' && (!prep.hclApplied || prep.squashQuality === 'under' || prep.squashQuality === 'none');
  const isCrushed = spec.kind === 'plant' && prep.squashQuality === 'crushed';

  // Phase quotas across 25 cells (5x5 organic tissue grid)
  // Always ensure at least 1-2 examples of each mitotic phase so tagging all 5 is always achievable,
  // while authentically dropping mitotic density if elongation zone was cut!
  let phasePool: MitosisPhaseId[];
  if (isElongation) {
    phasePool = [
      'prophase',
      'metaphase',
      'anaphase',
      'telophase',
      ...Array<MitosisPhaseId>(21).fill('interphase'),
    ];
  } else if (spec.kind === 'animal') {
    phasePool = [
      'prophase', 'prophase', 'prophase', 'prophase',
      'metaphase', 'metaphase', 'metaphase',
      'anaphase', 'anaphase', 'anaphase',
      'telophase', 'telophase',
      ...Array<MitosisPhaseId>(13).fill('interphase'),
    ];
  } else {
    phasePool = [
      'prophase', 'prophase', 'prophase',
      'metaphase', 'metaphase', 'metaphase',
      'anaphase', 'anaphase',
      'telophase', 'telophase',
      ...Array<MitosisPhaseId>(15).fill('interphase'),
    ];
  }

  // Deterministic Fisher-Yates shuffle
  for (let i = phasePool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [phasePool[i], phasePool[j]] = [phasePool[j], phasePool[i]];
  }

  const cells: MitosisCellItem[] = [];
  const cols = 5;
  const rows = 5;
  let idx = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const baseX = -0.68 + c * 0.34 + (rng() - 0.5) * 0.08;
      const baseY = -0.66 + r * 0.33 + (rng() - 0.5) * 0.08;
      const clumpShiftX = isClumped ? (rng() - 0.5) * 0.22 : 0;
      const clumpShiftY = isClumped ? (rng() - 0.5) * 0.22 : 0;

      // In plant root tips cells align roughly along root axis; animal blastomeres rotate freely
      const rotation =
        spec.kind === 'plant'
          ? (rng() - 0.5) * 0.24
          : rng() * Math.PI * 2;
      const scale =
        prep.specimenId === 'vicia-faba'
          ? 1.06 + (rng() - 0.5) * 0.12
          : 0.96 + (rng() - 0.5) * 0.14;

      const phase = phasePool[idx] ?? 'interphase';
      // Even when crushed, keep central mitotic cells distinguishable enough while rupturing ~38% of cells
      const ruptured = isCrushed && idx % 3 === 0;

      cells.push({
        id: `cell-${r}-${c}`,
        x: Math.max(-0.84, Math.min(0.84, baseX)),
        y: Math.max(-0.82, Math.min(0.82, baseY)),
        truePhase: phase,
        rotation,
        scale,
        clumpShiftX,
        clumpShiftY,
        ruptured,
      });
      idx += 1;
    }
  }

  const bubbles: MitosisAirBubble[] = !prep.coverslipAngleOk
    ? [
        { x: -0.32, y: -0.22, radius: 0.16 },
        { x: 0.36, y: 0.28, radius: 0.21 },
        { x: 0.08, y: -0.48, radius: 0.12 },
        { x: -0.44, y: 0.38, radius: 0.14 },
      ]
    : [];

  return { cells, bubbles };
}

/**
 * Computes optical focus sharpness (0..100%) for the Mitosis microscope view.
 */
export function computeMitosisFocusSharpness(state: MicroscopeState): number {
  if (!state.powerOn || !state.slideMounted) return 0;
  const target = OPTIMAL_FOCUS_BY_OBJECTIVE[state.objective] ?? 52;
  const effectiveFocus = state.coarseFocus + (state.fineFocus - 50) * 0.18;
  const diff = Math.abs(effectiveFocus - target);
  const tolerance = state.objective === 4 ? 16 : state.objective === 10 ? 11 : 7;
  const raw = Math.max(0, 1 - diff / (tolerance * 2.1));
  return Math.round(raw * 100);
}

/**
 * Summarizes user cell tags and computes live Mitotic Index:
 * MI = (Prophase + Metaphase + Anaphase + Telophase) / Total Tagged × 100%
 */
export function computeMitosisTagSummary(
  cells: readonly MitosisCellItem[],
  taggedCells: Readonly<Record<string, MitosisPhaseId>>
): MitosisTagSummary {
  const cellMap = new Map(cells.map((c) => [c.id, c]));
  const countsByPhase: Record<MitosisPhaseId, number> = {
    interphase: 0,
    prophase: 0,
    metaphase: 0,
    anaphase: 0,
    telophase: 0,
  };

  let totalTagged = 0;
  let correctCount = 0;
  let incorrectCount = 0;

  for (const [cellId, chosenPhase] of Object.entries(taggedCells)) {
    const cell = cellMap.get(cellId);
    if (!cell) continue;
    totalTagged += 1;
    countsByPhase[chosenPhase] += 1;
    if (cell.truePhase === chosenPhase) {
      correctCount += 1;
    } else {
      incorrectCount += 1;
    }
  }

  const mitoticCount =
    countsByPhase.prophase +
    countsByPhase.metaphase +
    countsByPhase.anaphase +
    countsByPhase.telophase;

  const mitoticIndexPct =
    totalTagged > 0 ? Number(((mitoticCount / totalTagged) * 100).toFixed(1)) : 0;

  const allPhases: MitosisPhaseId[] = [
    'interphase',
    'prophase',
    'metaphase',
    'anaphase',
    'telophase',
  ];
  const missingPhases = allPhases.filter((p) => countsByPhase[p] === 0);

  return {
    totalTagged,
    correctCount,
    incorrectCount,
    countsByPhase,
    mitoticCount,
    mitoticIndexPct,
    phasesCoveredCount: allPhases.length - missingPhases.length,
    missingPhases,
  };
}

/**
 * Evaluates full hands-on performance across Scene 1 (Slide Prep), Scene 2
 * (Optical Focusing), and Interactive Phase Identification & Mitotic Index.
 */
export function evaluateMitosisLab(
  prep: MitosisSlidePrepState,
  microscopeState: MicroscopeState,
  cells: readonly MitosisCellItem[],
  taggedCells: Readonly<Record<string, MitosisPhaseId>>
): MitosisEvaluationReport {
  const spec = getMitosisSpecimen(prep.specimenId);
  const diagnoses: MitosisDiagnosisItem[] = [];

  // 1. Slide Prep Score (0..100)
  let prepScore = 100;
  if (spec.kind === 'plant') {
    if (prep.cutZone !== 'apical-meristem') {
      prepScore -= 25;
      diagnoses.push({
        severity: 'error',
        title: {
          ar: 'القطع خارج منطقة القمة النامية (1–2 مم)',
          en: 'Cut Outside Apical Meristem (1–2 mm)',
        },
        detail: {
          ar: 'تم قطع منطقة الاستطالة بدلاً من القمة النامية (1–2 مم)، مما قلّل نسبة الخلايا المنقسمة والمؤشر الانقسامي.',
          en: 'Slicing the elongation zone instead of the terminal 1–2 mm meristem sharply reduced actively dividing cells.',
        },
      });
    } else {
      diagnoses.push({
        severity: 'ok',
        title: {
          ar: 'عزل دقيق للقمة النامية (1–2 مم)',
          en: 'Accurate Apical Meristem Excision (1–2 mm)',
        },
        detail: {
          ar: 'ممتاز! منطقة القمة النامية غنية بالخلايا الميريستيمية ذات النشاط الانقسامي المرتفع.',
          en: 'Excellent! The 1–2 mm root apex maximizes the concentration of mitotic meristematic cells.',
        },
      });
    }

    if (!prep.hclApplied) {
      prepScore -= 22;
      diagnoses.push({
        severity: 'error',
        title: {
          ar: 'تجاوز التحلل بحمض 1M HCl (60 °C)',
          en: 'Skipped 1M HCl (60 °C) Hydrolysis',
        },
        detail: {
          ar: 'بدون حمض HCl لتليين الصفيحة الوسطى (البكتين)، بقيت الخلايا متكتّلة ومتراكبة فوق بعضها تحت المجهر.',
          en: 'Without HCl hydrolysis of pectin middle lamellae, plant cells remained clumped in overlapping layers.',
        },
      });
    }

    if (!prep.rinsed) {
      prepScore -= 8;
      diagnoses.push({
        severity: 'warn',
        title: {
          ar: 'نسيان الشطف بالماء المقطّر',
          en: 'Skipped Distilled Water Rinse',
        },
        detail: {
          ar: 'الشطف بالماء المقطّر يزيل بقايا الحمض ويعزّز ارتباط الصبغة بالكروموسومات.',
          en: 'Rinsing removes excess acid so the chromosomal stain binds crisply.',
        },
      });
    }

    if (!prep.stainApplied) {
      prepScore -= 25;
      diagnoses.push({
        severity: 'error',
        title: {
          ar: `عدم إضافة ${spec.stainName.ar}`,
          en: `Skipped ${spec.stainName.en}`,
        },
        detail: {
          ar: 'ترك الشريحة بدون صبغ جعل الكروموسومات شبه شفافة وصعبة التمييز في الفحص الضوئي.',
          en: 'Omitting the chromosomal stain left chromatin pale and low-contrast under brightfield illumination.',
        },
      });
    }

    if (prep.squashQuality === 'crushed') {
      prepScore -= 20;
      diagnoses.push({
        severity: 'error',
        title: {
          ar: 'ضغط مفرط أثناء السحق (تهشّم الخلايا)',
          en: 'Excessive Squash Pressure (Crushed Cells)',
        },
        detail: {
          ar: 'تجاوز الضغط المنطقة المثلى أدى إلى تمزّق الجدران الخلوية وتبعثر الكروموسومات.',
          en: 'Pressing beyond the optimal gauge zone ruptured cell walls and scattered chromatin.',
        },
      });
    } else if (prep.squashQuality === 'under' || prep.squashQuality === 'none') {
      prepScore -= 12;
      diagnoses.push({
        severity: 'warn',
        title: {
          ar: 'سحق غير كافٍ للشريحة (طبقة سميكة)',
          en: 'Insufficient Squash (Thick Multi-Layer)',
        },
        detail: {
          ar: 'الضغط اللطيف في المنطقة المثلى يفرد الخلايا في طبقة أحادية (Monolayer) واضحة البؤرة.',
          en: 'Firm thumb pressure in the Optimal Monolayer zone spreads meristem tissue into a single crisp layer.',
        },
      });
    } else {
      diagnoses.push({
        severity: 'ok',
        title: {
          ar: 'طبقة خلوية أحادية مثالية (Optimal Monolayer)',
          en: 'Optimal Monolayer Squash',
        },
        detail: {
          ar: 'تم التحلل والصبغ والسحق بدقة فائقة لإظهار الكروموسومات بوضوح تام.',
          en: 'Clean hydrolysis, staining, and monolayer squash produced crisp single-layer cells.',
        },
      });
    }
  } else {
    // Whitefish Blastula animal slide
    if (!prep.sectionMounted) prepScore -= 30;
    if (!prep.stainApplied) {
      prepScore -= 30;
      diagnoses.push({
        severity: 'error',
        title: {
          ar: 'عدم تطبيق صبغة H&E',
          en: 'Skipped H&E Staining',
        },
        detail: {
          ar: 'صبغة الهيماتوكسيلين والإيوزين ضرورية لإظهار الكروموسومات والمريكزات والخيوط النجمية.',
          en: 'Hematoxylin-Eosin staining is essential to reveal chromatin, centrioles, and spindle asters.',
        },
      });
    }
    if (!prep.rinsed) {
      prepScore -= 10;
      diagnoses.push({
        severity: 'warn',
        title: {
          ar: 'تجاوز شطف الشريحة بالماء المقطّر',
          en: 'Skipped Distilled Water Rinse',
        },
        detail: {
          ar: 'الشطف يزيل فائض الصبغة ويوضح تباين المريكزات والخيوط النجمية.',
          en: 'Rinsing clears background dye so centrioles and spindle fibers stand out clearly.',
        },
      });
    }
    if (!prep.coverslipAngleOk) {
      prepScore -= 18;
      diagnoses.push({
        severity: 'warn',
        title: {
          ar: 'تشكّل فقاعات هواء تحت غطاء الشريحة',
          en: 'Air Bubbles Trapped Under Coverslip',
        },
        detail: {
          ar: 'إنزال غطاء الشريحة بزاوية مائلة 45° يمنع انحباس فقاعات الهواء التي تحجب الخلايا.',
          en: 'Lowering the coverslip gently at 45° prevents refractive air bubbles from obscuring blastomeres.',
        },
      });
    } else if (prep.stainApplied && prep.rinsed) {
      diagnoses.push({
        severity: 'ok',
        title: {
          ar: 'تحضير مثالي لمقطع الأريمة بصبغة H&E',
          en: 'Clean H&E Whitefish Blastula Mount',
        },
        detail: {
          ar: 'شريحة حيوانية نظيفة خالية من الفقاعات مع تباين ممتاز للمريكزات وأخدود الانقسام.',
          en: 'Bubble-free animal section with clear contrast for centrioles, asters, and cleavage furrows.',
        },
      });
    }
  }

  prepScore = Math.max(0, Math.min(100, prepScore));

  // 2. Microscope Focusing Score (0..100)
  const sharpness = computeMitosisFocusSharpness(microscopeState);
  let microscopeScore = 0;
  if (microscopeState.powerOn) microscopeScore += 20;
  if (microscopeState.slideMounted) microscopeScore += 20;
  if (
    microscopeState.objective === 40 ||
    microscopeState.visitedObjectives.includes(40)
  ) {
    microscopeScore += 30;
  } else if (
    microscopeState.objective === 10 ||
    microscopeState.visitedObjectives.includes(10)
  ) {
    microscopeScore += 18;
  }
  microscopeScore += Math.round((sharpness / 100) * 30);
  microscopeScore = Math.max(0, Math.min(100, microscopeScore));

  // 3. Phase Identification Accuracy (0..100)
  const tagSummary = computeMitosisTagSummary(cells, taggedCells);
  const rawAccuracy =
    tagSummary.totalTagged > 0
      ? Math.round((tagSummary.correctCount / tagSummary.totalTagged) * 100)
      : 0;
  // Coverage bonus/factor so tagging only 1 cell can't get 100% identification mastery
  const coverageFactor = Math.min(1, tagSummary.phasesCoveredCount / 5);
  const identificationAccuracy = Math.round(rawAccuracy * (0.5 + 0.5 * coverageFactor));

  if (tagSummary.phasesCoveredCount === 5 && rawAccuracy >= 80) {
    diagnoses.push({
      severity: 'ok',
      title: {
        ar: 'تحديد متقن لجميع أطوار الانقسام الخمسة',
        en: 'All 5 Cell Cycle Phases Accurately Identified',
      },
      detail: {
        ar: `دقة التصنيف ${rawAccuracy}% مع حساب المؤشر الانقسامي (${tagSummary.mitoticIndexPct}%) من ${tagSummary.totalTagged} خلية موسومة.`,
        en: `${rawAccuracy}% tagging accuracy with computed Mitotic Index (${tagSummary.mitoticIndexPct}%) across ${tagSummary.totalTagged} tagged cells.`,
      },
    });
  } else if (tagSummary.missingPhases.length > 0) {
    diagnoses.push({
      severity: 'warn',
      title: {
        ar: `تم رصد ${tagSummary.phasesCoveredCount}/5 أطوار فقط`,
        en: `Identified ${tagSummary.phasesCoveredCount}/5 Phases Only`,
      },
      detail: {
        ar: 'حرّك المنضدة الميكانيكية (▲▼◀▶) لمسح الحقل المجهري وتحديد أمثلة لكل من الطور البيني، التمهيدي، الاستوائي، الانفصالي، والنهائي.',
        en: 'Pan the mechanical stage (▲▼◀▶) to locate and tag examples of Interphase, Prophase, Metaphase, Anaphase, and Telophase.',
      },
    });
  }

  const trueMitoticCells = cells.filter((c) => c.truePhase !== 'interphase').length;
  const fieldMitoticIndexPct =
    cells.length > 0 ? Number(((trueMitoticCells / cells.length) * 100).toFixed(1)) : 0;

  const overallScore = Math.round(
    prepScore * 0.4 + microscopeScore * 0.2 + identificationAccuracy * 0.4
  );

  const passed = overallScore >= 70 && tagSummary.totalTagged >= 5;

  return {
    overallScore,
    prepScore,
    identificationAccuracy,
    microscopeScore,
    passed,
    mitoticIndexPct: tagSummary.mitoticIndexPct,
    fieldMitoticIndexPct,
    totalTagged: tagSummary.totalTagged,
    correctTagged: tagSummary.correctCount,
    phasesCoveredCount: tagSummary.phasesCoveredCount,
    diagnoses,
  };
}

import type { LabRunMode } from '../../types/labDiagnostics';

export type RedoxSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';
export type RedoxAcidChoice = 'none' | 'h2so4' | 'hcl';
export type BuretteLiquidType = 'opaque-purple' | 'clear';

export const REDOX_QC_TOLERANCE_PCT = 1.5;
export const OXALATE_VOLUME_ML = 25.0;
export const OXALATE_MOLARITY = 0.05; // 1.250 mmol C2O4(2-) -> 0.5000 mmol MnO4(-)
export const OXALATE_REQUIRED_KMNO4_MMOL = 0.5;
export const FE2_VOLUME_ML = 25.0;
export const I2_VOLUME_ML = 25.0;
export const STANDARD_NA2S2O3_MOLARITY = 0.1;

export const BURETTE_CAPACITY_ML = 50.0;
export const BUBBLE_PHANTOM_ML = 1.2;
export const HCL_ERROR_MULTIPLIER = 1.085; // +8.5% false-positive Cl- oxidation
export const PREMATURE_STARCH_MULTIPLIER = 1.045; // +4.5% trapped iodine overshoot
export const ENDPOINT_OVERSHOOT_THRESHOLD_ML = 0.3;

export interface RedoxAutopsyFinding {
  id: string;
  category:
    | 'reagent'
    | 'preparation'
    | 'kinetics'
    | 'measurement'
    | 'indicator'
    | 'endpoint'
    | 'calculation';
  severity: 'critical' | 'major' | 'minor';
  penaltyPct: number;
  title: { ar: string; en: string };
  detail: { ar: string; en: string };
}

export interface RedoxRunState {
  // Burette state
  buretteFilledMl: number; // volume of liquid column present in burette (0..50 mL, measured from 50 mark)
  buretteReadingMl: number; // live true meniscus reading (0.00 at top .. 50.00 at bottom)
  buretteHasBubble: boolean;
  buretteBubbleFlushed: boolean;
  stopcockAngleDeg: number; // 0 closed, 25..55 dropwise, 60..90 fast stream
  eyeAngleDeg: number; // +15 top .. 0 level .. -15 bottom
  funnelOnBurette: boolean;

  // Recorded V0 / Vf readings (what the student sees at eyeAngle when locking)
  v0Locked: boolean;
  v0ObservedMl: number | null;
  v0TrueMl: number | null;
  v0EyeAngleDeg: number | null;
  vfLocked: boolean;
  vfObservedMl: number | null;
  vfTrueMl: number | null;
  vfEyeAngleDeg: number | null;

  // Flask & reagents state
  acidAdded: RedoxAcidChoice;
  acidVolumeMl: number;
  flaskTempC: number;
  maxTempReachedC: number;
  flaskOnHotplate: boolean;
  thermometerInFlask: boolean;
  flaskDockedUnderBurette: boolean;
  wasteBeakerUnderBurette: boolean;
  swirlEnergy: number; // 0..1 instantaneous swirl activity

  // Delivered volume (true titrant that entered the flask)
  deliveredMl: number;
  bubbleErrorTriggered: boolean;
  cl2BubblesActive: boolean;
  mno2Precipitate: boolean;

  // Scene 3 iodometry-specific
  starchAdded: boolean;
  starchAddedAtMl: number | null;
  starchPremature: boolean;

  // Kinetic transient purple bloom (0..1)
  bloomIntensity: number;
}

export interface RedoxLabState {
  mode: LabRunMode;
  scene: RedoxSceneId;
  // True underlying unknown concentrations (randomized in Exam Mode)
  trueKmno4M: number;
  trueFe2M: number;
  trueI2M: number;

  // Per-scene independent run states
  s1: RedoxRunState;
  s2: RedoxRunState;
  s3: RedoxRunState;

  // Student Scene 4 inputs
  calcKmno4Str: string;
  calcFe2Str: string;
  calcI2Str: string;

  submitted: boolean;
}

export interface RedoxEvaluationResult {
  passed: boolean;
  score: number;
  trueKmno4M: number;
  trueFe2M: number;
  trueI2M: number;
  veq1Ml: number;
  veq2Ml: number;
  veq3Ml: number;
  studentKmno4M: number | null;
  studentFe2M: number | null;
  studentI2M: number | null;
  errKmno4Pct: number | null;
  errFe2Pct: number | null;
  errI2Pct: number | null;
  findings: RedoxAutopsyFinding[];
}

export interface RedoxFlaskOpticalState {
  fillColor: string;
  surfaceColor: string;
  phase:
    | 'clear'
    | 'bloom'
    | 'faint-pink'
    | 'overshot-magenta'
    | 'brown-mno2'
    | 'brown-i2'
    | 'amber-i2'
    | 'pale-straw'
    | 'indigo-starch'
    | 'muddy-starch'
    | 'colorless';
  bloomOpacity: number;
  hasMno2Precipitate: boolean;
  hasCl2Bubbles: boolean;
  label: { ar: string; en: string };
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function createInitialRunState(scene: 'scene1' | 'scene2' | 'scene3'): RedoxRunState {
  return {
    buretteFilledMl: 0,
    buretteReadingMl: 50.0,
    buretteHasBubble: true,
    buretteBubbleFlushed: false,
    stopcockAngleDeg: 0,
    eyeAngleDeg: 0,
    funnelOnBurette: true,
    v0Locked: false,
    v0ObservedMl: null,
    v0TrueMl: null,
    v0EyeAngleDeg: null,
    vfLocked: false,
    vfObservedMl: null,
    vfTrueMl: null,
    vfEyeAngleDeg: null,
    acidAdded: 'none',
    acidVolumeMl: 0,
    flaskTempC: scene === 'scene1' ? 22 : 22,
    maxTempReachedC: 22,
    flaskOnHotplate: false,
    thermometerInFlask: false,
    flaskDockedUnderBurette: false,
    wasteBeakerUnderBurette: false,
    swirlEnergy: 0,
    deliveredMl: 0,
    bubbleErrorTriggered: false,
    cl2BubblesActive: false,
    mno2Precipitate: false,
    starchAdded: false,
    starchAddedAtMl: null,
    starchPremature: false,
    bloomIntensity: 0,
  };
}

export function createInitialRedoxState(
  mode: LabRunMode,
  rng: () => number = Math.random
): RedoxLabState {
  const isExam = mode === 'realistic';
  // Training uses exact textbook values; Exam Mode randomizes cleanly inside realistic analytical ranges
  const trueKmno4M = isExam ? round4(0.018 + rng() * 0.004) : 0.02;
  const trueFe2M = isExam ? round4(0.064 + rng() * 0.032) : 0.08;
  const trueI2M = isExam ? round4(0.032 + rng() * 0.016) : 0.04;

  return {
    mode,
    scene: 'scene1',
    trueKmno4M,
    trueFe2M,
    trueI2M,
    s1: createInitialRunState('scene1'),
    s2: createInitialRunState('scene2'),
    s3: createInitialRunState('scene3'),
    calcKmno4Str: '',
    calcFe2Str: '',
    calcI2Str: '',
    submitted: false,
  };
}

/** Exact stoichiometric equivalence volumes (mL). */
export function computeEquivalenceVolumes(
  trueKmno4M: number,
  trueFe2M: number,
  trueI2M: number
): { veq1Ml: number; veq2Ml: number; veq3Ml: number } {
  // 2 MnO4- : 5 C2O4(2-) => n(MnO4-) = (2/5) * 0.0500 * 25.00 = 0.5000 mmol
  const veq1Ml = round2(OXALATE_REQUIRED_KMNO4_MMOL / trueKmno4M);
  // 1 MnO4- : 5 Fe2+ => n(MnO4-) = (1/5) * [Fe2+] * 25.00
  const veq2Ml = round2(((FE2_VOLUME_ML * trueFe2M) / 5) / trueKmno4M);
  // 1 I2 : 2 S2O3(2-) => n(S2O3(2-)) = 2 * [I2] * 25.00
  const veq3Ml = round2((2 * I2_VOLUME_ML * trueI2M) / STANDARD_NA2S2O3_MOLARITY);
  return { veq1Ml, veq2Ml, veq3Ml };
}

/**
 * Effective equivalence volume including chemical/procedural side-reaction inflation:
 * - HCl distractor in permanganometry: +8.5% Cl- oxidation error
 * - Premature starch in iodometry: +4.5% irreversible complex trapping
 */
export function computeEffectiveVeqMl(
  scene: 'scene1' | 'scene2' | 'scene3',
  nominalVeqMl: number,
  run: Pick<RedoxRunState, 'acidAdded' | 'starchPremature'>
): number {
  if ((scene === 'scene1' || scene === 'scene2') && run.acidAdded === 'hcl') {
    return round2(nominalVeqMl * HCL_ERROR_MULTIPLIER);
  }
  if (scene === 'scene3' && run.starchPremature) {
    return round2(nominalVeqMl * PREMATURE_STARCH_MULTIPLIER);
  }
  return nominalVeqMl;
}

/**
 * Parallax reading offset in mL when the student reads the burette away from eye level (0°).
 * Within ±1.5° returns 0.00 mL; at ±15° shifts by ~±0.38 mL.
 */
export function computeBuretteParallaxOffsetMl(eyeAngleDeg: number): number {
  if (Math.abs(eyeAngleDeg) <= 1.5) return 0;
  const raw = Math.min(0.45, Math.abs(eyeAngleDeg) * 0.025);
  return (eyeAngleDeg < 0 ? -1 : 1) * round2(raw);
}

export function getObservedBuretteReadingMl(
  trueReadingMl: number,
  eyeAngleDeg: number
): number {
  const offset = computeBuretteParallaxOffsetMl(eyeAngleDeg);
  return round2(Math.max(0, Math.min(BURETTE_CAPACITY_ML, trueReadingMl + offset)));
}

/**
 * Live flow rate (mL/s) from tactile SVG stopcock angle (0°..90°).
 * - 0..18°: closed (0 mL/s)
 * - 19..55°: dropwise (~0.08..0.45 mL/s, 1 drop per ~0.6s at mid-angle)
 * - 56..90°: fast continuous stream (~1.4..4.6 mL/s)
 */
export function computeStopcockFlowRateMlPerSec(angleDeg: number): number {
  const a = Math.max(0, Math.min(90, angleDeg));
  if (a < 18) return 0;
  if (a <= 55) {
    const t = (a - 18) / (55 - 18);
    return +(0.08 + t * 0.42).toFixed(3);
  }
  const t = (a - 55) / (90 - 55);
  return +(1.35 + t * 3.25).toFixed(3);
}

export function getStopcockMode(angleDeg: number): 'closed' | 'dropwise' | 'stream' {
  if (angleDeg < 18) return 'closed';
  if (angleDeg <= 55) return 'dropwise';
  return 'stream';
}

/**
 * Visual color & optical state of the 250 mL Erlenmeyer redox flask.
 */
export function computeRedoxFlaskOpticalState(
  scene: 'scene1' | 'scene2' | 'scene3',
  run: RedoxRunState,
  nominalVeqMl: number
): RedoxFlaskOpticalState {
  const effectiveVeq = computeEffectiveVeqMl(scene, nominalVeqMl, run);

  if (scene === 'scene1' || scene === 'scene2') {
    if (run.mno2Precipitate) {
      return {
        fillColor: 'rgba(120, 53, 15, 0.78)',
        surfaceColor: '#92400E',
        phase: 'brown-mno2',
        bloomOpacity: 0,
        hasMno2Precipitate: true,
        hasCl2Bubbles: false,
        label: { ar: 'راسب MnO₂ بني', en: 'Brown MnO₂ ppt' },
      };
    }

    const diff = run.deliveredMl - effectiveVeq;
    const hasCl2 = run.acidAdded === 'hcl' && run.deliveredMl > 0.2;

    if (diff > ENDPOINT_OVERSHOOT_THRESHOLD_ML) {
      const deep = Math.min(1, (diff - ENDPOINT_OVERSHOOT_THRESHOLD_ML) / 2.2);
      return {
        fillColor: deep > 0.45 ? 'rgba(88, 28, 135, 0.85)' : 'rgba(147, 51, 234, 0.78)',
        surfaceColor: deep > 0.45 ? '#581C87' : '#9333EA',
        phase: 'overshot-magenta',
        bloomOpacity: 0,
        hasMno2Precipitate: false,
        hasCl2Bubbles: hasCl2,
        label: { ar: 'تجاوز بنفسجي', en: 'Overshot violet' },
      };
    }

    if (diff >= -0.04) {
      return {
        fillColor: 'rgba(251, 207, 232, 0.74)',
        surfaceColor: '#F472B6',
        phase: 'faint-pink',
        bloomOpacity: 0,
        hasMno2Precipitate: false,
        hasCl2Bubbles: hasCl2,
        label: { ar: 'وردي باهت ثابت', en: 'Faint persistent pink' },
      };
    }

    // Transient unswirled purple bloom when titrating prior to equivalence
    if (run.bloomIntensity > 0.08) {
      return {
        fillColor: 'rgba(241, 245, 249, 0.52)',
        surfaceColor: '#CBD5E1',
        phase: 'bloom',
        bloomOpacity: Math.min(0.85, run.bloomIntensity),
        hasMno2Precipitate: false,
        hasCl2Bubbles: hasCl2,
        label: {
          ar: hasCl2 ? 'فقاعات Cl₂' : 'تلاشي اللون',
          en: hasCl2 ? 'Cl₂ bubbles' : 'Fading bloom',
        },
      };
    }

    return {
      fillColor:
        scene === 'scene2'
          ? 'rgba(236, 253, 245, 0.58)' // subtle pale Fe2+ tint
          : 'rgba(241, 245, 249, 0.50)',
      surfaceColor: '#CBD5E1',
      phase: 'clear',
      bloomOpacity: 0,
      hasMno2Precipitate: false,
      hasCl2Bubbles: hasCl2,
      label: {
        ar: hasCl2 ? 'تأكسد Cl⁻' : 'عديم اللون',
        en: hasCl2 ? 'Cl⁻ side-reaction' : 'Colorless',
      },
    };
  }

  // Scene 3: Iodometry (I2 + 2 S2O3(2-) -> 2 I- + S4O6(2-))
  const progress = Math.max(0, run.deliveredMl / Math.max(1, effectiveVeq));

  if (run.deliveredMl >= effectiveVeq - 0.04) {
    return {
      fillColor: 'rgba(248, 250, 252, 0.55)',
      surfaceColor: '#E2E8F0',
      phase: 'colorless',
      bloomOpacity: 0,
      hasMno2Precipitate: false,
      hasCl2Bubbles: false,
      label: { ar: 'شفاف عديم اللون', en: 'Crystal colorless' },
    };
  }

  if (run.starchAdded) {
    if (run.starchPremature) {
      return {
        fillColor: 'rgba(51, 65, 85, 0.84)',
        surfaceColor: '#334155',
        phase: 'muddy-starch',
        bloomOpacity: 0,
        hasMno2Precipitate: false,
        hasCl2Bubbles: false,
        label: { ar: 'أزرق رمادي عكر', en: 'Muddy blue-grey' },
      };
    }
    return {
      fillColor: 'rgba(30, 27, 75, 0.88)',
      surfaceColor: '#312E81',
      phase: 'indigo-starch',
      bloomOpacity: 0,
      hasMno2Precipitate: false,
      hasCl2Bubbles: false,
      label: { ar: 'أزرق نيلي داكن', en: 'Deep indigo-blue' },
    };
  }

  if (progress < 0.45) {
    return {
      fillColor: 'rgba(124, 45, 18, 0.84)',
      surfaceColor: '#9A3412',
      phase: 'brown-i2',
      bloomOpacity: 0,
      hasMno2Precipitate: false,
      hasCl2Bubbles: false,
      label: { ar: 'بني محمر داكن', en: 'Deep reddish-brown' },
    };
  }
  if (progress < 0.82) {
    return {
      fillColor: 'rgba(217, 119, 6, 0.72)',
      surfaceColor: '#F59E0B',
      phase: 'amber-i2',
      bloomOpacity: 0,
      hasMno2Precipitate: false,
      hasCl2Bubbles: false,
      label: { ar: 'كهرماني', en: 'Amber' },
    };
  }
  return {
    fillColor: 'rgba(254, 240, 138, 0.72)',
    surfaceColor: '#FDE047',
    phase: 'pale-straw',
    bloomOpacity: 0,
    hasMno2Precipitate: false,
    hasCl2Bubbles: false,
    label: { ar: 'أصفر قشّي باهت', en: 'Pale straw yellow' },
  };
}

export function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.').replace(/[^0-9.+-]/g, '');
  if (!cleaned) return null;
  const val = Number(cleaned);
  return Number.isFinite(val) && val > 0 ? val : null;
}

export function computePercentError(measured: number | null, truth: number): number | null {
  if (measured === null || !Number.isFinite(measured) || truth <= 0) return null;
  return round2(((measured - truth) / truth) * 100);
}

/**
 * Full analytical evaluation & quantitative Exam Mode autopsy across all 3 titrations.
 */
export function evaluateRedoxLab(state: RedoxLabState): RedoxEvaluationResult {
  const { veq1Ml, veq2Ml, veq3Ml } = computeEquivalenceVolumes(
    state.trueKmno4M,
    state.trueFe2M,
    state.trueI2M
  );
  const findings: RedoxAutopsyFinding[] = [];
  let penalty = 0;

  const inspectRun = (
    scene: 'scene1' | 'scene2' | 'scene3',
    run: RedoxRunState,
    nominalVeq: number,
    nameAr: string,
    nameEn: string
  ) => {
    const effVeq = computeEffectiveVeqMl(scene, nominalVeq, run);

    if (scene === 'scene1' || scene === 'scene2') {
      if (run.mno2Precipitate || run.acidAdded === 'none') {
        penalty += 22;
        findings.push({
          id: `${scene}-no-h2so4`,
          category: 'reagent',
          severity: 'critical',
          penaltyPct: 22,
          title: {
            ar: `إغفال حمض H₂SO₄ (${nameAr})`,
            en: `Missing H₂SO₄ Acidification (${nameEn})`,
          },
          detail: {
            ar: 'تشكّل راسب MnO₂ البني وحجب نقطة التكافؤ؛ يجب تحميض الوسط بـ 1 M H₂SO₄.',
            en: 'Brown MnO₂ precipitated and obscured the endpoint; 1 M H₂SO₄ is mandatory.',
          },
        });
      } else if (run.acidAdded === 'hcl') {
        penalty += 18;
        findings.push({
          id: `${scene}-wrong-hcl`,
          category: 'reagent',
          severity: 'critical',
          penaltyPct: 18,
          title: {
            ar: `استخدام HCl بدلاً من H₂SO₄ (${nameAr})`,
            en: `Used HCl Instead of H₂SO₄ (${nameEn})`,
          },
          detail: {
            ar: 'أكسدت أيونات MnO₄⁻ الكلوريد Cl⁻ إلى Cl₂ مما ضخم الحجم بمقدار +8.5%.',
            en: 'MnO₄⁻ oxidized Cl⁻ to Cl₂ gas, inflating apparent titrant volume by +8.5%.',
          },
        });
      }
    }

    if (run.bubbleErrorTriggered || !run.buretteBubbleFlushed) {
      penalty += 10;
      findings.push({
        id: `${scene}-bubble`,
        category: 'preparation',
        severity: 'major',
        penaltyPct: 10,
        title: {
          ar: `عدم إزالة فقاعة طرف السحاحة (${nameAr})`,
          en: `Unbled Burette Tip Bubble (${nameEn})`,
        },
        detail: {
          ar: 'أدى تسرب فقاعة الهواء أثناء المعايرة إلى خطأ حجمي وهمي قدره +1.20 mL.',
          en: 'Trapped tip air flushed mid-titration, introducing a +1.20 mL phantom volume error.',
        },
      });
    }

    if (scene === 'scene1' && run.maxTempReachedC < 55) {
      penalty += 12;
      findings.push({
        id: 'scene1-unheated',
        category: 'kinetics',
        severity: 'major',
        penaltyPct: 12,
        title: {
          ar: 'عدم تسخين الأوكسالات إلى 60–70 °C',
          en: 'Unheated Oxalate Flask (< 55 °C)',
        },
        detail: {
          ar: 'تفاعل Na₂C₂O₄ مع MnO₄⁻ بطيء جداً بارداً مما يسبب وردية كاذبة مبكرة.',
          en: 'Oxalate–permanganate kinetics are sluggish below 55 °C, risking false endpoints.',
        },
      });
    }

    const v0Angle = run.v0EyeAngleDeg ?? run.eyeAngleDeg;
    const vfAngle = run.vfEyeAngleDeg ?? run.eyeAngleDeg;
    if (Math.abs(v0Angle) > 2 || Math.abs(vfAngle) > 2) {
      const pErr = Math.max(
        Math.abs(computeBuretteParallaxOffsetMl(v0Angle)),
        Math.abs(computeBuretteParallaxOffsetMl(vfAngle))
      );
      penalty += 6;
      findings.push({
        id: `${scene}-parallax`,
        category: 'measurement',
        severity: 'minor',
        penaltyPct: 6,
        title: {
          ar: `خطأ اختلاف المنظر في القراءة (${nameAr})`,
          en: `Burette Parallax Reading Error (${nameEn})`,
        },
        detail: {
          ar: `انحراف زاوية العين أزاح قراءة السحاحة بحوالي ±${pErr.toFixed(2)} mL.`,
          en: `Off-level eye angle shifted the recorded reading by ±${pErr.toFixed(2)} mL.`,
        },
      });
    }

    if (scene === 'scene3' && !run.starchAdded) {
      penalty += 10;
      findings.push({
        id: 'scene3-no-starch',
        category: 'indicator',
        severity: 'major',
        penaltyPct: 10,
        title: {
          ar: 'عدم إضافة كاشف النشاء 1%',
          en: 'Skipped 1% Starch Indicator',
        },
        detail: {
          ar: 'صعب تمييز نقطة التكافؤ بدقة من الأصفر القشّي دون مركب اليود–النشاء النيلي.',
          en: 'Detecting the endpoint without the deep indigo starch complex lowers sharpness.',
        },
      });
    } else if (scene === 'scene3' && run.starchPremature) {
      penalty += 14;
      findings.push({
        id: 'scene3-premature-starch',
        category: 'indicator',
        severity: 'major',
        penaltyPct: 14,
        title: {
          ar: 'إضافة النشاء مبكراً جداً',
          en: 'Premature Starch Addition',
        },
        detail: {
          ar: 'إضافة النشاء قبل 70% من التكافؤ كونت معقداً بطيئاً وسببت تجاوزاً بـ +4.5%.',
          en: 'Adding starch before 70% equivalence trapped iodine, overshooting by +4.5%.',
        },
      });
    }

    const overMl = run.deliveredMl - effVeq;
    if (overMl > ENDPOINT_OVERSHOOT_THRESHOLD_ML) {
      const pct = round2((overMl / nominalVeq) * 100);
      penalty += Math.min(18, Math.round(6 + pct * 1.5));
      findings.push({
        id: `${scene}-overshoot`,
        category: 'endpoint',
        severity: overMl > 1.2 ? 'critical' : 'major',
        penaltyPct: Math.min(18, Math.round(6 + pct * 1.5)),
        title: {
          ar: `تجاوز نقطة التكافؤ (+${overMl.toFixed(2)} mL في ${nameAr})`,
          en: `Endpoint Overshoot (+${overMl.toFixed(2)} mL in ${nameEn})`,
        },
        detail: {
          ar: `تم ضخ حجم زائد أدى إلى انحراف قدره +${pct.toFixed(2)}%.`,
          en: `Excess titrant added caused a +${pct.toFixed(2)}% positive volume error.`,
        },
      });
    }
  };

  inspectRun('scene1', state.s1, veq1Ml, 'تقييس KMnO₄', 'KMnO₄ Std');
  inspectRun('scene2', state.s2, veq2Ml, 'تقدير Fe²⁺', 'Fe²⁺ Assay');
  inspectRun('scene3', state.s3, veq3Ml, 'المعايرة اليودية', 'Iodometry');

  const studentKmno4M = parseNumericInput(state.calcKmno4Str);
  const studentFe2M = parseNumericInput(state.calcFe2Str);
  const studentI2M = parseNumericInput(state.calcI2Str);

  const errKmno4Pct = computePercentError(studentKmno4M, state.trueKmno4M);
  const errFe2Pct = computePercentError(studentFe2M, state.trueFe2M);
  const errI2Pct = computePercentError(studentI2M, state.trueI2M);

  const checkCalc = (
    id: string,
    err: number | null,
    labelAr: string,
    labelEn: string
  ) => {
    if (err === null) {
      penalty += 10;
      findings.push({
        id,
        category: 'calculation',
        severity: 'major',
        penaltyPct: 10,
        title: {
          ar: `قيمة حسابية مفقودة (${labelAr})`,
          en: `Missing Calculation (${labelEn})`,
        },
        detail: {
          ar: 'أدخل التركيز المحسوب في التقرير لإتمام فحص ضبط الجودة.',
          en: 'Enter the calculated molarity in the report to complete QC grading.',
        },
      });
    } else if (Math.abs(err) > REDOX_QC_TOLERANCE_PCT) {
      penalty += 10;
      findings.push({
        id,
        category: 'calculation',
        severity: Math.abs(err) > 5 ? 'critical' : 'major',
        penaltyPct: 10,
        title: {
          ar: `انحراف حسابي خارج ±1.5% (${labelAr})`,
          en: `Result Outside ±1.5% QC (${labelEn})`,
        },
        detail: {
          ar: `الخطأ النسبي المسجل هو ${err > 0 ? '+' : ''}${err.toFixed(2)}%.`,
          en: `Relative error recorded is ${err > 0 ? '+' : ''}${err.toFixed(2)}%.`,
        },
      });
    }
  };

  checkCalc('calc-kmno4', errKmno4Pct, '[KMnO₄]', '[KMnO₄]');
  checkCalc('calc-fe2', errFe2Pct, '[Fe²⁺]', '[Fe²⁺]');
  checkCalc('calc-i2', errI2Pct, '[I₂]', '[I₂]');

  const score = Math.max(0, Math.min(100, 100 - penalty));
  const passed =
    errKmno4Pct !== null &&
    Math.abs(errKmno4Pct) <= REDOX_QC_TOLERANCE_PCT &&
    errFe2Pct !== null &&
    Math.abs(errFe2Pct) <= REDOX_QC_TOLERANCE_PCT &&
    errI2Pct !== null &&
    Math.abs(errI2Pct) <= REDOX_QC_TOLERANCE_PCT &&
    !state.s1.mno2Precipitate &&
    !state.s2.mno2Precipitate &&
    score >= 70;

  return {
    passed,
    score,
    trueKmno4M: state.trueKmno4M,
    trueFe2M: state.trueFe2M,
    trueI2M: state.trueI2M,
    veq1Ml,
    veq2Ml,
    veq3Ml,
    studentKmno4M,
    studentFe2M,
    studentI2M,
    errKmno4Pct,
    errFe2Pct,
    errI2Pct,
    findings,
  };
}

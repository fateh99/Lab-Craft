import type { LocalizedText } from '../../types/lab';
import type { LabRunMode } from '../../types/labDiagnostics';

export interface QualAutopsyFinding {
  id: string;
  code: QualErrorCode;
  severity: 'critical' | 'major' | 'minor';
  impactPct: number;
  title: LocalizedText;
  whatWentWrong: LocalizedText;
  whyThisHappened: LocalizedText;
  whatIsCorrect: LocalizedText;
}

/* -------------------------------------------------------------------------- */
/* Types & Constants                                                          */
/* -------------------------------------------------------------------------- */

export type CationId = 'Ag+' | 'Pb2+' | 'Cu2+' | 'Fe3+';

export const ALL_CATIONS: readonly CationId[] = ['Ag+', 'Pb2+', 'Cu2+', 'Fe3+'] as const;

export type QualSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';

export type QualErrorCode =
  | 'WRONG_REAGENT_ORDER'
  | 'CENTRIFUGE_UNBALANCED'
  | 'DECANT_WITHOUT_CENTRIFUGE'
  | 'SKIPPED_HOT_WATER_SEPARATION'
  | 'INSUFFICIENT_NH3_EXCESS'
  | 'WRONG_CATION_ID'
  | 'WRONG_LE_CHATELIER_SIGN'
  | 'WRONG_KSP_CONDITION';

export type ReagentId =
  | 'conc_hcl'
  | 'h2o'
  | 'agno3'
  | 'hcl_6m'
  | 'hot_h2o'
  | 'ki_01m'
  | 'nh3_6m'
  | 'hno3_6m'
  | 'naoh_6m'
  | 'kscn_01m';

export interface ObservationLogEntry {
  id: string;
  scene: QualSceneId;
  timestamp: number;
  text: LocalizedText;
  accent?: 'pink' | 'blue' | 'yellow' | 'red' | 'white' | 'brown' | 'sludge' | 'neutral';
}

export interface QualTubeVisualState {
  liquidColor: string;
  liquidOpacity: number;
  precipitateColor: string | null;
  precipitateAmount: number; // 0..1
  pelletSettled: boolean;
  isMuddySludge?: boolean;
  phValue: number;
  tempC: number;
  volumeFill: number; // 0..1
}

export interface CobaltTubeState {
  /** 0 = pure pink [Co(H2O)6]2+, 1 = pure royal blue [CoCl4]2- */
  blueShift: number;
  clDrops: number;
  h2oDrops: number;
  agDrops: number;
  whiteAgClAmount: number; // 0..1 when AgNO3 removes Cl-
  tempC: number; // 0 (ice) .. 25 (room) .. 80 (hot)
  bathLocation: 'rack' | 'hot' | 'ice';
}

export interface Group1State {
  hclDrops: number;
  naohDistractorDrops: number;
  nh3PrematureDrops: number;
  hotWaterDrops: number;
  kiDrops: number;
  nh3OnPelletDrops: number;
  hno3OnPelletDrops: number;

  /** True chemical flags computed from trueUnknownIons + actions */
  precipitateFormed: boolean;
  agClPresentInPellet: boolean;
  pbCl2PresentInPellet: boolean;
  pbCl2DissolvedInHot: boolean;
  agClDissolvedInNh3: boolean;
  agClReprecipitated: boolean;
  muddySludge: boolean;
  pelletDisturbed: boolean;

  /** Physical bench workflow */
  heatedInHotBath: boolean;
  centrifugedStep1: boolean;
  centrifugedStep2: boolean;
  decantedS1: boolean;
  decantedS1WithoutSpin: boolean;
  decantedPb: boolean;
  s1Contaminated: boolean;

  /** Confirmed visual outcomes */
  pbYellowConfirmed: boolean;
  agWhiteConfirmed: boolean;

  /** Liquid fill states */
  unknownPh: number;
  unknownTempC: number;
  s1VolumeFill: number;
  pbVolumeFill: number;
  pbHasLiquid: boolean;
}

export interface Group2State {
  phCheckedAcid: boolean;
  phCheckedAlkaline: boolean;
  lastPhReading: number | null;
  naohDrops: number;
  nh3Drops: number;
  hclRedissolveDrops: number;
  kscnDrops: number;

  s1Ph: number;
  cuOh2Precipitated: boolean;
  feOh3Precipitated: boolean;
  cuComplexDissolved: boolean;
  feRedissolvedInHcl: boolean;
  feBloodRedConfirmed: boolean;
  cuSapphireDecanted: boolean;
  centrifugedGroup2: boolean;
  pelletDisturbed: boolean;
  s1VolumeFill: number;
  cuVolumeFill: number;
}

export interface QualLabState {
  mode: LabRunMode;
  scene: QualSceneId;
  trueUnknownIons: CationId[];
  errorsLog: QualErrorCode[];
  observations: ObservationLogEntry[];

  // Scene 1 — Le Chatelier Cobalt Equilibrium
  controlTube: CobaltTubeState;
  concTube: CobaltTubeState;
  thermalTube: CobaltTubeState;
  s1VisitedBlue: boolean;
  s1ReturnedPink: boolean;
  s1HotBlue: boolean;
  s1IcePink: boolean;

  // Scene 2 — Group I (Ag+, Pb2+)
  group1: Group1State;

  // Scene 3 — Group II / Transition Cations (Cu2+, Fe3+)
  group2: Group2State;

  // Scene 4 — Student diagnostic report
  guessedIons: Record<CationId, boolean | null>;
  leChatelierAnswer: 'endothermic' | 'exothermic' | null;
  kspConditionAnswer: 'q_gt_ksp' | 'q_lt_ksp' | 'q_eq_ksp' | null;
  submitted: boolean;
}

export interface QualEvaluationResult {
  passed: boolean;
  score: number;
  correctIonsCount: number;
  totalIons: number;
  leChatelierCorrect: boolean;
  kspCorrect: boolean;
  findings: QualAutopsyFinding[];
  ionBreakdown: Array<{
    ion: CationId;
    formula: string;
    isPresent: boolean;
    guessed: boolean | null;
    correct: boolean;
  }>;
}

/* -------------------------------------------------------------------------- */
/* Color & pH Helpers                                                         */
/* -------------------------------------------------------------------------- */

export function lerpHexColor(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const rA = (a >> 16) & 255;
  const gA = (a >> 8) & 255;
  const bA = a & 255;
  const rB = (b >> 16) & 255;
  const gB = (b >> 8) & 255;
  const bB = b & 255;
  const r = Math.round(rA + (rB - rA) * clamped);
  const g = Math.round(gA + (gB - gA) * clamped);
  const bl = Math.round(bA + (bB - bA) * clamped);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

/** Authentic cobalt complex color from [Co(H2O)6]2+ pink (#F472B6) -> [CoCl4]2- royal blue (#1D4ED8). */
export function getCobaltColor(blueShift: number): string {
  const t = Math.max(0, Math.min(1, blueShift));
  if (t < 0.5) {
    return lerpHexColor('#F472B6', '#7E22CE', t * 2);
  }
  return lerpHexColor('#7E22CE', '#1D4ED8', (t - 0.5) * 2);
}

/** Universal pH indicator paper strip tip color (pH 1 red -> pH 7 green -> pH 10+ deep blue/violet). */
export function getPhStripColor(ph: number): string {
  const clamped = Math.max(0, Math.min(14, ph));
  if (clamped <= 2) return '#DC2626';
  if (clamped <= 4) return '#F97316';
  if (clamped <= 5.5) return '#FACC15';
  if (clamped <= 7.5) return '#22C55E';
  if (clamped <= 9) return '#0EA5E9';
  if (clamped <= 10.5) return '#2563EB';
  return '#6D28D9';
}

/* -------------------------------------------------------------------------- */
/* Seeded Unknown Generation & Initial State                                  */
/* -------------------------------------------------------------------------- */

export function generateUnknownCations(
  mode: LabRunMode,
  seed?: number
): CationId[] {
  if (mode === 'guided') {
    return ['Ag+', 'Pb2+', 'Cu2+', 'Fe3+'];
  }
  // Exam Mode: secretly select 2 or 3 distinct cations from {Ag+, Pb2+, Cu2+, Fe3+}
  let s = seed !== undefined ? Math.abs(Math.floor(seed)) || 1 : Date.now();
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  const count = nextRand() < 0.5 ? 2 : 3;
  const pool: CationId[] = [...ALL_CATIONS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, count);
  return ALL_CATIONS.filter((ion) => chosen.includes(ion));
}

function appendError(list: QualErrorCode[], code: QualErrorCode): QualErrorCode[] {
  return list.includes(code) ? list : [...list, code];
}

export function createInitialQualState(
  mode: LabRunMode,
  seed?: number
): QualLabState {
  const trueUnknownIons = generateUnknownCations(mode, seed);
  const baseCobalt = (): CobaltTubeState => ({
    blueShift: 0,
    clDrops: 0,
    h2oDrops: 0,
    agDrops: 0,
    whiteAgClAmount: 0,
    tempC: 24,
    bathLocation: 'rack',
  });

  return {
    mode,
    scene: 'scene1',
    trueUnknownIons,
    errorsLog: [],
    observations: [],
    controlTube: baseCobalt(),
    concTube: baseCobalt(),
    thermalTube: baseCobalt(),
    s1VisitedBlue: false,
    s1ReturnedPink: false,
    s1HotBlue: false,
    s1IcePink: false,
    group1: {
      hclDrops: 0,
      naohDistractorDrops: 0,
      nh3PrematureDrops: 0,
      hotWaterDrops: 0,
      kiDrops: 0,
      nh3OnPelletDrops: 0,
      hno3OnPelletDrops: 0,
      precipitateFormed: false,
      agClPresentInPellet: false,
      pbCl2PresentInPellet: false,
      pbCl2DissolvedInHot: false,
      agClDissolvedInNh3: false,
      agClReprecipitated: false,
      muddySludge: false,
      pelletDisturbed: false,
      heatedInHotBath: false,
      centrifugedStep1: false,
      centrifugedStep2: false,
      decantedS1: false,
      decantedS1WithoutSpin: false,
      decantedPb: false,
      s1Contaminated: false,
      pbYellowConfirmed: false,
      agWhiteConfirmed: false,
      unknownPh: 3.5,
      unknownTempC: 24,
      s1VolumeFill: 0,
      pbVolumeFill: 0,
      pbHasLiquid: false,
    },
    group2: {
      phCheckedAcid: false,
      phCheckedAlkaline: false,
      lastPhReading: null,
      naohDrops: 0,
      nh3Drops: 0,
      hclRedissolveDrops: 0,
      kscnDrops: 0,
      s1Ph: 1.5,
      cuOh2Precipitated: false,
      feOh3Precipitated: false,
      cuComplexDissolved: false,
      feRedissolvedInHcl: false,
      feBloodRedConfirmed: false,
      cuSapphireDecanted: false,
      centrifugedGroup2: false,
      pelletDisturbed: false,
      s1VolumeFill: 0.56,
      cuVolumeFill: 0,
    },
    guessedIons: {
      'Ag+': null,
      'Pb2+': null,
      'Cu2+': null,
      'Fe3+': null,
    },
    leChatelierAnswer: null,
    kspConditionAnswer: null,
    submitted: false,
  };
}

function makeLog(
  scene: QualSceneId,
  ar: string,
  en: string,
  accent: ObservationLogEntry['accent'] = 'neutral'
): ObservationLogEntry {
  return {
    id: `${scene}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    scene,
    timestamp: Date.now(),
    text: { ar, en },
    accent,
  };
}

function addLogUnique(
  logs: ObservationLogEntry[],
  entry: ObservationLogEntry
): ObservationLogEntry[] {
  if (logs.length > 0 && logs[logs.length - 1].text.en === entry.text.en) return logs;
  if (logs.some((l) => l.scene === entry.scene && l.text.en === entry.text.en)) return logs;
  return [...logs.slice(-17), entry];
}

/* -------------------------------------------------------------------------- */
/* Scene 1: Le Chatelier Cobalt Equilibrium Physics                           */
/* -------------------------------------------------------------------------- */

export function applyDropToCobaltTube(
  state: QualLabState,
  target: 'conc' | 'thermal',
  reagent: ReagentId
): QualLabState {
  if (target !== 'conc') return state;
  const tube = { ...state.concTube };
  let observations = state.observations;
  let s1VisitedBlue = state.s1VisitedBlue;
  let s1ReturnedPink = state.s1ReturnedPink;

  if (reagent === 'conc_hcl') {
    tube.clDrops += 1;
    tube.blueShift = Math.min(1, tube.blueShift + 0.24);
    if (tube.blueShift >= 0.85) {
      s1VisitedBlue = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene1',
          'إضافة Conc. HCl حوّلت الأنبوب 1 إلى الأزرق الملكي [CoCl₄]²⁻ (إزاحة نحو اليمين).',
          'Conc. HCl shifted Tube 1 to royal blue [CoCl₄]²⁻ (equilibrium right).',
          'blue'
        )
      );
    }
  } else if (reagent === 'h2o') {
    tube.h2oDrops += 1;
    tube.blueShift = Math.max(0, tube.blueShift - 0.24);
    if (s1VisitedBlue && tube.blueShift <= 0.2) {
      s1ReturnedPink = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene1',
          'إضافة H₂O خففت تركيز Cl⁻ فأعادت الأنبوب 1 إلى الوردي [Co(H₂O)₆]²⁺.',
          'Adding H₂O diluted Cl⁻ and shifted Tube 1 back to pink [Co(H₂O)₆]²⁺.',
          'pink'
        )
      );
    }
  } else if (reagent === 'agno3') {
    tube.agDrops += 1;
    tube.blueShift = Math.max(0, tube.blueShift - 0.34);
    tube.whiteAgClAmount = Math.min(1, tube.whiteAgClAmount + 0.35);
    if (s1VisitedBlue && tube.blueShift <= 0.25) {
      s1ReturnedPink = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene1',
          'إضافة 0.1 M AgNO₃ أزالت أيونات Cl⁻ كراسب AgCl أبيض فأعادت المحلول للوردي.',
          '0.1 M AgNO₃ removed Cl⁻ as white AgCl precipitate, shifting equilibrium back to pink.',
          'white'
        )
      );
    }
  }

  return {
    ...state,
    concTube: tube,
    s1VisitedBlue,
    s1ReturnedPink,
    observations,
  };
}

export function stepCobaltThermalBath(
  state: QualLabState,
  location: 'rack' | 'hot' | 'ice',
  dtSec: number
): QualLabState {
  const tube = { ...state.thermalTube, bathLocation: location };
  let s1HotBlue = state.s1HotBlue;
  let s1IcePink = state.s1IcePink;
  let observations = state.observations;

  const targetTemp = location === 'hot' ? 80 : location === 'ice' ? 0 : 24;
  const targetShift = location === 'hot' ? 1 : location === 'ice' ? 0 : tube.blueShift;
  const rate = Math.min(1, dtSec * 1.45);
  tube.tempC = tube.tempC + (targetTemp - tube.tempC) * rate;
  if (location === 'hot') {
    tube.blueShift = Math.min(1, tube.blueShift + dtSec * 0.72);
    if (tube.blueShift >= 0.85) {
      s1HotBlue = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene1',
          'التسخين (80 °C) حوّل الأنبوب 2 للأزرق الملكي — التفاعل الأمامي ماص للحرارة (ΔH > 0).',
          'Heating (80 °C) turned Tube 2 royal blue — forward shift is endothermic (ΔH > 0).',
          'blue'
        )
      );
    }
  } else if (location === 'ice') {
    tube.blueShift = Math.max(0, tube.blueShift - dtSec * 0.78);
    if (s1HotBlue && tube.blueShift <= 0.18) {
      s1IcePink = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene1',
          'التبريد (0 °C) أعاد الأنبوب 2 إلى الوردي — انزياح عكسي طارد للحرارة.',
          'Ice bath cooling (0 °C) restored pink [Co(H₂O)₆]²⁺ (reverse exothermic shift).',
          'pink'
        )
      );
    }
  } else {
    tube.blueShift = tube.blueShift + (targetShift - tube.blueShift) * rate;
  }

  return {
    ...state,
    thermalTube: tube,
    s1HotBlue,
    s1IcePink,
    observations,
  };
}

/* -------------------------------------------------------------------------- */
/* Scene 2: Group I Selective Precipitation (Ag+ & Pb2+)                      */
/* -------------------------------------------------------------------------- */

export function applyDropToGroup1(
  state: QualLabState,
  target: 'unknown' | 'pb',
  reagent: ReagentId
): QualLabState {
  const g1 = { ...state.group1 };
  let errorsLog = state.errorsLog;
  let observations = state.observations;
  const hasAg = state.trueUnknownIons.includes('Ag+');
  const hasPb = state.trueUnknownIons.includes('Pb2+');
  const hasCu = state.trueUnknownIons.includes('Cu2+');
  const hasFe = state.trueUnknownIons.includes('Fe3+');

  if (target === 'pb') {
    if (reagent === 'ki_01m' && g1.pbHasLiquid) {
      g1.kiDrops += 1;
      if (hasPb && g1.decantedPb && g1.heatedInHotBath && !g1.muddySludge) {
        if (g1.kiDrops >= 2) {
          g1.pbYellowConfirmed = true;
          observations = addLogUnique(
            observations,
            makeLog(
              'scene2',
              'إضافة 0.1 M KI إلى أنبوب Pb أعطت راسب PbI₂ أصفر ذهبي لامع — تأكيد Pb²⁺.',
              '0.1 M KI produced dazzling golden-yellow PbI₂ precipitate — Pb²⁺ confirmed.',
              'yellow'
            )
          );
        }
      } else if (g1.kiDrops >= 2) {
        observations = addLogUnique(
          observations,
          makeLog(
            'scene2',
            'لا يوجد راسب PbI₂ أصفر ظاهر في أنبوب Pb (غياب Pb²⁺ أو فشل الفصل الساخن).',
            'No golden-yellow PbI₂ observed in Pb tube (Pb²⁺ absent or hot separation skipped).',
            'neutral'
          )
        );
      }
    }
    return { ...state, group1: g1, errorsLog, observations };
  }

  // Target: Unknown tube
  // Wrong-order check: NaOH or NH3 added BEFORE HCl
  if (!g1.decantedS1 && g1.hclDrops === 0 && (reagent === 'naoh_6m' || reagent === 'nh3_6m')) {
    if (reagent === 'naoh_6m') g1.naohDistractorDrops += 1;
    else g1.nh3PrematureDrops += 1;
    g1.muddySludge = true;
    g1.precipitateFormed = true;
    g1.unknownPh = reagent === 'naoh_6m' ? Math.min(12, g1.unknownPh + 2.2) : Math.min(10.5, g1.unknownPh + 1.6);
    errorsLog = appendError(errorsLog, 'WRONG_REAGENT_ORDER');
    observations = addLogUnique(
      observations,
      makeLog(
        'scene2',
        'تحذير كيميائي: إضافة قاعدة قبل HCl كوّنت راسباً طينياً مختلطاً من الهيدروكسيدات يعيق فصل المجموعة الأولى.',
        'Base added before HCl precipitated mixed hydroxides (murky sludge), ruining Group I separation.',
        'sludge'
      )
    );
    return { ...state, group1: g1, errorsLog, observations };
  }

  if (reagent === 'hcl_6m' && !g1.decantedS1) {
    g1.hclDrops += 1;
    g1.unknownPh = Math.max(1.2, g1.unknownPh - 0.55);
    if (!g1.muddySludge && (hasAg || hasPb) && g1.hclDrops >= 2) {
      g1.precipitateFormed = true;
      g1.agClPresentInPellet = hasAg;
      g1.pbCl2PresentInPellet = hasPb;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene2',
          'تفاعل 6 M HCl: تكوّن راسب أبيض متخثّر (AgCl/PbCl₂) لأن Q > K_sp.',
          '6 M HCl formed curdy white precipitate (AgCl/PbCl₂) as Q > K_sp.',
          'white'
        )
      );
    } else if (!hasAg && !hasPb && g1.hclDrops >= 3) {
      observations = addLogUnique(
        observations,
        makeLog(
          'scene2',
          'إضافة 6 M HCl لم تكوّن راسباً أبيض — لا توجد أيونات المجموعة الأولى (Ag⁺ أو Pb²⁺).',
          'No white precipitate with 6 M HCl — Group I ions (Ag⁺, Pb²⁺) appear absent.',
          'neutral'
        )
      );
    }
  } else if (reagent === 'hot_h2o' && g1.decantedS1) {
    g1.hotWaterDrops += 1;
    g1.unknownTempC = Math.min(82, g1.unknownTempC + 10);
    if (g1.heatedInHotBath && g1.pbCl2PresentInPellet) {
      g1.pbCl2DissolvedInHot = true;
    }
  } else if (reagent === 'nh3_6m' && g1.decantedS1) {
    g1.nh3OnPelletDrops += 1;
    g1.unknownPh = Math.min(10.8, g1.unknownPh + 1.8);
    if (g1.nh3OnPelletDrops >= 2 && g1.agClPresentInPellet && !g1.muddySludge) {
      g1.agClDissolvedInNh3 = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene2',
          'إضافة 6 M NH₃ أذابت راسب AgCl بتكوين المعقد [Ag(NH₃)₂]⁺.',
          '6 M NH₃ dissolved white AgCl by forming soluble [Ag(NH₃)₂]⁺.',
          'neutral'
        )
      );
    }
  } else if (reagent === 'hno3_6m' && g1.decantedS1) {
    g1.hno3OnPelletDrops += 1;
    g1.unknownPh = Math.max(1.4, g1.unknownPh - 2.2);
    if (g1.agClDissolvedInNh3 && g1.hno3OnPelletDrops >= 2 && !g1.muddySludge) {
      g1.agClReprecipitated = true;
      g1.agWhiteConfirmed = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene2',
          'تحميض بـ 6 M HNO₃ أعاد ترسيب AgCl الأبيض — تأكيد قطعي لـ Ag⁺.',
          'Acidifying with 6 M HNO₃ re-precipitated white AgCl — Ag⁺ confirmed.',
          'white'
        )
      );
    }
  } else if (reagent === 'naoh_6m' && g1.decantedS1) {
    g1.naohDistractorDrops += 1;
    if (hasCu || hasFe) {
      g1.muddySludge = true;
    }
    errorsLog = appendError(errorsLog, 'WRONG_REAGENT_ORDER');
    observations = addLogUnique(
      observations,
      makeLog(
        'scene2',
        'استخدام 6 M NaOH في المجموعة الأولى غير صحيح ويُشوّش فصل الراسب الأبيض.',
        '6 M NaOH in Group I is incorrect and disrupts selective chloride separation.',
        'sludge'
      )
    );
  }

  return { ...state, group1: g1, errorsLog, observations };
}

export function spinCentrifuge(
  state: QualLabState,
  scene: 'scene2' | 'scene3',
  hasCounterbalance: boolean
): { nextState: QualLabState; imbalanced: boolean } {
  let errorsLog = state.errorsLog;
  let observations = state.observations;

  if (!hasCounterbalance) {
    errorsLog = appendError(errorsLog, 'CENTRIFUGE_UNBALANCED');
    observations = addLogUnique(
      observations,
      makeLog(
        scene,
        'خطأ سلامة جهاز الطرد: تشغيل بدون أنبوب موازنة سبّب اهتزازاً وتشتت الراسب.',
        'Centrifuge safety error: unbalanced spin vibrated the rotor and disturbed the pellet.',
        'brown'
      )
    );
    if (scene === 'scene2') {
      return {
        nextState: {
          ...state,
          errorsLog,
          observations,
          group1: { ...state.group1, pelletDisturbed: true },
        },
        imbalanced: true,
      };
    }
    return {
      nextState: {
        ...state,
        errorsLog,
        observations,
        group2: { ...state.group2, pelletDisturbed: true },
      },
      imbalanced: true,
    };
  }

  if (scene === 'scene2') {
    const g1 = { ...state.group1, pelletDisturbed: false };
    if (!g1.decantedS1) g1.centrifugedStep1 = true;
    else g1.centrifugedStep2 = true;
    observations = addLogUnique(
      observations,
      makeLog(
        'scene2',
        'اكتمل الطرد المركزي المتوازن وتجمّع الراسب في قاع الأنبوب.',
        'Balanced centrifugation packed the precipitate cleanly at the bottom.',
        'white'
      )
    );
    return {
      nextState: { ...state, group1: g1, observations },
      imbalanced: false,
    };
  }

  return {
    nextState: {
      ...state,
      group2: { ...state.group2, centrifugedGroup2: true, pelletDisturbed: false },
      observations: addLogUnique(
        observations,
        makeLog(
          'scene3',
          'فُصل راسب Fe(OH)₃ الصدئ عن الرائق الأزرق الياقوتي [Cu(NH₃)₄]²⁺ بالطرد المتوازن.',
          'Balanced spin separated rust-brown Fe(OH)₃ from sapphire [Cu(NH₃)₄]²⁺ supernatant.',
          'blue'
        )
      ),
    },
    imbalanced: false,
  };
}

export function decantGroup1(
  state: QualLabState,
  target: 's1' | 'pb'
): QualLabState {
  const g1 = { ...state.group1 };
  let errorsLog = state.errorsLog;
  let observations = state.observations;

  if (target === 's1') {
    if (g1.decantedS1) return state;
    if (g1.precipitateFormed && (!g1.centrifugedStep1 || g1.pelletDisturbed)) {
      g1.decantedS1WithoutSpin = true;
      g1.s1Contaminated = true;
      errorsLog = appendError(errorsLog, 'DECANT_WITHOUT_CENTRIFUGE');
      observations = addLogUnique(
        observations,
        makeLog(
          'scene2',
          'السكب دون طرد مركزي متوازن نقل جزءاً من الراسب الصلب إلى الرائق S1 ولوّث المرحلة 3.',
          'Decanting without balanced centrifugation spilled precipitate solids into Supernatant S1.',
          'sludge'
        )
      );
    } else {
      observations = addLogUnique(
        observations,
        makeLog(
          'scene2',
          'تم سكب الرائق S1 بعناية لحفظ كاتيونات Cu²⁺ وFe³⁺ للمرحلة 3.',
          'Decanted clear Supernatant S1 safely, keeping Cu²⁺ and Fe³⁺ for Scene 3.',
          'neutral'
        )
      );
    }
    g1.decantedS1 = true;
    g1.s1VolumeFill = 0.56;
    return {
      ...state,
      group1: g1,
      group2: { ...state.group2, s1VolumeFill: 0.56 },
      errorsLog,
      observations,
    };
  }

  // target === 'pb'
  if (g1.decantedPb) return state;
  if (!g1.heatedInHotBath) {
    errorsLog = appendError(errorsLog, 'SKIPPED_HOT_WATER_SEPARATION');
    observations = addLogUnique(
      observations,
      makeLog(
        'scene2',
        'تخطّي الحمام الساخن (85 °C) أبقى PbCl₂ عالقاً مع AgCl، ما يسبب نتيجة سلبية كاذبة لـ Pb²⁺.',
        'Skipping Hot Bath (85 °C) trapped PbCl₂ with AgCl, risking a false-negative Pb²⁺ test.',
        'neutral'
      )
    );
  } else {
    g1.pbCl2DissolvedInHot = g1.pbCl2PresentInPellet;
    observations = addLogUnique(
      observations,
      makeLog(
        'scene2',
        'سُكب محلول PbCl₂ الساخن إلى أنبوب Pb وهو جاهز لاختبار 0.1 M KI.',
        'Hot PbCl₂ liquid decanted into Pb tube — ready for the 0.1 M KI test.',
        'neutral'
      )
    );
  }
  g1.decantedPb = true;
  g1.pbHasLiquid = true;
  g1.pbVolumeFill = 0.45;
  return { ...state, group1: g1, errorsLog, observations };
}

export function heatGroup1Tube(state: QualLabState, dtSec: number): QualLabState {
  const g1 = { ...state.group1 };
  g1.unknownTempC = Math.min(85, g1.unknownTempC + dtSec * 45);
  if (g1.unknownTempC >= 78) {
    g1.heatedInHotBath = true;
    if (g1.pbCl2PresentInPellet) {
      g1.pbCl2DissolvedInHot = true;
    }
    return {
      ...state,
      group1: g1,
      observations: addLogUnique(
        state.observations,
        makeLog(
          'scene2',
          'التسخين عند 85 °C أذاب PbCl₂ وبقي AgCl صلباً (فرق ذائبية K_sp).',
          'Heating at 85 °C selectively dissolved PbCl₂ while AgCl stayed solid.',
          'white'
        )
      ),
    };
  }
  return { ...state, group1: g1 };
}

/* -------------------------------------------------------------------------- */
/* Scene 3: Transition Cations (Cu2+ & Fe3+) & pH Control                     */
/* -------------------------------------------------------------------------- */

export function measurePhStrip(state: QualLabState): QualLabState {
  const g2 = { ...state.group2 };
  g2.lastPhReading = g2.s1Ph;
  if (g2.s1Ph <= 3.0) g2.phCheckedAcid = true;
  if (g2.s1Ph >= 8.5) g2.phCheckedAlkaline = true;
  return {
    ...state,
    group2: g2,
    observations: addLogUnique(
      state.observations,
      makeLog(
        'scene3',
        `قياس شريط pH للرائق S1: pH = ${g2.s1Ph.toFixed(1)}.`,
        `pH indicator strip reading on S1: pH = ${g2.s1Ph.toFixed(1)}.`,
        'neutral'
      )
    ),
  };
}

export function applyDropToGroup2(
  state: QualLabState,
  reagent: ReagentId
): QualLabState {
  const g2 = { ...state.group2 };
  let errorsLog = state.errorsLog;
  let observations = state.observations;
  const hasCu = state.trueUnknownIons.includes('Cu2+');
  const hasFe = state.trueUnknownIons.includes('Fe3+');

  if (reagent === 'naoh_6m') {
    g2.naohDrops += 1;
    g2.s1Ph = Math.min(11.0, g2.s1Ph + 2.5);
    if (g2.s1Ph >= 8.5) {
      if (hasCu) g2.cuOh2Precipitated = true;
      if (hasFe) g2.feOh3Precipitated = true;
      if (hasCu || hasFe) {
        observations = addLogUnique(
          observations,
          makeLog(
            'scene3',
            `عند pH ≈ ${g2.s1Ph.toFixed(1)} ترسّب ${
              hasCu && hasFe
                ? 'Cu(OH)₂ الأزرق السماوي وFe(OH)₃ البني الصدئ'
                : hasCu
                  ? 'Cu(OH)₂ الأزرق السماوي'
                  : 'Fe(OH)₃ البني الصدئ'
            }.`,
            `At pH ≈ ${g2.s1Ph.toFixed(1)}, precipitated ${
              hasCu && hasFe
                ? 'sky-blue Cu(OH)₂ and rust-brown Fe(OH)₃'
                : hasCu
                  ? 'sky-blue Cu(OH)₂'
                  : 'rust-brown Fe(OH)₃'
            }.`,
            hasFe ? 'brown' : 'blue'
          )
        );
      }
    }
  } else if (reagent === 'nh3_6m') {
    g2.nh3Drops += 1;
    g2.s1Ph = Math.min(11.8, g2.s1Ph + 0.9);
    if (g2.s1Ph >= 10.0 && g2.nh3Drops >= 3 && g2.cuOh2Precipitated) {
      g2.cuComplexDissolved = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene3',
          'فائض 6 M NH₃ (pH ≥ 10) أذاب Cu(OH)₂ مكوناً محلولاً أزرق ياقوتياً [Cu(NH₃)₄]²⁺.',
          'Excess 6 M NH₃ (pH ≥ 10) redissolved Cu(OH)₂ into deep sapphire [Cu(NH₃)₄]²⁺.',
          'blue'
        )
      );
    } else if (g2.nh3Drops >= 2 && g2.s1Ph < 10.0 && g2.cuOh2Precipitated) {
      errorsLog = appendError(errorsLog, 'INSUFFICIENT_NH3_EXCESS');
    }
  } else if (reagent === 'hcl_6m') {
    g2.hclRedissolveDrops += 1;
    g2.s1Ph = Math.max(1.2, g2.s1Ph - 2.6);
    if (g2.hclRedissolveDrops >= 2 && g2.feOh3Precipitated) {
      g2.feRedissolvedInHcl = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene3',
          'أذاب 6 M HCl راسب Fe(OH)₃ الصدئ لإطلاق أيونات Fe³⁺ الحرة.',
          '6 M HCl redissolved rust-brown Fe(OH)₃ to release free Fe³⁺ ions.',
          'neutral'
        )
      );
    }
  } else if (reagent === 'kscn_01m') {
    g2.kscnDrops += 1;
    if (g2.feRedissolvedInHcl && hasFe && g2.kscnDrops >= 1) {
      g2.feBloodRedConfirmed = true;
      observations = addLogUnique(
        observations,
        makeLog(
          'scene3',
          'إضافة 0.1 M KSCN أعطت لوناً أحمر دموياً داكناً [Fe(SCN)]²⁺ — تأكيد Fe³⁺.',
          '0.1 M KSCN produced instant blood-red [Fe(SCN)]²⁺ — Fe³⁺ confirmed.',
          'red'
        )
      );
    } else if (g2.kscnDrops >= 2) {
      observations = addLogUnique(
        observations,
        makeLog(
          'scene3',
          'لم يظهر اللون الأحمر الدموي [Fe(SCN)]²⁺ (إما غياب Fe³⁺ أو عدم إذابة الراسب بـ HCl).',
          'No blood-red [Fe(SCN)]²⁺ formed (Fe³⁺ absent or Fe(OH)₃ not acidified first).',
          'neutral'
        )
      );
    }
  }

  return { ...state, group2: g2, errorsLog, observations };
}

export function decantGroup2Cu(state: QualLabState): QualLabState {
  const g2 = { ...state.group2 };
  let errorsLog = state.errorsLog;
  let observations = state.observations;

  if (g2.cuSapphireDecanted) return state;

  if (g2.cuOh2Precipitated && g2.s1Ph < 10.0) {
    errorsLog = appendError(errorsLog, 'INSUFFICIENT_NH3_EXCESS');
    observations = addLogUnique(
      observations,
      makeLog(
        'scene3',
        'السكب قبل إضافة فائض 6 M NH₃ (pH < 10) أبقى Cu(OH)₂ مترسباً دون تكوين الأزرق الياقوتي.',
        'Decanting before excess 6 M NH₃ (pH < 10) left Cu(OH)₂ undissolved.',
        'blue'
      )
    );
  } else if (g2.feOh3Precipitated && (!g2.centrifugedGroup2 || g2.pelletDisturbed)) {
    errorsLog = appendError(errorsLog, 'DECANT_WITHOUT_CENTRIFUGE');
    observations = addLogUnique(
      observations,
      makeLog(
        'scene3',
        'سكب محلول Cu دون طرد مركزي متوازن نقل جزيئات Fe(OH)₃ إلى أنبوب Cu.',
        'Decanting without balanced spin carried Fe(OH)₃ solids into the Cu tube.',
        'brown'
      )
    );
  } else if (g2.cuComplexDissolved) {
    observations = addLogUnique(
      observations,
      makeLog(
        'scene3',
        'سُكب محلول [Cu(NH₃)₄]²⁺ الأزرق الياقوتي إلى أنبوب Cu — تأكيد Cu²⁺.',
        'Decanted deep sapphire [Cu(NH₃)₄]²⁺ into Cu tube — Cu²⁺ confirmed.',
        'blue'
      )
    );
  }

  g2.cuSapphireDecanted = true;
  g2.cuVolumeFill = 0.48;
  g2.s1VolumeFill = 0.28;
  return { ...state, group2: g2, errorsLog, observations };
}

/* -------------------------------------------------------------------------- */
/* Derived Visual States for QualitativeTestTubeSVG                           */
/* -------------------------------------------------------------------------- */

export function getGroup1TubeVisuals(state: QualLabState): {
  unknown: QualTubeVisualState;
  s1: QualTubeVisualState;
  pb: QualTubeVisualState;
} {
  const { group1: g1, trueUnknownIons: ions } = state;
  const hasCu = ions.includes('Cu2+');
  const hasFe = ions.includes('Fe3+');

  // Unknown tube initial tint hints subtly at Cu2+ (pale aqua) / Fe3+ (pale amber) before decanting
  let unknownLiquid = '#E0F2FE';
  let unknownOpacity = 0.48;
  if (!g1.decantedS1) {
    if (hasCu && hasFe) {
      unknownLiquid = '#99F6E4';
      unknownOpacity = 0.56;
    } else if (hasCu) {
      unknownLiquid = '#7DD3FC';
      unknownOpacity = 0.55;
    } else if (hasFe) {
      unknownLiquid = '#FDE68A';
      unknownOpacity = 0.58;
    }
  } else {
    unknownLiquid = g1.heatedInHotBath ? '#FEF9C3' : '#F1F5F9';
    unknownOpacity = 0.42;
  }

  let unknownPrecipColor: string | null = null;
  let unknownPrecipAmount = 0;
  if (g1.muddySludge) {
    unknownLiquid = '#78716C';
    unknownOpacity = 0.85;
    unknownPrecipColor = '#57534E';
    unknownPrecipAmount = 0.85;
  } else if (g1.agClReprecipitated) {
    unknownPrecipColor = '#F8FAFC';
    unknownPrecipAmount = 0.82;
  } else if (g1.agClDissolvedInNh3 && (!g1.pbCl2PresentInPellet || g1.pbCl2DissolvedInHot)) {
    unknownPrecipColor = null;
    unknownPrecipAmount = 0;
  } else if (g1.precipitateFormed) {
    unknownPrecipColor = '#F8FAFC';
    unknownPrecipAmount =
      g1.pbCl2DissolvedInHot && !g1.agClPresentInPellet
        ? 0.08
        : g1.pbCl2DissolvedInHot
          ? 0.45
          : 0.78;
  }

  const unknown: QualTubeVisualState = {
    liquidColor: unknownLiquid,
    liquidOpacity: unknownOpacity,
    precipitateColor: unknownPrecipColor,
    precipitateAmount: unknownPrecipAmount,
    pelletSettled:
      (!g1.decantedS1 ? g1.centrifugedStep1 : g1.centrifugedStep2 || g1.decantedPb) &&
      !g1.pelletDisturbed,
    isMuddySludge: g1.muddySludge,
    phValue: g1.unknownPh,
    tempC: g1.unknownTempC,
    volumeFill: g1.decantedS1 ? (g1.hotWaterDrops > 0 ? 0.46 : 0.25) : 0.62,
  };

  const s1: QualTubeVisualState = {
    liquidColor: g1.s1Contaminated
      ? '#A8A29E'
      : hasCu && hasFe
        ? '#99F6E4'
        : hasCu
          ? '#7DD3FC'
          : hasFe
            ? '#FDE68A'
            : '#E0F2FE',
    liquidOpacity: g1.s1Contaminated ? 0.78 : 0.56,
    precipitateColor: g1.s1Contaminated ? '#F8FAFC' : null,
    precipitateAmount: g1.s1Contaminated ? 0.32 : 0,
    pelletSettled: false,
    phValue: 1.5,
    tempC: 24,
    volumeFill: g1.s1VolumeFill,
  };

  const pb: QualTubeVisualState = {
    liquidColor: g1.pbYellowConfirmed ? '#FEF08A' : '#F1F5F9',
    liquidOpacity: g1.pbYellowConfirmed ? 0.72 : 0.45,
    precipitateColor: g1.pbYellowConfirmed ? '#FACC15' : null,
    precipitateAmount: g1.pbYellowConfirmed ? 0.85 : 0,
    pelletSettled: false,
    phValue: 4.5,
    tempC: 45,
    volumeFill: g1.pbVolumeFill,
  };

  return { unknown, s1, pb };
}

export function getGroup2TubeVisuals(state: QualLabState): {
  s1: QualTubeVisualState;
  cu: QualTubeVisualState;
} {
  const { group2: g2, group1: g1, trueUnknownIons: ions } = state;
  const hasCu = ions.includes('Cu2+');
  const hasFe = ions.includes('Fe3+');

  let s1Liquid =
    g1.s1Contaminated
      ? '#A8A29E'
      : hasCu && hasFe
        ? '#99F6E4'
        : hasCu
          ? '#7DD3FC'
          : hasFe
            ? '#FDE68A'
            : '#E0F2FE';
  let s1Opacity = g1.s1Contaminated ? 0.76 : 0.56;
  let precipColor: string | null = g1.s1Contaminated ? '#F8FAFC' : null;
  let precipAmt = g1.s1Contaminated ? 0.25 : 0;

  if (g2.feBloodRedConfirmed) {
    s1Liquid = '#991B1B';
    s1Opacity = 0.92;
    precipColor = null;
    precipAmt = 0;
  } else if (g2.feRedissolvedInHcl) {
    s1Liquid = '#F59E0B';
    s1Opacity = 0.74;
    precipColor = null;
    precipAmt = 0;
  } else if (g2.cuComplexDissolved && !g2.cuSapphireDecanted) {
    s1Liquid = '#1E3A8A';
    s1Opacity = 0.88;
    if (g2.feOh3Precipitated) {
      precipColor = '#9A3412';
      precipAmt = 0.65;
    } else {
      precipColor = null;
      precipAmt = 0;
    }
  } else if (g2.cuSapphireDecanted && g2.feOh3Precipitated) {
    s1Liquid = '#F8FAFC';
    s1Opacity = 0.42;
    precipColor = '#9A3412';
    precipAmt = 0.72;
  } else if (g2.feOh3Precipitated && g2.cuOh2Precipitated) {
    s1Liquid = '#BAE6FD';
    s1Opacity = 0.55;
    precipColor = '#9A3412';
    precipAmt = 0.78;
  } else if (g2.feOh3Precipitated) {
    s1Liquid = '#FED7AA';
    s1Opacity = 0.55;
    precipColor = '#9A3412';
    precipAmt = 0.74;
  } else if (g2.cuOh2Precipitated) {
    s1Liquid = '#BAE6FD';
    s1Opacity = 0.62;
    precipColor = '#38BDF8';
    precipAmt = 0.72;
  }

  return {
    s1: {
      liquidColor: s1Liquid,
      liquidOpacity: s1Opacity,
      precipitateColor: precipColor,
      precipitateAmount: precipAmt,
      pelletSettled: g2.centrifugedGroup2 && !g2.pelletDisturbed,
      phValue: g2.s1Ph,
      tempC: 24,
      volumeFill: g2.s1VolumeFill,
    },
    cu: {
      liquidColor: g2.cuComplexDissolved ? '#1E3A8A' : '#E0F2FE',
      liquidOpacity: g2.cuComplexDissolved ? 0.92 : 0.45,
      precipitateColor:
        g2.cuSapphireDecanted && g2.feOh3Precipitated && !g2.centrifugedGroup2
          ? '#9A3412'
          : null,
      precipitateAmount:
        g2.cuSapphireDecanted && g2.feOh3Precipitated && !g2.centrifugedGroup2
          ? 0.25
          : 0,
      pelletSettled: false,
      phValue: 10.6,
      tempC: 24,
      volumeFill: g2.cuVolumeFill,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Scene 4: Final Evaluation & ChemPostLabAutopsy Findings                    */
/* -------------------------------------------------------------------------- */

const ERROR_DETAILS: Record<
  QualErrorCode,
  Omit<QualAutopsyFinding, 'id' | 'code'>
> = {
  WRONG_REAGENT_ORDER: {
    severity: 'critical',
    title: {
      ar: 'ترتيب كواشف خاطئ (إضافة قاعدة قبل HCl)',
      en: 'Wrong Reagent Order (Base Before HCl)',
    },
    whatWentWrong: {
      ar: 'أُضيف NaOH أو NH₃ قبل HCl في المرحلة 2.',
      en: 'NaOH or NH₃ was added before 6 M HCl in Scene 2.',
    },
    whyThisHappened: {
      ar: 'رفع الـ pH مبكراً يرسب جميع هيدروكسيدات الكاتيونات معاً على هيئة راسب طيني مختلط يعيق فصل AgCl وPbCl₂.',
      en: 'Raising pH prematurely co-precipitates hydroxides as murky sludge, ruining Group I chloride selectivity.',
    },
    whatIsCorrect: {
      ar: 'أضف دائماً 6 M HCl أولاً لفصل أيونات المجموعة الأولى (Ag⁺, Pb²⁺) قبل استخدام أي قاعدة.',
      en: 'Always add 6 M HCl first to selectively precipitate Group I chlorides before adjusting pH.',
    },
    impactPct: -20,
  },
  CENTRIFUGE_UNBALANCED: {
    severity: 'critical',
    title: {
      ar: 'تشغيل جهاز الطرد المركزي دون موازنة',
      en: 'Unbalanced Centrifuge Operation',
    },
    whatWentWrong: {
      ar: 'دار جهاز الطرد المركزي بأنبوب واحد فقط دون أنبوب موازنة مقابل.',
      en: 'The centrifuge rotor spun with only one tube and no counterbalance.',
    },
    whyThisHappened: {
      ar: 'غياب التوازن يولّد اهتزازاً خطيراً يمنع تكتّل الراسب في القاع ويمزج الطور الصلب بالسائل.',
      en: 'Rotor imbalance creates mechanical vibration that disturbs pellet packing and risks tube breakage.',
    },
    whatIsCorrect: {
      ar: 'ضع دائماً أنبوب موازنة بالماء في الفتحة المقابلة تماماً قبل إغلاق الغطاء والتدوير.',
      en: 'Always place a water counterbalance tube in the directly opposite slot before spinning.',
    },
    impactPct: -15,
  },
  DECANT_WITHOUT_CENTRIFUGE: {
    severity: 'critical',
    title: {
      ar: 'السكب دون طرد مركزي متوازن',
      en: 'Decanting Without Balanced Centrifugation',
    },
    whatWentWrong: {
      ar: 'سُكب السائل الرائق بينما كان الراسب الصلب لا يزال معلقاً.',
      en: 'Supernatant was decanted while precipitate remained suspended.',
    },
    whyThisHappened: {
      ar: 'تنتقل حبيبات الراسب إلى الأنبوب التالي فتلوّث الرائق S1 أو أنبوب Cu وتشوش الاختبارات اللاحقة.',
      en: 'Suspended solids carry over into the receiving tube, contaminating downstream cation tests.',
    },
    whatIsCorrect: {
      ar: 'نفّذ الطرد المركزي المتوازن أولاً حتى يستقر الراسب ثم اسكب الرائق بهدوء.',
      en: 'Complete a balanced spin until a tight pellet forms before decanting the supernatant.',
    },
    impactPct: -15,
  },
  SKIPPED_HOT_WATER_SEPARATION: {
    severity: 'critical',
    title: {
      ar: 'تخطّي الحمام المائي الساخن (85 °C) لفصل PbCl₂',
      en: 'Skipped Hot Water Bath (85 °C) Separation',
    },
    whatWentWrong: {
      ar: 'سُكب محلول اختبار Pb دون تسخين الراسب في الحمام الساخن.',
      en: 'The Pb tube was decanted without heating the Group I pellet at 85 °C.',
    },
    whyThisHappened: {
      ar: 'يذوب PbCl₂ في الماء الساخن (85 °C) بينما يبقى AgCl صلباً؛ دون تسخين يبقى الرصاص محبوساً.',
      en: 'PbCl₂ dissolves in hot water (85 °C) while AgCl remains insoluble; cold water leaves Pb²⁺ trapped.',
    },
    whatIsCorrect: {
      ar: 'أضف ماءً ساخناً ثم ثبّت الأنبوب في الحمام الساخن (85 °C) قبل الطرد وسكب السائل لاختبار KI.',
      en: 'Add hot H₂O and heat in the 85 °C bath before spinning and decanting into the Pb tube for KI testing.',
    },
    impactPct: -15,
  },
  INSUFFICIENT_NH3_EXCESS: {
    severity: 'major',
    title: {
      ar: 'نقص فائض 6 M NH₃ (pH < 10)',
      en: 'Insufficient Excess 6 M NH₃ (pH < 10)',
    },
    whatWentWrong: {
      ar: 'لم يبلغ محلول S1 فائض الأمونيا الكافي (pH ≥ 10) قبل سكب Cu.',
      en: 'S1 lacked excess 6 M NH₃ (pH < 10) when attempting to separate Cu²⁺.',
    },
    whyThisHappened: {
      ar: 'يحتاج إعادة إذابة Cu(OH)₂ وتكوين معقد [Cu(NH₃)₄]²⁺ الأزرق الياقوتي إلى فائض واضح من NH₃ عند pH ≥ 10.',
      en: 'Redissolving Cu(OH)₂ as sapphire [Cu(NH₃)₄]²⁺ requires excess NH₃ at pH ≥ 10.',
    },
    whatIsCorrect: {
      ar: 'أضف فائضاً من 6 M NH₃ وتحقق بشريط pH من تجاوز 10 قبل الطرد وسكب أنبوب Cu.',
      en: 'Add excess 6 M NH₃ and confirm pH ≥ 10 with the indicator strip before spinning and decanting.',
    },
    impactPct: -10,
  },
  WRONG_CATION_ID: {
    severity: 'critical',
    title: {
      ar: 'تحديد غير مطابق لهوية الكاتيونات المجهولة',
      en: 'Incorrect Unknown Cation Identification',
    },
    whatWentWrong: {
      ar: 'اختلفت إجابتك عن التركيب الحقيقي للعينة المجهولة.',
      en: 'One or more ion calls did not match the true unknown sample.',
    },
    whyThisHappened: {
      ar: 'قد يكون خطأً في الفصل (نقل راسب/تخطي تسخين) أو خطأً في قراءة اللون الكاشف.',
      en: 'Missed precipitation, cross-contamination, or misread confirmatory colors caused a false call.',
    },
    whatIsCorrect: {
      ar: 'طابق كل لون كاشف: PbI₂ أصفر ذهبي، AgCl أبيض معاد، [Cu(NH₃)₄]²⁺ أزرق ياقوتي، [Fe(SCN)]²⁺ أحمر دموي.',
      en: 'Match confirmatory colors: golden PbI₂, re-precipitated white AgCl, sapphire [Cu(NH₃)₄]²⁺, blood-red [Fe(SCN)]²⁺.',
    },
    impactPct: -20,
  },
  WRONG_LE_CHATELIER_SIGN: {
    severity: 'minor',
    title: {
      ar: 'تفسير حراري خاطئ لمبدأ لو شاتيليه',
      en: 'Incorrect Le Chatelier Thermal Interpretation',
    },
    whatWentWrong: {
      ar: 'لم يُحدَّد التفاعل الأمامي لتحوّل الكوبالت إلى الأزرق كـ ماص للحرارة (ΔH > 0).',
      en: 'The pink-to-blue cobalt equilibrium shift was not identified as endothermic (ΔH > 0).',
    },
    whyThisHappened: {
      ar: 'التسخين (80 °C) يدفع الاتزان نحو الأزرق [CoCl₄]²⁻، مما يثبت أن الحرارة تُمتص في الاتجاه الأمامي.',
      en: 'Heating (80 °C) drives the equilibrium right toward blue [CoCl₄]²⁻, proving ΔH > 0.',
    },
    whatIsCorrect: {
      ar: 'اختر "ماص للحرارة (ΔH > 0)".',
      en: 'Select Endothermic (ΔH > 0).',
    },
    impactPct: -8,
  },
  WRONG_KSP_CONDITION: {
    severity: 'minor',
    title: {
      ar: 'شرط الترسيب (Q مقابل K_sp) غير صحيح',
      en: 'Incorrect Precipitation Criterion (Q vs. K_sp)',
    },
    whatWentWrong: {
      ar: 'لم يُختر الشرط الصحيح لحدوث الترسيب.',
      en: 'The thermodynamic condition for precipitate formation was incorrect.',
    },
    whyThisHappened: {
      ar: 'يبدأ الترسيب عندما يتجاوز حاصل الأيونات Q ثابت حاصل الذائبية K_sp.',
      en: 'A solid precipitates only when the reaction ion product Q exceeds K_sp.',
    },
    whatIsCorrect: {
      ar: 'اختر شرط Q > K_sp.',
      en: 'Select Q > K_sp.',
    },
    impactPct: -8,
  },
};

export function evaluateQualLab(state: QualLabState): QualEvaluationResult {
  const ionBreakdown = ALL_CATIONS.map((ion) => {
    const isPresent = state.trueUnknownIons.includes(ion);
    const guessed = state.guessedIons[ion];
    return {
      ion,
      formula:
        ion === 'Ag+'
          ? 'Ag⁺'
          : ion === 'Pb2+'
            ? 'Pb²⁺'
            : ion === 'Cu2+'
              ? 'Cu²⁺'
              : 'Fe³⁺',
      isPresent,
      guessed,
      correct: guessed === isPresent,
    };
  });

  const correctIonsCount = ionBreakdown.filter((r) => r.correct).length;
  const leChatelierCorrect = state.leChatelierAnswer === 'endothermic';
  const kspCorrect = state.kspConditionAnswer === 'q_gt_ksp';

  const errorCodes: QualErrorCode[] = [...state.errorsLog];
  if (correctIonsCount < ALL_CATIONS.length && !errorCodes.includes('WRONG_CATION_ID')) {
    errorCodes.push('WRONG_CATION_ID');
  }
  if (!leChatelierCorrect && !errorCodes.includes('WRONG_LE_CHATELIER_SIGN')) {
    errorCodes.push('WRONG_LE_CHATELIER_SIGN');
  }
  if (!kspCorrect && !errorCodes.includes('WRONG_KSP_CONDITION')) {
    errorCodes.push('WRONG_KSP_CONDITION');
  }

  const findings: QualAutopsyFinding[] = errorCodes.map((code, i) => ({
    id: `qual-finding-${code}-${i}`,
    code,
    ...ERROR_DETAILS[code],
  }));

  // Score calculation: 60% cation identification + 15% theory + 25% procedural lab craft
  const idScore = (correctIonsCount / ALL_CATIONS.length) * 60;
  const theoryScore = (leChatelierCorrect ? 7.5 : 0) + (kspCorrect ? 7.5 : 0);
  const procPenalties = state.errorsLog.reduce((sum, code) => {
    if (code === 'WRONG_REAGENT_ORDER') return sum + 12;
    if (code === 'CENTRIFUGE_UNBALANCED') return sum + 8;
    if (code === 'DECANT_WITHOUT_CENTRIFUGE') return sum + 8;
    if (code === 'SKIPPED_HOT_WATER_SEPARATION') return sum + 8;
    if (code === 'INSUFFICIENT_NH3_EXCESS') return sum + 5;
    return sum;
  }, 0);
  const procScore = Math.max(0, 25 - procPenalties);
  const score = Math.round(Math.max(0, Math.min(100, idScore + theoryScore + procScore)));
  const passed = correctIonsCount === ALL_CATIONS.length && score >= 75;

  return {
    passed,
    score,
    correctIonsCount,
    totalIons: ALL_CATIONS.length,
    leChatelierCorrect,
    kspCorrect,
    findings,
    ionBreakdown,
  };
}

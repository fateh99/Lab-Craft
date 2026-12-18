import type { LocalizedText } from '../../types/lab';
import type { LabMistakeEntry, LabRunMode } from '../../types/labDiagnostics';
import { TOUCH_POINTER_Y_OFFSET_PX } from '../../utils/kineticPointer';

export const CUSO4_5H2O_MOLAR_MASS = 249.68; // g/mol
export const TARGET_STOCK_MOLARITY = 0.1; // mol/L (0.1000 M)
export const TARGET_STOCK_VOLUME_ML = 250.0;
export const TARGET_MASS_G = 6.242; // 0.1000 * 0.250 * 249.68 = 6.2420 g
export const WEIGHING_BOAT_MASS_G = 1.45; // 1.4500 g empty boat

export const TARGET_DILUTED_MOLARITY = 0.02; // mol/L (0.0200 M)
export const TARGET_DILUTED_VOLUME_ML = 100.0;
export const TARGET_ALIQUOT_ML = 20.0; // (0.0200 * 100.0) / 0.1000 = 20.00 mL

export const QC_ERROR_TOLERANCE_PCT = 1.5;

export type ChemSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';
export type VolumetricPipetteSizeMl = 10 | 20 | 25;

export type ChemMistakeCode =
  | 'WRONG_CALCULATION_MASS'
  | 'SKIPPED_TARE'
  | 'DRAFT_SHIELD_OPEN'
  | 'MASS_OFF_SPEC'
  | 'INCOMPLETE_DISSOLUTION'
  | 'SKIPPED_QUANTITATIVE_RINSE'
  | 'MENISCUS_PARALLAX'
  | 'MENISCUS_OVERSHOOT'
  | 'MENISCUS_UNDERFILL'
  | 'SKIPPED_HOMOGENIZATION'
  | 'WRONG_ALIQUOT_CALCULATION'
  | 'WRONG_PIPETTE_VOLUME'
  | 'INCOMPLETE_TRANSFER';

export interface ChemAutopsyFinding extends LabMistakeEntry {
  code: ChemMistakeCode;
  impactPct: number;
  title: LocalizedText;
}

export interface ChemDilutionState {
  mode: LabRunMode;
  scene: ChemSceneId;

  // Scene 1: Stoichiometric Calculation & Analytical Weighing
  massInputStr: string;
  formulaVerified: boolean;
  shieldOpen: boolean;
  boatOnPan: boolean;
  isTared: boolean;
  crystalsAddedGrams: number;
  closedShieldAtConfirm: boolean;
  weighedConfirmed: boolean;

  // Scene 2: Dissolution & Quantitative Transfer
  crystalsDumpedToBeaker: boolean;
  beakerWaterMl: number;
  stirProgressPct: number;
  funnelInFlask: boolean;
  solutionPouredToFlask: boolean;
  rinseCount: number; // 0, 1, or 2
  transferConfirmed: boolean;

  // Scene 3: Stock Meniscus Leveling & Homogenization
  stockWaterMl: number;
  stockEyeAngleDeg: number; // -15 (below) .. 0 (eye-level) .. +15 (above)
  stockParallaxAtConfirmDeg: number;
  stockLevelConfirmed: boolean;
  stockStoppered: boolean;
  stockInversions: number; // 0 .. 10

  // Scene 4: C1V1 = C2V2 Dilution & Verification
  aliquotInputStr: string;
  aliquotFormulaVerified: boolean;
  selectedPipetteMl: VolumetricPipetteSizeMl;
  pipetteDrawnMl: number;
  pipetteDispensedMl: number;
  dilutedWaterMl: number;
  dilutedEyeAngleDeg: number;
  dilutedParallaxAtConfirmDeg: number;
  dilutedLevelConfirmed: boolean;
  dilutedStoppered: boolean;
  dilutedInversions: number;
  submitted: boolean;
}

export interface ChemEvaluationResult {
  trueMassWeighedG: number;
  soluteLossFactor: number;
  dissolutionFactor: number;
  stratificationFactor: number;
  trueStockVolumeMl: number;
  trueStockMolarity: number;
  stockErrorPct: number;
  trueAliquotMl: number;
  trueDilutedVolumeMl: number;
  trueDilutedMolarity: number;
  dilutedErrorPct: number;
  passed: boolean;
  score: number;
  findings: ChemAutopsyFinding[];
}

export function createInitialChemDilutionState(
  mode: LabRunMode = 'guided'
): ChemDilutionState {
  return {
    mode,
    scene: 'scene1',

    massInputStr: '',
    formulaVerified: false,
    shieldOpen: false,
    boatOnPan: false,
    isTared: false,
    crystalsAddedGrams: 0,
    closedShieldAtConfirm: false,
    weighedConfirmed: false,

    crystalsDumpedToBeaker: false,
    beakerWaterMl: 0,
    stirProgressPct: 0,
    funnelInFlask: false,
    solutionPouredToFlask: false,
    rinseCount: 0,
    transferConfirmed: false,

    stockWaterMl: 0,
    stockEyeAngleDeg: 10,
    stockParallaxAtConfirmDeg: 0,
    stockLevelConfirmed: false,
    stockStoppered: false,
    stockInversions: 0,

    aliquotInputStr: '',
    aliquotFormulaVerified: false,
    selectedPipetteMl: 20,
    pipetteDrawnMl: 0,
    pipetteDispensedMl: 0,
    dilutedWaterMl: 0,
    dilutedEyeAngleDeg: 8,
    dilutedParallaxAtConfirmDeg: 0,
    dilutedLevelConfirmed: false,
    dilutedStoppered: false,
    dilutedInversions: 0,
    submitted: false,
  };
}

export interface SvgCoordinatePoint {
  x: number;
  y: number;
}

/**
 * Converts client screen coordinates into exact SVG viewBox coordinates using
 * `svgEl.getScreenCTM().inverse()` + `DOMPoint`, with a `getBoundingClientRect()`
 * fallback for headless/non-DOM tests. Applies the mandatory `-24px` touch Y-lift
 * when `pointerType === 'touch'` so fingers never occlude pipette/dropper tips.
 */
export function getSvgPoint(
  svgEl: SVGSVGElement | null,
  clientX: number,
  clientY: number,
  options?: {
    pointerType?: string;
    applyTouchOffset?: boolean;
    fallbackViewBox?: { width: number; height: number };
  }
): SvgCoordinatePoint {
  const applyTouch = options?.applyTouchOffset ?? true;
  const effectiveClientY =
    applyTouch && options?.pointerType === 'touch'
      ? clientY + TOUCH_POINTER_Y_OFFSET_PX
      : clientY;

  if (!svgEl) {
    return { x: clientX, y: effectiveClientY };
  }

  try {
    const ctm = svgEl.getScreenCTM?.();
    if (ctm && typeof DOMPoint !== 'undefined') {
      const inv = ctm.inverse();
      const pt = new DOMPoint(clientX, effectiveClientY).matrixTransform(inv);
      if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        return { x: pt.x, y: pt.y };
      }
    }
  } catch {
    // Fall back to bounding rect scaling
  }

  const rect = svgEl.getBoundingClientRect?.();
  const vbWidth =
    svgEl.viewBox?.baseVal?.width || options?.fallbackViewBox?.width || 420;
  const vbHeight =
    svgEl.viewBox?.baseVal?.height || options?.fallbackViewBox?.height || 560;

  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return { x: clientX, y: effectiveClientY };
  }

  return {
    x: ((clientX - rect.left) / rect.width) * vbWidth,
    y: ((effectiveClientY - rect.top) / rect.height) * vbHeight,
  };
}

/**
 * Computes the analytical balance LCD readout (in grams, 4 decimals).
 * When the draft shield is open, realistic air-draft jitter (`±0.0035 g`)
 * appears; if Tare was skipped, the empty 1.4500 g boat mass adds to the reading.
 */
export function computeBalanceDisplayMass(
  state: Pick<
    ChemDilutionState,
    'boatOnPan' | 'isTared' | 'crystalsAddedGrams' | 'shieldOpen'
  >,
  jitterPhase = 0
): { grams: number; formatted: string; isStable: boolean } {
  const draftNoise = state.shieldOpen
    ? Math.sin(jitterPhase * 1.7) * 0.0024 + Math.cos(jitterPhase * 2.9) * 0.0011
    : 0;

  const base = state.boatOnPan
    ? (state.isTared ? 0 : WEIGHING_BOAT_MASS_G) + state.crystalsAddedGrams
    : 0;

  const raw = Math.max(0, base + draftNoise);
  const rounded = Math.round(raw * 10000) / 10000;
  return {
    grams: rounded,
    formatted: rounded.toFixed(4),
    isStable: !state.shieldOpen,
  };
}

/**
 * Computes how eye-level viewing angle (`-15°` below .. `+15°` above) shifts
 * the apparent position of the etched mark relative to the meniscus in mL.
 * Looking from ABOVE (`+15°`) makes the meniscus look higher than it really is,
 * tricking an analyst who stops at the mark into UNDER-FILLING (`-0.42 mL`).
 * Looking from BELOW (`-15°`) creates an apparent lower meniscus, leading to OVER-FILLING (`+0.42 mL`).
 */
export function computeParallaxApparentOffsetMl(eyeAngleDeg: number): number {
  const clamped = Math.max(-15, Math.min(15, eyeAngleDeg));
  return (clamped / 15) * 0.42;
}

/**
 * Computes Beer-Lambert proportional color styling for aqueous CuSO4·5H2O solutions.
 * Target 0.1000 M stock is rich vivid azure blue; 0.0200 M dilution is translucent sky blue.
 */
export function computeCuSO4Color(molarity: number): {
  fillRgba: string;
  surfaceRgba: string;
  deepRgba: string;
  strokeHex: string;
  opacity: number;
} {
  const clampedM = Math.max(0, Math.min(0.16, molarity));
  // Pure water (0 M) vs 0.1000 M CuSO4 stock
  const norm = clampedM / TARGET_STOCK_MOLARITY;
  const opacity = clampedM <= 0.0005 ? 0.12 : Math.min(0.92, 0.18 + norm * 0.68);
  const fillRgba =
    clampedM <= 0.0005
      ? 'rgba(224, 242, 254, 0.42)'
      : `rgba(2, 132, 199, ${opacity.toFixed(3)})`;
  const surfaceRgba =
    clampedM <= 0.0005
      ? 'rgba(186, 230, 253, 0.60)'
      : `rgba(56, 189, 248, ${Math.min(0.95, opacity + 0.12).toFixed(3)})`;
  const deepRgba =
    clampedM <= 0.0005
      ? 'rgba(186, 230, 253, 0.45)'
      : `rgba(3, 105, 161, ${Math.min(0.95, opacity + 0.08).toFixed(3)})`;

  return {
    fillRgba,
    surfaceRgba,
    deepRgba,
    strokeHex: clampedM <= 0.0005 ? '#7DD3FC' : '#0284C7',
    opacity,
  };
}

export function isParsedNumericNear(
  raw: string,
  expected: number,
  toleranceAbs: number
): boolean {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return false;
  const num = Number(cleaned);
  return Number.isFinite(num) && Math.abs(num - expected) <= toleranceAbs;
}

function makeFinding(
  code: ChemMistakeCode,
  severity: 'critical' | 'major' | 'minor',
  stepNumber: number,
  impactPct: number,
  title: LocalizedText,
  whatWentWrong: LocalizedText,
  whyThisHappened: LocalizedText,
  whatIsCorrect: LocalizedText
): ChemAutopsyFinding {
  return {
    id: `chem-${code.toLowerCase()}`,
    code,
    severity,
    stepNumber,
    impactPct: Math.round(impactPct * 10) / 10,
    title,
    whatWentWrong,
    whyThisHappened,
    whatIsCorrect,
  };
}

/**
 * Evaluates full consequence-driven physical stoichiometry for Scenes 1–4.
 * Every procedural mistake mathematically propagates into `trueStockMolarity`,
 * `trueDilutedMolarity`, `% Error`, Beer-Lambert color intensity, and the
 * Post-Lab Diagnostic Autopsy entries.
 */
export function evaluateChemDilutionLab(
  state: ChemDilutionState
): ChemEvaluationResult {
  const findings: ChemAutopsyFinding[] = [];

  // 1. Stoichiometric Mass Input check
  if (
    state.massInputStr.trim() !== '' &&
    !isParsedNumericNear(state.massInputStr, TARGET_MASS_G, 0.05)
  ) {
    findings.push(
      makeFinding(
        'WRONG_CALCULATION_MASS',
        'minor',
        1,
        0,
        {
          ar: 'خطأ في حساب الكتلة المطلوبة (m)',
          en: 'Incorrect Target Mass Calculation (m)',
        },
        {
          ar: `أدخلت كتلة محسوبة (${state.massInputStr} g) تخالف الكتلة النظرية الصحيحة.`,
          en: `Calculated target mass (${state.massInputStr} g) differed from the stoichiometric mass.`,
        },
        {
          ar: 'بتطبيق m = C × V × M نحصل على 0.1000 × 0.250 × 249.68 = 6.2420 g لتحضير محلول عياري 0.1000 M.',
          en: 'Using m = C × V × M gives 0.1000 × 0.250 × 249.68 = 6.2420 g for 250.0 mL of 0.1000 M CuSO₄·5H₂O.',
        },
        {
          ar: 'استخدم الحجم باللتر (0.250 L) مع الكتلة المولية لملح خماسي الهيدرات (249.68 g/mol) قبل التوزين.',
          en: 'Convert volume to liters (0.250 L) and multiply by hydrated molar mass (249.68 g/mol) before weighing.',
        }
      )
    );
  }

  // 2. Analytical Balance Tare check
  const trueMassWeighedG = Math.max(0, state.crystalsAddedGrams);
  if (!state.isTared) {
    const impact = -(WEIGHING_BOAT_MASS_G / TARGET_MASS_G) * 100;
    findings.push(
      makeFinding(
        'SKIPPED_TARE',
        'critical',
        1,
        impact,
        {
          ar: 'تجاهل تصفير الميزان التحليلي (TARE)',
          en: 'Skipped Analytical Balance Tare (TARE)',
        },
        {
          ar: `لم تُصفّر كتلة قارب الوزن الفارغ (${WEIGHING_BOAT_MASS_G.toFixed(4)} g) قبل إضافة بلورات CuSO₄·5H₂O.`,
          en: `Left the empty weighing boat tare mass (${WEIGHING_BOAT_MASS_G.toFixed(4)} g) unzeroed before scooping crystals.`,
        },
        {
          ar: `تسببت كتلة القارب في خطأ وزني سلبي خطير؛ إذ بلغت الكتلة الفعلية للمذاب ${trueMassWeighedG.toFixed(4)} g فقط بدلاً من 6.2420 g.`,
          en: `The boat mass masked the true solute weight, delivering only ${trueMassWeighedG.toFixed(4)} g of crystals instead of 6.2420 g (${impact.toFixed(1)}% shift).`,
        },
        {
          ar: 'ضع قارب الوزن النظيف على كفة الميزان، أغلق الأبواب، واضغط زر TARE حتى يظهر 0.0000 g قبل إضافة المادة الصلبة.',
          en: 'Seat the clean weighing boat on the pan, close draft shields, and press TARE to zero (0.0000 g) before adding reagent.',
        }
      )
    );
  }

  // 3. Draft Shield open check
  if (state.weighedConfirmed && !state.closedShieldAtConfirm) {
    findings.push(
      makeFinding(
        'DRAFT_SHIELD_OPEN',
        'minor',
        1,
        0.1,
        {
          ar: 'ترك حاجز الهواء مفتوحاً أثناء القراءة النهائية',
          en: 'Draft Shield Left Open During Final Reading',
        },
        {
          ar: 'تأكيد الوزن التحليلي مع بقاء باب حاجز الهواء الزجاجي مفتوحاً.',
          en: 'Confirmed final analytical mass while the glass draft-shield door was still open.',
        },
        {
          ar: 'تيارات الهواء المخبرية تسبب تذبذب الخانة الرابعة (0.1 mg) وتمنع استقرار القراءة التحليلية.',
          en: 'Ambient laboratory air currents fluctuate the 0.1 mg fourth decimal place and destabilize mass readout.',
        },
        {
          ar: 'أغلق حاجز الهواء الزجاجي تماماً وانتظر ثبات القراءة قبل اعتماد الكتلة التحليلية.',
          en: 'Slide the glass draft shield shut completely and wait for stabilization before recording mass.',
        }
      )
    );
  }

  // 4. General Mass Off-Spec check (only if Tare was done, or total mass still off target)
  const massDeviationPct = ((trueMassWeighedG - TARGET_MASS_G) / TARGET_MASS_G) * 100;
  if (state.isTared && Math.abs(massDeviationPct) > 1.0) {
    findings.push(
      makeFinding(
        'MASS_OFF_SPEC',
        Math.abs(massDeviationPct) > 2.0 ? 'critical' : 'major',
        1,
        massDeviationPct,
        {
          ar: 'انحراف كتلة الملح الموزونة عن الهدف',
          en: 'Weighed Solute Mass Off Target Spec',
        },
        {
          ar: `الكتلة الموزونة (${trueMassWeighedG.toFixed(4)} g) تختلف عن الهدف 6.2420 g بنسبة ${massDeviationPct >= 0 ? '+' : ''}${massDeviationPct.toFixed(2)}%.`,
          en: `Actual weighed solute (${trueMassWeighedG.toFixed(4)} g) deviated from 6.2420 g by ${massDeviationPct >= 0 ? '+' : ''}${massDeviationPct.toFixed(2)}%.`,
        },
        {
          ar: 'ينتقل خطأ الكتلة خطياً ومباشرةً إلى تركيز المحلول الأم والمحلول المخفف النهائي.',
          en: 'Gravimetric mass error propagates linearly into both stock molarity and downstream diluted molarity.',
        },
        {
          ar: 'أضف البلورات بتدفق دقيق أو اسحب الزيادة بطرف الملعقة للوصول إلى 6.2420 ± 0.0150 g.',
          en: 'Micro-tap crystals or scoop back excess with the spatula until holding 6.2420 ± 0.0150 g.',
        }
      )
    );
  }

  // 5. Dissolution & Quantitative Transfer Rinses (Scene 2)
  const transferDone = state.crystalsDumpedToBeaker && state.solutionPouredToFlask;
  if (!transferDone) {
    findings.push(
      makeFinding(
        'INCOMPLETE_TRANSFER',
        'critical',
        2,
        -100,
        {
          ar: 'عدم إتمام نقل المحلول إلى الدورق الحجمي',
          en: 'Incomplete Quantitative Transfer to Volumetric Flask',
        },
        {
          ar: 'لم يُنقل محلول كبريتات النحاس كاملاً من البيكر إلى الدورق الحجمي 250 mL.',
          en: 'Copper(II) sulfate solution was not transferred from the beaker into the 250 mL flask.',
        },
        {
          ar: 'غياب نقل المذاب يعني أن التركيز الحقيقي داخل الدورق يساوي صفر مولار.',
          en: 'Without pouring the dissolved solute into the volumetric flask, stock molarity drops to 0.0000 M.',
        },
        {
          ar: 'اسكب المحلول المذاب عبر القمع إلى الدورق الحجمي ثم اشطف البيكر مرتين بالماء المقطّر.',
          en: 'Pour dissolved solution through the funnel into the 250 mL flask and rinse the beaker twice.',
        }
      )
    );
  }

  const dissolutionFactor =
    !transferDone
      ? 0
      : state.stirProgressPct >= 95
        ? 1.0
        : 0.91 + 0.09 * (state.stirProgressPct / 95);

  if (transferDone && state.stirProgressPct < 95) {
    const lossPct = (dissolutionFactor - 1) * 100;
    findings.push(
      makeFinding(
        'INCOMPLETE_DISSOLUTION',
        'major',
        2,
        lossPct,
        {
          ar: 'عدم اكتمال ذوبان البلورات قبل النقل',
          en: 'Incomplete Crystal Dissolution Before Transfer',
        },
        {
          ar: `نُقل المحلول عند نسبة ذوبان ${Math.round(state.stirProgressPct)}% فقط مع بقاء بلورات غير ذائبة.`,
          en: `Solution was poured at only ${Math.round(state.stirProgressPct)}% stirring progress with undissolved crystals left behind.`,
        },
        {
          ar: 'تبقّي بلورات صلبة غير مذابة في البيكر أنقص المولات الفعلية المنقولة بنسبة تقارب 9%.',
          en: 'Undissolved crystals remaining in the beaker reduced effective transferred moles significantly.',
        },
        {
          ar: 'حرّك المحلول بقضيب التحريك الزجاجي حتى تختفي جميع البلورات الزرقاء تماماً قبل الصب.',
          en: 'Stir continuously with the glass rod until every CuSO₄·5H₂O crystal dissolves completely before pouring.',
        }
      )
    );
  }

  const soluteLossFactor =
    !transferDone
      ? 0
      : state.rinseCount >= 2
        ? 1.0
        : state.rinseCount === 1
          ? 0.978
          : 0.955;

  if (transferDone && state.rinseCount < 2) {
    const rinseLossPct = (soluteLossFactor - 1) * 100;
    findings.push(
      makeFinding(
        'SKIPPED_QUANTITATIVE_RINSE',
        'critical',
        2,
        rinseLossPct,
        {
          ar: 'تجاهل الشطف الكمي المتكرر (2×) للبيكر والقمع',
          en: 'Skipped Quantitative Beaker & Funnel Rinsing (2×)',
        },
        {
          ar: `تم تنفيذ ${state.rinseCount} شطفة فقط بدلاً من شطفتين كميتين بالماء المقطر.`,
          en: `Performed only ${state.rinseCount} of 2 mandatory distilled-water rinses after transfer.`,
        },
        {
          ar: `القطرات الزرقاء العالقة بجدران البيكر والقمع تمثل فقداناً فعلياً للمادة المذابة (${rinseLossPct.toFixed(1)}%) فتقل المولارية الحقيقية.`,
          en: `Blue droplets clinging to beaker and funnel walls caused a ${Math.abs(rinseLossPct).toFixed(1)}% solute loss, lowering true stock molarity.`,
        },
        {
          ar: 'اشطف جدران البيكر والقمع مرتين على الأقل بكميات صغيرة من الماء المقطر واسكب ماء الشطف في الدورق.',
          en: 'Rinse beaker walls and funnel stem at least twice with distilled water washings into the flask.',
        }
      )
    );
  }

  // 6. Scene 3: Stock Meniscus Parallax & Overshoot & Homogenization
  const trueStockVolumeMl = Math.max(40, state.stockWaterMl);
  const stockVolDiffMl = trueStockVolumeMl - TARGET_STOCK_VOLUME_ML;
  const stockVolImpactPct = ((TARGET_STOCK_VOLUME_ML / trueStockVolumeMl) - 1) * 100;

  if (Math.abs(state.stockParallaxAtConfirmDeg) >= 4) {
    findings.push(
      makeFinding(
        'MENISCUS_PARALLAX',
        'major',
        3,
        stockVolImpactPct,
        {
          ar: 'خطأ اختلاف المنظر (Parallax) عند قراءة التقعّر',
          en: 'Meniscus Parallax Viewing Angle Error',
        },
        {
          ar: `تم تثبيت الحجم بزاوية نظر غير مستوية (${state.stockParallaxAtConfirmDeg > 0 ? '+' : ''}${Math.round(state.stockParallaxAtConfirmDeg)}° عن مستوى العين).`,
          en: `Meniscus was leveled while viewing off eye-level (${state.stockParallaxAtConfirmDeg > 0 ? '+' : ''}${Math.round(state.stockParallaxAtConfirmDeg)}° angle).`,
        },
        {
          ar: 'النظر من الأعلى أو الأسفل يزيح موضع العلامة الظاهري، مما يؤدي إلى نقص أو زيادة في الحجم النهائي للمحلول.',
          en: 'Viewing above or below the calibration ring shifts the apparent mark, introducing volumetric fill bias.',
        },
        {
          ar: 'اضبط مستوى النظر عند 0° تماماً بحيث يلامس قاع السطح المقعر خط المعايرة المرسوم.',
          en: 'Align eye-level strictly to 0° so the bottom of the concave meniscus rests tangent to the etched ring.',
        }
      )
    );
  }

  if (stockVolDiffMl > 0.35) {
    findings.push(
      makeFinding(
        'MENISCUS_OVERSHOOT',
        'critical',
        3,
        stockVolImpactPct,
        {
          ar: 'تجاوز خط المعايرة في الدورق الحجمي (Overshoot)',
          en: 'Volumetric Flask Calibration Mark Overshoot',
        },
        {
          ar: `تجاوز منسوب السائل علامة 250.0 mL ليصل إلى ${trueStockVolumeMl.toFixed(2)} mL.`,
          en: `Liquid meniscus rose above the 250.0 mL calibration line to ${trueStockVolumeMl.toFixed(2)} mL.`,
        },
        {
          ar: `زيادة المذيب تخفف المحلول القياسي بشكل دائم ولا يمكن تصحيحها بسحب الماء بالماصة لأن المذاب متوزع فيه.`,
          en: `Over-dilution permanently lowers stock molarity (${stockVolImpactPct.toFixed(2)}%); excess solvent cannot be pipetted out cleanly.`,
        },
        {
          ar: 'توقف بقارورة الغسل قبل العلامة بـ 8 mL ثم أضف الماء قطرة بقطرة بقطارة باستور تحت العدسة المكبرة.',
          en: 'Stop fast wash-bottle fill ~8 mL shy of the mark, then finish drop-by-drop using the Pasteur dropper loupe.',
        }
      )
    );
  } else if (stockVolDiffMl < -0.5) {
    findings.push(
      makeFinding(
        'MENISCUS_UNDERFILL',
        'major',
        3,
        stockVolImpactPct,
        {
          ar: 'نقص الحجم عن علامة المعايرة 250.0 mL',
          en: 'Stock Volumetric Flask Underfilled Below Mark',
        },
        {
          ar: `توقف الحجم عند ${trueStockVolumeMl.toFixed(2)} mL دون الوصول لعلامة 250.0 mL.`,
          en: `Stock volume stopped short at ${trueStockVolumeMl.toFixed(2)} mL instead of 250.0 mL.`,
        },
        {
          ar: 'نقص حجم المذيب يرفع المولارية الفعلية عن القيمة المرجعية المحسوبة.',
          en: 'Insufficient solvent leaves true stock concentration artificially higher than nominal 0.1000 M.',
        },
        {
          ar: 'أكمل إضافة الماء بالقطارة حتى يلامس قاع السطح المقعر علامة المعايرة عند مستوى العين 0°.',
          en: 'Add drops until the concave meniscus bottom cleanly touches the calibration ring at 0° eye level.',
        }
      )
    );
  }

  // Homogenization inversions (Scene 3)
  const stratificationFactor =
    state.stockInversions >= 10
      ? 1.0
      : 0.68 + 0.032 * Math.max(0, state.stockInversions);

  if (state.stockInversions < 10) {
    const stratPct = (stratificationFactor - 1) * 100;
    findings.push(
      makeFinding(
        'SKIPPED_HOMOGENIZATION',
        'critical',
        3,
        stratPct,
        {
          ar: 'عدم تجانس المحلول الأم بالقلب 10 مرات',
          en: 'Skipped Stock Flask 10× Inversion Homogenization',
        },
        {
          ar: `قُلِب الدورق ${state.stockInversions}/10 مرات فقط قبل سحب العينة (Aliquot) للتخفيف.`,
          en: `Performed only ${state.stockInversions}/10 flask inversions before withdrawing the Scene 4 aliquot.`,
        },
        {
          ar: `يبقى الماء النقي الأخف كثافة في أعلى عنق الدورق بينما تتركز كبريتات النحاس بالأسفل، فسحب الماصة من الطبقة العليا يعطي تركيزاً منخفضاً (${stratPct.toFixed(1)}%).`,
          en: `Lower-density water stratifies in the flask neck above dense CuSO₄; sampling the top layer yielded ${Math.abs(stratPct).toFixed(1)}% weaker aliquot.`,
        },
        {
          ar: 'أغلق السدادة الزجاجية بإحكام واقلب الدورق رأساً على عقب 10 مرات كاملة لضمان التجانس الكيميائي.',
          en: 'Cap securely with the glass stopper and invert the flask 10 full times to achieve complete homogeneity.',
        }
      )
    );
  }

  // 7. Scene 4: Aliquot C1V1 = C2V2 Calculation, Pipette Selection & Final Meniscus
  if (
    state.aliquotInputStr.trim() !== '' &&
    !isParsedNumericNear(state.aliquotInputStr, TARGET_ALIQUOT_ML, 0.25)
  ) {
    findings.push(
      makeFinding(
        'WRONG_ALIQUOT_CALCULATION',
        'minor',
        4,
        0,
        {
          ar: 'خطأ في حساب حجم السحب القياسي V₁',
          en: 'Incorrect Dilution Aliquot Calculation (V₁)',
        },
        {
          ar: `أدخلت حجماً محسوباً (${state.aliquotInputStr} mL) يخالف حجم السحب الصحيح.`,
          en: `Entered V₁ = ${state.aliquotInputStr} mL instead of 20.00 mL from C₁V₁ = C₂V₂.`,
        },
        {
          ar: 'بحساب V₁ = (0.0200 × 100.0) / 0.1000 نحتاج بالضبط إلى 20.00 mL من المحلول الأم.',
          en: 'Solving V₁ = (0.0200 M × 100.0 mL) / 0.1000 M yields exactly 20.00 mL.',
        },
        {
          ar: 'طبّق قانون التخفيف C₁V₁ = C₂V₂ لتحصل على V₁ = 20.00 mL قبل اختيار الماصة الحجمية.',
          en: 'Apply C₁V₁ = C₂V₂ cleanly to confirm V₁ = 20.00 mL prior to pipetting.',
        }
      )
    );
  }

  const trueAliquotMl = state.pipetteDispensedMl;
  if (Math.abs(trueAliquotMl - TARGET_ALIQUOT_ML) > 0.25) {
    const aliquotImpactPct =
      ((trueAliquotMl - TARGET_ALIQUOT_ML) / TARGET_ALIQUOT_ML) * 100;
    findings.push(
      makeFinding(
        'WRONG_PIPETTE_VOLUME',
        'critical',
        4,
        aliquotImpactPct,
        {
          ar: 'سحب حجم خاطئ بالماصة الحجمية',
          en: 'Wrong Volumetric Pipette / Aliquot Volume',
        },
        {
          ar: `تم نقل ${trueAliquotMl.toFixed(2)} mL إلى الدورق 100 mL بدلاً من 20.00 mL.`,
          en: `Dispensed ${trueAliquotMl.toFixed(2)} mL aliquot into the 100 mL flask instead of 20.00 mL.`,
        },
        {
          ar: `تغيير حجم العينة المسحوبة V₁ ينتج تركيزاً مخففاً خاطئاً بنسبة ${aliquotImpactPct >= 0 ? '+' : ''}${aliquotImpactPct.toFixed(1)}% وفق C₂ = C₁V₁/V₂.`,
          en: `Wrong V₁ directly skews final diluted concentration by ${aliquotImpactPct >= 0 ? '+' : ''}${aliquotImpactPct.toFixed(1)}% via C₂ = C₁V₁/V₂.`,
        },
        {
          ar: 'اختر الماصة الحجمية فئة A بسعة 20.00 mL واسحب بها بدقة حتى خط المعايرة.',
          en: 'Select the Class-A 20.00 mL volumetric pipette and transfer the exact aliquot.',
        }
      )
    );
  }

  const trueDilutedVolumeMl = Math.max(10, state.dilutedWaterMl);
  const dilDiffMl = trueDilutedVolumeMl - TARGET_DILUTED_VOLUME_ML;
  if (Math.abs(state.dilutedParallaxAtConfirmDeg) >= 4 || Math.abs(dilDiffMl) > 0.35) {
    const dilImpactPct = ((TARGET_DILUTED_VOLUME_ML / trueDilutedVolumeMl) - 1) * 100;
    findings.push(
      makeFinding(
        dilDiffMl > 0.35 ? 'MENISCUS_OVERSHOOT' : 'MENISCUS_PARALLAX',
        dilDiffMl > 0.35 ? 'critical' : 'major',
        4,
        dilImpactPct,
        {
          ar: 'خطأ ضبط التقعّر النهائي في دورق التخفيف 100 mL',
          en: 'Final 100 mL Flask Meniscus Leveling Error',
        },
        {
          ar: `الحجم النهائي في دورق 100 mL بلغ ${trueDilutedVolumeMl.toFixed(2)} mL${Math.abs(state.dilutedParallaxAtConfirmDeg) >= 4 ? ` بزاوية ${Math.round(state.dilutedParallaxAtConfirmDeg)}°` : ''}.`,
          en: `100 mL dilution flask settled at ${trueDilutedVolumeMl.toFixed(2)} mL${Math.abs(state.dilutedParallaxAtConfirmDeg) >= 4 ? ` (angle ${Math.round(state.dilutedParallaxAtConfirmDeg)}°)` : ''}.`,
        },
        {
          ar: 'في الدورق الأصغر (100 mL) يكون تأثير كل 0.5 mL خطأ أكبر بـ 2.5 مرة مقارنة بدورق 250 mL.',
          en: 'In a smaller 100 mL flask, every 0.5 mL volumetric error causes 2.5× larger percentage error than in 250 mL.',
        },
        {
          ar: 'اضبط زاوية النظر على 0° واضغط على القطارة بلطف حتى يلامس قاع التقعر علامة 100.0 mL.',
          en: 'Set eye-level angle to 0° and finish drop-by-drop to the etched 100.0 mL ring.',
        }
      )
    );
  }

  // Final concentration & error computations
  const effectiveStockMoles =
    (trueMassWeighedG * dissolutionFactor * soluteLossFactor) /
    CUSO4_5H2O_MOLAR_MASS;
  const trueStockMolarity = effectiveStockMoles / (trueStockVolumeMl / 1000);
  const stockErrorPct =
    ((trueStockMolarity - TARGET_STOCK_MOLARITY) / TARGET_STOCK_MOLARITY) * 100;

  const sampledMoles =
    trueStockMolarity * stratificationFactor * (trueAliquotMl / 1000);
  const trueDilutedMolarity = sampledMoles / (trueDilutedVolumeMl / 1000);
  const dilutedErrorPct =
    ((trueDilutedMolarity - TARGET_DILUTED_MOLARITY) / TARGET_DILUTED_MOLARITY) *
    100;

  const hasCritical = findings.some((f) => f.severity === 'critical');
  const passed =
    !hasCritical &&
    Math.abs(stockErrorPct) <= QC_ERROR_TOLERANCE_PCT &&
    Math.abs(dilutedErrorPct) <= QC_ERROR_TOLERANCE_PCT &&
    state.dilutedInversions >= 10;

  const errorPenalty = Math.min(
    75,
    (Math.abs(stockErrorPct) + Math.abs(dilutedErrorPct)) * 1.4
  );
  const findingPenalty = findings.reduce(
    (sum, f) =>
      sum + (f.severity === 'critical' ? 18 : f.severity === 'major' ? 10 : 4),
    0
  );
  const rawScore = passed
    ? Math.max(88, Math.round(100 - Math.abs(dilutedErrorPct) * 5))
    : Math.max(15, Math.round(100 - errorPenalty - findingPenalty));

  return {
    trueMassWeighedG,
    soluteLossFactor,
    dissolutionFactor,
    stratificationFactor,
    trueStockVolumeMl,
    trueStockMolarity,
    stockErrorPct,
    trueAliquotMl,
    trueDilutedVolumeMl,
    trueDilutedMolarity,
    dilutedErrorPct,
    passed,
    score: rawScore,
    findings,
  };
}

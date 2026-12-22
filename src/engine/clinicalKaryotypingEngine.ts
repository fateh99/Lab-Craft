import {
  CHROMOSOME_SPECS,
  getMolecularCase,
  type ChromosomeKind,
  type IscnFormulaOptionId,
  type KaryotypeClinicalDecisionId,
  type KaryotypeGroupId,
  type KaryotypeLabVerdictId,
  type MolecularCaseId,
  type VacutainerTubeType,
} from '../data/molecularCases';
import type { LocalizedText } from '../types/lab';

export type KaryotypeSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';
export type KaryotypeScene1Stage = 'phlebotomy' | 'culture';
export type DropHeightZone = 'none' | 'low' | 'optimal';

export interface KaryotypeSpecimenItem {
  id: string;
  kind: ChromosomeKind;
  group: KaryotypeGroupId;
  expectedPairKey: string; // '1'..'22' | 'Sex'
  currentOrientation: 0 | 180;
  /** Assigned slot id like 'pair-21-0', 'pair-21-1', 'pair-21-2', 'pair-Sex-0', or null if in tray */
  placedSlotId: string | null;
}

export interface ClinicalKaryotypingState {
  caseId: MolecularCaseId;
  mode: 'training' | 'exam';
  scene: KaryotypeSceneId;
  scene1Stage: KaryotypeScene1Stage;

  // Scene 1A: Phlebotomy (can be injected by Batch 4B FullPatientJourneyLab)
  patientVerified: boolean;
  tourniquetApplied: boolean;
  tourniquetRemoved: boolean;
  tourniquetSeconds: number;
  alcoholWiped: boolean;
  needleInserted: boolean;
  selectedTube: VacutainerTubeType | null;
  drawnTube: VacutainerTubeType | null;
  tubeFillPct: number;
  gauzeApplied: boolean;
  inversionCount: number;
  hemolyzed: boolean;
  clsiOrderOk: boolean;

  // Scene 1B: RPMI-1640 Lymphocyte Culture
  bloodTransferred: boolean;
  phaAdded: boolean;
  flaskInIncubator: boolean;
  cultureProgressPct: number; // 0..100 (~3s accelerated simulating 72 h)
  cultureComplete: boolean;

  // Scene 2: Harvest, Slide Drop & G-Banding
  colcemidAdded: boolean;
  kclAdded: boolean;
  fixativeAdded: boolean;
  slideDropped: boolean;
  dropHeightZone: DropHeightZone;
  trypsinGiemsaDone: boolean;
  slideOnMicroscope: boolean;
  microscopeInspected: boolean;

  // Scene 3: Complete 46/47-Chromosome Pairing
  activeGroup: KaryotypeGroupId;
  items: KaryotypeSpecimenItem[];
  wrongGroupAttempts: number;
  upsideDownAttempts: number;
  loupeEnabled: boolean;

  // Scene 4: Mitotic Index, ISCN Formula & Dual Decision
  enteredMitoticIndex: string;
  enteredTotalCount: string;
  selectedIscn: IscnFormulaOptionId | null;
  selectedLabVerdict: KaryotypeLabVerdictId | null;
  selectedClinicalDecision: KaryotypeClinicalDecisionId | null;
  submitted: boolean;
}

export interface MetaphaseQualityReport {
  validSpread: boolean;
  status:
    | 'clean'
    | 'no-metaphases-wrong-tube'
    | 'tangled-no-colcemid-kcl'
    | 'overlapping-low-drop'
    | 'faint-no-giemsa';
  metaphaseCells: number;
  totalCellsCounted: number;
  mitoticIndexPct: number;
  headline: LocalizedText;
  detail: LocalizedText;
}

export interface KaryotypeAutopsyFinding {
  code: string;
  severity: 'critical' | 'warning' | 'info';
  title: LocalizedText;
  whatHappened: LocalizedText;
  whyItMatters: LocalizedText;
  correctAction: LocalizedText;
}

export interface KaryotypeEvaluationResult {
  score: number;
  passed: boolean;
  quality: MetaphaseQualityReport;
  expectedMitoticIndexPct: number;
  mitoticIndexOk: boolean;
  expectedTotalCount: number;
  totalCountOk: boolean;
  expectedIscn: IscnFormulaOptionId;
  iscnOk: boolean;
  expectedLabVerdict: KaryotypeLabVerdictId;
  labVerdictOk: boolean;
  expectedClinicalDecision: KaryotypeClinicalDecisionId;
  clinicalDecisionOk: boolean;
  totalChromosomes: number;
  placedCorrectPair: number;
  uprightCount: number;
  pairMismatchCount: number;
  upsideDownCount: number;
  unplacedCount: number;
  der9Correct: boolean;
  der22Correct: boolean;
  trisomy21Correct: boolean;
  findings: KaryotypeAutopsyFinding[];
}

export function buildSpecimenChromosomes(
  caseId: MolecularCaseId,
  rng: () => number = Math.random
): KaryotypeSpecimenItem[] {
  const c = getMolecularCase(caseId).karyotype;
  const list: KaryotypeSpecimenItem[] = [];

  for (let n = 1; n <= 22; n += 1) {
    const numStr = String(n) as ChromosomeKind;
    if (n === 9 && c.hasPhiladelphiaTranslocation) {
      list.push(makeItem('9', 'chr-9-a'));
      list.push(makeItem('der9', 'chr-der9-b'));
      continue;
    }
    if (n === 22 && c.hasPhiladelphiaTranslocation) {
      list.push(makeItem('22', 'chr-22-a'));
      list.push(makeItem('der22', 'chr-der22-b'));
      continue;
    }
    list.push(makeItem(numStr, `chr-${n}-a`));
    list.push(makeItem(numStr, `chr-${n}-b`));
  }

  c.extraChromosomes.forEach((kind, idx) => {
    list.push(makeItem(kind, `chr-${kind}-extra-${idx}`));
  });

  c.sexChromosomes.forEach((sexKind, idx) => {
    list.push(makeItem(sexKind, `chr-${sexKind}-${idx}`));
  });

  // Flip ~2–3 chromosomes upside-down per group so users genuinely orient p-arm up / q-arm down
  const byGroup = new Map<KaryotypeGroupId, KaryotypeSpecimenItem[]>();
  for (const item of list) {
    const bucket = byGroup.get(item.group) ?? [];
    bucket.push(item);
    byGroup.set(item.group, bucket);
  }
  for (const [, bucket] of byGroup) {
    const flipTarget = Math.min(2, Math.max(1, Math.floor(bucket.length / 3)));
    const indices = bucket.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    for (let k = 0; k < flipTarget; k += 1) {
      bucket[indices[k]].currentOrientation = 180;
    }
  }

  return list;
}

function makeItem(kind: ChromosomeKind, id: string): KaryotypeSpecimenItem {
  const spec = CHROMOSOME_SPECS[kind];
  return {
    id,
    kind,
    group: spec.group,
    expectedPairKey: spec.expectedPairKey,
    currentOrientation: 0,
    placedSlotId: null,
  };
}

export function createInitialKaryotypeState(
  caseId: MolecularCaseId,
  mode: 'training' | 'exam',
  options?: {
    hideStandalonePhlebotomy?: boolean;
    injectedTubeState?: {
      tubeType: 'yellow-sst' | 'green-heparin' | 'purple-edta';
      hemolyzed: boolean;
      clsiOrderOk: boolean;
    };
    rng?: () => number;
  }
): ClinicalKaryotypingState {
  const mapInjectedTube = (
    t: 'yellow-sst' | 'green-heparin' | 'purple-edta'
  ): VacutainerTubeType => {
    if (t === 'green-heparin') return 'heparin-green';
    if (t === 'purple-edta') return 'edta-purple';
    return 'sst-yellow';
  };
  const injected = options?.injectedTubeState;
  const skipPhleb = Boolean(options?.hideStandalonePhlebotomy && injected);
  const mappedTube = injected ? mapInjectedTube(injected.tubeType) : null;

  return {
    caseId,
    mode,
    scene: 'scene1',
    scene1Stage: skipPhleb ? 'culture' : 'phlebotomy',

    patientVerified: skipPhleb,
    tourniquetApplied: skipPhleb,
    tourniquetRemoved: skipPhleb,
    tourniquetSeconds: 0,
    alcoholWiped: skipPhleb,
    needleInserted: skipPhleb,
    selectedTube: mappedTube,
    drawnTube: mappedTube,
    tubeFillPct: skipPhleb ? 100 : 0,
    gauzeApplied: skipPhleb,
    inversionCount: skipPhleb ? 8 : 0,
    hemolyzed: injected ? injected.hemolyzed : false,
    clsiOrderOk: injected ? injected.clsiOrderOk : true,

    bloodTransferred: false,
    phaAdded: false,
    flaskInIncubator: false,
    cultureProgressPct: 0,
    cultureComplete: false,

    colcemidAdded: false,
    kclAdded: false,
    fixativeAdded: false,
    slideDropped: false,
    dropHeightZone: 'none',
    trypsinGiemsaDone: false,
    slideOnMicroscope: false,
    microscopeInspected: false,

    activeGroup: 'A',
    items: buildSpecimenChromosomes(caseId, options?.rng),
    wrongGroupAttempts: 0,
    upsideDownAttempts: 0,
    loupeEnabled: true,

    enteredMitoticIndex: '',
    enteredTotalCount: '',
    selectedIscn: null,
    selectedLabVerdict: null,
    selectedClinicalDecision: null,
    submitted: false,
  };
}

export function computeMetaphaseQuality(
  state: ClinicalKaryotypingState
): MetaphaseQualityReport {
  const spec = getMolecularCase(state.caseId).karyotype;

  if (state.drawnTube && state.drawnTube !== 'heparin-green') {
    return {
      validSpread: false,
      status: 'no-metaphases-wrong-tube',
      metaphaseCells: 0,
      totalCellsCounted: spec.totalCellsCounted,
      mitoticIndexPct: 0,
      headline: {
        ar: '0 أطوار استوائية — أنبوب سحب خاطئ!',
        en: '0 Metaphases — Wrong Anticoagulant Tube!',
      },
      detail: {
        ar:
          state.drawnTube === 'edta-purple'
            ? 'الـ EDTA يقتل الخلايا اللمفاوية ويمنع الانقسام الفتيلي. استُعيدت نوى ساكنة فقط.'
            : 'أنبوب SST يسبّب تجلّط الدم الكامل ويمنع عزل الخلايا اللمفاوية الحية.',
        en:
          state.drawnTube === 'edta-purple'
            ? 'EDTA chelates divalent cations and arrests live lymphocytes — only non-dividing nuclei remain.'
            : 'Yellow SST clots whole blood and traps lymphocytes, yielding zero dividing metaphases.',
      },
    };
  }

  if (!state.colcemidAdded || !state.kclAdded) {
    return {
      validSpread: false,
      status: 'tangled-no-colcemid-kcl',
      metaphaseCells: Math.max(1, Math.floor(spec.metaphaseCells / 3)),
      totalCellsCounted: spec.totalCellsCounted,
      mitoticIndexPct: Number(
        ((Math.max(1, Math.floor(spec.metaphaseCells / 3)) / spec.totalCellsCounted) * 100).toFixed(1)
      ),
      headline: {
        ar: 'تكتّل كروماتيني متشابك — غير قابل للقراءة!',
        en: 'Tangled Overlapping Chromatin Clump — Unreadable!',
      },
      detail: {
        ar: 'غياب Colcemid أو محلول 0.075 M KCl الهابط التوتر يمنع انتفاخ الخلايا وتوقّفها في الطور الاستوائي.',
        en: 'Skipping Colcemid or hypotonic 0.075 M KCl prevents metaphase arrest and osmotic swelling.',
      },
    };
  }

  if (state.slideDropped && state.dropHeightZone === 'low') {
    return {
      validSpread: false,
      status: 'overlapping-low-drop',
      metaphaseCells: Math.max(2, spec.metaphaseCells - 3),
      totalCellsCounted: spec.totalCellsCounted,
      mitoticIndexPct: Number(
        ((Math.max(2, spec.metaphaseCells - 3) / spec.totalCellsCounted) * 100).toFixed(1)
      ),
      headline: {
        ar: 'تداخل الصبغيات — إسقاط من ارتفاع منخفض!',
        en: 'Overlapping Spreads — Low Slide Drop Height!',
      },
      detail: {
        ar: 'أُسقط المعلّق الخلوي من ارتفاع منخفض فلم تنفجر الأغشية الخلوية بالتساوي لتفريق الصبغيات.',
        en: 'Low drop height failed to burst fixed cells on the chilled slide, causing dense overlaps.',
      },
    };
  }

  if (!state.trypsinGiemsaDone) {
    return {
      validSpread: false,
      status: 'faint-no-giemsa',
      metaphaseCells: spec.metaphaseCells,
      totalCellsCounted: spec.totalCellsCounted,
      mitoticIndexPct: Number(
        ((spec.metaphaseCells / spec.totalCellsCounted) * 100).toFixed(1)
      ),
      headline: {
        ar: 'صبغيات شبحية باهتة — لم يتم تلوين G-Banding!',
        en: 'Faint Ghost Chromosomes — Giemsa G-Banding Missing!',
      },
      detail: {
        ar: 'غياب المعالجة بـ Trypsin و Giemsa يُخفي الأشرطة المظلمة والفاتحة اللازمة لمطابقة الأزواج.',
        en: 'Skipping Trypsin + Giemsa leaves chromosomes without dark/light G-bands for pairing.',
      },
    };
  }

  return {
    validSpread: true,
    status: 'clean',
    metaphaseCells: spec.metaphaseCells,
    totalCellsCounted: spec.totalCellsCounted,
    mitoticIndexPct: Number(
      ((spec.metaphaseCells / spec.totalCellsCounted) * 100).toFixed(1)
    ),
    headline: {
      ar: `انتشار واضح ومفصول — ${spec.metaphaseCells} / ${spec.totalCellsCounted} طوراً`,
      en: `Crisp Separated Metaphases — ${spec.metaphaseCells} / ${spec.totalCellsCounted} cells`,
    },
    detail: {
      ar: 'أشرطة G-Banding حادة واضحة ومناسبة للتنميط النووي الكامل.',
      en: 'Sharp G-banding contrast ready for full 46/47-chromosome karyotyping.',
    },
  };
}

export function getPairSlotIds(pairKey: string, includeExtraSlot: boolean): string[] {
  if (pairKey === '21' && includeExtraSlot) {
    return ['pair-21-0', 'pair-21-1', 'pair-21-2'];
  }
  return [`pair-${pairKey}-0`, `pair-${pairKey}-1`];
}

export function parseSlotPairKey(slotId: string): string {
  const m = slotId.match(/^pair-([^-]+)-\d+$/);
  return m ? m[1] : '';
}

export function evaluateKaryotypeRun(
  state: ClinicalKaryotypingState
): KaryotypeEvaluationResult {
  const spec = getMolecularCase(state.caseId).karyotype;
  const quality = computeMetaphaseQuality(state);

  const totalChromosomes = state.items.length;
  let placedCorrectPair = 0;
  let uprightCount = 0;
  let pairMismatchCount = 0;
  let upsideDownCount = 0;
  let unplacedCount = 0;
  let der9Correct = !spec.hasPhiladelphiaTranslocation;
  let der22Correct = !spec.hasPhiladelphiaTranslocation;
  let trisomy21Placed = 0;

  for (const item of state.items) {
    if (!item.placedSlotId) {
      unplacedCount += 1;
      continue;
    }
    const slotPair = parseSlotPairKey(item.placedSlotId);
    const pairOk = slotPair === item.expectedPairKey;
    const upright = item.currentOrientation === 0;
    if (pairOk) placedCorrectPair += 1;
    else pairMismatchCount += 1;

    if (upright) uprightCount += 1;
    else upsideDownCount += 1;

    if (item.kind === 'der9' && slotPair === '9' && upright) der9Correct = true;
    if (item.kind === 'der22' && slotPair === '22' && upright) der22Correct = true;
    if (item.kind === '21' && slotPair === '21') trisomy21Placed += 1;
  }

  const trisomy21Correct =
    spec.extraChromosomes.includes('21') ? trisomy21Placed === 3 : trisomy21Placed === 2;

  const expectedMitoticIndexPct = quality.mitoticIndexPct;
  const parsedMi = parseFloat(state.enteredMitoticIndex.replace('%', '').trim());
  const mitoticIndexOk =
    Number.isFinite(parsedMi) && Math.abs(parsedMi - expectedMitoticIndexPct) <= 0.15;

  const parsedCount = parseInt(state.enteredTotalCount.trim(), 10);
  const expectedTotalCount = quality.validSpread ? spec.chromosomeCount : 0;
  const totalCountOk = quality.validSpread
    ? parsedCount === spec.chromosomeCount
    : parsedCount === 0 || state.selectedIscn === 'unreadable';

  const expectedIscn: IscnFormulaOptionId = quality.validSpread
    ? spec.iscnFormula
    : 'unreadable';
  const iscnOk = state.selectedIscn === expectedIscn;

  const expectedLabVerdict: KaryotypeLabVerdictId = quality.validSpread
    ? spec.expectedVerdict
    : 'reject-redraw-heparin';
  const labVerdictOk = state.selectedLabVerdict === expectedLabVerdict;

  const expectedClinicalDecision: KaryotypeClinicalDecisionId = quality.validSpread
    ? spec.correctClinicalAction
    : 'defer-redraw-or-reharvest';
  const clinicalDecisionOk = state.selectedClinicalDecision === expectedClinicalDecision;

  const findings: KaryotypeAutopsyFinding[] = [];

  if (!quality.validSpread) {
    findings.push({
      code: quality.status,
      severity: 'critical',
      title: quality.headline,
      whatHappened: quality.detail,
      whyItMatters: {
        ar: 'لا يمكن إصدار مخطط صبغي موثوق دون انتشار استوائي واضح وأشرطة G-Banding حادة.',
        en: 'A reliable karyotype report requires live heparinized lymphocytes, arrest, hypotonic swelling, optimal drop, and crisp G-bands.',
      },
      correctAction: {
        ar: 'ارفض العينة واختر «إعادة السحب بأنبوب Heparin أو إعادة الحصاد» مع تأجيل التشخيص السريري.',
        en: 'Reject the specimen, request a fresh Green Heparin draw or re-harvest, and defer diagnosis.',
      },
    });
  } else {
    if (pairMismatchCount > 0 || unplacedCount > 0) {
      findings.push({
        code: 'placement-errors',
        severity: pairMismatchCount > 4 || unplacedCount > 4 ? 'critical' : 'warning',
        title: {
          ar: `أخطاء في ترتيب الصبغيات (${pairMismatchCount} في موضع خاطئ، ${unplacedCount} غير موضوع)`,
          en: `Chromosome Pairing Issues (${pairMismatchCount} mismatched, ${unplacedCount} unplaced)`,
        },
        whatHappened: {
          ar: 'تم وضع بعض الصبغيات في أزواج لا تتطابق مع طولها أو موقع السنترومير أو أشرطة G-Bands.',
          en: 'Some chromosomes were placed in pairs that do not match their length, centromere ratio, or G-band pattern.',
        },
        whyItMatters: {
          ar: 'الخلط بين أزواج المجموعات C أو G قد يخفي انتقالات أو تثلّثاً صبغياً حقيقياً.',
          en: 'Confusing Group C or G homologs can mask real translocations or trisomies.',
        },
        correctAction: {
          ar: 'قارن الطول النسبي وموقع السنترومير والأشرطة المظلمة عبر العدسة المكبّرة 1.8× قبل الإسقاط.',
          en: 'Compare relative length, centromere ratio, and dark G-bands with the 1.8× loupe before dropping.',
        },
      });
    }
    if (upsideDownCount > 0) {
      findings.push({
        code: 'orientation-errors',
        severity: 'warning',
        title: {
          ar: `صبغيات مقلوبة رأساً على عقب (${upsideDownCount})`,
          en: `Upside-Down Chromosomes (${upsideDownCount})`,
        },
        whatHappened: {
          ar: 'أُدرجت بعض الصبغيات والذراع الطويل (q) للأعلى بدلاً من الذراع القصير (p).',
          en: 'Some chromosomes were placed with the long q-arm pointing upward instead of the short p-arm.',
        },
        whyItMatters: {
          ar: 'المعايير الدولية ISCN تشترط دائماً وضع الذراع p للأعلى والذراع q للأسفل.',
          en: 'ISCN standards always require the short p-arm on top and the long q-arm on the bottom.',
        },
        correctAction: {
          ar: 'انقر على أي صبغي لتدويره 180° قبل تثبيته داخل المخطط.',
          en: 'Tap any chromosome to flip it 180° upright before snapping it into its slot.',
        },
      });
    }
    if (spec.hasPhiladelphiaTranslocation && (!der9Correct || !der22Correct)) {
      findings.push({
        code: 'missed-philadelphia',
        severity: 'critical',
        title: {
          ar: 'خطأ في تحديد صبغي فيلادلفيا der(22) أو der(9)',
          en: 'Missed Philadelphia Translocation der(22) / der(9)',
        },
        whatHappened: {
          ar: 'لم يُوضع الزوج 9 أو 22 مع المشتق المتبادل في موضعه الصحيح بشكل معتدل.',
          en: 'The elongated der(9) or shortened Ph der(22) chromosome was not properly paired and oriented.',
        },
        whyItMatters: {
          ar: 'صبغي فيلادلفيا هو العلامة التشخيصية الحاسمة لابيضاض الدم النقوي المزمن (CML).',
          en: 'Philadelphia der(22) is the hallmark diagnostic marker of chronic myeloid leukemia (CML).',
        },
        correctAction: {
          ar: 'طابق der(9) المتطاول مع 9 في C1 و der(22) [Ph] القصير مع 22 في G+Sex.',
          en: 'Pair elongated der(9) with 9 in C1 and shortened der(22) [Ph] with 22 in G+Sex.',
        },
      });
    }
  }

  if (!mitoticIndexOk) {
    findings.push({
      code: 'mitotic-index-math',
      severity: 'warning',
      title: {
        ar: `خطأ في حساب المؤشر الانقسامي (المتوقّع ${expectedMitoticIndexPct.toFixed(1)}%)`,
        en: `Mitotic Index Calculation Error (Expected ${expectedMitoticIndexPct.toFixed(1)}%)`,
      },
      whatHappened: {
        ar: `القيمة المدخلة (${state.enteredMitoticIndex || '—'}) لا تطابق (${quality.metaphaseCells} ÷ ${quality.totalCellsCounted}) × 100.`,
        en: `Entered value (${state.enteredMitoticIndex || '—'}) does not match (${quality.metaphaseCells} ÷ ${quality.totalCellsCounted}) × 100.`,
      },
      whyItMatters: {
        ar: 'يقيس المؤشر الانقسامي نجاح الاستجابة للـ PHA وكفاءة الحصاد قبل قراءة الشريحة.',
        en: 'Mitotic Index quantifies PHA culture vitality and harvest success.',
      },
      correctAction: {
        ar: 'اقسم عدد الأطوار الاستوائية على 200 ثم اضرب الناتج في 100.',
        en: 'Divide metaphase cells by 200 and multiply by 100.',
      },
    });
  }

  if (!iscnOk) {
    findings.push({
      code: 'iscn-mismatch',
      severity: 'critical',
      title: {
        ar: 'صيغة ISCN غير صحيحة',
        en: 'Incorrect ISCN Nomenclature Formula',
      },
      whatHappened: {
        ar: `الاختيار (${state.selectedIscn ?? '—'}) لا يطابق الصيغة الصحيحة (${expectedIscn}).`,
        en: `Selected (${state.selectedIscn ?? '—'}) does not match expected (${expectedIscn}).`,
      },
      whyItMatters: {
        ar: 'الصيغة الصبغية هي اللغة التشخيصية الموحّدة بين أطباء الوراثة والأورام والغدد.',
        en: 'ISCN nomenclature is the universal clinical report language across genetics and oncology.',
      },
      correctAction: {
        ar: `اختر الصيغة القياسية الدقيقة: ${expectedIscn}.`,
        en: `Select the exact ISCN string: ${expectedIscn}.`,
      },
    });
  }

  if (!labVerdictOk || !clinicalDecisionOk) {
    findings.push({
      code: 'decision-mismatch',
      severity: 'critical',
      title: {
        ar: 'عدم تطابق القرار المخبري أو السريري',
        en: 'Lab QC Verdict or Clinical Decision Mismatch',
      },
      whatHappened: {
        ar: 'أحد القرارين (أو كلاهما) لا يطابق جودة الشريحة والنتيجة الصبغية للمريض.',
        en: 'One or both submitted decisions conflict with specimen quality and cytogenetic findings.',
      },
      whyItMatters: {
        ar: 'القرار المزدوج الصحيح يحمي المريض من علاج خاطئ أو تأخير متابعة حرجة.',
        en: 'Accurate dual decision-making protects patients from misdiagnosis or delayed care.',
      },
      correctAction: {
        ar: 'راجع جودة الانتشار أولاً ثم اربط النتيجة بخطة المريض السريرية.',
        en: 'Audit spread quality first, then align clinical action with the true ISCN result.',
      },
    });
  }

  // Quantitative Score (0..100)
  let score = 0;
  if (quality.validSpread) {
    const pairScore = (placedCorrectPair / totalChromosomes) * 35;
    const orientScore = (uprightCount / totalChromosomes) * 15;
    score += pairScore + orientScore;
    if (mitoticIndexOk) score += 10;
    if (totalCountOk) score += 5;
    if (iscnOk) score += 10;
    if (labVerdictOk) score += 12.5;
    if (clinicalDecisionOk) score += 12.5;
  } else {
    // In Exam Mode, cleanly catching & rejecting a ruined run earns full credit on decision + MI!
    if (state.phaAdded) score += 10;
    if (mitoticIndexOk) score += 15;
    if (iscnOk) score += 20;
    if (labVerdictOk) score += 30;
    if (clinicalDecisionOk) score += 25;
  }

  score = Math.round(Math.max(0, Math.min(100, score)));
  if (
    quality.validSpread &&
    (upsideDownCount > 0 || pairMismatchCount > 0 || unplacedCount > 0) &&
    score >= 100
  ) {
    score = 99;
  }
  const passed = labVerdictOk && clinicalDecisionOk && score >= 75;

  return {
    score,
    passed,
    quality,
    expectedMitoticIndexPct,
    mitoticIndexOk,
    expectedTotalCount,
    totalCountOk,
    expectedIscn,
    iscnOk,
    expectedLabVerdict,
    labVerdictOk,
    expectedClinicalDecision,
    clinicalDecisionOk,
    totalChromosomes,
    placedCorrectPair,
    uprightCount,
    pairMismatchCount,
    upsideDownCount,
    unplacedCount,
    der9Correct,
    der22Correct,
    trisomy21Correct,
    findings,
  };
}

export function getGroupChromosomes(
  state: ClinicalKaryotypingState,
  group: KaryotypeGroupId
): KaryotypeSpecimenItem[] {
  return state.items.filter((item) => item.group === group);
}

export function getGroupProgress(
  state: ClinicalKaryotypingState,
  group: KaryotypeGroupId
): { placed: number; total: number } {
  const bucket = getGroupChromosomes(state, group);
  return {
    placed: bucket.filter((i) => i.placedSlotId !== null).length,
    total: bucket.length,
  };
}

export function countAllPlacedChromosomes(state: ClinicalKaryotypingState): number {
  return state.items.filter((i) => i.placedSlotId !== null).length;
}

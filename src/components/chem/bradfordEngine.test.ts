import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRADFORD_ATLAS_SLOTS,
  BRADFORD_RAW_REAGENT_BLANK_A,
  BRADFORD_STAINED_CUVETTE_BIAS_A,
  BRADFORD_STANDARDS,
  computeBradfordChamberReading,
  computeBradfordRawVsWater,
  computeBradfordScene1Cue,
  computeBradfordScene2Cue,
  computeBradfordScene3Cue,
  computeBradfordTrueAbsorbance595,
  computeIncubationKinetics,
  createInitialBradfordState,
  evaluateBradfordLab,
  shouldShowBradfordAtlasAttribution,
  type BradfordScene1Anchors,
  type BradfordScene2Anchors,
  type BradfordScene3Anchors,
} from './bradfordEngine';
import { MEDIA_GUIDE_LAB_IDS } from '../../data/labRegistry';

test('Bradford standard curve is strictly linear from 0.00 to 1.00 mg/mL with slope 0.800', () => {
  for (const s of BRADFORD_STANDARDS) {
    const a = computeBradfordTrueAbsorbance595(s.concMgMl);
    assert.ok(
      Math.abs(a - s.expectedA595) < 1e-6,
      `${s.label}: expected ${s.expectedA595}, got ${a}`
    );
  }
});

test('Bradford dye-depletion curve is continuous at 1.00 mg/mL and matches Unknown B (1.80 mg/mL)', () => {
  const at1 = computeBradfordTrueAbsorbance595(1.0);
  const justAbove1 = computeBradfordTrueAbsorbance595(1.0001);
  assert.equal(at1, 0.8);
  assert.ok(Math.abs(justAbove1 - at1) < 0.001);

  // Undiluted 1.80 mg/mL -> A595 ≈ 1.133 (nonlinear underestimation -21.3%)
  const undilutedA = computeBradfordTrueAbsorbance595(1.8);
  assert.ok(Math.abs(undilutedA - 1.1333) < 0.001);
  const naiveC = undilutedA / 0.8;
  const errPct = ((naiveC - 1.8) / 1.8) * 100;
  assert.ok(Math.abs(errPct - -21.3) < 0.2);

  // 1:2 diluted 0.90 mg/mL -> A595 = 0.720 exact
  const dilutedA = computeBradfordTrueAbsorbance595(0.9);
  assert.ok(Math.abs(dilutedA - 0.72) < 1e-6);
});

test('Reagent blank vs dH2O zeroing produces exact +0.450 A offset', () => {
  const state = createInitialBradfordState('training');
  state.tubes.S0.sampleUl = 100;
  state.tubes.S0.coomassieMl = 1.5;
  state.tubes.S0.mixed = true;
  state.tubes.S0.incubationSec = 300;

  const vsWater = computeBradfordChamberReading(state.tubes.S0, 595, false, 'water', 0);
  assert.equal(vsWater.displayedA, BRADFORD_RAW_REAGENT_BLANK_A);
  assert.ok(vsWater.artifacts.includes('ZEROED_ON_WATER'));

  const vsBlank = computeBradfordChamberReading(
    state.tubes.S0,
    595,
    false,
    'reagent-blank',
    BRADFORD_RAW_REAGENT_BLANK_A
  );
  assert.equal(vsBlank.displayedA, 0.0);
  assert.equal(vsBlank.artifacts.length, 0);
});

test('0.50 cm narrow cuvette halves absorbance (-50% error) and stained cuvette adds +0.110 A', () => {
  const state = createInitialBradfordState('exam');
  // 0.60 mg/mL at 595 nm -> true bound A = 0.480, raw vs water = 0.930
  const narrow = computeBradfordChamberReading(
    state.tubes.TRAP_NARROW,
    595,
    false,
    'reagent-blank',
    BRADFORD_RAW_REAGENT_BLANK_A
  );
  // (0.450 + 0.480) * 0.5 - 0.450 = 0.015 (severe ~ -50% on total raw optical path)
  const expectedNarrowRaw = (BRADFORD_RAW_REAGENT_BLANK_A + 0.48) * 0.5;
  assert.ok(Math.abs(narrow.rawOpticalA - expectedNarrowRaw) < 0.002);
  assert.ok(narrow.artifacts.includes('MISMATCHED_PATHLENGTH_05'));

  const stained = computeBradfordChamberReading(
    state.tubes.TRAP_STAINED,
    595,
    false,
    'reagent-blank',
    BRADFORD_RAW_REAGENT_BLANK_A
  );
  assert.ok(
    Math.abs(stained.displayedA - (0.48 + BRADFORD_STAINED_CUVETTE_BIAS_A)) < 0.002
  );
  assert.ok(stained.artifacts.includes('STAINED_REUSED_CUVETTE'));
});

test('Incubation kinetics under-develop early reads and plateau at 300 s (5:00 min)', () => {
  assert.equal(computeIncubationKinetics(0), 0.65);
  assert.equal(computeIncubationKinetics(300), 1.0);
  assert.equal(computeIncubationKinetics(600), 1.0);
  const f60 = computeIncubationKinetics(60);
  assert.ok(f60 > 0.7 && f60 < 0.75);

  // Dual-peak behavior: at 465 nm protein binding decreases unbound absorbance peak
  const raw0At465 = computeBradfordRawVsWater(0.0, 465, 300);
  const raw1At465 = computeBradfordRawVsWater(1.0, 465, 300);
  assert.ok(raw0At465 > 0.5);
  assert.ok(Number.isFinite(raw1At465));
});

test('GhostDragCue helpers return strictly null in Exam Mode and valid cues in Training Mode', () => {
  const s1Anchors: BradfordScene1Anchors = {
    tipBox: { x: 1, y: 1 },
    pipette: { x: 2, y: 2 },
    wasteBin: { x: 3, y: 3 },
    reagentBottle: { x: 4, y: 4 },
    timerPad: { x: 5, y: 5 },
    bottles: {
      S0: { x: 10, y: 10 },
      S1: { x: 20, y: 10 },
      S2: { x: 30, y: 10 },
      S3: { x: 40, y: 10 },
      S4: { x: 50, y: 10 },
      S5: { x: 60, y: 10 },
    },
    tubes: {
      S0: { x: 10, y: 50 },
      S1: { x: 20, y: 50 },
      S2: { x: 30, y: 50 },
      S3: { x: 40, y: 50 },
      S4: { x: 50, y: 50 },
      S5: { x: 60, y: 50 },
    },
  };
  const s2Anchors: BradfordScene2Anchors = {
    spectrometerChamber: { x: 10, y: 10 },
    spectrometerLid: { x: 11, y: 11 },
    spectrometerZero: { x: 12, y: 12 },
    spectrometerDial: { x: 13, y: 13 },
    tubes: s1Anchors.tubes,
  };
  const s3Anchors: BradfordScene3Anchors = {
    tipBox: { x: 1, y: 1 },
    pipette: { x: 2, y: 2 },
    wasteBin: { x: 3, y: 3 },
    reagentBottle: { x: 4, y: 4 },
    timerPad: { x: 5, y: 5 },
    bottles: { UNK_A: { x: 1, y: 2 }, UNK_B: { x: 2, y: 2 }, PBS: { x: 3, y: 2 } },
    tubes: { UNK_A: { x: 1, y: 9 }, UNK_B: { x: 2, y: 9 }, DIL_B: { x: 3, y: 9 } },
    chamber: { x: 9, y: 9 },
    lid: { x: 9, y: 8 },
  };

  const examState = createInitialBradfordState('exam');
  assert.equal(computeBradfordScene1Cue(examState, s1Anchors), null);
  assert.equal(computeBradfordScene2Cue(examState, s2Anchors), null);
  assert.equal(computeBradfordScene3Cue(examState, s3Anchors), null);

  const trainState = createInitialBradfordState('training');
  assert.ok(computeBradfordScene1Cue(trainState, s1Anchors)?.stepId === 's1-tip-S0');
  assert.ok(computeBradfordScene2Cue(trainState, s2Anchors)?.stepId === 's2-tune-595');
  assert.ok(computeBradfordScene3Cue(trainState, s3Anchors)?.stepId === 's3-tip-UNK_A');
});

test('Evaluation passes textbook run and catches forgotten DF = 2', () => {
  const clean = createInitialBradfordState('training');
  clean.zeroMode = 'reagent-blank';
  clean.zeroBaselineA = BRADFORD_RAW_REAGENT_BLANK_A;
  for (const s of BRADFORD_STANDARDS) {
    clean.tubes[s.id].sampleUl = 100;
    clean.tubes[s.id].coomassieMl = 1.5;
    clean.tubes[s.id].mixed = true;
    clean.tubes[s.id].incubationSec = 300;
    clean.tubes[s.id].recordedA = s.expectedA595;
    clean.tubes[s.id].isRead = true;
  }
  clean.tubes.UNK_A.isRead = true;
  clean.tubes.UNK_A.recordedA = 0.44;
  clean.tubes.UNK_B.isRead = true;
  clean.tubes.UNK_B.recordedA = 1.133;
  clean.tubes.DIL_B.isRead = true;
  clean.tubes.DIL_B.recordedA = 0.72;
  clean.slopeInput = '0.800';
  clean.rSquaredInput = '1.000';
  clean.unknownAInput = '0.55';
  clean.unknownBInput = '1.80';

  const res = evaluateBradfordLab(clean);
  assert.equal(res.passed, true);
  assert.equal(res.score, 100);

  // Forget DF = 2
  const forgotDf = { ...clean, unknownBInput: '0.90' };
  const resForgot = evaluateBradfordLab(forgotDf);
  assert.equal(resForgot.passed, false);
  assert.ok(resForgot.findings.some((f) => f.code === 'MISSING_DILUTION_FACTOR'));
});

test('Atlas attribution guard stays honest and lists the exact 3 WebP filenames', () => {
  assert.equal(shouldShowBradfordAtlasAttribution('loading'), false);
  assert.equal(shouldShowBradfordAtlasAttribution('missing'), false);
  assert.equal(shouldShowBradfordAtlasAttribution('loaded'), true);
  assert.deepEqual(
    BRADFORD_ATLAS_SLOTS.map((s) => s.filename),
    [
      'bradford-color-gradient.webp',
      'bradford-calibration-curve.webp',
      'bradford-cuvette-stain-vs-clean.webp',
    ]
  );
  assert.equal(MEDIA_GUIDE_LAB_IDS.has('bradford-protein-assay'), false);
});

test('Protein foam artifact adds +0.045..+0.085 A scattering bias and logs quantitatively', () => {
  const s = createInitialBradfordState('exam');
  s.zeroMode = 'reagent-blank';
  s.zeroBaselineA = BRADFORD_RAW_REAGENT_BLANK_A;
  s.wavelengthNm = 595;
  s.tubes.S3.sampleUl = 100;
  s.tubes.S3.coomassieMl = 1.5;
  s.tubes.S3.mixed = true;
  s.tubes.S3.incubationSec = 300;

  const cleanRead = computeBradfordChamberReading(s.tubes.S3, 595, false, 'reagent-blank', BRADFORD_RAW_REAGENT_BLANK_A);
  const foamyTube = { ...s.tubes.S3, hasFoamArtifact: true, foamBiasA: 0.068 };
  const foamyRead = computeBradfordChamberReading(foamyTube, 595, false, 'reagent-blank', BRADFORD_RAW_REAGENT_BLANK_A);

  assert.ok(foamyRead.artifacts.includes('MIXING_FOAM_BUBBLES'));
  assert.equal(Number((foamyRead.displayedA - cleanRead.displayedA).toFixed(3)), 0.068);
});

test('BradfordProteinLab removes tap-to-shake, wires reusable pour/mix hooks, and hides Exam Mode spoilers', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('src/components/labs/BradfordProteinLab.tsx', 'utf8');

  // Zero tap-to-shake remnants
  assert.doesNotMatch(src, /triggerMixTube/);
  // Reuses shared tactile standards
  assert.match(src, /useContinuousPour/);
  assert.match(src, /useTactileMixShake/);
  assert.match(src, /<LabInstructionBanner/);
  // Exam Mode hides 595 nm peak label and bound spectrum curve before sweeping
  assert.match(src, /highlightPeak=\{state\.mode === 'training'\}/);
  // Exam Mode hides trap cuvette giveaway labels ('ضيقة' and '+0.110 A')
  assert.match(src, /state\.mode === 'training'[\s\S]{0,400}\+0\.110 A/);
  assert.match(src, /state\.mode === 'training'[\s\S]{0,400}ضيقة/);
  // Clean single PBS label (no PBS / dH₂O dual label on Scene 3 bottle)
  assert.doesNotMatch(src, /subLabel="dH₂O"/);
});


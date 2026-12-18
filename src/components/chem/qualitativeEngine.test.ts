import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CATIONS,
  applyDropToCobaltTube,
  applyDropToGroup1,
  applyDropToGroup2,
  createInitialQualState,
  decantGroup1,
  decantGroup2Cu,
  evaluateQualLab,
  generateUnknownCations,
  getCobaltColor,
  getPhStripColor,
  heatGroup1Tube,
  measurePhStrip,
  spinCentrifuge,
  stepCobaltThermalBath,
} from './qualitativeEngine';

test('Training mode always contains all 4 cations; Exam mode picks 2 or 3 deterministically', () => {
  assert.deepEqual(generateUnknownCations('guided'), [...ALL_CATIONS]);
  const e1 = generateUnknownCations('realistic', 42);
  const e2 = generateUnknownCations('realistic', 42);
  assert.deepEqual(e1, e2);
  assert.ok(e1.length === 2 || e1.length === 3);
  assert.equal(new Set(e1).size, e1.length);
});

test('Scene 1 Le Chatelier shifts pink <-> royal blue with Conc. HCl, H2O, AgNO3, and thermal baths', () => {
  let s = createInitialQualState('guided');
  assert.equal(s.concTube.blueShift, 0);
  assert.equal(getCobaltColor(0), '#f472b6');

  for (let i = 0; i < 5; i++) s = applyDropToCobaltTube(s, 'conc', 'conc_hcl');
  assert.equal(s.concTube.blueShift, 1);
  assert.equal(s.s1VisitedBlue, true);
  assert.equal(getCobaltColor(1), '#1d4ed8');

  // AgNO3 precipitates white AgCl and drives back to pink
  for (let i = 0; i < 3; i++) s = applyDropToCobaltTube(s, 'conc', 'agno3');
  assert.ok(s.concTube.whiteAgClAmount > 0.6);
  assert.ok(s.concTube.blueShift <= 0.25);
  assert.equal(s.s1ReturnedPink, true);

  // Hot bath shifts endothermic equilibrium right (blue); ice bath returns pink
  for (let i = 0; i < 5; i++) s = stepCobaltThermalBath(s, 'hot', 0.5);
  assert.equal(s.s1HotBlue, true);
  assert.ok(s.thermalTube.blueShift >= 0.85);
  for (let i = 0; i < 5; i++) s = stepCobaltThermalBath(s, 'ice', 0.5);
  assert.equal(s.s1IcePink, true);
  assert.ok(s.thermalTube.blueShift <= 0.18);
});

test('Scene 2 perfect Group I workflow separates Pb2+ (yellow PbI2) and Ag+ (re-precipitated white AgCl)', () => {
  let s = createInitialQualState('guided');
  s = applyDropToGroup1(s, 'unknown', 'hcl_6m');
  s = applyDropToGroup1(s, 'unknown', 'hcl_6m');
  assert.equal(s.group1.precipitateFormed, true);
  assert.equal(s.group1.agClPresentInPellet, true);
  assert.equal(s.group1.pbCl2PresentInPellet, true);

  const spin1 = spinCentrifuge(s, 'scene2', true);
  assert.equal(spin1.imbalanced, false);
  s = spin1.nextState;
  s = decantGroup1(s, 's1');
  assert.equal(s.group1.s1Contaminated, false);

  s = applyDropToGroup1(s, 'unknown', 'hot_h2o');
  s = heatGroup1Tube(s, 2);
  assert.equal(s.group1.heatedInHotBath, true);
  s = spinCentrifuge(s, 'scene2', true).nextState;
  s = decantGroup1(s, 'pb');
  s = applyDropToGroup1(s, 'pb', 'ki_01m');
  s = applyDropToGroup1(s, 'pb', 'ki_01m');
  assert.equal(s.group1.pbYellowConfirmed, true);

  s = applyDropToGroup1(s, 'unknown', 'nh3_6m');
  s = applyDropToGroup1(s, 'unknown', 'nh3_6m');
  assert.equal(s.group1.agClDissolvedInNh3, true);
  s = applyDropToGroup1(s, 'unknown', 'hno3_6m');
  s = applyDropToGroup1(s, 'unknown', 'hno3_6m');
  assert.equal(s.group1.agWhiteConfirmed, true);
  assert.equal(s.errorsLog.length, 0);
});

test('Exam Mode logs wrong reagent order, unbalanced centrifuge, decant without spin, and skipped hot bath', () => {
  let s = createInitialQualState('realistic', 101);
  // Premature NaOH before HCl -> murky sludge + WRONG_REAGENT_ORDER
  s = applyDropToGroup1(s, 'unknown', 'naoh_6m');
  assert.equal(s.group1.muddySludge, true);
  assert.ok(s.errorsLog.includes('WRONG_REAGENT_ORDER'));

  // Unbalanced centrifuge spin -> CENTRIFUGE_UNBALANCED + disturbed pellet
  const badSpin = spinCentrifuge(s, 'scene2', false);
  assert.equal(badSpin.imbalanced, true);
  s = badSpin.nextState;
  assert.ok(s.errorsLog.includes('CENTRIFUGE_UNBALANCED'));

  // Decant S1 without valid spin -> DECANT_WITHOUT_CENTRIFUGE
  s = decantGroup1(s, 's1');
  assert.ok(s.errorsLog.includes('DECANT_WITHOUT_CENTRIFUGE'));
  assert.equal(s.group1.s1Contaminated, true);

  // Decant Pb without heating at 85 C -> SKIPPED_HOT_WATER_SEPARATION
  s = decantGroup1(s, 'pb');
  assert.ok(s.errorsLog.includes('SKIPPED_HOT_WATER_SEPARATION'));
});

test('Scene 3 pH control, excess NH3 sapphire complex, and KSCN blood-red Fe3+ test', () => {
  let s = createInitialQualState('guided');
  s = measurePhStrip(s);
  assert.equal(s.group2.phCheckedAcid, true);
  assert.equal(getPhStripColor(1.5), '#DC2626');
  assert.equal(getPhStripColor(10.8), '#6D28D9');

  // Raise pH to precipitate Cu(OH)2 and Fe(OH)3
  for (let i = 0; i < 3; i++) s = applyDropToGroup2(s, 'naoh_6m');
  assert.equal(s.group2.cuOh2Precipitated, true);
  assert.equal(s.group2.feOh3Precipitated, true);
  s = measurePhStrip(s);
  assert.equal(s.group2.phCheckedAlkaline, true);

  // Excess NH3 (pH >= 10) -> sapphire [Cu(NH3)4]2+
  for (let i = 0; i < 3; i++) s = applyDropToGroup2(s, 'nh3_6m');
  assert.equal(s.group2.cuComplexDissolved, true);
  s = spinCentrifuge(s, 'scene3', true).nextState;
  s = decantGroup2Cu(s);
  assert.equal(s.group2.cuSapphireDecanted, true);

  // Redissolve Fe(OH)3 in HCl then confirm blood-red [Fe(SCN)]2+
  s = applyDropToGroup2(s, 'hcl_6m');
  s = applyDropToGroup2(s, 'hcl_6m');
  s = applyDropToGroup2(s, 'kscn_01m');
  assert.equal(s.group2.feBloodRedConfirmed, true);
});

test('Scene 4 evaluation passes flawless run at 100% and catches wrong identifications', () => {
  let s = createInitialQualState('guided');
  s.guessedIons = { 'Ag+': true, 'Pb2+': true, 'Cu2+': true, 'Fe3+': true };
  s.leChatelierAnswer = 'endothermic';
  s.kspConditionAnswer = 'q_gt_ksp';
  const perfect = evaluateQualLab(s);
  assert.equal(perfect.passed, true);
  assert.equal(perfect.score, 100);
  assert.equal(perfect.findings.length, 0);

  s.guessedIons['Pb2+'] = false;
  s.leChatelierAnswer = 'exothermic';
  const flawed = evaluateQualLab(s);
  assert.equal(flawed.passed, false);
  assert.ok(flawed.findings.some((f) => f.code === 'WRONG_CATION_ID'));
  assert.ok(flawed.findings.some((f) => f.code === 'WRONG_LE_CHATELIER_SIGN'));
});

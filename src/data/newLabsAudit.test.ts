import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEST_START_GUIDES, resolveTestStartGuideId } from './testGuides';
import { getMissionById } from './missions';
import { getMissionScienceSpec } from './scienceTheoryData';
import { getVoiceScript } from './voiceScripts';
import { getLabPadContentSafe } from './labPadRegistry';
import { MOLECULAR_CASES } from './molecularCases';

const NINE_NEW_LAB_IDS = [
  'standard-solution-dilution',
  'calorimetry-thermochemistry',
  'iodine-clock-kinetics',
  'equilibrium-ksp-qualitative',
  'redox-titration',
  'clinical-elisa-diagnostics',
  'clinical-pcr-electrophoresis',
  'clinical-karyotyping-cytogenetics',
  'full-patient-diagnostic-journey',
] as const;

const LAB_COMPONENT_FILES: Record<(typeof NINE_NEW_LAB_IDS)[number], string> = {
  'standard-solution-dilution': 'src/components/labs/StandardSolutionDilutionLab.tsx',
  'calorimetry-thermochemistry': 'src/components/labs/CalorimetryThermochemistryLab.tsx',
  'iodine-clock-kinetics': 'src/components/labs/IodineClockKineticsLab.tsx',
  'equilibrium-ksp-qualitative': 'src/components/labs/EquilibriumKspQualitativeLab.tsx',
  'redox-titration': 'src/components/labs/RedoxTitrationLab.tsx',
  'clinical-elisa-diagnostics': 'src/components/labs/ClinicalElisaDiagnosticsLab.tsx',
  'clinical-pcr-electrophoresis': 'src/components/labs/ClinicalPcrGelLab.tsx',
  'clinical-karyotyping-cytogenetics': 'src/components/labs/ClinicalKaryotypingLab.tsx',
  'full-patient-diagnostic-journey': 'src/components/labs/FullPatientJourneyLab.tsx',
};

test('All 9 new labs have complete bilingual AR+EN parity in testGuides, missions, scienceTheoryData, LabPad, and voiceScripts', () => {
  for (const id of NINE_NEW_LAB_IDS) {
    const guideId = resolveTestStartGuideId(id);
    assert.ok(guideId && guideId in TEST_START_GUIDES, `Missing testGuide for ${id}`);
    const guide = TEST_START_GUIDES[guideId];
    assert.ok(guide.title.ar.trim() && guide.title.en.trim(), `Empty guide title for ${id}`);
    assert.ok(guide.objective.ar.trim() && guide.objective.en.trim(), `Empty guide objective for ${id}`);

    const mission = getMissionById(id);
    assert.ok(mission, `Missing mission for ${id}`);
    assert.ok(mission.title.ar.trim() && mission.title.en.trim(), `Empty mission title for ${id}`);

    const sci = getMissionScienceSpec(mission);
    assert.ok(sci.moleculeRole.ar.trim() && sci.moleculeRole.en.trim(), `Empty science spec for ${id}`);

    const pad = getLabPadContentSafe(id);
    assert.ok(pad, `Missing LabPad for ${id}`);
    assert.ok(pad.theory.principle.ar.trim() && pad.theory.principle.en.trim(), `Empty LabPad theory for ${id}`);

    const voice = getVoiceScript(id);
    assert.ok(voice, `Missing voiceScript for ${id}`);
    assert.ok(voice.text.ar.trim() && /[\u0600-\u06FF]/.test(voice.text.ar), `Invalid AR voice script for ${id}`);
    assert.ok(voice.text.en.trim() && !/[\u0600-\u06FF]/.test(voice.text.en), `Invalid EN voice script for ${id}`);
  }
});

test('All 9 new lab components wire GhostDragCue + PinnedStepBanner with 6 s idle delay', () => {
  const sharedPhlebSrc = readFileSync('src/components/molecular/SharedPhlebotomyStage.tsx', 'utf8');
  for (const id of NINE_NEW_LAB_IDS) {
    const src = readFileSync(LAB_COMPONENT_FILES[id], 'utf8');
    const cueSrc =
      /<GhostDragCue/.test(src) || !/<SharedPhlebotomyStage/.test(src) ? src : sharedPhlebSrc;
    assert.match(cueSrc, /<GhostDragCue/, `${id} missing <GhostDragCue`);
    assert.match(src, /<PinnedStepBanner/, `${id} missing <PinnedStepBanner`);
    assert.match(cueSrc, /idleDelayMs=\{6000\}/, `${id} missing idleDelayMs={6000}`);
  }

  // GhostDragCue default idle delay must be 6000 ms
  const ghostSrc = readFileSync('src/components/common/GhostDragCue.tsx', 'utf8');
  assert.match(ghostSrc, /idleDelayMs\s*=\s*6000/);
});

test('Audited scientific accuracy markers and clinical ground truth stay intact', () => {
  // Exact ELISA S/CO math checks against molecularCases.ts
  const down = MOLECULAR_CASES['down-tsh'];
  const cml = MOLECULAR_CASES['cml-hbsag'];
  const healthy = MOLECULAR_CASES['healthy-control'];
  assert.equal(Number((down.elisa.cleanPatientOd / down.elisa.cutoffOd).toFixed(2)), 3.6);
  assert.equal(down.elisa.cleanNumericValue, 14.8);
  assert.equal(Number((cml.elisa.cleanPatientOd / cml.elisa.cutoffOd).toFixed(2)), 5.29);
  assert.equal(Number((healthy.elisa.cleanPatientOd / healthy.elisa.cutoffOd).toFixed(2)), 0.23);

  // Mitotic Index checks
  assert.equal(Number(((down.karyotype.metaphaseCells / down.karyotype.totalCellsCounted) * 100).toFixed(1)), 4.0);
  assert.equal(Number(((cml.karyotype.metaphaseCells / cml.karyotype.totalCellsCounted) * 100).toFixed(1)), 4.5);
  assert.equal(Number(((healthy.karyotype.metaphaseCells / healthy.karyotype.totalCellsCounted) * 100).toFixed(1)), 3.5);

  // Key scientific clarifications in scienceTheoryData.ts
  const sciElisa = getMissionScienceSpec(getMissionById('clinical-elisa-diagnostics')!);
  assert.match(sciElisa.moleculeRole.en, /SPS/);
  const sciPcr = getMissionScienceSpec(getMissionById('clinical-pcr-electrophoresis')!);
  assert.match(sciPcr.moleculeRole.en, /RT-PCR/);
  assert.match(sciPcr.moleculeRole.en, /QF-PCR/);
  const sciKaryo = getMissionScienceSpec(getMissionById('clinical-karyotyping-cytogenetics')!);
  assert.match(sciKaryo.moleculeRole.en, /47,XY,\+21/);
  assert.match(sciKaryo.moleculeRole.en, /Denver/);
  const sciJourney = getMissionScienceSpec(getMissionById('full-patient-diagnostic-journey')!);
  assert.match(sciJourney.moleculeRole.en, /CLSI GP41/);
  assert.match(sciJourney.moleculeRole.en, /light-blue citrate/);
  const sciKin = getMissionScienceSpec(getMissionById('iodine-clock-kinetics')!);
  assert.match(sciKin.moleculeRole.en, /273\.15/);
  assert.match(sciKin.moleculeRole.en, /8\.314/);
  const sciRedox = getMissionScienceSpec(getMissionById('redox-titration')!);
  assert.match(sciRedox.moleculeRole.en, /HNO₃/);
  assert.match(sciRedox.moleculeRole.en, /top-of-meniscus/);
});

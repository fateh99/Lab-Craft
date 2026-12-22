import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_LAB_IDS,
  FULL_CONSEQUENCE_PHYSICS_LAB_IDS,
  isFullConsequencePhysicsLab,
  toLabMode,
  toLabRunMode,
} from '../types/labDiagnostics';
import {
  ALL_SPOTLIGHT_TOUR_IDS,
  LAB_MODE_SPOTLIGHT_STEP,
  getSpotlightTour,
} from '../data/spotlightTours';
import { getVoiceScript } from '../data/voiceScripts';

test('toLabMode and toLabRunMode convert bidirectionally between guided/realistic and training/exam', () => {
  assert.equal(toLabMode('guided'), 'training');
  assert.equal(toLabMode('realistic'), 'exam');
  assert.equal(toLabRunMode('training'), 'guided');
  assert.equal(toLabRunMode('exam'), 'realistic');
  assert.equal(toLabMode(toLabRunMode('training')), 'training');
  assert.equal(toLabMode(toLabRunMode('exam')), 'exam');
});

test('isFullConsequencePhysicsLab identifies Wave-1 full-physics labs and marks legacy labs false', () => {
  assert.equal(isFullConsequencePhysicsLab('standard-solution-dilution'), true);
  assert.equal(isFullConsequencePhysicsLab('calorimetry-thermochemistry'), true);
  assert.equal(isFullConsequencePhysicsLab('iodine-clock-kinetics'), true);
  assert.equal(isFullConsequencePhysicsLab('equilibrium-ksp-qualitative'), true);
  assert.equal(isFullConsequencePhysicsLab('redox-titration'), true);
  assert.equal(isFullConsequencePhysicsLab('clinical-elisa-diagnostics'), true);
  assert.equal(isFullConsequencePhysicsLab('clinical-pcr-electrophoresis'), true);
  assert.equal(isFullConsequencePhysicsLab('clinical-karyotyping-cytogenetics'), true);
  assert.equal(isFullConsequencePhysicsLab('full-patient-diagnostic-journey'), true);
  assert.equal(FULL_CONSEQUENCE_PHYSICS_LAB_IDS.size, 9);

  const legacyLabs = ALL_LAB_IDS.filter(
    (id) => !FULL_CONSEQUENCE_PHYSICS_LAB_IDS.has(id)
  );
  assert.ok(legacyLabs.length >= 30);
  for (const id of legacyLabs) {
    assert.equal(isFullConsequencePhysicsLab(id), false);
  }
  assert.equal(isFullConsequencePhysicsLab(null), false);
  assert.equal(isFullConsequencePhysicsLab(undefined), false);
});

test('LAB_MODE_SPOTLIGHT_STEP has exact bilingual copy, matching voice script, and single injection per tour', () => {
  assert.equal(LAB_MODE_SPOTLIGHT_STEP.target, 'lab-mode-toggle');
  assert.equal(LAB_MODE_SPOTLIGHT_STEP.title.ar, 'وضع التدريب والامتحان');
  assert.equal(LAB_MODE_SPOTLIGHT_STEP.title.en, 'Training vs. Exam Mode');
  assert.equal(
    LAB_MODE_SPOTLIGHT_STEP.instruction.ar,
    'تعلّم الخطوات بأمان في وضع التدريب، وعندما تكون مستعداً انتقل إلى وضع الامتحان: هناك يمكنك عمل ما تشاء بحرية تامة كما في المخبر الحقيقي دون تنبيهات مسبقة، لتكتشف أثر كل قرار أو خطأ في التقرير التحليلي النهائي.'
  );
  assert.equal(
    LAB_MODE_SPOTLIGHT_STEP.instruction.en,
    "Learn step-by-step in Training Mode. When you're ready, switch to Exam Mode—where you are completely free to act however you want just like in a real lab, with no hand-holding, and every decision or mistake shapes your final diagnostic report."
  );

  const voiceCue = getVoiceScript(LAB_MODE_SPOTLIGHT_STEP.id);
  assert.ok(voiceCue, 'Expected matching voice cue for spotlight-lab-mode-toggle');
  assert.ok(voiceCue.text.ar.trim().length > 10);
  assert.ok(voiceCue.text.en.trim().length > 10);

  for (const tourId of ALL_SPOTLIGHT_TOUR_IDS) {
    const tour = getSpotlightTour(tourId);
    assert.ok(tour);
    const matching = tour.steps.filter((s) => s.target === 'lab-mode-toggle');
    assert.equal(
      matching.length,
      1,
      `Expected exactly one lab-mode-toggle step in ${tourId}`
    );
  }
});

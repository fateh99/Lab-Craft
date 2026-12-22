import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CALCULATOR_LAB_IDS,
  FULL_EXAM_PHYSICS_LAB_IDS,
  MEDIA_GUIDE_LAB_IDS,
  getLabById,
} from '../data/labRegistry';
import {
  EXPECTED_CLSI_ORDER,
  createInitialJourneyState,
  evaluateClsiDrawOrder,
  evaluateIntegratedJourney,
  getInjectedTubeForRoom,
} from '../data/patientJourneyContext';

test('full-patient-diagnostic-journey registry flags match Batch 4B contract', () => {
  const entry = getLabById('full-patient-diagnostic-journey');
  assert.ok(entry);
  assert.equal(entry.domain, 'clinical-diagnostics');
  assert.equal(entry.readinessTier, 'release-ready');
  assert.equal(MEDIA_GUIDE_LAB_IDS.has('full-patient-diagnostic-journey'), false);
  assert.equal(CALCULATOR_LAB_IDS.has('full-patient-diagnostic-journey'), true);
  assert.equal(FULL_EXAM_PHYSICS_LAB_IDS.has('full-patient-diagnostic-journey'), true);
});

test('CLSI 3-tube Order of Draw accepts SST -> Heparin -> EDTA and catches EDTA carryover', () => {
  assert.equal(evaluateClsiDrawOrder(EXPECTED_CLSI_ORDER).ok, true);
  assert.equal(evaluateClsiDrawOrder(['yellow-sst', 'green-heparin', 'purple-edta']).ok, true);

  const edtaFirst = evaluateClsiDrawOrder(['purple-edta', 'yellow-sst', 'green-heparin']);
  assert.equal(edtaFirst.ok, false);
  assert.ok(edtaFirst.reason);

  const edtaBeforeHep = evaluateClsiDrawOrder(['yellow-sst', 'purple-edta', 'green-heparin']);
  assert.equal(edtaBeforeHep.ok, false);

  const hepBeforeSst = evaluateClsiDrawOrder(['green-heparin', 'yellow-sst', 'purple-edta']);
  assert.equal(hepBeforeSst.ok, false);
});

test('cross-room tube swap and hemolysis propagate directly into downstream room injection', () => {
  const base = createInitialJourneyState('exam', 'cml-hbsag');
  const swapped = {
    ...base,
    drawSequence: [...EXPECTED_CLSI_ORDER],
    clsiOrderOk: false,
    hemolyzedByTube: {
      'yellow-sst': true,
      'green-heparin': false,
      'purple-edta': false,
    },
    tubeAssignments: {
      elisa: 'yellow-sst' as const,
      pcr: 'green-heparin' as const, // wrong! Heparin poisons Taq
      karyotype: 'purple-edta' as const, // wrong! EDTA yields 0 metaphases
    },
  };

  assert.deepEqual(getInjectedTubeForRoom(swapped, 'elisa'), {
    tubeType: 'yellow-sst',
    hemolyzed: true,
    clsiOrderOk: false,
  });
  assert.deepEqual(getInjectedTubeForRoom(swapped, 'pcr'), {
    tubeType: 'green-heparin',
    hemolyzed: false,
    clsiOrderOk: false,
  });
  assert.deepEqual(getInjectedTubeForRoom(swapped, 'karyotype'), {
    tubeType: 'purple-edta',
    hemolyzed: false,
    clsiOrderOk: false,
  });

  const evalWrong = evaluateIntegratedJourney({
    ...swapped,
    selectedIntegratedDecision: 'cml-tki-with-hbv-prophylaxis',
  });
  assert.equal(evalWrong.hasDefect, true);
  assert.equal(evalWrong.expectedDecision, 'reject-redraw-affected-tube');
  assert.equal(evalWrong.decisionOk, false);
  assert.equal(evalWrong.passed, false);
});

test('clean CLSI journeys pass with exact integrated clinical decisions across all 3 cases', () => {
  const scenarios = [
    { caseId: 'cml-hbsag' as const, decision: 'cml-tki-with-hbv-prophylaxis' as const },
    { caseId: 'down-tsh' as const, decision: 'down-trisomy21-endo-counseling' as const },
    { caseId: 'healthy-control' as const, decision: 'healthy-reassure-archive' as const },
  ];

  for (const sc of scenarios) {
    const base = createInitialJourneyState('exam', sc.caseId);
    const res = evaluateIntegratedJourney({
      ...base,
      drawSequence: [...EXPECTED_CLSI_ORDER],
      clsiOrderOk: true,
      elisaResult: {
        score: 96, passed: true, tubeUsed: 'yellow-sst', odBlank: 0.04, odNc: 0.06, odPc: 1.9, odPtMean: 1.6, scoRatio: 3.5, verdict: 'valid-positive', clinicalDecision: null, errors: [],
      },
      pcrResult: {
        score: 95, passed: true, tubeUsed: 'purple-edta', purityRatio: 1.88, concNgUl: 85, patientBandsBp: [250, 385], verdict: 'approve-positive', clinicalDecision: null, errors: [],
      },
      karyotypeResult: {
        score: 98, passed: true, tubeUsed: 'green-heparin', mitoticIndexPct: 4.5, chromosomeCount: 46, iscn: '46,XY', verdict: 'approve-normal', clinicalDecision: null, errors: [],
      },
      selectedIntegratedDecision: sc.decision,
    });
    assert.equal(res.decisionOk, true);
    assert.equal(res.hasDefect, false);
    assert.equal(res.passed, true);
    assert.ok(res.score >= 95);
  }
});

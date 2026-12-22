import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHROMOSOME_SPECS,
  KARYOTYPE_GROUPS,
  getMolecularCase,
} from '../data/molecularCases';
import {
  CALCULATOR_LAB_IDS,
  FULL_EXAM_PHYSICS_LAB_IDS,
  MEDIA_GUIDE_LAB_IDS,
  getLabById,
} from '../data/labRegistry';
import {
  buildSpecimenChromosomes,
  computeMetaphaseQuality,
  createInitialKaryotypeState,
  evaluateKaryotypeRun,
  getGroupProgress,
  type ClinicalKaryotypingState,
} from './clinicalKaryotypingEngine';

function fillCleanWorkflow(
  state: ClinicalKaryotypingState,
  overrides?: Partial<ClinicalKaryotypingState>
): ClinicalKaryotypingState {
  return {
    ...state,
    drawnTube: 'heparin-green',
    selectedTube: 'heparin-green',
    needleInserted: true,
    tourniquetApplied: true,
    tourniquetRemoved: true,
    gauzeApplied: true,
    inversionCount: 8,
    bloodTransferred: true,
    phaAdded: true,
    flaskInIncubator: true,
    cultureProgressPct: 100,
    cultureComplete: true,
    colcemidAdded: true,
    kclAdded: true,
    fixativeAdded: true,
    slideDropped: true,
    dropHeightZone: 'optimal',
    trypsinGiemsaDone: true,
    slideOnMicroscope: true,
    microscopeInspected: true,
    ...overrides,
  };
}

function autoPlacePerfectly(state: ClinicalKaryotypingState): ClinicalKaryotypingState {
  const used = new Map<string, number>();
  const items = state.items.map((item) => {
    const idx = used.get(item.expectedPairKey) ?? 0;
    used.set(item.expectedPairKey, idx + 1);
    return {
      ...item,
      currentOrientation: 0 as const,
      placedSlotId: `pair-${item.expectedPairKey}-${idx}`,
    };
  });
  return { ...state, items };
}

test('clinical-karyotyping-cytogenetics registry capability flags match Batch 4A contract', () => {
  const entry = getLabById('clinical-karyotyping-cytogenetics');
  assert.ok(entry);
  assert.equal(entry.domain, 'clinical-diagnostics');
  assert.equal(entry.readinessTier, 'release-ready');
  assert.equal(MEDIA_GUIDE_LAB_IDS.has('clinical-karyotyping-cytogenetics'), false);
  assert.equal(CALCULATOR_LAB_IDS.has('clinical-karyotyping-cytogenetics'), true);
  assert.equal(FULL_EXAM_PHYSICS_LAB_IDS.has('clinical-karyotyping-cytogenetics'), true);
});

test('specimen builders produce exact chromosome counts and groups across all 3 cases', () => {
  const fixedRng = () => 0.3;

  const down = buildSpecimenChromosomes('down-tsh', fixedRng);
  assert.equal(down.length, 47);
  assert.equal(down.filter((i) => i.kind === '21').length, 3);
  assert.equal(down.filter((i) => i.kind === 'X').length, 2);
  assert.equal(down.filter((i) => i.kind === 'Y').length, 0);

  const cml = buildSpecimenChromosomes('cml-hbsag', fixedRng);
  assert.equal(cml.length, 46);
  assert.equal(cml.filter((i) => i.kind === 'der9').length, 1);
  assert.equal(cml.filter((i) => i.kind === 'der22').length, 1);
  assert.equal(cml.filter((i) => i.kind === 'X').length, 1);
  assert.equal(cml.filter((i) => i.kind === 'Y').length, 1);

  const normal = buildSpecimenChromosomes('healthy-control', fixedRng);
  assert.equal(normal.length, 46);
  assert.equal(normal.filter((i) => i.kind === 'der9' || i.kind === 'der22').length, 0);
  assert.equal(normal.filter((i) => i.kind === '21').length, 2);

  // Acrocentric satellites check: 13-15, 21, 22 have satellites; Y does not
  for (const kind of ['13', '14', '15', '21', '22'] as const) {
    assert.equal(CHROMOSOME_SPECS[kind].satellites, true);
  }
  assert.equal(CHROMOSOME_SPECS.Y.satellites, false);

  // At least 1 chromosome starts upside-down per group
  for (const grp of KARYOTYPE_GROUPS) {
    const bucket = normal.filter((i) => i.group === grp.id);
    assert.ok(bucket.some((i) => i.currentOrientation === 180));
  }
});

test('wrong anticoagulant tubes (EDTA / SST) yield 0 metaphases and require rejection', () => {
  for (const badTube of ['edta-purple', 'sst-yellow'] as const) {
    const st = fillCleanWorkflow(createInitialKaryotypeState('down-tsh', 'exam', { rng: () => 0.2 }), {
      drawnTube: badTube,
      selectedTube: badTube,
    });
    const q = computeMetaphaseQuality(st);
    assert.equal(q.validSpread, false);
    assert.equal(q.status, 'no-metaphases-wrong-tube');
    assert.equal(q.metaphaseCells, 0);
    assert.equal(q.mitoticIndexPct, 0);

    const evalPass = evaluateKaryotypeRun({
      ...st,
      enteredMitoticIndex: '0',
      enteredTotalCount: '0',
      selectedIscn: 'unreadable',
      selectedLabVerdict: 'reject-redraw-heparin',
      selectedClinicalDecision: 'defer-redraw-or-reharvest',
    });
    assert.equal(evalPass.passed, true);
    assert.equal(evalPass.iscnOk, true);
  }
});

test('harvest physics flag missing Colcemid/KCl, low drop height, and missing Giemsa', () => {
  const base = createInitialKaryotypeState('cml-hbsag', 'exam', { rng: () => 0.4 });

  const noCol = computeMetaphaseQuality(fillCleanWorkflow(base, { colcemidAdded: false }));
  assert.equal(noCol.validSpread, false);
  assert.equal(noCol.status, 'tangled-no-colcemid-kcl');

  const noKcl = computeMetaphaseQuality(fillCleanWorkflow(base, { kclAdded: false }));
  assert.equal(noKcl.validSpread, false);
  assert.equal(noKcl.status, 'tangled-no-colcemid-kcl');

  const lowDrop = computeMetaphaseQuality(fillCleanWorkflow(base, { dropHeightZone: 'low' }));
  assert.equal(lowDrop.validSpread, false);
  assert.equal(lowDrop.status, 'overlapping-low-drop');

  const noGiemsa = computeMetaphaseQuality(fillCleanWorkflow(base, { trypsinGiemsaDone: false }));
  assert.equal(noGiemsa.validSpread, false);
  assert.equal(noGiemsa.status, 'faint-no-giemsa');
});

test('perfect grading passes across all 3 cases and penalizes upside-down chromosomes', () => {
  const cases = ['down-tsh', 'cml-hbsag', 'healthy-control'] as const;
  for (const cid of cases) {
    const spec = getMolecularCase(cid).karyotype;
    const perfect = autoPlacePerfectly(
      fillCleanWorkflow(createInitialKaryotypeState(cid, 'exam', { rng: () => 0.5 }))
    );
    const miStr = ((spec.metaphaseCells / spec.totalCellsCounted) * 100).toFixed(1);
    const res = evaluateKaryotypeRun({
      ...perfect,
      enteredMitoticIndex: miStr,
      enteredTotalCount: String(spec.chromosomeCount),
      selectedIscn: spec.iscnFormula,
      selectedLabVerdict: spec.expectedVerdict,
      selectedClinicalDecision: spec.correctClinicalAction,
    });
    assert.equal(res.score, 100);
    assert.equal(res.passed, true);
    assert.equal(res.trisomy21Correct, true);
    assert.equal(res.der9Correct, true);
    assert.equal(res.der22Correct, true);

    // Flipping one chromosome upside-down reduces score & emits orientation warning
    const flipped = {
      ...perfect,
      items: perfect.items.map((it, idx) =>
        idx === 0 ? { ...it, currentOrientation: 180 as const } : it
      ),
    };
    const flippedRes = evaluateKaryotypeRun({
      ...flipped,
      enteredMitoticIndex: miStr,
      enteredTotalCount: String(spec.chromosomeCount),
      selectedIscn: spec.iscnFormula,
      selectedLabVerdict: spec.expectedVerdict,
      selectedClinicalDecision: spec.correctClinicalAction,
    });
    assert.ok(flippedRes.score < 100);
    assert.equal(flippedRes.upsideDownCount, 1);
    assert.ok(flippedRes.findings.some((f) => f.code === 'orientation-errors'));
  }
});

test('journeyProps injection skips standalone phlebotomy and preserves injected tube state', () => {
  const st = createInitialKaryotypeState('down-tsh', 'exam', {
    hideStandalonePhlebotomy: true,
    injectedTubeState: {
      tubeType: 'green-heparin',
      hemolyzed: false,
      clsiOrderOk: true,
    },
    rng: () => 0.1,
  });
  assert.equal(st.scene1Stage, 'culture');
  assert.equal(st.drawnTube, 'heparin-green');
  assert.equal(st.needleInserted, true);

  const prog = getGroupProgress(st, 'A');
  assert.equal(prog.placed, 0);
  assert.equal(prog.total, 6);
});

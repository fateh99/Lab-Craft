import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canInsertNeedle,
  canPlaceGauze,
  canPullNeedle,
  canUntieTourniquet,
  computePhlebotomyCue,
  evaluateTubeSelection,
  isPhlebotomyComplete,
  type PhlebotomySnapshot,
} from './phlebotomyEngine';

function baseSnapshot(overrides?: Partial<PhlebotomySnapshot>): PhlebotomySnapshot {
  return {
    mode: 'training',
    hasTourniquet: true,
    tourniquetApplied: false,
    tourniquetRemoved: false,
    alcoholPct: 0,
    needleInserted: false,
    needleRemoved: false,
    selectedTube: null,
    tubeFillPct: 0,
    gauzeApplied: false,
    inversionsDone: 0,
    requiredInversions: 8,
    targetTube: 'HEP',
    ...overrides,
  };
}

test('Strict CLSI gating blocks premature transitions until every physical step completes', () => {
  const s0 = baseSnapshot();
  assert.equal(canInsertNeedle(s0), false);
  assert.equal(isPhlebotomyComplete(s0), false);

  // Tourniquet applied, alcohol still 0% -> cannot insert needle
  const s1 = baseSnapshot({ tourniquetApplied: true, alcoholPct: 60 });
  assert.equal(canInsertNeedle(s1), false);

  // Alcohol 100% -> needle insertion allowed
  const s2 = baseSnapshot({ tourniquetApplied: true, alcoholPct: 100 });
  assert.equal(canInsertNeedle(s2), true);

  // Needle inserted + HEP tube 100% + tourniquet STILL on -> cannot pull needle yet
  const s3 = baseSnapshot({
    tourniquetApplied: true,
    alcoholPct: 100,
    needleInserted: true,
    selectedTube: 'HEP',
    tubeFillPct: 100,
  });
  assert.equal(canUntieTourniquet(s3), true);
  assert.equal(canPullNeedle(s3), false);
  assert.equal(canPlaceGauze(s3), false);

  // Tourniquet untied -> needle CAN be pulled, gauze still blocked until pulled!
  const s4 = baseSnapshot({
    ...s3,
    tourniquetRemoved: true,
  });
  assert.equal(canPullNeedle(s4), true);
  assert.equal(canPlaceGauze(s4), false);

  // Even with 8/8 inversions, if needle is STILL inside or gauze missing -> LOCKED!
  const sPremature = baseSnapshot({
    ...s4,
    inversionsDone: 8,
    needleRemoved: false,
    gauzeApplied: true,
  });
  assert.equal(isPhlebotomyComplete(sPremature), false);

  // Needle removed -> gauze placement allowed
  const s5 = baseSnapshot({
    ...s4,
    needleRemoved: true,
  });
  assert.equal(canPlaceGauze(s5), true);
  assert.equal(isPhlebotomyComplete(s5), false);

  // Gauze placed, inversions 7/8 -> still LOCKED
  const s6 = baseSnapshot({
    ...s5,
    gauzeApplied: true,
    inversionsDone: 7,
  });
  assert.equal(isPhlebotomyComplete(s6), false);

  // Gauze placed, needle removed, 8/8 inversions -> COMPLETE!
  const sDone = baseSnapshot({
    ...s6,
    inversionsDone: 8,
  });
  assert.equal(isPhlebotomyComplete(sDone), true);
  assert.equal(computePhlebotomyCue(sDone, true), null);
});

test('Tube pedagogy rejects wrong tube with feedback in training mode and logs violation silently in exam mode', () => {
  // Training: wrong tube rejected with clear explanation
  const trWrong = evaluateTubeSelection('SST', 'HEP', 'training');
  assert.equal(trWrong.accepted, false);
  assert.equal(trWrong.isWrong, true);
  assert.equal(trWrong.shouldLogViolation, false);
  assert.ok(trWrong.feedback?.ar.includes('HEP'));

  // Training: correct tube accepted
  const trOk = evaluateTubeSelection('HEP', 'HEP', 'training');
  assert.equal(trOk.accepted, true);
  assert.equal(trOk.isWrong, false);

  // Exam: wrong tube accepted silently & flagged for autopsy violation
  const exWrong = evaluateTubeSelection('EDTA', 'SST', 'exam');
  assert.equal(exWrong.accepted, true);
  assert.equal(exWrong.isWrong, true);
  assert.equal(exWrong.shouldLogViolation, true);
  assert.equal(exWrong.feedback, undefined);
});

test('GhostDragCue emits unique stepKeys in training and strictly null in exam mode', () => {
  const s1 = baseSnapshot({ tourniquetApplied: true, alcoholPct: 20 });
  const cueAlc = computePhlebotomyCue(s1, true);
  assert.equal(cueAlc?.stepKey, 'phleb-alcohol');

  const cueExam = computePhlebotomyCue({ ...s1, mode: 'exam' }, true);
  assert.equal(cueExam, null);

  const sPull = baseSnapshot({
    tourniquetApplied: true,
    tourniquetRemoved: true,
    alcoholPct: 100,
    needleInserted: true,
    selectedTube: 'EDTA',
    tubeFillPct: 100,
    targetTube: 'EDTA',
  });
  const cuePull = computePhlebotomyCue(sPull, true);
  assert.equal(cuePull?.stepKey, 'phleb-needle-out');
});

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  PHLEB_ANCHORS,
  REQUIRED_INVERSIONS,
  SWIPE_INVERT_MIN_DY_PX,
  TAP_MAX_DISTANCE_PX,
  canInvertJourneyTube,
  getNextUnmixedJourneyTube,
  getTubeSlotCenter,
} from './phlebotomyEngine';
import { SharedPhlebotomyStage } from './SharedPhlebotomyStage';
import { createInitialJourneyState, evaluateIntegratedJourney } from '../../data/patientJourneyContext';

test('Multi-tube journey inversion targets real rack tubes (SST -> HEP -> EDTA), advances to room routing at 9/9, and stays null in exam mode', () => {
  assert.equal(REQUIRED_INVERSIONS, 3);
  assert.equal(TAP_MAX_DISTANCE_PX, 12);
  assert.equal(SWIPE_INVERT_MIN_DY_PX, 22);

  const drawn = ['SST', 'HEP', 'EDTA'] as const;
  assert.equal(canInvertJourneyTube('SST', drawn, false, 0, REQUIRED_INVERSIONS), false);
  assert.equal(canInvertJourneyTube('SST', drawn, true, 0, REQUIRED_INVERSIONS), true);
  assert.equal(canInvertJourneyTube('HEP', drawn, true, 2, REQUIRED_INVERSIONS), true);
  assert.equal(canInvertJourneyTube('EDTA', drawn, true, 3, REQUIRED_INVERSIONS), false);

  const mkSnap = (
    inv: { SST: number; HEP: number; EDTA: number },
    mode: 'training' | 'exam' = 'training',
    roomMismatch = false
  ): PhlebotomySnapshot => ({
    mode,
    hasTourniquet: true,
    tourniquetApplied: true,
    tourniquetRemoved: true,
    alcoholPct: 100,
    needleInserted: true,
    needleRemoved: true,
    selectedTube: null,
    tubeFillPct: 100,
    gauzeApplied: true,
    inversionsDone: Math.min(inv.SST, inv.HEP, inv.EDTA),
    requiredInversions: REQUIRED_INVERSIONS,
    expectedTubeCount: 3,
    drawnCount: 3,
    targetTube: 'SST',
    multiTubeMode: true,
    drawnSequence: drawn,
    inversionsByCode: inv,
    journeyRooms: [
      {
        roomId: 'elisa',
        assignedTube: roomMismatch ? 'EDTA' : 'SST',
        requiredTube: 'SST',
        labelAr: '1. ELISA',
        labelEn: '1. ELISA',
      },
      {
        roomId: 'pcr',
        assignedTube: 'EDTA',
        requiredTube: 'EDTA',
        labelAr: '2. PCR/Gel',
        labelEn: '2. PCR/Gel',
      },
      {
        roomId: 'karyotype',
        assignedTube: 'HEP',
        requiredTube: 'HEP',
        labelAr: '3. Karyo',
        labelEn: '3. Karyo',
      },
    ],
  });

  // 0/9 -> targets real SST tube slot (NEVER dockCenter!)
  const cSst = computePhlebotomyCue(mkSnap({ SST: 0, HEP: 0, EDTA: 0 }), true);
  assert.ok(cSst);
  assert.equal(cSst.stepKey, 'invert-sst');
  assert.deepEqual(cSst.from, getTubeSlotCenter('SST'));
  assert.notDeepEqual(cSst.from, PHLEB_ANCHORS.dockCenter);
  assert.equal(cSst.targetLabel, 'انقر للقلب (0/3)');

  // 2/3 on SST -> updates live label cleanly
  const cSst2 = computePhlebotomyCue(mkSnap({ SST: 2, HEP: 0, EDTA: 0 }), true);
  assert.equal(cSst2?.targetLabel, 'انقر للقلب (2/3)');

  // SST done -> advances to real HEP tube slot
  const cHep = computePhlebotomyCue(mkSnap({ SST: 3, HEP: 0, EDTA: 0 }), true);
  assert.equal(cHep?.stepKey, 'invert-hep');
  assert.deepEqual(cHep?.from, getTubeSlotCenter('HEP'));
  assert.equal(getNextUnmixedJourneyTube(drawn, { SST: 3, HEP: 0, EDTA: 0 }, 3), 'HEP');

  // SST + HEP done -> advances to real EDTA tube slot
  const cEdta = computePhlebotomyCue(mkSnap({ SST: 3, HEP: 3, EDTA: 1 }), true);
  assert.equal(cEdta?.stepKey, 'invert-edta');
  assert.deepEqual(cEdta?.from, getTubeSlotCenter('EDTA'));
  assert.equal(cEdta?.targetLabel, 'انقر للقلب (1/3)');

  // 9/9 with misrouted room -> guides real SST tube -> 1. ELISA card
  const cRoute = computePhlebotomyCue(mkSnap({ SST: 3, HEP: 3, EDTA: 3 }, 'training', true), true);
  assert.equal(cRoute?.stepKey, 'route-elisa-sst');
  assert.equal(cRoute?.actionType, 'drag');
  assert.deepEqual(cRoute?.from, getTubeSlotCenter('SST'));

  // 9/9 with all rooms correctly routed -> null (ready to enter Room 1)
  assert.equal(computePhlebotomyCue(mkSnap({ SST: 3, HEP: 3, EDTA: 3 }, 'training', false), true), null);

  // Exam mode -> strictly null at every inversion state
  assert.equal(computePhlebotomyCue(mkSnap({ SST: 0, HEP: 0, EDTA: 0 }, 'exam'), true), null);
  assert.equal(computePhlebotomyCue(mkSnap({ SST: 3, HEP: 3, EDTA: 3 }, 'exam', true), true), null);
});

test('SharedPhlebotomyStage renders clean completed Draw Port, 0/9 -> 9/9 rack badges, and Exam-mode null GhostDragCue', () => {
  const renderStage = (mode: 'training' | 'exam', inv: { SST: number; HEP: number; EDTA: number }) =>
    renderToStaticMarkup(
      React.createElement(SharedPhlebotomyStage, {
        mode,
        isAr: true,
        requiredTube: 'SST',
        hasTourniquet: true,
        tourniquetApplied: true,
        tourniquetRemoved: true,
        tourniquetSeconds: 20,
        alcoholWiped: true,
        needleInserted: true,
        needleRemoved: true,
        selectedTube: null,
        tubeFillPct: 100,
        gauzeApplied: true,
        inversionCount: Math.min(inv.SST, inv.HEP, inv.EDTA),
        requiredInversions: REQUIRED_INVERSIONS,
        multiTubeMode: true,
        drawnSequence: ['SST', 'HEP', 'EDTA'],
        drawnFillByCode: { SST: 100, HEP: 100, EDTA: 100 },
        hemolyzedByCode: { SST: false, HEP: false, EDTA: false },
        inversionsByCode: inv,
        onTourniquetApply: () => undefined,
        onTourniquetRemove: () => undefined,
        onAlcoholComplete: () => undefined,
        onNeedleInsert: () => undefined,
        onNeedleRemove: () => undefined,
        onTubeMount: () => undefined,
        onGauzeApply: () => undefined,
        onInvertStep: () => undefined,
        journeyRooms: {
          rooms: [
            { id: 'elisa', labelAr: '1. ELISA', labelEn: '1. ELISA', requiredTube: 'SST', assignedTube: 'SST' },
            { id: 'pcr', labelAr: '2. PCR/Gel', labelEn: '2. PCR/Gel', requiredTube: 'EDTA', assignedTube: 'EDTA' },
            { id: 'karyotype', labelAr: '3. Karyo', labelEn: '3. Karyo', requiredTube: 'HEP', assignedTube: 'HEP' },
          ],
          onAssignTube: () => undefined,
        },
      })
    );

  // 0/9 Training: clean completed dock (no mini circles!), GhostDragCue pointing at real SST tube
  const html0 = renderStage('training', { SST: 0, HEP: 0, EDTA: 0 });
  assert.ok(html0.includes('data-testid="phleb-dock-complete"'));
  assert.ok(html0.includes('تم السحب'));
  assert.ok(html0.includes('CLSI 3/3'));
  assert.ok(html0.includes('0/9'));
  assert.ok(html0.includes('data-testid="tray-tube-sst-yellow"'));
  assert.ok(html0.includes('data-testid="tray-tube-heparin-green"'));
  assert.ok(html0.includes('data-testid="tray-tube-edta-purple"'));
  assert.ok(html0.includes('data-testid="ghost-drag-cue"'));
  assert.ok(html0.includes('انقر للقلب (0/3)'));
  assert.ok(html0.includes(`cx="${PHLEB_ANCHORS.tubeSlots.SST.x}"`));
  assert.ok(!html0.includes('r="9.5"')); // mini draw circles removed on completion!

  // 9/9 Training: all 3 tubes ready to route with ✓ badges, GhostDragCue hidden, status chip 9/9 ✓
  const html9 = renderStage('training', { SST: 3, HEP: 3, EDTA: 3 });
  assert.ok(html9.includes('9/9 ✓'));
  assert.ok(html9.includes('data-ready-to-route="true"'));
  assert.ok(!html9.includes('data-testid="ghost-drag-cue"'));

  // Exam mode: strictly zero GhostDragCue even at 0/9
  const htmlExam = renderStage('exam', { SST: 0, HEP: 0, EDTA: 0 });
  assert.ok(!htmlExam.includes('data-testid="ghost-drag-cue"'));
  assert.ok(!htmlExam.includes('انقر للقلب'));
});

test('Exam mode unmixedByTube logs a warning finding for microclot/unmixed routing', () => {
  const base = createInitialJourneyState('exam', 'cml-hbsag');
  const res = evaluateIntegratedJourney({
    ...base,
    unmixedByTube: {
      'yellow-sst': true,
      'green-heparin': false,
      'purple-edta': false,
    },
  });
  assert.ok(res.findings.some((f) => f.title.en.includes('Unmixed Tube')));
});

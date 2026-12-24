import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceIncubationMinutes,
  aspirateLalSource,
  attachPyrogenFreeTip,
  createInitialLalState,
  dispenseIntoLalTube,
  ejectPipetteTip,
  placeRackInDryBlock,
  setTubeInversionAngle,
} from '../../engine/lalEndotoxinEngine';
import { getLalNextGhostCue } from './lalGhostCue';

test('LAL Ghost-Hand CueStep sequence advances tip -> reagent -> tube -> eject -> next tip -> incubator -> 180° -> verdict -> null', () => {
  const emptySeat = { nc: false, pc: false, s: false };
  let s = createInitialLalState(false);

  // Exam mode strictly returns null
  assert.equal(
    getLalNextGhostCue({
      state: s,
      activeTubeId: 'nc',
      seatedInIncubator: emptySeat,
      isAr: true,
      isExamMode: true,
      isBlocked: false,
    }),
    null
  );

  // Active drag / modal block returns null immediately
  assert.equal(
    getLalNextGhostCue({
      state: s,
      activeTubeId: 'nc',
      seatedInIncubator: emptySeat,
      isAr: true,
      isExamMode: false,
      isBlocked: true,
    }),
    null
  );

  // Step 1: attach tip for LRW (pipette -> tip box)
  const c1 = getLalNextGhostCue({
    state: s,
    activeTubeId: 'nc',
    seatedInIncubator: emptySeat,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(c1?.stepId, 'lal-attach-lrw');
  assert.equal(c1?.fromSelector, '[data-testid="lal-draggable-pipette"]');
  assert.equal(c1?.toSelector, '[data-testid="lal-tip-box"]');
  assert.equal(c1?.actionType, 'drag');

  // Step 2: aspirate LRW (pipette -> vial)
  s = attachPyrogenFreeTip(s);
  const c2 = getLalNextGhostCue({
    state: s,
    activeTubeId: 'nc',
    seatedInIncubator: emptySeat,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(c2?.stepId, 'lal-asp-lrw');
  assert.equal(c2?.toSelector, '[data-testid="lal-vial-lrw"]');

  // Step 3: dispense LRW -> NC
  s = aspirateLalSource(s, 'lrw').nextState;
  const c3 = getLalNextGhostCue({
    state: s,
    activeTubeId: 'nc',
    seatedInIncubator: emptySeat,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(c3?.stepId, 'lal-disp-active-lrw-nc');
  assert.equal(c3?.toSelector, '[data-testid="lal-tube-nc"]');

  // Step 4: eject used tip into waste bin
  s = dispenseIntoLalTube(s, 'nc').nextState;
  const c4 = getLalNextGhostCue({
    state: s,
    activeTubeId: 'nc',
    seatedInIncubator: emptySeat,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(c4?.toSelector, '[data-testid="lal-eject-tip"]');
  assert.equal(c4?.actionType, 'drag');

  // Step 5: after ejecting, must NOT stay stuck on LRW tip — advances to CSE tip pickup
  s = ejectPipetteTip(s);
  const c5 = getLalNextGhostCue({
    state: s,
    activeTubeId: 'nc',
    seatedInIncubator: emptySeat,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(c5?.stepId, 'lal-attach-cse');

  // Complete PC (CSE), S (Sample), and LAL for all 3 tubes
  const pairs: ReadonlyArray<{ src: 'cse' | 'sample' | 'lal'; tube: 'pc' | 's' | 'nc' }> = [
    { src: 'cse', tube: 'pc' },
    { src: 'sample', tube: 's' },
    { src: 'lal', tube: 'nc' },
    { src: 'lal', tube: 'pc' },
    { src: 'lal', tube: 's' },
  ];
  for (const p of pairs) {
    s = attachPyrogenFreeTip(s);
    s = aspirateLalSource(s, p.src).nextState;
    s = dispenseIntoLalTube(s, p.tube).nextState;
    s = ejectPipetteTip(s);
  }

  // Transfer prepared tubes into incubator wells
  const tNc = getLalNextGhostCue({
    state: s,
    activeTubeId: 'nc',
    seatedInIncubator: emptySeat,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(tNc?.stepId, 'lal-transfer-nc');
  assert.equal(tNc?.toSelector, '[data-testid="lal-incubator-well-nc"]');

  const tPc = getLalNextGhostCue({
    state: s,
    activeTubeId: 'nc',
    seatedInIncubator: { nc: true, pc: false, s: false },
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(tPc?.stepId, 'lal-transfer-pc');

  // Incubation running -> null (hands off!)
  s = placeRackInDryBlock(s);
  assert.equal(
    getLalNextGhostCue({
      state: s,
      activeTubeId: 'nc',
      seatedInIncubator: { nc: true, pc: true, s: true },
      isAr: true,
      isExamMode: false,
      isBlocked: false,
    }),
    null
  );

  // Incubation complete -> lift rack
  s = advanceIncubationMinutes(s, 60);
  const lift = getLalNextGhostCue({
    state: s,
    activeTubeId: 'nc',
    seatedInIncubator: { nc: true, pc: true, s: true },
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(lift?.stepId, 'lal-lift-rack');

  // Scene 3: invert NC -> select PC -> invert all -> verdict -> null
  s = { ...s, scene: 'read' };
  const invNc = getLalNextGhostCue({
    state: s,
    activeTubeId: 'nc',
    seatedInIncubator: { nc: true, pc: true, s: true },
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(invNc?.stepId, 'lal-invert-nc');

  s = setTubeInversionAngle(s, 'nc', 180);
  s = setTubeInversionAngle(s, 'pc', 180);
  s = setTubeInversionAngle(s, 's', 180);
  const verdict = getLalNextGhostCue({
    state: s,
    activeTubeId: 's',
    seatedInIncubator: { nc: true, pc: true, s: true },
    isAr: true,
    isExamMode: false,
    isBlocked: false,
  });
  assert.equal(verdict?.stepId, 'lal-verdict');

  s = { ...s, selectedVerdict: 'pass' };
  assert.equal(
    getLalNextGhostCue({
      state: s,
      activeTubeId: 's',
      seatedInIncubator: { nc: true, pc: true, s: true },
      isAr: true,
      isExamMode: false,
      isBlocked: false,
    }),
    null
  );
});

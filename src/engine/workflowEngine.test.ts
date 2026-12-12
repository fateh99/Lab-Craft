import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveAsepticLogFromWorkflow,
  getCoolingStatus,
  getThermalStateFromTemp,
  isLoopHazardousTemp,
  isPointInRect,
  stepLoopThermalPhysics,
  viewportToDishPoint,
} from './workflowEngine';
import { StreakStroke, WorkflowEvent } from '../types/lab';

test('thermal state and stepLoopThermalPhysics classify and animate heating/cooling accurately', () => {
  assert.equal(getThermalStateFromTemp(25), 'cold');
  assert.equal(getThermalStateFromTemp(85), 'cold');
  assert.equal(getThermalStateFromTemp(260), 'cooling');
  assert.equal(getThermalStateFromTemp(520), 'red-hot');
  assert.equal(getThermalStateFromTemp(840), 'red-hot');

  assert.equal(isLoopHazardousTemp(70), false);
  assert.equal(isLoopHazardousTemp(180), true);

  // Heating inside flame reaches red-hot quickly and caps at 850C
  let temp = 26;
  for (let i = 0; i < 25; i++) {
    temp = stepLoopThermalPhysics(temp, true, 40);
  }
  assert.equal(temp, 850);

  // Cooling outside flame takes ~2.8s to reach <= 85C
  const startCool = getCoolingStatus(850);
  assert.equal(startCool.isCooling, true);
  assert.ok(startCool.secondsRemaining >= 2.5 && startCool.secondsRemaining <= 3.2);
  assert.equal(startCool.progress, 0);

  for (let i = 0; i < 75; i++) {
    temp = stepLoopThermalPhysics(temp, false, 40);
  }
  assert.ok(temp <= 85);
  assert.equal(getCoolingStatus(temp).isCooling, false);
});

test('isPointInRect and viewportToDishPoint map screen pointers accurately', () => {
  const rect = { left: 100, top: 200, right: 300, bottom: 400 };
  assert.equal(isPointInRect(150, 250, rect), true);
  assert.equal(isPointInRect(95, 250, rect), false);
  assert.equal(isPointInRect(95, 250, rect, 10), true);

  // Center of 200x200 dish box is (200, 300)
  const center = viewportToDishPoint(200, 300, rect);
  assert.deepEqual(center, { x: 0, y: 0 });

  // Outside circle corner should return null
  assert.equal(viewportToDishPoint(102, 202, rect), null);
});

test('deriveAsepticLogFromWorkflow tracks tube neck flaming, slant pickup, lid handling, inversion, and final loop sterilization', () => {
  const log: WorkflowEvent[] = [
    { type: 'placedPlate', t: 10, detail: 'tsa' },
    { type: 'uncappedTube', t: 15, detail: 'slant-agar' },
    { type: 'flamedTubeNeckBefore', t: 20, detail: 'slant-agar' },
    { type: 'flamedLoop', t: 25 },
    { type: 'cooledLoop', t: 45 },
    { type: 'pickedSlantGrowth', t: 55 },
    { type: 'flamedTubeNeckAfter', t: 60, detail: 'slant-agar' },
    { type: 'recappedTube', t: 65, detail: 'slant-agar' },
    { type: 'openedTargetLid', t: 68 },
    { type: 'streakedQ1', t: 70 },
    { type: 'flamedLoop', t: 80 },
    { type: 'cooledLoop', t: 95 },
    { type: 'streakedQ2', t: 105 },
    { type: 'finalFlamedLoop', t: 120 },
    { type: 'loopParkedSterile', t: 125 },
    { type: 'closedTargetLid', t: 130 },
    { type: 'invertedPlate', t: 135 },
    { type: 'disinfectedBench', t: 140 },
  ];

  const strokes: StreakStroke[] = [
    {
      id: '1',
      quadrant: 1,
      tool: 'loop',
      points: [
        { x: -0.4, y: -0.4, t: 70 },
        { x: -0.2, y: -0.2, t: 75 },
      ],
      bacterialLoad: 1,
      sterilizedBeforeQuadrant: true,
      gouged: false,
      hasInoculum: true,
    },
    {
      id: '2',
      quadrant: 2,
      tool: 'loop',
      points: [
        { x: 0.2, y: -0.4, t: 105 },
        { x: 0.5, y: -0.2, t: 109 },
      ],
      bacterialLoad: 0.44,
      sterilizedBeforeQuadrant: true,
      gouged: false,
      hasInoculum: true,
    },
  ];

  const aseptic = deriveAsepticLogFromWorkflow(log, strokes, 'slant-agar');
  assert.equal(aseptic.loopSterilizations, 3);
  assert.equal(aseptic.sizzleIncidents, 0);
  assert.equal(aseptic.inoculumPicked, true);
  assert.equal(aseptic.tubeNeckFlamedBefore, true);
  assert.equal(aseptic.tubeNeckFlamedAfter, true);
  assert.equal(aseptic.tubeRecapped, true);
  assert.equal(aseptic.tubeFlamedProperly, true);
  assert.equal(aseptic.targetLidClosed, true);
  assert.equal(aseptic.plateInvertedBeforeIncubation, true);
  assert.equal(aseptic.finalLoopSterilized, true);
  assert.equal(aseptic.disinfectedBench, true);
  assert.equal(aseptic.masterLidContaminated, false);
});

test('deriveAsepticLogFromWorkflow flags master lid placed face-down and upright incubation', () => {
  const log: WorkflowEvent[] = [
    { type: 'placedPlate', t: 10, detail: 'msa' },
    { type: 'masterLidOnBench', t: 20 },
    { type: 'sizzleSlant', t: 25 },
    { type: 'pickedColony', t: 40 },
    { type: 'openedTargetLid', t: 45 },
    { type: 'streakedQ1', t: 50 },
    { type: 'incubatedUpright', t: 80 },
  ];

  const aseptic = deriveAsepticLogFromWorkflow(log, [], 'master-plate');
  assert.equal(aseptic.masterLidContaminated, true);
  assert.equal(aseptic.sizzleIncidents, 1);
  assert.equal(aseptic.targetLidClosed, false);
  assert.equal(aseptic.plateInvertedBeforeIncubation, false);
  assert.equal(aseptic.finalLoopSterilized, false);
  assert.equal(aseptic.disinfectedBench, false);
});

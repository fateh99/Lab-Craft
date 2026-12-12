import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp3DDragPosition,
  findNearest3DTarget,
  getValid3DTargetsForTool,
} from './lab3dInteraction';

test('getValid3DTargetsForTool maps every draggable 3D lab tool to its physical bench targets', () => {
  assert.deepEqual(getValid3DTargetsForTool('spatula'), [
    'raw_bottle',
    'balance_foil',
  ]);
  assert.deepEqual(getValid3DTargetsForTool('solvent_bottle'), [
    'volumetric_flask',
  ]);
  assert.deepEqual(getValid3DTargetsForTool('volumetric_flask'), [
    'ultrasonic_bath',
    'funnel_beaker',
  ]);
  assert.deepEqual(getValid3DTargetsForTool('hplc_ready_vial'), [
    'hplc_autosampler',
  ]);
});

test('findNearest3DTarget detects 3D proximity only for allowed drop zones', () => {
  const zones = [
    { id: 'raw_bottle' as const, pos: { x: -2.96, y: 0.78, z: 0.22 }, radius: 0.36 },
    { id: 'balance_foil' as const, pos: { x: -2.04, y: 0.85, z: -0.08 }, radius: 0.44 },
    { id: 'volumetric_flask' as const, pos: { x: -0.06, y: 0.82, z: 0.24 }, radius: 0.36 },
  ];

  // Spatula near Paracetamol bottle -> scoops
  assert.equal(
    findNearest3DTarget('spatula', { x: -2.88, y: 0.96, z: 0.18 }, zones),
    'raw_bottle'
  );
  // Spatula over balance pan -> pours
  assert.equal(
    findNearest3DTarget('spatula', { x: -2.12, y: 1.05, z: -0.04 }, zones),
    'balance_foil'
  );
  // Spatula over volumetric flask -> ignored (not a valid target)
  assert.equal(
    findNearest3DTarget('spatula', { x: -0.06, y: 0.95, z: 0.24 }, zones),
    null
  );
});

test('clamp3DDragPosition keeps dragged 3D objects inside active workstation bounds', () => {
  const clamped = clamp3DDragPosition('weighing', { x: -10, y: 1.0, z: 4 });
  assert.equal(clamped.x, -3.45);
  assert.equal(clamped.z, 0.92);
  assert.equal(clamped.y, 1.0);
});

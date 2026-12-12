import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canDrawOnPetriDish,
  resolveSourceTapAction,
  shouldHeatLoopInFlame,
} from './microLiftMechanics';
import { AMBIENT_TEMP_C, RED_HOT_TEMP_C } from './workflowEngine';

describe('microLiftMechanics pure helpers', () => {
  it('allows streaking only when equipped tool is valid, lid is open, and loop is cool', () => {
    assert.deepEqual(
      canDrawOnPetriDish({
        equippedTool: 'loop',
        targetLidOpen: true,
        swabDisposed: false,
        loopTempC: AMBIENT_TEMP_C,
      }),
      { allowed: true }
    );

    assert.deepEqual(
      canDrawOnPetriDish({
        equippedTool: 'loop',
        targetLidOpen: false,
        swabDisposed: false,
        loopTempC: AMBIENT_TEMP_C,
      }),
      { allowed: false, reason: 'lid_closed' }
    );

    assert.deepEqual(
      canDrawOnPetriDish({
        equippedTool: 'loop',
        targetLidOpen: true,
        swabDisposed: false,
        loopTempC: RED_HOT_TEMP_C,
      }),
      { allowed: false, reason: 'loop_too_hot' }
    );

    assert.deepEqual(
      canDrawOnPetriDish({
        equippedTool: 'swab',
        targetLidOpen: true,
        swabDisposed: true,
        loopTempC: AMBIENT_TEMP_C,
      }),
      { allowed: false, reason: 'swab_disposed' }
    );
  });

  it('heats the loop when holding flame or dragging in flame only while burner is lit', () => {
    assert.equal(
      shouldHeatLoopInFlame({
        isHoldingFlame: true,
        isDraggingLoopInFlame: false,
        burnerLit: true,
      }),
      true
    );
    assert.equal(
      shouldHeatLoopInFlame({
        isHoldingFlame: true,
        isDraggingLoopInFlame: false,
        burnerLit: false,
      }),
      false
    );
    assert.equal(
      shouldHeatLoopInFlame({
        isHoldingFlame: false,
        isDraggingLoopInFlame: false,
        burnerLit: true,
      }),
      false
    );
  });

  it('resolves source tap actions cleanly for TSB, Slant, Master Plate, and Swab', () => {
    assert.equal(
      resolveSourceTapAction({
        sourceId: 'tsb-broth',
        equippedTool: 'loop',
        loopTempC: AMBIENT_TEMP_C,
        tsbUncapped: false,
        slantUncapped: false,
        masterLidOpen: false,
        swabDisposed: false,
      }),
      'need_uncap'
    );

    assert.equal(
      resolveSourceTapAction({
        sourceId: 'tsb-broth',
        equippedTool: 'loop',
        loopTempC: RED_HOT_TEMP_C,
        tsbUncapped: true,
        slantUncapped: false,
        masterLidOpen: false,
        swabDisposed: false,
      }),
      'sizzle_hot'
    );

    assert.equal(
      resolveSourceTapAction({
        sourceId: 'tsb-broth',
        equippedTool: 'loop',
        loopTempC: AMBIENT_TEMP_C,
        tsbUncapped: true,
        slantUncapped: false,
        masterLidOpen: false,
        swabDisposed: false,
      }),
      'dip_tsb'
    );

    assert.equal(
      resolveSourceTapAction({
        sourceId: 'clinical-swab',
        equippedTool: 'loop',
        loopTempC: AMBIENT_TEMP_C,
        tsbUncapped: false,
        slantUncapped: false,
        masterLidOpen: false,
        swabDisposed: false,
      }),
      'equip_swab'
    );
  });
});

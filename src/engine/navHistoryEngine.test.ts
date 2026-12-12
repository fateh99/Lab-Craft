import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHistoryState,
  getHplcNavDepth,
  isLabCraftHistoryState,
  resolveHplcBackAction,
  resolveMicroBackAction,
} from './navHistoryEngine';

test('resolveHplcBackAction prioritizes modals/LabPad -> zoomed 3D station -> overview -> dashboard', () => {
  // 1. Report sheet closes first
  assert.deepEqual(
    resolveHplcBackAction({
      showReportSheet: true,
      syringeOverlayOpen: false,
      foldOverlayOpen: false,
      labPadOpen: true,
      activeStation: 'hplc',
    }),
    { type: 'close_report' }
  );

  // 2. LabPad closes before zooming out of station
  assert.deepEqual(
    resolveHplcBackAction({
      showReportSheet: false,
      syringeOverlayOpen: false,
      foldOverlayOpen: false,
      labPadOpen: true,
      activeStation: 'weighing',
    }),
    { type: 'close_labpad' }
  );

  // 3. Zoomed station zooms smoothly back out to overview
  assert.deepEqual(
    resolveHplcBackAction({
      showReportSheet: false,
      syringeOverlayOpen: false,
      foldOverlayOpen: false,
      labPadOpen: false,
      activeStation: 'weighing',
    }),
    { type: 'zoom_overview' }
  );

  // 4. Full Bench Overview returns to Missions / Instruments Dashboard
  assert.deepEqual(
    resolveHplcBackAction({
      showReportSheet: false,
      syringeOverlayOpen: false,
      foldOverlayOpen: false,
      labPadOpen: false,
      activeStation: 'overview',
    }),
    { type: 'exit_to_dashboard' }
  );
});

test('getHplcNavDepth assigns distinct stack depths for overview, station, and modal overlays', () => {
  assert.equal(
    getHplcNavDepth({
      showReportSheet: false,
      syringeOverlayOpen: false,
      foldOverlayOpen: false,
      labPadOpen: false,
      activeStation: 'overview',
    }),
    1
  );

  assert.equal(
    getHplcNavDepth({
      showReportSheet: false,
      syringeOverlayOpen: false,
      foldOverlayOpen: false,
      labPadOpen: false,
      activeStation: 'prep',
    }),
    2
  );

  assert.equal(
    getHplcNavDepth({
      showReportSheet: false,
      syringeOverlayOpen: false,
      foldOverlayOpen: false,
      labPadOpen: true,
      activeStation: 'prep',
    }),
    3
  );
});

test('resolveMicroBackAction steps cleanly Microscope -> Incubator -> LabPad -> Dashboard', () => {
  assert.deepEqual(
    resolveMicroBackAction({
      microscopeOpen: true,
      incubatorOpen: true,
      labPadOpen: true,
    }),
    { type: 'close_microscope' }
  );
  assert.deepEqual(
    resolveMicroBackAction({
      microscopeOpen: false,
      incubatorOpen: true,
      labPadOpen: false,
    }),
    { type: 'close_incubator' }
  );
  assert.deepEqual(
    resolveMicroBackAction({
      microscopeOpen: false,
      incubatorOpen: false,
      labPadOpen: true,
    }),
    { type: 'close_labpad' }
  );
  assert.deepEqual(
    resolveMicroBackAction({
      microscopeOpen: false,
      incubatorOpen: false,
      labPadOpen: false,
    }),
    { type: 'exit_to_dashboard' }
  );
});

test('createHistoryState and isLabCraftHistoryState validate history payloads safely', () => {
  const st = createHistoryState(2, 'hplc_station', { station: 'weighing' });
  assert.equal(isLabCraftHistoryState(st), true);
  assert.equal(st.depth, 2);
  assert.equal(st.station, 'weighing');
  assert.equal(isLabCraftHistoryState(null), false);
  assert.equal(isLabCraftHistoryState({ random: 1 }), false);
});

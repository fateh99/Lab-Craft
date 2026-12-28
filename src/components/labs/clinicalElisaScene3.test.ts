import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { I18nProvider } from '../../i18n/I18nContext';
import { renderChemBidi } from '../common/ChemText';
import {
  ELISA_WASH_COMB_NOZZLE_COUNT,
  ELISA_WASH_TARGET_WELLS,
  ElisaIncubatorSVG,
  ElisaReaderSVG,
  ElisaStripPlateSVG,
  ElisaWashCombSVG,
} from '../molecular/MolecularPrimitives';
import {
  ClinicalElisaDiagnosticsLab,
  REAGENT_BOTTLES,
  S3_ANCHORS,
  isElisaStripDragAllowed,
} from './ClinicalElisaDiagnosticsLab';
import {
  createInitialClinicalElisaState,
  type ElisaWellId,
} from '../../engine/clinicalElisaEngine';

function renderWithLang(el: React.ReactElement, lang: 'ar' | 'en' = 'ar'): string {
  return renderToStaticMarkup(
    React.createElement(I18nProvider, { initialLang: lang } as never, el)
  );
}

test('isElisaStripDragAllowed locks strip during all pipetting/washing phases and unlocks only for moves', () => {
  const locked = ['sample-loading', 'wash-1', 'conjugate', 'wash-2', 'tmb', 'stop'] as const;
  for (const phase of locked) {
    assert.equal(isElisaStripDragAllowed(phase), false, `expected strip locked during ${phase}`);
  }
  const unlocked = ['incubate-1', 'incubate-2', 'read'] as const;
  for (const phase of unlocked) {
    assert.equal(isElisaStripDragAllowed(phase), true, `expected strip unlocked during ${phase}`);
  }
});

test('PBST wash comb has 4 nozzles aligned dead-center over NC, PC, Pt-1, Pt-2 (Blank excluded)', () => {
  assert.equal(ELISA_WASH_COMB_NOZZLE_COUNT, 4);
  assert.deepEqual(ELISA_WASH_TARGET_WELLS, ['nc', 'pc', 'pt1', 'pt2']);

  const nozzleOffsets = [14, 78, 142, 206];
  const worldNozzleXs = nozzleOffsets.map((dx) => S3_ANCHORS.washCombDock.x + dx);
  const targetWellXs = (['nc', 'pc', 'pt1', 'pt2'] as ElisaWellId[]).map(
    (id) => S3_ANCHORS.wells[id].x
  );
  assert.deepEqual(worldNozzleXs, targetWellXs);
  assert.deepEqual(worldNozzleXs, [146, 210, 274, 338]);
  assert.ok(S3_ANCHORS.wells.blank.x < worldNozzleXs[0]);
});

test('pipette stand is strictly separated from reagent bottles, strip, and tip status card', () => {
  const stand = S3_ANCHORS.pipetteStand;
  assert.ok(stand.y > S3_ANCHORS.stripOrigin.y + 94);
  assert.ok(stand.y > Math.max(...REAGENT_BOTTLES.map((b) => b.y)) + 70);
  const cardRight = S3_ANCHORS.tipStatusCard.x + S3_ANCHORS.tipStatusCard.w;
  assert.ok(stand.x > cardRight + 24);
});

test('ElisaWashCombSVG, ElisaReaderSVG, and ElisaStripPlateSVG render localized Arabic labels cleanly', () => {
  const combHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaWashCombSVG, { x: 132, y: 12, isAr: true, streaming: true, showGuide: true })
    )
  );
  assert.match(combHtml, /data-nozzle-count="4"/);
  assert.match(combHtml, /PBST/);
  assert.match(combHtml, /direction="ltr"/);

  const readerHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaReaderSVG, { x: 20, y: 406, plateInserted: false, ready: true, isAr: true })
    )
  );
  assert.match(readerHtml, /قارئ/);
  assert.match(readerHtml, /450 nm/);
  assert.doesNotMatch(readerHtml, /\bREADER\b/);

  const state = createInitialClinicalElisaState('training', 'down-tsh');
  const plateHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaStripPlateSVG, {
        x: 40,
        y: 74,
        wells: state.wells,
        phase: 'incubate-1',
        hemolyzedSerum: false,
        isAr: true,
        dragReady: true,
        showDragGripHint: true,
      })
    )
  );
  assert.match(plateHtml, /data-testid="elisa-strip-drag-grip"/);
  assert.match(plateHtml, /اسحب الشريحة/);
  assert.doesNotMatch(plateHtml, />OK</);
});

test('Scene 3 SVG z-order keeps pipette above wash comb above strip, with strip pointerEvents gated', () => {
  const src = readFileSync(
    resolve(process.cwd(), 'src/components/labs/ClinicalElisaDiagnosticsLab.tsx'),
    'utf8'
  );
  const stripIdx = src.indexOf('data-testid="elisa-strip-drag-layer"');
  const combIdx = src.indexOf('data-testid="elisa-wash-comb-layer"');
  const pipetteIdx = src.indexOf('data-testid="elisa-pipette-drag-layer"');
  assert.ok(stripIdx > 0 && combIdx > 0 && pipetteIdx > 0);
  assert.ok(stripIdx < combIdx, 'wash comb layer must render above strip layer');
  assert.ok(combIdx < pipetteIdx, 'pipette layer must render above wash comb layer');
  assert.match(src, /pointerEvents=\{stripDragAllowed\s*\?\s*'auto'\s*:\s*'none'\}/);
  assert.match(src, /data-drag-enabled=\{stripDragAllowed\s*\?\s*'true'\s*:\s*'false'\}/);
});

test('ClinicalElisaDiagnosticsLab suppresses duplicate inner header when embeddedInJourney is true', () => {
  const embeddedHtml = renderWithLang(
    React.createElement(ClinicalElisaDiagnosticsLab, {
      muted: false,
      onToggleMute: () => undefined,
      onExit: () => undefined,
      onCompleted: () => undefined,
      journeyMode: true,
      embeddedInJourney: true,
      hideStandalonePhlebotomy: true,
      fixedCaseId: 'down-tsh',
    })
  );
  assert.doesNotMatch(embeddedHtml, /<header\b/);

  const standaloneHtml = renderWithLang(
    React.createElement(ClinicalElisaDiagnosticsLab, {
      muted: false,
      onToggleMute: () => undefined,
      onExit: () => undefined,
      onCompleted: () => undefined,
      journeyMode: false,
      embeddedInJourney: false,
    })
  );
  assert.match(standaloneHtml, /<header\b/);
});

test('ElisaReaderSVG shows localized Arabic idle/scanning/complete states with scan beam and zero overlap', () => {
  const sampleOd = { blank: 0.04, nc: 0.06, pc: 1.88, pt1: 1.62, pt2: 1.64 };

  const idleHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaReaderSVG, {
        x: 20,
        y: 416,
        plateInserted: false,
        ready: true,
        isAr: true,
        readComplete: false,
        isScanning: false,
        showTrainingGlow: true,
      })
    )
  );
  assert.match(idleHtml, /جاهز/);
  assert.match(idleHtml, /450 nm/);
  assert.match(idleHtml, /اسحب الشريحة للقراءة/);
  assert.doesNotMatch(idleHtml, /READING/);
  assert.doesNotMatch(idleHtml, /elisa-reader-scan-beam/);

  const scanHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaReaderSVG, {
        x: 20,
        y: 416,
        plateInserted: true,
        ready: false,
        isAr: true,
        readComplete: false,
        isScanning: true,
        scanPct: 50,
      })
    )
  );
  assert.match(scanHtml, /جاري القراءة…/);
  assert.match(scanHtml, /elisa-reader-scan-beam/);
  assert.doesNotMatch(scanHtml, /READING/);
  assert.doesNotMatch(scanHtml, /اسحب الشريحة للقراءة/);

  const doneHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaReaderSVG, {
        x: 20,
        y: 416,
        plateInserted: true,
        ready: false,
        isAr: true,
        measuredOd: sampleOd,
        readComplete: true,
        isScanning: false,
      })
    )
  );
  assert.match(doneHtml, /اكتملت القراءة ✓/);
  assert.match(doneHtml, /elisa-reader-lcd-bars/);
  assert.doesNotMatch(doneHtml, /اسحب الشريحة للقراءة/);
  assert.doesNotMatch(doneHtml, /READING/);
});

test('ElisaIncubatorSVG renders realistic 37.0 °C chamber states and anchors point inside openings', () => {
  assert.ok(S3_ANCHORS.readerSlot.y >= 480 && S3_ANCHORS.readerSlot.y <= 555);
  assert.ok(S3_ANCHORS.incubatorSlot.y >= 480 && S3_ANCHORS.incubatorSlot.y <= 555);

  const idleHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaIncubatorSVG, {
        x: 216,
        y: 416,
        plateInserted: false,
        ready: true,
        isAr: true,
        progressPct: 0,
        showTrainingGlow: true,
      })
    )
  );
  assert.match(idleHtml, /37\.0 °C/);
  assert.match(idleHtml, /جاهز/);
  assert.match(idleHtml, /اسحب الشريحة للتحضين/);

  const runHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaIncubatorSVG, {
        x: 216,
        y: 416,
        plateInserted: true,
        ready: false,
        isAr: true,
        progressPct: 60,
      })
    )
  );
  assert.match(runHtml, /تحضين… 60%/);
  assert.match(runHtml, /HEAT/);

  const doneHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaIncubatorSVG, {
        x: 216,
        y: 416,
        plateInserted: false,
        ready: false,
        isAr: true,
        progressPct: 100,
        bothRoundsDone: true,
      })
    )
  );
  assert.match(doneHtml, /اكتمل التحضين ✓/);
});

test('ElisaStripPlateSVG hides numeric OD values until readComplete is true', () => {
  const state = createInitialClinicalElisaState('training', 'down-tsh');
  const od = { blank: 0.04, nc: 0.06, pc: 1.88, pt1: 1.62, pt2: 1.64 };

  const preReadHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaStripPlateSVG, {
        x: 40,
        y: 74,
        wells: state.wells,
        phase: 'read',
        hemolyzedSerum: false,
        measuredOd: od,
        readComplete: false,
        isAr: true,
      })
    )
  );
  assert.doesNotMatch(preReadHtml, /1\.88/);
  assert.doesNotMatch(preReadHtml, /0\.04/);

  const postReadHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(ElisaStripPlateSVG, {
        x: 40,
        y: 74,
        wells: state.wells,
        phase: 'read',
        hemolyzedSerum: false,
        measuredOd: od,
        readComplete: true,
        isAr: true,
      })
    )
  );
  assert.match(postReadHtml, /1\.88/);
  assert.match(postReadHtml, /0\.04/);
});

test('REAGENT_BOTTLES provide distinct informative role labels instead of duplicating bottle acronyms', () => {
  assert.equal(REAGENT_BOTTLES.length, 6);
  for (const b of REAGENT_BOTTLES) {
    assert.ok(b.roleLabel.ar.length > 0 && b.roleLabel.ar !== b.label);
    assert.ok(b.roleLabel.en.length > 0 && b.roleLabel.en !== b.label);
  }
});

test('renderChemBidi isolates English ELISA tokens and OD • 450 nm atomically in Arabic RTL prose', () => {
  const hrpHtml = renderToStaticMarkup(
    React.createElement('span', null, renderChemBidi('أضف كاشف HRP-Conjugate للآبار', true))
  );
  assert.match(hrpHtml, /dir="ltr"/);
  assert.match(hrpHtml, /unicode-bidi:isolate/);
  assert.match(hrpHtml, /HRP-Conjugate/);

  const readerBannerHtml = renderToStaticMarkup(
    React.createElement('span', null, renderChemBidi('اسحب شريحة ELISA إلى قارئ OD • 450 nm', true))
  );
  assert.match(readerBannerHtml, /dir="ltr"[^>]*>OD • 450 nm<\/span>/);
  assert.match(readerBannerHtml, /dir="ltr"[^>]*>ELISA<\/span>/);
});

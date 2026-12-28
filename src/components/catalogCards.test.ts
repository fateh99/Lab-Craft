import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { formatLabDuration, translations } from '../i18n/translations';
import { MISSIONS } from '../data/missions';
import { getLabById } from '../data/labRegistry';
import {
  DISPLAY_CATEGORY_LABELS,
  JOURNEY_WORKFLOW_STEPS,
  renderCatalogTitle,
} from '../utils/catalogFormat';

const TARGET_IDS = [
  'clinical-elisa-diagnostics',
  'clinical-pcr-electrophoresis',
  'clinical-karyotyping-cytogenetics',
  'full-patient-diagnostic-journey',
] as const;

test('formatLabDuration applies exact Arabic singular, dual, plural, and 11–99 grammar', () => {
  assert.equal(formatLabDuration(1, 'ar'), 'دقيقة واحدة');
  assert.equal(formatLabDuration(2, 'ar'), 'دقيقتان');
  assert.equal(formatLabDuration(5, 'ar'), '5 دقائق');
  assert.equal(formatLabDuration(10, 'ar'), '10 دقائق');
  assert.equal(formatLabDuration(11, 'ar'), '11 دقيقة');
  assert.equal(formatLabDuration(14, 'ar'), '14 دقيقة');
  assert.equal(formatLabDuration(16, 'ar'), '16 دقيقة');
  assert.equal(formatLabDuration(18, 'ar'), '18 دقيقة');
  assert.equal(formatLabDuration(25, 'ar'), '25 دقيقة');
  assert.equal(formatLabDuration(105, 'ar'), '105 دقائق');
  assert.equal(formatLabDuration(112, 'ar'), '112 دقيقة');

  assert.equal(formatLabDuration(1, 'en'), '1 min');
  assert.equal(formatLabDuration(14, 'en'), '14 min');
  assert.equal(formatLabDuration(25, 'en'), '25 min');
});

test('all 4 clinical catalog labs remain registered and Card 4 uses its own distinct SVG cover asset', () => {
  for (const id of TARGET_IDS) {
    assert.ok(getLabById(id), `LAB_REGISTRY must contain ${id}`);
    assert.ok(
      MISSIONS.some((m) => m.id === id),
      `MISSIONS must contain ${id}`
    );
  }

  const karyo = MISSIONS.find((m) => m.id === 'clinical-karyotyping-cytogenetics')!;
  const journey = MISSIONS.find((m) => m.id === 'full-patient-diagnostic-journey')!;

  assert.equal(karyo.thumbnailKey, 'bio-physics');
  assert.equal(journey.thumbnailKey, 'patient-diagnostic-journey');
  assert.notEqual(journey.thumbnailKey, karyo.thumbnailKey);

  const svgPath = resolve(process.cwd(), 'src/assets/images/patient_diagnostic_journey_thumb.svg');
  assert.ok(existsSync(svgPath), 'distinct journey cover SVG must exist');
  const svgContent = readFileSync(svgPath, 'utf8');
  assert.match(svgContent, /SST/);
  assert.match(svgContent, /EDTA/);
  assert.match(svgContent, /HEP/);
  assert.match(svgContent, /ELISA/);
  assert.match(svgContent, /PCR/);
  assert.match(svgContent, /Karyotype/);

  const thumbSrc = readFileSync(resolve(process.cwd(), 'src/utils/thumbnails.ts'), 'utf8');
  assert.match(thumbSrc, /'patient-diagnostic-journey':/);
  assert.match(thumbSrc, /patient_diagnostic_journey_thumb\.svg/);

  assert.equal(journey.title.ar, 'رحلة التشخيص الطبي المتكاملة');
  assert.ok(!journey.title.ar.includes('3-Tube'));
  assert.equal(getLabById('full-patient-diagnostic-journey')?.title.ar, 'رحلة التشخيص الطبي المتكاملة');
});

test('renderCatalogTitle isolates parenthesized tokens, acronyms, and slash expressions in LTR spans', () => {
  const elisaHtml = renderToStaticMarkup(
    React.createElement(
      'h2',
      { dir: 'rtl' },
      renderCatalogTitle('سحب الدم الوريدي واختبار ELISA السريري التشخيصي (TSH / HBsAg)', true)
    )
  );
  assert.match(elisaHtml, /<span dir="ltr"[^>]*>ELISA<\/span>/);
  assert.match(elisaHtml, /<span dir="ltr"[^>]*>\(TSH \/ HBsAg\)<\/span>/);

  const pcrHtml = renderToStaticMarkup(
    React.createElement(
      'h2',
      { dir: 'rtl' },
      renderCatalogTitle('استخلاص DNA وتضخيم PCR والرحلان الكهربائي (D21S11 / BCR-ABL1)', true)
    )
  );
  assert.match(pcrHtml, /<span dir="ltr"[^>]*>DNA<\/span>/);
  assert.match(pcrHtml, /<span dir="ltr"[^>]*>PCR<\/span>/);
  assert.match(pcrHtml, /<span dir="ltr"[^>]*>\(D21S11 \/ BCR-ABL1\)<\/span>/);

  const karyoHtml = renderToStaticMarkup(
    React.createElement(
      'h2',
      { dir: 'rtl' },
      renderCatalogTitle('الوراثة الخلوية والتنميط النووي الكامل (G-Banding)', true)
    )
  );
  assert.match(karyoHtml, /<span dir="ltr"[^>]*>\(G-Banding\)<\/span>/);
  assert.doesNotMatch(karyoHtml, /لـ 46/);
});

test('Journey workflow subtitle, clinical display labels, and completed Review Lab CTA are wired cleanly', () => {
  assert.deepEqual(JOURNEY_WORKFLOW_STEPS, ['CLSI 3-Tube', 'ELISA', 'PCR', 'Karyotype']);
  assert.equal(DISPLAY_CATEGORY_LABELS['clinical-elisa-diagnostics'].ar, 'التشخيص السريري والمناعي');
  assert.equal(DISPLAY_CATEGORY_LABELS['clinical-pcr-electrophoresis'].ar, 'البيولوجيا الجزيئية');
  assert.equal(DISPLAY_CATEGORY_LABELS['clinical-karyotyping-cytogenetics'].ar, 'الوراثة الخلوية');
  assert.equal(DISPLAY_CATEGORY_LABELS['full-patient-diagnostic-journey'].ar, 'حالة سريرية متكاملة');

  assert.equal(translations.ar.catalog.reviewLabBtn, 'مراجعة المختبر');
  assert.equal(translations.en.catalog.reviewLabBtn, 'Review Lab');

  const dashSrc = readFileSync(resolve(process.cwd(), 'src/components/MissionDashboard.tsx'), 'utf8');
  assert.match(dashSrc, /formatLabDuration\(mission\.estimatedMinutes, lang\)/);
  assert.match(dashSrc, /مسار متكامل • 3 مختبرات/);
  assert.match(dashSrc, /data-testid="journey-workflow-subtitle"/);
  assert.match(dashSrc, /dir="ltr"/);
  assert.match(dashSrc, /isCompleted\s*\?\s*t\('catalog\.reviewLabBtn'\)\s*:\s*t\('catalog\.launchLabBtn'\)/);
});

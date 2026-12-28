import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  KARYOTYPE_ATLAS_ITEMS,
  KaryotypeRealityBridgeCard,
  getAtlasCandidateUrls,
  getAtlasFilename,
  resolveAtlasCardAttribution,
} from './KaryotypePrimitives';

test('missing state shows honest placeholder with zero fake attribution', () => {
  const html = renderToStaticMarkup(
    React.createElement(KaryotypeRealityBridgeCard, {
      mode: 'training',
      submitted: true,
      lang: 'ar',
      initialMediaStatus: {
        spread: 'missing',
        normal: 'missing',
        t21: 'missing',
        ph: 'missing',
      },
    })
  );

  assert.ok(!html.includes('أطلس حقيقي'));
  assert.ok(!html.includes('Public Domain'));
  assert.ok(!html.includes('CC BY-SA'));
  assert.ok(!html.includes('Wikimedia Commons'));
  assert.ok(html.includes('بانتظار الصورة الحقيقية (أضف ملف WebP)'));
  assert.ok(html.includes('karyo-metaphase-spread.webp'));
  assert.ok(html.includes('karyo-normal-46xy.webp'));
  assert.ok(html.includes('karyo-trisomy-21.webp'));
  assert.ok(html.includes('karyo-philadelphia-t9-22.webp'));
  assert.ok(html.includes('<svg'));
});

test('loaded state renders side-by-side real micrographs, lightbox zoom buttons, and honest attribution', () => {
  const html = renderToStaticMarkup(
    React.createElement(KaryotypeRealityBridgeCard, {
      mode: 'training',
      submitted: true,
      lang: 'ar',
      initialMediaStatus: {
        spread: 'loaded',
        normal: 'loaded',
        t21: 'loaded',
        ph: 'loaded',
      },
    })
  );

  assert.ok(html.includes('<img'));
  assert.ok(html.includes('object-contain'));
  assert.ok(html.includes('loading="lazy"'));
  assert.ok(html.includes('decoding="async"'));
  assert.ok(html.includes('أطلس حقيقي (4/4)'));
  assert.ok(html.includes('Wikimedia Commons'));
  assert.ok(html.includes('Public Domain'));
  assert.ok(html.includes('CC BY-SA'));
  assert.ok(html.includes('data-testid="atlas-zoom-btn-spread"'));
  assert.ok(html.includes('data-testid="atlas-card-bands"'));
  assert.ok(html.includes('مخطط توضيحي مرجعي'));
  assert.ok(!html.includes('data-testid="atlas-credit-bands"'));
});

test('exam mode stays locked and blurred with zero real micrographs before submission', () => {
  const html = renderToStaticMarkup(
    React.createElement(KaryotypeRealityBridgeCard, {
      mode: 'exam',
      submitted: false,
      lang: 'ar',
      initialMediaStatus: {
        spread: 'loaded',
        normal: 'loaded',
        t21: 'loaded',
        ph: 'loaded',
      },
    })
  );

  assert.ok(html.includes('data-locked="true"'));
  assert.ok(html.includes('data-testid="karyotype-reality-bridge-locked"'));
  assert.ok(html.includes('مقفل في الامتحان'));
  assert.ok(html.includes('blur-sm'));
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('Public Domain'));
  assert.ok(!html.includes('CC BY-SA'));
});

test('atlas helper URLs, attribution guard, and Bidi isolation for 1000× work accurately', () => {
  assert.deepEqual(getAtlasCandidateUrls('/images/atlas/karyo-metaphase-spread.webp'), [
    '/images/atlas/karyo-metaphase-spread.webp',
    '/images/atlas/karyo-metaphase-spread.jpg',
    '/images/atlas/karyo-metaphase-spread.png',
  ]);
  assert.equal(getAtlasFilename('/images/atlas/karyo-normal-46xy.webp'), 'karyo-normal-46xy.webp');

  const spreadItem = KARYOTYPE_ATLAS_ITEMS[0];
  assert.equal(resolveAtlasCardAttribution(spreadItem, 'missing').showAttribution, false);
  assert.equal(resolveAtlasCardAttribution(spreadItem, 'loading').showAttribution, false);
  assert.equal(resolveAtlasCardAttribution(spreadItem, 'loaded').showAttribution, true);

  const bandsItem = KARYOTYPE_ATLAS_ITEMS[4];
  assert.equal(resolveAtlasCardAttribution(bandsItem, 'loaded').showAttribution, false);

  const html = renderToStaticMarkup(
    React.createElement(KaryotypeRealityBridgeCard, {
      mode: 'training',
      submitted: true,
      lang: 'ar',
      initialMediaStatus: { spread: 'missing', normal: 'missing', t21: 'missing', ph: 'missing' },
    })
  );
  assert.match(html, /dir="ltr"[^>]*\[unicode-bidi:isolate\][^>]*>1000×<\/span>/);
});

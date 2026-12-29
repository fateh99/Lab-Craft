import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyViewportLayout } from './useViewportLayout';

test('classifyViewportLayout accurately classifies all 4 mandatory viewport modes', () => {
  // Phone portrait (390×844 & compact 360×740)
  const phoneP = classifyViewportLayout(390, 844);
  assert.equal(phoneP.layoutMode, 'phone-portrait');
  assert.equal(phoneP.isLandscape, false);
  assert.equal(phoneP.isShortLandscape, false);
  assert.equal(phoneP.isCompactPhone, true);

  const compactP = classifyViewportLayout(360, 740);
  assert.equal(compactP.layoutMode, 'phone-portrait');
  assert.equal(compactP.isCompactPhone, true);

  // Phone landscape (844×390 & 915×412, height <= 560)
  const phoneL = classifyViewportLayout(844, 390);
  assert.equal(phoneL.layoutMode, 'phone-landscape');
  assert.equal(phoneL.isLandscape, true);
  assert.equal(phoneL.isShortLandscape, true);
  assert.equal(phoneL.isTabletLandscape, false);

  const widePhoneL = classifyViewportLayout(915, 412);
  assert.equal(widePhoneL.layoutMode, 'phone-landscape');
  assert.equal(widePhoneL.isShortLandscape, true);

  // Tablet portrait (768×1024 & 820×1180)
  const tabP = classifyViewportLayout(768, 1024);
  assert.equal(tabP.layoutMode, 'tablet-portrait');
  assert.equal(tabP.isLandscape, false);
  assert.equal(tabP.isTabletPortrait, true);

  const tabPLg = classifyViewportLayout(820, 1180);
  assert.equal(tabPLg.layoutMode, 'tablet-portrait');
  assert.equal(tabPLg.isTabletPortrait, true);

  // Tablet landscape (1024×768, 1180×820, 1366×1024)
  for (const [w, h] of [
    [1024, 768],
    [1180, 820],
    [1366, 1024],
  ]) {
    const tabL = classifyViewportLayout(w, h);
    assert.equal(tabL.layoutMode, 'tablet-landscape', `expected tablet-landscape for ${w}x${h}`);
    assert.equal(tabL.isLandscape, true);
    assert.equal(tabL.isShortLandscape, false);
    assert.equal(tabL.isTabletLandscape, true);
  }
});

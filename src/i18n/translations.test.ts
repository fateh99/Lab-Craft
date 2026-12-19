import test from 'node:test';
import assert from 'node:assert/strict';
import {
  localizedFromKey,
  translate,
  translations,
} from './translations';

test('Arabic and English translation dictionaries have 100% structural key parity and non-empty values', () => {
  const arSections = Object.keys(translations.ar).sort();
  const enSections = Object.keys(translations.en).sort();
  assert.deepEqual(arSections, enSections);

  for (const section of arSections) {
    const arEntries = translations.ar[section as keyof typeof translations.ar] as Record<string, string>;
    const enEntries = translations.en[section as keyof typeof translations.en] as Record<string, string>;

    const arKeys = Object.keys(arEntries).sort();
    const enKeys = Object.keys(enEntries).sort();
    assert.deepEqual(
      arKeys,
      enKeys,
      `Key mismatch in translation section "${section}"`
    );

    for (const k of arKeys) {
      assert.ok(
        arEntries[k].trim().length > 0,
        `Empty Arabic translation at ${section}.${k}`
      );
      assert.ok(
        enEntries[k].trim().length > 0,
        `Empty English translation at ${section}.${k}`
      );
    }
  }
});

test('translate resolves keys and interpolates placeholders in both ar and en', () => {
  assert.equal(
    translate('ar', 'alerts.quadrantDoneNext', { q: 2, nextQ: 3 }),
    'تم تخطيط الربع Q2! عقّم الإبرة على اللهب وبرّدها ثم اسحب من طرف Q2 إلى Q3.'
  );
  assert.equal(
    translate('en', 'alerts.quadrantDoneNext', { q: 2, nextQ: 3 }),
    'Q2 streaked! Re-flame & cool your loop, then drag from the edge of Q2 into Q3.'
  );

  const wrongTemp = localizedFromKey('evaluation.wrongTempDiagnosis', {
    temp: 54,
  });
  assert.ok(wrongTemp.ar.includes('54°C'));
  assert.ok(wrongTemp.en.includes('54°C'));
});

test('Arabic dictionary uses العروة terminology with zero occurrences of اللاقحة', () => {
  const arSerialized = JSON.stringify(translations.ar);
  assert.equal(
    arSerialized.includes('لاقحة'),
    false,
    'Deprecated term لاقحة/اللاقحة must not appear anywhere in Arabic translations'
  );
  assert.ok(translations.ar.studio.dockLoopShort.includes('العروة'));
});

test('Welcome splash screen translations match exact requested Arabic and English copy', () => {
  assert.equal(translations.ar.welcome.heading, 'مرحباً بكم في المخبر التفاعلي');
  assert.equal(translations.ar.welcome.slogan, 'ادخل. اختبر. ارتقِ.');
  assert.equal(
    translations.ar.welcome.standardsBadge,
    'محاكاة مخبرية تفاعلية وفق معايير USP • ISO • ASTM'
  );
  assert.equal(translations.ar.welcome.enterCta, 'ابدأ التجربة');
  assert.equal(translations.ar.welcome.creatorName, 'المهندس محمد فاتح مكتبي');
  assert.equal(translations.ar.welcome.creatorSubtitle, 'هندسة تقنية - تقانات حيوية');

  assert.equal(translations.en.welcome.heading, 'Welcome to the Interactive Lab');
  assert.equal(translations.en.welcome.slogan, 'Step In. Test. Level Up.');
  assert.equal(
    translations.en.welcome.standardsBadge,
    'Interactive Lab Simulations • USP • ISO • ASTM Standards'
  );
  assert.equal(translations.en.welcome.enterCta, 'Enter Lab');
  assert.equal(translations.en.welcome.creatorName, 'Eng. Mohammad Fateh Maktabi');
  assert.equal(translations.en.welcome.creatorSubtitle, 'Technical Engineering — Biotechnology');
});


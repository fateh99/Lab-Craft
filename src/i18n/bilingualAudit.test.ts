import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { translations } from './translations';
import {
  resolveBilingualToast,
  toLocalizedToast,
  type BilingualToastState,
} from '../utils/bilingualToast';

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

const ALLOWED_IDENTICAL_BRAND_OR_FORMULA_KEYS = new Set([
  'welcome.brandEn',
  'hud.labPadBtn',
  'proModal.badge',
  'lab3d.labPadTitle',
  'lab3d.botName',
  'studio.labPadBtn',
  'pcrGel.masterMixSub',
]);

test('English translation dictionary contains zero Arabic characters', () => {
  for (const [section, entries] of Object.entries(translations.en)) {
    for (const [key, value] of Object.entries(entries as Record<string, string>)) {
      assert.equal(
        ARABIC_CHAR_RE.test(value),
        false,
        `Found leaked Arabic character in translations.en.${section}.${key}: "${value}"`
      );
    }
  }
});

test('Arabic translation dictionary properly localizes UI strings rather than leaving English copies', () => {
  for (const [section, arSection] of Object.entries(translations.ar)) {
    const enSection = translations.en[section as keyof typeof translations.en] as Record<string, string>;
    for (const [key, arVal] of Object.entries(arSection as Record<string, string>)) {
      const fullKey = `${section}.${key}`;
      if (ALLOWED_IDENTICAL_BRAND_OR_FORMULA_KEYS.has(fullKey)) continue;
      const enVal = enSection[key];
      const hasMultiWordEnglish = /[A-Za-z]{4,}/.test(arVal);
      if (hasMultiWordEnglish && arVal.trim() === enVal.trim()) {
        assert.fail(
          `Untranslated English string left in translations.ar.${fullKey}: "${arVal}"`
        );
      }
    }
  }
});

test('bilingualToast stores both languages and resolves dynamically on language switch', () => {
  const msg = toLocalizedToast('تم التصفير بنجاح', 'Zeroed cleanly');
  const toastState: BilingualToastState = {
    id: 1,
    tone: 'success',
    message: msg,
  };

  assert.equal(resolveBilingualToast(toastState, 'ar'), 'تم التصفير بنجاح');
  assert.equal(resolveBilingualToast(toastState, 'en'), 'Zeroed cleanly');
});

test('SVG and component files contain no unlocalized hardcoded UI badge strings', () => {
  const componentsDir = path.resolve(process.cwd(), 'src/components');
  const walk = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.name.endsWith('.tsx')) out.push(full);
    }
    return out;
  };

  const bannedRawTextNodes = [
    />AUTO 10\.0s TIMER</,
    />0\.45 µm FILTER</,
    />\s*VAC ON\s*:\s*VAC OFF\s*</,
    />\{industry\.alloyGrade\} · CIP VERIFY</,
    /aria-label="Close"/,
    /aria-label="Open LabPad"/,
    /aria-label="Decrease 1 mm"/,
    /aria-label="Increase 1 mm"/,
  ];

  const files = walk(componentsDir);
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    for (const pattern of bannedRawTextNodes) {
      assert.equal(
        pattern.test(src),
        false,
        `Found unlocalized UI string matching ${pattern} in ${path.relative(process.cwd(), file)}`
      );
    }
  }
});

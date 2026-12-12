import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const FORBIDDEN_BRAND_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Sartorius', regex: /\bsartorius\b/i },
  { label: 'Agilent', regex: /\bagilent\b/i },
  { label: '1260 Infinity / 1260', regex: /\b1260(\s+infinity)?\b/i },
  { label: '1290 Infinity', regex: /\b1290\s+infinity\b/i },
  { label: 'Nexis', regex: /\bnexis\b/i },
  { label: 'Mettler Toledo', regex: /\bmettler\b/i },
  { label: 'Waters', regex: /\bwaters\b/i },
  { label: 'Shimadzu', regex: /\bshimadzu\b/i },
  { label: 'Thermo Fisher', regex: /\bthermo\s*fisher\b/i },
  { label: 'Olympus', regex: /\bolympus\b/i },
  { label: 'Leica', regex: /\bleica\b/i },
  { label: 'Zeiss', regex: /\bzeiss\b/i },
  { label: 'Nikon', regex: /\bnikon\b/i },
  { label: 'IKA', regex: /\bika\b/i },
  { label: 'Eppendorf', regex: /\beppendorf\b/i },
  { label: 'VITEK', regex: /\bvitek\b/i },
  { label: 'Steritest', regex: /\bsteritest\b/i },
  { label: 'Stomacher', regex: /stomacher/i },
  { label: 'DP5', regex: /\bdp5\b/i },
  { label: 'Phototrode', regex: /phototrode/i },
  { label: 'NanoDrop', regex: /nanodrop/i },
  { label: 'Qubit', regex: /qubit/i },
  { label: 'MAG-1200 model code', regex: /\bmag-1200\b/i },
  { label: 'Whatman', regex: /\bwhatman\b/i },
  { label: 'Milli-Q / Millipore', regex: /\bmilli-?q\b|\bmillipore\b/i },
];

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      results.push(...collectSourceFiles(full));
    } else if (
      (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
      !entry.name.endsWith('brandNeutralPolicy.test.ts')
    ) {
      results.push(full);
    }
  }
  return results;
}

test('Global Brand-Neutral Policy: zero commercial manufacturer names or model numbers in src/', () => {
  const srcDir = path.resolve(process.cwd(), 'src');
  const files = collectSourceFiles(srcDir);
  const violations: string[] = [];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(process.cwd(), file);
    for (const { label, regex } of FORBIDDEN_BRAND_PATTERNS) {
      if (regex.test(content)) {
        violations.push(`${rel} matched forbidden brand/model: ${label}`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found commercial brand/model violations:\n${violations.join('\n')}`
  );
});

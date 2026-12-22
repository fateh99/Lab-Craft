import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAB_REGISTRY } from './labRegistry';
import { getLabPadContentSafe } from './labPadRegistry';
import { TEST_START_GUIDES, resolveTestStartGuideId } from './testGuides';
import { getMissionById } from './missions';
import { getMissionScienceSpec } from './scienceTheoryData';
import { createInitialHplcWorkflow } from '../engine/hplcEngine';

test('Every labRegistry entry (42/42) resolves across LabPad, Guides, Missions, and ScienceSpecs with balanced Bidi markers', () => {
  const errors: string[] = [];

  for (const lab of LAB_REGISTRY) {
    const pad = getLabPadContentSafe(lab.id);
    if (!pad) {
      errors.push(`[MISSING_LABPAD] ${lab.id}`);
      continue;
    }

    const checks: Array<[string, string | undefined]> = [
      ['title.ar', pad.title?.ar],
      ['title.en', pad.title?.en],
      ['overview.objective.ar', pad.overview?.objective?.ar],
      ['overview.objective.en', pad.overview?.objective?.en],
      ['overview.importance.ar', pad.overview?.importance?.ar],
      ['overview.importance.en', pad.overview?.importance?.en],
      ['theory.principle.ar', pad.theory?.principle?.ar],
      ['theory.principle.en', pad.theory?.principle?.en],
    ];
    for (const [field, val] of checks) {
      if (!val?.trim()) errors.push(`[EMPTY] ${lab.id}.${field}`);
      if (val) {
        const openI = (val.match(/\u2066/g) || []).length;
        const closeI = (val.match(/\u2069/g) || []).length;
        if (openI !== closeI) errors.push(`[UNBALANCED_ISOLATE] ${lab.id}.${field}`);
        if (val.includes('((') || val.includes('))')) {
          errors.push(`[DOUBLE_PAREN] ${lab.id}.${field}`);
        }
      }
    }

    if (!pad.missions?.length) errors.push(`[NO_MISSIONS] ${lab.id}`);
    const gId = resolveTestStartGuideId(lab.id);
    if (!gId || !(gId in TEST_START_GUIDES)) errors.push(`[MISSING_GUIDE] ${lab.id}`);
    const mission = getMissionById(lab.id);
    if (!mission) errors.push(`[MISSING_MISSION] ${lab.id}`);
    else if (!getMissionScienceSpec(mission)) errors.push(`[MISSING_SCIENCE] ${lab.id}`);
  }

  assert.deepEqual(errors, []);
});

test('HPLC LabPad potency range and wavelength match hplcEngine.ts, and pressure is separated from potency in report', () => {
  const wf = createInitialHplcWorkflow();
  assert.equal(wf.wavelengthNm, 254);

  for (const id of ['chem-hplc-paracetamol-assay', 'pharma-hplc-assay'] as const) {
    const pad = getLabPadContentSafe(id);
    assert.ok(pad);
    const potencyCrit = pad.theory.acceptanceCriteria.find((c) =>
      /potency/i.test(c.parameter.en)
    );
    assert.ok(potencyCrit, `Missing potency criterion for ${id}`);
    assert.equal(potencyCrit.limit, '95.0% – 105.0%');
  }

  const paracetamol = getLabPadContentSafe('chem-hplc-paracetamol-assay')!;
  const allCopy = [
    paracetamol.overview.importance.ar,
    paracetamol.overview.importance.en,
    paracetamol.theory.principle.ar,
    paracetamol.theory.principle.en,
    ...paracetamol.overview.keyEquipment.flatMap((e) => [e.ar, e.en]),
  ].join(' ');
  assert.equal(allCopy.includes('243 nm'), false);
  assert.equal(allCopy.includes('254 nm'), true);

  const hplcWb = readFileSync('src/components/hplc/HplcWorkbench.tsx', 'utf8');
  assert.match(hplcWb, /id:\s*'pressure'/);
  assert.match(hplcWb, /N\/A \(aborted\)/);
  assert.equal(hplcWb.includes('${evaluation.peakPressureBar} bar!'), false);
});

test('TitrationWorkbench report rows evaluate finalPh, colorState, and molarity independently', () => {
  const src = readFileSync('src/components/titration/TitrationWorkbench.tsx', 'utf8');
  assert.equal(/id:\s*'colorState'[\s\S]*?inSpec:\s*evaluation\.passed/.test(src), false);
  assert.equal(
    /id:\s*'molarity'[\s\S]*?evaluation\.molarityInSpec\s*&&\s*evaluation\.hasIndicator/.test(src),
    false
  );
  assert.match(src, /Math\.abs\(evaluation\.finalPh - evaluation\.equivalencePh\)\s*<=\s*3\.6/);
});

test('P1/P2 audit fixes: Mobile Phase, Titration, USP <81>, rapid-biochem-id AR, Dissolution safetyPassed, and Bidi hygiene', () => {
  const mp = getLabPadContentSafe('chem-mobile-phase-prep')!;
  assert.equal(mp.theory.acceptanceCriteria[0].limit, '± 0.10 pH units');

  const tit = getLabPadContentSafe('acid-base-titration')!;
  assert.equal(tit.theory.acceptanceCriteria[0].limit, '± 0.20 mL');
  assert.equal(tit.theory.acceptanceCriteria[1].limit, '± 0.0012 M');

  const u81 = getLabPadContentSafe('usp81-well-diffusion')!;
  assert.equal(u81.theory.acceptanceCriteria[0].limit, '90.0% – 115.0% (or monograph spec)');

  const bio = getLabPadContentSafe('rapid-biochem-id')!;
  assert.match(bio.theory.mechanism.ar, /[\u0600-\u06FF]/);

  const dissSrc = readFileSync('src/engine/dissolutionEngine.ts', 'utf8');
  assert.match(dissSrc, /safetyPassed:\s*boolean/);
  assert.match(dissSrc, /safetyPassed:\s*!state\.waterOnAcidHazardTriggered/);

  const mic = getLabPadContentSafe('mic-broth-microdilution')!;
  assert.equal(mic.theory.principle.ar.includes('...'), false);
  assert.equal(mic.theory.principle.ar.includes('…'), true);

  const UNIT_PATTERN =
    /(?<![A-Za-z0-9.,])\d+(?:\.\d+)?\s*(?:mL|µL|mg|kg|µg|ng|mol|mmol|mM|nm|µm|mm|cm|°C|bar|psi|rpm|RPM|min|hr|CFU\/mL|CFU\/g|EU\/mL|ppm|ppb|%|mV|kV|mA|Hz|bpm|ms)(?![A-Za-z0-9])|(?<![A-Za-z0-9])pH\s*\d+(?:\.\d+)?|(?<![A-Za-z0-9])[A-Z][a-z]?[₀-₉]+[A-Za-z₀-₉⁺⁻⁰-⁹]*/g;

  const issues: string[] = [];
  function walk(obj: unknown, path: string) {
    if (!obj || typeof obj !== 'object') return;
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const p = `${path}.${k}`;
      if (typeof v === 'string') {
        const o = (v.match(/\u2066/g) || []).length;
        const c = (v.match(/\u2069/g) || []).length;
        if (o !== c) issues.push(`[UNBALANCED_ISOLATE] ${p}`);
        if (/\u2066\u2069|\u2066\u2066|\u2069\u2069/.test(v)) issues.push(`[BAD_ISOLATE] ${p}`);
        if (k === 'en' && /[\u0600-\u06FF]/.test(v)) issues.push(`[AR_IN_EN] ${p}`);
        if (k === 'ar' && /[\u0600-\u06FF]/.test(v)) {
          const bare = v.replace(/\u2066[^\u2069]*\u2069/g, '');
          if (UNIT_PATTERN.test(bare)) {
            UNIT_PATTERN.lastIndex = 0;
            issues.push(`[UNISOLATED_AR_UNIT] ${p}`);
          }
          UNIT_PATTERN.lastIndex = 0;
        }
      } else if (typeof v === 'object') {
        walk(v, p);
      }
    }
  }

  for (const lab of LAB_REGISTRY) {
    walk(getLabPadContentSafe(lab.id), `labPad.${lab.id}`);
  }
  walk(TEST_START_GUIDES, 'testGuides');
  assert.deepEqual(issues, []);
});


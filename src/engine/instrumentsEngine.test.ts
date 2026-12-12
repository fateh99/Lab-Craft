import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INSTRUMENTS_CATALOG,
  INSTRUMENT_SIMULATOR_MISSION_MAP,
  PLAYABLE_INSTRUMENT_IDS,
} from '../data/instrumentsCatalog';
import { getMissionById } from '../data/missions';
import {
  filterInstrumentsCatalog,
  findInstrumentById,
  getInstrumentCategoryCounts,
  getInstrumentStatus,
  resolveInstrumentAccess,
  sanitizeInstrumentId,
} from './instrumentsEngine';
import { parseInitialUrlParams } from './streakEngine';

test('INSTRUMENTS_CATALOG preserves 100% verbatim QC Lab Guide categories, counts, and exact IDs', () => {
  const counts = getInstrumentCategoryCounts(INSTRUMENTS_CATALOG.categories);

  assert.equal(INSTRUMENTS_CATALOG.categories.length, 4);
  assert.equal(counts.chemical_lab, 67);
  assert.equal(counts.physical_lab, 31);
  assert.equal(counts.medical_lab, 17);
  assert.equal(counts.microbiology_lab, 27);
  // 142 total category placements across 4 labs; deduplicated unique count in 'all'
  const totalPlacements =
    counts.chemical_lab +
    counts.physical_lab +
    counts.medical_lab +
    counts.microbiology_lab;
  assert.equal(totalPlacements, 142);
  assert.ok(counts.all > 100 && counts.all <= totalPlacements);

  // Spot-check exact IDs across all 4 categories (first, middle, last)
  assert.ok(findInstrumentById('generic_pharma_refrigerator'));
  assert.ok(findInstrumentById('generic_hplc'));
  assert.ok(findInstrumentById('generic_uv_vis'));
  assert.ok(findInstrumentById('generic_glassware_washer'));
  assert.ok(findInstrumentById('generic_dissolution'));
  assert.ok(findInstrumentById('generic_headspace_gas_analyzer'));
  assert.ok(findInstrumentById('generic_abg_ise_analyzer'));
  assert.ok(findInstrumentById('generic_ngs_sequencer'));
  assert.ok(findInstrumentById('generic_steam_autoclave'));
  assert.ok(findInstrumentById('generic_vhp_biodecontamination_unit'));
});

test('PLAYABLE_INSTRUMENT_IDS flips status cleanly and Admin Mode unlocks coming_soon previews', () => {
  // generic_hplc & generic_magnetic_stirrer are activated in PLAYABLE_INSTRUMENT_IDS; generic_ftir remains coming_soon
  assert.equal(getInstrumentStatus('generic_hplc', PLAYABLE_INSTRUMENT_IDS), 'playable');
  assert.equal(getInstrumentStatus('generic_uv_vis', PLAYABLE_INSTRUMENT_IDS), 'playable');
  assert.equal(getInstrumentStatus('generic_magnetic_stirrer', PLAYABLE_INSTRUMENT_IDS), 'playable');
  assert.equal(getInstrumentStatus('generic_pcr_thermal_cycler', PLAYABLE_INSTRUMENT_IDS), 'playable');
  assert.equal(getInstrumentStatus('generic_electrophoresis_system', PLAYABLE_INSTRUMENT_IDS), 'playable');
  assert.equal(getInstrumentStatus('generic_dissolution', PLAYABLE_INSTRUMENT_IDS), 'playable');
  assert.equal(getInstrumentStatus('generic_digital_burette', PLAYABLE_INSTRUMENT_IDS), 'playable');
  assert.equal(getInstrumentStatus('generic_photometric_titrator', PLAYABLE_INSTRUMENT_IDS), 'playable');
  assert.equal(getInstrumentStatus('generic_ftir', PLAYABLE_INSTRUMENT_IDS), 'coming_soon');

  // Flipping via helper array marks exact IDs playable
  assert.equal(
    getInstrumentStatus('generic_uv_vis', ['generic_hplc', 'generic_uv_vis']),
    'playable'
  );
  assert.equal(
    getInstrumentStatus('generic_ftir', ['generic_hplc', 'generic_uv_vis']),
    'coming_soon'
  );

  const hplc = findInstrumentById('generic_hplc');
  assert.ok(hplc);
  assert.equal(hplc.status, 'playable');
  assert.equal(hplc.linkedMissionId, 'chem-hplc-paracetamol-assay');
  assert.deepEqual(resolveInstrumentAccess(hplc, false), {
    status: 'playable',
    canLaunchSimulator: true,
    unlockedByAdmin: false,
  });

  const microscope = findInstrumentById('generic_biological_microscope');
  assert.ok(microscope);
  assert.equal(microscope.status, 'playable');
  assert.equal(microscope.linkedMissionId, 'micro-gram-stain');

  const uvVis = findInstrumentById('generic_uv_vis');
  assert.ok(uvVis);
  assert.equal(uvVis.status, 'playable');

  const centrifuge = findInstrumentById('generic_centrifuge');
  assert.ok(centrifuge);
  assert.equal(centrifuge.status, 'coming_soon');
  assert.equal(centrifuge.linkedMissionId, null);

  // Every entry in INSTRUMENT_SIMULATOR_MISSION_MAP resolves to an existing mission
  for (const [instrumentId, missionId] of Object.entries(
    INSTRUMENT_SIMULATOR_MISSION_MAP
  )) {
    assert.ok(
      findInstrumentById(instrumentId),
      `Expected mapped instrument ${instrumentId} to exist in catalog`
    );
    assert.ok(
      getMissionById(missionId),
      `Expected mapped mission ${missionId} for ${instrumentId} to exist`
    );
  }

  // Normal user sees coming_soon locked
  assert.deepEqual(resolveInstrumentAccess(centrifuge, false), {
    status: 'coming_soon',
    canLaunchSimulator: false,
    unlockedByAdmin: false,
  });

  // Admin view unlocks preview without launching a dead simulator mapping
  assert.deepEqual(resolveInstrumentAccess(centrifuge, true), {
    status: 'coming_soon',
    canLaunchSimulator: false,
    unlockedByAdmin: true,
  });
});

test('filterInstrumentsCatalog filters by sub-category and bilingual search (name_ar, name_en, short_function, id)', () => {
  // Exact category counts
  assert.equal(
    filterInstrumentsCatalog({ categoryId: 'chemical_lab', query: '' }).length,
    67
  );
  assert.equal(
    filterInstrumentsCatalog({ categoryId: 'physical_lab', query: '' }).length,
    31
  );
  assert.equal(
    filterInstrumentsCatalog({ categoryId: 'medical_lab', query: '' }).length,
    17
  );
  assert.equal(
    filterInstrumentsCatalog({ categoryId: 'microbiology_lab', query: '' }).length,
    27
  );

  // Arabic name search (including hamza normalization: اوتوكلاف matches الأوتوكلاف & للأوتوكلاف)
  const arMatches = filterInstrumentsCatalog({
    categoryId: 'all',
    query: 'اوتوكلاف',
  });
  assert.equal(arMatches.length, 2);
  assert.ok(arMatches.some((i) => i.id === 'generic_steam_autoclave'));
  assert.ok(arMatches.some((i) => i.id === 'generic_bi_auto_reader'));

  // English name search
  const enMatches = filterInstrumentsCatalog({
    categoryId: 'all',
    query: 'Karl Fischer',
  });
  assert.equal(enMatches.length, 2);
  assert.ok(enMatches.some((i) => i.id === 'generic_karl_fischer_titrator'));

  // Technical function search
  const fnMatches = filterInstrumentsCatalog({
    categoryId: 'microbiology_lab',
    query: 'endotoxins',
  });
  assert.equal(fnMatches.length, 1);
  assert.equal(fnMatches[0].id, 'generic_lal_endotoxin_reader');

  // Exact ID search
  const idMatches = filterInstrumentsCatalog({
    categoryId: 'all',
    query: 'generic_ngs_sequencer',
  });
  assert.equal(idMatches.length, 1);
  assert.equal(idMatches[0].category_id, 'medical_lab');
});

test('deep-linking parses ?instrument=<id> safely and rejects malformed values', () => {
  const parsed = parseInitialUrlParams('?instrument=generic_hplc&lang=en');
  assert.equal(parsed.instrumentId, 'generic_hplc');
  assert.equal(parsed.lang, 'en');
  assert.equal(parsed.missionId, null);

  // Reject unsafe characters in query param
  assert.equal(sanitizeInstrumentId('<script>alert(1)</script>'), null);
  assert.equal(
    parseInitialUrlParams('?instrument=bad%20id%2F..').instrumentId,
    null
  );
  assert.equal(findInstrumentById('non_existent_id'), null);
});

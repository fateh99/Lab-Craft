/**
 * Reusable Dynamic Per-Test First-Person Lab Bench Configuration.
 * Each test declares its exact `requiredItems` so `LabBenchStage`
 * clears the bench and spawns ONLY the tools needed for that test.
 */

export type LabBenchItemId =
  | 'raw_bottle'
  | 'spatula'
  | 'balance_foil'
  | 'volumetric_flask'
  | 'solvent_bottle'
  | 'ultrasonic_bath'
  | 'filter_paper'
  | 'funnel_beaker'
  | 'syringe_kit'
  | 'hplc_vial'
  | 'hplc_instrument'
  // Future instruments / tests (demonstrating dynamic bench clearing)
  | 'uv_cuvette'
  | 'uv_spectrophotometer'
  | 'burette_stand'
  | 'erlenmeyer_flask';

export type BenchDepthPlane = 'rear' | 'mid' | 'front';

export interface BenchItemPlacement {
  id: LabBenchItemId;
  /** Desktop horizontal anchor on benchtop in % (0..100) */
  xPct: number;
  /** Desktop vertical anchor on benchtop in % (0..100) */
  yPct: number;
  /** Portrait mobile (< 640px) horizontal anchor in % */
  mobileXPct: number;
  /** Portrait mobile (< 640px) vertical anchor in % */
  mobileYPct: number;
  plane: BenchDepthPlane;
}

export interface LabTestBenchPreset {
  testId: string;
  requiredItems: LabBenchItemId[];
  placements: Record<string, BenchItemPlacement>;
}

export const HPLC_REQUIRED_ITEMS: LabBenchItemId[] = [
  'ultrasonic_bath',
  'balance_foil',
  'hplc_instrument',
  'raw_bottle',
  'spatula',
  'solvent_bottle',
  'volumetric_flask',
  'filter_paper',
  'funnel_beaker',
  'syringe_kit',
  'hplc_vial',
];

export const LAB_BENCH_PRESETS: Record<string, LabTestBenchPreset> = {
  generic_hplc: {
    testId: 'generic_hplc',
    requiredItems: HPLC_REQUIRED_ITEMS,
    placements: {
      // Rear equipment row (higher on table, POV perspective)
      ultrasonic_bath: {
        id: 'ultrasonic_bath',
        xPct: 14,
        yPct: 37,
        mobileXPct: 19,
        mobileYPct: 31,
        plane: 'rear',
      },
      balance_foil: {
        id: 'balance_foil',
        xPct: 43,
        yPct: 36,
        mobileXPct: 56,
        mobileYPct: 30,
        plane: 'rear',
      },
      hplc_instrument: {
        id: 'hplc_instrument',
        xPct: 79,
        yPct: 34,
        mobileXPct: 81,
        mobileYPct: 48,
        plane: 'rear',
      },

      // Mid & foreground hands-reach items (generous 3-row POV spacing on mobile)
      raw_bottle: {
        id: 'raw_bottle',
        xPct: 10,
        yPct: 71,
        mobileXPct: 15,
        mobileYPct: 52,
        plane: 'front',
      },
      spatula: {
        id: 'spatula',
        xPct: 21,
        yPct: 79,
        mobileXPct: 16,
        mobileYPct: 73,
        plane: 'front',
      },
      solvent_bottle: {
        id: 'solvent_bottle',
        xPct: 33,
        yPct: 68,
        mobileXPct: 37,
        mobileYPct: 52,
        plane: 'mid',
      },
      volumetric_flask: {
        id: 'volumetric_flask',
        xPct: 47,
        yPct: 70,
        mobileXPct: 56,
        mobileYPct: 54,
        plane: 'front',
      },
      filter_paper: {
        id: 'filter_paper',
        xPct: 59,
        yPct: 81,
        mobileXPct: 38,
        mobileYPct: 79,
        plane: 'front',
      },
      funnel_beaker: {
        id: 'funnel_beaker',
        xPct: 69,
        yPct: 67,
        mobileXPct: 58,
        mobileYPct: 75,
        plane: 'mid',
      },
      syringe_kit: {
        id: 'syringe_kit',
        xPct: 82,
        yPct: 76,
        mobileXPct: 77,
        mobileYPct: 71,
        plane: 'front',
      },
      hplc_vial: {
        id: 'hplc_vial',
        xPct: 93,
        yPct: 73,
        mobileXPct: 91,
        mobileYPct: 83,
        plane: 'front',
      },
    },
  },
  // Example secondary preset proving LabBenchStage dynamically spawns ONLY the active test's tools
  generic_uv_vis: {
    testId: 'generic_uv_vis',
    requiredItems: ['solvent_bottle', 'volumetric_flask', 'uv_cuvette', 'uv_spectrophotometer'],
    placements: {
      solvent_bottle: {
        id: 'solvent_bottle',
        xPct: 18,
        yPct: 68,
        mobileXPct: 20,
        mobileYPct: 66,
        plane: 'front',
      },
      volumetric_flask: {
        id: 'volumetric_flask',
        xPct: 40,
        yPct: 70,
        mobileXPct: 48,
        mobileYPct: 66,
        plane: 'front',
      },
      uv_cuvette: {
        id: 'uv_cuvette',
        xPct: 60,
        yPct: 74,
        mobileXPct: 78,
        mobileYPct: 68,
        plane: 'front',
      },
      uv_spectrophotometer: {
        id: 'uv_spectrophotometer',
        xPct: 78,
        yPct: 38,
        mobileXPct: 50,
        mobileYPct: 28,
        plane: 'rear',
      },
    },
  },
};

export function getBenchPresetForTest(testId: string): LabTestBenchPreset {
  return LAB_BENCH_PRESETS[testId] ?? LAB_BENCH_PRESETS.generic_hplc;
}

export function isItemRequiredForTest(
  testId: string,
  itemId: LabBenchItemId
): boolean {
  const preset = getBenchPresetForTest(testId);
  return preset.requiredItems.includes(itemId);
}

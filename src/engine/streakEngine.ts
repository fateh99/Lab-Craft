import {
  AsepticLog,
  ColonySpeciesAppearance,
  CultureMediumId,
  EvaluationMistake,
  EvaluationResult,
  IncubationParams,
  InoculumSourceId,
  Language,
  MissionDefinition,
  MissionMode,
  OrganismId,
  QuadrantNumber,
  RenderedColony,
  StreakStroke,
  StrokePoint,
} from '../types/lab';
import { localizedFromKey } from '../i18n/translations';
import { MISSIONS } from '../data/missions';
import { LEGACY_MICRO_MISSION_ALIASES } from '../data/microProtocols';
import { INSTRUMENTS_CATALOG } from '../data/instrumentsCatalog';

const ALLOWED_MISSION_IDS = new Set<string>([
  ...MISSIONS.map((m) => m.id),
  ...Object.keys(LEGACY_MICRO_MISSION_ALIASES),
]);
const ALLOWED_INSTRUMENT_IDS = new Set<string>(
  INSTRUMENTS_CATALOG.categories.flatMap((c) => c.instruments.map((i) => i.id))
);
const SAFE_QUERY_ID_RE = /^[a-z0-9_-]{1,80}$/i;

/**
 * Maps normalized Petri dish coordinates (-1..1, -1..1) to Quadrant 1..4.
 * Layout (standard clockwise laboratory orientation):
 *   Q1: Top-Left     (x <= 0, y <= 0)
 *   Q2: Top-Right    (x > 0,  y <= 0)
 *   Q3: Bottom-Right (x > 0,  y > 0)
 *   Q4: Bottom-Left  (x <= 0, y > 0)
 */
export function getQuadrantFromPoint(x: number, y: number): QuadrantNumber {
  if (x <= 0 && y <= 0) return 1;
  if (x > 0 && y <= 0) return 2;
  if (x > 0 && y > 0) return 3;
  return 4;
}

/** Returns true if normalized (x, y) is within the usable agar circle. */
export function isInsideDish(x: number, y: number, margin = 0.92): boolean {
  return x * x + y * y <= margin * margin;
}

/** Returns true for yeast or filamentous fungal organisms. */
export function isFungalOrganism(organism: OrganismId): boolean {
  return organism === 'candida-yeast' || organism === 'aspergillus-mold';
}

/**
 * Detects erratic high-velocity zigzagging / sharp reversals indicative of agar gouging.
 */
export function detectAgarGouging(points: StrokePoint[]): boolean {
  if (points.length < 7) return false;

  let sharpSpikes = 0;
  let highSpeedSegments = 0;

  for (let i = 2; i < points.length; i++) {
    const p0 = points[i - 2];
    const p1 = points[i - 1];
    const p2 = points[i];

    const v1x = p1.x - p0.x;
    const v1y = p1.y - p0.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;

    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    const dt = Math.max(1, p2.t - p1.t);
    const speed = len2 / dt; // normalized units per ms

    if (speed > 0.018 && len2 > 0.06) {
      highSpeedSegments++;
    }

    if (len1 > 0.015 && len2 > 0.015) {
      const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);
      // Sudden harsh reversal (> ~155 deg) at high velocity
      if (dot < -0.9 && speed > 0.008) {
        sharpSpikes++;
      }
    }
  }

  return sharpSpikes >= 4 || highSpeedSegments >= 8;
}

/**
 * Calculates the starting microbial load (0..1) for a quadrant stroke
 * based on whether the loop was properly re-sterilized between quadrants.
 */
export function computeQuadrantBacterialLoad(
  quadrant: QuadrantNumber,
  sterilizedBetweenQuadrants: Record<QuadrantNumber, boolean>,
  inoculumPicked: boolean
): number {
  if (!inoculumPicked) return 0;
  if (quadrant === 1) return 1.0;

  let load = 1.0;
  for (let q = 2; q <= quadrant; q++) {
    const qKey = q as QuadrantNumber;
    if (sterilizedBetweenQuadrants[qKey]) {
      load *= 0.44;
    } else {
      load *= 0.9;
    }
  }
  return Number(Math.max(0.06, Math.min(1, load)).toFixed(3));
}

export interface BiochemicalGrowthProfile {
  canGrow: boolean;
  isDifferentialSuccess: boolean;
  inhibitedReason?: 'high-salt' | 'bile-salts' | 'acidic-ph' | 'cetrimide';
  nonDifferentialNote?: boolean;
  species: ColonySpeciesAppearance[];
}

/**
 * Scientifically accurate organism x culture medium interaction matrix
 * covering bacteria (TSA, MSA, MacConkey) and yeasts/fungi (SDA).
 */
export function getBiochemicalGrowthProfile(
  organism: OrganismId,
  medium: CultureMediumId
): BiochemicalGrowthProfile {
  // Fungal & Yeast Organisms (SDA optimal)
  if (organism === 'aspergillus-mold') {
    if (medium === 'sda') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'aspergillus-sda',
            speciesName: localizedFromKey('species.aspergillusSda'),
            fillColor: '#1E293B',
            strokeColor: '#0F172A',
            highlightColor: '#F8FAFC',
            haloColor: 'rgba(248, 250, 252, 0.92)',
            haloRadiusFactor: 2.05,
            morphology: 'mold-fuzzy',
            sizeMin: 0.024,
            sizeMax: 0.044,
          },
        ],
      };
    }
    if (medium === 'tsa') {
      return {
        canGrow: true,
        isDifferentialSuccess: false,
        nonDifferentialNote: true,
        species: [
          {
            id: 'aspergillus-tsa-weak',
            speciesName: localizedFromKey('species.fungusBacteriaMedium'),
            fillColor: '#84A58D',
            strokeColor: '#5B7C65',
            highlightColor: '#F8FAFC',
            haloColor: 'rgba(241, 245, 249, 0.65)',
            haloRadiusFactor: 1.55,
            morphology: 'mold-fuzzy',
            sizeMin: 0.015,
            sizeMax: 0.025,
          },
        ],
      };
    }
    return {
      canGrow: false,
      isDifferentialSuccess: false,
      inhibitedReason:
        medium === 'msa'
          ? 'high-salt'
          : medium === 'cetrimide'
            ? 'cetrimide'
            : 'bile-salts',
      species: [],
    };
  }

  if (organism === 'candida-yeast') {
    if (medium === 'sda') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'candida-sda',
            speciesName: localizedFromKey('species.candidaSda'),
            fillColor: '#FFFBEB',
            strokeColor: '#D6C79C',
            highlightColor: '#FFFFFF',
            morphology: 'yeast-creamy',
            sizeMin: 0.02,
            sizeMax: 0.036,
          },
        ],
      };
    }
    if (medium === 'tsa') {
      return {
        canGrow: true,
        isDifferentialSuccess: false,
        nonDifferentialNote: true,
        species: [
          {
            id: 'candida-tsa-weak',
            speciesName: localizedFromKey('species.fungusBacteriaMedium'),
            fillColor: '#F8F4E6',
            strokeColor: '#D4CBB3',
            highlightColor: '#FFFFFF',
            morphology: 'yeast-creamy',
            sizeMin: 0.013,
            sizeMax: 0.022,
          },
        ],
      };
    }
    return {
      canGrow: false,
      isDifferentialSuccess: false,
      inhibitedReason:
        medium === 'msa'
          ? 'high-salt'
          : medium === 'cetrimide'
            ? 'cetrimide'
            : 'bile-salts',
      species: [],
    };
  }

  // Bacterial organisms plated on acidic SDA (pH 5.6) are suppressed
  if (medium === 'sda') {
    return {
      canGrow: false,
      isDifferentialSuccess: false,
      inhibitedReason: 'acidic-ph',
      species: [],
    };
  }

  if (organism === 'bacillus-pure') {
    if (medium === 'tsa') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'bacillus-pure',
            speciesName: localizedFromKey('species.bacillusPure'),
            fillColor: '#FAF6E8',
            strokeColor: '#D6C8A5',
            highlightColor: '#FFFFFF',
            morphology: 'bacterial',
            sizeMin: 0.017,
            sizeMax: 0.032,
          },
        ],
      };
    }
    if (medium === 'msa') {
      return {
        canGrow: false,
        isDifferentialSuccess: false,
        inhibitedReason: 'high-salt',
        species: [],
      };
    }
    if (medium === 'cetrimide') {
      return {
        canGrow: false,
        isDifferentialSuccess: false,
        inhibitedReason: 'cetrimide',
        species: [],
      };
    }
    return {
      canGrow: false,
      isDifferentialSuccess: false,
      inhibitedReason: 'bile-salts',
      species: [],
    };
  }

  if (organism === 'staph-aureus-mixed') {
    if (medium === 'msa') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'staph-aureus-msa',
            speciesName: localizedFromKey('species.staphAureusMsa'),
            fillColor: '#F59E0B',
            strokeColor: '#B45309',
            highlightColor: '#FEF3C7',
            haloColor: 'rgba(253, 224, 71, 0.72)',
            haloRadiusFactor: 3.1,
            morphology: 'bacterial',
            sizeMin: 0.017,
            sizeMax: 0.03,
          },
        ],
      };
    }
    if (medium === 'macconkey' || medium === 'xld') {
      return {
        canGrow: false,
        isDifferentialSuccess: false,
        inhibitedReason: 'bile-salts',
        species: [],
      };
    }
    if (medium === 'cetrimide') {
      return {
        canGrow: false,
        isDifferentialSuccess: false,
        inhibitedReason: 'cetrimide',
        species: [],
      };
    }
    return {
      canGrow: true,
      isDifferentialSuccess: false,
      nonDifferentialNote: true,
      species: [
        {
          id: 'staph-aureus-tsa',
          speciesName: localizedFromKey('species.staphAureusTsa'),
          fillColor: '#F6D67D',
          strokeColor: '#C9A44B',
          highlightColor: '#FFFBEB',
          morphology: 'bacterial',
          sizeMin: 0.016,
          sizeMax: 0.028,
        },
        {
          id: 'mixed-commensal',
          speciesName: localizedFromKey('species.mixedCommensal'),
          fillColor: '#F1F5F9',
          strokeColor: '#CBD5E1',
          highlightColor: '#FFFFFF',
          morphology: 'bacterial',
          sizeMin: 0.014,
          sizeMax: 0.026,
        },
      ],
    };
  }

  if (organism === 'pseudomonas-aeruginosa') {
    if (medium === 'cetrimide') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'pseudomonas-cetrimide',
            speciesName: localizedFromKey('species.pseudomonasCetrimide'),
            fillColor: '#0D9488',
            strokeColor: '#0F766E',
            highlightColor: '#CCFBF1',
            haloColor: 'rgba(20, 184, 166, 0.56)',
            haloRadiusFactor: 3.0,
            morphology: 'bacterial',
            sizeMin: 0.018,
            sizeMax: 0.033,
          },
        ],
      };
    }
    if (medium === 'tsa') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'pseudomonas-tsa',
            speciesName: localizedFromKey('species.pseudomonasTsa'),
            fillColor: '#0D9488',
            strokeColor: '#0F766E',
            highlightColor: '#99F6E4',
            haloColor: 'rgba(20, 184, 166, 0.42)',
            haloRadiusFactor: 2.6,
            morphology: 'bacterial',
            sizeMin: 0.018,
            sizeMax: 0.032,
          },
        ],
      };
    }
    if (medium === 'macconkey') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'pseudomonas-mac',
            speciesName: localizedFromKey('species.pseudomonasMac'),
            fillColor: '#CCFBF1',
            strokeColor: '#5EEAD4',
            highlightColor: '#FFFFFF',
            morphology: 'bacterial',
            sizeMin: 0.016,
            sizeMax: 0.028,
          },
        ],
      };
    }
    if (medium === 'xld') {
      return {
        canGrow: true,
        isDifferentialSuccess: false,
        nonDifferentialNote: true,
        species: [
          {
            id: 'pseudomonas-xld',
            speciesName: localizedFromKey('species.pseudomonasXld'),
            fillColor: '#FB7185',
            strokeColor: '#E11D48',
            highlightColor: '#FFE4E6',
            morphology: 'bacterial',
            sizeMin: 0.015,
            sizeMax: 0.026,
          },
        ],
      };
    }
    return {
      canGrow: false,
      isDifferentialSuccess: false,
      inhibitedReason: 'high-salt',
      species: [],
    };
  }

  if (organism === 'salmonella-enterica') {
    if (medium === 'xld') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'salmonella-xld',
            speciesName: localizedFromKey('species.salmonellaXld'),
            fillColor: '#EF4444',
            strokeColor: '#991B1B',
            highlightColor: '#FCA5A5',
            coreColor: '#0F172A',
            morphology: 'bacterial',
            sizeMin: 0.018,
            sizeMax: 0.032,
          },
        ],
      };
    }
    if (medium === 'macconkey') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'salmonella-mac',
            speciesName: localizedFromKey('species.salmonellaMac'),
            fillColor: '#F1F5F9',
            strokeColor: '#CBD5E1',
            highlightColor: '#FFFFFF',
            morphology: 'bacterial',
            sizeMin: 0.016,
            sizeMax: 0.029,
          },
        ],
      };
    }
    if (medium === 'msa') {
      return {
        canGrow: false,
        isDifferentialSuccess: false,
        inhibitedReason: 'high-salt',
        species: [],
      };
    }
    if (medium === 'cetrimide') {
      return {
        canGrow: false,
        isDifferentialSuccess: false,
        inhibitedReason: 'cetrimide',
        species: [],
      };
    }
    return {
      canGrow: true,
      isDifferentialSuccess: false,
      nonDifferentialNote: true,
      species: [
        {
          id: 'enteric-tsa',
          speciesName: localizedFromKey('species.entericTsa'),
          fillColor: '#F8F4E6',
          strokeColor: '#D4CBB3',
          highlightColor: '#FFFFFF',
          morphology: 'bacterial',
          sizeMin: 0.016,
          sizeMax: 0.029,
        },
      ],
    };
  }

  if (organism === 'ecoli-pure') {
    if (medium === 'macconkey') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'ecoli-mac',
            speciesName: localizedFromKey('species.ecoliMac'),
            fillColor: '#DB2777',
            strokeColor: '#9D174D',
            highlightColor: '#FBCFE8',
            haloColor: 'rgba(236, 72, 153, 0.38)',
            haloRadiusFactor: 2.35,
            morphology: 'bacterial',
            sizeMin: 0.018,
            sizeMax: 0.032,
          },
        ],
      };
    }
    if (medium === 'xld') {
      return {
        canGrow: true,
        isDifferentialSuccess: true,
        species: [
          {
            id: 'ecoli-xld',
            speciesName: localizedFromKey('species.ecoliXld'),
            fillColor: '#EAB308',
            strokeColor: '#A16207',
            highlightColor: '#FEF9C3',
            haloColor: 'rgba(250, 204, 21, 0.5)',
            haloRadiusFactor: 2.45,
            morphology: 'bacterial',
            sizeMin: 0.017,
            sizeMax: 0.031,
          },
        ],
      };
    }
    if (medium === 'msa') {
      return {
        canGrow: false,
        isDifferentialSuccess: false,
        inhibitedReason: 'high-salt',
        species: [],
      };
    }
    if (medium === 'cetrimide') {
      return {
        canGrow: false,
        isDifferentialSuccess: false,
        inhibitedReason: 'cetrimide',
        species: [],
      };
    }
    return {
      canGrow: true,
      isDifferentialSuccess: false,
      nonDifferentialNote: true,
      species: [
        {
          id: 'enteric-tsa',
          speciesName: localizedFromKey('species.entericTsa'),
          fillColor: '#F8F4E6',
          strokeColor: '#D4CBB3',
          highlightColor: '#FFFFFF',
          morphology: 'bacterial',
          sizeMin: 0.016,
          sizeMax: 0.029,
        },
      ],
    };
  }

  // ecoli-salmonella-mixed
  if (medium === 'macconkey') {
    return {
      canGrow: true,
      isDifferentialSuccess: true,
      species: [
        {
          id: 'ecoli-mac',
          speciesName: localizedFromKey('species.ecoliMac'),
          fillColor: '#DB2777',
          strokeColor: '#9D174D',
          highlightColor: '#FBCFE8',
          haloColor: 'rgba(236, 72, 153, 0.35)',
          haloRadiusFactor: 2.35,
          morphology: 'bacterial',
          sizeMin: 0.018,
          sizeMax: 0.032,
        },
        {
          id: 'salmonella-mac',
          speciesName: localizedFromKey('species.salmonellaMac'),
          fillColor: '#F1F5F9',
          strokeColor: '#CBD5E1',
          highlightColor: '#FFFFFF',
          morphology: 'bacterial',
          sizeMin: 0.016,
          sizeMax: 0.029,
        },
      ],
    };
  }

  if (medium === 'xld') {
    return {
      canGrow: true,
      isDifferentialSuccess: true,
      species: [
        {
          id: 'salmonella-xld',
          speciesName: localizedFromKey('species.salmonellaXld'),
          fillColor: '#EF4444',
          strokeColor: '#991B1B',
          highlightColor: '#FCA5A5',
          coreColor: '#0F172A',
          morphology: 'bacterial',
          sizeMin: 0.018,
          sizeMax: 0.032,
        },
        {
          id: 'ecoli-xld',
          speciesName: localizedFromKey('species.ecoliXld'),
          fillColor: '#EAB308',
          strokeColor: '#A16207',
          highlightColor: '#FEF9C3',
          haloColor: 'rgba(250, 204, 21, 0.48)',
          haloRadiusFactor: 2.4,
          morphology: 'bacterial',
          sizeMin: 0.017,
          sizeMax: 0.03,
        },
      ],
    };
  }

  if (medium === 'msa') {
    return {
      canGrow: false,
      isDifferentialSuccess: false,
      inhibitedReason: 'high-salt',
      species: [],
    };
  }

  if (medium === 'cetrimide') {
    return {
      canGrow: false,
      isDifferentialSuccess: false,
      inhibitedReason: 'cetrimide',
      species: [],
    };
  }

  return {
    canGrow: true,
    isDifferentialSuccess: false,
    nonDifferentialNote: true,
    species: [
      {
        id: 'enteric-tsa',
        speciesName: localizedFromKey('species.entericTsa'),
        fillColor: '#F8F4E6',
        strokeColor: '#D4CBB3',
        highlightColor: '#FFFFFF',
        morphology: 'bacterial',
        sizeMin: 0.016,
        sizeMax: 0.029,
      },
    ],
  };
}

/** Computes organism-specific thermal & duration growth multipliers. */
export function computeIncubationViability(
  organism: OrganismId,
  incubation: IncubationParams
): {
  viable: boolean;
  optimal: boolean;
  growthScale: number;
  densityFactor: number;
} {
  const fungal = isFungalOrganism(organism);

  if (fungal) {
    // Fungi/yeasts: optimal 25–30°C for 72–168h (3–7 days)
    // Lethal / zero growth if >= 40°C or < 15°C or < 24h
    if (
      incubation.temperatureC >= 40 ||
      incubation.temperatureC < 15 ||
      incubation.durationHours < 24
    ) {
      return { viable: false, optimal: false, growthScale: 0, densityFactor: 0 };
    }
    const optimalTemp =
      incubation.temperatureC >= 20 && incubation.temperatureC <= 31;
    const optimalHours =
      organism === 'candida-yeast'
        ? incubation.durationHours >= 48 && incubation.durationHours <= 120
        : incubation.durationHours >= 72 && incubation.durationHours <= 168;

    const tempDiff =
      incubation.temperatureC < 20
        ? 20 - incubation.temperatureC
        : incubation.temperatureC > 30
          ? incubation.temperatureC - 30
          : 0;
    const tempFactor = Math.max(0.28, 1 - tempDiff * 0.08);
    const timeFactor = Math.max(
      0.32,
      Math.min(1.15, incubation.durationHours / 96)
    );
    const growthScale = tempFactor * timeFactor;
    const densityFactor = optimalTemp && optimalHours ? 1 : Math.max(0.35, growthScale);

    return {
      viable: true,
      optimal: optimalTemp && optimalHours,
      growthScale,
      densityFactor,
    };
  }

  // Mesophilic bacteria: optimal ~37°C (30–42°C viable optimal band) for 18–48h
  if (incubation.temperatureC >= 48 || incubation.temperatureC < 15) {
    return { viable: false, optimal: false, growthScale: 0, densityFactor: 0 };
  }

  const optimalTemp =
    incubation.temperatureC >= 30 && incubation.temperatureC <= 42;
  const optimalHours =
    incubation.durationHours >= 18 && incubation.durationHours <= 72;

  const tempDiff = Math.abs(incubation.temperatureC - 37);
  const tempFactor = Math.max(0.28, 1 - tempDiff * 0.048);
  const timeFactor = Math.max(
    0.35,
    Math.min(1.22, incubation.durationHours / 24)
  );
  const growthScale = tempFactor * timeFactor;
  const densityFactor = optimalTemp && optimalHours ? 1 : Math.max(0.45, growthScale);

  return {
    viable: true,
    optimal: optimalTemp && optimalHours,
    growthScale,
    densityFactor,
  };
}

/** Deterministic seeded PRNG (Mulberry32) so colony rendering is repeatable per streak */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates bacterial or fungal colonies procedurally DIRECTLY along the player's drawn XY stroke coordinates.
 */
export function generateColoniesAlongStrokes(
  strokes: StreakStroke[],
  organism: OrganismId,
  medium: CultureMediumId,
  incubation: IncubationParams
): RenderedColony[] {
  const profile = getBiochemicalGrowthProfile(organism, medium);
  if (!profile.canGrow || profile.species.length === 0) return [];

  const viability = computeIncubationViability(organism, incubation);
  if (!viability.viable) return [];

  const { growthScale, densityFactor } = viability;
  const fungal = isFungalOrganism(organism);
  const colonies: RenderedColony[] = [];

  strokes.forEach((stroke, strokeIdx) => {
    if (
      !stroke.hasInoculum ||
      stroke.bacterialLoad <= 0 ||
      stroke.points.length < 2
    ) {
      return;
    }

    const rng = mulberry32((strokeIdx + 1) * 7919 + stroke.quadrant * 104729);
    const load = stroke.bacterialLoad;

    // Mold colonies are physically larger and slightly wider-spaced than bacterial dots
    const spacingMultiplier = fungal ? 1.45 : 1.0;
    const baseSpacing =
      (0.022 + (1 - load) * (1 - load) * 0.11) * spacingMultiplier;
    let distAccum = baseSpacing * 0.4;

    for (let i = 1; i < stroke.points.length; i++) {
      const pA = stroke.points[i - 1];
      const pB = stroke.points[i];
      const segLen = Math.hypot(pB.x - pA.x, pB.y - pA.y);
      if (segLen < 0.0005) continue;

      let walked = 0;
      while (walked + (baseSpacing - distAccum) <= segLen) {
        const step = baseSpacing - distAccum;
        walked += step;
        const frac = walked / segLen;
        const baseX = pA.x + (pB.x - pA.x) * frac;
        const baseY = pA.y + (pB.y - pA.y) * frac;

        const jitterSpread = load > 0.6 ? 0.032 : load > 0.3 ? 0.02 : 0.012;
        const jitterX = (rng() - 0.5) * 2 * jitterSpread;
        const jitterY = (rng() - 0.5) * 2 * jitterSpread;
        const cx = baseX + jitterX;
        const cy = baseY + jitterY;

        if (isInsideDish(cx, cy, 0.9)) {
          const strokeProgress = i / stroke.points.length;
          const baseKeep =
            load < 0.18
              ? Math.max(0.28, 0.85 - strokeProgress * 0.48)
              : load < 0.35
                ? 0.82
                : 0.96;
          const keepProbability = baseKeep * densityFactor;

          if (rng() <= keepProbability) {
            const speciesIndex =
              profile.species.length > 1
                ? rng() < 0.58
                  ? 0
                  : 1
                : 0;
            const appearance = profile.species[speciesIndex];

            const crowdingSizeFactor =
              load < 0.22 ? 1.12 : load < 0.45 ? 0.95 : 0.82;
            const rawRadius =
              appearance.sizeMin +
              rng() * (appearance.sizeMax - appearance.sizeMin);
            const radius =
              rawRadius *
              crowdingSizeFactor *
              Math.max(0.42, Math.min(1.15, growthScale + 0.12));

            colonies.push({
              x: cx,
              y: cy,
              radius,
              quadrant: stroke.quadrant,
              isolated: false,
              speciesIndex,
              appearance,
              opacity: Math.min(1, 0.58 + growthScale * 0.42),
            });
          }
        }

        distAccum = 0;
      }

      distAccum += segLen - walked;
    }
  });

  // Spatial nearest-neighbor isolation check
  for (let i = 0; i < colonies.length; i++) {
    const c = colonies[i];
    let nearestDist = Infinity;
    for (let j = 0; j < colonies.length; j++) {
      if (i === j) continue;
      const other = colonies[j];
      const d =
        Math.hypot(c.x - other.x, c.y - other.y) - (c.radius + other.radius);
      if (d < nearestDist) nearestDist = d;
    }
    c.isolated = nearestDist >= 0.011;
  }

  return colonies;
}

/**
 * Evaluates a completed lab run into accuracy metrics, pass/fail status,
 * procedural colonies, real-lab mistake report, and bilingual diagnostic feedback.
 */
export function evaluateMissionRun(params: {
  mission: MissionDefinition;
  selectedSource: InoculumSourceId;
  selectedMedium: CultureMediumId;
  strokes: StreakStroke[];
  asepticLog: AsepticLog;
  incubation: IncubationParams;
  mode?: MissionMode;
  organismOverride?: OrganismId;
  expectedMediumOverride?: CultureMediumId;
}): EvaluationResult {
  const {
    mission,
    selectedSource,
    selectedMedium,
    strokes,
    asepticLog,
    incubation,
  } = params;

  const mode: MissionMode = params.mode ?? mission.mode ?? 'guided';
  const passScore = mission.passScore ?? 70;
  const organism: OrganismId =
    params.organismOverride ?? mission.organism ?? 'bacillus-pure';
  const fungal =
    isFungalOrganism(organism) ||
    (!params.organismOverride && mission.organismType === 'fungus');
  const expectedMedium =
    params.expectedMediumOverride ??
    mission.expectedMedium ??
    (fungal ? 'sda' : 'tsa');
  const expectedSource =
    mission.source ?? mission.expectedSource ?? 'tsb-broth';
  const optimalTempC = fungal
    ? (mission.incubation?.tempC ?? mission.optimalTempC ?? 23)
    : (mission.incubation?.tempC ?? mission.optimalTempC ?? 33);
  const optimalHours = fungal
    ? (mission.incubation?.hours ?? mission.optimalHours ?? (organism === 'candida-yeast' ? 60 : 120))
    : (mission.incubation?.hours ?? mission.optimalHours ?? 24);

  const profile = getBiochemicalGrowthProfile(organism, selectedMedium);
  const viability = computeIncubationViability(organism, incubation);
  const colonies = generateColoniesAlongStrokes(
    strokes,
    organism,
    selectedMedium,
    incubation
  );

  const isolatedColonies = colonies.filter((c) => c.isolated);
  const q4IsolatedCount = isolatedColonies.filter((c) => c.quadrant === 4).length;
  const q3OrQ4IsolatedCount = isolatedColonies.filter(
    (c) => c.quadrant === 3 || c.quadrant === 4
  ).length;

  const streakedQuadrants = new Set<QuadrantNumber>(
    strokes.filter((s) => s.points.length >= 2).map((s) => s.quadrant)
  );
  const quadrantsCount = streakedQuadrants.size;

  const requiredReSterilizations = [2, 3, 4].filter((q) =>
    streakedQuadrants.has(q as QuadrantNumber)
  );
  const performedReSterilizations = requiredReSterilizations.filter(
    (q) => asepticLog.sterilizedBetweenQuadrants[q as QuadrantNumber]
  );
  const missedReSterilizations =
    requiredReSterilizations.length - performedReSterilizations.length;

  // Build structured real-lab mistake report
  const mistakes: EvaluationMistake[] = [];
  const pushMistake = (
    code: string,
    severity: EvaluationMistake['severity'],
    penalty: number,
    keyPrefix: string,
    vars?: Record<string, string | number>
  ) => {
    mistakes.push({
      code,
      severity,
      penalty,
      title: localizedFromKey(`mistakes.${keyPrefix}Title` as never, vars),
      whyItMatters: localizedFromKey(`mistakes.${keyPrefix}Why` as never, vars),
      correctStep: localizedFromKey(`mistakes.${keyPrefix}Fix` as never, vars),
    });
  };

  if (asepticLog.unsterileDips > 0) {
    pushMistake('unsterileStart', 'critical', 15, 'unsterileStart');
  }
  if (asepticLog.sizzleIncidents > 0) {
    pushMistake('hotLoopSizzle', 'critical', 15, 'hotLoopSizzle');
  }
  if (missedReSterilizations > 0) {
    pushMistake('missedReFlame', 'major', missedReSterilizations * 15, 'missedReFlame', {
      count: missedReSterilizations,
    });
  }
  if (
    (selectedSource === 'tsb-broth' || selectedSource === 'slant-agar') &&
    asepticLog.tubeNeckFlamedBefore === false &&
    asepticLog.tubeNeckFlamedAfter === false &&
    !asepticLog.tubeFlamedProperly
  ) {
    pushMistake('missedTubeNeckFlame', 'major', 10, 'missedTubeNeckFlame');
  }
  if (
    (selectedSource === 'tsb-broth' || selectedSource === 'slant-agar') &&
    asepticLog.tubeRecapped === false
  ) {
    pushMistake('tubeLeftUncapped', 'minor', 6, 'tubeLeftUncapped');
  }
  if (asepticLog.masterLidContaminated === true) {
    pushMistake('masterLidOnBench', 'critical', 18, 'masterLidOnBench');
  }
  if (asepticLog.targetLidClosed === false) {
    pushMistake('targetLidOpen', 'minor', 6, 'targetLidOpen');
  }
  if (!incubation.inverted || asepticLog.plateInvertedBeforeIncubation === false) {
    pushMistake('uprightIncubation', 'minor', 8, 'uprightIncubation');
  }
  if (selectedSource === 'clinical-swab' && !asepticLog.swabDisposedProperly) {
    pushMistake('swabNotDisposed', 'major', 12, 'swabNotDisposed');
  }
  if (asepticLog.finalLoopSterilized === false) {
    pushMistake('missedFinalLoopFlame', 'minor', 6, 'missedFinalLoopFlame');
  }
  if (asepticLog.disinfectedBench === false) {
    pushMistake('missedBenchDisinfect', 'minor', 5, 'missedBenchDisinfect');
  }
  if (selectedMedium !== expectedMedium) {
    pushMistake('wrongMedium', 'critical', 30, 'wrongMedium', {
      expected: expectedMedium.toUpperCase(),
    });
  }
  if (!viability.optimal) {
    pushMistake(
      'wrongIncubation',
      viability.viable ? 'major' : 'critical',
      viability.viable ? 15 : 30,
      'wrongIncubation',
      { temp: optimalTempC, hours: optimalHours }
    );
  }
  if (asepticLog.gougeCount > 0) {
    pushMistake('agarGouged', 'minor', 8, 'agarGouged');
  }

  // 1. Media & Conditions Score (0..100)
  let mediaScore = 100;
  if (selectedMedium !== expectedMedium) {
    mediaScore -= profile.canGrow ? 45 : 70;
  }
  if (selectedSource !== expectedSource) {
    mediaScore -= 12;
  }
  if (!viability.viable) {
    mediaScore -= 45;
  } else if (!viability.optimal) {
    const tempDiff = Math.abs(incubation.temperatureC - optimalTempC);
    mediaScore -= Math.min(30, Math.max(12, tempDiff * 3));
  }
  if (!incubation.inverted) {
    mediaScore -= 10;
  }
  mediaScore = Math.max(0, Math.min(100, Math.round(mediaScore)));

  // 2. Aseptic Technique Score (0..100)
  let asepticScore = 100;
  asepticScore -= missedReSterilizations * 20;
  asepticScore -= asepticLog.sizzleIncidents * 15;
  asepticScore -= asepticLog.unsterileDips * 15;
  asepticScore -= asepticLog.gougeCount * 8;
  if (asepticLog.masterLidContaminated === true) {
    asepticScore -= 18;
  }
  if (selectedSource === 'clinical-swab' && !asepticLog.swabDisposedProperly) {
    asepticScore -= 14;
  }
  if (
    (selectedSource === 'tsb-broth' || selectedSource === 'slant-agar') &&
    asepticLog.tubeNeckFlamedBefore === false &&
    asepticLog.tubeNeckFlamedAfter === false &&
    !asepticLog.tubeFlamedProperly
  ) {
    asepticScore -= 8;
  }
  if (asepticLog.tubeRecapped === false) {
    asepticScore -= 4;
  }
  if (asepticLog.finalLoopSterilized === false) {
    asepticScore -= 5;
  }
  if (asepticLog.disinfectedBench === false) {
    asepticScore -= 4;
  }
  if (!asepticLog.inoculumPicked) {
    asepticScore -= 30;
  }
  asepticScore = Math.max(0, Math.min(100, Math.round(asepticScore)));

  // 3. Dilution Gradient Score (0..100)
  let dilutionScore = 0;
  if (quadrantsCount >= 4) dilutionScore += 35;
  else dilutionScore += quadrantsCount * 8;

  if (requiredReSterilizations.length > 0) {
    const sterileRatio =
      performedReSterilizations.length / requiredReSterilizations.length;
    dilutionScore += Math.round(sterileRatio * 35);
  }

  if (q4IsolatedCount >= 3) {
    dilutionScore += 30;
  } else if (q3OrQ4IsolatedCount >= 2) {
    dilutionScore += 20;
  } else if (isolatedColonies.length >= 1) {
    dilutionScore += 10;
  }
  if (asepticLog.gougeCount > 0) {
    dilutionScore -= Math.min(20, asepticLog.gougeCount * 7);
  }
  dilutionScore = Math.max(0, Math.min(100, Math.round(dilutionScore)));

  const overallScore = Math.round(
    asepticScore * 0.4 + dilutionScore * 0.35 + mediaScore * 0.25
  );

  // Determine exact scientific outcome
  let outcomeCode: EvaluationResult['outcomeCode'] = 'success-isolated';
  let scientificPass = false;

  if (!viability.viable || (fungal && !viability.optimal && colonies.length < 4)) {
    outcomeCode = 'fail-wrong-temp';
  } else if (!asepticLog.inoculumPicked) {
    outcomeCode =
      asepticLog.sizzleIncidents > 0 ? 'fail-incinerated' : 'fail-no-inoculum';
  } else if (!profile.canGrow) {
    outcomeCode = 'fail-inhibited-medium';
  } else if (quadrantsCount < 3) {
    outcomeCode = 'fail-incomplete-quadrants';
  } else if (
    missedReSterilizations >= 2 ||
    (colonies.length > 15 && q3OrQ4IsolatedCount < 2)
  ) {
    outcomeCode = 'fail-overcrowded';
  } else if (!profile.isDifferentialSuccess) {
    outcomeCode = 'fail-non-differential-medium';
  } else if (q3OrQ4IsolatedCount >= 2 && colonies.length > 0) {
    outcomeCode = 'success-isolated';
    scientificPass = true;
  } else {
    outcomeCode = 'fail-overcrowded';
  }

  const passed =
    scientificPass &&
    (mode === 'exam' ? overallScore >= passScore : overallScore >= Math.min(passScore, 60));

  // Construct bilingual diagnostic headline & explanation
  let headline: EvaluationResult['headline'];
  let diagnosis: EvaluationResult['diagnosis'];

  switch (outcomeCode) {
    case 'success-isolated':
      headline = localizedFromKey('evaluation.successHeadline');
      diagnosis = fungal
        ? localizedFromKey('evaluation.successDiagnosisFungus')
        : selectedMedium === 'xld'
          ? localizedFromKey('evaluation.successDiagnosisXld')
          : selectedMedium === 'cetrimide'
            ? localizedFromKey('evaluation.successDiagnosisCetrimide')
            : selectedMedium === 'msa' || organism === 'staph-aureus-mixed'
              ? localizedFromKey('evaluation.successDiagnosisMsa')
              : selectedMedium === 'macconkey' ||
                  organism === 'ecoli-salmonella-mixed'
                ? localizedFromKey('evaluation.successDiagnosisMac')
                : localizedFromKey('evaluation.successDiagnosisTsa');
      break;

    case 'fail-inhibited-medium':
      headline = localizedFromKey('evaluation.inhibitedHeadline');
      diagnosis =
        profile.inhibitedReason === 'high-salt'
          ? localizedFromKey('evaluation.inhibitedHighSalt')
          : profile.inhibitedReason === 'cetrimide'
            ? localizedFromKey('evaluation.inhibitedCetrimide')
            : profile.inhibitedReason === 'acidic-ph'
              ? localizedFromKey('evaluation.inhibitedAcidicPh')
              : localizedFromKey('evaluation.inhibitedBileSalts');
      break;

    case 'fail-non-differential-medium':
      headline = localizedFromKey('evaluation.nonDiffHeadline');
      diagnosis = localizedFromKey('evaluation.nonDiffDiagnosis');
      break;

    case 'fail-incinerated':
      headline = localizedFromKey('evaluation.incineratedHeadline');
      diagnosis = localizedFromKey('evaluation.incineratedDiagnosis');
      break;

    case 'fail-no-inoculum':
      headline = localizedFromKey('evaluation.noInoculumHeadline');
      diagnosis = localizedFromKey('evaluation.noInoculumDiagnosis');
      break;

    case 'fail-wrong-temp':
      headline = localizedFromKey('evaluation.wrongTempHeadline');
      diagnosis = fungal
        ? localizedFromKey('evaluation.wrongTempFungusDiagnosis', {
            temp: incubation.temperatureC,
            hours: incubation.durationHours,
          })
        : localizedFromKey('evaluation.wrongTempDiagnosis', {
            temp: incubation.temperatureC,
            hours: incubation.durationHours,
          });
      break;

    case 'fail-incomplete-quadrants':
      headline = localizedFromKey('evaluation.incompleteHeadline');
      diagnosis = localizedFromKey('evaluation.incompleteDiagnosis');
      break;

    case 'fail-overcrowded':
    default:
      headline = localizedFromKey('evaluation.overcrowdedHeadline');
      diagnosis = localizedFromKey('evaluation.overcrowdedDiagnosis');
      break;
  }

  // Build itemized checklist feedback
  const feedbackItems: EvaluationResult['feedbackItems'] = [];
  if (selectedMedium === expectedMedium) {
    feedbackItems.push({
      type: 'success',
      text: localizedFromKey('evaluation.fbMediumCorrect'),
    });
  } else {
    feedbackItems.push({
      type: 'error',
      text: localizedFromKey('evaluation.fbMediumWrong', {
        selected: selectedMedium.toUpperCase(),
        expected: expectedMedium.toUpperCase(),
      }),
    });
  }

  if (missedReSterilizations === 0 && quadrantsCount >= 4) {
    feedbackItems.push({
      type: 'success',
      text: localizedFromKey('evaluation.fbSterileAll'),
    });
  } else if (missedReSterilizations > 0) {
    feedbackItems.push({
      type: 'error',
      text: localizedFromKey('evaluation.fbSterileMissed', {
        count: missedReSterilizations,
      }),
    });
  }

  if (asepticLog.sizzleIncidents > 0) {
    feedbackItems.push({
      type: 'warning',
      text: localizedFromKey('evaluation.fbSizzleCount', {
        count: asepticLog.sizzleIncidents,
      }),
    });
  }

  if (asepticLog.gougeCount > 0) {
    feedbackItems.push({
      type: 'warning',
      text: localizedFromKey('evaluation.fbGouging'),
    });
  }

  if (selectedSource === 'clinical-swab') {
    feedbackItems.push(
      asepticLog.swabDisposedProperly
        ? {
            type: 'success',
            text: localizedFromKey('evaluation.fbSwabDisposed'),
          }
        : {
            type: 'warning',
            text: localizedFromKey('evaluation.fbSwabNotDisposed'),
          }
    );
  }

  if (!incubation.inverted) {
    feedbackItems.push({
      type: 'warning',
      text: localizedFromKey('evaluation.fbNotInverted'),
    });
  }

  const xpEarned = passed
    ? mission.xpReward
    : Math.round(mission.xpReward * 0.25);

  return {
    passed,
    mode,
    passScore,
    overallScore,
    asepticScore,
    dilutionScore,
    mediaScore,
    isolatedColonyCount: isolatedColonies.length,
    totalColonyCount: colonies.length,
    colonies,
    outcomeCode,
    headline,
    diagnosis,
    mistakes,
    feedbackItems,
    xpEarned,
  };
}

/**
 * Parses deep-link URL query parameters for seamless integration with QC Lab Guide.
 * Example: ?mission=micro-streak-msa&lang=en&mode=exam&skip_ppe=1
 * Or instrument deep-link: ?instrument=generic_hplc&lang=ar
 */
export function parseInitialUrlParams(search: string): {
  missionId: string | null;
  instrumentId: string | null;
  lang: Language | null;
  mode: MissionMode | null;
  autostart: boolean;
  skipPpe: boolean;
} {
  const params = new URLSearchParams(search);
  const rawMission = params.get('mission')?.trim() ?? null;
  const missionId =
    rawMission &&
    SAFE_QUERY_ID_RE.test(rawMission) &&
    ALLOWED_MISSION_IDS.has(rawMission)
      ? rawMission
      : null;

  const rawInstrument = params.get('instrument')?.trim() ?? null;
  const instrumentId =
    rawInstrument &&
    SAFE_QUERY_ID_RE.test(rawInstrument) &&
    ALLOWED_INSTRUMENT_IDS.has(rawInstrument)
      ? rawInstrument
      : null;

  const rawLang = params.get('lang');
  const lang: Language | null =
    rawLang === 'en' || rawLang === 'ar' ? rawLang : null;
  const rawMode = params.get('mode');
  const mode: MissionMode | null =
    rawMode === 'guided' || rawMode === 'exam' ? rawMode : null;
  const autostart = params.get('autostart') === '1';
  const skipPpe = params.get('skip_ppe') === '1';

  return { missionId, instrumentId, lang, mode, autostart, skipPpe };
}

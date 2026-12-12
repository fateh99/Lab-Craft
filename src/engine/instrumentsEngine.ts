import {
  INSTRUMENTS_CATALOG,
  INSTRUMENT_SIMULATOR_MISSION_MAP,
  InstrumentCategoryId,
  InstrumentCategoryRecord,
  InstrumentStatus,
  PLAYABLE_INSTRUMENT_IDS,
  RawInstrumentRecord,
} from '../data/instrumentsCatalog';

export interface ResolvedInstrumentItem extends RawInstrumentRecord {
  category_id: InstrumentCategoryId;
  category_name_en: string;
  category_name_ar: string;
  /** Additional categories where this exact instrument ID also appears */
  allCategoryIds: InstrumentCategoryId[];
  status: InstrumentStatus;
  /** Optional LabCraft mission ID when a live interactive bench simulator exists */
  linkedMissionId: string | null;
}

export interface InstrumentAccessState {
  status: InstrumentStatus;
  canLaunchSimulator: boolean;
  unlockedByAdmin: boolean;
}

const INSTRUMENT_ID_PATTERN = /^[a-z0-9_-]{1,80}$/i;

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

/**
 * Validates and normalizes an `?instrument=<id>` URL parameter safely.
 */
export function sanitizeInstrumentId(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!INSTRUMENT_ID_PATTERN.test(trimmed)) return null;
  return trimmed;
}

/**
 * Determines whether an instrument ID is marked as playable via PLAYABLE_INSTRUMENT_IDS.
 */
export function getInstrumentStatus(
  instrumentId: string,
  playableIds: readonly string[] = PLAYABLE_INSTRUMENT_IDS
): InstrumentStatus {
  return playableIds.includes(instrumentId) ? 'playable' : 'coming_soon';
}

/**
 * Resolves effective instrument launch / preview privileges respecting Admin Mode.
 */
export function resolveInstrumentAccess(
  instrument: Pick<ResolvedInstrumentItem, 'id' | 'status' | 'linkedMissionId'>,
  adminUnlockedView: boolean
): InstrumentAccessState {
  if (instrument.status === 'playable') {
    return {
      status: 'playable',
      canLaunchSimulator: Boolean(instrument.linkedMissionId),
      unlockedByAdmin: false,
    };
  }

  return {
    status: 'coming_soon',
    canLaunchSimulator: Boolean(adminUnlockedView && instrument.linkedMissionId),
    unlockedByAdmin: adminUnlockedView,
  };
}

/**
 * Builds a category-membership lookup map for every instrument ID across all labs.
 */
function buildCategoryMembershipMap(
  categories: readonly InstrumentCategoryRecord[]
): Map<string, InstrumentCategoryId[]> {
  const map = new Map<string, InstrumentCategoryId[]>();
  for (const category of categories) {
    for (const inst of category.instruments) {
      const existing = map.get(inst.id);
      if (!existing) {
        map.set(inst.id, [category.category_id]);
      } else if (!existing.includes(category.category_id)) {
        existing.push(category.category_id);
      }
    }
  }
  return map;
}

/**
 * Returns exact instrument counts for 'all' (unique instruments) and each lab category.
 */
export function getInstrumentCategoryCounts(
  categories: readonly InstrumentCategoryRecord[] = INSTRUMENTS_CATALOG.categories
): Record<InstrumentCategoryId | 'all', number> {
  const uniqueIds = new Set<string>();
  const counts: Record<InstrumentCategoryId | 'all', number> = {
    all: 0,
    chemical_lab: 0,
    physical_lab: 0,
    medical_lab: 0,
    microbiology_lab: 0,
  };

  for (const cat of categories) {
    counts[cat.category_id] = cat.instruments.length;
    for (const inst of cat.instruments) {
      uniqueIds.add(inst.id);
    }
  }

  counts.all = uniqueIds.size;
  return counts;
}

/**
 * Filters the QC Lab Guide instruments catalog by sub-category and real-time bilingual search
 * across name_ar, name_en, short_function, and exact instrument id.
 * - Specific category tab: returns every verbatim instrument in that category with its exact category function.
 * - 'all' tab: deduplicates shared instruments by exact id while preserving full category membership.
 */
export function filterInstrumentsCatalog(
  options: {
    categoryId: InstrumentCategoryId | 'all';
    query: string;
    playableIds?: readonly string[];
  },
  categories: readonly InstrumentCategoryRecord[] = INSTRUMENTS_CATALOG.categories
): ResolvedInstrumentItem[] {
  const playableIds = options.playableIds ?? PLAYABLE_INSTRUMENT_IDS;
  const membership = buildCategoryMembershipMap(categories);
  const needle = normalizeSearchText(options.query.trim());

  const list: ResolvedInstrumentItem[] = [];
  const seenInAll = new Set<string>();

  const targetCategories =
    options.categoryId === 'all'
      ? categories
      : categories.filter((c) => c.category_id === options.categoryId);

  for (const cat of targetCategories) {
    for (const inst of cat.instruments) {
      if (options.categoryId === 'all') {
        if (seenInAll.has(inst.id)) continue;
        seenInAll.add(inst.id);
      }

      if (needle) {
        const hay = normalizeSearchText(
          [
            inst.name_ar,
            inst.name_en,
            inst.short_function,
            inst.id,
            cat.category_name_ar,
            cat.category_name_en,
          ].join(' ')
        );
        if (!hay.includes(needle)) continue;
      }

      list.push({
        ...inst,
        category_id: cat.category_id,
        category_name_en: cat.category_name_en,
        category_name_ar: cat.category_name_ar,
        allCategoryIds: membership.get(inst.id) ?? [cat.category_id],
        status: getInstrumentStatus(inst.id, playableIds),
        linkedMissionId: INSTRUMENT_SIMULATOR_MISSION_MAP[inst.id] ?? null,
      });
    }
  }

  // Float playable instruments to top when browsing without losing deterministic order
  return list.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === 'playable' ? -1 : 1;
    }
    return 0;
  });
}

/**
 * Exact ID lookup for QC Lab Guide deep-linking (?instrument=<id>).
 */
export function findInstrumentById(
  instrumentId: string | null,
  playableIds: readonly string[] = PLAYABLE_INSTRUMENT_IDS,
  categories: readonly InstrumentCategoryRecord[] = INSTRUMENTS_CATALOG.categories
): ResolvedInstrumentItem | null {
  const cleanId = sanitizeInstrumentId(instrumentId);
  if (!cleanId) return null;

  const membership = buildCategoryMembershipMap(categories);
  for (const cat of categories) {
    const match = cat.instruments.find((inst) => inst.id === cleanId);
    if (match) {
      return {
        ...match,
        category_id: cat.category_id,
        category_name_en: cat.category_name_en,
        category_name_ar: cat.category_name_ar,
        allCategoryIds: membership.get(match.id) ?? [cat.category_id],
        status: getInstrumentStatus(match.id, playableIds),
        linkedMissionId: INSTRUMENT_SIMULATOR_MISSION_MAP[match.id] ?? null,
      };
    }
  }

  return null;
}

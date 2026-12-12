import { useEffect, useMemo, useState } from 'react';
import {
  Dna,
  Eye,
  FlaskConical,
  Gauge,
  Layers,
  Microscope,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  INSTRUMENTS_CATALOG,
  InstrumentCategoryId,
} from '../data/instrumentsCatalog';
import {
  ResolvedInstrumentItem,
  filterInstrumentsCatalog,
  findInstrumentById,
  getInstrumentCategoryCounts,
  resolveInstrumentAccess,
} from '../engine/instrumentsEngine';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import {
  INSTRUMENT_CATEGORY_THEME,
  InstrumentPreviewModal,
} from './InstrumentPreviewModal';

interface InstrumentsCatalogViewProps {
  adminUnlockedView: boolean;
  initialDeepLinkInstrumentId: string | null;
  onConsumeDeepLink: () => void;
  onOpenSafetyBriefing: () => void;
  onReplayIntro: () => void;
  onLaunchLinkedMission: (missionId: string) => void;
  onLaunchInstrumentSimulator: (instrumentId: string) => void;
}

type CategoryFilterOption = InstrumentCategoryId | 'all';

export function InstrumentsCatalogView({
  adminUnlockedView,
  initialDeepLinkInstrumentId,
  onConsumeDeepLink,
  onOpenSafetyBriefing,
  onReplayIntro,
  onLaunchLinkedMission,
  onLaunchInstrumentSimulator,
}: InstrumentsCatalogViewProps) {
  const { lang, t } = useI18n();
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilterOption>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewInstrument, setPreviewInstrument] =
    useState<ResolvedInstrumentItem | null>(null);
  const [openedFromDeepLink, setOpenedFromDeepLink] = useState(false);

  const counts = useMemo(
    () => getInstrumentCategoryCounts(INSTRUMENTS_CATALOG.categories),
    []
  );

  // Handle ?instrument=<id> deep-link from QC Lab Guide on initial mount or param change
  useEffect(() => {
    if (!initialDeepLinkInstrumentId) return;
    const matched = findInstrumentById(initialDeepLinkInstrumentId);
    if (matched) {
      setSelectedCategory(matched.category_id);
      setSearchQuery('');
      if (matched.status === 'playable') {
        onLaunchInstrumentSimulator(matched.id);
      } else {
        setPreviewInstrument(matched);
        setOpenedFromDeepLink(true);
      }
    }
    onConsumeDeepLink();
  }, [
    initialDeepLinkInstrumentId,
    onConsumeDeepLink,
    onLaunchInstrumentSimulator,
  ]);

  const filteredInstruments = useMemo(
    () =>
      filterInstrumentsCatalog({
        categoryId: selectedCategory,
        query: searchQuery,
      }),
    [selectedCategory, searchQuery]
  );

  const filterPills: Array<{
    id: CategoryFilterOption;
    label: string;
    count: number;
    icon: typeof Layers;
    activeClasses: string;
  }> = [
    {
      id: 'all',
      label: t('instrumentsCatalog.pillAll'),
      count: counts.all,
      icon: Layers,
      activeClasses: 'bg-sky-500 border-sky-600 text-white',
    },
    {
      id: 'chemical_lab',
      label: t('instrumentsCatalog.pillChemical'),
      count: counts.chemical_lab,
      icon: FlaskConical,
      activeClasses: INSTRUMENT_CATEGORY_THEME.chemical_lab.pillActiveBg,
    },
    {
      id: 'physical_lab',
      label: t('instrumentsCatalog.pillPhysical'),
      count: counts.physical_lab,
      icon: Gauge,
      activeClasses: INSTRUMENT_CATEGORY_THEME.physical_lab.pillActiveBg,
    },
    {
      id: 'medical_lab',
      label: t('instrumentsCatalog.pillMedical'),
      count: counts.medical_lab,
      icon: Dna,
      activeClasses: INSTRUMENT_CATEGORY_THEME.medical_lab.pillActiveBg,
    },
    {
      id: 'microbiology_lab',
      label: t('instrumentsCatalog.pillMicrobiology'),
      count: counts.microbiology_lab,
      icon: Microscope,
      activeClasses: INSTRUMENT_CATEGORY_THEME.microbiology_lab.pillActiveBg,
    },
  ];

  const hasFilters = selectedCategory !== 'all' || searchQuery.trim().length > 0;

  return (
    <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 overflow-x-clip">
      {/* Compact Catalog Hero Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="max-w-2xl">
          <h1
            data-testid="instruments-catalog-heading"
            className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight"
          >
            {t('instrumentsCatalog.title')}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1.5">
            {t('instrumentsCatalog.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            data-testid="instruments-ppe-btn"
            onClick={() => {
              labAudio.playClick();
              onOpenSafetyBriefing();
            }}
            className="tactile-btn px-3.5 py-2 rounded-xl bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('safety.replaySafetyBtn')}</span>
          </button>

          <button
            type="button"
            data-testid="instruments-replay-intro-btn"
            aria-label={t('welcome.replayIntroAria')}
            onClick={() => {
              labAudio.playClick();
              onReplayIntro();
            }}
            className="tactile-btn px-3 py-2 rounded-xl bg-white border-slate-200 text-slate-600 hover:text-sky-700 hover:border-sky-300 hover:bg-sky-50/70 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-500 shrink-0" aria-hidden="true" />
            <span>{t('welcome.replayIntroBtn')}</span>
          </button>

          <div
            data-testid="instruments-total-badge"
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-sky-500 shrink-0" aria-hidden="true" />
            <span>
              {t('instrumentsCatalog.totalBadge', { count: counts.all })}
            </span>
          </div>
        </div>
      </section>

      {/* Sub-Category Filter Pills + Instant Bilingual Search */}
      <section className="py-5 space-y-3.5">
        <div
          role="tablist"
          aria-label={t('instrumentsCatalog.filterAria')}
          data-testid="instrument-category-pills"
          className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none"
        >
          {filterPills.map((pill) => {
            const Icon = pill.icon;
            const active = selectedCategory === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`instrument-pill-${pill.id}`}
                onClick={() => {
                  labAudio.playClick();
                  setSelectedCategory(pill.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 border-2 border-b-4 inline-flex items-center gap-2 transition-all duration-150 ${
                  active
                    ? pill.activeClasses
                    : 'bg-white border-slate-200 text-slate-700 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{pill.label}</span>
                <span
                  data-testid={`instrument-pill-count-${pill.id}`}
                  className={`px-1.5 py-0.5 rounded-md font-lab-mono text-[11px] font-extrabold tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Instant Bilingual Search Bar */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-2xl">
            <Search
              className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="instruments-search-input"
              maxLength={100}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('instrumentsCatalog.searchPlaceholder')}
              aria-label={t('instrumentsCatalog.searchAria')}
              className="w-full h-11 ps-10 pe-9 rounded-xl bg-white border-2 border-slate-200 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                data-testid="instruments-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label={t('mediaGuide.close')}
                className="absolute top-1/2 -translate-y-1/2 end-3 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <span
            data-testid="instruments-result-count"
            className="text-xs sm:text-sm tabular-nums font-extrabold text-slate-600 whitespace-nowrap shrink-0"
          >
            {t('instrumentsCatalog.showingCount', {
              count: filteredInstruments.length,
            })}
          </span>
        </div>
      </section>

      {/* Tactile Instrument Cards Grid */}
      {filteredInstruments.length === 0 ? (
        <div
          data-testid="instruments-empty-state"
          className="tactile-card p-10 text-center bg-[#F8FAFC] my-4"
        >
          <p className="text-base font-extrabold text-slate-800">
            {t('instrumentsCatalog.emptyTitle')}
          </p>
          <p className="text-sm text-slate-500 mt-1">
            {t('instrumentsCatalog.emptySub')}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                labAudio.playClick();
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="mt-4 tactile-btn px-4 py-2 rounded-xl bg-sky-500 border-sky-600 text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('instrumentsCatalog.resetFiltersBtn')}</span>
            </button>
          )}
        </div>
      ) : (
        <div
          data-testid="instruments-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-10"
        >
          {filteredInstruments.map((instrument) => {
            const theme = INSTRUMENT_CATEGORY_THEME[instrument.category_id];
            const Icon = theme.icon;
            const access = resolveInstrumentAccess(
              instrument,
              adminUnlockedView
            );
            const isPlayable = access.status === 'playable';
            const displayName =
              lang === 'ar' ? instrument.name_ar : instrument.name_en;
            const categoryLabel =
              lang === 'ar'
                ? instrument.category_name_ar
                : instrument.category_name_en;

            return (
              <article
                key={`${instrument.category_id}:${instrument.id}`}
                data-testid={`instrument-card-${instrument.id}`}
                onClick={() => {
                  labAudio.playClick();
                  setOpenedFromDeepLink(false);
                  if (isPlayable) {
                    onLaunchInstrumentSimulator(instrument.id);
                  } else {
                    setPreviewInstrument(instrument);
                  }
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    labAudio.playClick();
                    setOpenedFromDeepLink(false);
                    if (isPlayable) {
                      onLaunchInstrumentSimulator(instrument.id);
                    } else {
                      setPreviewInstrument(instrument);
                    }
                  }
                }}
                className="group cursor-pointer rounded-2xl bg-white border-2 border-slate-200 border-b-4 hover:border-sky-300 hover:-translate-y-0.5 transition-all duration-150 p-4 flex flex-col justify-between gap-3 focus-visible:outline-2 focus-visible:outline-sky-500"
              >
                <div className="space-y-3">
                  {/* Top Row: Category Icon + Tag & Status Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-xl border-2 border-b-4 flex items-center justify-center shrink-0 ${theme.iconBg}`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold truncate ${theme.tagBg} ${theme.tagText}`}
                      >
                        {categoryLabel}
                      </span>
                    </div>

                    {isPlayable ? (
                      <span
                        data-testid={`instrument-status-${instrument.id}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold whitespace-nowrap shrink-0"
                      >
                        <Play
                          className="w-2.5 h-2.5 fill-current"
                          aria-hidden="true"
                        />
                        <span>{t('instrumentsCatalog.statusPlayable')}</span>
                      </span>
                    ) : access.unlockedByAdmin ? (
                      <span
                        data-testid={`instrument-status-${instrument.id}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold whitespace-nowrap shrink-0"
                      >
                        <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {t('instrumentsCatalog.statusAdminPreview')}
                        </span>
                      </span>
                    ) : (
                      <span
                        data-testid={`instrument-status-${instrument.id}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-violet-100 border border-violet-200 text-violet-800 text-[11px] font-extrabold whitespace-nowrap shrink-0"
                      >
                        <span>{t('instrumentsCatalog.statusComingSoon')}</span>
                      </span>
                    )}
                  </div>

                  {/* Localized Instrument Name + Concise Function Summary */}
                  <div>
                    <h2 className="text-[15px] font-extrabold text-slate-900 leading-snug line-clamp-2 group-hover:text-sky-700 transition-colors">
                      {displayName}
                    </h2>
                    <p
                      dir="ltr"
                      className="text-xs text-slate-600 mt-1.5 leading-relaxed line-clamp-2"
                    >
                      {instrument.short_function}
                    </p>
                  </div>
                </div>

                {/* Bottom Row: Subtle Monospace Sync ID + Action Hint */}
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <code
                    dir="ltr"
                    className="text-[10px] font-lab-mono font-semibold text-slate-400 truncate"
                  >
                    {instrument.id}
                  </code>

                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-sky-700 whitespace-nowrap shrink-0">
                    {isPlayable ? (
                      <>
                        <Play
                          className="w-3 h-3 fill-current"
                          aria-hidden="true"
                        />
                        <span>{t('instrumentsCatalog.cardLaunchCta')}</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('instrumentsCatalog.cardPreviewCta')}</span>
                      </>
                    )}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Instrument Preview Modal */}
      <InstrumentPreviewModal
        instrument={previewInstrument}
        adminUnlockedView={adminUnlockedView}
        openedFromDeepLink={openedFromDeepLink}
        onClose={() => {
          setPreviewInstrument(null);
          setOpenedFromDeepLink(false);
        }}
        onLaunchSimulator={onLaunchLinkedMission}
      />
    </main>
  );
}

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FlaskConical,
  Info,
  Lock,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { MISSIONS } from '../data/missions';
import { getLabById } from '../data/labRegistry';
import {
  CatalogSubCategory,
  MissionCategory,
  MissionDefinition,
  MissionMode,
  PlayerProgress,
  SimulationLevel,
} from '../types/lab';
import {
  filterSimulations,
  getVisibleSubCategories,
} from '../engine/labPadEngine';
import { resolveMissionAccess } from '../engine/adminAccess';
import {
  formatLabDuration,
  getDisciplineLabel,
  getLevelLabel,
} from '../i18n/translations';
import { useI18n } from '../i18n/I18nContext';
import { SIMULATION_THUMBNAILS } from '../utils/thumbnails';
import { labAudio } from '../utils/audio';
import { computeEaseOutCount } from '../engine/catalogMotion';
import { useSlidingIndicator } from '../hooks/useSlidingIndicator';
import { SimulationDetailModal } from './SimulationDetailModal';
import {
  DISPLAY_CATEGORY_LABELS,
  JOURNEY_WORKFLOW_STEPS,
  renderCatalogTitle,
} from '../utils/catalogFormat';
import { CATALOG_AI_COVER_DISCLOSURE } from '../data/realityCredits';

export { renderCatalogTitle };

interface MissionDashboardProps {
  activeCategory: MissionCategory;
  progress: PlayerProgress;
  adminUnlockedView: boolean;
  onSelectMission: (mission: MissionDefinition, mode?: MissionMode) => void;
  onOpenSafetyBriefing: () => void;
  onReplayIntro: () => void;
}

const LEVEL_FILTERS: Array<SimulationLevel | 'all'> = [
  'all',
  'beginner',
  'university',
  'professional',
];

export function MissionDashboard({
  activeCategory,
  progress,
  adminUnlockedView,
  onSelectMission,
  onOpenSafetyBriefing,
  onReplayIntro,
}: MissionDashboardProps) {
  const { lang, t, loc } = useI18n();
  const [activeLevel, setActiveLevel] = useState<SimulationLevel | 'all'>(
    'all'
  );
  const [activeSubCategory, setActiveSubCategory] = useState<
    CatalogSubCategory | 'all'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailMission, setDetailMission] = useState<MissionDefinition | null>(
    null
  );
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [displayedXp, setDisplayedXp] = useState<number>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return progress.totalXp;
    }
    return 0;
  });

  const levelIndicator = useSlidingIndicator<SimulationLevel | 'all'>(
    activeLevel,
    [lang]
  );

  // Fast 700ms ease-out XP count-up on mount (or when synced totalXp updates)
  useEffect(() => {
    const target = progress.totalXp;
    if (
      target <= 0 ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    ) {
      setDisplayedXp(target);
      return;
    }

    const durationMs = 700;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const tNorm = Math.min(1, elapsed / durationMs);
      setDisplayedXp(computeEaseOutCount(0, target, tNorm));
      if (tNorm < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [progress.totalXp]);

  // Reset active sub-category pill to 'all' whenever switching top category or level
  useEffect(() => {
    setActiveSubCategory('all');
  }, [activeCategory, activeLevel]);

  const visibleSubCategories = useMemo(
    () => getVisibleSubCategories(MISSIONS, activeCategory, activeLevel),
    [activeCategory, activeLevel]
  );

  const filteredMissions = useMemo(() => {
    const matched = filterSimulations(MISSIONS, {
      category: activeCategory,
      subCategory: activeSubCategory,
      level: activeLevel,
      query: searchQuery,
      lang,
    });
    return [...matched].sort((a, b) => {
      if (a.isFree !== b.isFree) return a.isFree ? -1 : 1;
      return a.order - b.order;
    });
  }, [activeCategory, activeSubCategory, activeLevel, searchQuery, lang]);

  const playableMissions = useMemo(
    () => MISSIONS.filter((m) => m.isFree && !m.comingSoonPreview),
    []
  );
  const completedFreeCount = playableMissions.filter((m) =>
    progress.completedMissionIds.includes(m.id)
  ).length;

  const hasActiveFilters =
    activeSubCategory !== 'all' ||
    activeLevel !== 'all' ||
    searchQuery.trim().length > 0;

  const filterTransitionKey = `${activeCategory}-${activeLevel}-${activeSubCategory}-${searchQuery.trim().toLowerCase()}`;

  return (
    <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 overflow-x-clip">
      {/* Compact Catalog Hero Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div
          className="max-w-2xl lc-cat-enter"
          style={{ animationDelay: '0ms' }}
        >
          <h1
            data-testid="catalog-heading"
            className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight"
          >
            {activeCategory === 'instruments'
              ? t('catalog.instrumentsTitle')
              : t('catalog.title')}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1.5">
            {activeCategory === 'instruments'
              ? t('catalog.instrumentsSubtitle')
              : t('catalog.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div
            className="flex flex-wrap items-center gap-3 lc-cat-enter"
            style={{ animationDelay: '60ms' }}
          >
            <button
              type="button"
              data-testid="replay-safety-ppe-btn"
              onClick={() => {
                labAudio.playClick();
                onOpenSafetyBriefing();
              }}
              className="relative overflow-visible tactile-btn px-3.5 py-2 rounded-xl bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-transform duration-150 active:scale-95"
            >
              <span
                aria-hidden="true"
                className="lc-cat-ppe-glow pointer-events-none absolute -inset-1 rounded-[14px] border-2 border-emerald-400/70"
              />
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('safety.replaySafetyBtn')}</span>
            </button>

            <button
              type="button"
              data-testid="replay-intro-btn"
              aria-label={t('welcome.replayIntroAria')}
              onClick={() => {
                labAudio.playClick();
                onReplayIntro();
              }}
              className="tactile-btn px-3 py-2 rounded-xl bg-white border-slate-200 text-slate-600 hover:text-sky-700 hover:border-sky-300 hover:bg-sky-50/70 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-transform duration-150 active:scale-95"
            >
              <Sparkles
                className="w-3.5 h-3.5 text-sky-500 shrink-0"
                aria-hidden="true"
              />
              <span>{t('welcome.replayIntroBtn')}</span>
            </button>
          </div>

          <div
            className="lc-cat-enter flex items-center gap-2.5 text-xs sm:text-sm text-slate-600 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200"
            style={{ animationDelay: '120ms' }}
          >
            <span
              dir="ltr"
              data-testid="catalog-xp-value"
              className="font-lab-mono font-extrabold text-amber-600 tabular-nums"
            >
              {displayedXp} XP
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span
              data-testid="catalog-completed-count"
              className="lc-cat-count-pop inline-block font-bold text-slate-700 tabular-nums whitespace-nowrap"
            >
              {completedFreeCount}/{playableMissions.length}{' '}
              {t('dashboard.completedLabel')}
            </span>
          </div>
        </div>
      </section>

      {/* Primary 4-Level Segmented Hierarchy + Fast Search + Dynamic Sub-Category Pills */}
      <section className="py-5 space-y-3">
        {/* Row 1 (Primary Hierarchy): 4-Level Segmented Bar + Search Input */}
        <div
          className="lc-cat-enter flex flex-col md:flex-row md:items-center justify-between gap-3"
          style={{ animationDelay: '180ms' }}
        >
          <div
            ref={levelIndicator.containerRef}
            role="group"
            data-testid="level-filter-bar"
            aria-label={t('catalog.filterLevelAria')}
            className="relative inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 overflow-x-auto max-w-full"
          >
            {levelIndicator.metrics.ready && (
              <span
                aria-hidden="true"
                data-testid="level-filter-slider"
                className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg bg-white shadow-xs transition-[transform,width] duration-300 ease-out will-change-transform"
                style={{
                  width: `${levelIndicator.metrics.width}px`,
                  transform: `translate3d(${levelIndicator.metrics.left}px, 0, 0)`,
                }}
              />
            )}
            {LEVEL_FILTERS.map((lvl) => {
              const active = activeLevel === lvl;
              return (
                <button
                  key={lvl}
                  ref={levelIndicator.setItemRef(lvl)}
                  type="button"
                  data-testid={`level-filter-${lvl}`}
                  aria-pressed={active}
                  onClick={() => {
                    labAudio.playClick();
                    setActiveLevel(lvl);
                    setActiveSubCategory('all');
                  }}
                  className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-[color,transform] duration-150 active:scale-95 ${
                    active
                      ? levelIndicator.metrics.ready
                        ? 'text-slate-900'
                        : 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {getLevelLabel(lvl, lang)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 flex-1 md:max-w-md">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="catalog-search-input"
                maxLength={100}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('catalog.searchPlaceholder')}
                aria-label={t('catalog.searchAria')}
                className="w-full h-10 ps-9 pe-8 rounded-xl bg-white border-2 border-slate-200 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t('mediaGuide.close')}
                  className="absolute top-1/2 -translate-y-1/2 end-2.5 text-slate-400 hover:text-slate-700 cursor-pointer transition-transform duration-150 active:scale-95"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <span
              data-testid="catalog-count"
              className="text-xs tabular-nums font-bold text-slate-500 whitespace-nowrap shrink-0"
            >
              {t('catalog.showingCount', { count: filteredMissions.length })}
            </span>
          </div>
        </div>

        {/* Row 2 (Dynamic Level-Adaptive Sub-Category Pills — fixed min-height prevents layout shift) */}
        <div
          className="lc-cat-enter min-h-[44px] flex items-center"
          style={{ animationDelay: '240ms' }}
        >
          <div
            key={`${activeCategory}-${activeLevel}`}
            role="tablist"
            data-testid="subcat-bar"
            data-active-level={activeLevel}
            aria-label={t('catalog.filterDisciplineAria')}
            className="lc-cat-subbar-in flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none w-full"
          >
            {visibleSubCategories.map((option) => {
              const active = activeSubCategory === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  data-testid={`subcat-tab-${option.id}`}
                  aria-selected={active}
                  onClick={() => {
                    labAudio.playClick();
                    setActiveSubCategory(option.id);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border-2 cursor-pointer transition-[color,background-color,border-color,transform] duration-150 active:scale-95 ${
                    active
                      ? 'bg-sky-500 border-sky-600 text-white shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {loc(option.label)}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sleek Labster-Style Simulation Cards Grid */}
      {filteredMissions.length === 0 ? (
        <div
          data-testid="catalog-empty-state"
          className="tactile-card p-10 text-center bg-[#F8FAFC] my-4"
        >
          <p className="text-base font-extrabold text-slate-800">
            {t('catalog.emptyTitle')}
          </p>
          <p className="text-sm text-slate-500 mt-1">{t('catalog.emptySub')}</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                labAudio.playClick();
                setActiveSubCategory('all');
                setActiveLevel('all');
                setSearchQuery('');
              }}
              className="mt-4 tactile-btn px-4 py-2 rounded-xl bg-sky-500 border-sky-600 text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('catalog.resetFiltersBtn')}</span>
            </button>
          )}
        </div>
      ) : (
        <div
          data-testid="catalog-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 pb-8"
        >
          {filteredMissions.map((mission, idx) => {
            const isCompleted = progress.completedMissionIds.includes(
              mission.id
            );
            const bestScore = progress.bestScores[mission.id];
            const access = resolveMissionAccess(mission, adminUnlockedView);
            const isLocked = access.isLockedPro;
            const isComingSoon = access.isComingSoonPreview;
            const thumb = SIMULATION_THUMBNAILS[mission.thumbnailKey];
            const imgBroken = Boolean(failedImages[mission.id]);
            const registryEntry = getLabById(mission.id);
            const cardTitle = registryEntry?.title ?? mission.title;

            return (
              <article
                key={`${mission.id}-${filterTransitionKey}`}
                style={{ animationDelay: `${Math.min(idx, 5) * 28}ms` }}
                data-testid={`sim-card-${mission.id}`}
                data-lab-domain={registryEntry?.domain}
                data-has-full-exam-physics={
                  registryEntry?.hasFullExamPhysics ? 'true' : 'false'
                }
                className={`lc-cat-card-enter tactile-card overflow-hidden flex flex-col justify-between transition-[transform,box-shadow] duration-150 active:scale-[0.98] ${
                  isLocked
                    ? 'bg-slate-50/90 border-slate-200'
                    : 'bg-white sm:hover:-translate-y-1 sm:hover:shadow-md'
                }`}
              >
                <div>
                  {/* 4:3 Visual Thumbnail with Zero-Broken-Image Fallback */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 border-b border-slate-200/80">
                    {!imgBroken ? (
                      <img
                        src={thumb.src}
                        alt={loc(cardTitle)}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [mission.id]: true,
                          }))
                        }
                        className={`w-full h-full object-cover transition-transform duration-300 ${
                          isLocked ? 'grayscale-[25%] opacity-90' : ''
                        }`}
                      />
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${thumb.fallbackGradient} flex items-center justify-center`}
                      >
                        <FlaskConical
                          className="w-10 h-10 text-sky-600/70"
                          aria-hidden="true"
                        />
                      </div>
                    )}

                    {/* Minimal Corner Indicator (PRO lock, Coming Soon, Admin Unlocked, or Completed Score) */}
                    {isLocked ? (
                      <span
                        data-testid={`pro-lock-badge-${mission.id}`}
                        className="absolute top-2.5 end-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-violet-600/95 text-white font-lab-mono text-[11px] font-bold shadow-xs"
                      >
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>{t('dashboard.proBadge')}</span>
                      </span>
                    ) : isComingSoon ? (
                      <span className="absolute top-2.5 end-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-600/95 text-white text-[11px] font-bold shadow-xs">
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        <span>{t('catalog.comingSoonBadge')}</span>
                      </span>
                    ) : isCompleted ? (
                      <span
                        data-testid={`completed-badge-${mission.id}`}
                        className="absolute top-2.5 end-2.5 overflow-hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600/95 text-white font-lab-mono text-[11px] font-bold shadow-xs"
                      >
                        <span
                          aria-hidden="true"
                          className="lc-cat-badge-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                        />
                        <CheckCircle2 className="relative z-10 w-3 h-3" aria-hidden="true" />
                        <span className="relative z-10">{bestScore ?? 100}%</span>
                      </span>
                    ) : access.unlockedByAdmin ? (
                      <span
                        data-testid={`admin-unlocked-badge-${mission.id}`}
                        className="absolute top-2.5 end-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600/95 text-white text-[11px] font-bold shadow-xs"
                      >
                        <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                        <span>{t('admin.unlockedBadge')}</span>
                      </span>
                    ) : null}
                  </div>

                  {/* Clean Card Body: Quiet Metadata Line + Title */}
                  <div className="p-4 pb-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <span className="text-sky-700 font-bold truncate">
                        {DISPLAY_CATEGORY_LABELS[mission.id]?.[lang] ??
                          getDisciplineLabel(mission.discipline, lang)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">
                        {getLevelLabel(mission.level, lang)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        data-testid={`duration-${mission.id}`}
                      >
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {formatLabDuration(mission.estimatedMinutes, lang)}
                        </span>
                      </span>
                    </div>

                    {mission.id === 'full-patient-diagnostic-journey' && (
                      <div className="mt-2">
                        <span
                          data-testid="journey-integrated-badge"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-[10.5px] font-extrabold whitespace-nowrap"
                        >
                          {lang === 'ar'
                            ? 'مسار متكامل • 3 مختبرات'
                            : 'Integrated Path • 3 Labs'}
                        </span>
                      </div>
                    )}

                    <h2
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className="text-[15px] font-extrabold text-slate-900 leading-snug mt-1.5 line-clamp-2"
                    >
                      {renderCatalogTitle(loc(cardTitle), lang === 'ar')}
                    </h2>

                    {mission.id === 'full-patient-diagnostic-journey' && (
                      <div
                        dir="ltr"
                        data-testid="journey-workflow-subtitle"
                        className="mt-1.5 text-xs font-semibold text-slate-600 [unicode-bidi:isolate] flex flex-wrap items-center gap-1"
                      >
                        {JOURNEY_WORKFLOW_STEPS.map((step, sIdx) => (
                          <span
                            key={step}
                            className="inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            {sIdx > 0 && (
                              <span
                                aria-hidden="true"
                                className="text-slate-400 font-bold"
                              >
                                →
                              </span>
                            )}
                            <span className="font-lab-mono text-[11px] font-bold text-slate-700">
                              {step}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer: Direct Launch Lab + Compact Info Icon */}
                <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                  {isLocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        labAudio.playClick();
                        setDetailMission(mission);
                      }}
                      className="tactile-btn flex-1 py-2 px-3 rounded-xl bg-violet-50 border-violet-300 text-violet-800 hover:bg-violet-100 font-bold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-transform duration-150 active:scale-95"
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('dashboard.previewPro')}</span>
                    </button>
                  ) : isComingSoon ? (
                    <button
                      type="button"
                      data-testid={`preview-instrument-${mission.id}`}
                      onClick={() => {
                        labAudio.playClick();
                        setDetailMission(mission);
                      }}
                      className="tactile-btn flex-1 py-2 px-3 rounded-xl bg-sky-50 border-sky-300 text-sky-800 hover:bg-sky-100 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-transform duration-150 active:scale-95"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('catalog.previewInstrumentBtn')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`launch-lab-${mission.id}`}
                      onClick={() => {
                        labAudio.playClick();
                        onSelectMission(mission, 'guided');
                      }}
                      className={`tactile-btn flex-1 py-2 px-3 rounded-xl font-extrabold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-transform duration-150 active:scale-95 ${
                        isCompleted
                          ? 'bg-emerald-500 border-emerald-600 text-white hover:bg-emerald-600'
                          : 'bg-sky-500 border-sky-600 text-white hover:bg-sky-600'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>
                        {isCompleted
                          ? t('catalog.reviewLabBtn')
                          : t('catalog.launchLabBtn')}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid={`sim-info-btn-${mission.id}`}
                    aria-label={`${t('catalog.infoBtnAria')}: ${loc(cardTitle)}`}
                    onClick={() => {
                      labAudio.playClick();
                      setDetailMission(mission);
                    }}
                    className="tactile-btn w-9 h-9 rounded-xl bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-sky-700 flex items-center justify-center shrink-0 cursor-pointer transition-transform duration-150 active:scale-95"
                  >
                    <Info className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Minimalist Framer Motion Simulation Details Pop-up */}
      <SimulationDetailModal
        mission={detailMission}
        adminUnlockedView={adminUnlockedView}
        onClose={() => setDetailMission(null)}
        onStartSimulation={(mission, mode) => onSelectMission(mission, mode)}
      />

      {/* Single compact disclosure note for illustrative AI-generated catalog covers */}
      <footer
        data-testid="catalog-ai-cover-note"
        className="mt-8 pt-4 border-t border-slate-200/70 text-center"
      >
        <p className="inline-flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500 leading-relaxed max-w-2xl mx-auto">
          <Sparkles className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'ar'
              ? CATALOG_AI_COVER_DISCLOSURE.ar
              : CATALOG_AI_COVER_DISCLOSURE.en}
          </span>
        </p>
      </footer>
    </main>
  );
}

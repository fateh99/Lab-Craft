import React from 'react';
import {
  CheckCircle2,
  Droplets,
  Flame,
  GripHorizontal,
  Lock,
  LockOpen,
} from 'lucide-react';
import { InoculumSourceId } from '../types/lab';
import { SOURCE_CATALOG, getMediumSpec } from '../data/missions';
import {
  CompendialOrganismId,
  getCompendialOrganism,
  getCompendialOrganismsByGroup,
} from '../data/compendialOrganisms';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import { ShelfHoverZone, ShelfInspectId } from './WorkbenchShelf';

interface StudioSpecimenCardProps {
  selectedSource: InoculumSourceId;
  onSelectSource: (source: InoculumSourceId) => void;
  selectedOrganismId: CompendialOrganismId;
  onSelectOrganism: (id: CompendialOrganismId) => void;
  draggingSwab: boolean;
  draggingTubeId: 'tsb-broth' | 'slant-agar' | null;
  draggingMasterLid: boolean;
  swabDisposed: boolean;
  tsbUncapped: boolean;
  tsbNeckFlamedBefore: boolean;
  tsbNeckFlamedAfter: boolean;
  slantUncapped: boolean;
  slantNeckFlamedBefore: boolean;
  slantNeckFlamedAfter: boolean;
  masterLidOpen: boolean;
  masterLidContaminated: boolean;
  hoverZone: ShelfHoverZone;
  tsbZoneRef: React.RefObject<HTMLDivElement | null>;
  slantZoneRef: React.RefObject<HTMLDivElement | null>;
  masterEdgeRef: React.RefObject<HTMLDivElement | null>;
  masterColonyRef: React.RefObject<HTMLDivElement | null>;
  onInspect: (id: ShelfInspectId) => void;
  onToggleTsbCap: () => void;
  onToggleSlantCap: () => void;
  onToggleMasterLid: () => void;
  onTapFlameNeck: (sourceId: 'tsb-broth' | 'slant-agar') => void;
  onTapDipSource: (sourceId: InoculumSourceId) => void;
  onTapCoolOnEdge: () => void;
  onStartDragSwab: (e: React.PointerEvent) => void;
  onStartDragTube: (
    sourceId: 'tsb-broth' | 'slant-agar',
    e: React.PointerEvent
  ) => void;
  onStartDragMasterLid: (e: React.PointerEvent) => void;
}

const SOURCE_TABS: Array<{ id: InoculumSourceId; shortLabel: string }> = [
  { id: 'tsb-broth', shortLabel: 'TSB' },
  { id: 'slant-agar', shortLabel: 'Slant' },
  { id: 'master-plate', shortLabel: 'Plate' },
  { id: 'clinical-swab', shortLabel: 'Swab' },
];

/**
 * Minimalist Single-Hero Studio Inoculum Source Flank.
 * Displays ONLY the active specimen (TSB Broth, Agar Slant, Master Plate, or Swab)
 * so ~90% of the studio viewport remains open for the hero Petri Dish,
 * while retaining full aseptic tube-flaming, cap/lid controls, and exam-mode source switching.
 */
export function StudioSpecimenCard({
  selectedSource,
  onSelectSource,
  selectedOrganismId,
  onSelectOrganism,
  draggingSwab,
  draggingTubeId,
  draggingMasterLid,
  swabDisposed,
  tsbUncapped,
  tsbNeckFlamedBefore,
  tsbNeckFlamedAfter,
  slantUncapped,
  slantNeckFlamedBefore,
  slantNeckFlamedAfter,
  masterLidOpen,
  masterLidContaminated,
  hoverZone,
  tsbZoneRef,
  slantZoneRef,
  masterEdgeRef,
  masterColonyRef,
  onInspect,
  onToggleTsbCap,
  onToggleSlantCap,
  onToggleMasterLid,
  onTapFlameNeck,
  onTapDipSource,
  onTapCoolOnEdge,
  onStartDragSwab,
  onStartDragTube,
  onStartDragMasterLid,
}: StudioSpecimenCardProps) {
  const { t, loc, lang } = useI18n();
  const flameLabel = lang === 'ar' ? 'تعقيم اللهب' : 'Flame';
  const lidDragLabel = lang === 'ar' ? 'سحب الغطاء' : 'Lid';

  const sourceTitle = (id: InoculumSourceId) => {
    const spec = SOURCE_CATALOG.find((s) => s.id === id);
    return spec ? loc(spec.name) : id;
  };
  const selectedOrg = getCompendialOrganism(selectedOrganismId);
  const bacteriaOrgs = getCompendialOrganismsByGroup('bacteria');
  const fungiOrgs = getCompendialOrganismsByGroup('fungi');

  return (
    <div
      data-testid="studio-specimen-flank"
      className="w-full lg:w-[202px] rounded-2xl bg-white/88 backdrop-blur-md border border-slate-200/90 shadow-sm p-2 sm:p-2.5 flex flex-col gap-1.5 sm:gap-2 shrink-0"
    >
      {/* Header + Compact 4-Source Switcher */}
      <div className="flex items-center justify-between gap-2 lg:flex-col lg:items-stretch lg:gap-1.5">
        <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider truncate shrink-0">
          {t('studio.microSourceLabel')}
        </span>

        <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-xl bg-slate-100 border border-slate-200 flex-1 max-w-[240px] lg:max-w-none">
          {SOURCE_TABS.map((tab) => {
            const active = selectedSource === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`source-tab-${tab.id}`}
                onClick={() => {
                  labAudio.playClick();
                  onSelectSource(tab.id);
                }}
                className={`py-1 rounded-lg font-lab-mono text-[9.5px] font-extrabold transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compendial Microorganism Selector (USP / EP / ISO) */}
      <div className="flex flex-col gap-1">
        <label
          htmlFor="desktop-compendial-select"
          className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wide leading-tight"
        >
          {t('compendial.selectorTitle')}
        </label>
        <select
          id="desktop-compendial-select"
          data-testid="desktop-compendial-select"
          value={selectedOrganismId}
          onChange={(e) => {
            labAudio.playClick();
            onSelectOrganism(e.target.value as CompendialOrganismId);
          }}
          className="w-full h-8 px-2 rounded-xl bg-slate-50 hover:bg-white border border-slate-200 focus:border-sky-400 focus:outline-none text-[11px] font-bold text-slate-800 italic truncate cursor-pointer"
        >
          <optgroup label={t('compendial.groupBacteria')}>
            {bacteriaOrgs.map((org) => {
              const code = getMediumSpec(org.expectedMedium).code;
              return (
                <option key={org.id} value={org.id}>
                  {org.shortName} ({code})
                </option>
              );
            })}
          </optgroup>
          <optgroup label={t('compendial.groupFungi')}>
            {fungiOrgs.map((org) => {
              const code = getMediumSpec(org.expectedMedium).code;
              return (
                <option key={org.id} value={org.id}>
                  {org.shortName} ({code})
                </option>
              );
            })}
          </optgroup>
        </select>
        <div
          dir="ltr"
          className="font-lab-mono text-[9.5px] font-bold text-slate-500 truncate px-0.5"
        >
          {selectedOrg.pharmacopoeiaRef.split('·')[0].trim()} · {selectedOrg.incubation.tempLabel} ·{' '}
          {getMediumSpec(selectedOrg.expectedMedium).code}
        </div>
      </div>

      {/* Active Specimen Interactive Surface */}
      {selectedSource === 'tsb-broth' && (
        <div
          ref={tsbZoneRef}
          data-testid="source-tsb"
          onClick={() => onInspect('tsb-broth')}
          className={`rounded-2xl border-2 p-2 lg:p-2.5 flex flex-row lg:flex-col items-center justify-between lg:justify-center gap-2.5 lg:gap-2 transition-all ${
            hoverZone === 'tsb'
              ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-300'
              : tsbUncapped
                ? 'bg-amber-50/50 border-amber-300'
                : 'bg-slate-50/70 border-slate-200'
          }`}
        >
          {/* Stylized TSB Glass Tube */}
          <div className="relative flex flex-col items-center py-0.5 shrink-0">
            {!tsbUncapped && (
              <div className="w-6 lg:w-7 h-3 lg:h-3.5 rounded-t-md bg-sky-600 border border-sky-800 -mb-0.5 z-10" />
            )}
            <div className="w-6 lg:w-7 h-12 lg:h-20 rounded-b-full bg-white/90 border-2 border-slate-300 shadow-inner relative overflow-hidden">
              <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-amber-500/80 to-amber-300/60" />
            </div>
            <div className="w-8 lg:w-10 h-1.5 lg:h-2 rounded-full studio-contact-shadow mt-1" />
          </div>

          <div className="flex-1 lg:w-full flex flex-col gap-1.5 min-w-0">
            <div className="text-start lg:text-center">
              <div className="text-[11px] font-extrabold text-slate-800 leading-tight line-clamp-1">
                {sourceTitle('tsb-broth')}
              </div>
              {(tsbNeckFlamedBefore || tsbNeckFlamedAfter) && (
                <div className="flex items-center justify-start lg:justify-center gap-1 mt-0.5">
                  {tsbNeckFlamedBefore && (
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md inline-flex items-center gap-0.5">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      1
                    </span>
                  )}
                  {tsbNeckFlamedAfter && (
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md inline-flex items-center gap-0.5">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      2
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="w-full grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="tsb-cap-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTsbCap();
                }}
                className={`h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                  tsbUncapped
                    ? 'bg-sky-50 border-sky-300 text-sky-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {tsbUncapped ? (
                  <LockOpen className="w-3 h-3 shrink-0" />
                ) : (
                  <Lock className="w-3 h-3 shrink-0" />
                )}
                <span className="truncate">
                  {tsbUncapped
                    ? t('freeform.tubeCapClose')
                    : t('freeform.tubeCapOpen')}
                </span>
              </button>

              <button
                type="button"
                data-testid="tsb-flame-drag"
                disabled={!tsbUncapped}
                onClick={(e) => {
                  e.stopPropagation();
                  onTapFlameNeck('tsb-broth');
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartDragTube('tsb-broth', e);
                }}
                className={`h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 touch-none ${
                  !tsbUncapped
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : draggingTubeId === 'tsb-broth'
                      ? 'bg-amber-200 border-amber-500 text-amber-950'
                      : 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer'
                }`}
              >
                <Flame className="w-3 h-3 shrink-0" />
                <span className="truncate">{flameLabel}</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="tsb-dip-btn"
              onClick={(e) => {
                e.stopPropagation();
                onTapDipSource('tsb-broth');
              }}
              className={`w-full h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                tsbUncapped
                  ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 border-slate-200 text-slate-500'
              }`}
            >
              <Droplets className="w-3 h-3 shrink-0" />
              <span>{t('studio.dipLoopBtn')}</span>
            </button>
          </div>
        </div>
      )}

      {selectedSource === 'slant-agar' && (
        <div
          ref={slantZoneRef}
          data-testid="source-slant"
          onClick={() => onInspect('slant-agar')}
          className={`rounded-2xl border-2 p-2 lg:p-2.5 flex flex-row lg:flex-col items-center justify-between lg:justify-center gap-2.5 lg:gap-2 transition-all ${
            hoverZone === 'slant'
              ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300'
              : slantUncapped
                ? 'bg-emerald-50/50 border-emerald-300'
                : 'bg-slate-50/70 border-slate-200'
          }`}
        >
          <div className="relative flex flex-col items-center py-0.5 shrink-0">
            {!slantUncapped && (
              <div className="w-6 lg:w-7 h-3 lg:h-3.5 rounded-t-md bg-emerald-600 border border-emerald-800 -mb-0.5 z-10" />
            )}
            <div className="w-6 lg:w-7 h-12 lg:h-20 rounded-b-full bg-white/90 border-2 border-slate-300 shadow-inner relative overflow-hidden">
              <div
                className="absolute inset-x-0 bottom-0 h-[72%] bg-emerald-400/75"
                style={{ clipPath: 'polygon(0 28%, 100% 0, 100% 100%, 0 100%)' }}
              />
            </div>
            <div className="w-8 lg:w-10 h-1.5 lg:h-2 rounded-full studio-contact-shadow mt-1" />
          </div>

          <div className="flex-1 lg:w-full flex flex-col gap-1.5 min-w-0">
            <div className="text-start lg:text-center">
              <div className="text-[11px] font-extrabold text-slate-800 leading-tight line-clamp-1">
                {sourceTitle('slant-agar')}
              </div>
              {(slantNeckFlamedBefore || slantNeckFlamedAfter) && (
                <div className="flex items-center justify-start lg:justify-center gap-1 mt-0.5">
                  {slantNeckFlamedBefore && (
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                      ✓ 1
                    </span>
                  )}
                  {slantNeckFlamedAfter && (
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                      ✓ 2
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="w-full grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="slant-cap-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSlantCap();
                }}
                className={`h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                  slantUncapped
                    ? 'bg-sky-50 border-sky-300 text-sky-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {slantUncapped ? (
                  <LockOpen className="w-3 h-3 shrink-0" />
                ) : (
                  <Lock className="w-3 h-3 shrink-0" />
                )}
                <span className="truncate">
                  {slantUncapped
                    ? t('freeform.tubeCapClose')
                    : t('freeform.tubeCapOpen')}
                </span>
              </button>

              <button
                type="button"
                data-testid="slant-flame-drag"
                disabled={!slantUncapped}
                onClick={(e) => {
                  e.stopPropagation();
                  onTapFlameNeck('slant-agar');
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartDragTube('slant-agar', e);
                }}
                className={`h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 touch-none ${
                  !slantUncapped
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : draggingTubeId === 'slant-agar'
                      ? 'bg-amber-200 border-amber-500 text-amber-950'
                      : 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer'
                }`}
              >
                <Flame className="w-3 h-3 shrink-0" />
                <span className="truncate">{flameLabel}</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="slant-dip-btn"
              onClick={(e) => {
                e.stopPropagation();
                onTapDipSource('slant-agar');
              }}
              className={`w-full h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                slantUncapped
                  ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 border-slate-200 text-slate-500'
              }`}
            >
              <Droplets className="w-3 h-3 shrink-0" />
              <span>{t('studio.dipLoopBtn')}</span>
            </button>
          </div>
        </div>
      )}

      {selectedSource === 'master-plate' && (
        <div
          data-testid="source-master-plate"
          onClick={() => onInspect('master-plate')}
          className={`rounded-2xl border-2 p-2 lg:p-2.5 flex flex-row lg:flex-col items-center justify-between lg:justify-center gap-2.5 lg:gap-2 transition-all ${
            masterLidContaminated
              ? 'bg-rose-50/70 border-rose-300'
              : masterLidOpen
                ? 'bg-sky-50/50 border-sky-300'
                : 'bg-slate-50/70 border-slate-200'
          }`}
        >
          {/* Mini Master Petri Dish with Edge Cool Zone & Colony Pick Zone */}
          <div className="relative w-14 h-14 lg:w-22 lg:h-22 rounded-full bg-amber-100 border-4 border-slate-300 shadow-inner flex items-center justify-center shrink-0">
            <div
              ref={masterEdgeRef}
              data-testid="master-plate-edge"
              className={`absolute top-1 left-1 w-5 h-5 lg:w-6 lg:h-6 rounded-full border border-dashed flex items-center justify-center text-[7px] lg:text-[8px] font-extrabold ${
                hoverZone === 'master-edge'
                  ? 'bg-sky-200 border-sky-600 text-sky-900 scale-110'
                  : 'bg-white/70 border-sky-400 text-sky-700'
              }`}
            >
              °C
            </div>

            <div
              ref={masterColonyRef}
              data-testid="master-plate-colony"
              className={`w-8 h-8 lg:w-10 lg:h-10 rounded-full flex items-center justify-center transition-transform ${
                hoverZone === 'master-colony'
                  ? 'bg-emerald-200 ring-2 ring-emerald-500 scale-110'
                  : 'bg-amber-200/80'
              }`}
            >
              <span className="w-2.5 h-2.5 lg:w-3 lg:h-3 rounded-full bg-amber-600 border border-amber-800" />
            </div>

            {!masterLidOpen && (
              <div className="absolute inset-0 rounded-full bg-white/55 border-2 border-sky-200 flex items-center justify-center">
                <Lock className="w-3.5 h-3.5 text-slate-600" />
              </div>
            )}
          </div>

          <div className="flex-1 lg:w-full flex flex-col gap-1.5 min-w-0">
            <div className="text-[11px] font-extrabold text-slate-800 text-start lg:text-center line-clamp-1">
              {sourceTitle('master-plate')}
            </div>

            <div className="w-full grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="master-lid-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMasterLid();
                }}
                className={`h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                  masterLidOpen
                    ? 'bg-sky-50 border-sky-300 text-sky-800'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                {masterLidOpen ? (
                  <LockOpen className="w-3 h-3 shrink-0" />
                ) : (
                  <Lock className="w-3 h-3 shrink-0" />
                )}
                <span className="truncate">
                  {masterLidOpen
                    ? t('freeform.closeLidBtn')
                    : t('freeform.openLidBtn')}
                </span>
              </button>

              <button
                type="button"
                data-testid="master-lid-drag"
                disabled={!masterLidOpen}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartDragMasterLid(e);
                }}
                className={`h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 touch-none ${
                  !masterLidOpen
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : draggingMasterLid
                      ? 'bg-rose-100 border-rose-400 text-rose-800'
                      : 'bg-white border-slate-200 text-slate-600 cursor-grab'
                }`}
              >
                <GripHorizontal className="w-3 h-3 shrink-0" />
                <span className="truncate">{lidDragLabel}</span>
              </button>
            </div>

            <div className="w-full grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="master-cool-btn"
                disabled={!masterLidOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  onTapCoolOnEdge();
                }}
                className={`h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 ${
                  !masterLidOpen
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-sky-50 border-sky-300 text-sky-800 hover:bg-sky-100 cursor-pointer'
                }`}
              >
                <span className="truncate">{t('studio.coolEdgeBtn')}</span>
              </button>
              <button
                type="button"
                data-testid="master-pick-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onTapDipSource('master-plate');
                }}
                className={`h-8 rounded-xl border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                  masterLidOpen
                    ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-slate-100 border-slate-200 text-slate-500'
                }`}
              >
                <span className="truncate">{t('studio.pickColonyBtn')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedSource === 'clinical-swab' && (
        <div
          data-testid="source-clinical-swab"
          onPointerDown={(e) => {
            if (!swabDisposed) onStartDragSwab(e);
          }}
          onClick={() => {
            onInspect('clinical-swab');
            if (!swabDisposed) onTapDipSource('clinical-swab');
          }}
          className={`rounded-2xl border-2 p-3 flex flex-col items-center gap-2 touch-none transition-all ${
            swabDisposed
              ? 'bg-slate-100 border-slate-200 opacity-50'
              : draggingSwab
                ? 'bg-sky-50 border-sky-400 opacity-45'
                : 'bg-amber-50/50 border-amber-300 hover:border-amber-400 cursor-pointer'
          }`}
        >
          <svg viewBox="0 0 110 28" className="w-28 h-8" aria-hidden="true">
            <ellipse
              cx="16"
              cy="14"
              rx="10"
              ry="6"
              fill="#FFFFFF"
              stroke="#94A3B8"
              strokeWidth="2"
            />
            <line
              x1="26"
              y1="14"
              x2="102"
              y2="14"
              stroke="#D97706"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
          <div className="text-[11px] font-extrabold text-slate-800 text-center line-clamp-1">
            {sourceTitle('clinical-swab')}
          </div>
          <span className="text-[10px] font-bold text-slate-500 text-center">
            {swabDisposed
              ? t('freeform.biohazardDropLabel') + ' ✓'
              : t('studio.equipSwabBtn')}
          </span>
        </div>
      )}
    </div>
  );
}

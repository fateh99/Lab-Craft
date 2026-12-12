import React from 'react';
import { CultureMediumId } from '../types/lab';
import { MEDIA_CATALOG } from '../data/missions';
import { useI18n } from '../i18n/I18nContext';

export type ShelfInspectId =
  | 'tsb-broth'
  | 'slant-agar'
  | 'master-plate'
  | 'clinical-swab'
  | 'tsa'
  | 'macconkey'
  | 'msa'
  | 'xld'
  | 'cetrimide'
  | 'sda';

export type ShelfHoverZone =
  | 'tsb'
  | 'slant'
  | 'master-edge'
  | 'master-colony'
  | null;

interface WorkbenchShelfProps {
  placedMedium: CultureMediumId | null;
  draggingDishId: CultureMediumId | null;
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
  onInspect: (id: ShelfInspectId | null) => void;
  onToggleTsbCap: () => void;
  onToggleSlantCap: () => void;
  onToggleMasterLid: () => void;
  onStartDragDish: (mediumId: CultureMediumId, e: React.PointerEvent) => void;
  onStartDragSwab: (e: React.PointerEvent) => void;
  onStartDragTube: (
    sourceId: 'tsb-broth' | 'slant-agar',
    e: React.PointerEvent
  ) => void;
  onStartDragMasterLid: (e: React.PointerEvent) => void;
}

const SHELF_DISH_ORDER: CultureMediumId[] = [
  'tsa',
  'sda',
  'msa',
  'macconkey',
  'xld',
  'cetrimide',
];

export function WorkbenchShelf({
  placedMedium,
  draggingDishId,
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
  onStartDragDish,
  onStartDragSwab,
  onStartDragTube,
  onStartDragMasterLid,
}: WorkbenchShelfProps) {
  const { t, loc } = useI18n();

  return (
    <section
      aria-label={t('freeform.shelfSources')}
      className="shrink-0 lg:col-span-3 lg:h-full min-h-0 flex flex-col gap-1.5 lg:gap-2 overflow-hidden"
    >
      {/* INOCULUM SOURCES TRAY (4 REAL-WORLD SOURCES: TSB, SLANT, MASTER PLATE, SWAB) */}
      <div className="tactile-card shrink-0 p-1.5 lg:p-2.5 bg-white flex flex-col justify-between min-w-0">
        <div className="hidden lg:block text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mb-1.5 truncate">
          {t('freeform.shelfSources')}
        </div>

        <div className="grid grid-cols-4 lg:grid-cols-1 gap-1 lg:gap-1.5">
          {/* 1. TSB BROTH TUBE (Uncap + Drag Neck to Flame + Dip Loop) */}
          <div
            ref={tsbZoneRef}
            data-testid="source-tsb"
            onMouseEnter={() => onInspect('tsb-broth')}
            onMouseLeave={() => onInspect(null)}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (tsbUncapped) {
                onStartDragTube('tsb-broth', e);
              } else {
                onInspect('tsb-broth');
              }
            }}
            className={`touch-none overflow-hidden rounded-xl border-2 p-1 lg:p-2 flex flex-col lg:flex-row items-center gap-0.5 lg:gap-2 transition-all ${
              draggingTubeId === 'tsb-broth'
                ? 'opacity-40 bg-sky-50 border-sky-400 cursor-grabbing'
                : hoverZone === 'tsb'
                  ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-300/60 scale-[1.02]'
                  : tsbUncapped
                    ? 'bg-sky-50/50 border-sky-300 cursor-grab active:cursor-grabbing'
                    : 'bg-slate-50/80 border-slate-200 hover:border-sky-300 cursor-pointer'
            }`}
          >
            <svg
              viewBox="0 0 36 52"
              className="w-6 h-8 lg:w-7 lg:h-10 shrink-0"
              aria-hidden="true"
            >
              {/* Tube Cap lifts up when uncapped */}
              <rect
                x="11"
                y={tsbUncapped ? '0.5' : '5'}
                width="14"
                height="5.5"
                rx="2"
                fill={tsbUncapped ? '#94A3B8' : '#0EA5E9'}
                opacity={tsbUncapped ? 0.35 : 1}
              />
              {/* Glowing Rim if Neck Flamed */}
              <path
                d="M12 11 H24 V39 A6 6 0 0 1 12 39 Z"
                fill="#F8FAFC"
                stroke={
                  tsbNeckFlamedBefore || tsbNeckFlamedAfter
                    ? '#F59E0B'
                    : '#64748B'
                }
                strokeWidth="2"
              />
              <path
                d="M13.5 24 H22.5 V39 A4.5 4.5 0 0 1 13.5 39 Z"
                fill="#F59E0B"
                fillOpacity="0.76"
              />
              <ellipse cx="18" cy="24" rx="4.5" ry="1.5" fill="#FBBF24" />
            </svg>

            <div className="w-full min-w-0 flex-1 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5 text-center lg:text-start">
              <div className="min-w-0">
                <div className="font-lab-mono text-[9px] lg:text-xs font-extrabold text-slate-900 leading-tight truncate">
                  TSB
                </div>
                <div className="hidden lg:block text-[10px] text-slate-500 truncate">
                  {tsbUncapped
                    ? t('freeform.tubeDragToFlameHint')
                    : t('freeform.tipTsb').split(':')[1]?.trim()}
                </div>
              </div>

              <button
                type="button"
                data-testid="tsb-cap-btn"
                aria-label={`TSB ${tsbUncapped ? t('freeform.tubeCapClose') : t('freeform.tubeCapOpen')}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTsbCap();
                }}
                className={`tactile-btn px-1.5 py-0.5 rounded-lg text-[9px] lg:text-[10px] font-extrabold whitespace-nowrap shrink-0 ${
                  tsbUncapped
                    ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200'
                    : 'bg-white border-slate-200 text-sky-700 hover:bg-sky-50'
                }`}
              >
                {tsbUncapped
                  ? t('freeform.tubeCapClose')
                  : t('freeform.tubeCapOpen')}
              </button>
            </div>
          </div>

          {/* 2. SLANT AGAR TUBE (Uncap + Drag Neck to Flame + Touch Slanted Growth) */}
          <div
            ref={slantZoneRef}
            data-testid="source-slant"
            onMouseEnter={() => onInspect('slant-agar')}
            onMouseLeave={() => onInspect(null)}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (slantUncapped) {
                onStartDragTube('slant-agar', e);
              } else {
                onInspect('slant-agar');
              }
            }}
            className={`touch-none overflow-hidden rounded-xl border-2 p-1 lg:p-2 flex flex-col lg:flex-row items-center gap-0.5 lg:gap-2 transition-all ${
              draggingTubeId === 'slant-agar'
                ? 'opacity-40 bg-emerald-50 border-emerald-400 cursor-grabbing'
                : hoverZone === 'slant'
                  ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300/60 scale-[1.02]'
                  : slantUncapped
                    ? 'bg-emerald-50/40 border-emerald-300 cursor-grab active:cursor-grabbing'
                    : 'bg-slate-50/80 border-slate-200 hover:border-sky-300 cursor-pointer'
            }`}
          >
            <svg
              viewBox="0 0 36 52"
              className="w-6 h-8 lg:w-7 lg:h-10 shrink-0"
              aria-hidden="true"
            >
              <rect
                x="11"
                y={slantUncapped ? '0.5' : '5'}
                width="14"
                height="5.5"
                rx="2"
                fill={slantUncapped ? '#94A3B8' : '#10B981'}
                opacity={slantUncapped ? 0.35 : 1}
              />
              <path
                d="M12 11 H24 V39 A6 6 0 0 1 12 39 Z"
                fill="#F8FAFC"
                stroke={
                  slantNeckFlamedBefore || slantNeckFlamedAfter
                    ? '#F59E0B'
                    : '#64748B'
                }
                strokeWidth="2"
              />
              {/* Angled Slant Agar Wedge */}
              <path
                d="M13.5 31 L22.5 18 V39 A4.5 4.5 0 0 1 13.5 39 Z"
                fill="#F3E3B4"
              />
              {/* Visible Surface Bacterial Streak on Slant */}
              <path
                d="M15.5 29 Q18.5 25 21 21"
                stroke="#D97706"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            </svg>

            <div className="w-full min-w-0 flex-1 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5 text-center lg:text-start">
              <div className="min-w-0">
                <div className="text-[9px] lg:text-xs font-extrabold text-slate-900 leading-tight truncate">
                  {t('freeform.slantShort')}
                </div>
                <div className="hidden lg:block text-[10px] text-slate-500 truncate">
                  {slantUncapped
                    ? t('freeform.tubeDragToFlameHint')
                    : t('freeform.tipSlant').split(':')[1]?.trim()}
                </div>
              </div>

              <button
                type="button"
                data-testid="slant-cap-btn"
                aria-label={`${t('freeform.slantShort')} ${slantUncapped ? t('freeform.tubeCapClose') : t('freeform.tubeCapOpen')}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSlantCap();
                }}
                className={`tactile-btn px-1.5 py-0.5 rounded-lg text-[9px] lg:text-[10px] font-extrabold whitespace-nowrap shrink-0 ${
                  slantUncapped
                    ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200'
                    : 'bg-white border-slate-200 text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                {slantUncapped
                  ? t('freeform.tubeCapClose')
                  : t('freeform.tubeCapOpen')}
              </button>
            </div>
          </div>

          {/* 3. MASTER AGAR PLATE (Clamshell Lid + Edge Cooling + Colony Pickup) */}
          <div
            ref={masterEdgeRef}
            data-testid="source-master-plate"
            onMouseEnter={() => onInspect('master-plate')}
            onMouseLeave={() => onInspect(null)}
            onPointerDown={(e) => {
              e.stopPropagation();
              onInspect('master-plate');
            }}
            className={`overflow-hidden rounded-xl border-2 p-1 lg:p-2 flex flex-col lg:flex-row items-center gap-0.5 lg:gap-2 cursor-pointer transition-all relative ${
              hoverZone === 'master-colony' || hoverZone === 'master-edge'
                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300/60 scale-[1.02]'
                : masterLidContaminated
                  ? 'bg-rose-50/70 border-rose-300'
                  : masterLidOpen
                    ? 'bg-amber-50/40 border-amber-300'
                    : 'bg-slate-50/80 border-slate-200 hover:border-sky-300'
            }`}
          >
            <div
              data-testid="master-plate-edge"
              className="relative w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-amber-100 border-2 border-slate-400 flex items-center justify-center shrink-0 shadow-inner"
            >
              {/* Inner colony cluster hit target */}
              <div
                ref={masterColonyRef}
                data-testid="master-plate-colony"
                className="w-5 h-5 lg:w-6 lg:h-6 rounded-full flex flex-wrap items-center justify-center gap-0.5 p-0.5"
              >
                <span className="w-1.5 h-1.5 lg:w-2 lg:h-2 rounded-full bg-amber-400 border border-amber-700" />
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-300 border border-amber-600" />
                <span className="w-1.5 h-1.5 lg:w-2 lg:h-2 rounded-full bg-amber-500 border border-amber-800" />
              </div>

              {/* Translucent Lid Visual: closed vs clamshell tilted */}
              {!draggingMasterLid && (
                <div
                  data-testid="master-lid-drag"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onStartDragMasterLid(e);
                  }}
                  title={t('freeform.masterLidOpened')}
                  className={`touch-none absolute inset-0 rounded-full border-2 border-slate-300/90 bg-white/45 transition-transform duration-200 cursor-grab active:cursor-grabbing ${
                    masterLidOpen
                      ? '-translate-y-2.5 translate-x-1.5 scale-95 opacity-60 pointer-events-auto'
                      : 'translate-y-0 opacity-80'
                  }`}
                />
              )}
            </div>

            <div className="w-full min-w-0 flex-1 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5 text-center lg:text-start">
              <div className="min-w-0">
                <div className="text-[9px] lg:text-xs font-extrabold text-slate-900 leading-tight truncate">
                  {t('freeform.masterShort')}
                </div>
                <div className="hidden lg:block text-[10px] text-slate-500 truncate">
                  {t('workbench.coolEdgeBtn')}
                </div>
              </div>

              <button
                type="button"
                data-testid="master-lid-btn"
                aria-label={`${t('freeform.masterShort')} ${masterLidOpen ? t('freeform.masterLidClose') : t('freeform.masterLidLift')}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMasterLid();
                }}
                className={`tactile-btn px-1.5 py-0.5 rounded-lg text-[9px] lg:text-[10px] font-extrabold whitespace-nowrap shrink-0 ${
                  masterLidOpen
                    ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {masterLidOpen
                  ? t('freeform.masterLidClose')
                  : t('freeform.masterLidLift')}
              </button>
            </div>
          </div>

          {/* 4. DRAGGABLE STERILE COTTON SWAB */}
          <div
            data-testid="source-swab"
            onMouseEnter={() => onInspect('clinical-swab')}
            onMouseLeave={() => onInspect(null)}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (!swabDisposed) {
                onStartDragSwab(e);
              }
            }}
            className={`touch-none overflow-hidden rounded-xl border-2 p-1 lg:p-2 flex flex-col lg:flex-row items-center gap-0.5 lg:gap-2 transition-all ${
              swabDisposed
                ? 'bg-slate-100 border-slate-200 opacity-50 cursor-not-allowed'
                : draggingSwab
                  ? 'bg-sky-50 border-sky-400 opacity-40 cursor-grabbing'
                  : 'bg-white border-slate-200 border-b-4 hover:border-sky-400 cursor-grab active:cursor-grabbing'
            }`}
          >
            <svg
              viewBox="0 0 48 24"
              className="w-7 h-8 lg:w-9 lg:h-7 shrink-0"
              aria-hidden="true"
            >
              <line
                x1="4"
                y1="12"
                x2="34"
                y2="12"
                stroke="#D97706"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <ellipse
                cx="38"
                cy="12"
                rx="7"
                ry="4.5"
                fill="#FFFDF9"
                stroke="#94A3B8"
                strokeWidth="1.5"
              />
            </svg>
            <div className="w-full min-w-0 overflow-hidden text-center lg:text-start">
              <div className="text-[9px] lg:text-xs font-extrabold text-slate-900 leading-tight truncate">
                {t('freeform.swabShort')}
              </div>
              <div className="hidden lg:block text-[10px] text-slate-500 truncate">
                {swabDisposed
                  ? t('workbench.swabDisposed')
                  : t('workbench.swabReadyForQ1')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* EMPTY TARGET PETRI DISHES SHELF (TSA, MAC, MSA, SDA) */}
      <div className="tactile-card flex-1 p-1.5 sm:p-2 lg:p-2.5 bg-white flex flex-col justify-between min-w-0">
        <div className="text-[9px] sm:text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mb-1 truncate">
          {t('freeform.shelfDishes')}
        </div>

        <div className="grid grid-cols-4 lg:grid-cols-2 gap-1 lg:gap-2 flex-1 items-center">
          {SHELF_DISH_ORDER.map((id) => {
            const spec = MEDIA_CATALOG.find((m) => m.id === id)!;
            const isDraggingThis = draggingDishId === id;
            const isActiveOnMat = placedMedium === id;

            return (
              <div
                key={id}
                data-testid={`shelf-dish-${id}`}
                onMouseEnter={() => onInspect(id)}
                onMouseLeave={() => onInspect(null)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartDragDish(id, e);
                }}
                className={`touch-none overflow-hidden rounded-xl border-2 border-b-4 p-1 lg:p-2 flex flex-col items-center justify-center gap-0.5 lg:gap-1 cursor-grab active:cursor-grabbing transition-all ${
                  isDraggingThis
                    ? 'opacity-40 border-sky-400 bg-sky-50'
                    : isActiveOnMat
                      ? 'bg-emerald-50/70 border-emerald-400'
                      : 'bg-white border-slate-200 hover:border-sky-400'
                }`}
              >
                <div
                  className="w-8 h-8 lg:w-11 lg:h-11 rounded-full border-2 border-slate-300 shadow-inner flex items-center justify-center shrink-0"
                  style={{ backgroundColor: spec.agarColor }}
                >
                  <span className="font-lab-mono text-[8px] lg:text-[10px] font-extrabold text-slate-900/80">
                    {spec.code}
                  </span>
                </div>
                <div className="w-full min-w-0 text-center">
                  <div className="font-lab-mono text-[9px] lg:text-xs font-extrabold text-slate-900 truncate">
                    {spec.code}
                  </div>
                  <div className="hidden lg:block text-[9px] text-slate-500 truncate">
                    {loc(spec.category)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

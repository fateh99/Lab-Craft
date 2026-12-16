import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Droplets,
  Flame,
  Lock,
  LockOpen,
  Power,
  Sparkles,
  Tablet,
  Thermometer,
  X,
} from 'lucide-react';
import {
  BunsenBurnerGraphic,
  InoculatingLoopGraphic,
  SourceVesselGraphic,
} from './studio/MicroToolGraphics';
import { InoculumSourceId, LoopThermalState } from '../types/lab';
import { SOURCE_CATALOG, getMediumSpec } from '../data/missions';
import {
  CompendialOrganismId,
  getCompendialOrganism,
  getCompendialOrganismsByGroup,
} from '../data/compendialOrganisms';
import { EquippedMicroTool } from '../engine/microLiftMechanics';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';

interface MobileMicroDockProps {
  selectedSource: InoculumSourceId;
  onSelectSource: (source: InoculumSourceId) => void;
  selectedOrganismId: CompendialOrganismId;
  onSelectOrganism: (id: CompendialOrganismId) => void;
  equippedTool: EquippedMicroTool;
  onEquipLoop: () => void;
  burnerLit: boolean;
  isHoldingFlame: boolean;
  onToggleBurner: () => void;
  onStartHoldFlame: (clientX: number, clientY: number) => void;
  onEndHoldFlame: () => void;
  loopTempC: number;
  thermalState: LoopThermalState;
  coolingProgress: number;
  isCooling: boolean;
  loopHasInoculum: boolean;
  loopSterile: boolean;
  tsbUncapped: boolean;
  tsbNeckFlamedBefore: boolean;
  tsbNeckFlamedAfter: boolean;
  slantUncapped: boolean;
  slantNeckFlamedBefore: boolean;
  slantNeckFlamedAfter: boolean;
  masterLidOpen: boolean;
  swabDisposed: boolean;
  canIncubate: boolean;
  labPadOpen: boolean;
  labPadBadgeCount: number;
  onToggleTsbCap: () => void;
  onToggleSlantCap: () => void;
  onToggleMasterLid: () => void;
  onTapFlameNeck: (sourceId: 'tsb-broth' | 'slant-agar') => void;
  onTapDipSource: (sourceId: InoculumSourceId) => void;
  onTapCoolOnEdge: () => void;
  onOpenIncubator: () => void;
  onToggleLabPad: () => void;
  onStartDragLoop: (e: React.PointerEvent) => void;
  isDraggingLoop?: boolean;
  sourceButtonRef?: React.RefObject<HTMLButtonElement | null>;
  flameButtonRef?: React.RefObject<HTMLButtonElement | null>;
  incubatorButtonRef?: React.RefObject<HTMLButtonElement | null>;
  sourceDropHover?: boolean;
  flameDropHover?: boolean;
  incubatorDropHover?: boolean;
  nextTargetCue?: 'burner' | 'source' | 'plate' | 'incubator' | null;
}

const SOURCE_TABS: Array<{ id: InoculumSourceId; short: string }> = [
  { id: 'tsb-broth', short: 'TSB' },
  { id: 'slant-agar', short: 'Slant' },
  { id: 'master-plate', short: 'Plate' },
  { id: 'clinical-swab', short: 'Swab' },
];

/**
 * Compact Single-Row Mobile Studio Tool Dock (<lg).
 * Replaces stacked mobile cards so the centered Petri dish claims 65%+ of the
 * vertical viewport with zero clipping, while providing Lift-to-Stop Loop equip,
 * Press-and-Hold Bunsen sterilization, and 1-tap Source dipping popover.
 */
export function MobileMicroDock({
  selectedSource,
  onSelectSource,
  selectedOrganismId,
  onSelectOrganism,
  equippedTool,
  onEquipLoop,
  burnerLit,
  isHoldingFlame,
  onToggleBurner,
  onStartHoldFlame,
  onEndHoldFlame,
  loopTempC,
  thermalState,
  coolingProgress,
  isCooling,
  loopHasInoculum,
  loopSterile,
  tsbUncapped,
  tsbNeckFlamedBefore,
  tsbNeckFlamedAfter,
  slantUncapped,
  slantNeckFlamedBefore,
  slantNeckFlamedAfter,
  masterLidOpen,
  swabDisposed,
  canIncubate,
  labPadOpen,
  labPadBadgeCount,
  onToggleTsbCap,
  onToggleSlantCap,
  onToggleMasterLid,
  onTapFlameNeck,
  onTapDipSource,
  onTapCoolOnEdge,
  onOpenIncubator,
  onToggleLabPad,
  onStartDragLoop,
  isDraggingLoop = false,
  sourceButtonRef,
  flameButtonRef,
  incubatorButtonRef,
  sourceDropHover = false,
  flameDropHover = false,
  incubatorDropHover = false,
  nextTargetCue = null,
}: MobileMicroDockProps) {
  const { t, loc } = useI18n();
  const [sourceOpen, setSourceOpen] = useState(false);
  const flameDownAtRef = useRef<number>(0);

  const activeSourceShort =
    SOURCE_TABS.find((s) => s.id === selectedSource)?.short ?? 'TSB';
  const activeSourceSpec = SOURCE_CATALOG.find((s) => s.id === selectedSource);
  const selectedOrg = getCompendialOrganism(selectedOrganismId);
  const bacteriaOrgs = getCompendialOrganismsByGroup('bacteria');
  const fungiOrgs = getCompendialOrganismsByGroup('fungi');

  const sourceReadyDot =
    (selectedSource === 'tsb-broth' && tsbUncapped) ||
    (selectedSource === 'slant-agar' && slantUncapped) ||
    (selectedSource === 'master-plate' && masterLidOpen) ||
    (selectedSource === 'clinical-swab' && !swabDisposed);

  const isLoopEquipped = equippedTool === 'loop';
  const isSwabEquipped = equippedTool === 'swab';

  const handleDipAndClose = (src: InoculumSourceId) => {
    onTapDipSource(src);
    // Close popover right after successful dip/equip so dish is 100% unobstructed
    if (
      src === 'clinical-swab' ||
      (src === 'tsb-broth' && tsbUncapped) ||
      (src === 'slant-agar' && slantUncapped) ||
      (src === 'master-plate' && masterLidOpen)
    ) {
      setSourceOpen(false);
    }
  };

  return (
    <div
      data-testid="mobile-micro-dock"
      data-tour="micro-bunsen-loop"
      className="lg:hidden shrink-0 w-full relative z-30 touch-none select-none"
    >
      {/* Lightweight Floating Glass Source Popover (Opens above dock when tapping Source tile) */}
      <AnimatePresence>
        {sourceOpen && (
          <motion.div
            key="mobile-source-popover"
            data-testid="mobile-source-popover"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="absolute bottom-[calc(100%+8px)] inset-x-2.5 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl p-3 flex flex-col gap-2.5"
          >
            {/* Popover Header + Source Switcher */}
            <div className="flex items-center justify-between gap-2">
              <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-slate-100 border border-slate-200 flex-1">
                {SOURCE_TABS.map((tab) => {
                  const active = selectedSource === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`mobile-source-tab-${tab.id}`}
                      onClick={() => {
                        labAudio.playClick();
                        onSelectSource(tab.id);
                      }}
                      className={`py-1.5 rounded-lg font-lab-mono text-[10px] font-extrabold transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-500 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.short}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label={t('mediaGuide.close')}
                onClick={() => setSourceOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Compendial Microorganism Selector (USP / EP / ISO) */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="mobile-compendial-select"
                  className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider"
                >
                  {t('compendial.selectorTitle')}
                </label>
                <span
                  dir="ltr"
                  className="font-lab-mono text-[9.5px] font-bold text-sky-700 truncate"
                >
                  {selectedOrg.incubation.tempLabel} ·{' '}
                  {getMediumSpec(selectedOrg.expectedMedium).code}
                </span>
              </div>
              <select
                id="mobile-compendial-select"
                data-testid="mobile-compendial-select"
                value={selectedOrganismId}
                onChange={(e) => {
                  labAudio.playClick();
                  onSelectOrganism(e.target.value as CompendialOrganismId);
                }}
                className="w-full h-9 px-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:border-sky-400 focus:outline-none text-xs font-bold text-slate-800 italic cursor-pointer"
              >
                <optgroup label={t('compendial.groupBacteria')}>
                  {bacteriaOrgs.map((org) => {
                    const code = getMediumSpec(org.expectedMedium).code;
                    return (
                      <option key={org.id} value={org.id}>
                        {org.scientificName} ({code})
                      </option>
                    );
                  })}
                </optgroup>
                <optgroup label={t('compendial.groupFungi')}>
                  {fungiOrgs.map((org) => {
                    const code = getMediumSpec(org.expectedMedium).code;
                    return (
                      <option key={org.id} value={org.id}>
                        {org.scientificName} ({code})
                      </option>
                    );
                  })}
                </optgroup>
              </select>
            </div>

            {/* Active Source Title + Quick Aseptic Actions */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-800 truncate">
                {activeSourceSpec ? loc(activeSourceSpec.name) : activeSourceShort}
              </span>
              {selectedSource === 'tsb-broth' && (tsbNeckFlamedBefore || tsbNeckFlamedAfter) && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md shrink-0 inline-flex items-center gap-0.5">
                  <CheckCircle2 className="w-3 h-3" />
                  {tsbNeckFlamedAfter ? '2/2' : '1/2'}
                </span>
              )}
              {selectedSource === 'slant-agar' && (slantNeckFlamedBefore || slantNeckFlamedAfter) && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md shrink-0 inline-flex items-center gap-0.5">
                  <CheckCircle2 className="w-3 h-3" />
                  {slantNeckFlamedAfter ? '2/2' : '1/2'}
                </span>
              )}
            </div>

            {/* Source-Specific 1-Tap Tactile Action Row */}
            {(selectedSource === 'tsb-broth' || selectedSource === 'slant-agar') && (
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="mobile-source-cap-btn"
                  onClick={() =>
                    selectedSource === 'tsb-broth'
                      ? onToggleTsbCap()
                      : onToggleSlantCap()
                  }
                  className={`h-10 rounded-xl border text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                    (selectedSource === 'tsb-broth' ? tsbUncapped : slantUncapped)
                      ? 'bg-sky-50 border-sky-300 text-sky-800'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {(selectedSource === 'tsb-broth' ? tsbUncapped : slantUncapped) ? (
                    <LockOpen className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">
                    {(selectedSource === 'tsb-broth' ? tsbUncapped : slantUncapped)
                      ? t('freeform.tubeCapClose')
                      : t('freeform.tubeCapOpen')}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="mobile-source-flame-neck-btn"
                  disabled={
                    !(selectedSource === 'tsb-broth' ? tsbUncapped : slantUncapped)
                  }
                  onClick={() => onTapFlameNeck(selectedSource)}
                  className={`h-10 rounded-xl border text-[11px] font-extrabold inline-flex items-center justify-center gap-1 ${
                    !(selectedSource === 'tsb-broth' ? tsbUncapped : slantUncapped)
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t('studio.flameNeckBtn')}</span>
                </button>

                <button
                  type="button"
                  data-testid="mobile-source-dip-btn"
                  onClick={() => handleDipAndClose(selectedSource)}
                  className={`tactile-btn h-10 rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                    (selectedSource === 'tsb-broth' ? tsbUncapped : slantUncapped)
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t('studio.dipLoopBtn')}</span>
                </button>
              </div>
            )}

            {selectedSource === 'master-plate' && (
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="mobile-master-lid-btn"
                  onClick={onToggleMasterLid}
                  className={`h-10 rounded-xl border text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                    masterLidOpen
                      ? 'bg-sky-50 border-sky-300 text-sky-800'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {masterLidOpen ? (
                    <LockOpen className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">
                    {masterLidOpen
                      ? t('freeform.closeLidBtn')
                      : t('freeform.openLidBtn')}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="mobile-master-cool-btn"
                  disabled={!masterLidOpen}
                  onClick={onTapCoolOnEdge}
                  className={`h-10 rounded-xl border text-[11px] font-extrabold inline-flex items-center justify-center gap-1 ${
                    !masterLidOpen
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-sky-50 border-sky-300 text-sky-800 cursor-pointer'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t('studio.coolEdgeBtn')}</span>
                </button>

                <button
                  type="button"
                  data-testid="mobile-master-pick-btn"
                  onClick={() => handleDipAndClose('master-plate')}
                  className={`tactile-btn h-10 rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                    masterLidOpen
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t('studio.pickColonyBtn')}</span>
                </button>
              </div>
            )}

            {selectedSource === 'clinical-swab' && (
              <button
                type="button"
                data-testid="mobile-equip-swab-btn"
                disabled={swabDisposed}
                onClick={() => handleDipAndClose('clinical-swab')}
                className={`tactile-btn h-10 w-full rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 ${
                  swabDisposed
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : isSwabEquipped
                      ? 'bg-amber-500 border-amber-600 text-white cursor-pointer'
                      : 'bg-sky-500 border-sky-600 text-white cursor-pointer'
                }`}
              >
                <span>
                  {swabDisposed
                    ? t('workbench.swabDisposed')
                    : isSwabEquipped
                      ? t('studio.swabEquippedBadge')
                      : t('studio.equipSwabBtn')}
                </span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* SINGLE-ROW COMPACT STUDIO TOOL DOCK (Visual SVG Lab Instruments — keeps Petri dish ~65%+ of mobile viewport!) */}
      <div className="w-full px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-6px_24px_rgba(15,23,42,0.06)] touch-none select-none">
        <div className="grid grid-cols-5 gap-1.5 max-w-md mx-auto touch-none select-none">
          {/* TILE 1: Source Selector / Dip Popover & Drag-to-Sample Target */}
          <button
            ref={sourceButtonRef}
            type="button"
            data-testid="mobile-dock-source"
            onClick={() => {
              labAudio.playClick();
              setSourceOpen((v) => !v);
            }}
            aria-expanded={sourceOpen}
            className={`relative h-[68px] rounded-2xl border-2 px-1 flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer touch-none select-none ${
              sourceDropHover
                ? 'bg-emerald-50 border-emerald-500 text-emerald-950 scale-105 ring-4 ring-emerald-300/75 shadow-md'
                : sourceOpen
                  ? 'bg-sky-50 border-sky-500 text-sky-900 shadow-sm'
                  : nextTargetCue === 'source'
                    ? 'bg-emerald-50/70 border-emerald-400 text-emerald-950 ring-2 ring-emerald-300/80 animate-pulse'
                    : isSwabEquipped
                      ? 'bg-amber-50 border-amber-400 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300'
            }`}
          >
            {sourceReadyDot && (
              <span className="absolute top-1 end-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
            )}
            <SourceVesselGraphic
              sourceId={selectedSource}
              isOpen={sourceReadyDot}
              className="w-7 h-7"
            />
            <span className="font-lab-mono text-[9.5px] font-extrabold leading-none">
              {activeSourceShort}
            </span>
            <span className="text-[8.5px] font-bold text-slate-500 leading-none truncate max-w-full">
              {t('studio.dockSourceShort')}
            </span>
          </button>

          {/* TILE 2: Inoculating Loop — Drag directly across bench OR tap to equip */}
          <button
            type="button"
            data-testid="mobile-dock-loop"
            onPointerDown={(e) => {
              setSourceOpen(false);
              onStartDragLoop(e);
            }}
            style={{ touchAction: 'none' }}
            className={`relative h-[68px] rounded-2xl border-2 px-1 flex flex-col items-center justify-center gap-0.5 overflow-hidden transition-all cursor-grab active:cursor-grabbing touch-none select-none ${
              isDraggingLoop
                ? 'opacity-45 bg-sky-50 border-sky-500 ring-2 ring-sky-300'
                : thermalState === 'red-hot'
                  ? 'bg-rose-50 border-rose-500 text-rose-800 ring-2 ring-rose-300/60'
                  : thermalState === 'cooling'
                    ? 'bg-amber-50 border-amber-400 text-amber-900'
                    : isLoopEquipped
                      ? loopHasInoculum
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-200/70'
                        : 'bg-sky-50 border-sky-500 text-sky-900 ring-2 ring-sky-200/70'
                      : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            {/* Compact Corner Live Thermal °C Readout */}
            <span
              dir="ltr"
              data-testid="mobile-loop-temp"
              className={`font-lab-mono text-[9px] font-extrabold leading-none tabular-nums pointer-events-none ${
                thermalState === 'red-hot'
                  ? 'text-rose-600'
                  : thermalState === 'cooling'
                    ? 'text-amber-700'
                    : loopHasInoculum || loopSterile
                      ? 'text-emerald-700'
                      : 'text-slate-600'
              }`}
            >
              {loopTempC}°C
            </span>

            {/* Realistic Visual Inoculating Loop SVG (Handle + Nichrome Wire + Glowing/Loaded Ring) */}
            <InoculatingLoopGraphic
              tempC={loopTempC}
              thermalState={thermalState}
              hasInoculum={loopHasInoculum}
              className="w-[56px] h-[22px] pointer-events-none"
            />

            <span className="text-[9.5px] font-extrabold leading-none truncate max-w-full pointer-events-none">
              {t('studio.dockLoopShort')}
            </span>

            {isCooling && (
              <div className="absolute inset-x-1.5 bottom-0.5 h-1 bg-slate-200 rounded-full overflow-hidden pointer-events-none">
                <div
                  className={`h-full rounded-full ${
                    thermalState === 'red-hot' ? 'bg-rose-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.round(coolingProgress * 100)}%` }}
                />
              </div>
            )}
          </button>

          {/* TILE 3: Bunsen Burner (Auto-ignites when loop dragged over OR press-and-hold) */}
          <div className="relative h-[68px] overflow-hidden rounded-2xl touch-none">
            <button
              ref={flameButtonRef}
              type="button"
              data-testid="mobile-dock-flame"
              onPointerDown={(e) => {
                e.preventDefault();
                setSourceOpen(false);
                flameDownAtRef.current = Date.now();
                onStartHoldFlame(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                onEndHoldFlame();
              }}
              onPointerLeave={() => {
                onEndHoldFlame();
              }}
              onPointerCancel={() => {
                onEndHoldFlame();
              }}
              style={{ touchAction: 'none' }}
              className={`w-full h-full rounded-2xl border-2 px-1 flex flex-col items-center justify-end pb-1 gap-0.5 touch-none select-none transition-all cursor-pointer overflow-hidden ${
                flameDropHover || isHoldingFlame
                  ? 'bg-gradient-to-b from-amber-100 to-sky-100 border-amber-500 text-blue-950 scale-105 ring-4 ring-amber-300/75 shadow-inner'
                  : nextTargetCue === 'burner'
                    ? 'bg-sky-50 border-sky-400 text-sky-950 ring-2 ring-sky-300/80 animate-pulse'
                    : burnerLit
                      ? 'bg-sky-50/90 border-sky-400 text-sky-950 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300'
              }`}
            >
              <BunsenBurnerGraphic
                lit={burnerLit || flameDropHover}
                isHoldingFlame={isHoldingFlame || flameDropHover}
                className="w-9 h-10 pointer-events-none"
              />
              <span className="text-[9px] font-extrabold leading-none truncate max-w-full pointer-events-none">
                {isHoldingFlame || flameDropHover
                  ? '850°C'
                  : t('studio.dockFlameShort')}
              </span>
            </button>

            {/* Compact Inset Corner Power Button to Extinguish Burner Cleanly (stays strictly inside tile bounds) */}
            {burnerLit && (
              <button
                type="button"
                data-testid="mobile-burner-off-btn"
                aria-label={t('workbench.extinguishBurner')}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleBurner();
                }}
                className="absolute top-1 end-1 w-[18px] h-[18px] rounded-full bg-slate-900/90 hover:bg-slate-900 text-white border border-white/80 shadow-xs flex items-center justify-center cursor-pointer z-10"
              >
                <Power className="w-2.5 h-2.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* TILE 4: Incubate Plate */}
          <button
            ref={incubatorButtonRef}
            type="button"
            data-testid="mobile-dock-incubate"
            onClick={() => {
              setSourceOpen(false);
              onOpenIncubator();
            }}
            className={`h-[68px] rounded-2xl border-2 px-1 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer touch-none select-none ${
              incubatorDropHover
                ? 'bg-emerald-500 border-emerald-600 text-white scale-105 ring-4 ring-emerald-300 shadow-md'
                : nextTargetCue === 'incubator'
                  ? 'bg-emerald-500 border-emerald-600 text-white ring-2 ring-emerald-300 animate-pulse shadow-sm'
                  : canIncubate
                    ? 'bg-emerald-500 border-emerald-600 text-white shadow-sm'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <Thermometer className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="text-[9.5px] font-extrabold leading-none truncate max-w-full">
              {t('studio.dockIncubateShort')}
            </span>
          </button>

          {/* TILE 5: LabPad (Integrated into Dock Row -> Zero Overlap!) */}
          <button
            type="button"
            data-testid="mobile-dock-labpad"
            onClick={() => {
              setSourceOpen(false);
              labAudio.playClick();
              onToggleLabPad();
            }}
            aria-expanded={labPadOpen}
            className={`relative h-[68px] rounded-2xl border-2 px-1 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
              labPadOpen
                ? 'bg-sky-600 border-sky-700 text-white'
                : 'bg-slate-900 border-sky-400/70 text-white'
            }`}
          >
            <Tablet
              className={`w-5 h-5 shrink-0 ${
                labPadOpen ? 'text-white' : 'text-sky-400'
              }`}
              aria-hidden="true"
            />
            <span className="text-[9.5px] font-extrabold leading-none">
              LabPad
            </span>
            {labPadBadgeCount > 0 && !labPadOpen && (
              <span className="absolute top-1 end-1 font-lab-mono text-[8.5px] px-1 rounded-full bg-amber-400 text-slate-950 font-extrabold leading-tight">
                {labPadBadgeCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

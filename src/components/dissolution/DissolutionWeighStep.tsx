import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, FlaskConical, RotateCcw, Undo2 } from 'lucide-react';
import {
  DISSOLUTION_SALT_TARGET_G,
  DISSOLUTION_WEIGH_BOAT_TARE_G,
  DissolutionState,
  getDissolutionBalanceReadoutG,
  isSaltMassInSpec,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import {
  AnalyticalBalanceChassis,
  StainlessSpatulaGraphic,
  WeighBoatGraphic,
  usePowderGrainCanvas,
} from '../common/AnalyticalBalanceKit';
import { ChemText } from '../common/ChemText';

interface DissolutionWeighStepProps {
  state: DissolutionState;
  isExamMode: boolean;
  compact?: boolean;
  onPlaceBoat: () => void;
  onTare: () => void;
  onOpenJarCap: () => void;
  onScoopSalt: (amountG?: number) => void;
  onPourSaltGrain: (dropG: number) => void;
  onReturnSaltToJar: (removeG?: number) => void;
  onTransferBoatToBeaker: () => void;
}

type DragKind = 'boat' | 'spatula' | 'filled_boat';

interface ActiveDrag {
  kind: DragKind;
  x: number;
  y: number;
  overPan: boolean;
  overJar: boolean;
  overBeaker: boolean;
}

/**
 * Dissolution Stage 1, Step 1 — Tactile Analytical Balance (reuses HPLC balance kit).
 * Flow:
 * 1) Drag/tap weigh boat onto pan (shows 2.45 g plastic tare mass)
 * 2) Tap TARE (0.00 g) — Exam mode permits skipping and records boat-mass error
 * 3) Twist open KH₂PO₄ cap -> scoop with stainless spatula (~1.0 g normal, ~0.08 g micro near target)
 * 4) Drag spatula over pan for real-time powder stream; overshoot can be scooped BACK into jar!
 * 5) Drag filled weigh boat straight into the 1,000 mL prep beaker (cascading crystals!).
 */
export function DissolutionWeighStep({
  state,
  isExamMode,
  compact = false,
  onPlaceBoat,
  onTare,
  onOpenJarCap,
  onScoopSalt,
  onPourSaltGrain,
  onReturnSaltToJar,
  onTransferBoatToBeaker,
}: DissolutionWeighStepProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const boatOnPan = Boolean(state.boatOnPan);
  const tared = Boolean(state.balanceTared);
  const jarOpen = Boolean(state.jarCapOpen);
  const spatulaG = state.spatulaSaltG ?? 0;
  const readoutG = getDissolutionBalanceReadoutG(state);
  const massInSpec = isSaltMassInSpec(state.saltWeighedG);
  const isOver = state.saltWeighedG > DISSOLUTION_SALT_TARGET_G + 0.1;
  const canTransfer = boatOnPan && state.saltWeighedG >= 0.5 && !state.saltAddedToVessel;

  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const [isPouring, setIsPouring] = useState(false);
  const [transferringAnim, setTransferringAnim] = useState(false);

  const panRef = useRef<HTMLDivElement>(null);
  const jarRef = useRef<HTMLDivElement>(null);
  const beakerRef = useRef<HTMLButtonElement>(null);
  const grainCanvasRef = useRef<HTMLCanvasElement>(null);
  const pourIntervalRef = useRef<number | null>(null);
  const transferTimerRef = useRef<number | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePtrRef = useRef<{
    pointerId: number;
    kind: DragKind;
    el: HTMLElement | null;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  usePowderGrainCanvas(grainCanvasRef, isPouring);

  useEffect(() => {
    return () => {
      if (pourIntervalRef.current !== null) {
        window.clearInterval(pourIntervalRef.current);
      }
      if (transferTimerRef.current !== null) {
        window.clearTimeout(transferTimerRef.current);
      }
    };
  }, []);

  // Continuous pouring stream while loaded spatula hovers over the weigh boat pan
  useEffect(() => {
    const activePour =
      drag?.kind === 'spatula' && drag.overPan && boatOnPan && spatulaG > 0;
    setIsPouring(activePour);

    if (activePour) {
      if (pourIntervalRef.current !== null) return;
      pourIntervalRef.current = window.setInterval(() => {
        const cur = stateRef.current;
        if ((cur.spatulaSaltG ?? 0) <= 0) return;
        labAudio.playPowderPour();
        const nearTarget =
          cur.saltWeighedG >= DISSOLUTION_SALT_TARGET_G - 0.9 &&
          cur.saltWeighedG <= DISSOLUTION_SALT_TARGET_G + 0.5;
        onPourSaltGrain(nearTarget ? 0.08 : 0.25);
      }, 120);
    } else if (pourIntervalRef.current !== null) {
      window.clearInterval(pourIntervalRef.current);
      pourIntervalRef.current = null;
    }

    return () => {
      if (pourIntervalRef.current !== null) {
        window.clearInterval(pourIntervalRef.current);
        pourIntervalRef.current = null;
      }
    };
  }, [drag?.kind, drag?.overPan, boatOnPan, spatulaG, onPourSaltGrain]);

  const hitRect = (el: HTMLElement | null, x: number, y: number, pad = 20) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  };

  const triggerTransferAnimation = () => {
    if (!canTransfer || transferringAnim) return;
    labAudio.playPowderPour();
    setTransferringAnim(true);
    transferTimerRef.current = window.setTimeout(() => {
      setTransferringAnim(false);
      onTransferBoatToBeaker();
    }, 420);
  };

  const updateDrag = (kind: DragKind, x: number, y: number) => {
    const overPan = hitRect(panRef.current, x, y, 24);
    const overJar = hitRect(jarRef.current, x, y, 20);
    const overBeaker = hitRect(beakerRef.current, x, y, 28);

    // Dragging spatula into open KH₂PO₄ jar scoops a fresh ~1.05 g load (or returns overshoot!)
    if (kind === 'spatula' && overJar && stateRef.current.jarCapOpen) {
      if ((stateRef.current.spatulaSaltG ?? 0) < 0.2) {
        const nearTarget =
          stateRef.current.saltWeighedG >= DISSOLUTION_SALT_TARGET_G - 0.85;
        labAudio.playPowderPour();
        onScoopSalt(nearTarget ? 0.35 : 1.05);
      }
    }

    setDrag({ kind, x, y, overPan, overJar, overBeaker });
  };

  const finishDrag = (x: number, y: number) => {
    const ptr = activePtrRef.current;
    if (!ptr) return;
    activePtrRef.current = null;
    if (ptr.el) safeReleasePointerCapture(ptr.el, ptr.pointerId);

    const overPan = hitRect(panRef.current, x, y, 24);
    const overJar = hitRect(jarRef.current, x, y, 20);
    const overBeaker = hitRect(beakerRef.current, x, y, 28);

    if (ptr.kind === 'boat' && (overPan || !ptr.moved)) {
      labAudio.playClick();
      onPlaceBoat();
    } else if (ptr.kind === 'spatula') {
      if (overJar && stateRef.current.saltWeighedG > DISSOLUTION_SALT_TARGET_G + 0.05 && (stateRef.current.spatulaSaltG ?? 0) > 0) {
        labAudio.playClick();
        onReturnSaltToJar(0.25);
      } else if (!ptr.moved && stateRef.current.jarCapOpen && boatOnPan) {
        // Gentle tap smart fallback: adds micro-dose if loaded, or scoops from jar if empty
        if ((stateRef.current.spatulaSaltG ?? 0) > 0) {
          labAudio.playPowderPour();
          const near =
            stateRef.current.saltWeighedG >= DISSOLUTION_SALT_TARGET_G - 0.8;
          onPourSaltGrain(near ? 0.08 : 0.95);
        } else {
          labAudio.playClick();
          onScoopSalt(
            stateRef.current.saltWeighedG >= DISSOLUTION_SALT_TARGET_G - 0.8
              ? 0.4
              : 1.05
          );
        }
      }
    } else if (ptr.kind === 'filled_boat' && overBeaker && canTransfer) {
      triggerTransferAnimation();
    }

    setIsPouring(false);
    setDrag(null);
  };

  const startDrag = (kind: DragKind, e: React.PointerEvent<HTMLElement>) => {
    if (activePtrRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    safeSetPointerCapture(el, e.pointerId);
    activePtrRef.current = {
      pointerId: e.pointerId,
      kind,
      el,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    updateDrag(kind, e.clientX, e.clientY);
  };

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    const ptr = activePtrRef.current;
    if (!ptr || ptr.pointerId !== e.pointerId) return;
    if (Math.hypot(e.clientX - ptr.startX, e.clientY - ptr.startY) > 10) {
      ptr.moved = true;
    }
    updateDrag(ptr.kind, e.clientX, e.clientY);
  };

  const handleUp = (e: React.PointerEvent<HTMLElement>) => {
    const ptr = activePtrRef.current;
    if (!ptr || ptr.pointerId !== e.pointerId) return;
    finishDrag(e.clientX, e.clientY);
  };

  const handleCancel = (e: React.PointerEvent<HTMLElement>) => {
    const ptr = activePtrRef.current;
    if (ptr && ptr.el) safeReleasePointerCapture(ptr.el, e.pointerId);
    activePtrRef.current = null;
    setIsPouring(false);
    setDrag(null);
  };

  const lcdTone = state.saltAddedToVessel
    ? 'text-emerald-400'
    : !isExamMode && massInSpec && tared
      ? 'text-emerald-400'
      : !isExamMode && isOver
        ? 'text-rose-400'
        : boatOnPan && !tared
          ? 'text-amber-300'
          : 'text-sky-300';

  return (
    <div
      data-testid="diss-salt-balance"
      className="w-full h-full flex flex-col items-center justify-between gap-2 relative"
    >
      {/* Pharmacopeial Target Callout (strict Bidi isolation!) */}
      <div className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-xl bg-indigo-50/90 border border-indigo-200/80 text-[10.5px] font-bold text-indigo-950">
        <span className="inline-flex items-center gap-1 min-w-0 truncate">
          <span>{isAr ? 'الهدف:' : 'Target:'}</span>
          <span
            dir="ltr"
            className="font-lab-mono font-extrabold text-indigo-700 [unicode-bidi:isolate] whitespace-nowrap"
          >
            {DISSOLUTION_SALT_TARGET_G.toFixed(2)} g KH₂PO₄
          </span>
        </span>
        <span
          dir="ltr"
          className="font-lab-mono text-[9.5px] font-extrabold text-slate-600 [unicode-bidi:isolate] whitespace-nowrap shrink-0"
        >
          1000 mL → 900 mL
        </span>
      </div>

      {/* Main Balance Stage */}
      <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-2">
        {/* Draft-Shielded Analytical Balance Pan */}
        <div className="flex flex-col items-center w-full">
          <div
            ref={panRef}
            data-testid="diss-balance-pan"
            className={`relative rounded-t-3xl border-2 border-b-0 bg-gradient-to-b from-white/85 via-sky-50/35 to-slate-100/70 flex flex-col items-center justify-end transition-all ${
              compact ? 'w-56 h-30 pb-2 px-3' : 'w-60 sm:w-72 h-34 sm:h-40 pb-2.5 px-4'
            } ${
              drag?.overPan && (drag.kind === 'boat' || drag.kind === 'spatula')
                ? 'border-sky-400 ring-4 ring-sky-200/70'
                : 'border-slate-300'
            }`}
          >
            {/* Draft shield specular sheen */}
            <div className="pointer-events-none absolute inset-x-3 top-2 h-1 rounded-full bg-white/80" />
            <div className="pointer-events-none absolute top-3 bottom-3 start-2 w-1 rounded-full bg-white/55" />

            {/* Live Falling White Crystals Canvas (shared HPLC engine!) */}
            <canvas
              ref={grainCanvasRef}
              width={180}
              height={120}
              className="pointer-events-none absolute inset-x-0 top-1 mx-auto w-[180px] h-[120px] z-20"
            />

            {/* Target Tolerance hint (Training ONLY) */}
            {!isExamMode && (
              <div
                dir="ltr"
                className="absolute top-2 end-2.5 font-lab-mono text-[9.5px] font-bold text-slate-500 [unicode-bidi:isolate]"
              >
                6.80 ± 0.10 g
              </div>
            )}

            {/* Weigh Boat seated on pan */}
            {boatOnPan && !state.saltAddedToVessel ? (
              <div
                data-testid="diss-weigh-boat-pan"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  if (canTransfer) startDrag('filled_boat', e);
                }}
                onPointerMove={handleMove}
                onPointerUp={handleUp}
                onPointerCancel={handleCancel}
                onLostPointerCapture={handleCancel}
                className={`relative z-20 px-2 py-1 rounded-xl touch-none select-none transition-all ${
                  canTransfer ? 'cursor-grab active:cursor-grabbing hover:scale-[1.03]' : ''
                } ${drag?.kind === 'filled_boat' || transferringAnim ? 'opacity-25 scale-90' : ''}`}
              >
                <WeighBoatGraphic
                  label={
                    state.saltWeighedG > 0
                      ? `${state.saltWeighedG.toFixed(2)} g`
                      : isAr
                        ? 'قارب وزن'
                        : 'BOAT'
                  }
                  moundRatio={state.saltWeighedG / DISSOLUTION_SALT_TARGET_G}
                  highlightReady={!isExamMode && massInSpec && tared}
                  compact={compact}
                />
              </div>
            ) : state.saltAddedToVessel ? (
              <div className="mb-2 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-300 text-[10px] font-extrabold text-emerald-800 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isAr ? 'نُقل للدورق ✓' : 'In Beaker ✓'}</span>
              </div>
            ) : (
              <div className="mb-2 text-[10px] font-bold text-slate-400">
                {isAr ? 'ضع قارب الوزن هنا' : 'Place weigh boat here'}
              </div>
            )}

            {/* Brushed stainless pan + pedestal */}
            <div className="w-36 sm:w-44 h-2.5 rounded-full bg-gradient-to-r from-slate-400 via-slate-200 to-slate-400 border border-slate-400 shadow-xs" />
            <div className="w-6 h-2.5 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-500" />
          </div>

          <AnalyticalBalanceChassis
            chassisLabel="ANALYTICAL BALANCE · 0.01 g"
            primaryReadout={`${readoutG.toFixed(2)} g`}
            secondaryReadout={
              boatOnPan && !tared
                ? isAr
                  ? `قارب: ${DISSOLUTION_WEIGH_BOAT_TARE_G.toFixed(2)} g`
                  : `Boat: ${DISSOLUTION_WEIGH_BOAT_TARE_G.toFixed(2)} g`
                : isAr
                  ? 'KH₂PO₄ (0.05 M)'
                  : 'KH₂PO₄ (0.05 M)'
            }
            toneClass={lcdTone}
            tared={tared}
            onTare={() => {
              labAudio.playClick();
              onTare();
            }}
            tareTestId="diss-balance-tare-btn"
            displayTestId="diss-salt-mass"
            compact={compact}
            extraTopRight={
              isOver && !state.saltAddedToVessel ? (
                <button
                  type="button"
                  data-testid="diss-return-salt-btn"
                  onClick={() => {
                    labAudio.playClick();
                    onReturnSaltToJar(0.25);
                  }}
                  className="text-[9.5px] font-extrabold text-rose-600 hover:text-rose-800 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Undo2 className="w-3 h-3" />
                  <span>{isAr ? 'إرجاع زيادة' : 'Return'}</span>
                </button>
              ) : null
            }
          />
        </div>

        {/* Interactive Bench Tools Row: Weigh Boat | KH₂PO₄ Jar | Spatula | Prep Beaker Drop Target */}
        <div className="w-full grid grid-cols-4 gap-1.5 items-stretch">
          {/* 1. Empty Weigh Boat (drag or tap onto pan) */}
          <button
            type="button"
            data-testid="diss-weigh-boat-source"
            disabled={boatOnPan || state.saltAddedToVessel}
            onPointerDown={(e) => {
              if (!boatOnPan && !state.saltAddedToVessel) startDrag('boat', e);
            }}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleCancel}
            onLostPointerCapture={handleCancel}
            className={`rounded-xl border-2 px-1 py-1.5 flex flex-col items-center justify-center gap-1 text-center transition-all touch-none select-none ${
              boatOnPan || state.saltAddedToVessel
                ? 'bg-slate-50 border-slate-200 text-slate-400 opacity-55 cursor-not-allowed'
                : 'bg-white border-sky-400 hover:bg-sky-50 text-slate-800 cursor-grab active:cursor-grabbing ring-2 ring-sky-200/70'
            }`}
          >
            <div className="w-10 h-4 rounded-b-lg bg-gradient-to-b from-slate-200 to-slate-400 border border-slate-400" />
            <span className="text-[9.5px] font-extrabold leading-tight">
              {isAr ? 'قارب وزن' : 'Weigh Boat'}
            </span>
          </button>

          {/* 2. KH₂PO₄ Reagent Jar (tap cap to open; drop target for overshoot return!) */}
          <div
            ref={jarRef}
            data-testid="diss-kh2po4-jar"
            className={`rounded-xl border-2 px-1 py-1 flex flex-col items-center justify-center transition-all ${
              drag?.overJar && jarOpen
                ? 'border-sky-500 bg-sky-50 scale-[1.03]'
                : jarOpen
                  ? 'border-indigo-300 bg-indigo-50/60'
                  : 'border-amber-300 bg-amber-50/70'
            }`}
          >
            <button
              type="button"
              data-testid="diss-jar-cap-btn"
              onClick={() => {
                if (!jarOpen) {
                  labAudio.playCapTwist();
                  onOpenJarCap();
                } else if (boatOnPan && !state.saltAddedToVessel && spatulaG < 0.2) {
                  labAudio.playPowderPour();
                  onScoopSalt(
                    state.saltWeighedG >= DISSOLUTION_SALT_TARGET_G - 0.85 ? 0.35 : 1.05
                  );
                }
              }}
              className="flex flex-col items-center gap-0.5 cursor-pointer w-full"
            >
              <motion.div
                animate={jarOpen ? { y: -5, rotate: 22, opacity: 0.65 } : { y: 0, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className={`w-7 h-2.5 rounded-t-md border ${
                  jarOpen ? 'bg-slate-200 border-slate-400' : 'bg-indigo-600 border-indigo-800'
                }`}
              />
              <div className="w-9 h-8 rounded-lg bg-gradient-to-b from-amber-700 to-amber-900 border border-amber-950 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-x-0.5 bottom-0.5 h-3.5 rounded-b-md bg-white/90" />
                <span
                  dir="ltr"
                  className="relative z-10 font-lab-mono text-[6.5px] font-extrabold bg-white/95 px-0.5 rounded-xs text-slate-900"
                >
                  KH₂PO₄
                </span>
              </div>
              <span className="text-[9px] font-extrabold text-slate-700 leading-tight whitespace-nowrap">
                {jarOpen
                  ? isAr
                    ? 'اغرف'
                    : 'Scoop'
                  : isAr
                    ? 'افتح'
                    : 'Open'}
              </span>
            </button>
          </div>

          {/* 3. Draggable Stainless Spatula */}
          <div
            data-testid="diss-spatula-tool"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (!state.saltAddedToVessel) startDrag('spatula', e);
            }}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleCancel}
            onLostPointerCapture={handleCancel}
            className={`rounded-xl border-2 px-1 py-1.5 flex flex-col items-center justify-center gap-1 transition-all touch-none select-none ${
              state.saltAddedToVessel
                ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed'
                : spatulaG > 0
                  ? 'bg-emerald-50/70 border-emerald-400 cursor-grab active:cursor-grabbing ring-2 ring-emerald-200/70'
                  : 'bg-white border-slate-200 hover:border-sky-400 cursor-grab active:cursor-grabbing'
            }`}
          >
            <div className="h-5 flex items-center justify-center scale-[0.65]">
              <StainlessSpatulaGraphic loaded={spatulaG > 0} compact />
            </div>
            <span className="text-[9.5px] font-extrabold text-slate-800 leading-tight">
              {spatulaG > 0 ? (
                <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">
                  {spatulaG.toFixed(2)} g
                </span>
              ) : isAr ? (
                'ملعقة'
              ) : (
                'Spatula'
              )}
            </span>
          </div>

          {/* 4. Prep Beaker Drop Target (drag filled weigh boat here OR tap!) */}
          <button
            type="button"
            ref={beakerRef}
            data-testid="diss-prep-beaker-drop"
            disabled={!canTransfer}
            onClick={triggerTransferAnimation}
            className={`rounded-xl border-2 border-dashed px-1 py-1.5 flex flex-col items-center justify-center gap-1 text-center transition-all select-none ${
              drag?.kind === 'filled_boat' && drag.overBeaker
                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300 text-emerald-900 scale-[1.03]'
                : canTransfer
                  ? 'bg-sky-50 border-sky-400 text-sky-900 cursor-pointer ring-2 ring-sky-200/70'
                  : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-70'
            }`}
          >
            <FlaskConical className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
            <span className="text-[9px] font-extrabold leading-tight">
              {state.saltAddedToVessel
                ? isAr
                  ? 'تم النقل ✓'
                  : 'Done ✓'
                : isAr
                  ? 'للكأس'
                  : 'To Beaker'}
            </span>
          </button>
        </div>

        {/* Tiny coaching line (Training mode ONLY — hidden in Exam!) */}
        {!isExamMode && (
          <div className="w-full flex items-center justify-between gap-2 text-[10px] font-bold text-slate-500 px-1">
            <span className="truncate">
              {!boatOnPan
                ? isAr
                  ? '1) اسحب قارب الوزن إلى كفّة الميزان.'
                  : '1) Drag the weigh boat onto the pan.'
                : !tared
                  ? isAr
                    ? '2) اضغط TARE لتصفير كتلة القارب (0.00 g).'
                    : '2) Tap TARE to zero the boat mass (0.00 g).'
                  : !jarOpen
                    ? isAr
                      ? '3) اضغط غطاء KH₂PO₄ لفتحه.'
                      : '3) Tap the KH₂PO₄ cap to open.'
                    : state.saltWeighedG < 6.7
                      ? isAr
                        ? '4) اسحب الملعقة من العبوة إلى القارب.'
                        : '4) Drag the spatula from jar over the boat.'
                      : isOver
                        ? isAr
                          ? 'تجاوزت 6.80 g — اسحب الملعقة للعبوة أو اضغط إرجاع.'
                          : 'Overshot 6.80 g — scoop back to the jar.'
                        : !state.saltAddedToVessel
                          ? isAr
                            ? '5) اسحب قارب الوزن المملوء إلى الكأس.'
                            : '5) Drag the filled boat into the beaker.'
                          : isAr
                            ? 'ممتاز! انتقل إلى خطوة الماء والذوبان.'
                            : 'Great! Move on to Water & Dissolve.'}
            </span>
            {state.saltWeighedG > 0 && !state.saltAddedToVessel && (
              <button
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  onReturnSaltToJar(state.saltWeighedG);
                }}
                className="inline-flex items-center gap-0.5 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                title={isAr ? 'تفريغ القارب' : 'Clear boat'}
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Floating Drag Ghost */}
      {drag && (
        <div
          style={{
            left: `${drag.x}px`,
            top: `${drag.y}px`,
            transform:
              drag.kind === 'spatula' && drag.overPan
                ? 'translate(-50%, -80%) rotate(-30deg)'
                : drag.kind === 'filled_boat' && drag.overBeaker
                  ? 'translate(-50%, -50%) scale(1.06) rotate(-14deg)'
                  : 'translate(-50%, -50%)',
          }}
          className="fixed z-50 pointer-events-none"
        >
          {drag.kind === 'boat' ? (
            <WeighBoatGraphic label="BOAT" moundRatio={0} compact />
          ) : drag.kind === 'spatula' ? (
            <StainlessSpatulaGraphic loaded={spatulaG > 0} />
          ) : (
            <WeighBoatGraphic
              label={`${state.saltWeighedG.toFixed(2)} g`}
              moundRatio={state.saltWeighedG / DISSOLUTION_SALT_TARGET_G}
              highlightReady={massInSpec}
              compact
            />
          )}
        </div>
      )}

      {/* Subtle cascading powder transfer note */}
      {transferringAnim && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: -12, scale: 1 }}
            className="px-3.5 py-2 rounded-2xl bg-slate-900 text-white text-xs font-extrabold shadow-xl"
          >
            <ChemText>{`${state.saltWeighedG.toFixed(2)} g KH₂PO₄ → 1000 mL`}</ChemText>
          </motion.div>
        </div>
      )}
    </div>
  );
}

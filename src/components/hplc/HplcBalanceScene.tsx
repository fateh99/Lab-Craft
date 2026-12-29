import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Eraser, FlaskConical } from 'lucide-react';
import {
  FirstPersonHplcState,
  classifyFoilMass,
  getFirstPersonBalanceGrams,
} from '../../engine/hplcBenchEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useViewportLayout } from '../../hooks/useViewportLayout';
import { labAudio } from '../../utils/audio';

interface HplcBalanceSceneProps {
  bench: FirstPersonHplcState;
  onTare: () => void;
  onOpenCap: () => void;
  onScoopPowder: () => void;
  onPourGrain: (amountMg: number) => void;
  onClearFoil: () => void;
  onTransferFoilToFlask: () => void;
}

interface PowderGrain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface ActiveDrag {
  kind: 'spatula' | 'foil';
  x: number;
  y: number;
  overBottle: boolean;
  overFoil: boolean;
  overTransfer: boolean;
}

interface FlyingFoilArc {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

/**
 * Scene 1 — Studio Analytical Balance.
 * Centered high-craft Analytical Balance with Aluminum Foil, TARE key,
 * and live JetBrains Mono 0.0000 g LCD, flanked by twist-off Paracetamol bottle
 * and draggable stainless spatula with real-time falling powder grains.
 */
export function HplcBalanceScene({
  bench,
  onTare,
  onOpenCap,
  onScoopPowder,
  onPourGrain,
  onClearFoil,
  onTransferFoilToFlask,
}: HplcBalanceSceneProps) {
  const { t } = useI18n();
  const { isShortLandscape } = useViewportLayout();
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const [isPouring, setIsPouring] = useState(false);
  const [flyingFoil, setFlyingFoil] = useState<FlyingFoilArc | null>(null);

  const bottleRef = useRef<HTMLDivElement>(null);
  const foilZoneRef = useRef<HTMLDivElement>(null);
  const foilBoatRef = useRef<HTMLDivElement>(null);
  const transferZoneRef = useRef<HTMLButtonElement>(null);
  const grainCanvasRef = useRef<HTMLCanvasElement>(null);

  const benchRef = useRef(bench);
  benchRef.current = bench;
  const dragRef = useRef<ActiveDrag | null>(null);
  dragRef.current = drag;
  const activePointerRef = useRef<{
    pointerId: number;
    kind: 'spatula' | 'foil';
    capturedEl: HTMLElement | null;
  } | null>(null);
  const flyTimeoutRef = useRef<number | null>(null);

  const grainsRef = useRef<PowderGrain[]>([]);
  const pourIntervalRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const pouringRef = useRef(false);
  pouringRef.current = isPouring;

  const balanceGrams = getFirstPersonBalanceGrams(bench).toFixed(4);
  const foilClass = classifyFoilMass(bench.foilPowderMg);
  const canTransfer =
    bench.foilPowderMg > 0 && !bench.foilTransferredToFlask && !flyingFoil;

  useEffect(() => {
    return () => {
      if (flyTimeoutRef.current !== null) {
        window.clearTimeout(flyTimeoutRef.current);
      }
    };
  }, []);

  // On-demand Canvas animation for falling white Paracetamol grains onto foil
  useEffect(() => {
    const canvas = grainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const shouldRun = isPouring || grainsRef.current.length > 0;
    if (!shouldRun) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let alive = true;
    let lastTime = performance.now();

    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (pouringRef.current) {
        for (let i = 0; i < 4; i++) {
          grainsRef.current.push({
            x: w * 0.5 + (Math.random() - 0.5) * 18,
            y: 10 + Math.random() * 6,
            vx: (Math.random() - 0.5) * 28,
            vy: 60 + Math.random() * 85,
            size: 1.5 + Math.random() * 1.8,
            alpha: 0.95,
          });
        }
      }

      const next: PowderGrain[] = [];
      for (const g of grainsRef.current) {
        g.vy += 320 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        if (g.y < h - 10) {
          next.push(g);
          ctx.fillStyle = `rgba(255, 255, 255, ${g.alpha})`;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      grainsRef.current = next;

      if (pouringRef.current || grainsRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(frame);
    return () => {
      alive = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPouring]);

  // Continuous pouring stream while loaded spatula hovers over Aluminum Foil
  useEffect(() => {
    const hoveringFoilWithPowder =
      drag?.kind === 'spatula' &&
      drag.overFoil &&
      bench.spatulaPowderMg > 0;

    setIsPouring(hoveringFoilWithPowder);

    if (hoveringFoilWithPowder) {
      if (pourIntervalRef.current !== null) return;
      pourIntervalRef.current = window.setInterval(() => {
        if (benchRef.current.spatulaPowderMg <= 0) return;
        labAudio.playPowderPour();
        onPourGrain(2.5);
      }, 150);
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
  }, [drag?.kind, drag?.overFoil, bench.spatulaPowderMg, onPourGrain]);

  const hitRect = (
    el: HTMLElement | null,
    x: number,
    y: number,
    pad = 16
  ) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return (
      x >= r.left - pad &&
      x <= r.right + pad &&
      y >= r.top - pad &&
      y <= r.bottom + pad
    );
  };

  const updateDragFromPoint = (
    kind: 'spatula' | 'foil',
    clientX: number,
    clientY: number
  ) => {
    const overBottle =
      kind === 'spatula' && hitRect(bottleRef.current, clientX, clientY, 18);
    const overFoil =
      kind === 'spatula' && hitRect(foilZoneRef.current, clientX, clientY, 22);
    const overTransfer =
      kind === 'foil' && hitRect(transferZoneRef.current, clientX, clientY, 34);

    // Instant scoop when dragging spatula directly into open bottle
    if (
      overBottle &&
      benchRef.current.bottleCapOpen &&
      benchRef.current.spatulaPowderMg < 12
    ) {
      labAudio.playPowderPour();
      onScoopPowder();
    }

    setDrag({
      kind,
      x: clientX,
      y: clientY,
      overBottle,
      overFoil,
      overTransfer,
    });
  };

  const finishActiveDrag = (clientX: number, clientY: number) => {
    const active = activePointerRef.current;
    if (!active) return;
    activePointerRef.current = null;

    if (active.capturedEl) {
      try {
        if (active.capturedEl.hasPointerCapture(active.pointerId)) {
          active.capturedEl.releasePointerCapture(active.pointerId);
        }
      } catch {
        // Ignore release errors on synthetic pointers
      }
    }

    if (
      active.kind === 'foil' &&
      hitRect(transferZoneRef.current, clientX, clientY, 40)
    ) {
      labAudio.playPowderPour();
      onTransferFoilToFlask();
    }

    setIsPouring(false);
    setDrag(null);
  };

  const startDrag = (
    kind: 'spatula' | 'foil',
    e: React.PointerEvent<HTMLElement>
  ) => {
    if (activePointerRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    labAudio.playClick();

    const targetEl = e.currentTarget;
    try {
      targetEl.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events may not support capture
    }

    activePointerRef.current = {
      pointerId: e.pointerId,
      kind,
      capturedEl: targetEl,
    };

    updateDragFromPoint(kind, e.clientX, e.clientY);

    const onWindowMove = (ev: PointerEvent) => {
      const cur = activePointerRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      updateDragFromPoint(cur.kind, ev.clientX, ev.clientY);
    };

    const onWindowUp = (ev: PointerEvent) => {
      const cur = activePointerRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowUp);
      finishActiveDrag(ev.clientX, ev.clientY);
    };

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowUp);
  };

  const handleCapturedPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const cur = activePointerRef.current;
    if (!cur || e.pointerId !== cur.pointerId) return;
    e.preventDefault();
    updateDragFromPoint(cur.kind, e.clientX, e.clientY);
  };

  const handleCapturedPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const cur = activePointerRef.current;
    if (!cur || e.pointerId !== cur.pointerId) return;
    e.preventDefault();
    finishActiveDrag(e.clientX, e.clientY);
  };

  // Smart mobile tap fallback: animate aluminum foil flying smoothly into the 100 mL volumetric flask
  const handleTapTransferToFlask = () => {
    if (!canTransfer) return;
    labAudio.playPowderPour();

    const fromRect = foilBoatRef.current?.getBoundingClientRect();
    const toRect = transferZoneRef.current?.getBoundingClientRect();

    if (fromRect && toRect) {
      setFlyingFoil({
        fromX: fromRect.left + fromRect.width / 2,
        fromY: fromRect.top + fromRect.height / 2,
        toX: toRect.left + toRect.width / 2,
        toY: toRect.top + toRect.height / 2,
      });
      flyTimeoutRef.current = window.setTimeout(() => {
        setFlyingFoil(null);
        onTransferFoilToFlask();
      }, 420);
    } else {
      onTransferFoilToFlask();
    }
  };

  // Powder mound visual scale on aluminum foil (0..1)
  const moundRatio = Math.min(1, bench.foilPowderMg / 65);

  return (
    <div
      data-testid="hplc-scene-balance"
      className={`w-full h-full flex flex-col items-center justify-between px-3 sm:px-6 pb-2 relative overflow-hidden ${
        isShortLandscape ? 'pt-1' : 'pt-2'
      }`}
    >
      {/* Main Open Studio Stage: Hero Analytical Balance centered; flanks stack cleanly into a compact row below on mobile */}
      <div
        className={`flex-1 min-h-0 w-full max-w-5xl flex flex-col md:flex-row items-center justify-center relative ${
          isShortLandscape ? 'gap-4' : 'gap-3 sm:gap-6 md:gap-8 lg:gap-12'
        }`}
      >
        {/* CENTER HERO: High-Craft Studio Analytical Balance */}
        <div className="order-1 md:order-2 flex flex-col items-center relative shrink-0">
          {/* Glass Draft Shield Chamber */}
          <div
            ref={foilZoneRef}
            data-testid="hplc-balance-pan"
            className={`relative rounded-t-3xl border-2 border-b-0 bg-gradient-to-b from-white/75 via-sky-50/30 to-slate-100/60 backdrop-blur-[2px] flex flex-col items-center justify-end transition-all ${
              isShortLandscape
                ? 'w-56 h-32 pb-2.5 px-3'
                : 'w-56 sm:w-72 h-36 sm:h-52 pb-3.5 sm:pb-4 px-4'
            } ${
              drag?.overFoil
                ? 'border-sky-400 ring-4 ring-sky-200/70'
                : 'border-slate-300/90'
            }`}
          >
            {/* Draft shield specular rim */}
            <div className="pointer-events-none absolute inset-x-3 top-2 h-1 rounded-full bg-white/80" />
            <div className="pointer-events-none absolute top-4 bottom-4 start-2.5 w-1.5 rounded-full bg-white/50" />

            {/* Live Falling Powder Grains Canvas */}
            <canvas
              ref={grainCanvasRef}
              width={180}
              height={130}
              className="pointer-events-none absolute inset-x-0 top-2 mx-auto w-[180px] h-[130px] z-20"
            />

            {/* Target Hint Chip inside Chamber */}
            <div
              dir="ltr"
              className="absolute top-2.5 end-3 font-lab-mono text-[10px] font-bold text-slate-400"
            >
              50.0 ± 1.5 mg
            </div>

            {/* Draggable Aluminum Foil Boat + Growing White Powder Mound */}
            <div
              ref={foilBoatRef}
              data-testid="hplc-foil-boat"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (canTransfer) startDrag('foil', e);
              }}
              onPointerMove={handleCapturedPointerMove}
              onPointerUp={handleCapturedPointerUp}
              onPointerCancel={handleCapturedPointerUp}
              className={`relative z-20 flex flex-col items-center px-3 py-2 -my-1.5 rounded-2xl touch-none select-none transition-all ${
                canTransfer
                  ? 'cursor-grab active:cursor-grabbing hover:scale-[1.04]'
                  : ''
              } ${
                drag?.kind === 'foil' || flyingFoil
                  ? 'opacity-25 scale-90'
                  : ''
              }`}
            >
              {/* Growing Paracetamol Powder Mound */}
              {bench.foilPowderMg > 0 && (
                <motion.div
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{
                    scale: 0.65 + moundRatio * 0.55,
                    opacity: 1,
                  }}
                  transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                  className="w-20 sm:w-24 h-7 sm:h-9 -mb-2.5 rounded-t-full bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300/80 shadow-xs relative z-10 pointer-events-none"
                />
              )}

              {/* Folded Aluminum Foil Weighing Boat */}
              <div
                className={`w-28 sm:w-36 h-8 sm:h-9 rounded-b-xl rounded-t-xs bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 border border-slate-400 shadow-md flex items-center justify-center pointer-events-none ${
                  canTransfer
                    ? 'ring-2 ring-emerald-400 shadow-emerald-200/60'
                    : ''
                }`}
              >
                <span className="font-lab-mono text-[10px] font-extrabold text-slate-700 tracking-wide">
                  AL FOIL
                </span>
              </div>
            </div>

            {/* Brushed Stainless Steel Weighing Pan + Pedestal */}
            <div className="w-36 sm:w-44 h-2.5 rounded-full bg-gradient-to-r from-slate-400 via-slate-200 to-slate-400 border border-slate-400 shadow-xs mt-0.5" />
            <div className="w-6 h-3 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-500" />
          </div>

          {/* Sleek Analytical Balance Chassis + Digital LCD + TARE Key */}
          <div
            className={`rounded-2xl bg-gradient-to-b from-white via-slate-50 to-slate-200 border-2 border-slate-300 shadow-xl flex flex-col relative z-10 ${
              isShortLandscape
                ? 'w-64 px-3 py-2 gap-1.5'
                : 'w-64 sm:w-84 px-3.5 sm:px-5 py-2.5 sm:py-3 gap-2'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                dir="ltr"
                data-testid="balance-chassis-label"
                className="font-lab-mono text-[9px] sm:text-[10px] font-extrabold text-slate-600 tracking-tight whitespace-nowrap"
              >
                ANALYTICAL BALANCE • 0.0001 g
              </span>
              {bench.foilPowderMg > 0 && (
                <button
                  type="button"
                  data-testid="hplc-clear-foil-btn"
                  onClick={() => {
                    labAudio.playClick();
                    onClearFoil();
                  }}
                  className="text-[10px] font-bold text-slate-500 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eraser className="w-3 h-3" aria-hidden="true" />
                  <span>{t('hplcStudio.clearFoilLabel')}</span>
                </button>
              )}
            </div>

            {/* High-Contrast Monospace LCD + Physical TARE Key */}
            <div
              className={`rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2.5 shadow-inner ${
                isShortLandscape ? 'px-2.5 py-1.5' : 'px-3 py-2 sm:py-2.5'
              }`}
            >
              <div className="flex flex-col leading-none">
                <span
                  dir="ltr"
                  data-testid="balance-display-grams"
                  className={`font-lab-mono text-xl sm:text-2xl font-extrabold tabular-nums ${
                    foilClass === 'ideal'
                      ? 'text-emerald-400'
                      : foilClass === 'over'
                        ? 'text-rose-400'
                        : foilClass === 'under'
                          ? 'text-amber-300'
                          : 'text-sky-300'
                  }`}
                >
                  {balanceGrams} g
                </span>
                <span
                  dir="ltr"
                  data-testid="balance-display-mg"
                  className="font-lab-mono text-[11px] font-bold text-slate-400 tabular-nums mt-1"
                >
                  {bench.foilPowderMg.toFixed(1)} mg
                </span>
              </div>

              <button
                type="button"
                data-testid="balance-tare-key"
                onClick={() => {
                  labAudio.playClick();
                  onTare();
                }}
                className={`tactile-btn h-10 px-3.5 rounded-xl font-lab-mono text-xs font-extrabold cursor-pointer ${
                  bench.balanceTared
                    ? 'bg-emerald-600 border-emerald-700 text-white'
                    : 'bg-sky-500 hover:bg-sky-400 border-sky-600 text-white ring-2 ring-sky-300/80'
                }`}
              >
                TARE
              </button>
            </div>
          </div>

          {/* Soft Studio Contact Shadow under Balance */}
          <div
            className={`rounded-full studio-contact-shadow ${
              isShortLandscape ? 'w-60 h-2.5 mt-0.5' : 'w-64 sm:w-88 h-4 sm:h-5 mt-1'
            }`}
          />
        </div>

        {/* MOBILE TOOL ROW (<md) / UNWRAPPED FLANKS (md+) */}
        <div className="order-2 md:contents w-full flex items-center justify-center gap-3 px-1">
          {/* START FLANK: Paracetamol API Bottle (Tap cap to unscrew) */}
          <div
            ref={bottleRef}
            data-testid="hplc-bottle-zone"
            className={`md:order-1 flex flex-col items-center gap-1.5 sm:gap-2 transition-transform duration-200 shrink-0 ${
              drag?.overBottle && bench.bottleCapOpen ? 'scale-105' : ''
            }`}
          >
            <button
              type="button"
              data-testid="hplc-bottle-cap"
              onClick={() => {
                if (!bench.bottleCapOpen) {
                  labAudio.playCapTwist();
                  onOpenCap();
                }
              }}
              className="relative flex flex-col items-center group cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500 rounded-2xl p-1"
              aria-label={t('hplcStudio.twistCapHint')}
            >
              {/* Screw Cap — animates unscrewing & lifting aside */}
              <motion.div
                animate={
                  bench.bottleCapOpen
                    ? { y: -14, x: 20, rotate: 28, opacity: 0.7 }
                    : { y: 0, x: 0, rotate: 0, opacity: 1 }
                }
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className={`w-11 sm:w-14 h-4.5 sm:h-6 rounded-t-lg border-2 shadow-sm relative z-10 ${
                  bench.bottleCapOpen
                    ? 'bg-slate-200 border-slate-400'
                    : 'bg-gradient-to-b from-sky-500 to-sky-700 border-sky-800 ring-4 ring-sky-200/70'
                }`}
              >
                <div className="absolute inset-x-1.5 top-1 bottom-1 flex justify-between opacity-35">
                  <span className="w-0.5 bg-white rounded-full" />
                  <span className="w-0.5 bg-white rounded-full" />
                  <span className="w-0.5 bg-white rounded-full" />
                  <span className="w-0.5 bg-white rounded-full" />
                </div>
              </motion.div>

              {/* Bottle Neck */}
              <div className="w-9 sm:w-12 h-2.5 sm:h-3 bg-gradient-to-r from-amber-800 via-amber-600 to-amber-900 border-x border-amber-950/50 relative">
                {bench.bottleCapOpen && (
                  <div className="absolute inset-x-1 top-0 h-2 rounded-full bg-white/95 shadow-inner" />
                )}
              </div>

              {/* Amber Glass API Bottle Body */}
              <div
                className={`rounded-2xl bg-gradient-to-br from-amber-600 via-amber-800 to-amber-950 border-2 shadow-xl relative overflow-hidden flex items-center justify-center transition-all ${
                  isShortLandscape ? 'w-20 h-24' : 'w-20 sm:w-28 h-24 sm:h-36'
                } ${
                  drag?.overBottle && bench.bottleCapOpen
                    ? 'border-sky-400 ring-4 ring-sky-300/60'
                    : 'border-amber-950/70'
                }`}
              >
                {/* Glass Specular Sheen */}
                <div className="absolute top-2 bottom-2 start-2 w-2 rounded-full bg-white/20" />
                {/* White Powder Visible Inside */}
                <div className="absolute inset-x-1 bottom-1 h-9 sm:h-14 rounded-b-xl bg-gradient-to-t from-slate-100 to-white/90 opacity-90" />
                {/* Clean Compendial Pharma Label */}
                <div className="relative z-10 w-[86%] rounded-lg bg-white/95 border border-slate-200 px-1 py-1 sm:px-1.5 sm:py-1.5 text-center shadow-xs">
                  <div className="font-lab-mono text-[7.5px] sm:text-[9px] font-extrabold text-sky-700 tracking-tight">
                    USP / BP API
                  </div>
                  <div className="text-[9px] sm:text-[11px] font-extrabold text-slate-900 leading-tight mt-0.5">
                    Paracetamol
                  </div>
                  <div className="font-lab-mono text-[7.5px] sm:text-[8px] text-slate-500">
                    C₈H₉NO₂ · 99.8%
                  </div>
                </div>
              </div>
              {/* Soft Studio Contact Shadow */}
              <div className="w-18 sm:w-26 h-2.5 sm:h-3 rounded-full studio-contact-shadow mt-1" />
            </button>

            <span
              className={`text-[10px] sm:text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                bench.bottleCapOpen
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-sky-50 text-sky-700 border border-sky-200'
              }`}
            >
              {bench.bottleCapOpen
                ? t('hplcStudio.capOpenBadge')
                : t('hplcStudio.twistCapHint')}
            </span>
          </div>

          {/* END FLANK: Draggable Stainless Spatula + Drag-to-Flask Transfer Target */}
          <div
            className={`md:order-3 flex flex-row md:flex-col items-stretch md:items-center shrink-0 ${
              isShortLandscape ? 'gap-2' : 'gap-2.5 sm:gap-4'
            }`}
          >
            {/* Draggable Stainless Micro-Spatula */}
            <div
              data-testid="hplc-spatula-tool"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => startDrag('spatula', e)}
              onPointerMove={handleCapturedPointerMove}
              onPointerUp={handleCapturedPointerUp}
              onPointerCancel={handleCapturedPointerUp}
              className={`rounded-2xl bg-white/90 border-2 shadow-sm flex flex-col items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none transition-all ${
                isShortLandscape
                  ? 'w-28 p-2 gap-1'
                  : 'w-28 sm:w-32 p-2.5 sm:p-3 gap-1.5 sm:gap-2'
              } ${
                drag?.kind === 'spatula'
                  ? 'opacity-40 border-sky-400'
                  : bench.spatulaPowderMg > 0
                    ? 'border-emerald-400 ring-2 ring-emerald-200/70'
                    : 'border-slate-200 hover:border-sky-400'
              }`}
            >
              {/* Visual Stainless Steel Spatula */}
              <div
                className={`relative w-full flex items-center justify-center pointer-events-none ${
                  isShortLandscape ? 'h-8' : 'h-9 sm:h-14'
                }`}
              >
                <div className="w-18 sm:w-24 h-2.5 rounded-full bg-gradient-to-r from-slate-500 via-slate-200 to-slate-400 border border-slate-400 shadow-xs relative flex items-center">
                  {/* Scoop Spoon Tip */}
                  <div className="absolute -end-1 w-6 h-3.5 rounded-full bg-gradient-to-b from-slate-200 to-slate-400 border border-slate-500" />
                  {bench.spatulaPowderMg > 0 && (
                    <div className="absolute -end-0.5 -top-2 w-4 h-3 rounded-t-full bg-white border border-slate-300 shadow-xs" />
                  )}
                </div>
              </div>
              <div className="text-center pointer-events-none">
                <div className="text-[11px] font-extrabold text-slate-800">
                  {t('hplcBench.itemSpatula')}
                </div>
                <div className="text-[9.5px] sm:text-[10px] font-semibold text-slate-500 leading-tight mt-0.5">
                  {bench.spatulaPowderMg > 0
                    ? t('hplcStudio.spatulaLoadedHint')
                    : t('hplcStudio.spatulaDragHint')}
                </div>
              </div>
            </div>

            {/* Drag Weighed Foil Here OR Tap Directly (Smart Mobile Fallback) -> Scene 2 */}
            <button
              type="button"
              ref={transferZoneRef}
              data-testid="hplc-transfer-flask-target"
              disabled={!canTransfer}
              onClick={handleTapTransferToFlask}
              className={`rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center transition-all select-none ${
                isShortLandscape
                  ? 'w-28 p-2 gap-1'
                  : 'w-28 sm:w-34 p-2.5 sm:p-3 gap-1.5'
              } ${
                drag?.kind === 'foil' && drag.overTransfer
                  ? 'bg-emerald-50 border-emerald-500 ring-4 ring-emerald-300/80 text-emerald-950 scale-105 shadow-lg'
                  : canTransfer
                    ? 'bg-sky-50/90 hover:bg-emerald-50/80 border-sky-400 hover:border-emerald-400 text-sky-900 cursor-pointer active:scale-95 shadow-sm ring-2 ring-sky-200/70'
                    : 'bg-slate-50/70 border-slate-200 text-slate-400 opacity-70 cursor-not-allowed'
              }`}
            >
              <div
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-colors ${
                  drag?.kind === 'foil' && drag.overTransfer
                    ? 'bg-emerald-500 text-white shadow-md'
                    : canTransfer
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'bg-slate-200 text-slate-400'
                }`}
              >
                <FlaskConical className="w-4.5 h-4.5 sm:w-5 sm:h-5" aria-hidden="true" />
              </div>
              <span className="text-[10px] sm:text-[11px] font-extrabold leading-tight">
                {t('hplcStudio.foilTargetLabel')}
              </span>
              {canTransfer && (
                <span
                  className={`text-[9px] font-bold leading-tight ${
                    drag?.kind === 'foil' && drag.overTransfer
                      ? 'text-emerald-700'
                      : 'text-sky-700'
                  }`}
                >
                  {t('hplcStudio.foilTransferHint')}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Floating Pointer-Tracked Drag Ghost */}
      {drag && (
        <div
          data-testid="hplc-drag-ghost"
          style={{
            left: `${drag.x}px`,
            top: `${drag.y}px`,
            transform:
              drag.kind === 'spatula' && drag.overFoil
                ? 'translate(-50%, -80%) rotate(-32deg)'
                : drag.kind === 'foil' && drag.overTransfer
                  ? 'translate(-50%, -50%) scale(1.08) rotate(-8deg)'
                  : 'translate(-50%, -50%)',
          }}
          className="fixed z-50 pointer-events-none transition-transform duration-100"
        >
          {drag.kind === 'spatula' ? (
            <div className="w-28 h-3.5 rounded-full bg-gradient-to-r from-slate-600 via-slate-200 to-slate-400 border border-slate-500 shadow-xl relative flex items-center">
              <div className="absolute -start-1.5 w-7 h-4 rounded-full bg-gradient-to-b from-slate-100 to-slate-400 border border-slate-500" />
              {bench.spatulaPowderMg > 0 && (
                <div className="absolute -start-0.5 -top-2.5 w-5 h-3.5 rounded-t-full bg-white border border-slate-300 shadow-sm" />
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center">
              {bench.foilPowderMg > 0 && (
                <div className="w-18 h-6 -mb-2 rounded-t-full bg-gradient-to-b from-white to-slate-100 border border-slate-300 shadow-sm" />
              )}
              <div
                className={`w-28 h-7 rounded-b-xl bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 border-2 shadow-2xl flex items-center justify-center ${
                  drag.overTransfer ? 'border-emerald-500 ring-4 ring-emerald-300/60' : 'border-sky-500'
                }`}
              >
                <span className="font-lab-mono text-[9px] font-extrabold text-slate-800">
                  AL FOIL · {bench.foilPowderMg.toFixed(1)} mg
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Smart Tap-to-Transfer Smooth Flying Foil Animation */}
      {flyingFoil && (
        <motion.div
          data-testid="hplc-flying-foil"
          initial={{
            left: flyingFoil.fromX,
            top: flyingFoil.fromY,
            scale: 1,
            rotate: 0,
            opacity: 1,
          }}
          animate={{
            left: flyingFoil.toX,
            top: flyingFoil.toY,
            scale: 0.72,
            rotate: -18,
            opacity: 0.9,
          }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          style={{ transform: 'translate(-50%, -50%)' }}
          className="fixed z-50 pointer-events-none flex flex-col items-center"
        >
          <div className="w-16 h-5 -mb-1.5 rounded-t-full bg-white border border-slate-300 shadow-xs" />
          <div className="w-24 h-6 rounded-b-xl bg-gradient-to-b from-slate-200 to-slate-400 border-2 border-emerald-500 shadow-xl flex items-center justify-center">
            <span className="font-lab-mono text-[8px] font-extrabold text-slate-700">
              AL FOIL
            </span>
          </div>
        </motion.div>
      )}
    </div>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  AnalyticalBalanceChassis,
  StainlessSpatulaGraphic,
  WeighBoatGraphic,
  usePowderGrainCanvas,
} from '../common/AnalyticalBalanceKit';
import { ASPIRIN_CONSTANTS } from '../../engine/aspirinEngine';

export interface AspirinBalancePanelProps {
  /** Reagent name on weigh boat label (e.g., "Salicylic Acid" or "Dry Aspirin") */
  label: string;
  /** Target mass in grams (shown ONLY in Training Mode) */
  targetMassG: number | null;
  /** Current physical powder mass sitting on the weigh boat (g) */
  massG: number;
  /** True if learner explicitly pressed TARE */
  tared: boolean;
  /** Active mode — hides target window hint in Exam Mode */
  mode: 'training' | 'exam';
  isAr: boolean;
  /** True once boat has been dragged into flask / accepted */
  transferred: boolean;
  /** Optional read-only final weighing mode (just TARE + place crystals on pan!) */
  readOnlyWeigh?: boolean;
  onTare: () => void;
  onChangeMassG: (nextG: number, skippedTare: boolean) => void;
  onTransferToFlask: () => void;
  testId?: string;
}

/**
 * Standard A Analytical Balance Panel directly reusing shared HPLC `AnalyticalBalanceKit`:
 * - Draft-shielded enclosure
 * - Physical hardware TARE button (skipping carries +1.245 g boat offset & logs error!)
 * - Draggable / holdable stainless spatula with falling crystalline grain canvas
 * - Overshoot scoop-back reset (never flat "Weigh Sample" HTML buttons!)
 */
export const AspirinBalancePanel: React.FC<AspirinBalancePanelProps> = ({
  label,
  targetMassG,
  massG,
  tared,
  mode,
  isAr,
  transferred,
  readOnlyWeigh = false,
  onTare,
  onChangeMassG,
  onTransferToFlask,
  testId = 'aspirin-balance-panel',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPouring, setIsPouring] = useState(false);
  const [fineMode, setFineMode] = useState(false);
  const pourIntervalRef = useRef<number | null>(null);
  const massRef = useRef(massG);
  massRef.current = massG;
  const taredRef = useRef(tared);
  taredRef.current = tared;

  usePowderGrainCanvas(canvasRef, isPouring);

  const stopPour = useCallback(() => {
    setIsPouring(false);
    if (pourIntervalRef.current !== null) {
      window.clearInterval(pourIntervalRef.current);
      pourIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopPour();
  }, [stopPour]);

  const startPour = useCallback(() => {
    if (readOnlyWeigh || transferred) return;
    setIsPouring(true);
    if (pourIntervalRef.current !== null) return;
    pourIntervalRef.current = window.setInterval(() => {
      const step = fineMode ? 0.02 : 0.11;
      const next = Number(Math.min(4.5, massRef.current + step).toFixed(3));
      onChangeMassG(next, !taredRef.current);
    }, 90);
  }, [fineMode, onChangeMassG, readOnlyWeigh, transferred]);

  const scoopBack = useCallback(() => {
    if (readOnlyWeigh || transferred || massG <= 0) return;
    const next = Number(Math.max(0, massG - (fineMode ? 0.02 : 0.12)).toFixed(3));
    onChangeMassG(next, !tared);
  }, [fineMode, massG, onChangeMassG, readOnlyWeigh, tared, transferred]);

  // Displayed LCD mass includes weigh-boat offset when NOT tared!
  const displayedG = tared ? massG : massG + ASPIRIN_CONSTANTS.boatTareMassG;
  const withinTarget =
    targetMassG !== null && Math.abs(massG - targetMassG) <= 0.08 && tared;
  const toneClass =
    transferred
      ? 'text-emerald-400'
      : withinTarget && mode === 'training'
      ? 'text-emerald-400'
      : !tared
      ? 'text-amber-300'
      : 'text-sky-300';

  const moundRatio = targetMassG
    ? Math.min(1.2, massG / Math.max(0.2, targetMassG))
    : Math.min(1.2, massG / 2.2);

  return (
    <div
      data-testid={testId}
      className="rounded-2xl border border-slate-300 bg-gradient-to-b from-slate-100 to-slate-200/80 p-3 flex flex-col items-center gap-2.5 shadow-xs"
    >
      {/* Glass Draft-Shield Chamber with falling crystalline grain canvas */}
      <div className="relative w-full max-w-[290px] h-[118px] rounded-t-2xl rounded-b-md border-2 border-slate-300/90 bg-gradient-to-b from-white/75 via-sky-50/25 to-slate-200/45 flex flex-col items-center justify-end pb-2.5 overflow-hidden">
        {/* Specular vertical glass streak */}
        <div className="absolute inset-y-0 start-3 w-4 bg-white/35 pointer-events-none" />

        {/* Real HPLC-style falling grain canvas */}
        <canvas
          ref={canvasRef}
          width={180}
          height={96}
          className="absolute inset-x-0 top-1 mx-auto pointer-events-none"
        />

        {/* Interactive Spatula over pan (hold to dose, drag down/hold!) */}
        {!readOnlyWeigh && !transferred && (
          <div
            role="button"
            tabIndex={0}
            aria-label={isAr ? 'اضغط مطولاً بالملعقة لسكب المسحوق' : 'Hold spatula to dose powder'}
            data-testid={`${testId}-spatula`}
            onPointerDown={(e) => {
              e.stopPropagation();
              startPour();
            }}
            onPointerUp={stopPour}
            onPointerLeave={stopPour}
            onPointerCancel={stopPour}
            className="absolute top-3 end-4 cursor-grab active:cursor-grabbing active:rotate-12 transition-transform select-none flex flex-col items-center gap-1"
            style={{ touchAction: 'none' }}
          >
            <StainlessSpatulaGraphic loaded={!isPouring} compact />
            <span className="text-[9px] font-extrabold text-slate-700 bg-white/90 rounded px-1.5 py-0.5 border border-slate-300">
              {isAr ? 'اضغط مطولاً للسكب' : 'Hold spatula'}
            </span>
          </div>
        )}

        {/* Folded Weigh Boat + Powder Mound (draggable/tappable to transfer into flask!) */}
        <div
          role="button"
          tabIndex={0}
          data-testid={`${testId}-boat`}
          onClick={() => {
            if (massG > 0.05 && !transferred) onTransferToFlask();
          }}
          className={`relative z-10 ${
            massG > 0.05 && !transferred ? 'cursor-grab active:scale-95' : 'cursor-default'
          } transition-transform`}
        >
          <WeighBoatGraphic
            label={label}
            moundRatio={transferred ? 0 : moundRatio}
            highlightReady={withinTarget && !transferred}
            compact
          />
        </div>

        {/* Steel pan disc */}
        <div className="w-28 h-1.5 rounded-full bg-gradient-to-r from-slate-400 via-slate-200 to-slate-500 border border-slate-500 -mt-0.5" />
      </div>

      {/* Shared HPLC Analytical Balance Chassis with hardware TARE key */}
      <AnalyticalBalanceChassis
        chassisLabel="ANALYTICAL BALANCE • 0.001 g"
        primaryReadout={`${displayedG.toFixed(3)} g`}
        secondaryReadout={
          !tared
            ? isAr
              ? 'طبق الوزن غير مصفّر!'
              : 'Boat tare active'
            : mode === 'training' && targetMassG !== null
            ? `Target: ${targetMassG.toFixed(2)} ± 0.05 g`
            : undefined
        }
        toneClass={toneClass}
        tared={tared}
        onTare={onTare}
        tareTestId={`${testId}-tare`}
        displayTestId={`${testId}-readout`}
        compact
      />

      {/* Tactile Fine Dosing / Scoop-Back / Transfer controls */}
      {!readOnlyWeigh && !transferred && (
        <div className="w-full max-w-[268px] flex items-center justify-between gap-1.5 text-[10.5px] font-extrabold">
          <button
            type="button"
            onClick={() => setFineMode((f) => !f)}
            className={`px-2 py-1 rounded-lg border cursor-pointer ${
              fineMode
                ? 'bg-sky-600 text-white border-sky-700'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {fineMode ? (isAr ? 'دقيق ×0.2' : 'Fine ×0.2') : isAr ? 'عادي' : 'Normal'}
          </button>

          <button
            type="button"
            onClick={scoopBack}
            className="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isAr ? 'سحب فائض' : 'Scoop back'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (massG > 0.05) onTransferToFlask();
            }}
            disabled={massG <= 0.05}
            className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white cursor-pointer"
          >
            {isAr ? 'نقل للدورق' : 'To flask'}
          </button>
        </div>
      )}

      {transferred && (
        <p className="text-[11px] font-extrabold text-emerald-800">
          {isAr ? 'تم نقل الطبق إلى الدورق بنجاح ✓' : 'Powder transferred to flask ✓'}
        </p>
      )}
    </div>
  );
};

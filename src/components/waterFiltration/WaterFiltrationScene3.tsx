import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Target,
  ZoomIn,
} from 'lucide-react';
import {
  WATER_WFI_ACTION_LIMIT_CFU,
  WaterColonyHue,
  WaterFiltrationState,
  WaterVerdictId,
} from '../../engine/waterFiltrationEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  MagnifiedBubbleShadow,
  MagnifiedColonyCounterModal,
  MagnifiedColonyItem,
} from '../studio/MagnifiedColonyCounterModal';

export interface WaterFiltrationScene3Props {
  state: WaterFiltrationState;
  onToggleColony: (colonyId: string) => void;
  onClearMarks: () => void;
  onSubmitVerdict: (verdict: WaterVerdictId) => void;
}

const COLONY_PALETTE: Record<
  WaterColonyHue,
  { fill: string; stroke: string; glow: string }
> = {
  cream: { fill: '#FEF3C7', stroke: '#D97706', glow: '#FDE68A' },
  'pale-yellow': { fill: '#FEF08A', stroke: '#CA8A04', glow: '#FACC15' },
  translucent: { fill: '#E0F2FE', stroke: '#0284C7', glow: '#7DD3FC' },
  pinkish: { fill: '#FCE7F3', stroke: '#DB2777', glow: '#F9A8D4' },
};

/**
 * Scene 3 — Gridded 0.45 µm Membrane Colony Counting & USP <1231> Verdict.
 *
 * Mobile UX (`100dvh`):
 * - Clean internal vertical scroll (`flex-1 min-h-0 overflow-y-auto pb-10`) so PASS/FAIL
 *   verdict buttons are NEVER cut off on mobile screens.
 * - Tapping the gridded membrane opens the Full-Screen Dark-Field Magnified Quebec Colony
 *   Counter Modal (with 1×/1.5×/2× zoom, 3.1 mm grid, tap-to-tally clicker, and Confirm Count).
 * - Confirming the count smoothly scrolls & highlights Part B (Live Counter + USP <1231>
 *   Action Limit ≤ 10 CFU / 100 mL + PASS / FAIL buttons).
 */
export function WaterFiltrationScene3({
  state,
  onToggleColony,
  onClearMarks,
  onSubmitVerdict,
}: WaterFiltrationScene3Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [countConfirmed, setCountConfirmed] = useState(false);
  const verdictRef = useRef<HTMLDivElement | null>(null);

  const liveCount = state.markedColonyIds.length;
  const markedSet = useMemo(() => new Set(state.markedColonyIds), [state.markedColonyIds]);
  const withinLimit = liveCount <= WATER_WFI_ACTION_LIMIT_CFU;

  // Reset confirmation if user resets to a fresh batch
  useEffect(() => {
    setCountConfirmed(false);
  }, [state.sampleCode]);

  const modalColonies: MagnifiedColonyItem[] = useMemo(
    () =>
      state.colonies.map((col, idx) => {
        const pal = COLONY_PALETTE[col.hue];
        return {
          id: col.id,
          x: col.x,
          y: col.y,
          r: col.radius,
          fill: pal.fill,
          stroke: pal.stroke,
          label: `${idx + 1} (${col.gridCell})`,
        };
      }),
    [state.colonies]
  );

  const unsmoothedBubbles: MagnifiedBubbleShadow[] = useMemo(
    () =>
      state.trappedBubbles
        .filter((b) => !b.smoothed)
        .map((b) => ({
          id: b.id,
          x: b.x,
          y: b.y,
          radius: b.radius,
        })),
    [state.trappedBubbles]
  );

  const handleConfirmCount = () => {
    setCounterModalOpen(false);
    setCountConfirmed(true);
    window.setTimeout(() => {
      verdictRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-6 pt-1 pb-10">
      <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center md:items-start justify-center gap-3 sm:gap-5">
        {/* ==================== PART A: TAP-TO-MAGNIFY GRIDDED 0.45 µm MEMBRANE ==================== */}
        <div
          data-tour="water-colony-grid"
          className="w-full max-w-md md:flex-1 flex flex-col items-center gap-2.5"
        >
          {countConfirmed ? (
            /* Compact Confirmed Membrane Card on Mobile + Full View on Desktop */
            <div className="w-full flex flex-col items-center gap-2.5">
              {/* Compact confirmed banner on mobile so PASS/FAIL buttons stay immediately visible */}
              <div
                data-testid="water-confirmed-count-card"
                className="w-full md:hidden rounded-2xl bg-slate-900 border border-emerald-500/50 p-3 flex items-center justify-between gap-3 text-white"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'تم تأكيد عدّ الغشاء الشبكي' : 'Membrane Count Confirmed'}</span>
                  </div>
                  <div
                    dir="ltr"
                    className="font-lab-mono text-lg font-extrabold text-white tabular-nums mt-0.5"
                  >
                    {liveCount} CFU / 100 mL
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="water-open-magnifier-btn"
                  onClick={() => {
                    labAudio.playClick();
                    setCounterModalOpen(true);
                  }}
                  className="h-10 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'تعديل العدّ' : 'Recount'}</span>
                </button>
              </div>

              {/* Desktop full circular membrane remains visible alongside Part B */}
              <button
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  setCounterModalOpen(true);
                }}
                aria-label={
                  isAr
                    ? 'افتح عدّاد كيبيك المكبّر لإعادة فحص الغشاء الشبكي 0.45 ميكرومتر'
                    : 'Open Magnified Quebec Counter to re-inspect 0.45 micron gridded membrane'
                }
                className="hidden md:flex group relative w-full max-w-[360px] aspect-square rounded-full bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-100/90 border-[6px] border-emerald-300 shadow-lg p-3.5 items-center justify-center select-none cursor-pointer"
              >
                <MembranePreviewSvg
                  state={state}
                  markedSet={markedSet}
                  isAr={isAr}
                />
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 h-8 px-3 rounded-xl bg-slate-900/90 group-hover:bg-slate-900 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-md whitespace-nowrap">
                  <ZoomIn className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'تكبير وإعادة العدّ' : 'Magnify & Recount'}</span>
                </span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid="water-open-magnifier-btn"
              onClick={() => {
                labAudio.playClick();
                setCounterModalOpen(true);
              }}
              className="group w-full rounded-3xl bg-slate-900 hover:bg-slate-900/95 border-2 border-slate-700 hover:border-cyan-400/70 p-3.5 sm:p-4 flex flex-col items-center gap-3 transition-colors cursor-pointer"
            >
              <div className="relative w-[210px] sm:w-[270px] md:w-[320px] aspect-square rounded-full bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-100/90 border-[5px] border-slate-600 shadow-lg p-2.5 sm:p-3 flex items-center justify-center select-none">
                <MembranePreviewSvg
                  state={state}
                  markedSet={markedSet}
                  isAr={isAr}
                />
              </div>

              <div className="flex flex-col items-center gap-1.5 text-center">
                <span className="h-10 px-4 rounded-xl bg-cyan-500 group-hover:bg-cyan-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm whitespace-nowrap">
                  <ZoomIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isAr
                      ? 'اضغط لتكبير الغشاء وعدّ المستعمرات'
                      : 'Tap Membrane to Magnify & Count'}
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-slate-300">
                  {isAr
                    ? 'يفتح عدّاد كيبيك المكبّر بملء الشاشة مع تكبير حتى 2× ونقرة عدّ صوتية'
                    : 'Opens Full-Screen Dark-Field Quebec Counter with 2× zoom & audio clicker'}
                </span>
              </div>
            </button>
          )}
        </div>

        {/* ==================== PART B: LIVE COUNTER, USP <1231> LIMIT & PASS/FAIL VERDICT ==================== */}
        <div
          ref={verdictRef}
          className={`w-full max-w-md md:w-84 lg:w-96 rounded-3xl bg-white border shadow-sm p-3.5 sm:p-4 flex flex-col gap-3 transition-colors ${
            countConfirmed ? 'border-emerald-300 ring-2 ring-emerald-100' : 'border-slate-200'
          }`}
        >
          {/* Live Counter Readout */}
          <div className="rounded-2xl bg-slate-900 text-white p-3 sm:p-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-slate-400">
                {isAr ? 'العدّ الحي للمستعمرات' : 'Live Colony Counter'}
              </div>
              <div
                dir="ltr"
                data-testid="water-live-counter"
                className="font-lab-mono text-2xl sm:text-3xl font-extrabold text-sky-400 tabular-nums leading-tight"
              >
                {liveCount}{' '}
                <span className="text-xs font-bold text-slate-300">
                  CFU / 100 mL
                </span>
              </div>
            </div>

            <button
              type="button"
              data-testid="water-clear-count-btn"
              onClick={() => {
                labAudio.playClick();
                onClearMarks();
              }}
              disabled={liveCount === 0}
              aria-label={isAr ? 'تصفير العدّاد' : 'Reset Colony Counter'}
              title={isAr ? 'تصفير العدّاد' : 'Reset Counter'}
              className="h-10 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isAr ? 'تصفير' : 'Clear'}</span>
            </button>
          </div>

          {/* Compendial Limit Reference Card */}
          <div className="rounded-2xl bg-sky-50/80 border border-sky-200 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="inline-flex items-center gap-1.5 font-extrabold text-sky-900">
              <Target className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
              <span>
                {isAr ? 'حد مياه الحقن (WFI)' : 'USP <1231> WFI Limit'}
              </span>
            </div>
            <span
              dir="ltr"
              className="font-lab-mono font-extrabold text-sky-800 tabular-nums"
            >
              ≤ {WATER_WFI_ACTION_LIMIT_CFU} CFU / 100 mL
            </span>
          </div>

          {/* Quick Live Status Line (Text + Icon, never hue-only) */}
          <div
            className={`text-xs font-extrabold inline-flex items-center gap-1.5 ${
              withinLimit ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {withinLimit ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {withinLimit
                ? isAr
                  ? `العدد الحالي (${liveCount}) ضمن الحد المسموح ≤ 10 CFU / 100 mL`
                  : `Current count (${liveCount}) is within ≤ 10 CFU / 100 mL`
                : isAr
                  ? `العدد الحالي (${liveCount}) يتجاوز حد الإجراء (> 10 CFU / 100 mL)`
                  : `Current count (${liveCount}) exceeds action limit (> 10 CFU / 100 mL)`}
            </span>
          </div>

          {/* Verdict Action Buttons (Generous Touch Targets & Zero Clipping) */}
          <div className="grid grid-cols-1 gap-2.5 pt-1">
            <button
              type="button"
              data-testid="water-verdict-pass-btn"
              onClick={() => onSubmitVerdict('pass')}
              className="tactile-btn h-12 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
              <span>
                {isAr ? 'مطابق للمواصفة / PASS' : 'Within Limit / PASS'}
              </span>
            </button>

            <button
              type="button"
              data-testid="water-verdict-fail-btn"
              onClick={() => onSubmitVerdict('fail')}
              className="tactile-btn h-12 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 border-rose-800 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <ShieldAlert className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
              <span>
                {isAr ? 'تجاوز الحد — مرفوض / FAIL (OOS)' : 'Exceeds Limit — FAIL (OOS)'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Full-Screen Dark-Field Magnified Quebec Colony Counter Modal */}
      <MagnifiedColonyCounterModal
        open={counterModalOpen}
        mode="membrane"
        testIdPrefix="water-quebec"
        title={
          isAr
            ? `عدّاد كيبيك المكبّر — غشاء ${state.sampleCode}`
            : `Quebec Magnified Counter — ${state.sampleCode} Membrane`
        }
        subtitle={
          isAr
            ? 'غشاء شبكي 0.45 µm على وسط R2A · حد مياه الحقن ≤ 10 CFU / 100 mL'
            : '0.45 µm gridded membrane on R2A agar · WFI action limit ≤ 10 CFU / 100 mL'
        }
        unitLabel="CFU / 100 mL"
        colonies={modalColonies}
        markedIds={state.markedColonyIds}
        liveCount={liveCount}
        bubbles={unsmoothedBubbles}
        onToggleColony={onToggleColony}
        onClearMarks={onClearMarks}
        onConfirm={handleConfirmCount}
        onClose={() => setCounterModalOpen(false)}
      />
    </div>
  );
}

function MembranePreviewSvg({
  state,
  markedSet,
  isAr,
}: {
  state: WaterFiltrationState;
  markedSet: Set<string>;
  isAr: boolean;
}) {
  return (
    <div className="w-full h-full rounded-full bg-white border-2 border-sky-300/90 shadow-inner relative overflow-hidden">
      <svg
        viewBox="0 0 260 260"
        direction="ltr"
        style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
        className="w-full h-full"
        role="img"
        aria-label={
          isAr
            ? 'غشاء الترشيح الشبكي 0.45 ميكرومتر على وسط R2A'
            : '0.45 micron gridded membrane on R2A agar'
        }
      >
        <circle cx="130" cy="130" r="128" fill="#FAFDFC" />
        {[38, 68, 99, 130, 161, 192, 222].map((pos) => (
          <React.Fragment key={pos}>
            <line x1={pos} y1="8" x2={pos} y2="252" stroke="#94A3B8" strokeWidth="0.9" opacity="0.55" />
            <line x1="8" y1={pos} x2="252" y2={pos} stroke="#94A3B8" strokeWidth="0.9" opacity="0.55" />
          </React.Fragment>
        ))}
        {['A', 'B', 'C', 'D', 'E', 'F'].map((col, idx) => (
          <text
            key={col}
            x={53 + idx * 30.8}
            y="52"
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="700"
            fill="#94A3B8"
          >
            {col}
          </text>
        ))}
        {state.trappedBubbles
          .filter((b) => !b.smoothed)
          .map((bub) => (
            <circle
              key={bub.id}
              cx={130 + bub.x * 112}
              cy={130 + bub.y * 112}
              r={bub.radius * 1.4}
              fill="#BAE6FD"
              opacity="0.32"
              stroke="#38BDF8"
              strokeDasharray="3 2"
            />
          ))}
        {state.colonies.map((col) => {
          const cx = 130 + col.x * 108;
          const cy = 130 + col.y * 108;
          const pal = COLONY_PALETTE[col.hue];
          const marked = markedSet.has(col.id);
          return (
            <g key={col.id}>
              {marked && (
                <circle cx={cx} cy={cy} r={col.radius + 5.5} fill="#0EA5E9" opacity="0.22" />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={col.radius}
                fill={pal.fill}
                stroke={marked ? '#0284C7' : pal.stroke}
                strokeWidth={marked ? 2 : 1.3}
              />
              {marked && (
                <circle cx={cx} cy={cy} r="3" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.2" />
              )}
            </g>
          );
        })}
        {state.colonies.length === 0 && (
          <text
            x="130"
            y="134"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#64748B"
            opacity="0.75"
          >
            {isAr ? 'لا توجد مستعمرات ظاهرة (0 CFU)' : 'No Visible Colonies (0 CFU)'}
          </text>
        )}
      </svg>
    </div>
  );
}

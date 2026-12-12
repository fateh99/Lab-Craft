import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  ShieldCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import { Language } from '../../types/lab';
import {
  GPT_TRACKS,
  GptPlateId,
  GptState,
  isGptScene2Complete,
} from '../../engine/gptEngine';
import {
  MagnifiedColonyCounterModal,
  MagnifiedColonyItem,
} from '../studio/MagnifiedColonyCounterModal';
import { GptPlateVisual, getGptPlateShortLabel } from './GptPlateVisual';

interface GptScene2CountingProps {
  lang: Language;
  state: GptState;
  onToggleColonyMark: (plateId: 'test' | 'control', colonyId: string) => void;
  onClearMarks: (plateId: 'test' | 'control') => void;
  onOpticalScan: (plateId: 'test' | 'control') => void;
  onConfirmPlateCount: (plateId: 'test' | 'control') => void;
  onConfirmNegativeControl: (observedSterile: boolean) => void;
  onAdvanceToScene3: () => void;
}

export const GptScene2Counting: React.FC<GptScene2CountingProps> = ({
  lang,
  state,
  onToggleColonyMark,
  onClearMarks,
  onOpticalScan,
  onConfirmPlateCount,
  onConfirmNegativeControl,
  onAdvanceToScene3,
}) => {
  const isAr = lang === 'ar';
  const profile = GPT_TRACKS[state.trackId];

  const [activeCounterPlate, setActiveCounterPlate] = useState<'test' | 'control' | null>(null);
  const [negModalOpen, setNegModalOpen] = useState(false);

  const sceneComplete = isGptScene2Complete(state);

  const activeColonies: MagnifiedColonyItem[] = useMemo(() => {
    if (!activeCounterPlate) return [];
    return state.plates[activeCounterPlate].colonies.map((c) => ({
      id: c.id,
      x: c.x,
      y: c.y,
      r: c.r,
      fill: profile.colonyFill,
      stroke: profile.colonyStroke,
    }));
  }, [activeCounterPlate, state.plates, profile.colonyFill, profile.colonyStroke]);

  const completedCount =
    (state.plates.test.confirmedCount !== null ? 1 : 0) +
    (state.plates.control.confirmedCount !== null ? 1 : 0) +
    (state.negativeObservedSterile !== null ? 1 : 0);

  const plateCards: Array<{
    id: GptPlateId;
    badge: string;
    subtitle: string;
  }> = [
    {
      id: 'test',
      badge: isAr ? 'الدفعة الجديدة' : 'New Test Batch',
      subtitle: isAr
        ? 'اضغط لفتح عدّاد كيبيك المكبّر وعدّ المستعمرات'
        : 'Tap to open Quebec Colony Counter & tally CFU',
    },
    {
      id: 'control',
      badge: isAr ? 'الدفعة المرجعية المعتمدة' : 'Approved Control Batch',
      subtitle: isAr
        ? 'اضغط للعدّ والتحقق من شرط اللقاح (≤ 100 CFU)'
        : 'Tap to count & verify ≤ 100 CFU inoculum',
    },
    {
      id: 'negative',
      badge: isAr ? 'الشاهد السالب (غير ملقّح)' : 'Negative Control (Uninoculated)',
      subtitle: isAr
        ? 'اضغط للفحص البصري وتأكيد العقامة (0 CFU)'
        : 'Tap to visually inspect sterility (0 CFU)',
    },
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">
      {/* Guidance Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              sceneComplete ? 'bg-emerald-500' : 'bg-sky-500 animate-pulse'
            }`}
          />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
            {sceneComplete
              ? isAr
                ? 'تم تثبيت عدّ الأطباق الثلاثة ✓ — انتقل لحساب نسبة الاسترداد (% Recovery)'
                : 'All 3 plates counted & verified ✓ — proceed to % Recovery & Batch Verdict'
              : isAr
              ? `اضغط على كل طبق لعدّ المستعمرات أو فحص الشاهد السالب (${completedCount}/3)`
              : `Tap each incubated plate to count colonies or verify Negative Control (${completedCount}/3)`}
          </p>
        </div>

        {sceneComplete && (
          <button
            type="button"
            data-testid="gpt-next-scene3"
            onClick={onAdvanceToScene3}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'نسبة الاسترداد والقرار ←' : 'Next: % Recovery & Verdict →'}
          </button>
        )}
      </div>

      {/* Side-by-Side 3 Incubated Plates Stage */}
      <div className="flex-1 min-h-0 overflow-y-auto pb-8">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-1">
          {plateCards.map((card) => {
            const plate = state.plates[card.id];
            const isConfirmed =
              card.id === 'negative'
                ? state.negativeObservedSterile !== null
                : plate.confirmedCount !== null;

            return (
              <button
                key={card.id}
                type="button"
                data-testid={`gpt-count-card-${card.id}`}
                onClick={() => {
                  if (card.id === 'negative') {
                    setNegModalOpen(true);
                  } else {
                    setActiveCounterPlate(card.id);
                  }
                }}
                className={`group text-start rounded-2xl bg-white border-2 p-3.5 sm:p-4 flex flex-col items-center gap-3 shadow-xs hover:shadow-md transition-all cursor-pointer ${
                  isConfirmed
                    ? 'border-emerald-400 bg-emerald-50/30'
                    : 'border-slate-200 hover:border-sky-400'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    {card.badge}
                  </span>
                  {isConfirmed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span dir="ltr" className="font-lab-mono tabular-nums">
                        {card.id === 'negative'
                          ? state.negativeObservedSterile
                            ? '0 CFU'
                            : '>0 CFU'
                          : `${plate.confirmedCount} CFU`}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 shrink-0">
                      {card.id === 'negative' ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <ZoomIn className="w-3.5 h-3.5" />
                      )}
                      <span>{isAr ? 'افحص' : 'Inspect'}</span>
                    </span>
                  )}
                </div>

                {/* High-contrast Plate Preview */}
                <div className="w-full max-w-[210px] aspect-square rounded-2xl bg-slate-950/95 border border-slate-800 p-2 flex items-center justify-center group-hover:border-sky-400/70 transition-colors">
                  <svg
                    viewBox="0 0 220 220"
                    direction="ltr"
                    className="w-full h-full"
                    aria-label={getGptPlateShortLabel(card.id, isAr)}
                  >
                    <GptPlateVisual
                      x={110}
                      y={108}
                      radius={88}
                      trackId={state.trackId}
                      plate={plate}
                      incubated={true}
                      highlight={isConfirmed}
                      isAr={isAr}
                    />
                  </svg>
                </div>

                <div className="w-full text-center space-y-1">
                  <p className="text-xs font-semibold text-slate-600 leading-snug">
                    {card.subtitle}
                  </p>
                  <div className="text-[11px] font-bold text-slate-500">
                    {profile.mediumCode} · {profile.incubationTempLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Compendial Counting Reminder Banner */}
        <div className="max-w-5xl mx-auto mt-3 rounded-xl bg-slate-900 text-slate-100 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="font-semibold">
              {isAr
                ? `سلالة التحدي: ${profile.primaryStrain} (${profile.atccCode}) · اللقاح المرجعي يجب أن يكون ≤ 100 CFU والشاهد السالب 0 CFU.`
                : `Challenge strain: ${profile.primaryStrain} (${profile.atccCode}) · Control must be ≤ 100 CFU and Negative Control strictly 0 CFU.`}
            </span>
          </div>
          <span dir="ltr" className="font-lab-mono text-sky-300 font-bold">
            USP &lt;61&gt; / ISO 11133
          </span>
        </div>
      </div>

      {/* Full-Screen Dark-Field Magnified Quebec Colony Counter Modal */}
      {activeCounterPlate && (
        <MagnifiedColonyCounterModal
          open={true}
          mode="pour-plate"
          title={
            activeCounterPlate === 'test'
              ? isAr
                ? `عدّاد كيبيك المكبّر — الدفعة الجديدة (${profile.mediumCode})`
                : `Quebec Colony Counter — New Test Batch (${profile.mediumCode})`
              : isAr
              ? `عدّاد كيبيك المكبّر — الدفعة المرجعية (${profile.mediumCode})`
              : `Quebec Colony Counter — Approved Control Batch (${profile.mediumCode})`
          }
          subtitle={`${profile.primaryStrain} (${profile.atccCode}) · ${profile.incubationTempLabel}`}
          unitLabel="CFU"
          colonies={activeColonies}
          markedIds={state.plates[activeCounterPlate].markedIds}
          liveCount={state.plates[activeCounterPlate].markedIds.length}
          testIdPrefix={`gpt-quebec-${activeCounterPlate}`}
          onToggleColony={(colId) => onToggleColonyMark(activeCounterPlate, colId)}
          onClearMarks={() => onClearMarks(activeCounterPlate)}
          onOpticalScan={() => onOpticalScan(activeCounterPlate)}
          onConfirm={() => {
            onConfirmPlateCount(activeCounterPlate);
            setActiveCounterPlate(null);
          }}
          onClose={() => setActiveCounterPlate(null)}
        />
      )}

      {/* Negative Control Visual Sterility Inspection Modal */}
      {negModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="gpt-neg-inspector-modal"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setNegModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
                <h3 className="text-sm font-extrabold truncate">
                  {isAr
                    ? `فحص الشاهد السالب — ${profile.mediumCode}`
                    : `Negative Control Sterility Inspection — ${profile.mediumCode}`}
                </h3>
              </div>
              <button
                type="button"
                data-testid="gpt-neg-close"
                onClick={() => setNegModalOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex flex-col items-center gap-3.5 bg-slate-50">
              <div className="w-60 h-60 rounded-2xl bg-slate-950 border-2 border-slate-700 p-2 flex items-center justify-center shadow-inner">
                <svg viewBox="0 0 240 240" direction="ltr" className="w-full h-full">
                  <GptPlateVisual
                    x={120}
                    y={120}
                    radius={98}
                    trackId={state.trackId}
                    plate={state.plates.negative}
                    incubated={true}
                    isAr={isAr}
                  />
                </svg>
              </div>

              <p className="text-xs font-semibold text-slate-700 text-center leading-relaxed">
                {isAr
                  ? 'افحص سطح آغار الشاهد السالب غير الملقّح بعناية بحثاً عن أي مستعمرات ملوّثة قبل تثبيت النتيجة:'
                  : 'Inspect the uninoculated Negative Control agar surface carefully for any contaminant colonies before recording:'}
              </p>

              <div className="w-full grid grid-cols-1 gap-2">
                <button
                  type="button"
                  data-testid="gpt-neg-confirm-sterile"
                  onClick={() => {
                    onConfirmNegativeControl(true);
                    setNegModalOpen(false);
                  }}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? '0 CFU — معقّم تماماً (لا يوجد أي نمو)'
                      : '0 CFU — Sterile (No Growth Observed)'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="gpt-neg-confirm-contam"
                  onClick={() => {
                    onConfirmNegativeControl(false);
                    setNegModalOpen(false);
                  }}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'تلوث مرئي (> 0 CFU) — فشل العقامة'
                      : 'Contamination Visible (> 0 CFU) — Non-Sterile'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

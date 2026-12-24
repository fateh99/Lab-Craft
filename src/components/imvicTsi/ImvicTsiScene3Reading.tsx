import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  FlaskConical,
  Microscope,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  IMVIC_ORGANISM_LIST,
  ImvicOrganismId,
  ImvicSign,
  ImvicTsiState,
  ImvicTubeId,
  TsiSlantButtCode,
  getImvicOrganismProfile,
  isReadyToSubmitImvicTsi,
} from '../../engine/imvicTsiEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { ImvicTubeVisual } from './ImvicTubeVisual';

export interface ImvicTsiScene3ReadingProps {
  state: ImvicTsiState;
  isExamMode?: boolean;
  onInspectTube: (tube: ImvicTubeId) => void;
  onRecordImvic: (key: 'I' | 'M' | 'Vi' | 'C', sign: ImvicSign) => void;
  onRecordTsiSlantButt: (code: TsiSlantButtCode) => void;
  onRecordTsiGas: (sign: ImvicSign) => void;
  onRecordTsiH2s: (sign: ImvicSign) => void;
  onSelectOrganism: (org: ImvicOrganismId) => void;
  onSubmitVerdict: () => void;
}

const TUBE_ORDER: readonly ImvicTubeId[] = ['tryptone', 'mr', 'vp', 'citrate', 'tsi'];

const TUBE_META: ReadonlyArray<{
  id: ImvicTubeId;
  code: string;
  imvicKey?: 'I' | 'M' | 'Vi' | 'C';
  titleAr: React.ReactNode;
  titleEn: string;
}> = [
  {
    id: 'tryptone',
    code: 'I',
    imvicKey: 'I',
    titleAr: (
      <>
        الإندول (<span dir="ltr" className="inline-block [unicode-bidi:isolate]">I</span>)
      </>
    ),
    titleEn: 'Indole (Tryptone)',
  },
  {
    id: 'mr',
    code: 'M',
    imvicKey: 'M',
    titleAr: (
      <>
        أحمر الميثيل (<span dir="ltr" className="inline-block [unicode-bidi:isolate]">M</span>)
      </>
    ),
    titleEn: 'Methyl Red (MR)',
  },
  {
    id: 'vp',
    code: 'Vi',
    imvicKey: 'Vi',
    titleAr: (
      <>
        فوغس-بروسكاور (<span dir="ltr" className="inline-block [unicode-bidi:isolate]">Vi</span>)
      </>
    ),
    titleEn: 'Voges-Proskauer (VP)',
  },
  {
    id: 'citrate',
    code: 'C',
    imvicKey: 'C',
    titleAr: (
      <>
        سترات سيمونز (<span dir="ltr" className="inline-block [unicode-bidi:isolate]">C</span>)
      </>
    ),
    titleEn: 'Simmons Citrate',
  },
  {
    id: 'tsi',
    code: 'TSI',
    titleAr: (
      <>
        وسط <span dir="ltr" className="inline-block [unicode-bidi:isolate]">TSI</span> ثلاثي السكر
      </>
    ),
    titleEn: 'Triple Sugar Iron (TSI)',
  },
];

const IMVIC_KEYS: ReadonlyArray<{
  key: 'I' | 'M' | 'Vi' | 'C';
  tubeId: ImvicTubeId;
  labelAr: string;
}> = [
  { key: 'I', tubeId: 'tryptone', labelAr: 'إندول' },
  { key: 'M', tubeId: 'mr', labelAr: 'ميثيل' },
  { key: 'Vi', tubeId: 'vp', labelAr: 'فوغس' },
  { key: 'C', tubeId: 'citrate', labelAr: 'سترات' },
];

/** Isolates scientific tokens, codes, formulas & English terms inside RTL Arabic text */
const Ltr: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <span dir="ltr" className={`inline-block [unicode-bidi:isolate] ${className}`}>
    {children}
  </span>
);

/**
 * Scene 3 — Compact Side-by-Side Tube Inspection, Recording, IMViC+TSI Summary & Verdict.
 * Optimized for 390×844 Arabic RTL portrait so learners inspect the selected tube AND record
 * signs simultaneously without sacrificing viewport height.
 */
export function ImvicTsiScene3Reading({
  state,
  isExamMode = false,
  onInspectTube,
  onRecordImvic,
  onRecordTsiSlantButt,
  onRecordTsiGas,
  onRecordTsiH2s,
  onSelectOrganism,
  onSubmitVerdict,
}: ImvicTsiScene3ReadingProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [zoomOpen, setZoomOpen] = useState(false);

  const profile = getImvicOrganismProfile(state.targetOrganism);
  const activeTube: ImvicTubeId = state.inspectedTube ?? 'tsi';
  const activeMeta = TUBE_META.find((t) => t.id === activeTube) ?? TUBE_META[4];
  const readyToSubmit = isReadyToSubmitImvicTsi(state);

  const handleNextTube = () => {
    const idx = TUBE_ORDER.indexOf(activeTube);
    const nextTube = TUBE_ORDER[(idx + 1) % TUBE_ORDER.length];
    labAudio.playClick();
    onInspectTube(nextTube);
  };

  // Training-only compact color/reaction clue chips (strictly hidden in Exam Mode)
  const trainingClueChips = useMemo<
    Array<{ id: string; tone: string; content: React.ReactNode }>
  >(() => {
    if (isExamMode) return [];

    if (activeTube === 'tsi') {
      const slantIsYellow = profile.tsi.slantButt === 'A/A';
      const buttIsYellow =
        profile.tsi.slantButt === 'A/A' || profile.tsi.slantButt === 'K/A';
      const hasGas = profile.tsi.gas === '+';
      const hasH2s = profile.tsi.h2s === '+';

      return [
        {
          id: 'slant',
          tone: slantIsYellow
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : 'bg-rose-50 border-rose-200 text-rose-900',
          content: slantIsYellow
            ? isAr ? 'سطح أصفر' : 'Yellow Slant'
            : isAr ? 'سطح أحمر' : 'Red Slant',
        },
        {
          id: 'butt',
          tone: hasH2s
            ? 'bg-slate-800 border-slate-900 text-white'
            : buttIsYellow
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-900',
          content: hasH2s
            ? isAr ? (<>قعر أسود <Ltr>FeS</Ltr></>) : 'Black FeS Butt'
            : buttIsYellow
              ? isAr ? 'قعر أصفر' : 'Yellow Butt'
              : isAr ? 'قعر أحمر' : 'Red Butt',
        },
        {
          id: 'gas',
          tone: hasGas
            ? 'bg-sky-50 border-sky-200 text-sky-900'
            : 'bg-slate-100 border-slate-200 text-slate-600',
          content: hasGas
            ? isAr ? 'غاز / تشققات' : 'Gas / Cracks'
            : isAr ? 'بلا غاز' : 'No Gas',
        },
      ];
    }

    if (activeTube === 'tryptone') {
      const pos = profile.imvic.I === '+';
      return [
        {
          id: 'ring',
          tone: pos
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-amber-50 border-amber-200 text-amber-900',
          content: pos
            ? isAr ? 'حلقة حمراء كرزية' : 'Cherry-red ring'
            : isAr ? 'طبقة صفراء باهتة' : 'Yellow surface layer',
        },
      ];
    }

    if (activeTube === 'mr') {
      const pos = profile.imvic.M === '+';
      return [
        {
          id: 'mr',
          tone: pos
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-amber-50 border-amber-200 text-amber-900',
          content: pos
            ? isAr ? (<>أحمر ثابت (<Ltr>pH &lt; 4.4</Ltr>)</>) : 'Bright red (pH < 4.4)'
            : isAr ? (<>أصفر ذهبي (<Ltr>pH &gt; 6.0</Ltr>)</>) : 'Golden yellow (pH > 6.0)',
        },
      ];
    }

    if (activeTube === 'vp') {
      const pos = profile.imvic.Vi === '+';
      return [
        {
          id: 'vp',
          tone: pos
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-amber-50 border-amber-200 text-amber-900',
          content: pos
            ? isAr ? 'طبقة وردية قرمزية' : 'Crimson-pink top layer'
            : isAr ? 'لون نحاسي / أصفر' : 'Copper / yellow',
        },
      ];
    }

    const pos = profile.imvic.C === '+';
    return [
      {
        id: 'citrate',
        tone: pos
          ? 'bg-blue-50 border-blue-200 text-blue-900'
          : 'bg-emerald-50 border-emerald-200 text-emerald-900',
        content: pos
          ? isAr ? (<>أزرق بروسي (<Ltr>pH &gt; 7.6</Ltr>)</>) : 'Prussian blue (pH > 7.6)'
          : isAr ? 'أخضر دون تغيّر' : 'Unchanged forest green',
      },
    ];
  }, [activeTube, isAr, isExamMode, profile]);

  // Clean HTML RTL-safe detailed callouts for the full-screen zoom modal
  const renderZoomModalDetails = () => {
    if (isExamMode) {
      return (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs font-bold text-slate-600 leading-relaxed">
          {isAr ? (
            <>
              وضع الامتحان: افحص اللون والطبقات بعناية وسجّل النتيجة دون تلميحات نصية (
              <Ltr>Slant</Ltr> / <Ltr>Butt</Ltr> / <Ltr>Gas</Ltr> / <Ltr>H₂S</Ltr>).
            </>
          ) : (
            'Exam Mode: Observe the tube color, layers, gas cracks, and precipitate without diagnostic text hints.'
          )}
        </div>
      );
    }

    if (activeTube === 'tsi') {
      const slantIsYellow = profile.tsi.slantButt === 'A/A';
      const buttIsYellow =
        profile.tsi.slantButt === 'A/A' || profile.tsi.slantButt === 'K/A';
      const hasGas = profile.tsi.gas === '+';
      const hasH2s = profile.tsi.h2s === '+';

      return (
        <ul className="space-y-2 text-xs sm:text-[13px] font-bold">
          <li className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 leading-snug">
            {isAr ? (
              <>
                السطح المائل (<Ltr>Slant</Ltr>):{' '}
                <span className={slantIsYellow ? 'text-amber-700 font-extrabold' : 'text-rose-700 font-extrabold'}>
                  {slantIsYellow ? (
                    <>أصفر حمضي (<Ltr>Acid</Ltr>)</>
                  ) : (
                    <>أحمر قلوي (<Ltr>Alkaline</Ltr>)</>
                  )}
                </span>
              </>
            ) : (
              <>
                Aerobic Slant:{' '}
                <span className={slantIsYellow ? 'text-amber-700 font-extrabold' : 'text-rose-700 font-extrabold'}>
                  {slantIsYellow ? 'Yellow (Acid / A)' : 'Red (Alkaline / K)'}
                </span>
              </>
            )}
          </li>
          <li className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 leading-snug">
            {isAr ? (
              <>
                القعر اللاهوائي (<Ltr>Butt</Ltr>):{' '}
                <span className={hasH2s ? 'text-slate-900 font-extrabold' : buttIsYellow ? 'text-amber-700 font-extrabold' : 'text-rose-700 font-extrabold'}>
                  {hasH2s ? (
                    <>راسب <Ltr>FeS</Ltr> أسود (قعر حمضي)</>
                  ) : buttIsYellow ? (
                    <>أصفر حمضي (<Ltr>Acid</Ltr>)</>
                  ) : (
                    <>أحمر قلوي (<Ltr>Alkaline</Ltr>)</>
                  )}
                </span>
              </>
            ) : (
              <>
                Anaerobic Butt:{' '}
                <span className={hasH2s ? 'text-slate-900 font-extrabold' : buttIsYellow ? 'text-amber-700 font-extrabold' : 'text-rose-700 font-extrabold'}>
                  {hasH2s
                    ? 'Black FeS precipitate (Acid Butt)'
                    : buttIsYellow
                      ? 'Yellow (Acid / A)'
                      : 'Red (Alkaline / K)'}
                </span>
              </>
            )}
          </li>
          <li className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 leading-snug">
            {isAr ? (
              <>
                الغاز و <Ltr>H₂S</Ltr>:{' '}
                <span className="text-sky-700 font-extrabold">
                  {hasGas ? 'تشققات وارتفاع الآغار' : 'لا يوجد ارتفاع غازي'}
                </span>
              </>
            ) : (
              <>
                Gas & H₂S:{' '}
                <span className="text-sky-700 font-extrabold">
                  {hasGas ? 'Agar lift & gas cracks' : 'No gas bubbles'}
                </span>
              </>
            )}
          </li>
        </ul>
      );
    }

    if (activeTube === 'tryptone') {
      const pos = profile.imvic.I === '+';
      return (
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs sm:text-[13px] font-bold text-slate-900 leading-relaxed">
          {isAr ? (
            <>
              طبقة كاشف <Ltr>Kovac&apos;s</Ltr>:{' '}
              <span className={pos ? 'text-rose-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
                {pos ? 'حلقة حمراء كرزية واضحة' : 'طبقة صفراء / كهرمانية باهتة'}
              </span>
            </>
          ) : (
            <>
              Kovac&apos;s Top Ring:{' '}
              <span className={pos ? 'text-rose-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
                {pos ? 'Distinct cherry-red ring' : 'Yellow / amber surface layer'}
              </span>
            </>
          )}
        </div>
      );
    }

    if (activeTube === 'mr') {
      const pos = profile.imvic.M === '+';
      return (
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs sm:text-[13px] font-bold text-slate-900 leading-relaxed">
          {isAr ? (
            <>
              مرق أحمر الميثيل:{' '}
              <span className={pos ? 'text-rose-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
                {pos ? (
                  <>أحمر ثابت (<Ltr>pH &lt; 4.4</Ltr>)</>
                ) : (
                  <>أصفر ذهبي (<Ltr>pH &gt; 6.0</Ltr>)</>
                )}
              </span>
            </>
          ) : (
            <>
              Methyl Red Broth:{' '}
              <span className={pos ? 'text-rose-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
                {pos ? 'Stable bright red (pH < 4.4)' : 'Golden yellow (pH > 6.0)'}
              </span>
            </>
          )}
        </div>
      );
    }

    if (activeTube === 'vp') {
      const pos = profile.imvic.Vi === '+';
      return (
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs sm:text-[13px] font-bold text-slate-900 leading-relaxed">
          {isAr ? (
            <>
              الطبقة العلوية بعد التهوية:{' '}
              <span className={pos ? 'text-rose-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
                {pos ? 'طبقة وردية قرمزية (أسيتوين)' : 'لون نحاسي / أصفر دون احمرار'}
              </span>
            </>
          ) : (
            <>
              Aerated Top Layer:{' '}
              <span className={pos ? 'text-rose-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
                {pos ? 'Crimson-pink layer (Acetoin)' : 'Copper / yellow (No crimson)'}
              </span>
            </>
          )}
        </div>
      );
    }

    const pos = profile.imvic.C === '+';
    return (
      <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs sm:text-[13px] font-bold text-slate-900 leading-relaxed">
        {isAr ? (
          <>
            سطح سترات سيمونز:{' '}
            <span className={pos ? 'text-blue-700 font-extrabold' : 'text-emerald-700 font-extrabold'}>
              {pos ? (
                <>أزرق بروسي (<Ltr>pH &gt; 7.6</Ltr>)</>
              ) : (
                'أخضر غابات دون تغيّر'
              )}
            </span>
          </>
        ) : (
          <>
            Simmons Citrate Slant:{' '}
            <span className={pos ? 'text-blue-700 font-extrabold' : 'text-emerald-700 font-extrabold'}>
              {pos ? 'Deep Prussian blue (pH > 7.6)' : 'Unchanged forest green'}
            </span>
          </>
        )}
      </div>
    );
  };

  const tsiSummaryCode = [
    state.recordedTsiSlantButt ?? '?',
    state.recordedTsiGas ? `Gas ${state.recordedTsiGas}` : 'Gas ?',
    state.recordedTsiH2s ? `H₂S ${state.recordedTsiH2s}` : 'H₂S ?',
  ].join(' · ');

  return (
    <div
      data-testid="imvic-scene3-reading"
      className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2 sm:gap-3 overflow-hidden"
    >
      {/* LEFT / TOP: COMPACT 5-TUBE SELECTOR + UNIFIED SIDE-BY-SIDE INSPECT & RECORD CARD */}
      <section className="shrink-0 lg:w-[48%] flex flex-col gap-2">
        {/* 1. Compact 5-Tube Selector Row */}
        <div className="shrink-0 rounded-2xl bg-white border border-slate-200 px-2 py-1.5 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-1 px-0.5">
            <span className="text-[11px] font-extrabold text-slate-800 inline-flex items-center gap-1 min-w-0 truncate">
              <Eye className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {isAr
                  ? 'انقر أي أنبوب للفحص والتسجيل'
                  : 'Tap Any Tube to Inspect & Record'}
              </span>
            </span>
            <Ltr className="font-lab-mono text-[10.5px] font-extrabold text-sky-700 shrink-0">
              {profile.sampleCode}
            </Ltr>
          </div>

          <div className="grid grid-cols-5 gap-1">
            {TUBE_META.map((tm) => {
              const selected = activeTube === tm.id;
              const statusText = tm.imvicKey
                ? (state.recordedImvic[tm.imvicKey] ?? '?')
                : (state.recordedTsiSlantButt ?? '?');
              const isRecorded = statusText !== '?';
              const isPos = statusText === '+';
              return (
                <button
                  key={tm.id}
                  type="button"
                  data-testid={`imvic-s3-tube-${tm.id}`}
                  onClick={() => {
                    labAudio.playClick();
                    onInspectTube(tm.id);
                  }}
                  className={`rounded-xl py-1.5 px-1 border transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                    selected
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200'
                      : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <svg viewBox="0 0 64 114" className="w-8 h-[46px] sm:w-10 sm:h-16">
                    <ImvicTubeVisual
                      tubeId={tm.id}
                      state={state}
                      profile={profile}
                      cx={32}
                      topY={12}
                      width={30}
                      height={92}
                      incubated={true}
                      idPrefix={`s3mini-${tm.id}`}
                    />
                  </svg>
                  <Ltr
                    className={`text-[11px] font-extrabold leading-none ${
                      selected ? 'text-sky-800' : 'text-slate-700'
                    }`}
                  >
                    {tm.code}
                  </Ltr>
                  <span
                    dir="ltr"
                    className={`mt-0.5 px-1.5 py-[1px] rounded-full text-[9.5px] font-lab-mono font-extrabold leading-tight [unicode-bidi:isolate] ${
                      !isRecorded
                        ? 'bg-slate-200/80 text-slate-500'
                        : isPos
                          ? 'bg-emerald-600 text-white'
                          : statusText === '-'
                            ? 'bg-slate-800 text-white'
                            : 'bg-sky-600 text-white'
                    }`}
                  >
                    {statusText === '-' ? '−' : statusText}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Unified Side-by-Side Inspect + Record Card */}
        <div
          data-testid="imvic-magnified-viewer"
          className="rounded-2xl bg-white border border-slate-200 p-2.5 shadow-xs flex items-stretch gap-2.5"
        >
          {/* Tube Column (~110–124px) */}
          <button
            type="button"
            data-testid="imvic-zoom-open-btn"
            onClick={() => {
              labAudio.playClick();
              setZoomOpen(true);
            }}
            aria-label={isAr ? 'فتح تكبير الأنبوب' : 'Open full-screen tube zoom'}
            className="relative w-[108px] sm:w-[124px] shrink-0 rounded-xl bg-slate-50 border border-slate-200 hover:border-sky-400 transition-colors flex flex-col items-center justify-center p-1 cursor-pointer group"
          >
            <svg
              direction="ltr"
              viewBox="0 0 112 184"
              className="w-[86px] h-[142px] sm:w-[98px] sm:h-[164px] select-none"
            >
              <circle
                cx="56"
                cy="94"
                r="48"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <ImvicTubeVisual
                tubeId={activeTube}
                state={state}
                profile={profile}
                cx={56}
                topY={16}
                width={54}
                height={152}
                incubated={true}
                idPrefix="s3mag"
              />
            </svg>
            <span className="absolute bottom-1 end-1 inline-flex items-center gap-0.5 rounded-lg bg-slate-900/90 group-hover:bg-sky-600 text-white px-1.5 py-0.5 text-[9.5px] font-extrabold shadow-xs transition-colors">
              <ZoomIn className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'تكبير' : 'Zoom'}</span>
            </span>
          </button>

          {/* Controls & Notes Column */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
            {/* Heading + Next tube chip */}
            <div className="flex items-start justify-between gap-1.5">
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                  {isAr ? activeMeta.titleAr : activeMeta.titleEn}
                </h2>
                <span className="text-[10px] font-bold text-slate-500">
                  {isAr ? (
                    <>
                      فحص مكبّر (<Ltr>3×</Ltr>)
                    </>
                  ) : (
                    'Magnified (3×)'
                  )}
                </span>
              </div>
              <button
                type="button"
                data-testid="imvic-next-tube-btn"
                onClick={handleNextTube}
                className="shrink-0 h-7 px-2 rounded-lg bg-slate-100 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-slate-700 hover:text-sky-800 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>{isAr ? 'التالي' : 'Next'}</span>
                {isAr ? (
                  <ArrowLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : (
                  <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Training-Only Color / Reaction Clue Chips (hidden in Exam Mode) */}
            {!isExamMode && trainingClueChips.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {trainingClueChips.map((chip) => (
                  <span
                    key={chip.id}
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-tight ${chip.tone}`}
                  >
                    {chip.content}
                  </span>
                ))}
              </div>
            )}

            {/* Direct Thumb-Friendly Recording Controls RIGHT Beside the Tube */}
            {activeMeta.imvicKey ? (
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="imvic-active-sign-plus"
                  onClick={() => {
                    labAudio.playClick();
                    onRecordImvic(activeMeta.imvicKey!, '+');
                  }}
                  className={`min-h-[46px] rounded-xl border text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    state.recordedImvic[activeMeta.imvicKey] === '+'
                      ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-300 text-slate-800 hover:border-emerald-400'
                  }`}
                >
                  <Ltr className="font-lab-mono text-base">+</Ltr>
                  <span>{isAr ? 'موجب' : 'Positive'}</span>
                </button>
                <button
                  type="button"
                  data-testid="imvic-active-sign-minus"
                  onClick={() => {
                    labAudio.playClick();
                    onRecordImvic(activeMeta.imvicKey!, '-');
                  }}
                  className={`min-h-[46px] rounded-xl border text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    state.recordedImvic[activeMeta.imvicKey] === '-'
                      ? 'bg-slate-800 border-slate-900 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-300 text-slate-800 hover:border-slate-500'
                  }`}
                >
                  <Ltr className="font-lab-mono text-base">−</Ltr>
                  <span>{isAr ? 'سالب' : 'Negative'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {/* Slant / Butt compact selector */}
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { code: 'A/A', testId: 'imvic-tsi-AA', subAr: 'أصفر/أصفر', subEn: 'Y/Y' },
                      { code: 'K/A', testId: 'imvic-tsi-KA', subAr: 'أحمر/أصفر', subEn: 'R/Y' },
                      { code: 'K/K', testId: 'imvic-tsi-KK', subAr: 'أحمر/أحمر', subEn: 'R/R' },
                    ] as const
                  ).map((opt) => {
                    const active = state.recordedTsiSlantButt === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        data-testid={opt.testId}
                        onClick={() => {
                          labAudio.playClick();
                          onRecordTsiSlantButt(opt.code);
                        }}
                        className={`rounded-lg py-1.5 px-1 border text-center cursor-pointer transition-colors ${
                          active
                            ? 'bg-sky-600 border-sky-700 text-white shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-400'
                        }`}
                      >
                        <Ltr className="font-lab-mono text-xs font-extrabold leading-none">
                          {opt.code}
                        </Ltr>
                        <div
                          className={`mt-0.5 text-[9px] font-bold leading-none ${
                            active ? 'text-sky-100' : 'text-slate-500'
                          }`}
                        >
                          {isAr ? opt.subAr : opt.subEn}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Compact 2-column H2S & Gas toggles */}
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-1 flex flex-col gap-1">
                    <span className="text-[10px] font-extrabold text-slate-700 text-center leading-none">
                      <Ltr>H₂S</Ltr>
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        data-testid="imvic-tsi-h2s-plus"
                        onClick={() => {
                          labAudio.playClick();
                          onRecordTsiH2s('+');
                        }}
                        className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer ${
                          state.recordedTsiH2s === '+'
                            ? 'bg-emerald-600 border-emerald-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        data-testid="imvic-tsi-h2s-minus"
                        onClick={() => {
                          labAudio.playClick();
                          onRecordTsiH2s('-');
                        }}
                        className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer ${
                          state.recordedTsiH2s === '-'
                            ? 'bg-slate-800 border-slate-900 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        −
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-1 flex flex-col gap-1">
                    <span className="text-[10px] font-extrabold text-slate-700 text-center leading-none">
                      {isAr ? 'الغاز' : 'Gas'}
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        data-testid="imvic-tsi-gas-plus"
                        onClick={() => {
                          labAudio.playClick();
                          onRecordTsiGas('+');
                        }}
                        className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer ${
                          state.recordedTsiGas === '+'
                            ? 'bg-emerald-600 border-emerald-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        data-testid="imvic-tsi-gas-minus"
                        onClick={() => {
                          labAudio.playClick();
                          onRecordTsiGas('-');
                        }}
                        className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer ${
                          state.recordedTsiGas === '-'
                            ? 'bg-slate-800 border-slate-900 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        −
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* RIGHT / BOTTOM: ALWAYS-VISIBLE COMPACT IMViC + TSI SUMMARY & FINAL IDENTIFICATION */}
      <section
        data-testid="imvic-verdict-panel"
        className="flex-1 min-h-0 overflow-y-auto pb-2 space-y-2 pe-0.5"
      >
        {/* 1. Compact Horizontal 4-Slot IMViC Summary Grid + TSI Summary Bar */}
        <div className="rounded-2xl bg-white border border-slate-200 p-2.5 shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              <span>
                {isAr ? (
                  <>
                    1. ملخص سلسلة <Ltr>IMViC</Ltr>
                  </>
                ) : (
                  '1. IMViC Summary'
                )}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => {
                labAudio.playClick();
                onInspectTube('tsi');
              }}
              className="rounded-lg bg-slate-100 hover:bg-sky-50 border border-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-slate-700 cursor-pointer"
            >
              <Ltr>TSI: {tsiSummaryCode}</Ltr>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {IMVIC_KEYS.map((item) => {
              const val = state.recordedImvic[item.key];
              const isSelected = activeTube === item.tubeId;
              return (
                <div
                  key={item.key}
                  className={`rounded-xl border p-1.5 flex flex-col gap-1 transition-colors ${
                    isSelected
                      ? 'bg-sky-50/70 border-sky-400'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      onInspectTube(item.tubeId);
                    }}
                    className="flex items-center justify-between gap-0.5 w-full cursor-pointer px-0.5"
                  >
                    <Ltr className="font-lab-mono text-xs font-extrabold text-slate-900">
                      {item.key}
                    </Ltr>
                    <span
                      dir="ltr"
                      className={`text-[10px] font-lab-mono font-extrabold px-1 rounded [unicode-bidi:isolate] ${
                        val === '+'
                          ? 'bg-emerald-100 text-emerald-800'
                          : val === '-'
                            ? 'bg-slate-800 text-white'
                            : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {val === '-' ? '−' : (val ?? '?')}
                    </span>
                  </button>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      data-testid={`imvic-sign-${item.key}-plus`}
                      aria-label={`${item.key} positive`}
                      onClick={() => {
                        labAudio.playClick();
                        onRecordImvic(item.key, '+');
                      }}
                      className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer transition-colors ${
                        val === '+'
                          ? 'bg-emerald-600 border-emerald-700 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      data-testid={`imvic-sign-${item.key}-minus`}
                      aria-label={`${item.key} negative`}
                      onClick={() => {
                        labAudio.playClick();
                        onRecordImvic(item.key, '-');
                      }}
                      className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer transition-colors ${
                        val === '-'
                          ? 'bg-slate-800 border-slate-900 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-slate-500'
                      }`}
                    >
                      −
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Final Organism Identification & Submit */}
        <div className="rounded-2xl bg-white border border-slate-200 p-2.5 shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1.5">
              <Microscope className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              <span>
                {isAr ? '2. التعريف النهائي' : '2. Final Identification'}
              </span>
            </h2>
            <span className="text-[10px] font-bold text-slate-500">
              {isAr ? (
                <>
                  راجع <Ltr>LabPad</Ltr>
                </>
              ) : (
                'Check LabPad'
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {IMVIC_ORGANISM_LIST.map((org) => {
              const selected = state.selectedOrganism === org.id;
              return (
                <button
                  key={org.id}
                  type="button"
                  data-testid={`imvic-org-${org.id}`}
                  onClick={() => {
                    labAudio.playClick();
                    onSelectOrganism(org.id);
                  }}
                  className={`min-h-[42px] rounded-xl px-2.5 py-2 border flex sm:flex-col items-center sm:items-start justify-between gap-1 text-start cursor-pointer transition-all ${
                    selected
                      ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-200'
                      : 'bg-slate-50 border-slate-200 hover:border-sky-400'
                  }`}
                >
                  <Ltr className="text-xs font-extrabold text-slate-900 italic">
                    {org.nameEn}
                  </Ltr>
                  <Ltr className="font-lab-mono text-[10px] font-bold text-sky-700 shrink-0">
                    {org.atccStrain}
                  </Ltr>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="imvic-submit-verdict-btn"
            disabled={!readyToSubmit}
            onClick={() => {
              labAudio.playClick();
              onSubmitVerdict();
            }}
            className={`w-full min-h-[42px] rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors ${
              readyToSubmit
                ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer shadow-sm'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isAr ? 'تأكيد النتيجة' : 'Submit Identification'}
            </span>
          </button>
        </div>
      </section>

      {/* FULL-SCREEN MAGNIFIED TUBE LIGHTBOX MODAL */}
      {zoomOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            data-testid="imvic-zoom-modal"
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setZoomOpen(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {isAr ? activeMeta.titleAr : activeMeta.titleEn}
                  </h3>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] font-bold text-slate-500">
                    <span>
                      {isAr ? (
                        <>
                          فحص مكبّر (<Ltr>3×</Ltr>)
                        </>
                      ) : (
                        'Magnified (3×)'
                      )}
                    </span>
                    <Ltr className="font-lab-mono text-sky-700 font-extrabold">
                      {profile.sampleCode}
                    </Ltr>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="imvic-zoom-close-btn"
                  onClick={() => setZoomOpen(false)}
                  aria-label={isAr ? 'إغلاق التكبير' : 'Close zoom'}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 py-3 flex items-center justify-center">
                <svg
                  direction="ltr"
                  viewBox="0 0 180 264"
                  className="w-[180px] h-[264px] select-none"
                >
                  <circle
                    cx="90"
                    cy="134"
                    r="82"
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                    strokeWidth="1.6"
                    strokeDasharray="5 4"
                  />
                  <ImvicTubeVisual
                    tubeId={activeTube}
                    state={state}
                    profile={profile}
                    cx={90}
                    topY={26}
                    width={82}
                    height={216}
                    incubated={true}
                    idPrefix="s3zoom"
                  />
                </svg>
              </div>

              {renderZoomModalDetails()}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

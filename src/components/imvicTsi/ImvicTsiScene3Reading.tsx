import React from 'react';
import { CheckCircle2, Eye, FlaskConical, Microscope } from 'lucide-react';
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
  onInspectTube: (tube: ImvicTubeId) => void;
  onRecordImvic: (key: 'I' | 'M' | 'Vi' | 'C', sign: ImvicSign) => void;
  onRecordTsiSlantButt: (code: TsiSlantButtCode) => void;
  onRecordTsiGas: (sign: ImvicSign) => void;
  onRecordTsiH2s: (sign: ImvicSign) => void;
  onSelectOrganism: (org: ImvicOrganismId) => void;
  onSubmitVerdict: () => void;
}

const TUBE_META: ReadonlyArray<{
  id: ImvicTubeId;
  code: string;
  titleAr: string;
  titleEn: string;
}> = [
  { id: 'tryptone', code: 'I', titleAr: 'الإندول (Tryptone)', titleEn: 'Indole (Tryptone)' },
  { id: 'mr', code: 'M', titleAr: 'أحمر الميثيل (MR)', titleEn: 'Methyl Red (MR)' },
  { id: 'vp', code: 'Vi', titleAr: 'فوغس-بروسكاور (VP)', titleEn: 'Voges-Proskauer (VP)' },
  { id: 'citrate', code: 'C', titleAr: 'سترات سيمونز', titleEn: 'Simmons Citrate' },
  { id: 'tsi', code: 'TSI', titleAr: 'وسط TSI ثلاثي السكر', titleEn: 'Triple Sugar Iron (TSI)' },
];

/**
 * Scene 3 — Live Biochemical Reading, Magnified Tube Inspector, TSI Code & Organism Verdict.
 * - Tap any of the 5 tubes to inspect it magnified with anatomical callout indicators
 *   (TSI slant vs. butt, gas lift/cracks, FeS blackening, Indole ring, VP crimson layer, Citrate blue/green).
 * - Smooth internal scrolling (`flex-1 min-h-0 overflow-y-auto pb-8`) guarantees zero clipping on mobile.
 */
export function ImvicTsiScene3Reading({
  state,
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
  const profile = getImvicOrganismProfile(state.targetOrganism);
  const activeTube: ImvicTubeId = state.inspectedTube ?? 'tsi';
  const readyToSubmit = isReadyToSubmitImvicTsi(state);

  const imvicPreview = [
    state.recordedImvic.I ?? '?',
    state.recordedImvic.M ?? '?',
    state.recordedImvic.Vi ?? '?',
    state.recordedImvic.C ?? '?',
  ].join(' ');

  // Visual observation hints describing what is physically visible on the magnified tube
  // (never spoiling the organism name — encourages genuine biochemical reading)
  const renderMagnifiedCallouts = () => {
    if (activeTube === 'tsi') {
      const slantIsYellow = profile.tsi.slantButt === 'A/A';
      const buttIsYellow =
        profile.tsi.slantButt === 'A/A' || profile.tsi.slantButt === 'K/A';
      const hasGas = profile.tsi.gas === '+';
      const hasH2s = profile.tsi.h2s === '+';

      return (
        <g fontSize="12" fontWeight="700">
          {/* Slant callout */}
          <line x1="168" y1="84" x2="212" y2="72" stroke="#475569" strokeWidth="1.5" />
          <text x="218" y="70" fill="#0F172A">
            {isAr ? 'السطح المائل (Slant):' : 'Aerobic Slant:'}
          </text>
          <text x="218" y="86" fill={slantIsYellow ? '#B45309' : '#B91C1C'}>
            {slantIsYellow
              ? isAr
                ? 'أصفر حمضي (Acid)'
                : 'Yellow (Acid / A)'
              : isAr
                ? 'أحمر قلوي (Alkaline)'
                : 'Red (Alkaline / K)'}
          </text>

          {/* Butt callout */}
          <line x1="168" y1="158" x2="212" y2="146" stroke="#475569" strokeWidth="1.5" />
          <text x="218" y="144" fill="#0F172A">
            {isAr ? 'القعر اللاهوائي (Butt):' : 'Anaerobic Butt:'}
          </text>
          <text x="218" y="160" fill={buttIsYellow ? '#B45309' : '#B91C1C'}>
            {hasH2s
              ? isAr
                ? 'راسب FeS أسود (قعر حمضي)'
                : 'Black FeS (Acid Butt)'
              : buttIsYellow
                ? isAr
                  ? 'أصفر حمضي (Acid)'
                  : 'Yellow (Acid / A)'
                : isAr
                  ? 'أحمر قلوي (Alkaline)'
                  : 'Red (Alkaline / K)'}
          </text>

          {/* Gas & H2S summary callout */}
          <line x1="168" y1="212" x2="212" y2="206" stroke="#475569" strokeWidth="1.5" />
          <text x="218" y="204" fill="#0F172A">
            {isAr ? 'الغاز و H₂S:' : 'Gas & H₂S:'}
          </text>
          <text x="218" y="220" fill="#0369A1">
            {hasGas
              ? isAr
                ? 'تشققات وارتفاع الآغار'
                : 'Agar lift & gas cracks'
              : isAr
                ? 'لا يوجد ارتفاع غازي'
                : 'No gas bubbles'}
          </text>
        </g>
      );
    }

    if (activeTube === 'tryptone') {
      const isPos = profile.imvic.I === '+';
      return (
        <g fontSize="12" fontWeight="700">
          <line x1="168" y1="104" x2="212" y2="96" stroke="#475569" strokeWidth="1.5" />
          <text x="218" y="94" fill="#0F172A">
            {isAr ? "طبقة كاشف Kovac's:" : "Kovac's Top Ring:"}
          </text>
          <text x="218" y="112" fill={isPos ? '#B91C1C' : '#A16207'}>
            {isPos
              ? isAr
                ? 'حلقة حمراء كرزية واضحة'
                : 'Distinct cherry-red ring'
              : isAr
                ? 'طبقة صفراء / كهرمانية باهتة'
                : 'Yellow / amber surface layer'}
          </text>
          <text x="218" y="148" fontSize="11.5" fill="#475569">
            {isAr ? 'تفاعل التريبتوفاناز ← إندول' : 'Tryptophanase → Indole test'}
          </text>
        </g>
      );
    }

    if (activeTube === 'mr') {
      const isPos = profile.imvic.M === '+';
      return (
        <g fontSize="12" fontWeight="700">
          <line x1="168" y1="142" x2="212" y2="128" stroke="#475569" strokeWidth="1.5" />
          <text x="218" y="126" fill="#0F172A">
            {isAr ? 'لون مرق أحمر الميثيل:' : 'Methyl Red Broth Color:'}
          </text>
          <text x="218" y="144" fill={isPos ? '#B91C1C' : '#A16207'}>
            {isPos
              ? isAr
                ? 'أحمر ثابت (pH < 4.4)'
                : 'Stable bright red (pH < 4.4)'
              : isAr
                ? 'أصفر ذهبي (pH > 6.0)'
                : 'Golden yellow (pH > 6.0)'}
          </text>
        </g>
      );
    }

    if (activeTube === 'vp') {
      const isPos = profile.imvic.Vi === '+';
      return (
        <g fontSize="12" fontWeight="700">
          <line x1="168" y1="108" x2="212" y2="100" stroke="#475569" strokeWidth="1.5" />
          <text x="218" y="98" fill="#0F172A">
            {isAr ? 'الطبقة العلوية بعد التهوية:' : 'Aerated Top Layer:'}
          </text>
          <text x="218" y="116" fill={isPos ? '#BE123C' : '#A16207'}>
            {isPos
              ? isAr
                ? 'طبقة وردية قرمزية (أسيتوين)'
                : 'Crimson-pink layer (Acetoin)'
              : isAr
                ? 'لون نحاسي / أصفر دون احمرار'
                : 'Copper / yellow (No crimson)'}
          </text>
        </g>
      );
    }

    // Simmons Citrate
    const isPos = profile.imvic.C === '+';
    return (
      <g fontSize="12" fontWeight="700">
        <line x1="168" y1="126" x2="212" y2="114" stroke="#475569" strokeWidth="1.5" />
        <text x="218" y="112" fill="#0F172A">
          {isAr ? 'لون وسط سترات سيمونز:' : 'Simmons Citrate Slant:'}
        </text>
        <text x="218" y="130" fill={isPos ? '#1D4ED8' : '#15803D'}>
          {isPos
            ? isAr
              ? 'تحوّل إلى أزرق بروسي (pH > 7.6)'
              : 'Deep Prussian blue (pH > 7.6)'
            : isAr
              ? 'بقي أخضر غابات دون تغيّر'
              : 'Unchanged forest green'}
        </text>
      </g>
    );
  };

  return (
    <div
      data-testid="imvic-scene3-reading"
      className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden"
    >
      {/* LEFT / TOP: TAPPABLE 5-TUBE RACK + MAGNIFIED TUBE VIEWER */}
      <section className="shrink-0 lg:w-[46%] flex flex-col gap-2.5">
        {/* Interactive 5-Tube Selector Bar */}
        <div className="rounded-2xl bg-white border border-slate-200 p-2.5 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2 px-1">
            <span className="text-xs font-extrabold text-slate-800 inline-flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              <span>
                {isAr
                  ? 'انقر أي أنبوب لفحصه بالتكبير'
                  : 'Tap Any Tube to Inspect Magnified'}
              </span>
            </span>
            <span
              dir="ltr"
              className="font-lab-mono text-[11px] font-extrabold text-sky-700"
            >
              {profile.sampleCode}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {TUBE_META.map((tm) => {
              const selected = activeTube === tm.id;
              return (
                <button
                  key={tm.id}
                  type="button"
                  data-testid={`imvic-s3-tube-${tm.id}`}
                  onClick={() => {
                    labAudio.playClick();
                    onInspectTube(tm.id);
                  }}
                  className={`rounded-xl p-1.5 border transition-all cursor-pointer flex flex-col items-center ${
                    selected
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200'
                      : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <svg viewBox="0 0 64 114" className="w-10 h-16 sm:w-12 sm:h-20">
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
                  <span
                    dir="ltr"
                    className={`mt-1 text-xs font-extrabold ${
                      selected ? 'text-sky-800' : 'text-slate-700'
                    }`}
                  >
                    {tm.code}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Magnified Tube Viewer Card */}
        <div
          data-testid="imvic-magnified-viewer"
          className="rounded-2xl bg-white border border-slate-200 p-3 shadow-xs flex-1 min-h-[195px] flex flex-col gap-1.5"
        >
          <div className="shrink-0 flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr
                ? TUBE_META.find((t) => t.id === activeTube)?.titleAr
                : TUBE_META.find((t) => t.id === activeTube)?.titleEn}
            </span>
            <span className="text-[11px] font-bold text-slate-500">
              {isAr ? 'فحص مكبّر (×3)' : 'Magnified (3×)'}
            </span>
          </div>

          <svg
            direction="ltr"
            viewBox="0 0 420 250"
            className="w-full flex-1 min-h-[168px] max-h-[340px] select-none"
          >
            <rect
              x="6"
              y="6"
              width="408"
              height="238"
              rx="14"
              fill="#F8FAFC"
              stroke="#E2E8F0"
              strokeWidth="1.4"
            />
            {/* Optical inspection circle backdrop */}
            <circle
              cx="118"
              cy="130"
              r="92"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <ImvicTubeVisual
              tubeId={activeTube}
              state={state}
              profile={profile}
              cx={118}
              topY={32}
              width={74}
              height={196}
              incubated={true}
              idPrefix="s3mag"
            />
            {renderMagnifiedCallouts()}
          </svg>
        </div>
      </section>

      {/* RIGHT / BOTTOM: SCROLLABLE IMViC + TSI + ORGANISM VERDICT PANEL */}
      <section
        data-testid="imvic-verdict-panel"
        className="flex-1 min-h-0 overflow-y-auto pb-8 space-y-3 pe-0.5"
      >
        {/* 1. IMViC 4-TEST RECORDING */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <span>
                {isAr ? '1. تسجيل نتائج سلسلة IMViC' : '1. Record IMViC Biochemical Signs'}
              </span>
            </h2>
            <span
              dir="ltr"
              className="px-2.5 py-0.5 rounded-lg bg-slate-100 font-lab-mono text-xs font-extrabold text-slate-800"
            >
              {imvicPreview}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { key: 'I', labelAr: 'الإندول (I)', labelEn: 'Indole (I)' },
                { key: 'M', labelAr: 'أحمر الميثيل (M)', labelEn: 'Methyl Red (M)' },
                { key: 'Vi', labelAr: 'VP (Vi)', labelEn: 'VP (Vi)' },
                { key: 'C', labelAr: 'السترات (C)', labelEn: 'Citrate (C)' },
              ] as const
            ).map((item) => {
              const val = state.recordedImvic[item.key];
              return (
                <div
                  key={item.key}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-2 flex flex-col gap-1.5"
                >
                  <span className="text-xs font-extrabold text-slate-800 text-center">
                    {isAr ? item.labelAr : item.labelEn}
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      data-testid={`imvic-sign-${item.key}-plus`}
                      onClick={() => {
                        labAudio.playClick();
                        onRecordImvic(item.key, '+');
                      }}
                      className={`h-9 rounded-lg font-lab-mono text-sm font-extrabold border cursor-pointer transition-colors ${
                        val === '+'
                          ? 'bg-emerald-600 border-emerald-700 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-sky-400'
                      }`}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      data-testid={`imvic-sign-${item.key}-minus`}
                      onClick={() => {
                        labAudio.playClick();
                        onRecordImvic(item.key, '-');
                      }}
                      className={`h-9 rounded-lg font-lab-mono text-sm font-extrabold border cursor-pointer transition-colors ${
                        val === '-'
                          ? 'bg-slate-800 border-slate-900 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-sky-400'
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

        {/* 2. TSI SLANT/BUTT, GAS & H2S RECORDING */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xs space-y-3">
          <h2 className="text-sm font-extrabold text-slate-900">
            {isAr ? '2. تسجيل تفاعل وسط TSI ثلاثي السكر' : '2. Record Triple Sugar Iron (TSI) Code'}
          </h2>

          {/* Slant / Butt */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-600">
              {isAr ? 'السطح المائل / القعر (Slant / Butt):' : 'Slant / Butt Reaction:'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { code: 'A/A', testId: 'imvic-tsi-AA', subAr: 'أصفر / أصفر', subEn: 'Yellow / Yellow' },
                  { code: 'K/A', testId: 'imvic-tsi-KA', subAr: 'أحمر / أصفر', subEn: 'Red / Yellow' },
                  { code: 'K/K', testId: 'imvic-tsi-KK', subAr: 'أحمر / أحمر', subEn: 'Red / Red' },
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
                    className={`rounded-xl py-2 px-2 border text-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-600 border-sky-700 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-400'
                    }`}
                  >
                    <div dir="ltr" className="font-lab-mono text-sm font-extrabold">
                      {opt.code}
                    </div>
                    <div
                      className={`text-[11px] font-semibold ${
                        active ? 'text-sky-100' : 'text-slate-500'
                      }`}
                    >
                      {isAr ? opt.subAr : opt.subEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gas & H2S */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2 space-y-1.5">
              <div className="text-xs font-extrabold text-slate-800 text-center">
                {isAr ? 'إنتاج الغاز (Gas)' : 'Gas Production'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="imvic-tsi-gas-plus"
                  onClick={() => {
                    labAudio.playClick();
                    onRecordTsiGas('+');
                  }}
                  className={`h-9 rounded-lg font-lab-mono text-sm font-extrabold border cursor-pointer ${
                    state.recordedTsiGas === '+'
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-sky-400'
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
                  className={`h-9 rounded-lg font-lab-mono text-sm font-extrabold border cursor-pointer ${
                    state.recordedTsiGas === '-'
                      ? 'bg-slate-800 border-slate-900 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-sky-400'
                  }`}
                >
                  −
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2 space-y-1.5">
              <div className="text-xs font-extrabold text-slate-800 text-center">
                {isAr ? 'كبريتيد الهيدروجين (H₂S)' : 'H₂S Blackening'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="imvic-tsi-h2s-plus"
                  onClick={() => {
                    labAudio.playClick();
                    onRecordTsiH2s('+');
                  }}
                  className={`h-9 rounded-lg font-lab-mono text-sm font-extrabold border cursor-pointer ${
                    state.recordedTsiH2s === '+'
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-sky-400'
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
                  className={`h-9 rounded-lg font-lab-mono text-sm font-extrabold border cursor-pointer ${
                    state.recordedTsiH2s === '-'
                      ? 'bg-slate-800 border-slate-900 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-sky-400'
                  }`}
                >
                  −
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 3. FINAL ORGANISM IDENTIFICATION & SUBMIT */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
              <Microscope className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <span>
                {isAr ? '3. التعريف النهائي للعزلة المجهولة' : '3. Final Unknown Isolate Identification'}
              </span>
            </h2>
            <span className="text-[11px] font-bold text-slate-500">
              {isAr ? 'راجع جدول LabPad' : 'Check LabPad Matrix'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                  className={`rounded-xl p-2.5 border text-start cursor-pointer transition-all ${
                    selected
                      ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-200'
                      : 'bg-slate-50 border-slate-200 hover:border-sky-400'
                  }`}
                >
                  <div className="text-xs font-extrabold text-slate-900 italic">
                    {org.nameEn}
                  </div>
                  <div
                    dir="ltr"
                    className="mt-0.5 font-lab-mono text-[11px] font-bold text-sky-700"
                  >
                    {org.atccStrain}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    {org.standardRef}
                  </div>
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
            className={`w-full h-11 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors ${
              readyToSubmit
                ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer shadow-sm'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isAr
                ? 'اعتماد التقرير الكيميائي الحيوي (IMViC + TSI)'
                : 'Submit Biochemical Identification Report'}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}

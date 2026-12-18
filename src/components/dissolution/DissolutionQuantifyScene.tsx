import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Sun,
} from 'lucide-react';
import {
  DissolutionAnalyzerId,
  DissolutionEvaluation,
  DissolutionState,
  generateOverlappingUvSpectra,
  getFormulationProfile,
  isQuantificationComplete,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { DissolutionHplcBench } from './DissolutionHplcBench';
import { DissolutionUvVisBench } from './DissolutionUvVisBench';

interface DissolutionQuantifySceneProps {
  state: DissolutionState;
  evaluation: DissolutionEvaluation;
  onSelectAnalyzer: (analyzer: DissolutionAnalyzerId) => void;
  onResetAnalyzerChoice: () => void;
  onWipeCuvette: () => void;
  onZeroUvBlank: () => void;
  onReadUvSample: () => void;
  onTransferHplcVial: () => void;
  onLoadHplcAutosampler: () => void;
  onRunHplcSeparation: () => void;
  onProceedToProfile: () => void;
}

export function DissolutionQuantifyScene({
  state,
  evaluation,
  onSelectAnalyzer,
  onResetAnalyzerChoice,
  onWipeCuvette,
  onZeroUvBlank,
  onReadUvSample,
  onTransferHplcVial,
  onLoadHplcAutosampler,
  onRunHplcSeparation,
  onProceedToProfile,
}: DissolutionQuantifySceneProps) {
  const { t, lang, isRtl } = useI18n();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const formulation = getFormulationProfile(
    state.dosageForm,
    state.formulationType
  );
  const api1 = formulation.apis[0];
  const api2 = formulation.apis[1];
  const formulationTitle =
    lang === 'ar' ? formulation.nameAr : formulation.nameEn;
  const quantified = isQuantificationComplete(state);

  // ================= PHASE A: SCIENTIFIC DECISION GATE =================
  if (state.selectedAnalyzer === null) {
    const overlapPts = state.uvOverlapWarningShown
      ? generateOverlappingUvSpectra(state)
      : [];

    const toSpecX = (nm: number) => 36 + ((nm - 200) / 140) * 248;
    const toSpecY = (abs: number) => 110 - Math.min(1, abs / 1.0) * 90;

    return (
      <div
        data-testid="diss-scene-quantify"
        className="flex-1 min-h-0 w-full max-w-4xl mx-auto px-2.5 sm:px-6 py-1.5 sm:py-3 flex flex-col items-center justify-center overflow-hidden"
      >
        <div className="w-full rounded-3xl bg-white/95 border-2 border-slate-200/95 shadow-[0_22px_42px_-16px_rgba(15,23,42,0.18)] p-3 sm:p-5 space-y-2.5 sm:space-y-3.5">
          <div className="text-center space-y-0.5">
            <h2 className="text-xs sm:text-base font-extrabold text-slate-900">
              {t('dissolution.routingTitle')}
            </h2>
            <p className="text-[10.5px] sm:text-xs font-bold text-slate-600">
              {t('dissolution.routingSubtitle', {
                formulation: formulationTitle,
              })}
            </p>
          </div>

          {/* Mistake Physics: Overlapping UV Spectrum Warning for Multi-API */}
          {state.uvOverlapWarningShown && (
            <div
              data-testid="diss-uv-overlap-warning"
              className="rounded-2xl bg-rose-50 border-2 border-rose-300 p-2.5 sm:p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
            >
              {/* Overlapping Dual UV Spectra SVG (Strict LTR) */}
              <div
                dir="ltr"
                className="sm:col-span-5 rounded-xl bg-slate-950 border border-slate-800 p-2"
              >
                <svg
                  direction="ltr"
                  style={{ direction: 'ltr' }}
                  viewBox="0 0 300 130"
                  className="w-full h-24 sm:h-28"
                  role="img"
                  aria-label="Overlapping UV-Vis Absorbance Spectra Warning"
                >
                  {[200, 240, 280, 320].map((nm) => (
                    <g key={nm}>
                      <line
                        x1={toSpecX(nm)}
                        y1={14}
                        x2={toSpecX(nm)}
                        y2={110}
                        stroke="#1E293B"
                        strokeWidth="1"
                      />
                      <text
                        x={toSpecX(nm)}
                        y={124}
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="8"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {nm}nm
                      </text>
                    </g>
                  ))}
                  {/* API 1 spectrum */}
                  <path
                    d={overlapPts
                      .map(
                        (p, i) =>
                          `${i === 0 ? 'M' : 'L'} ${toSpecX(p.nm).toFixed(1)} ${toSpecY(p.api1Abs).toFixed(1)}`
                      )
                      .join(' ')}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="1.6"
                    strokeDasharray="3 3"
                  />
                  {/* API 2 spectrum */}
                  <path
                    d={overlapPts
                      .map(
                        (p, i) =>
                          `${i === 0 ? 'M' : 'L'} ${toSpecX(p.nm).toFixed(1)} ${toSpecY(p.api2Abs).toFixed(1)}`
                      )
                      .join(' ')}
                    fill="none"
                    stroke="#A78BFA"
                    strokeWidth="1.6"
                    strokeDasharray="3 3"
                  />
                  {/* Combined overlapping total absorbance */}
                  <path
                    d={overlapPts
                      .map(
                        (p, i) =>
                          `${i === 0 ? 'M' : 'L'} ${toSpecX(p.nm).toFixed(1)} ${toSpecY(p.combinedAbs).toFixed(1)}`
                      )
                      .join(' ')}
                    fill="none"
                    stroke="#FB7185"
                    strokeWidth="2.4"
                  />
                  <text
                    x="150"
                    y="15"
                    textAnchor="middle"
                    fill="#FDA4AF"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                    direction={lang === 'ar' ? 'rtl' : 'ltr'}
                    unicodeBidi="embed"
                  >
                    {lang === 'ar' ? 'تداخل طيفي UV!' : 'UV SPECTRAL OVERLAP!'}
                  </text>
                </svg>
              </div>

              <div className="sm:col-span-7 space-y-1.5">
                <div className="flex items-start gap-1.5 text-rose-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span className="text-[11px] sm:text-xs font-extrabold leading-snug">
                    {t('dissolution.uvOverlapAlertTitle')}
                  </span>
                </div>
                <p className="text-[10.5px] sm:text-xs font-semibold text-rose-900 leading-relaxed">
                  {t('dissolution.uvOverlapAlertBody')}
                </p>
                <button
                  type="button"
                  data-testid="diss-overlap-goto-hplc"
                  onClick={() => {
                    labAudio.playClick();
                    onSelectAnalyzer('hplc');
                  }}
                  className="tactile-btn h-8 sm:h-9 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-700 border-violet-700 text-white text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{t('dissolution.uvOverlapRouteHplcBtn')}</span>
                  <ForwardIcon className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* Two Analytical Routing Cards: UV-Vis vs HPLC/GC */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4">
            <button
              type="button"
              data-testid="diss-route-uv"
              onClick={() => {
                if (state.formulationType === 'multi_api') {
                  labAudio.playFailureTone();
                } else {
                  labAudio.playClick();
                }
                onSelectAnalyzer('uv_vis');
              }}
              className="text-start rounded-2xl border-2 border-slate-200 hover:border-sky-400 hover:bg-sky-50/40 bg-white p-3 sm:p-4 transition-all cursor-pointer flex flex-col justify-between gap-2 shadow-xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                    <Sun className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-extrabold text-sky-700">
                    {t('dissolution.routeUvTag')}
                  </span>
                </div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {t('dissolution.routeUvTitle')}
                </h3>
                <p className="text-[10.5px] sm:text-xs font-medium text-slate-600 leading-snug">
                  {t('dissolution.routeUvDesc')}
                </p>
              </div>
              <div
                dir="ltr"
                className="font-lab-mono text-[10px] font-bold text-slate-500 pt-1 border-t border-slate-100"
              >
                λmax = {api1.lambdaMaxNm} nm · A = εbc
              </div>
            </button>

            <button
              type="button"
              data-testid="diss-route-hplc"
              onClick={() => {
                labAudio.playClick();
                onSelectAnalyzer('hplc');
              }}
              className="text-start rounded-2xl border-2 border-slate-200 hover:border-violet-400 hover:bg-violet-50/40 bg-white p-3 sm:p-4 transition-all cursor-pointer flex flex-col justify-between gap-2 shadow-xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-extrabold text-violet-700">
                    {t('dissolution.routeHplcTag')}
                  </span>
                </div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {t('dissolution.routeHplcTitle')}
                </h3>
                <p className="text-[10.5px] sm:text-xs font-medium text-slate-600 leading-snug">
                  {t('dissolution.routeHplcDesc')}
                </p>
              </div>
              <div
                dir="ltr"
                className="font-lab-mono text-[10px] font-bold text-slate-500 pt-1 border-t border-slate-100"
              >
                {api2
                  ? `Rt1 = ${api1.retentionTimeMin}m · Rt2 = ${api2.retentionTimeMin}m`
                  : `Rt = ${api1.retentionTimeMin} min · C18 Column`}
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ================= PHASE B1: HANDS-ON TACTILE UV-VIS SPECTROPHOTOMETER BENCH =================
  if (state.selectedAnalyzer === 'uv_vis') {
    return (
      <DissolutionUvVisBench
        state={state}
        evaluation={evaluation}
        api1={api1}
        quantified={quantified}
        onResetAnalyzerChoice={onResetAnalyzerChoice}
        onWipeCuvette={onWipeCuvette}
        onZeroUvBlank={onZeroUvBlank}
        onReadUvSample={onReadUvSample}
        onProceedToProfile={onProceedToProfile}
      />
    );
  }

  // ================= PHASE B2: SINGLE-HERO TACTILE HPLC AUTOSAMPLER & DUAL-PEAK CHROMATOGRAM =================
  return (
    <DissolutionHplcBench
      state={state}
      evaluation={evaluation}
      api1={api1}
      api2={api2}
      quantified={quantified}
      onResetAnalyzerChoice={onResetAnalyzerChoice}
      onTransferHplcVial={onTransferHplcVial}
      onLoadHplcAutosampler={onLoadHplcAutosampler}
      onRunHplcSeparation={onRunHplcSeparation}
      onProceedToProfile={onProceedToProfile}
    />
  );
}

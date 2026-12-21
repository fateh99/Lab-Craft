import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
} from 'lucide-react';
import {
  DISSOLUTION_DURATION_MIN,
  DISSOLUTION_USP_Q_PCT,
  DissolutionEvaluation,
  DissolutionState,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

interface DissolutionProfileChartSvgProps {
  evaluation: DissolutionEvaluation;
  compact?: boolean;
  actualLabel: string;
  actualApi2Label?: string;
  targetLabel: string;
  uspQLabel: string;
}

/**
 * Reusable USP <711> Dissolution Profile SVG Graph (% Drug Released vs. Time in min)
 * supporting Single-API and Dual-API release curves.
 * Strict LTR SVG layout guarantees zero RTL label inversion or overlap.
 */
export function DissolutionProfileChartSvg({
  evaluation,
  compact = false,
  actualLabel,
  actualApi2Label,
  targetLabel,
  uspQLabel,
}: DissolutionProfileChartSvgProps) {
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const w = 340;
  const h = 196;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const toX = (min: number) =>
    Number((padL + (min / DISSOLUTION_DURATION_MIN) * plotW).toFixed(1));
  const toY = (pct: number) =>
    Number((padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH).toFixed(1));

  const targetPath = evaluation.profile
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.timeMin)} ${toY(p.targetPct)}`)
    .join(' ');
  const actualPath = evaluation.profile
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.timeMin)} ${toY(p.pctReleased)}`)
    .join(' ');

  const hasApi2 =
    evaluation.releaseApi2At30MinPct !== null &&
    evaluation.profile.every((p) => p.pctReleasedApi2 !== undefined);
  const actualApi2Path = hasApi2
    ? evaluation.profile
        .map(
          (p, i) =>
            `${i === 0 ? 'M' : 'L'} ${toX(p.timeMin)} ${toY(p.pctReleasedApi2 ?? 0)}`
        )
        .join(' ')
    : null;

  const qY = toY(DISSOLUTION_USP_Q_PCT);
  const actualStroke = evaluation.passed ? '#10B981' : '#F43F5E';
  const api2Stroke = '#A78BFA';
  const lastPt = evaluation.profile[evaluation.profile.length - 1];
  const lastY1 = lastPt ? toY(lastPt.pctReleased) : padT + 20;
  const lastY2 =
    hasApi2 && lastPt?.pctReleasedApi2 !== undefined
      ? toY(lastPt.pctReleasedApi2)
      : null;

  return (
    <div
      dir="ltr"
      data-testid={compact ? 'diss-chart-compact' : 'diss-profile-chart'}
      className="w-full rounded-2xl bg-slate-950 border border-slate-800 p-2.5 sm:p-3.5 shadow-inner space-y-2"
    >
      <svg
        direction="ltr"
        style={{ direction: 'ltr' }}
        viewBox={`0 0 ${w} ${h}`}
        className={`w-full ${compact ? 'h-36 sm:h-40' : 'h-48 sm:h-56'}`}
        role="img"
        aria-label="USP Dissolution Release Profile Graph"
      >
        {/* Horizontal Grid Lines (0..100%) */}
        {[0, 20, 40, 60, 80, 100].map((pct) => {
          const y = toY(pct);
          return (
            <g key={pct}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke={pct === 80 ? '#F59E0B' : '#1E293B'}
                strokeWidth={pct === 80 ? 1.4 : 1}
                strokeDasharray={pct === 80 ? '5 4' : undefined}
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fill={pct === 80 ? '#FBBF24' : '#94A3B8'}
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight={pct === 80 ? '800' : '600'}
              >
                {pct}%
              </text>
            </g>
          );
        })}

        {/* Vertical Time Ticks (0..30 min) */}
        {[0, 5, 10, 15, 20, 25, 30].map((min) => {
          const x = toX(min);
          return (
            <g key={min}>
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={padT + plotH}
                stroke="#1E293B"
                strokeWidth="1"
              />
              <text
                x={x}
                y={h - 10}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                {min}m
              </text>
            </g>
          );
        })}

        {/* USP Q = 80% Label inside plot */}
        <text
          x={padL + 6}
          y={qY - 4}
          textAnchor="start"
          fill="#FBBF24"
          fontSize="8.5"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
        >
          Q = 80% (USP &lt;711&gt;)
        </text>

        {/* Reference Ideal Dissolution Curve (dashed sky) */}
        <path
          d={targetPath}
          fill="none"
          stroke="#38BDF8"
          strokeOpacity="0.45"
          strokeWidth="1.8"
          strokeDasharray="4 4"
        />

        {/* Actual Run API 1 Dissolution Curve */}
        <path
          d={actualPath}
          fill="none"
          stroke={actualStroke}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Actual Run API 2 Dissolution Curve (Multi-API only) */}
        {actualApi2Path && (
          <path
            d={actualApi2Path}
            fill="none"
            stroke={api2Stroke}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* API 1 Data Points */}
        {evaluation.profile.map((pt) => (
          <circle
            key={`api1-${pt.timeMin}`}
            cx={toX(pt.timeMin)}
            cy={toY(pt.pctReleased)}
            r={pt.timeMin === 30 ? 4.5 : 2.8}
            fill={actualStroke}
            stroke="#0F172A"
            strokeWidth="1.2"
          />
        ))}

        {/* API 2 Data Points */}
        {hasApi2 &&
          evaluation.profile.map((pt) => (
            <circle
              key={`api2-${pt.timeMin}`}
              cx={toX(pt.timeMin)}
              cy={toY(pt.pctReleasedApi2 ?? 0)}
              r={pt.timeMin === 30 ? 4 : 2.5}
              fill={api2Stroke}
              stroke="#0F172A"
              strokeWidth="1.2"
            />
          ))}

        {/* Final 30-min Value Callout (API 1) */}
        {lastPt && (
          <text
            x={toX(30) - 6}
            y={Math.max(padT + 10, lastY1 - 8)}
            textAnchor="end"
            fill={actualStroke}
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            {lastPt.pctReleased.toFixed(1)}%
          </text>
        )}

        {/* Final 30-min Value Callout (API 2) */}
        {hasApi2 && lastPt?.pctReleasedApi2 !== undefined && lastY2 !== null && (
          <text
            x={toX(30) - 6}
            y={Math.min(
              padT + plotH - 4,
              Math.abs(lastY2 - lastY1) < 13 ? lastY2 + 13 : lastY2 + 11
            )}
            textAnchor="end"
            fill={api2Stroke}
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            {lastPt.pctReleasedApi2.toFixed(1)}%
          </text>
        )}
      </svg>

      {/* Clean Legend Row */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] font-bold text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-3 h-0.5 rounded-full ${
              evaluation.passed ? 'bg-emerald-400' : 'bg-rose-400'
            }`}
          />
          <span>{actualLabel}</span>
        </span>
        {hasApi2 && actualApi2Label && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 rounded-full bg-violet-400" />
            <span>{actualApi2Label}</span>
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t border-dashed border-sky-400" />
          <span>{targetLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t border-dashed border-amber-400" />
          <span>{uspQLabel}</span>
        </span>
      </div>
    </div>
  );
}

interface DissolutionProfileSceneProps {
  state: DissolutionState;
  evaluation: DissolutionEvaluation;
  onOpenResult: () => void;
}

export function DissolutionProfileScene({
  state,
  evaluation,
  onOpenResult,
}: DissolutionProfileSceneProps) {
  const { t, lang } = useI18n();

  const bannerText = (() => {
    if (evaluation.passed) {
      return t('dissolution.bannerPass', {
        pct: evaluation.releaseAt30MinPct.toFixed(1),
      });
    }
    switch (evaluation.primaryFault) {
      case 'not_degassed':
        return t('dissolution.bannerNotDegassed', {
          pct: evaluation.releaseAt30MinPct.toFixed(1),
        });
      case 'capsule_floating_paddle':
        return t('dissolution.bannerFloatingCapsule', {
          pct: evaluation.releaseAt30MinPct.toFixed(1),
        });
      case 'uv_not_wiped':
        return t('dissolution.bannerUvSmudge');
      case 'uv_not_zeroed':
        return t('dissolution.bannerUvUnzeroed');
      case 'temp_low':
        return t('dissolution.bannerTempLow', {
          temp: state.bathTempC.toFixed(1),
          pct: evaluation.releaseAt30MinPct.toFixed(1),
        });
      case 'temp_high':
        return t('dissolution.bannerTempHigh', {
          temp: state.bathTempC.toFixed(1),
        });
      case 'rpm_low':
        return t('dissolution.bannerRpmLow', {
          rpm: String(state.rpm),
          pct: evaluation.releaseAt30MinPct.toFixed(1),
        });
      case 'rpm_high':
        return t('dissolution.bannerRpmHigh', {
          rpm: String(state.rpm),
        });
      case 'volume_off':
        return t('dissolution.bannerVolumeOff', {
          vol: String(Math.round(state.mediaVolumeMl)),
        });
      case 'not_quantified':
        return t('dissolution.bannerNotQuantified');
      case 'water_on_concentrated_acid':
        return lang === 'ar'
          ? 'مخالفة سلامة حرجة: تم صبّ الماء مباشرةً فوق حمض مركز (\u2066HCl / H₃PO₄\u2069)، ما ولّد أبخرة طاردة للحرارة. أضف الحمض إلى الماء دائماً.'
          : 'Critical safety violation: water was poured onto concentrated acid (HCl / H₃PO₄), generating exothermic vapor. Always add acid into water.';
      case 'buffer_ph_off':
        return lang === 'ar'
          ? 'انحراف الأس الهيدروجيني للمحلول الدارئ: اضبط \u2066pH\u2069 عند \u20665.80 ± 0.05\u2069 قبل بدء الانحلال.'
          : 'Buffer medium pH out of spec: adjust and verify pH at 5.80 ± 0.05 before starting dissolution.';
      default:
        return t('dissolution.bannerNotSampled');
    }
  })();

  return (
    <div
      data-testid="diss-scene-profile"
      className="flex-1 min-h-0 w-full max-w-4xl mx-auto px-2.5 sm:px-6 py-1.5 sm:py-3 flex flex-col items-center justify-center overflow-hidden"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-white/95 border-2 border-slate-200/95 shadow-[0_22px_44px_-16px_rgba(15,23,42,0.2)] p-3 sm:p-5 space-y-2.5 sm:space-y-3.5">
        {/* Header + Key KPI Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
            {t('dissolution.profileTitle')}
          </h2>

          <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
            <div className="text-start sm:text-end">
              <div className="text-[9.5px] font-bold text-slate-500">
                {t('dissolution.metricRelease30')}
              </div>
              <div
                dir="ltr"
                data-testid="diss-release-30-val"
                className={`font-lab-mono text-base sm:text-lg font-extrabold tabular-nums leading-none mt-0.5 ${
                  evaluation.releasePctInSpec ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {evaluation.releaseApi2At30MinPct !== null
                  ? `${evaluation.releaseAt30MinPct.toFixed(1)}% / ${evaluation.releaseApi2At30MinPct.toFixed(1)}%`
                  : `${evaluation.releaseAt30MinPct.toFixed(1)}%`}
              </div>
            </div>

            <div className="text-end">
              <div className="text-[9.5px] font-bold text-slate-500">
                {t('dissolution.metricUspVerdict')}
              </div>
              <div
                data-testid="diss-usp-verdict"
                className={`text-xs sm:text-sm font-extrabold leading-none mt-0.5 ${
                  evaluation.passed ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {evaluation.passed
                  ? t('dissolution.verdictPass')
                  : t('dissolution.verdictFail')}
              </div>
            </div>
          </div>
        </div>

        {/* Live USP <711> Dissolution Curve */}
        <DissolutionProfileChartSvg
          evaluation={evaluation}
          actualLabel={t('dissolution.legendActual')}
          actualApi2Label={t('dissolution.legendActualApi2')}
          targetLabel={t('dissolution.legendTarget')}
          uspQLabel={t('dissolution.legendUspQ')}
        />

        {/* Cause-and-Effect Diagnostic Banner */}
        <div
          data-testid="diss-profile-banner"
          className={`rounded-2xl border px-3 py-2.5 text-[11px] sm:text-xs font-bold flex items-start gap-2 ${
            evaluation.passed
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-rose-50 border-rose-200 text-rose-950'
          }`}
        >
          {evaluation.passed ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span className="leading-snug">{bannerText}</span>
        </div>

        {/* Open Blurred Result Overlay CTA */}
        <div className="flex justify-center pt-0.5">
          <button
            type="button"
            data-testid="diss-inspect-report-btn"
            onClick={() => {
              labAudio.playClick();
              onOpenResult();
            }}
            className="tactile-btn h-10 px-5 sm:px-6 rounded-xl bg-sky-500 hover:bg-sky-600 border-sky-600 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('dissolution.inspectReportBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

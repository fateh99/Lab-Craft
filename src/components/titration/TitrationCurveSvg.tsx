import React from 'react';
import {
  INDICATOR_SPECS,
  TitrationEvaluation,
  TitrationIndicatorId,
} from '../../engine/titrationEngine';
import { useI18n } from '../../i18n/I18nContext';

interface TitrationCurveSvgProps {
  evaluation: TitrationEvaluation;
  equivalenceVolumeMl: number;
  userVolumeMl: number;
  indicator: TitrationIndicatorId;
  compact?: boolean;
}

/**
 * High-precision dark-slate SVG pH Titration Curve (pH 0–14 vs. Volume 0–50 mL).
 * Strict LTR container & SVG direction prevent Arabic RTL axis mirroring.
 */
export function TitrationCurveSvg({
  evaluation,
  equivalenceVolumeMl,
  userVolumeMl,
  indicator,
  compact = false,
}: TitrationCurveSvgProps) {
  const { t } = useI18n();

  const W = 360;
  const H = compact ? 168 : 206;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (vol: number) => padL + (Math.max(0, Math.min(50, vol)) / 50) * plotW;
  const toY = (ph: number) => padT + (1 - Math.max(0, Math.min(14, ph)) / 14) * plotH;

  const curvePath = evaluation.curve
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.volumeMl).toFixed(1)} ${toY(pt.ph).toFixed(1)}`)
    .join(' ');

  const indSpec = indicator !== 'none' ? INDICATOR_SPECS[indicator] : null;
  const bandFill =
    indicator === 'phenolphthalein'
      ? 'rgba(244, 114, 182, 0.22)'
      : indicator === 'bromothymol_blue'
        ? 'rgba(16, 185, 129, 0.22)'
        : indicator === 'methyl_orange'
          ? 'rgba(251, 146, 60, 0.22)'
          : 'transparent';

  const bandStroke =
    indicator === 'phenolphthalein'
      ? '#F472B6'
      : indicator === 'bromothymol_blue'
        ? '#34D399'
        : indicator === 'methyl_orange'
          ? '#FB923C'
          : 'transparent';

  const eqX = toX(equivalenceVolumeMl);
  const eqY = toY(7.0);
  const userX = toX(userVolumeMl);
  const userY = toY(evaluation.finalPh);
  const userDotColor = evaluation.passed ? '#10B981' : '#FB7185';

  return (
    <div
      dir="ltr"
      data-testid="titration-curve-chart"
      className="w-full rounded-2xl bg-[#0B1220] border border-slate-800 p-3 space-y-2"
    >
      <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-slate-300">
        <span>{t('titration.curveTitle')}</span>
        <span className="font-lab-mono tabular-nums text-sky-300">
          V_eq = {equivalenceVolumeMl.toFixed(2)} mL
        </span>
      </div>

      <svg
        direction="ltr"
        style={{ direction: 'ltr' }}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block"
        role="img"
        aria-label="Acid-Base Titration pH Curve"
      >
        {/* Horizontal pH Grid Lines */}
        {[0, 2, 4, 7, 10, 12, 14].map((phTick) => {
          const y = toY(phTick);
          const isNeutral = phTick === 7;
          return (
            <g key={phTick}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={isNeutral ? '#334155' : '#1E293B'}
                strokeWidth={isNeutral ? 1 : 0.75}
                strokeDasharray={isNeutral ? '3 3' : undefined}
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fill="#94A3B8"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                {phTick}
              </text>
            </g>
          );
        })}

        {/* Vertical Volume Grid Lines */}
        {[0, 10, 20, 30, 40, 50].map((vTick) => {
          const x = toX(vTick);
          return (
            <g key={vTick}>
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={H - padB}
                stroke="#1E293B"
                strokeWidth="0.75"
              />
              <text
                x={x}
                y={H - 8}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                {vTick}mL
              </text>
            </g>
          );
        })}

        {/* Selected Indicator pH Transition Band */}
        {indSpec && (
          <g>
            <rect
              x={padL}
              y={toY(indSpec.pHHigh)}
              width={plotW}
              height={Math.max(4, toY(indSpec.pHLow) - toY(indSpec.pHHigh))}
              fill={bandFill}
            />
            <line
              x1={padL}
              y1={toY(indSpec.pHHigh)}
              x2={W - padR}
              y2={toY(indSpec.pHHigh)}
              stroke={bandStroke}
              strokeWidth="0.8"
              strokeDasharray="3 3"
              opacity="0.7"
            />
            <line
              x1={padL}
              y1={toY(indSpec.pHLow)}
              x2={W - padR}
              y2={toY(indSpec.pHLow)}
              stroke={bandStroke}
              strokeWidth="0.8"
              strokeDasharray="3 3"
              opacity="0.7"
            />
          </g>
        )}

        {/* True Equivalence Vertical Reference */}
        <line
          x1={eqX}
          y1={padT}
          x2={eqX}
          y2={H - padB}
          stroke="#10B981"
          strokeWidth="1.2"
          strokeDasharray="4 3"
          opacity="0.8"
        />

        {/* Smooth pH Titration Curve */}
        <path
          d={curvePath}
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* True Equivalence Point Dot (V_eq, pH 7.0) */}
        <circle
          cx={eqX}
          cy={eqY}
          r="4.2"
          fill="#10B981"
          stroke="#0B1220"
          strokeWidth="1.5"
        />

        {/* User Stopping Point Marker */}
        <circle
          cx={userX}
          cy={userY}
          r="5"
          fill={userDotColor}
          stroke="#FFFFFF"
          strokeWidth="1.6"
        />

        {/* Compact Callout for User Stopping Point */}
        <text
          x={userX > W - 95 ? userX - 8 : userX + 8}
          y={Math.max(padT + 10, Math.min(H - padB - 6, userY - 6))}
          textAnchor={userX > W - 95 ? 'end' : 'start'}
          fill={userDotColor}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
        >
          {userVolumeMl.toFixed(2)} mL (pH {evaluation.finalPh.toFixed(1)})
        </text>
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[9.5px] font-bold text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
          <span>{t('titration.curveTrueEq')}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-2.5 h-2.5 rounded-full inline-block ${
              evaluation.passed ? 'bg-emerald-400' : 'bg-rose-400'
            }`}
          />
          <span>{t('titration.curveYourStop')}</span>
        </span>
        {indSpec && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-2 rounded-xs inline-block border"
              style={{ backgroundColor: bandFill, borderColor: bandStroke }}
            />
            <span>{t('titration.curveBand')}</span>
          </span>
        )}
      </div>
    </div>
  );
}

import React from 'react';
import {
  UvVisReading,
  UvVisRegressionResult,
  computeUnknownConcentrationFromCurve,
} from '../../engine/uvVisEngine';
import { useI18n } from '../../i18n/I18nContext';

export interface UvVisCalibrationChartProps {
  standardReadings: readonly UvVisReading[];
  regression: UvVisRegressionResult;
  unknownReading?: UvVisReading | null;
  compact?: boolean;
  className?: string;
}

/**
 * Precision SVG Beer-Lambert Calibration Curve (Absorbance vs. Concentration µg/mL).
 * Renders hairline grid axes, measured standard nodes, OLS best-fit line, live
 * slope/intercept/R² tabular telemetry, and Unknown interpolation crosshairs.
 */
export function UvVisCalibrationChart({
  standardReadings,
  regression,
  unknownReading = null,
  compact = false,
  className = '',
}: UvVisCalibrationChartProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  // Plot geometry in SVG coordinate units
  const W = 380;
  const H = compact ? 188 : 226;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxX = 22; // µg/mL
  const maxY = Math.max(
    1.6,
    ...standardReadings.map((r) => r.absorbance + 0.15),
    unknownReading ? unknownReading.absorbance + 0.15 : 0
  );
  const yCeiling = Number((Math.ceil(maxY * 5) / 5).toFixed(1));

  const mapX = (conc: number) => padL + (Math.max(0, Math.min(maxX, conc)) / maxX) * plotW;
  const mapY = (abs: number) => padT + plotH - (Math.max(0, Math.min(yCeiling, abs)) / yCeiling) * plotH;

  const xTicks = [0, 5, 10, 15, 20];
  const yTicks = [0, yCeiling * 0.25, yCeiling * 0.5, yCeiling * 0.75, yCeiling];

  const calcUnknownConc =
    unknownReading && regression.valid
      ? computeUnknownConcentrationFromCurve(unknownReading.absorbance, regression)
      : null;

  // Regression line endpoints (clipped to plot bounds)
  const regX1 = 0;
  const regY1 = regression.valid ? regression.intercept : 0;
  const regX2 = 21;
  const regY2 = regression.valid ? regression.slope * regX2 + regression.intercept : 0;

  return (
    <div
      data-testid="uvvis-calibration-chart"
      className={`rounded-2xl bg-white border border-slate-200 p-3 flex flex-col gap-2 ${className}`}
    >
      {/* Header + Live OLS Telemetry (clean unboxed tabular metadata) */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-xs font-extrabold text-slate-800">
          {isAr
            ? 'منحنى المعايرة (Beer-Lambert)'
            : 'Beer-Lambert Calibration Curve'}
        </div>
        <div
          dir="ltr"
          className="flex items-center gap-2 text-[11px] font-lab-mono tabular-nums text-slate-600"
        >
          <span>
            m={regression.valid ? regression.slope.toFixed(4) : '—'}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span>
            b={regression.valid ? regression.intercept.toFixed(3) : '—'}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span
            className={`font-extrabold ${
              !regression.valid
                ? 'text-slate-400'
                : regression.rSquared >= 0.995
                  ? 'text-emerald-600'
                  : regression.rSquared >= 0.96
                    ? 'text-amber-600'
                    : 'text-rose-600'
            }`}
          >
            R²={regression.valid ? regression.rSquared.toFixed(4) : '—'}
          </span>
        </div>
      </div>

      {/* Crisp SVG Plot */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label={
          isAr
            ? 'مخطط منحنى المعايرة بين الامتصاصية والتركيز بالميكروغرام لكل مل'
            : 'Calibration curve plotting Absorbance versus Concentration in micrograms per milliliter'
        }
      >
        <defs>
          <filter id="uvPointGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle Plot Surface */}
        <rect
          x={padL}
          y={padT}
          width={plotW}
          height={plotH}
          rx={6}
          fill="#f8fafc"
          stroke="#e2e8f0"
          strokeWidth={1}
        />

        {/* Horizontal Gridlines + Y Labels */}
        {yTicks.map((val, idx) => {
          const py = mapY(val);
          return (
            <g key={`y-${idx}`}>
              <line
                x1={padL}
                y1={py}
                x2={padL + plotW}
                y2={py}
                stroke="#e2e8f0"
                strokeWidth={0.8}
                strokeDasharray={idx === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 6}
                y={py + 3}
                textAnchor="end"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fill="#64748b"
              >
                {val.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Vertical Gridlines + X Labels */}
        {xTicks.map((val) => {
          const px = mapX(val);
          return (
            <g key={`x-${val}`}>
              <line
                x1={px}
                y1={padT}
                x2={px}
                y2={padT + plotH}
                stroke="#e2e8f0"
                strokeWidth={0.8}
                strokeDasharray={val === 0 ? undefined : '3 3'}
              />
              <text
                x={px}
                y={padT + plotH + 14}
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fill="#64748b"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Axes Titles */}
        <text
          x={padL + plotW / 2}
          y={H - 4}
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="#475569"
        >
          {isAr ? 'التركيز (µg/mL)' : 'Concentration (µg/mL)'}
        </text>
        <text
          x={12}
          y={padT + plotH / 2}
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="#475569"
          transform={`rotate(-90 12 ${padT + plotH / 2})`}
        >
          Abs (AU)
        </text>

        {/* OLS Linear Regression Line */}
        {regression.valid && (
          <line
            x1={mapX(regX1)}
            y1={mapY(regY1)}
            x2={mapX(regX2)}
            y2={mapY(regY2)}
            stroke="#0284c7"
            strokeWidth={2}
            strokeLinecap="round"
          />
        )}

        {/* Unknown Sample Dashed Interpolation Crosshairs */}
        {unknownReading && calcUnknownConc !== null && (
          <g>
            {/* Horizontal line from Y-axis to curve */}
            <line
              x1={padL}
              y1={mapY(unknownReading.absorbance)}
              x2={mapX(calcUnknownConc)}
              y2={mapY(unknownReading.absorbance)}
              stroke="#d97706"
              strokeWidth={1.6}
              strokeDasharray="4 3"
            />
            {/* Vertical drop line down to X-axis */}
            <line
              x1={mapX(calcUnknownConc)}
              y1={mapY(unknownReading.absorbance)}
              x2={mapX(calcUnknownConc)}
              y2={padT + plotH}
              stroke="#d97706"
              strokeWidth={1.6}
              strokeDasharray="4 3"
            />
            {/* Highlighted Unknown Point */}
            <circle
              cx={mapX(calcUnknownConc)}
              cy={mapY(unknownReading.absorbance)}
              r={5.5}
              fill="#f59e0b"
              stroke="#ffffff"
              strokeWidth={2}
              filter="url(#uvPointGlow)"
            />
            <text
              x={Math.min(padL + plotW - 44, mapX(calcUnknownConc) + 8)}
              y={Math.max(padT + 14, mapY(unknownReading.absorbance) - 8)}
              fontSize="9.5"
              fontWeight="800"
              fontFamily="JetBrains Mono, monospace"
              fill="#b45309"
            >
              {calcUnknownConc.toFixed(1)} µg/mL
            </text>
          </g>
        )}

        {/* Measured Standard Points */}
        {standardReadings.map((pt) => {
          const cx = mapX(pt.concentrationUgMl);
          const cy = mapY(pt.absorbance);
          const hasDefect = pt.smudgeError || pt.strayLightError || pt.offPeakError;
          return (
            <g key={pt.cuvetteId}>
              <circle
                cx={cx}
                cy={cy}
                r={5}
                fill={hasDefect ? '#e11d48' : '#0ea5e9'}
                stroke="#ffffff"
                strokeWidth={2}
                filter="url(#uvPointGlow)"
              />
              <text
                x={cx}
                y={Math.max(padT + 11, cy - 8)}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                fill={hasDefect ? '#be123c' : '#0369a1'}
              >
                {pt.absorbance.toFixed(3)}
              </text>
            </g>
          );
        })}

        {/* Empty State Guidance inside Plot */}
        {standardReadings.length === 0 && (
          <text
            x={padL + plotW / 2}
            y={padT + plotH / 2}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#94a3b8"
          >
            {isAr
              ? 'قس المحاليل القياسية (5–20 µg/mL) لرسم المنحنى'
              : 'Measure 5–20 µg/mL standards to plot curve'}
          </text>
        )}
      </svg>
    </div>
  );
}

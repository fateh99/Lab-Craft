import { Component, ReactNode } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface LabChartSeries {
  dataKey: string;
  name: string;
  color: string;
  dashed?: boolean;
}

export interface LiveLabChartProps<TData extends object> {
  data: TData[];
  xKey: string;
  series: LabChartSeries[];
  variant?: 'area' | 'line';
  title?: string;
  yDomain?: [number | 'auto', number | 'auto'];
  height?: number;
  legendLabels?: Array<{ label: string; color: string }>;
}

class ChartErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

/** Lightweight SVG sparkline fallback if Recharts fails in any environment */
function SvgFallbackChart<TData extends object>({
  data,
  series,
  height,
}: {
  data: TData[];
  series: LabChartSeries[];
  height: number;
}) {
  if (data.length < 2) return null;
  const w = 280;
  const h = height;
  const pad = 16;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full"
      style={{ height: `${height}px` }}
      aria-label="Fallback chart"
    >
      {series.map((s) => {
        const vals = data.map((d) =>
          Number((d as Record<string, unknown>)[s.dataKey] ?? 0)
        );
        const min = Math.min(...vals);
        const max = Math.max(...vals, min + 1);
        const pts = vals
          .map((v, i) => {
            const px = pad + (i / (vals.length - 1)) * (w - pad * 2);
            const py = h - pad - ((v - min) / (max - min)) * (h - pad * 2);
            return `${px.toFixed(1)},${py.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polyline
            key={s.dataKey}
            fill="none"
            stroke={s.color}
            strokeWidth={2.2}
            strokeDasharray={s.dashed ? '4 4' : undefined}
            points={pts}
          />
        );
      })}
    </svg>
  );
}

/**
 * Reusable real-time scientific chart component (Recharts) supporting
 * area and line plots styled with LabCraft's warm tactile palette.
 */
export default function LiveLabChart<TData extends object>({
  data,
  xKey,
  series,
  variant = 'area',
  title,
  yDomain = ['auto', 'auto'],
  height = 144,
  legendLabels,
}: LiveLabChartProps<TData>) {
  const gradientPrefix = `labcraft-grad-${variant}`;

  return (
    <div
      data-testid="live-lab-chart"
      className="rounded-xl border border-slate-200 bg-white p-2.5"
    >
      {title && (
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-extrabold text-slate-800">
            {title}
          </span>
        </div>
      )}

      <div
        dir="ltr"
        data-testid="labpad-recharts-container"
        style={{ height: `${height}px` }}
        className="w-full"
      >
        <ChartErrorBoundary
          fallback={
            <SvgFallbackChart data={data} series={series} height={height} />
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            {variant === 'line' ? (
              <LineChart
                data={data}
                margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey={xKey}
                  tick={{ fontSize: 10, fill: '#64748B' }}
                />
                <YAxis
                  domain={yDomain}
                  tick={{ fontSize: 10, fill: '#64748B' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.75rem',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFDF9',
                    fontSize: '11px',
                  }}
                />
                {series.map((s) => (
                  <Line
                    key={s.dataKey}
                    type="monotone"
                    dataKey={s.dataKey}
                    name={s.name}
                    stroke={s.color}
                    strokeWidth={s.dashed ? 2 : 2.5}
                    strokeDasharray={s.dashed ? '4 4' : undefined}
                    dot={false}
                  />
                ))}
              </LineChart>
            ) : (
              <AreaChart
                data={data}
                margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
              >
                <defs>
                  {series.map((s, idx) => (
                    <linearGradient
                      key={s.dataKey}
                      id={`${gradientPrefix}-${idx}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor={s.color}
                        stopOpacity={0.32}
                      />
                      <stop
                        offset="95%"
                        stopColor={s.color}
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey={xKey}
                  tick={{ fontSize: 10, fill: '#64748B' }}
                />
                <YAxis
                  domain={yDomain}
                  tick={{ fontSize: 10, fill: '#64748B' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.75rem',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFDF9',
                    fontSize: '11px',
                  }}
                />
                {series.map((s, idx) => (
                  <Area
                    key={s.dataKey}
                    type="monotone"
                    dataKey={s.dataKey}
                    name={s.name}
                    stroke={s.color}
                    strokeWidth={s.dashed ? 2 : 2.5}
                    strokeDasharray={s.dashed ? '4 4' : undefined}
                    fill={
                      s.dashed
                        ? 'none'
                        : `url(#${gradientPrefix}-${idx})`
                    }
                  />
                ))}
              </AreaChart>
            )}
          </ResponsiveContainer>
        </ChartErrorBoundary>
      </div>

      {legendLabels && legendLabels.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3 text-[10px] font-bold text-slate-600">
          {legendLabels.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1">
              <span
                className="w-2.5 h-1 rounded"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

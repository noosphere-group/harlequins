import { useMemo, useState } from 'react';
import type { Translations } from '../lib/i18n';
import { formatClock } from '../lib/ui';
import type { LogEntry, LogWindowMetric } from '../types/siem';

interface MetricsOverviewProps {
  t: Translations;
  logs: LogEntry[];
  metrics: LogWindowMetric[];
}

const CHART_WIDTH = 820;
const CHART_HEIGHT = 200;
const PAD_LEFT = 52;
const PAD_RIGHT = 18;
const PAD_TOP = 18;
const PAD_BOTTOM = 28;
const PLOT_WIDTH = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

export function MetricsOverview({ t, metrics }: MetricsOverviewProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartGeometry = useMemo(() => {
    if (metrics.length === 0) return null;

    const count = metrics.length;
    const getX = (idx: number) =>
      count === 1 ? PAD_LEFT + PLOT_WIDTH / 2 : PAD_LEFT + (idx / (count - 1)) * PLOT_WIDTH;
    const getY = (rate: number) => {
      const clamped = Math.max(0, Math.min(1, rate));
      return PAD_TOP + (1 - clamped) * PLOT_HEIGHT;
    };

    const points = metrics.map((m, idx) => ({
      idx,
      metric: m,
      x: getX(idx),
      yRate: getY(m.error_rate),
    }));

    const rateLine = points.map((p) => `${p.x.toFixed(1)},${p.yRate.toFixed(1)}`).join(' ');

    const areaPath = [
      `M ${points[0].x.toFixed(1)} ${(PAD_TOP + PLOT_HEIGHT).toFixed(1)}`,
      ...points.map((p) => `L ${p.x.toFixed(1)} ${p.yRate.toFixed(1)}`),
      `L ${points[points.length - 1].x.toFixed(1)} ${(PAD_TOP + PLOT_HEIGHT).toFixed(1)}`,
      'Z',
    ].join(' ');

    const labelStep = Math.max(1, Math.floor((points.length - 1) / 4));
    const xTicks = points.filter(
      (_, i) => i === 0 || i === points.length - 1 || i % labelStep === 0
    );

    return { points, rateLine, areaPath, xTicks };
  }, [metrics]);

  const activePoint =
    chartGeometry && hoveredIdx !== null && chartGeometry.points[hoveredIdx]
      ? chartGeometry.points[hoveredIdx]
      : null;

  const latestMetric = metrics[metrics.length - 1] ?? null;
  const yLabels = [
    { value: 0, label: t.chart.low },
    { value: 0.5, label: t.chart.medium },
    { value: 1, label: t.chart.high },
  ];

  return (
    <section className="rounded-3xl border border-line bg-card p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="h-2.5 w-2.5 rotate-45 bg-emerald-500" aria-hidden="true" />
            <h2 className="text-base font-bold tracking-tight text-ink sm:text-lg">
              {t.chart.title}
            </h2>
            {latestMetric && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  latestMetric.is_spike
                    ? 'bg-rose-500/14 text-rose-700 dark:text-rose-300'
                    : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    latestMetric.is_spike ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'
                  }`}
                />
                {latestMetric.is_spike ? t.chart.peak : t.chart.normal}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-2">{t.chart.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-emerald-500" />
            {t.chart.legendRisk}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rotate-45 bg-rose-500" />
            {t.chart.legendPeak}
          </span>
        </div>
      </div>

      <div className="relative mt-4">
        {!chartGeometry ? (
          <div className="flex h-44 items-center justify-center text-sm text-ink-3">
            {t.chart.noData}
          </div>
        ) : (
          <>
            {activePoint && (
              <div
                className="pointer-events-none absolute top-1 z-10 w-52 rounded-2xl border border-line bg-card p-3 shadow-lg"
                style={{
                  left:
                    activePoint.x > CHART_WIDTH * 0.65
                      ? `calc(${(activePoint.x / CHART_WIDTH) * 100}% - 13.5rem)`
                      : `calc(${(activePoint.x / CHART_WIDTH) * 100}% + 0.5rem)`,
                }}
              >
                <div className="flex items-center justify-between border-b border-line pb-1.5">
                  <span className="font-mono text-[11px] font-medium text-ink-3">
                    {formatClock(activePoint.metric.bucket)}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      activePoint.metric.is_spike
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {activePoint.metric.is_spike ? t.chart.peak : t.chart.normal}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-y-1 text-xs">
                  <span className="text-ink-3">{t.chart.tooltipVisits}</span>
                  <span className="text-right font-semibold tabular-nums text-ink">
                    {activePoint.metric.total_logs}
                  </span>
                  <span className="text-ink-3">{t.chart.tooltipSuspicious}</span>
                  <span className="text-right font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    {activePoint.metric.error_logs}
                  </span>
                </div>
              </div>
            )}

            <svg
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
              className="h-auto w-full select-none overflow-visible"
              role="img"
              aria-label={t.chart.title}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id="harlequinRiskArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {yLabels.map((tick) => {
                const y = PAD_TOP + (1 - tick.value) * PLOT_HEIGHT;
                return (
                  <g key={tick.value}>
                    <line
                      x1={PAD_LEFT}
                      x2={CHART_WIDTH - PAD_RIGHT}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-line"
                      strokeWidth="1"
                      strokeDasharray={tick.value === 0 ? undefined : '3 4'}
                    />
                    <text
                      x={PAD_LEFT - 10}
                      y={y + 4}
                      textAnchor="end"
                      fill="currentColor"
                      className="text-ink-3 text-[11px] font-medium"
                    >
                      {tick.label}
                    </text>
                  </g>
                );
              })}

              <path d={chartGeometry.areaPath} fill="url(#harlequinRiskArea)" />

              <polyline
                fill="none"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={chartGeometry.rateLine}
              />

              {activePoint && (
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={PAD_TOP}
                  y2={PAD_TOP + PLOT_HEIGHT}
                  stroke="currentColor"
                  className="text-ink-3"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {chartGeometry.points.map((p) => {
                const isHovered = hoveredIdx === p.idx;
                const isSpike = p.metric.is_spike;
                const columnWidth =
                  chartGeometry.points.length > 1
                    ? PLOT_WIDTH / (chartGeometry.points.length - 1)
                    : PLOT_WIDTH;

                return (
                  <g key={p.metric.bucket}>
                    {isSpike ? (
                      <g transform={`translate(${p.x}, ${p.yRate})`}>
                        <rect
                          x={-9}
                          y={-9}
                          width={18}
                          height={18}
                          transform="rotate(45)"
                          fill="#f43f5e"
                          fillOpacity="0.22"
                        />
                        <rect
                          x={-5.5}
                          y={-5.5}
                          width={11}
                          height={11}
                          transform="rotate(45)"
                          fill="#f43f5e"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                      </g>
                    ) : (
                      <circle
                        cx={p.x}
                        cy={p.yRate}
                        r={isHovered ? 4.5 : 2.75}
                        fill="#10b981"
                        stroke="var(--card)"
                        strokeWidth="1.5"
                      />
                    )}

                    <rect
                      x={p.x - columnWidth / 2}
                      y={PAD_TOP}
                      width={Math.max(14, columnWidth)}
                      height={PLOT_HEIGHT}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoveredIdx(p.idx)}
                    />
                  </g>
                );
              })}

              {chartGeometry.xTicks.map((tick) => (
                <text
                  key={tick.metric.bucket}
                  x={tick.x}
                  y={CHART_HEIGHT - 6}
                  textAnchor="middle"
                  fill="currentColor"
                  className="text-ink-3 font-mono text-[10px]"
                >
                  {formatClock(tick.metric.bucket)}
                </text>
              ))}
            </svg>
          </>
        )}
      </div>
    </section>
  );
}

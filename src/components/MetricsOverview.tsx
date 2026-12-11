import { useMemo, useState } from 'react';
import type { Translations } from '../lib/i18n';
import type { LogEntry, LogWindowMetric } from '../types/siem';

interface MetricsOverviewProps {
  t: Translations;
  logs: LogEntry[];
  metrics: LogWindowMetric[];
}

const CHART_WIDTH = 820;
const CHART_HEIGHT = 224;
const PAD_LEFT = 46;
const PAD_RIGHT = 18;
const PAD_TOP = 18;
const PAD_BOTTOM = 30;
const PLOT_WIDTH = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

function formatTimeLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function MetricsOverview({ t, logs, metrics }: MetricsOverviewProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const kpis = useMemo(() => {
    const total = logs.length;
    const nowRef = Math.max(
      Date.now(),
      ...logs.map((l) => new Date(l.created_at).getTime()).filter((n) => !Number.isNaN(n))
    );
    const oneMinAgo = nowRef - 60_000;
    const eventsLastMin = logs.filter((l) => {
      const ts = new Date(l.created_at).getTime();
      return !Number.isNaN(ts) && ts >= oneMinAgo;
    }).length;

    const avgLatency =
      total > 0 ? Math.round(logs.reduce((acc, l) => acc + l.latency_ms, 0) / total) : 0;

    const anomalies = logs.filter((l) => l.is_anomaly);
    const anomalyRatePct = total > 0 ? (anomalies.length / total) * 100 : 0;
    const criticalCount = anomalies.filter((l) => l.severity === 'critical').length;

    const zValues = [
      ...anomalies.map((l) => l.z_score ?? 0),
      ...metrics.map((m) => m.z_score),
    ];
    const maxZ = zValues.length > 0 ? Math.max(0, ...zValues) : 0;

    const novelCount = anomalies.filter((l) => l.is_novel_threat).length;
    const activeClusters = new Set(
      anomalies.map((l) => l.cluster_label).filter((c): c is string => Boolean(c))
    ).size;

    return {
      total,
      eventsLastMin,
      avgLatency,
      anomalyCount: anomalies.length,
      anomalyRatePct,
      criticalCount,
      maxZ,
      novelCount,
      activeClusters,
    };
  }, [logs, metrics]);

  const chartGeometry = useMemo(() => {
    if (metrics.length === 0) return null;

    const count = metrics.length;
    const getX = (idx: number) =>
      count === 1 ? PAD_LEFT + PLOT_WIDTH / 2 : PAD_LEFT + (idx / (count - 1)) * PLOT_WIDTH;
    const getY = (rate: number) => {
      const clamped = Math.max(0, Math.min(1, rate));
      return PAD_TOP + (1 - clamped) * PLOT_HEIGHT;
    };

    const points = metrics.map((m, idx) => {
      const upper = Math.min(1, m.rolling_avg_error_rate + 2 * m.rolling_stddev_error_rate);
      const lower = Math.max(0, m.rolling_avg_error_rate - 2 * m.rolling_stddev_error_rate);
      return {
        idx,
        metric: m,
        x: getX(idx),
        yRate: getY(m.error_rate),
        yAvg: getY(m.rolling_avg_error_rate),
        yUpper: getY(upper),
        yLower: getY(lower),
      };
    });

    const rateLine = points.map((p) => `${p.x.toFixed(1)},${p.yRate.toFixed(1)}`).join(' ');
    const avgLine = points.map((p) => `${p.x.toFixed(1)},${p.yAvg.toFixed(1)}`).join(' ');

    const areaPath = [
      `M ${points[0].x.toFixed(1)} ${(PAD_TOP + PLOT_HEIGHT).toFixed(1)}`,
      ...points.map((p) => `L ${p.x.toFixed(1)} ${p.yRate.toFixed(1)}`),
      `L ${points[points.length - 1].x.toFixed(1)} ${(PAD_TOP + PLOT_HEIGHT).toFixed(1)}`,
      'Z',
    ].join(' ');

    const bandPath = [
      `M ${points[0].x.toFixed(1)} ${points[0].yUpper.toFixed(1)}`,
      ...points.slice(1).map((p) => `L ${p.x.toFixed(1)} ${p.yUpper.toFixed(1)}`),
      ...points
        .slice()
        .reverse()
        .map((p) => `L ${p.x.toFixed(1)} ${p.yLower.toFixed(1)}`),
      'Z',
    ].join(' ');

    // Select ~5 evenly spaced X labels
    const labelStep = Math.max(1, Math.floor((points.length - 1) / 4));
    const xTicks = points.filter(
      (_, i) => i === 0 || i === points.length - 1 || i % labelStep === 0
    );

    const latestPoint = points[points.length - 1];

    return { points, rateLine, avgLine, areaPath, bandPath, xTicks, latestPoint };
  }, [metrics]);

  const activePoint =
    chartGeometry && hoveredIdx !== null && chartGeometry.points[hoveredIdx]
      ? chartGeometry.points[hoveredIdx]
      : null;

  const latestMetric = metrics[metrics.length - 1] ?? null;

  const cards = [
    {
      label: t.metrics.eventsPerMin,
      value: String(kpis.eventsLastMin),
      sub: t.metrics.eventsSub(kpis.total, kpis.avgLatency),
      diamondClass: 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.45)]',
      accentBorder: 'border-t-emerald-500/70',
      valueClass: 'text-zinc-950 dark:text-zinc-50',
    },
    {
      label: t.metrics.anomalyRate,
      value: `${kpis.anomalyRatePct.toFixed(1)}%`,
      sub: t.metrics.anomalySub(kpis.anomalyCount, kpis.total),
      diamondClass: 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.45)]',
      accentBorder: 'border-t-amber-500/70',
      valueClass:
        kpis.anomalyRatePct >= 20
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-zinc-950 dark:text-zinc-50',
    },
    {
      label: t.metrics.activeAlerts,
      value: String(kpis.anomalyCount),
      sub: t.metrics.alertsSub(kpis.criticalCount, kpis.maxZ.toFixed(2)),
      diamondClass: 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.45)]',
      accentBorder: 'border-t-rose-500/70',
      valueClass:
        kpis.criticalCount > 0
          ? 'text-rose-600 dark:text-rose-400'
          : 'text-zinc-950 dark:text-zinc-50',
    },
    {
      label: t.metrics.novelClusters,
      value: String(kpis.novelCount),
      sub: t.metrics.novelSub(kpis.novelCount, kpis.activeClusters),
      diamondClass: 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.45)]',
      accentBorder: 'border-t-indigo-500/70',
      valueClass: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  return (
    <section className="space-y-4">
      {/* 4 KPI Cards with subtle Harlequin diamond color accents */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className={`relative overflow-hidden rounded-lg border border-zinc-200 border-t-2 ${card.accentBorder} bg-white/95 p-4 shadow-xs transition-colors dark:border-zinc-800/90 dark:bg-zinc-950/90`}
          >
            {/* Subtle corner Harlequin micro-grid accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 -top-4 h-14 w-14 rotate-45 border border-zinc-200/70 dark:border-zinc-800/70"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {card.label}
              </span>
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rotate-45 rounded-[1px] ${card.diamondClass}`}
              />
            </div>

            <div className={`mt-2 font-mono text-2xl font-bold tracking-tight ${card.valueClass}`}>
              {card.value}
            </div>
            <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              {card.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Live SVG Rolling Error-Rate & SQL Window Function Z-Score Chart */}
      <div className="rounded-lg border border-zinc-200 bg-white/95 p-4 shadow-xs transition-colors dark:border-zinc-800/90 dark:bg-zinc-950/90">
        <div className="flex flex-col gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800/80 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="h-2.5 w-2.5 rotate-45 bg-emerald-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-100">
                {t.metrics.chartTitle}
              </h2>
              {latestMetric && (
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                    latestMetric.is_spike
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  <span>Z = {latestMetric.z_score.toFixed(2)}σ</span>
                  <span>·</span>
                  <span>
                    {latestMetric.is_spike ? t.metrics.spikeFlag : t.metrics.baselineFlag}
                  </span>
                </span>
              )}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              {t.metrics.chartSubtitle}
            </p>
          </div>

          {/* Chart Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 bg-emerald-500" />
              {t.metrics.legendErrorRate}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 border-b border-dashed border-amber-500" />
              {t.metrics.legendRollingAvg}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-3.5 rounded-[2px] bg-indigo-500/20 border border-indigo-500/40" />
              {t.metrics.legendStddevBand}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rotate-45 bg-rose-500" />
              {t.metrics.legendSpike}
            </span>
          </div>
        </div>

        <div className="relative mt-3">
          {!chartGeometry ? (
            <div className="flex h-48 items-center justify-center font-mono text-xs text-zinc-500 dark:text-zinc-400">
              {t.metrics.noData}
            </div>
          ) : (
            <>
              {/* Interactive Hover Readout Banner */}
              {activePoint && (
                <div
                  className="pointer-events-none absolute top-1 z-10 w-56 rounded-md border border-zinc-200 bg-white/95 p-2.5 shadow-lg backdrop-blur-xs dark:border-zinc-700 dark:bg-zinc-900/95"
                  style={{
                    left:
                      activePoint.x > CHART_WIDTH * 0.65
                        ? `calc(${(activePoint.x / CHART_WIDTH) * 100}% - 14.5rem)`
                        : `calc(${(activePoint.x / CHART_WIDTH) * 100}% + 0.5rem)`,
                  }}
                >
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-1 dark:border-zinc-800">
                    <span className="font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                      {t.metrics.tooltipBucket}: {formatTimeLabel(activePoint.metric.bucket)}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        activePoint.metric.is_spike
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      Z {activePoint.metric.z_score.toFixed(2)}σ
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[10px]">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {t.metrics.tooltipEvents}:
                    </span>
                    <span className="text-right font-semibold text-zinc-900 dark:text-zinc-100">
                      {activePoint.metric.total_logs} ({activePoint.metric.error_logs} err)
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {t.metrics.tooltipErrorRate}:
                    </span>
                    <span className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                      {(activePoint.metric.error_rate * 100).toFixed(1)}%
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {t.metrics.tooltipAvg}:
                    </span>
                    <span className="text-right font-semibold text-amber-600 dark:text-amber-400">
                      {(activePoint.metric.rolling_avg_error_rate * 100).toFixed(1)}%
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {t.metrics.tooltipStddev}:
                    </span>
                    <span className="text-right font-semibold text-indigo-600 dark:text-indigo-400">
                      ±{(activePoint.metric.rolling_stddev_error_rate * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              )}

              <svg
                viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                className="h-auto w-full select-none overflow-visible"
                role="img"
                aria-label={t.metrics.chartTitle}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <defs>
                  <linearGradient id="harlequinErrorFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Y-Axis Gridlines (0%, 25%, 50%, 75%, 100%) */}
                {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                  const y = PAD_TOP + (1 - tick) * PLOT_HEIGHT;
                  return (
                    <g key={tick}>
                      <line
                        x1={PAD_LEFT}
                        x2={CHART_WIDTH - PAD_RIGHT}
                        y1={y}
                        y2={y}
                        className="stroke-zinc-200 dark:stroke-zinc-800/80"
                        strokeWidth="1"
                        strokeDasharray={tick === 0 ? undefined : '2 3'}
                      />
                      <text
                        x={PAD_LEFT - 8}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-zinc-400 font-mono text-[10px] dark:fill-zinc-500"
                      >
                        {Math.round(tick * 100)}%
                      </text>
                    </g>
                  );
                })}

                {/* ±2σ Rolling STDDEV Confidence Band */}
                <path
                  d={chartGeometry.bandPath}
                  fill="#6366f1"
                  fillOpacity="0.11"
                  stroke="#6366f1"
                  strokeOpacity="0.24"
                  strokeWidth="1"
                />

                {/* Actual Error Rate Shaded Area */}
                <path d={chartGeometry.areaPath} fill="url(#harlequinErrorFill)" />

                {/* Rolling AVG Baseline */}
                <polyline
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="1.75"
                  strokeDasharray="5 4"
                  points={chartGeometry.avgLine}
                />

                {/* Error Rate Line */}
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.25"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={chartGeometry.rateLine}
                />

                {/* Hover Crosshair */}
                {activePoint && (
                  <line
                    x1={activePoint.x}
                    x2={activePoint.x}
                    y1={PAD_TOP}
                    y2={PAD_TOP + PLOT_HEIGHT}
                    className="stroke-zinc-400 dark:stroke-zinc-600"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                )}

                {/* Data Nodes & Harlequin Anomaly Spike Diamonds */}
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
                          {/* Outer pulse/halo diamond */}
                          <rect
                            x={-8}
                            y={-8}
                            width={16}
                            height={16}
                            transform="rotate(45)"
                            fill="#f43f5e"
                            fillOpacity="0.22"
                          />
                          {/* Crisp Rose Harlequin Spike Diamond */}
                          <rect
                            x={-5}
                            y={-5}
                            width={10}
                            height={10}
                            transform="rotate(45)"
                            fill="#f43f5e"
                            stroke="#fff"
                            strokeWidth="1.25"
                          />
                          {/* Z-Score callout tag on spike */}
                          <text
                            x={0}
                            y={-13}
                            textAnchor="middle"
                            className="fill-rose-600 font-mono text-[9px] font-bold dark:fill-rose-400"
                          >
                            {p.metric.z_score.toFixed(1)}σ
                          </text>
                        </g>
                      ) : (
                        <circle
                          cx={p.x}
                          cy={p.yRate}
                          r={isHovered ? 4.5 : 2.75}
                          fill={isHovered ? '#10b981' : '#10b981'}
                          className="stroke-white dark:stroke-zinc-950"
                          strokeWidth="1.5"
                        />
                      )}

                      {/* Invisible wide hover target column */}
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

                {/* X-Axis Time Labels */}
                {chartGeometry.xTicks.map((tick) => (
                  <text
                    key={tick.metric.bucket}
                    x={tick.x}
                    y={CHART_HEIGHT - 8}
                    textAnchor="middle"
                    className="fill-zinc-400 font-mono text-[10px] dark:fill-zinc-500"
                  >
                    {formatTimeLabel(tick.metric.bucket)}
                  </text>
                ))}
              </svg>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

import React, { useMemo, useState } from 'react';
import { TREND_SERIES_BY_TIMEFRAME } from '../../data/seedData';
import { TimeframeKey, TrendPoint } from '../../types/inventory';
import { formatCompactINR, formatINR } from '../../utils/format';

interface SplineAreaChartProps {
  currentValuation: number;
  currentSalesRevenue: number;
}

interface Coord {
  x: number;
  y: number;
}

function buildSmoothSplinePath(points: Coord[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const tension = 0.22;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

function buildAreaPath(points: Coord[], baselineY: number): string {
  if (points.length === 0) return '';
  const line = buildSmoothSplinePath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}

export const SplineAreaChart: React.FC<SplineAreaChartProps> = ({
  currentValuation,
  currentSalesRevenue,
}) => {
  const [timeframe, setTimeframe] = useState<TimeframeKey>('30D');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const series: TrendPoint[] = useMemo(() => {
    const base = TREND_SERIES_BY_TIMEFRAME[timeframe];
    return base.map((point, idx) => {
      if (idx === base.length - 1) {
        return {
          ...point,
          stockValue: currentValuation,
          salesRevenue: Math.max(point.salesRevenue, currentSalesRevenue),
        };
      }
      return point;
    });
  }, [timeframe, currentValuation, currentSalesRevenue]);

  const width = 760;
  const height = 290;
  const padLeft = 64;
  const padRight = 22;
  const padTop = 24;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baselineY = padTop + plotH;

  const { maxY, ticks, valuationCoords, salesCoords } = useMemo(() => {
    const maxVal = Math.max(
      ...series.map((p) => Math.max(p.stockValue, p.salesRevenue)),
      100000
    );
    const niceMax = Math.ceil(maxVal / 500000) * 500000;
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      value: Math.round(niceMax * ratio),
      y: baselineY - ratio * plotH,
    }));

    const vCoords: Coord[] = series.map((point, idx) => {
      const x = padLeft + (idx / Math.max(1, series.length - 1)) * plotW;
      const y = baselineY - (point.stockValue / niceMax) * plotH;
      return { x, y };
    });

    const sCoords: Coord[] = series.map((point, idx) => {
      const x = padLeft + (idx / Math.max(1, series.length - 1)) * plotW;
      const y = baselineY - (point.salesRevenue / niceMax) * plotH;
      return { x, y };
    });

    return {
      maxY: niceMax,
      ticks: yTicks,
      valuationCoords: vCoords,
      salesCoords: sCoords,
    };
  }, [series, baselineY, plotH, plotW]);

  const valuationLine = useMemo(() => buildSmoothSplinePath(valuationCoords), [valuationCoords]);
  const valuationArea = useMemo(
    () => buildAreaPath(valuationCoords, baselineY),
    [valuationCoords, baselineY]
  );

  const salesLine = useMemo(() => buildSmoothSplinePath(salesCoords), [salesCoords]);
  const salesArea = useMemo(
    () => buildAreaPath(salesCoords, baselineY),
    [salesCoords, baselineY]
  );

  const activeIdx = hoverIndex !== null ? hoverIndex : series.length - 1;
  const activePoint = series[activeIdx];
  const activeValuationCoord = valuationCoords[activeIdx];
  const activeSalesCoord = salesCoords[activeIdx];

  return (
    <div className="flex h-full flex-col rounded-2xl bg-[#12141D] border border-[#1F2433] p-5 sm:p-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-white">
            Stock Value &amp; Sales Trend
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Inventory valuation curve paired with realized billing volume
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Legend */}
          <div className="flex items-center gap-4 text-xs text-slate-300 mr-1">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#8B5CF6]" aria-hidden="true" />
              Stock Value
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#10B981]" aria-hidden="true" />
              Sales Volume
            </span>
          </div>

          {/* Timeframe Selector */}
          <div
            className="inline-flex items-center rounded-xl bg-[#090A0F] border border-[#1F2433] p-1"
            role="tablist"
            aria-label="Chart Timeframe"
          >
            {(['7D', '30D', '90D', '1Y'] as TimeframeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={timeframe === key}
                onClick={() => setTimeframe(key)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  timeframe === key
                    ? 'bg-[#7C3AED] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Live Summary Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0D0F17] border border-[#1F2433] px-4 py-2.5">
        <div className="flex items-center gap-6">
          <div>
            <span className="block text-[11px] font-medium text-slate-400">
              {activePoint.label} · Stock Valuation
            </span>
            <span className="font-mono text-sm font-semibold text-[#C4B5FD] tabular-nums">
              {formatINR(activePoint.stockValue)}
            </span>
          </div>
          <div className="h-7 w-px bg-[#1F2433]" aria-hidden="true" />
          <div>
            <span className="block text-[11px] font-medium text-slate-400">
              Realized Sales
            </span>
            <span className="font-mono text-sm font-semibold text-[#34D399] tabular-nums">
              {formatINR(activePoint.salesRevenue)}
            </span>
          </div>
        </div>
        <div className="text-right">
          <span className="block text-[11px] font-medium text-slate-400">Units Moved</span>
          <span className="font-mono text-sm font-semibold text-slate-200 tabular-nums">
            {activePoint.unitsMoved} units
          </span>
        </div>
      </div>

      {/* Spline Area SVG */}
      <div className="relative mt-4 flex-1 min-h-[250px] w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Smooth spline area chart of Stock Value and Sales Revenue"
          onMouseLeave={() => setHoverIndex(null)}
        >
          <defs>
            <linearGradient id="violetAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.38" />
              <stop offset="70%" stopColor="#7C3AED" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
            </linearGradient>

            <linearGradient id="emeraldAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
              <stop offset="75%" stopColor="#10B981" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
            </linearGradient>

            <filter id="splineGlow" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {ticks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                stroke="#1F2433"
                strokeDasharray={tick.value === 0 ? undefined : '4 4'}
                strokeWidth="1"
              />
              <text
                x={padLeft - 10}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[11px] font-mono tabular-nums"
              >
                {tick.value === 0 ? '₹0' : formatCompactINR(tick.value)}
              </text>
            </g>
          ))}

          {/* Area Fills */}
          <path d={valuationArea} fill="url(#violetAreaFill)" />
          <path d={salesArea} fill="url(#emeraldAreaFill)" />

          {/* Smooth Spline Strokes */}
          <path
            d={valuationLine}
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="2.75"
            strokeLinecap="round"
            filter="url(#splineGlow)"
          />
          <path
            d={salesLine}
            fill="none"
            stroke="#10B981"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Active Hover Crosshair & Nodes */}
          {activeValuationCoord && activeSalesCoord && (
            <g>
              <line
                x1={activeValuationCoord.x}
                y1={padTop}
                x2={activeValuationCoord.x}
                y2={baselineY}
                stroke="#334155"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <circle
                cx={activeValuationCoord.x}
                cy={activeValuationCoord.y}
                r="6"
                fill="#8B5CF6"
                fillOpacity="0.25"
              />
              <circle
                cx={activeValuationCoord.x}
                cy={activeValuationCoord.y}
                r="3.5"
                fill="#A78BFA"
                stroke="#090A0F"
                strokeWidth="1.5"
              />

              <circle
                cx={activeSalesCoord.x}
                cy={activeSalesCoord.y}
                r="6"
                fill="#10B981"
                fillOpacity="0.25"
              />
              <circle
                cx={activeSalesCoord.x}
                cy={activeSalesCoord.y}
                r="3.5"
                fill="#34D399"
                stroke="#090A0F"
                strokeWidth="1.5"
              />
            </g>
          )}

          {/* X-Axis Labels */}
          {series.map((point, idx) => {
            const coord = valuationCoords[idx];
            const isHighlighted = idx === activeIdx;
            return (
              <text
                key={point.label}
                x={coord.x}
                y={height - 10}
                textAnchor="middle"
                className={`text-[11px] font-medium ${
                  isHighlighted ? 'fill-slate-100' : 'fill-slate-500'
                }`}
              >
                {point.label}
              </text>
            );
          })}

          {/* Invisible Hover Columns for Effortless Scrubbing */}
          {series.map((point, idx) => {
            const colWidth = plotW / series.length;
            const colX = valuationCoords[idx].x - colWidth / 2;
            return (
              <rect
                key={`hit-${point.label}`}
                x={Math.max(padLeft - 10, colX)}
                y={padTop}
                width={colWidth}
                height={plotH + 24}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIndex(idx)}
              />
            );
          })}
        </svg>
        {/* Subtle ceiling note for max scale */}
        <span className="sr-only">Maximum chart scale: {formatINR(maxY)}</span>
      </div>
    </div>
  );
};

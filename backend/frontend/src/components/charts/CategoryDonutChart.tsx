import React, { useMemo, useState } from 'react';
import { CategoryAllocation } from '../../types/inventory';
import { formatCompactINR, formatINR } from '../../utils/format';

interface CategoryDonutChartProps {
  allocations: CategoryAllocation[];
  totalValuation: number;
}

export const CategoryDonutChart: React.FC<CategoryDonutChartProps> = ({
  allocations,
  totalValuation,
}) => {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const size = 216;
  const center = size / 2;
  const radius = 78;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let cumulativeOffset = 0;
    const gap = allocations.length > 1 ? 5 : 0;

    return allocations.map((item) => {
      const rawLength = (item.percentage / 100) * circumference;
      const dashLength = Math.max(0, rawLength - gap);
      const segment = {
        ...item,
        dashArray: `${dashLength} ${circumference}`,
        dashOffset: -cumulativeOffset,
      };
      cumulativeOffset += rawLength;
      return segment;
    });
  }, [allocations, circumference]);

  const activeSegment =
    segments.find((s) => s.category === hoveredCategory) ?? null;

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl bg-[#12141D] border border-[#1F2433] p-5 sm:p-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-white">
          Stock Allocation by Category
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Capital distribution across active product lines
        </p>
      </div>

      {/* Glowing Donut Ring */}
      <div className="my-5 flex items-center justify-center">
        <div className="relative h-[216px] w-[216px]">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="h-full w-full -rotate-90 overflow-visible"
            role="img"
            aria-label="Stock allocation by category donut chart"
          >
            <defs>
              <filter id="donutGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Track Ring */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#1A1E2B"
              strokeWidth={strokeWidth}
            />

            {/* Segments */}
            {segments.map((seg) => {
              const isHovered = hoveredCategory === seg.category;
              const isDimmed = hoveredCategory !== null && !isHovered;
              return (
                <circle
                  key={seg.category}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  strokeLinecap="round"
                  filter={isHovered ? 'url(#donutGlow)' : undefined}
                  opacity={isDimmed ? 0.35 : 1}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredCategory(seg.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                />
              );
            })}
          </svg>

          {/* Center Value Readout */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <span className="text-[11px] font-medium text-slate-400 truncate max-w-[124px]">
              {activeSegment ? activeSegment.category : 'Total Valuation'}
            </span>
            <span className="mt-1 font-mono text-lg font-bold tracking-tight text-white tabular-nums">
              {activeSegment
                ? formatCompactINR(activeSegment.valuation)
                : formatCompactINR(totalValuation)}
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-[#10B981] tabular-nums">
              {activeSegment
                ? `${activeSegment.percentage.toFixed(1)}% share`
                : `${segments.length} categories`}
            </span>
          </div>
        </div>
      </div>

      {/* Category Breakdown List */}
      <div className="space-y-2 border-t border-[#1F2433] pt-4">
        {segments.map((seg) => {
          const isHovered = hoveredCategory === seg.category;
          return (
            <div
              key={seg.category}
              onMouseEnter={() => setHoveredCategory(seg.category)}
              onMouseLeave={() => setHoveredCategory(null)}
              className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                isHovered ? 'bg-[#191D2A]' : 'hover:bg-[#191D2A]/60'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: seg.color,
                    boxShadow: isHovered ? `0 0 10px ${seg.color}` : 'none',
                  }}
                  aria-hidden="true"
                />
                <span className="truncate font-medium text-slate-200">{seg.category}</span>
              </div>

              <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                <span className="text-slate-400">{seg.percentage.toFixed(1)}%</span>
                <span className="font-semibold text-slate-100 w-[86px] text-right">
                  {formatINR(seg.valuation)}
                </span>
              </div>
            </div>
          );
        })}

        {segments.length === 0 && (
          <p className="py-4 text-center text-xs text-slate-500">
            No valued inventory available yet.
          </p>
        )}
      </div>
    </div>
  );
};

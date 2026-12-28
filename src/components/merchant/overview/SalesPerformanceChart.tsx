import React, { useMemo, useState } from 'react';
import { BarChart3, LineChart, TrendingUp } from 'lucide-react';
import { formatDZD } from '../../../data/wilayas';
import { formatCompactDZD, PeriodFilter, TimeSeriesPoint } from './analyticsEngine';

type ChartMetric = 'revenue' | 'orders' | 'profit';
type ChartStyle = 'area' | 'bars';

interface Props {
  series: TimeSeriesPoint[];
  period: PeriodFilter;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cpX = (p0.x + p1.x) / 2;
    d += ` C ${cpX} ${p0.y}, ${cpX} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export const SalesPerformanceChart: React.FC<Props> = ({ series, period }) => {
  const [metric, setMetric] = useState<ChartMetric>('revenue');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('area');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const svgWidth = 680;
  const svgHeight = 228;
  const padTop = 18;
  const padBottom = 28;
  const padLeft = 14;
  const padRight = 54;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const { primaryValues, secondaryValues, minVal, maxVal, zeroY } = useMemo(() => {
    const primary = series.map(pt => {
      if (metric === 'revenue') return pt.revenue;
      if (metric === 'orders') return pt.orders;
      return pt.estimatedProfit;
    });
    const secondary = series.map(pt => {
      if (metric === 'revenue') return pt.deliveredRevenue;
      if (metric === 'orders') return pt.delivered;
      return 0;
    });

    const allVals = [...primary, ...secondary, 0];
    let rawMin = Math.min(...allVals);
    let rawMax = Math.max(...allVals);

    if (metric === 'orders') {
      rawMin = 0;
      const peak = Math.max(3, Math.ceil(rawMax));
      // Round up to a clean multiple of 3 so 4 evenly spaced ticks (0, 1/3, 2/3, max) are exact integers
      rawMax = Math.ceil(peak / 3) * 3;
    } else if (rawMax === rawMin) {
      rawMax = rawMin + 1000;
    } else {
      const span = rawMax - rawMin;
      rawMax += span * 0.12;
      if (rawMin < 0) rawMin -= span * 0.12;
    }

    const range = rawMax - rawMin || 1;
    const zY = padTop + ((rawMax - 0) / range) * plotH;

    return {
      primaryValues: primary,
      secondaryValues: secondary,
      minVal: rawMin,
      maxVal: rawMax,
      zeroY: Math.min(padTop + plotH, Math.max(padTop, zY))
    };
  }, [series, metric, plotH]);

  const toY = (val: number) => {
    const range = maxVal - minVal || 1;
    return padTop + ((maxVal - val) / range) * plotH;
  };

  const count = Math.max(1, series.length);
  const stepX = count > 1 ? plotW / (count - 1) : 0;
  const barSlotW = plotW / count;

  const getX = (idx: number) => {
    if (chartStyle === 'bars' || count === 1) {
      return padLeft + idx * barSlotW + barSlotW / 2;
    }
    return padLeft + idx * stepX;
  };

  const primaryCoords = primaryValues.map((v, i) => ({ x: getX(i), y: toY(v) }));
  const secondaryCoords = secondaryValues.map((v, i) => ({ x: getX(i), y: toY(v) }));

  const primaryLine = buildSmoothPath(primaryCoords);
  const primaryArea =
    primaryCoords.length > 1
      ? `${primaryLine} L ${primaryCoords[primaryCoords.length - 1].x} ${zeroY} L ${primaryCoords[0].x} ${zeroY} Z`
      : '';
  const secondaryLine = buildSmoothPath(secondaryCoords);

  const gridTicks = [0, 1 / 3, 2 / 3, 1].map(t => {
    const val = maxVal - (maxVal - minVal) * t;
    return { y: padTop + plotH * t, val };
  });

  // Summary metrics
  const summary = useMemo(() => {
    const total = primaryValues.reduce((s, v) => s + v, 0);
    const avg = series.length > 0 ? total / series.length : 0;
    let peakIdx = 0;
    for (let i = 1; i < primaryValues.length; i++) {
      if (primaryValues[i] > primaryValues[peakIdx]) peakIdx = i;
    }
    const peakPoint = series[peakIdx];
    const peakValue = primaryValues[peakIdx] || 0;
    return { total, avg, peakPoint, peakValue };
  }, [primaryValues, series]);

  const hoveredPoint = activeIndex !== null ? series[activeIndex] : null;
  const hoveredX = activeIndex !== null ? getX(activeIndex) : 0;
  const tooltipLeftPct = activeIndex !== null ? (hoveredX / svgWidth) * 100 : 50;

  const periodSubtitle =
    period === 'today'
      ? 'التوزيع الزمني خلال ساعات اليوم (توقيت الجزائر GMT+1)'
      : period === '7d'
        ? 'الأداء اليومي لآخر 7 أيام — حرّك المؤشر على أي نقطة للتفاصيل'
        : period === '30d'
          ? 'الأداء اليومي لآخر 30 يوماً — قارن الطلبات والمبيعات المحصلة'
          : 'حركة الأداء خلال آخر 14 يوماً — بدّل بين المبيعات والطلبات والربح';

  const labelStep = series.length > 15 ? 4 : series.length > 10 ? 2 : 1;

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4 h-full">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>منحنى الأداء والمبيعات التفاعلي</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{periodSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Switcher */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl text-[11px] font-bold">
            {(
              [
                { id: 'revenue', label: 'المبيعات' },
                { id: 'orders', label: 'الطلبات' },
                { id: 'profit', label: 'الربح التقديري' }
              ] as const
            ).map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  metric === m.id
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Style Switcher */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl">
            <button
              type="button"
              onClick={() => setChartStyle('area')}
              title="عرض منحنى"
              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                chartStyle === 'area'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <LineChart className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setChartStyle('bars')}
              title="عرض أعمدة"
              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                chartStyle === 'bars'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        {metric === 'revenue' && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              إجمالي الطلبات غير الملغاة
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
              المحصّل فعلياً (مسلّم)
            </span>
          </>
        )}
        {metric === 'orders' && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
              إجمالي الطلبات
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              تم التسليم
            </span>
          </>
        )}
        {metric === 'profit' && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              ربح يومي صافي تقديري
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              خسارة (إعلانات / مرتجعات)
            </span>
          </>
        )}
      </div>

      {/* Interactive SVG Canvas */}
      <div
        className="relative w-full select-none"
        onMouseLeave={() => setActiveIndex(null)}
      >
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-56 sm:h-60 overflow-visible"
          role="img"
          aria-label="رسم بياني تفاعلي لأداء المتجر"
        >
          <defs>
            <linearGradient id="ovRevArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="ovOrdArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines + Y Labels */}
          {gridTicks.map((t, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                y1={t.y}
                x2={svgWidth - padRight}
                y2={t.y}
                stroke="currentColor"
                className="text-slate-100 dark:text-slate-800"
                strokeDasharray={i === gridTicks.length - 1 ? undefined : '4 4'}
                strokeWidth="1"
              />
              <text
                x={svgWidth - padRight + 8}
                y={t.y + 3.5}
                textAnchor="start"
                className="fill-slate-400 dark:fill-slate-500 text-[9.5px] font-mono"
              >
                {metric === 'orders'
                  ? Math.round(t.val)
                  : Math.abs(t.val) >= 1000
                    ? `${Math.round(t.val / 1000)}k`
                    : Math.round(t.val)}
              </text>
            </g>
          ))}

          {/* Zero Baseline when negative values exist */}
          {minVal < 0 && (
            <line
              x1={padLeft}
              y1={zeroY}
              x2={svgWidth - padRight}
              y2={zeroY}
              stroke="currentColor"
              className="text-slate-300 dark:text-slate-600"
              strokeWidth="1.2"
            />
          )}

          {/* Area / Line Mode */}
          {chartStyle === 'area' && (
            <>
              {primaryArea && (
                <path
                  d={primaryArea}
                  fill={metric === 'orders' ? 'url(#ovOrdArea)' : 'url(#ovRevArea)'}
                />
              )}
              {primaryLine && (
                <path
                  d={primaryLine}
                  fill="none"
                  stroke={metric === 'orders' ? '#0ea5e9' : '#10b981'}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {metric !== 'profit' && secondaryLine && (
                <path
                  d={secondaryLine}
                  fill="none"
                  stroke={metric === 'orders' ? '#10b981' : '#0ea5e9'}
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                />
              )}

              {/* Data Points */}
              {primaryCoords.map((pt, idx) => {
                const val = primaryValues[idx];
                const isHovered = activeIndex === idx;
                const isNeg = metric === 'profit' && val < 0;
                return (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 5.5 : series.length <= 14 ? 3 : 2}
                    fill={
                      isNeg
                        ? '#f43f5e'
                        : metric === 'orders'
                          ? '#0ea5e9'
                          : '#10b981'
                    }
                    stroke="#ffffff"
                    className="dark:stroke-slate-900 transition-all duration-150"
                    strokeWidth={isHovered ? 2.5 : 1.5}
                  />
                );
              })}
            </>
          )}

          {/* Columns Mode */}
          {chartStyle === 'bars' &&
            series.map((_, idx) => {
              const val = primaryValues[idx];
              const secVal = secondaryValues[idx];
              const cx = getX(idx);
              const bw = Math.min(28, Math.max(6, barSlotW * 0.56));
              const yVal = toY(val);
              const barTop = Math.min(yVal, zeroY);
              const barH = Math.max(2, Math.abs(zeroY - yVal));
              const isHovered = activeIndex === idx;
              const isNeg = metric === 'profit' && val < 0;

              const secY = toY(secVal);
              const secH = Math.max(0, zeroY - secY);

              return (
                <g key={idx}>
                  <rect
                    x={cx - bw / 2}
                    y={barTop}
                    width={bw}
                    height={barH}
                    rx={Math.min(6, bw / 2)}
                    fill={
                      isNeg
                        ? '#f43f5e'
                        : metric === 'orders'
                          ? '#0ea5e9'
                          : '#10b981'
                    }
                    opacity={isHovered ? 1 : metric === 'profit' ? 0.85 : 0.35}
                    className="transition-opacity duration-150"
                  />
                  {metric !== 'profit' && secVal > 0 && (
                    <rect
                      x={cx - bw / 2}
                      y={secY}
                      width={bw}
                      height={secH}
                      rx={Math.min(6, bw / 2)}
                      fill={metric === 'orders' ? '#10b981' : '#0ea5e9'}
                      opacity={isHovered ? 1 : 0.9}
                    />
                  )}
                </g>
              );
            })}

          {/* Hover Vertical Crosshair */}
          {activeIndex !== null && (
            <line
              x1={hoveredX}
              y1={padTop}
              x2={hoveredX}
              y2={padTop + plotH}
              stroke="currentColor"
              className="text-slate-300 dark:text-slate-600"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* X Axis Labels (anchored to latest bucket for uniform spacing) */}
          {series.map((pt, idx) => {
            if ((series.length - 1 - idx) % labelStep !== 0) return null;
            return (
              <text
                key={pt.key}
                x={getX(idx)}
                y={svgHeight - 6}
                textAnchor="middle"
                className={`text-[9.5px] font-semibold ${
                  pt.isCurrent || activeIndex === idx
                    ? 'fill-emerald-600 dark:fill-emerald-400 font-bold'
                    : 'fill-slate-400 dark:fill-slate-500'
                }`}
              >
                {pt.label}
              </text>
            );
          })}

          {/* Full-height invisible hover targets */}
          {series.map((pt, idx) => {
            const xCenter = getX(idx);
            const hitW = chartStyle === 'bars' ? barSlotW : Math.max(12, stepX || plotW);
            return (
              <rect
                key={`hit-${pt.key}`}
                x={Math.max(padLeft, xCenter - hitW / 2)}
                y={padTop}
                width={hitW}
                height={plotH + padBottom}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(prev => (prev === idx ? null : idx))}
              />
            );
          })}
        </svg>

        {/* Rich Interactive Floating Tooltip */}
        {hoveredPoint && (
          <div
            style={{
              left: `${Math.min(82, Math.max(18, tooltipLeftPct))}%`,
              transform: 'translateX(-50%)'
            }}
            className="absolute top-0 z-20 pointer-events-none bg-slate-900/95 dark:bg-slate-800/95 text-white px-3.5 py-2.5 rounded-xl shadow-xl border border-slate-700/80 text-[11px] min-w-[180px] backdrop-blur-sm"
          >
            <div className="font-black text-emerald-300 pb-1.5 mb-1.5 border-b border-white/10">
              {hoveredPoint.fullLabel}
            </div>
            <div className="space-y-1 tabular-nums">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-300">الطلبات الواردة:</span>
                <span className="font-bold">
                  {hoveredPoint.orders} ({hoveredPoint.delivered} مسلّم
                  {hoveredPoint.retour > 0 ? ` · ${hoveredPoint.retour} مرتجع` : ''})
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-300">قيمة الطلبات:</span>
                <span className="font-bold text-emerald-300">{formatDZD(hoveredPoint.revenue)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-300">المحصّل (مسلّم):</span>
                <span className="font-bold text-sky-300">
                  {formatDZD(hoveredPoint.deliveredRevenue)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 pt-1 border-t border-white/10">
                <span className="text-slate-300">الربح التقديري:</span>
                <span
                  className={`font-black ${
                    hoveredPoint.estimatedProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatDZD(hoveredPoint.estimatedProfit)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Quick Summary Strip */}
      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs tabular-nums">
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            إجمالي النطاق
          </div>
          <div className="font-black text-slate-900 dark:text-white mt-0.5">
            {metric === 'orders' ? `${summary.total} طلب` : formatCompactDZD(summary.total)}
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            المتوسط {period === 'today' ? '/ ساعتين' : '/ يوم'}
          </div>
          <div className="font-black text-slate-900 dark:text-white mt-0.5">
            {metric === 'orders'
              ? `${(Math.round(summary.avg * 10) / 10).toFixed(1)} طلب`
              : formatCompactDZD(summary.avg)}
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30">
          <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
            أعلى ذروة ({summary.peakPoint?.label || '—'})
          </div>
          <div className="font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
            {metric === 'orders' ? `${summary.peakValue} طلب` : formatCompactDZD(summary.peakValue)}
          </div>
        </div>
      </div>
    </div>
  );
};

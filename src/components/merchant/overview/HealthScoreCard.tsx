import React from 'react';
import { Activity, Sparkles } from 'lucide-react';
import { StoreHealthResult } from './analyticsEngine';

interface Props {
  health: StoreHealthResult;
}

const TONE_STROKE: Record<StoreHealthResult['gradeTone'], string> = {
  emerald: '#10b981',
  blue: '#0ea5e9',
  amber: '#f59e0b',
  rose: '#f43f5e',
  slate: '#94a3b8'
};

const TONE_BADGE: Record<StoreHealthResult['gradeTone'], string> = {
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  blue: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
};

const PILLAR_BAR_BG: Record<'emerald' | 'blue' | 'amber' | 'rose', string> = {
  emerald: 'bg-emerald-500',
  blue: 'bg-sky-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500'
};

const PILLAR_TEXT: Record<'emerald' | 'blue' | 'amber' | 'rose', string> = {
  emerald: 'text-emerald-600 dark:text-emerald-400',
  blue: 'text-sky-600 dark:text-sky-400',
  amber: 'text-amber-600 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400'
};

export const HealthScoreCard: React.FC<Props> = ({ health }) => {
  // Semi-circle arc math (180 degrees)
  const radius = 64;
  const cx = 84;
  const cy = 78;
  const arcLength = Math.PI * radius;
  const clampedScore = Math.min(100, Math.max(0, health.score));
  const dashOffset = arcLength * (1 - clampedScore / 100);
  const strokeColor = TONE_STROKE[health.gradeTone];

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4 h-full">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-black text-slate-900 dark:text-white">
              مؤشر صحة المتجر
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              تقييم فوري للأداء التجاري
            </p>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${TONE_BADGE[health.gradeTone]}`}>
          {health.gradeLabel}
        </span>
      </div>

      {/* Semi-circular Gauge */}
      <div className="flex flex-col items-center">
        <div className="relative w-[168px] h-[94px]">
          <svg viewBox="0 0 168 94" className="w-full h-full overflow-visible">
            {/* Subtle scale ticks */}
            {[0, 25, 50, 75, 100].map(pct => {
              const angle = Math.PI * (1 - pct / 100);
              const x1 = cx + (radius + 9) * Math.cos(angle);
              const y1 = cy - (radius + 9) * Math.sin(angle);
              const x2 = cx + (radius + 13) * Math.cos(angle);
              const y2 = cy - (radius + 13) * Math.sin(angle);
              return (
                <line
                  key={pct}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-700"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              );
            })}
            {/* Background track */}
            <path
              d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
              fill="none"
              stroke="currentColor"
              className="text-slate-100 dark:text-slate-800"
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Active value arc */}
            <path
              d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
              fill="none"
              stroke={strokeColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={arcLength}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          </svg>
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end pointer-events-none">
            <div dir="ltr" className="flex items-baseline gap-0.5 tabular-nums">
              <span className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {health.hasEnoughData ? clampedScore : '—'}
              </span>
              <span className="text-[11px] font-bold text-slate-400">/100</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Core Pillars */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        {health.pillars.map(p => (
          <div key={p.id} className="space-y-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-slate-600 dark:text-slate-300 truncate">
                {p.label}
              </span>
              <span className={`font-black tabular-nums ${PILLAR_TEXT[p.tone]}`}>
                {p.valueLabel}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${PILLAR_BAR_BG[p.tone]}`}
                style={{ width: `${Math.min(100, Math.max(4, p.score))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Top Smart Recommendation */}
      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 flex items-start gap-2">
        <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-200 font-medium">
          {health.topRecommendation}
        </p>
      </div>
    </div>
  );
};

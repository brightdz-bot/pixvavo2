import React, { useMemo, useState } from 'react';
import {
  Info,
  Megaphone,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Wallet
} from 'lucide-react';
import { formatDZD } from '../../../data/wilayas';
import { CohortStats, formatPct } from './analyticsEngine';

interface Props {
  stats: CohortStats;
  draftGeneralAdSpend: number;
  setDraftGeneralAdSpend: (val: number) => void;
  allocatedPageSpend: number;
  draftReturnCost: number;
  setDraftReturnCost: (val: number) => void;
  totalAdSpend: number;
  totalRetourLoss: number;
  netProfit: number;
  hasUnsavedAdSpend: boolean;
  isSavingAdSpend: boolean;
  onSaveAdSpend?: () => void;
  onGoToPages: () => void;
}

export const ProfitWaterfallSimulator: React.FC<Props> = ({
  stats,
  draftGeneralAdSpend,
  setDraftGeneralAdSpend,
  allocatedPageSpend,
  draftReturnCost,
  setDraftReturnCost,
  totalAdSpend,
  totalRetourLoss,
  netProfit,
  hasUnsavedAdSpend,
  isSavingAdSpend,
  onSaveAdSpend,
  onGoToPages
}) => {
  const [mode, setMode] = useState<'waterfall' | 'simulator'>('waterfall');

  // What-If simulator deltas
  const [confirmBoostPct, setConfirmBoostPct] = useState<number>(10);
  const [retourDropPct, setRetourDropPct] = useState<number>(5);
  const [adDeltaPct, setAdDeltaPct] = useState<number>(0);

  const revenue = stats.productRevenue;
  const maxBarRef = Math.max(revenue, stats.cogs + totalAdSpend + totalRetourLoss, 1);

  const waterfallItems = [
    {
      label: 'إيراد المبيعات',
      amount: revenue,
      sharePct: revenue > 0 ? 100 : 0,
      widthPct: (revenue / maxBarRef) * 100,
      barClass: 'bg-sky-500',
      textClass: 'text-sky-600 dark:text-sky-400',
      prefix: ''
    },
    {
      label: 'تكلفة البضاعة (COGS)',
      amount: stats.cogs,
      sharePct: revenue > 0 ? (stats.cogs / revenue) * 100 : 0,
      widthPct: (stats.cogs / maxBarRef) * 100,
      barClass: 'bg-slate-500 dark:bg-slate-400',
      textClass: 'text-slate-600 dark:text-slate-300',
      prefix: stats.cogs > 0 ? '−' : ''
    },
    {
      label: 'مصاريف الإعلانات',
      amount: totalAdSpend,
      sharePct: revenue > 0 ? (totalAdSpend / revenue) * 100 : 0,
      widthPct: (totalAdSpend / maxBarRef) * 100,
      barClass: 'bg-amber-500',
      textClass: 'text-amber-600 dark:text-amber-400',
      prefix: totalAdSpend > 0 ? '−' : ''
    },
    {
      label: `خسارة المرتجعات (${stats.retourCount} طرد)`,
      amount: totalRetourLoss,
      sharePct: revenue > 0 ? (totalRetourLoss / revenue) * 100 : 0,
      widthPct: (totalRetourLoss / maxBarRef) * 100,
      barClass: 'bg-rose-500',
      textClass: 'text-rose-600 dark:text-rose-400',
      prefix: totalRetourLoss > 0 ? '−' : ''
    },
    {
      label: 'الربح الصافي الحقيقي',
      amount: netProfit,
      sharePct: revenue > 0 ? (netProfit / revenue) * 100 : 0,
      widthPct: (Math.abs(netProfit) / maxBarRef) * 100,
      barClass: netProfit >= 0 ? 'bg-emerald-500' : 'bg-rose-600',
      textClass:
        netProfit >= 0
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-rose-600 dark:text-rose-400',
      prefix: netProfit > 0 ? '+' : netProfit < 0 ? '−' : ''
    }
  ];

  // Unit economics
  const deliveredCpa =
    stats.deliveredCount > 0 && totalAdSpend > 0
      ? Math.round(totalAdSpend / stats.deliveredCount)
      : null;
  const leadCpa =
    stats.total > 0 && totalAdSpend > 0 ? Math.round(totalAdSpend / stats.total) : null;
  const avgDeliveredRev = stats.deliveredCount > 0 ? stats.productRevenue / stats.deliveredCount : stats.aov;
  const avgDeliveredCogs = stats.deliveredCount > 0 ? stats.cogs / stats.deliveredCount : 0;
  const breakEvenCpa =
    avgDeliveredRev > 0 ? Math.max(0, Math.round(avgDeliveredRev - avgDeliveredCogs)) : null;
  const avgProfitPerDelivered =
    stats.deliveredCount > 0 ? Math.round(netProfit / stats.deliveredCount) : null;

  // What-If Simulator Projection
  const simulation = useMemo(() => {
    // Use actual data if available, otherwise a realistic sample baseline (30 orders) so user can still explore interactively
    const isDemoBaseline = stats.total === 0;
    const baseTotalOrders = isDemoBaseline ? 40 : stats.total;
    const baseConfirmRate = isDemoBaseline ? 60 : stats.confirmationRate;
    const baseRetourRate = isDemoBaseline ? 20 : stats.retourRate;
    const baseDeliveryRate = isDemoBaseline
      ? 72
      : stats.confirmedTotal > 0
        ? stats.deliveryRate
        : 70;
    const unitRev = avgDeliveredRev > 0 ? avgDeliveredRev : 3500;
    const unitCogs = avgDeliveredCogs > 0 ? avgDeliveredCogs : Math.round(unitRev * 0.42);
    const baseAds = isDemoBaseline ? 24000 : totalAdSpend;
    const returnUnitCost = Math.max(0, Number(draftReturnCost) || 350);

    const baseConfirmed = (baseTotalOrders * baseConfirmRate) / 100;
    const baseDelivered = isDemoBaseline
      ? (baseConfirmed * baseDeliveryRate) / 100
      : stats.deliveredCount;
    const baseRetour = isDemoBaseline
      ? (baseConfirmed * baseRetourRate) / 100
      : stats.retourCount;
    const baseProfit = isDemoBaseline
      ? Math.round(baseDelivered * (unitRev - unitCogs) - baseAds - baseRetour * returnUnitCost)
      : netProfit;

    const simConfirmRate = Math.min(98, Math.max(10, baseConfirmRate + confirmBoostPct));
    const simRetourRate = Math.min(80, Math.max(0, baseRetourRate - retourDropPct));
    // Reducing retour directly recovers delivered parcels proportionally
    const effectiveDeliveryRate = Math.min(
      100 - simRetourRate,
      Math.max(10, baseDeliveryRate + (baseRetourRate - simRetourRate))
    );

    const simConfirmed = (baseTotalOrders * simConfirmRate) / 100;
    const simDelivered = (simConfirmed * effectiveDeliveryRate) / 100;
    const simRetour = (simConfirmed * simRetourRate) / 100;
    const simAds = Math.max(0, baseAds * (1 + adDeltaPct / 100));
    const simRevenue = simDelivered * unitRev;
    const simCogs = simDelivered * unitCogs;
    const simRetourLoss = simRetour * returnUnitCost;
    const simProfit = Math.round(simRevenue - simCogs - simAds - simRetourLoss);
    const profitDiff = simProfit - baseProfit;
    const simMarginPct = simRevenue > 0 ? (simProfit / simRevenue) * 100 : 0;

    return {
      isDemoBaseline,
      baseProfit,
      simProfit,
      profitDiff,
      simConfirmRate,
      simRetourRate,
      simDelivered: Math.round(simDelivered * 10) / 10,
      simRetour: Math.round(simRetour * 10) / 10,
      simAds: Math.round(simAds),
      simMarginPct
    };
  }, [
    stats,
    avgDeliveredRev,
    avgDeliveredCogs,
    totalAdSpend,
    draftReturnCost,
    netProfit,
    confirmBoostPct,
    retourDropPct,
    adDeltaPct
  ]);

  const maxSimAbs = Math.max(Math.abs(simulation.baseProfit), Math.abs(simulation.simProfit), 1);

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-5">
      {/* Header + Mode Switcher + Save Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            {mode === 'waterfall' ? (
              <Megaphone className="w-4 h-4" />
            ) : (
              <Sliders className="w-4 h-4" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              محرك الأرباح والتدفق المالي
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {mode === 'waterfall'
                ? 'تتبّع أين يذهب كل دينار من مبيعاتك وعدّل مصاريف الإعلان وتكلفة المرتجع'
                : 'اختبر أثر تحسين التأكيد أو خفض المرتجع على أرباحك الصافية مباشرة'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode('waterfall')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'waterfall'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>التدفق والمصاريف</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('simulator')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'simulator'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>محاكي «ماذا لو؟»</span>
            </button>
          </div>

          {onSaveAdSpend && mode === 'waterfall' && (
            <button
              type="button"
              onClick={onSaveAdSpend}
              disabled={isSavingAdSpend || !hasUnsavedAdSpend}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                hasUnsavedAdSpend
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm cursor-pointer'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-default'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {isSavingAdSpend
                  ? 'جارٍ الحفظ...'
                  : hasUnsavedAdSpend
                    ? 'حفظ المصاريف'
                    : 'محفوظ'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* MODE 1: Waterfall + Inputs + Unit Economics */}
      {mode === 'waterfall' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7 cols: Visual Revenue-to-Profit Waterfall */}
          <div className="lg:col-span-7 space-y-3 p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-200/70 dark:border-slate-700/60">
              <span>توزيع الإيرادات حتى صافي الربح</span>
              <span className="tabular-nums">
                الإجمالي: {formatDZD(revenue)}
              </span>
            </div>

            <div className="space-y-2.5">
              {waterfallItems.map(item => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {item.label}
                    </span>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="text-[10px] text-slate-400 font-semibold">
                        {formatPct(item.sharePct)}
                      </span>
                      <span className={`font-black ${item.textClass}`}>
                        {item.prefix}
                        {formatDZD(Math.abs(item.amount))}
                        {item.amount < 0 && item.prefix === '' ? '' : ''}
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${item.barClass}`}
                      style={{
                        width: `${item.amount === 0 ? 0 : Math.min(100, Math.max(3, item.widthPct))}%`
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right 5 cols: Editable Costs + Unit Economics */}
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {allocatedPageSpend > 0
                    ? 'إعلانات عامة إضافية (دج)'
                    : 'إجمالي مصاريف الإعلانات (دج)'}
                </label>
                <input
                  type="number"
                  min="0"
                  value={draftGeneralAdSpend}
                  onChange={e => setDraftGeneralAdSpend(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="مثال: 15000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                {allocatedPageSpend > 0 && (
                  <div className="text-[10px] text-slate-400 mt-1 tabular-nums">
                    + {formatDZD(allocatedPageSpend)} موزعة على الصفحات
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  تكلفة الشحن لكل مرتجع (دج)
                </label>
                <input
                  type="number"
                  min="0"
                  value={draftReturnCost}
                  onChange={e => setDraftReturnCost(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="350"
                  className="w-full px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20 text-sm font-mono font-bold text-rose-700 dark:text-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                />
              </div>
            </div>

            {/* Unit Economics 2x2 */}
            <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  تكلفة المسلّم (CPA)
                </div>
                <div className="font-black text-slate-900 dark:text-white mt-0.5">
                  {deliveredCpa !== null ? formatDZD(deliveredCpa) : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  تكلفة الطلب الوارد
                </div>
                <div className="font-black text-slate-900 dark:text-white mt-0.5">
                  {leadCpa !== null ? formatDZD(leadCpa) : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50">
                <div className="text-[10px] text-emerald-700 dark:text-emerald-400">
                  حد التعادل الإعلاني
                </div>
                <div className="font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {breakEvenCpa !== null ? formatDZD(breakEvenCpa) : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  صافي ربح الطلب المسلّم
                </div>
                <div
                  className={`font-black mt-0.5 ${
                    avgProfitPerDelivered === null
                      ? 'text-slate-400'
                      : avgProfitPerDelivered >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {avgProfitPerDelivered !== null ? formatDZD(avgProfitPerDelivered) : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: Interactive What-If Profit Simulator */}
      {mode === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Sliders */}
          <div className="lg:col-span-7 space-y-4 p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
            {simulation.isDemoBaseline && (
              <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 rounded-lg font-semibold">
                يعتمد المحاكي على عينة افتراضية (40 طلب) لعدم وجود طلبات في الفترة المحددة بعد.
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  رفع نسبة التأكيد الهاتفي
                </span>
                <span className="font-black tabular-nums text-sky-600 dark:text-sky-400">
                  {confirmBoostPct >= 0 ? `+${confirmBoostPct}%` : `${confirmBoostPct}%`} (تصبح{' '}
                  {formatPct(simulation.simConfirmRate)})
                </span>
              </div>
              <input
                type="range"
                min={-10}
                max={25}
                step={1}
                value={confirmBoostPct}
                onChange={e => setConfirmBoostPct(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  خفض نسبة المرتجع (Retour)
                </span>
                <span className="font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                  {retourDropPct >= 0 ? `-${retourDropPct}%` : `+${Math.abs(retourDropPct)}%`}{' '}
                  (تصبح {formatPct(simulation.simRetourRate)})
                </span>
              </div>
              <input
                type="range"
                min={-10}
                max={20}
                step={1}
                value={retourDropPct}
                onChange={e => setRetourDropPct(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  تعديل مصاريف الإعلانات
                </span>
                <span className="font-black tabular-nums text-amber-600 dark:text-amber-400">
                  {adDeltaPct > 0 ? `+${adDeltaPct}%` : `${adDeltaPct}%`} ({formatDZD(simulation.simAds)})
                </span>
              </div>
              <input
                type="range"
                min={-40}
                max={100}
                step={5}
                value={adDeltaPct}
                onChange={e => setAdDeltaPct(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setConfirmBoostPct(0);
                  setRetourDropPct(0);
                  setAdDeltaPct(0);
                }}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>إعادة ضبط القيم</span>
              </button>
            </div>
          </div>

          {/* Projected Result Visual Card */}
          <div className="lg:col-span-5 p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/60 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-emerald-800 dark:text-emerald-300">
                الربح الصافي المتوقع بعد التحسين
              </span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[11px] font-black tabular-nums ${
                  simulation.profitDiff >= 0
                    ? 'bg-emerald-600 text-white'
                    : 'bg-rose-600 text-white'
                }`}
              >
                {simulation.profitDiff >= 0 ? '+' : ''}
                {formatDZD(simulation.profitDiff)}
              </span>
            </div>

            <div className="text-2xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white">
              {formatDZD(simulation.simProfit)}
            </div>

            {/* Visual Before vs After Comparison */}
            <div className="space-y-2 text-[11px] tabular-nums">
              <div className="space-y-1">
                <div className="flex justify-between text-slate-600 dark:text-slate-300 font-semibold">
                  <span>الربح الحالي</span>
                  <span>{formatDZD(simulation.baseProfit)}</span>
                </div>
                <div className="h-2 rounded-full bg-white/80 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-slate-400 rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(4, (Math.abs(simulation.baseProfit) / maxSimAbs) * 100))}%`
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300 font-bold">
                  <span>الربح بعد التحسين</span>
                  <span>{formatDZD(simulation.simProfit)}</span>
                </div>
                <div className="h-2.5 rounded-full bg-white/80 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      simulation.simProfit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(4, (Math.abs(simulation.simProfit) / maxSimAbs) * 100))}%`
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-900/50 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
              <span>مسلّم متوقع: {simulation.simDelivered} طلب</span>
              <span>هامش متوقع: {formatPct(simulation.simMarginPct)}</span>
            </div>
          </div>
        </div>
      )}

      {stats.missingCostDeliveredCount > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>
              يوجد <strong>{stats.missingCostDeliveredCount}</strong> طلب مسلّم لباقات بدون «سعر التكلفة». أضف سعر تكلفة كل باقة في صفحة الهبوط لتحصل على ربح صافي دقيق 100%.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToPages}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] cursor-pointer"
          >
            تعديل الأسعار والتكلفة
          </button>
        </div>
      )}
    </div>
  );
};

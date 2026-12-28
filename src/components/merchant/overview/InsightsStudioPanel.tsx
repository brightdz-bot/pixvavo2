import React, { useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Filter,
  Home,
  Building2,
  Star,
  UserX,
  Users
} from 'lucide-react';
import { AbandonedOrder, CustomerReviewSubmission } from '../../../types';
import { formatDZD } from '../../../data/wilayas';
import {
  CohortStats,
  DeliveryModeSplit,
  formatCompactDZD,
  formatPct,
  HourlyBucket
} from './analyticsEngine';

type StudioTab = 'funnel' | 'delivery' | 'recovery';

interface Props {
  stats: CohortStats;
  deliverySplit: DeliveryModeSplit;
  hourlyActivity: {
    buckets: HourlyBucket[];
    peakBlockLabel: string;
    peakCount: number;
  };
  totalRetourLoss: number;
  abandonedOrders: AbandonedOrder[];
  customerReviews: CustomerReviewSubmission[];
  repeatMetrics: {
    uniqueCustomers: number;
    repeatCustomers: number;
    repeatRatePct: number;
  };
  onGoToAbandoned?: () => void;
  onGoToReviews?: () => void;
  onGoToCustomers?: () => void;
}

export const InsightsStudioPanel: React.FC<Props> = ({
  stats,
  deliverySplit,
  hourlyActivity,
  totalRetourLoss,
  abandonedOrders,
  customerReviews,
  repeatMetrics,
  onGoToAbandoned,
  onGoToReviews,
  onGoToCustomers
}) => {
  const [tab, setTab] = useState<StudioTab>('funnel');

  // Abandoned calculations
  const freshAbandoned = abandonedOrders.filter(a => a.status === 'new' || a.status === 'contacted');
  const recoveredAbandoned = abandonedOrders.filter(a => a.status === 'recovered');
  const recoverableValue = freshAbandoned.reduce((s, a) => s + (a.subtotal || a.total || 0), 0);
  const recoveryRate =
    abandonedOrders.length > 0 ? (recoveredAbandoned.length / abandonedOrders.length) * 100 : 0;

  // Reviews summary
  const approvedReviews = customerReviews.filter(r => r.status === 'approved');
  const pendingReviewsCount = customerReviews.filter(r => r.status === 'pending').length;
  const avgRating =
    approvedReviews.length > 0
      ? approvedReviews.reduce((s, r) => s + r.rating, 0) / approvedReviews.length
      : 0;

  // Funnel widths
  const maxBase = Math.max(1, stats.total);
  const funnelStages = [
    {
      label: 'الطلبات الواردة',
      count: stats.total,
      pct: stats.total > 0 ? 100 : 0,
      widthPct: stats.total > 0 ? 100 : 8,
      sub: formatCompactDZD(stats.grossOrderValue),
      barClass: 'bg-slate-700 dark:bg-slate-300'
    },
    {
      label: 'تم تأكيدها',
      count: stats.confirmedTotal,
      pct: stats.confirmationRate,
      widthPct: Math.max(stats.confirmedTotal > 0 ? 18 : 6, (stats.confirmedTotal / maxBase) * 100),
      sub: stats.newCount > 0 ? `${stats.newCount} بانتظار الاتصال` : 'كل الطلبات معالجة',
      barClass: 'bg-sky-500'
    },
    {
      label: 'قيد الشحن حالياً',
      count: stats.shippingCount + stats.confirmedWaitingCount,
      pct:
        stats.total > 0
          ? ((stats.shippingCount + stats.confirmedWaitingCount) / stats.total) * 100
          : 0,
      widthPct: Math.max(
        stats.shippingCount + stats.confirmedWaitingCount > 0 ? 14 : 6,
        ((stats.shippingCount + stats.confirmedWaitingCount) / maxBase) * 100
      ),
      sub: formatCompactDZD(stats.shippingPipelineValue),
      barClass: 'bg-amber-500'
    },
    {
      label: 'مسلّمة ومحصّلة',
      count: stats.deliveredCount,
      pct: stats.deliveryRate,
      widthPct: Math.max(stats.deliveredCount > 0 ? 16 : 6, (stats.deliveredCount / maxBase) * 100),
      sub: formatCompactDZD(stats.productRevenue),
      barClass: 'bg-emerald-500'
    },
    {
      label: 'مرتجعة (Retour)',
      count: stats.retourCount,
      pct: stats.retourRate,
      widthPct: Math.max(stats.retourCount > 0 ? 12 : 4, (stats.retourCount / maxBase) * 100),
      sub: totalRetourLoss > 0 ? `خسارة -${formatCompactDZD(totalRetourLoss)}` : 'لا خسائر شحن',
      barClass: 'bg-rose-500'
    }
  ];

  const maxHourCount = Math.max(1, ...hourlyActivity.buckets.map(b => b.count));

  // Ring geometry for abandoned recovery
  const ringR = 26;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - Math.min(100, recoveryRate) / 100);

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4 h-full">
      {/* Sub-tabs */}
      <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-[11px] font-bold">
        {(
          [
            { id: 'funnel', label: 'قمع التحويل', icon: Filter },
            { id: 'delivery', label: 'التوصيل والذروة', icon: Clock },
            { id: 'recovery', label: 'الاسترجاع', icon: UserX }
          ] as const
        ).map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Proportional COD Funnel */}
      {tab === 'funnel' && (
        <div className="space-y-3 flex-1 flex flex-col justify-center">
          {funnelStages.map(stage => (
            <div key={stage.label} className="space-y-1">
              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">{stage.label}</span>
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="text-[10px] text-slate-400">{stage.sub}</span>
                  <span className="font-black text-slate-900 dark:text-white">
                    {stage.count}
                  </span>
                  <span className="text-[10px] font-bold text-slate-500 w-10 text-left">
                    {formatPct(stage.pct)}
                  </span>
                </div>
              </div>
              <div className="h-3 rounded-lg bg-slate-100 dark:bg-slate-800/90 overflow-hidden p-0.5">
                <div
                  className={`h-full rounded-md transition-all duration-500 ${stage.barClass}`}
                  style={{ width: `${Math.min(100, stage.widthPct)}%` }}
                />
              </div>
            </div>
          ))}

          {stats.cancelledPreConfirmCount > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
              <span>ملغي قبل التأكيد (لا يسبب خسارة شحن)</span>
              <span className="font-bold tabular-nums text-slate-700 dark:text-slate-300">
                {stats.cancelledPreConfirmCount} طلب
              </span>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Home vs Stop Desk + Peak Hours */}
      {tab === 'delivery' && (
        <div className="space-y-4 flex-1 flex flex-col justify-between">
          {/* Home vs Stop Desk Comparison */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-black text-slate-700 dark:text-slate-200">
              توصيل للمنزل مقابل مكتب الشحن (Stop Desk)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                    <Home className="w-3.5 h-3.5 text-emerald-600" />
                    للمنزل
                  </span>
                  <span className="font-black tabular-nums text-slate-900 dark:text-white">
                    {formatPct(deliverySplit.homeSharePct)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 tabular-nums space-y-0.5">
                  <div>{deliverySplit.homeCount} طلب</div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">
                    نجاح: {formatPct(deliverySplit.homeDeliveryRate)}
                  </div>
                  <div className="text-rose-600 dark:text-rose-400 font-bold">
                    مرتجع: {formatPct(deliverySplit.homeRetourRate)}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-sky-600" />
                    مكتب شحن
                  </span>
                  <span className="font-black tabular-nums text-slate-900 dark:text-white">
                    {formatPct(deliverySplit.stopSharePct)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 tabular-nums space-y-0.5">
                  <div>{deliverySplit.stopCount} طلب</div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">
                    نجاح: {formatPct(deliverySplit.stopDeliveryRate)}
                  </div>
                  <div className="text-rose-600 dark:text-rose-400 font-bold">
                    مرتجع: {formatPct(deliverySplit.stopRetourRate)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Peak Order Hours Mini Bar Chart */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-black text-slate-700 dark:text-slate-200">
                ساعات ذروة الشراء (الجزائر)
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold tabular-nums text-[10px]">
                الذروة: {hourlyActivity.peakBlockLabel}
              </span>
            </div>

            <div className="h-20 flex items-end gap-1.5 pt-2">
              {hourlyActivity.buckets.map(b => {
                const isPeak = b.count > 0 && b.count === hourlyActivity.peakCount;
                const hPct = b.count > 0 ? Math.max(18, (b.count / maxHourCount) * 100) : 8;
                return (
                  <div
                    key={b.hour}
                    className="flex-1 flex flex-col items-center gap-1 group"
                    title={`${b.label}: ${b.count} طلب (${formatDZD(b.revenue)})`}
                  >
                    <div className="w-full h-14 flex items-end">
                      <div
                        style={{ height: `${hPct}%` }}
                        className={`w-full rounded-t-md transition-all duration-300 ${
                          isPeak
                            ? 'bg-emerald-500'
                            : b.count > 0
                              ? 'bg-sky-400/75 dark:bg-sky-500/70 group-hover:bg-sky-500'
                              : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                      />
                    </div>
                    <span className="text-[9px] font-mono text-slate-400">{b.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Abandoned Carts + Repeat Buyers + Reviews */}
      {tab === 'recovery' && (
        <div className="space-y-3 flex-1 flex flex-col justify-between">
          {/* Abandoned Cart Ring */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-14 h-14 shrink-0">
                <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
                  <circle
                    cx="32"
                    cy="32"
                    r={ringR}
                    fill="none"
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-700"
                    strokeWidth="6"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringR}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black tabular-nums text-slate-900 dark:text-white">
                  {Math.round(recoveryRate)}%
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 dark:text-white">
                  السلات المتروكة ({freshAbandoned.length} نشطة)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  قيمة معلقة: <strong className="text-amber-600 dark:text-amber-400">{formatDZD(recoverableValue)}</strong>
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  تم استرجاع {recoveredAbandoned.length} من أصل {abandonedOrders.length}
                </div>
              </div>
            </div>
            {onGoToAbandoned && (
              <button
                type="button"
                onClick={onGoToAbandoned}
                className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                title="فتح السلات المتروكة"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Repeat Customers & Reviews */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onGoToCustomers}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 text-right hover:border-emerald-400 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <Users className="w-3.5 h-3.5 text-sky-500" />
                <span className="text-[10px] font-bold">الولاء</span>
              </div>
              <div className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                {formatPct(repeatMetrics.repeatRatePct)}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {repeatMetrics.repeatCustomers} متكرر من {repeatMetrics.uniqueCustomers} زبون
              </div>
            </button>

            <button
              type="button"
              onClick={onGoToReviews}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 text-right hover:border-emerald-400 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <Star className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-[10px] font-bold">التقييمات</span>
              </div>
              <div className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                {avgRating > 0 ? `${avgRating.toFixed(1)} ★` : '—'}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {pendingReviewsCount > 0
                  ? `${pendingReviewsCount} بانتظار المراجعة`
                  : `${approvedReviews.length} تقييم منشور`}
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  AbandonedOrder,
  CustomerReviewSubmission,
  LandingPage,
  Order,
  OrderStatus,
  Store,
  StoreApiConfig
} from '../../types';
import { formatDZD } from '../../data/wilayas';
import { ORDER_STAGE_LABELS } from '../../services/integrations';
import { collectLowVariantStockAlerts } from '../../utils/variantStock';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle,
  Clock,
  DollarSign,
  Eye,
  Filter,
  Home,
  Loader2,
  Percent,
  ShieldAlert,
  TrendingUp,
  Wallet,
  X
} from 'lucide-react';
import {
  buildCallCenterAnalytics,
  buildHourlyActivity,
  buildPageAnalytics,
  buildPriorityActions,
  buildTimeSeries,
  buildWilayaAnalytics,
  computeCohortStats,
  computeDeliveryModeSplit,
  computeDeltaPct,
  computeRepeatCustomerRate,
  computeStoreHealthScore,
  filterOrdersByScope,
  formatCompactDZD,
  formatPct,
  formatRelativeTimeAr,
  PeriodFilter
} from './overview/analyticsEngine';
import { HealthScoreCard } from './overview/HealthScoreCard';
import { SalesPerformanceChart } from './overview/SalesPerformanceChart';
import { InsightsStudioPanel } from './overview/InsightsStudioPanel';
import { ProfitWaterfallSimulator } from './overview/ProfitWaterfallSimulator';
import { WilayaProductExplorer } from './overview/WilayaProductExplorer';

interface Props {
  store: Store;
  orders: Order[];
  landingPages: LandingPage[];
  abandonedOrders?: AbandonedOrder[];
  customerReviews?: CustomerReviewSubmission[];
  apiConfig?: StoreApiConfig | null;
  onSaveAdSpend?: (
    adSpendTotal: number,
    adSpendByPage: Record<string, number>,
    returnShippingCostDzd?: number
  ) => Promise<void> | void;
  onSelectOrder: (order: Order) => void;
  onGoToPages: () => void;
  onGoToOrders?: () => void;
  onGoToAbandoned?: () => void;
  onGoToReviews?: () => void;
  onGoToCustomers?: () => void;
  onQuickUpdateOrderStatus?: (
    orderId: string,
    newStatus: OrderStatus,
    note?: string
  ) => Promise<void> | void;
  onRestockPage: (pageId: string, addedStock: number) => void;
}

const ORDER_STATUS_BADGE: Record<OrderStatus, string> = {
  new: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  confirmed:
    'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  shipping:
    'bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60',
  delivered:
    'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  cancelled:
    'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60'
};

const PRIORITY_TONE_STYLES: Record<
  'amber' | 'rose' | 'emerald' | 'blue',
  { wrap: string; dot: string; btn: string }
> = {
  amber: {
    wrap: 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-900/60',
    dot: 'bg-amber-500',
    btn: 'text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-900/50 hover:bg-amber-200/80'
  },
  rose: {
    wrap: 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-900/60',
    dot: 'bg-rose-500',
    btn: 'text-rose-800 dark:text-rose-300 bg-rose-100/80 dark:bg-rose-900/50 hover:bg-rose-200/80'
  },
  blue: {
    wrap: 'bg-sky-50/70 dark:bg-sky-950/25 border-sky-200/80 dark:border-sky-900/60',
    dot: 'bg-sky-500',
    btn: 'text-sky-800 dark:text-sky-300 bg-sky-100/80 dark:bg-sky-900/50 hover:bg-sky-200/80'
  },
  emerald: {
    wrap: 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200/80 dark:border-emerald-900/60',
    dot: 'bg-emerald-500',
    btn: 'text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-900/50 hover:bg-emerald-200/80'
  }
};

const MiniSparkline: React.FC<{ values: number[]; color: string; id: string }> = ({
  values,
  color,
  id
}) => {
  const safeVals = values.length >= 2 ? values : [0, ...(values.length ? values : [0])];
  const w = 110;
  const h = 32;
  const min = Math.min(...safeVals);
  const max = Math.max(...safeVals);
  const span = max - min || 1;
  const pts = safeVals.map((v, i) => ({
    x: (i / (safeVals.length - 1)) * w,
    y: h - 3 - ((v - min) / span) * (h - 6)
  }));
  let lineD = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const cx = (pts[i].x + pts[i + 1].x) / 2;
    lineD += ` C ${cx} ${pts[i].y}, ${cx} ${pts[i + 1].y}, ${pts[i + 1].x} ${pts[i + 1].y}`;
  }
  const areaD = `${lineD} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-24 h-8 overflow-visible shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${id})`} />
      <path d={lineD} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
};

const TrendBadge: React.FC<{ delta: number | null; invert?: boolean }> = ({
  delta,
  invert = false
}) => {
  if (delta === null) return null;
  const isPositive = invert ? delta <= 0 : delta >= 0;
  const rounded = Math.round(Math.abs(delta) * 10) / 10;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
        isPositive
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
      }`}
    >
      {delta >= 0 ? (
        <ArrowUpRight className="w-3 h-3" />
      ) : (
        <ArrowDownRight className="w-3 h-3" />
      )}
      {rounded}%
    </span>
  );
};

export const OverviewTab: React.FC<Props> = ({
  store,
  orders,
  landingPages,
  abandonedOrders = [],
  customerReviews = [],
  apiConfig,
  onSaveAdSpend,
  onSelectOrder,
  onGoToPages,
  onGoToOrders,
  onGoToAbandoned,
  onGoToReviews,
  onGoToCustomers,
  onQuickUpdateOrderStatus,
  onRestockPage
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [selectedPageFilterId, setSelectedPageFilterId] = useState<string>('all');
  const [recentStatusFilter, setRecentStatusFilter] = useState<'all' | OrderStatus>('all');
  const [quickBusyOrderId, setQuickBusyOrderId] = useState<string | null>(null);

  const [draftGeneralAdSpend, setDraftGeneralAdSpend] = useState<number>(
    apiConfig?.adSpendTotal ?? 0
  );
  const [draftPageAdSpend, setDraftPageAdSpend] = useState<Record<string, number>>(
    apiConfig?.adSpendByPage ?? {}
  );
  const [draftReturnCost, setDraftReturnCost] = useState<number>(
    apiConfig?.returnShippingCostDzd ?? 350
  );
  const [isSavingAdSpend, setIsSavingAdSpend] = useState(false);

  const [restockModalPage, setRestockModalPage] = useState<LandingPage | null>(null);
  const [restockAmount, setRestockAmount] = useState<number>(10);

  useEffect(() => {
    setDraftGeneralAdSpend(apiConfig?.adSpendTotal ?? 0);
    setDraftPageAdSpend(apiConfig?.adSpendByPage ?? {});
    setDraftReturnCost(apiConfig?.returnShippingCostDzd ?? 350);
  }, [apiConfig?.adSpendTotal, apiConfig?.adSpendByPage, apiConfig?.returnShippingCostDzd]);

  // Scoped Orders (Current vs Previous Matching Period)
  const { current: filteredOrders, previous: previousOrders } = useMemo(
    () => filterOrdersByScope(orders, period, selectedPageFilterId),
    [orders, period, selectedPageFilterId]
  );

  const storeStats = useMemo(
    () => computeCohortStats(filteredOrders, landingPages),
    [filteredOrders, landingPages]
  );

  const prevStats = useMemo(
    () => (period === 'all' ? null : computeCohortStats(previousOrders, landingPages)),
    [period, previousOrders, landingPages]
  );

  const allocatedPageSpend = useMemo(
    () =>
      Object.values(draftPageAdSpend).reduce((sum, val) => sum + Math.max(0, Number(val) || 0), 0),
    [draftPageAdSpend]
  );

  const returnCostPerParcel = Math.max(0, Number(draftReturnCost) || 0);
  const totalRetourLoss = storeStats.retourCount * returnCostPerParcel;
  const totalAdSpend =
    selectedPageFilterId === 'all'
      ? Math.max(0, Number(draftGeneralAdSpend) || 0) + allocatedPageSpend
      : Math.max(0, Number(draftPageAdSpend[selectedPageFilterId]) || 0);

  const netProfit = storeStats.productRevenue - storeStats.cogs - totalAdSpend - totalRetourLoss;
  const netMarginPct =
    storeStats.productRevenue > 0 ? (netProfit / storeStats.productRevenue) * 100 : 0;
  const totalInvestment = storeStats.cogs + totalAdSpend + totalRetourLoss;
  const roiPct = totalInvestment > 0 ? (netProfit / totalInvestment) * 100 : 0;
  const roas = totalAdSpend > 0 ? storeStats.productRevenue / totalAdSpend : 0;

  // Previous period deltas
  const revenueDelta = prevStats
    ? computeDeltaPct(storeStats.productRevenue, prevStats.productRevenue)
    : null;
  const prevNetProfit = prevStats
    ? prevStats.productRevenue - prevStats.cogs - prevStats.retourCount * returnCostPerParcel
    : null;
  const profitDelta =
    prevNetProfit !== null
      ? computeDeltaPct(storeStats.productRevenue - storeStats.cogs - totalRetourLoss, prevNetProfit)
      : null;
  const deliveryDelta =
    prevStats && prevStats.confirmedTotal > 0
      ? Math.round((storeStats.deliveryRate - prevStats.deliveryRate) * 10) / 10
      : null;

  // Realistic Cashflow Forecast (weighted by actual store confirmation & delivery rates)
  const expectedCashFromPipeline = useMemo(() => {
    const effDelivery =
      storeStats.confirmedTotal >= 2 ? storeStats.deliveryRate / 100 : 0.72;
    const effConfirm =
      storeStats.total >= 2 ? storeStats.confirmationRate / 100 : 0.65;
    const newPendingVal = filteredOrders
      .filter(o => o.status === 'new')
      .reduce((s, o) => s + (o.subtotal || 0), 0);
    const inTransitVal = storeStats.shippingPipelineValue;
    return Math.round(inTransitVal * effDelivery + newPendingVal * effConfirm * effDelivery);
  }, [filteredOrders, storeStats]);

  // Health Score
  const healthResult = useMemo(
    () =>
      computeStoreHealthScore({
        stats: storeStats,
        netMarginPct,
        totalAdSpend
      }),
    [storeStats, netMarginPct, totalAdSpend]
  );

  // Time Series for main chart & sparklines
  const timeSeries = useMemo(() => {
    const daysSpan = period === 'today' ? 1 : period === '7d' ? 7 : period === '30d' ? 30 : 14;
    return buildTimeSeries({
      orders,
      period,
      pageFilterId: selectedPageFilterId,
      landingPages,
      returnCostPerParcel,
      dailyAdSpendEstimate: totalAdSpend / daysSpan
    });
  }, [orders, period, selectedPageFilterId, landingPages, returnCostPerParcel, totalAdSpend]);

  const revenueSpark = useMemo(() => timeSeries.map(p => p.deliveredRevenue), [timeSeries]);
  const profitSpark = useMemo(() => timeSeries.map(p => p.estimatedProfit), [timeSeries]);

  // Insights Studio data
  const deliverySplit = useMemo(() => computeDeliveryModeSplit(filteredOrders), [filteredOrders]);
  const hourlyActivity = useMemo(() => buildHourlyActivity(filteredOrders), [filteredOrders]);
  const repeatMetrics = useMemo(() => computeRepeatCustomerRate(filteredOrders), [filteredOrders]);

  // Breakdown Explorer data
  const { wilayaRows, regionRows } = useMemo(
    () =>
      buildWilayaAnalytics({
        orders: filteredOrders,
        landingPages,
        returnCostPerParcel
      }),
    [filteredOrders, landingPages, returnCostPerParcel]
  );

  const pageRows = useMemo(
    () =>
      buildPageAnalytics({
        orders: filteredOrders,
        landingPages,
        draftPageAdSpend,
        returnCostPerParcel
      }),
    [filteredOrders, landingPages, draftPageAdSpend, returnCostPerParcel]
  );

  const callCenterRows = useMemo(
    () => buildCallCenterAnalytics(filteredOrders, apiConfig),
    [filteredOrders, apiConfig]
  );

  // Stock Alerts
  const lowStockPages = useMemo(() => landingPages.filter(p => p.stock <= 5), [landingPages]);
  const lowVariantAlerts = useMemo(
    () => collectLowVariantStockAlerts(landingPages, 3),
    [landingPages]
  );

  const highRetourWilayasCount = useMemo(
    () => wilayaRows.filter(w => w.adAdvice === 'exclude').length,
    [wilayaRows]
  );

  const priorityActions = useMemo(
    () =>
      buildPriorityActions({
        stats: storeStats,
        abandonedOrders,
        customerReviews,
        lowStockCount: lowStockPages.length,
        lowVariantCount: lowVariantAlerts.length,
        highRetourWilayasCount
      }),
    [
      storeStats,
      abandonedOrders,
      customerReviews,
      lowStockPages.length,
      lowVariantAlerts.length,
      highRetourWilayasCount
    ]
  );

  // Recent Orders filtered by inline pill
  const recentOrdersList = useMemo(() => {
    const base =
      recentStatusFilter === 'all'
        ? filteredOrders
        : filteredOrders.filter(o => o.status === recentStatusFilter);
    return base.slice(0, 7);
  }, [filteredOrders, recentStatusFilter]);

  const hasUnsavedAdSpend =
    Math.max(0, Number(draftGeneralAdSpend) || 0) !== (apiConfig?.adSpendTotal ?? 0) ||
    returnCostPerParcel !== (apiConfig?.returnShippingCostDzd ?? 350) ||
    JSON.stringify(draftPageAdSpend) !== JSON.stringify(apiConfig?.adSpendByPage ?? {});

  const handleSaveAdSpendClick = async () => {
    if (!onSaveAdSpend) return;
    setIsSavingAdSpend(true);
    try {
      await onSaveAdSpend(
        Math.max(0, Number(draftGeneralAdSpend) || 0),
        draftPageAdSpend,
        returnCostPerParcel
      );
    } finally {
      setIsSavingAdSpend(false);
    }
  };

  const handlePriorityAction = (target: string) => {
    if (target === 'orders' && onGoToOrders) return onGoToOrders();
    if (target === 'abandoned' && onGoToAbandoned) return onGoToAbandoned();
    if (target === 'reviews' && onGoToReviews) return onGoToReviews();
    if (target === 'pages') return onGoToPages();
    if (target === 'wilayas') {
      document.getElementById('overview-wilaya-explorer')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (target === 'stock') {
      document.getElementById('overview-inventory-radar')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleQuickConfirm = async (order: Order) => {
    if (!onQuickUpdateOrderStatus) return;
    setQuickBusyOrderId(order.id);
    try {
      await onQuickUpdateOrderStatus(order.id, 'confirmed', 'تأكيد سريع من لوحة نظرة عامة');
    } finally {
      setQuickBusyOrderId(null);
    }
  };

  const handleConfirmRestock = () => {
    if (restockModalPage && restockAmount > 0) {
      onRestockPage(restockModalPage.id, restockAmount);
      setRestockModalPage(null);
    }
  };

  const selectedPageObj =
    selectedPageFilterId === 'all'
      ? null
      : landingPages.find(p => p.id === selectedPageFilterId) || null;

  return (
    <div className="space-y-6">
      {/* BAND 1: EXECUTIVE COMMAND BAR */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>مركز قيادة {store.name}</span>
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              تحليل تفاعلي لصافي الربح، قمع التحويل، أداء الولايات الـ58، ومحاكاة قرارات التوسّع
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Product Scope Filter */}
            {landingPages.length > 0 && (
              <div className="relative flex items-center">
                <Filter className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
                <select
                  value={selectedPageFilterId}
                  onChange={e => setSelectedPageFilterId(e.target.value)}
                  aria-label="تصفية حسب المنتج"
                  className="pr-8 pl-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 max-w-[190px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  <option value="all">جميع المنتجات ({landingPages.length})</option>
                  {landingPages.map(lp => (
                    <option key={lp.id} value={lp.id}>
                      {lp.title || lp.slug}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Period Filter */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {(
                [
                  { id: 'all', label: 'كل الفترات' },
                  { id: '30d', label: '30 يوماً' },
                  { id: '7d', label: '7 أيام' },
                  { id: 'today', label: 'اليوم' }
                ] as const
              ).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    period === opt.id
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Product Filter Pill */}
        {selectedPageObj && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900/60 text-xs">
            <span className="font-bold text-emerald-800 dark:text-emerald-200">
              عرض مخصص للمنتج: <span className="font-black">{selectedPageObj.title}</span>
            </span>
            <button
              type="button"
              onClick={() => setSelectedPageFilterId('all')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-[11px] font-bold hover:text-rose-600 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>عرض المتجر بالكامل</span>
            </button>
          </div>
        )}

        {/* Action Priorities Strip */}
        {priorityActions.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
            {priorityActions.slice(0, 3).map(item => {
              const st = PRIORITY_TONE_STYLES[item.tone];
              return (
                <div
                  key={item.id}
                  className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${st.wrap}`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${st.dot}`} />
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {item.title}
                      </div>
                      <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePriorityAction(item.target)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0 transition-colors cursor-pointer ${st.btn}`}
                  >
                    {item.actionLabel}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/50 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>جميع المؤشرات التشغيلية مستقرة — لا توجد طلبات متأخرة أو تنبيهات مخزون حرجة.</span>
          </div>
        )}
      </div>

      {/* BAND 2: HERO INTELLIGENCE ROW (4 Upgraded KPIs + Store Health Gauge) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* KPI 1: Real Net Profit + Sparkline */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                الربح الصافي الحقيقي
              </span>
              <div className="flex items-center gap-1.5">
                <TrendBadge delta={profitDelta} />
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    netProfit >= 0
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2">
              <div>
                <div
                  className={`text-2xl font-black tabular-nums tracking-tight ${
                    netProfit >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatDZD(netProfit)}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  هامش صافي: <strong className="text-slate-800 dark:text-slate-200">{formatPct(netMarginPct)}</strong>
                </div>
              </div>
              <MiniSparkline
                values={profitSpark}
                color={netProfit >= 0 ? '#10b981' : '#f43f5e'}
                id="spark-profit"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] font-bold tabular-nums">
              {totalAdSpend > 0 ? (
                <span className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
                  ROAS: {roas.toFixed(2)}x
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
                  أدخل الإعلانات لحساب ROAS
                </span>
              )}
              {totalInvestment > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                  ROI: {formatPct(roiPct)}
                </span>
              )}
            </div>
          </div>

          {/* KPI 2: Collected Revenue + Sparkline + AOV */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                إيراد المنتجات المحصلة
              </span>
              <div className="flex items-center gap-1.5">
                <TrendBadge delta={revenueDelta} />
                <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2">
              <div>
                <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                  {formatDZD(storeStats.productRevenue)}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  متوسط الطلب (AOV):{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {formatDZD(storeStats.aov)}
                  </strong>
                </div>
              </div>
              <MiniSparkline values={revenueSpark} color="#0ea5e9" id="spark-rev" />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>COD مع الشحن: {formatCompactDZD(storeStats.totalCodCollected)}</span>
              <span className="font-bold text-rose-600 dark:text-rose-400">
                بضاعة: -{formatCompactDZD(storeStats.cogs)}
              </span>
            </div>
          </div>

          {/* KPI 3: Funnel Rates & Proportional Bar */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                كفاءة التأكيد والتوصيل والمرتجع
              </span>
              <div className="flex items-center gap-1.5">
                {deliveryDelta !== null && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                      deliveryDelta >= 0
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    توصيل {deliveryDelta >= 0 ? `+${deliveryDelta}%` : `${deliveryDelta}%`}
                  </span>
                )}
                <div className="w-8 h-8 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                  <Percent className="w-4 h-4" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-xl bg-sky-50/75 dark:bg-sky-950/30">
                <div className="text-[10px] font-bold text-sky-700 dark:text-sky-300">التأكيد</div>
                <div className="text-base font-black text-sky-700 dark:text-sky-300 tabular-nums">
                  {formatPct(storeStats.confirmationRate)}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-emerald-50/75 dark:bg-emerald-950/30">
                <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  التوصيل
                </div>
                <div className="text-base font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {formatPct(storeStats.deliveryRate)}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-rose-50/75 dark:bg-rose-950/30">
                <div className="text-[10px] font-bold text-rose-700 dark:text-rose-300">المرتجع</div>
                <div className="text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
                  {formatPct(storeStats.retourRate)}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums pt-2 border-t border-slate-100 dark:border-slate-800">
              {storeStats.confirmedTotal} مؤكد من {storeStats.total} · {storeStats.deliveredCount}{' '}
              مسلّم · {storeStats.retourCount} مرتجع
            </div>
          </div>

          {/* KPI 4: Pipeline & Realistic Cashflow Forecast */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                السيولة المعلقة وتوقع التحصيل
              </span>
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>

            <div>
              <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                {formatDZD(storeStats.pendingPipelineValue)}
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>تحصيل متوقع فعلياً: ~{formatDZD(expectedCashFromPipeline)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                <strong className="text-amber-600 dark:text-amber-400">{storeStats.newCount}</strong>{' '}
                جديد ·{' '}
                <strong className="text-teal-600 dark:text-teal-400">
                  {storeStats.shippingCount + storeStats.confirmedWaitingCount}
                </strong>{' '}
                قيد الشحن
              </span>
              {storeStats.fraudFlaggedCount > 0 && (
                <span className="text-rose-600 dark:text-rose-400 font-bold inline-flex items-center gap-0.5">
                  <ShieldAlert className="w-3 h-3" />
                  {storeStats.fraudFlaggedCount} مشبوه
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Store Health Score SVG Gauge */}
        <div className="xl:col-span-4">
          <HealthScoreCard health={healthResult} />
        </div>
      </div>

      {/* BAND 3: INTERACTIVE ANALYTICS STUDIO (Combo Chart + Funnel/Delivery/Recovery Panel) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <SalesPerformanceChart series={timeSeries} period={period} />
        </div>
        <div className="lg:col-span-4">
          <InsightsStudioPanel
            stats={storeStats}
            deliverySplit={deliverySplit}
            hourlyActivity={hourlyActivity}
            totalRetourLoss={totalRetourLoss}
            abandonedOrders={abandonedOrders}
            customerReviews={customerReviews}
            repeatMetrics={repeatMetrics}
            onGoToAbandoned={onGoToAbandoned}
            onGoToReviews={onGoToReviews}
            onGoToCustomers={onGoToCustomers}
          />
        </div>
      </div>

      {/* BAND 4: PROFIT WATERFALL & WHAT-IF SIMULATOR */}
      <ProfitWaterfallSimulator
        stats={storeStats}
        draftGeneralAdSpend={draftGeneralAdSpend}
        setDraftGeneralAdSpend={setDraftGeneralAdSpend}
        allocatedPageSpend={allocatedPageSpend}
        draftReturnCost={draftReturnCost}
        setDraftReturnCost={setDraftReturnCost}
        totalAdSpend={totalAdSpend}
        totalRetourLoss={totalRetourLoss}
        netProfit={netProfit}
        hasUnsavedAdSpend={hasUnsavedAdSpend}
        isSavingAdSpend={isSavingAdSpend}
        onSaveAdSpend={onSaveAdSpend ? handleSaveAdSpendClick : undefined}
        onGoToPages={onGoToPages}
      />

      {/* BAND 5: REGIONAL & PRODUCT INTELLIGENCE EXPLORER */}
      <WilayaProductExplorer
        wilayaRows={wilayaRows}
        regionRows={regionRows}
        pageRows={pageRows}
        callCenterRows={callCenterRows}
        draftPageAdSpend={draftPageAdSpend}
        setDraftPageAdSpend={setDraftPageAdSpend}
        selectedPageFilterId={selectedPageFilterId}
        onSelectPageFilter={setSelectedPageFilterId}
      />

      {/* BAND 6: LIVE OPERATIONS DECK (Quick-Triage Orders + Inventory Radar) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Live Orders Quick-Triage */}
        <div className="lg:col-span-8 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                غرفة العمليات السريعة — أحدث الطلبات
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                صفّ الطلبات حسب الحالة أو أكّد الطلبات الجديدة بنقرة واحدة
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl text-[11px] font-bold">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'new', label: `جديد (${storeStats.newCount})` },
                    { id: 'shipping', label: 'شحن' },
                    { id: 'delivered', label: 'مسلّم' },
                    { id: 'cancelled', label: 'ملغي' }
                  ] as const
                ).map(st => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setRecentStatusFilter(st.id)}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      recentStatusFilter === st.id
                        ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {onGoToOrders && (
                <button
                  type="button"
                  onClick={onGoToOrders}
                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>كل الطلبات</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {recentOrdersList.map(order => {
              const isBusy = quickBusyOrderId === order.id;
              const hasFraud = (order.fraudFlags?.length || 0) > 0;
              const statusLabel =
                order.status === 'delivered'
                  ? 'تم التسليم'
                  : order.status === 'confirmed'
                    ? 'مؤكد'
                    : order.status === 'shipping'
                      ? 'في التوصيل'
                      : ORDER_STAGE_LABELS[order.status];
              return (
                <div
                  key={order.id}
                  className="py-3.5 first:pt-3 last:pb-1 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-xl transition-colors"
                >
                  {/* Right side: Customer, Order #, Product & Delivery */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-xs text-slate-900 dark:text-white truncate">
                        {order.customerName}
                      </span>
                      <span className="font-mono text-[10px] font-bold text-slate-400">
                        #{order.orderNumber}
                      </span>
                      {hasFraud && (
                        <span
                          title="مؤشر طلب مشبوه"
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-[10px] font-bold"
                        >
                          <ShieldAlert className="w-3 h-3" />
                          مشبوه
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400">
                        · {formatRelativeTimeAr(order.createdAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate max-w-[260px] text-slate-700 dark:text-slate-300 font-medium">
                        {order.bundleLabel || order.items.map(it => it.title).join(', ')}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">•</span>
                      <span className="truncate">
                        {order.wilayaName}
                        {order.commune ? ` - ${order.commune}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                        {order.deliveryType === 'stop' ? (
                          <>
                            <Building2 className="w-3 h-3 text-sky-500" />
                            <span>مكتب شحن</span>
                          </>
                        ) : (
                          <>
                            <Home className="w-3 h-3 text-emerald-500" />
                            <span>للمنزل</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Left side: Total, Status Pill & Action Buttons */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-left">
                      <div className="text-xs font-black text-slate-900 dark:text-white tabular-nums">
                        {formatDZD(order.total)}
                      </div>
                      <span
                        className={`mt-0.5 inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${ORDER_STATUS_BADGE[order.status]}`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {order.status === 'new' && onQuickUpdateOrderStatus && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleQuickConfirm(order)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 transition-colors"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                          <span>تأكيد</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectOrder(order)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>تفاصيل</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {recentOrdersList.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-400">
                لا توجد طلبات مطابقة لهذه الحالة حالياً
              </div>
            )}
          </div>
        </div>

        {/* Inventory Radar */}
        <div
          id="overview-inventory-radar"
          className="lg:col-span-4 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-500" />
                <span>رادار المخزون والمقاسات</span>
              </h3>
              <button
                type="button"
                onClick={onGoToPages}
                className="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
              >
                صفحات الهبوط
              </button>
            </div>

            {lowStockPages.length === 0 && lowVariantAlerts.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 space-y-2">
                <CheckCircle className="w-9 h-9 text-emerald-500 mx-auto opacity-80" />
                <p className="font-semibold text-slate-600 dark:text-slate-300">
                  جميع المنتجات والمقاسات متوفرة بكميات آمنة
                </p>
                <p className="text-[11px]">
                  سيتم تنبيهك تلقائياً عند انخفاض أي منتج إلى 5 قطع أو أقل
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {lowStockPages.slice(0, 4).map(lp => {
                  const pct = Math.min(100, Math.max(6, (lp.stock / 10) * 100));
                  return (
                    <div
                      key={lp.id}
                      className="p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/40 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={lp.mainImage}
                            alt={lp.title}
                            className="w-9 h-9 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {lp.title}
                            </div>
                            <div className="text-[11px] text-rose-600 dark:text-rose-400 font-bold tabular-nums">
                              {lp.stock === 0 ? 'نفد المخزون!' : `باقي: ${lp.stock} قطع`}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRestockModalPage(lp)}
                          className="px-2.5 py-1 text-[11px] bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold shrink-0 cursor-pointer"
                        >
                          تزويد
                        </button>
                      </div>
                      <div className="h-1.5 rounded-full bg-rose-100 dark:bg-rose-950 overflow-hidden">
                        <div
                          className="h-full bg-rose-500 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}

                {lowVariantAlerts.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <div className="text-[10px] font-black text-amber-700 dark:text-amber-400">
                      مقاسات / ألوان أوشكت على النفاد ({lowVariantAlerts.length})
                    </div>
                    {lowVariantAlerts.slice(0, 4).map((va, i) => (
                      <div
                        key={`${va.pageId}-${va.variantName}-${va.option}-${i}`}
                        className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/60 dark:border-amber-900/40"
                      >
                        <span className="truncate text-slate-700 dark:text-slate-200 font-semibold">
                          {va.pageTitle} · <strong>{va.variantName}: {va.option}</strong>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-black tabular-nums shrink-0 ${
                            va.stock === 0
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200'
                          }`}
                        >
                          {va.stock === 0 ? 'نفد' : `${va.stock}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 tabular-nums">
            <span>صفحات الهبوط المنشورة</span>
            <span className="font-black text-slate-900 dark:text-white">
              {landingPages.filter(p => p.isPublished).length} / {landingPages.length}
            </span>
          </div>
        </div>
      </div>

      {/* Restock Modal */}
      {restockModalPage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold">تزويد المخزون</h3>
            <p className="text-xs text-slate-500">
              {restockModalPage.title} (المتوفر حالياً: {restockModalPage.stock})
            </p>
            <input
              type="number"
              min="1"
              value={restockAmount}
              onChange={e => setRestockAmount(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestockModalPage(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmRestock}
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                تأكيد
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

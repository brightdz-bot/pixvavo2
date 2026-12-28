import {
  AbandonedOrder,
  CustomerReviewSubmission,
  LandingPage,
  Order,
  StoreApiConfig
} from '../../../types';
import { ALGERIA_WILAYAS } from '../../../data/wilayas';
import {
  formatAlgeriaDate,
  getAlgeriaDateKey,
  getAlgeriaDayOfWeek,
  getAlgeriaStartOfDayMs
} from '../../../utils/algeriaTime';
import { normalizePhoneCanonical } from '../../../services/integrations';

export type PeriodFilter = 'today' | '7d' | '30d' | 'all';
export type AlgeriaRegionId = 'center' | 'east' | 'west' | 'plateaus' | 'south';
export type WilayaAdvice = 'exclude' | 'watch' | 'scale' | 'neutral';

export const ALGERIA_REGION_META: Record<
  AlgeriaRegionId,
  { id: AlgeriaRegionId; label: string; shortLabel: string; codes: string[] }
> = {
  center: {
    id: 'center',
    label: 'الشمال الوسط',
    shortLabel: 'الوسط',
    codes: ['02', '09', '10', '15', '16', '26', '35', '42', '44']
  },
  east: {
    id: 'east',
    label: 'الشرق الجزائري',
    shortLabel: 'الشرق',
    codes: ['04', '05', '06', '12', '18', '19', '21', '23', '24', '25', '34', '36', '40', '41', '43']
  },
  west: {
    id: 'west',
    label: 'الغرب الجزائري',
    shortLabel: 'الغرب',
    codes: ['13', '14', '20', '22', '27', '29', '31', '38', '46', '48']
  },
  plateaus: {
    id: 'plateaus',
    label: 'الهضاب العليا',
    shortLabel: 'الهضاب',
    codes: ['03', '07', '17', '28', '32', '45', '51']
  },
  south: {
    id: 'south',
    label: 'الجنوب الكبير',
    shortLabel: 'الجنوب',
    codes: [
      '01',
      '08',
      '11',
      '30',
      '33',
      '37',
      '39',
      '47',
      '49',
      '50',
      '52',
      '53',
      '54',
      '55',
      '56',
      '57',
      '58'
    ]
  }
};

const CODE_TO_REGION: Record<string, AlgeriaRegionId> = Object.values(ALGERIA_REGION_META).reduce(
  (acc, region) => {
    for (const code of region.codes) {
      acc[code] = region.id;
    }
    return acc;
  },
  {} as Record<string, AlgeriaRegionId>
);

export function resolveWilayaRegion(code: string): AlgeriaRegionId {
  const padded = String(code || '').padStart(2, '0');
  return CODE_TO_REGION[padded] || 'center';
}

export interface CohortStats {
  total: number;
  newCount: number;
  confirmedWaitingCount: number;
  shippingCount: number;
  confirmedTotal: number;
  deliveredCount: number;
  retourCount: number;
  cancelledPreConfirmCount: number;
  confirmationRate: number;
  deliveryRate: number;
  retourRate: number;
  productRevenue: number;
  totalCodCollected: number;
  grossOrderValue: number;
  pendingPipelineValue: number;
  shippingPipelineValue: number;
  cogs: number;
  missingCostDeliveredCount: number;
  aov: number;
  fraudFlaggedCount: number;
  onlinePaidCount: number;
  codCount: number;
}

export interface DeliveryModeSplit {
  homeCount: number;
  stopCount: number;
  homeSharePct: number;
  stopSharePct: number;
  homeDeliveryRate: number;
  stopDeliveryRate: number;
  homeRetourRate: number;
  stopRetourRate: number;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  fullLabel: string;
  orders: number;
  confirmed: number;
  delivered: number;
  retour: number;
  revenue: number;
  deliveredRevenue: number;
  estimatedProfit: number;
  isCurrent: boolean;
}

export interface HourlyBucket {
  hour: number;
  label: string;
  count: number;
  revenue: number;
}

export interface HealthPillar {
  id: 'confirmation' | 'delivery' | 'retour' | 'margin';
  label: string;
  valueLabel: string;
  targetLabel: string;
  score: number; // 0..100
  tone: 'emerald' | 'blue' | 'amber' | 'rose';
}

export interface StoreHealthResult {
  score: number; // 0..100
  gradeLabel: string;
  gradeTone: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate';
  hasEnoughData: boolean;
  pillars: HealthPillar[];
  topRecommendation: string;
}

export interface PageAnalyticsRow {
  id: string;
  title: string;
  image: string;
  isPublished: boolean;
  stock: number | null;
  stats: CohortStats;
  pageAds: number;
  retourLoss: number;
  netProfit: number;
  marginPct: number;
  roas: number;
}

export interface WilayaAnalyticsRow {
  id: string;
  code: string;
  name: string;
  regionId: AlgeriaRegionId;
  stats: CohortStats;
  retourLoss: number;
  netProfit: number;
  adAdvice: WilayaAdvice;
}

export interface RegionAnalyticsRow {
  id: AlgeriaRegionId;
  label: string;
  shortLabel: string;
  wilayaCount: number;
  ordersCount: number;
  confirmedTotal: number;
  deliveredCount: number;
  retourCount: number;
  deliveryRate: number;
  retourRate: number;
  revenue: number;
  retourLoss: number;
  netProfit: number;
}

export interface CallCenterAgentRow {
  agentKey: string;
  agentName: string;
  assignedCount: number;
  confirmedCount: number;
  deliveredCount: number;
  cancelledCount: number;
  confirmationRate: number;
  deliveryRate: number;
  revenue: number;
}

export interface PriorityActionItem {
  id: string;
  tone: 'amber' | 'rose' | 'emerald' | 'blue';
  title: string;
  subtitle: string;
  actionLabel: string;
  target: 'orders' | 'abandoned' | 'pages' | 'reviews' | 'wilayas' | 'stock';
}

const DAY_NAMES_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ALGERIA_UTC_OFFSET_MS = 60 * 60 * 1000;

export function formatPct(value: number): string {
  if (!Number.isFinite(value)) return '0%';
  return `${Math.round(value * 10) / 10}%`;
}

export function formatCompactDZD(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1)}M دج`;
  }
  if (abs >= 10_000) {
    return `${sign}${Math.round(abs / 1_000)}K دج`;
  }
  return `${sign}${new Intl.NumberFormat('fr-DZ').format(Math.round(abs))} دج`;
}

export function formatRelativeTimeAr(isoString: string): string {
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'الآن';
  if (diffMin < 60) return `منذ ${diffMin} د`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `منذ ${diffHours} سا`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'أمس';
  if (diffDays < 7) return `منذ ${diffDays} أيام`;
  return formatAlgeriaDate(isoString, { day: 'numeric', month: 'short' });
}

export function everConfirmedOrder(order: Order): boolean {
  if (order.status === 'confirmed' || order.status === 'shipping' || order.status === 'delivered') {
    return true;
  }
  return (order.statusHistory || []).some(
    h => h.status === 'confirmed' || h.status === 'shipping' || h.status === 'delivered'
  );
}

export function isRetourOrder(order: Order): boolean {
  return (
    order.status === 'cancelled' &&
    (order.statusHistory || []).some(h => h.status === 'confirmed' || h.status === 'shipping')
  );
}

export function resolveOrderCost(
  order: Order,
  landingPages: LandingPage[]
): { cost: number; matched: boolean } {
  const pageId = order.landingPageId || order.items[0]?.productId;
  const page = landingPages.find(p => p.id === pageId);
  if (!page || !page.offers || page.offers.length === 0) {
    return { cost: 0, matched: false };
  }

  const itemPid = order.items[0]?.productId;
  const bundleText = (order.bundleLabel || order.items[0]?.variantText || '').trim();
  const qtyMatch = bundleText.match(/الكمية:\s*(\d+)/);
  const parsedQty = qtyMatch ? parseInt(qtyMatch[1], 10) : 0;

  const sortedOffers = [...page.offers].sort(
    (a, b) => (b.title?.length || 0) - (a.title?.length || 0)
  );

  const matchedOffer =
    page.offers.find(o => o.id === itemPid) ||
    sortedOffers.find(o => o.title && bundleText && bundleText.includes(o.title)) ||
    page.offers.find(o => o.price === order.subtotal) ||
    (parsedQty > 0 ? page.offers.find(o => o.quantity === parsedQty) : undefined);

  if (matchedOffer && matchedOffer.costPrice !== undefined && matchedOffer.costPrice > 0) {
    return { cost: matchedOffer.costPrice, matched: true };
  }

  return { cost: 0, matched: false };
}

export function getPeriodWindowMs(period: PeriodFilter): {
  startMs: number | null;
  prevStartMs: number | null;
  prevEndMs: number | null;
} {
  if (period === 'all') {
    return { startMs: null, prevStartMs: null, prevEndMs: null };
  }
  const todayStart = getAlgeriaStartOfDayMs(new Date());
  if (period === 'today') {
    return {
      startMs: todayStart,
      prevStartMs: todayStart - 86400000,
      prevEndMs: todayStart
    };
  }
  const days = period === '7d' ? 7 : 30;
  const startMs = todayStart - (days - 1) * 86400000;
  return {
    startMs,
    prevStartMs: startMs - days * 86400000,
    prevEndMs: startMs
  };
}

export function filterOrdersByScope(
  orders: Order[],
  period: PeriodFilter,
  pageFilterId: string
): { current: Order[]; previous: Order[] } {
  const scoped =
    pageFilterId === 'all'
      ? orders
      : orders.filter(
          o => o.landingPageId === pageFilterId || o.items[0]?.productId === pageFilterId
        );

  const { startMs, prevStartMs, prevEndMs } = getPeriodWindowMs(period);
  if (startMs === null) {
    return { current: scoped, previous: [] };
  }

  const current: Order[] = [];
  const previous: Order[] = [];
  for (const ord of scoped) {
    const ts = new Date(ord.createdAt).getTime();
    if (Number.isNaN(ts)) continue;
    if (ts >= startMs) {
      current.push(ord);
    } else if (prevStartMs !== null && prevEndMs !== null && ts >= prevStartMs && ts < prevEndMs) {
      previous.push(ord);
    }
  }
  return { current, previous };
}

export function computeCohortStats(subset: Order[], landingPages: LandingPage[]): CohortStats {
  const total = subset.length;
  const confirmedList = subset.filter(everConfirmedOrder);
  const deliveredList = subset.filter(o => o.status === 'delivered');
  const retourList = subset.filter(isRetourOrder);
  const cancelledPreConfirmList = subset.filter(
    o => o.status === 'cancelled' && !isRetourOrder(o)
  );

  const newCount = subset.filter(o => o.status === 'new').length;
  const confirmedWaitingCount = subset.filter(o => o.status === 'confirmed').length;
  const shippingCount = subset.filter(o => o.status === 'shipping').length;

  const confirmedTotal = confirmedList.length;
  const deliveredCount = deliveredList.length;
  const retourCount = retourList.length;
  const cancelledPreConfirmCount = cancelledPreConfirmList.length;

  const confirmationRate = total > 0 ? (confirmedTotal / total) * 100 : 0;
  const deliveryRate = confirmedTotal > 0 ? (deliveredCount / confirmedTotal) * 100 : 0;
  const retourRate = confirmedTotal > 0 ? (retourCount / confirmedTotal) * 100 : 0;

  const productRevenue = deliveredList.reduce((sum, o) => sum + (o.subtotal || 0), 0);
  const totalCodCollected = deliveredList.reduce((sum, o) => sum + (o.total || 0), 0);
  const nonCancelled = subset.filter(o => o.status !== 'cancelled');
  const grossOrderValue = nonCancelled.reduce((sum, o) => sum + (o.subtotal || 0), 0);
  const pendingPipelineValue = subset
    .filter(o => o.status === 'new' || o.status === 'confirmed' || o.status === 'shipping')
    .reduce((sum, o) => sum + (o.subtotal || 0), 0);
  const shippingPipelineValue = subset
    .filter(o => o.status === 'confirmed' || o.status === 'shipping')
    .reduce((sum, o) => sum + (o.subtotal || 0), 0);

  let cogs = 0;
  let missingCostDeliveredCount = 0;
  for (const ord of deliveredList) {
    const resolved = resolveOrderCost(ord, landingPages);
    cogs += resolved.cost;
    if (!resolved.matched) {
      missingCostDeliveredCount += 1;
    }
  }

  const aov =
    deliveredCount > 0
      ? productRevenue / deliveredCount
      : nonCancelled.length > 0
        ? grossOrderValue / nonCancelled.length
        : 0;

  const fraudFlaggedCount = subset.filter(o => (o.fraudFlags?.length || 0) > 0).length;
  const onlinePaidCount = subset.filter(o => o.paymentMethod !== 'cod').length;
  const codCount = total - onlinePaidCount;

  return {
    total,
    newCount,
    confirmedWaitingCount,
    shippingCount,
    confirmedTotal,
    deliveredCount,
    retourCount,
    cancelledPreConfirmCount,
    confirmationRate,
    deliveryRate,
    retourRate,
    productRevenue,
    totalCodCollected,
    grossOrderValue,
    pendingPipelineValue,
    shippingPipelineValue,
    cogs,
    missingCostDeliveredCount,
    aov,
    fraudFlaggedCount,
    onlinePaidCount,
    codCount
  };
}

export function computeDeltaPct(current: number, previous: number): number | null {
  if (previous === 0) {
    if (current === 0) return null;
    return 100;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function computeDeliveryModeSplit(subset: Order[]): DeliveryModeSplit {
  const homeOrders = subset.filter(o => (o.deliveryType || 'home') === 'home');
  const stopOrders = subset.filter(o => o.deliveryType === 'stop');
  const total = subset.length;

  const homeConfirmed = homeOrders.filter(everConfirmedOrder).length;
  const stopConfirmed = stopOrders.filter(everConfirmedOrder).length;
  const homeDelivered = homeOrders.filter(o => o.status === 'delivered').length;
  const stopDelivered = stopOrders.filter(o => o.status === 'delivered').length;
  const homeRetour = homeOrders.filter(isRetourOrder).length;
  const stopRetour = stopOrders.filter(isRetourOrder).length;

  return {
    homeCount: homeOrders.length,
    stopCount: stopOrders.length,
    homeSharePct: total > 0 ? (homeOrders.length / total) * 100 : 0,
    stopSharePct: total > 0 ? (stopOrders.length / total) * 100 : 0,
    homeDeliveryRate: homeConfirmed > 0 ? (homeDelivered / homeConfirmed) * 100 : 0,
    stopDeliveryRate: stopConfirmed > 0 ? (stopDelivered / stopConfirmed) * 100 : 0,
    homeRetourRate: homeConfirmed > 0 ? (homeRetour / homeConfirmed) * 100 : 0,
    stopRetourRate: stopConfirmed > 0 ? (stopRetour / stopConfirmed) * 100 : 0
  };
}

export function computeStoreHealthScore(params: {
  stats: CohortStats;
  netMarginPct: number;
  totalAdSpend: number;
}): StoreHealthResult {
  const { stats, netMarginPct } = params;
  const hasEnoughData = stats.total >= 1;

  // Confirmation score: 75%+ = 100, scales smoothly from 0
  const confirmScore = Math.min(100, Math.max(0, (stats.confirmationRate / 75) * 100));
  // Delivery score: 80%+ = 100 (if confirmedTotal === 0, neutral 60 so new stores aren't unfairly zeroed)
  const deliveryScore =
    stats.confirmedTotal > 0
      ? Math.min(100, Math.max(0, (stats.deliveryRate / 80) * 100))
      : stats.total > 0
        ? 55
        : 0;
  // Low Retour score: 0% retour = 100, 35%+ retour = 0
  const retourScore =
    stats.confirmedTotal > 0
      ? Math.min(100, Math.max(0, 100 - (stats.retourRate / 35) * 100))
      : stats.total > 0
        ? 80
        : 0;
  // Net Margin score: 25%+ = 100, <=0% = 15 (if delivered > 0)
  const marginScore =
    stats.deliveredCount > 0
      ? netMarginPct <= 0
        ? 15
        : Math.min(100, Math.max(15, (netMarginPct / 25) * 100))
      : stats.total > 0
        ? 50
        : 0;

  const weightedScore = hasEnoughData
    ? Math.round(confirmScore * 0.28 + deliveryScore * 0.32 + retourScore * 0.22 + marginScore * 0.18)
    : 0;

  let gradeLabel = 'بانتظار البيانات';
  let gradeTone: StoreHealthResult['gradeTone'] = 'slate';
  if (hasEnoughData) {
    if (weightedScore >= 80) {
      gradeLabel = 'أداء ممتاز للتوسّع';
      gradeTone = 'emerald';
    } else if (weightedScore >= 62) {
      gradeLabel = 'أداء جيد ومستقر';
      gradeTone = 'blue';
    } else if (weightedScore >= 42) {
      gradeLabel = 'يحتاج تحسيناً مستهدفاً';
      gradeTone = 'amber';
    } else {
      gradeLabel = 'يحتاج تدخلاً عاجلاً';
      gradeTone = 'rose';
    }
  }

  const pillars: HealthPillar[] = [
    {
      id: 'confirmation',
      label: 'كفاءة التأكيد',
      valueLabel: formatPct(stats.confirmationRate),
      targetLabel: 'الهدف 75%+',
      score: Math.round(confirmScore),
      tone: confirmScore >= 75 ? 'emerald' : confirmScore >= 50 ? 'blue' : 'amber'
    },
    {
      id: 'delivery',
      label: 'نجاح التوصيل',
      valueLabel: formatPct(stats.deliveryRate),
      targetLabel: 'الهدف 80%+',
      score: Math.round(deliveryScore),
      tone: deliveryScore >= 75 ? 'emerald' : deliveryScore >= 50 ? 'blue' : 'amber'
    },
    {
      id: 'retour',
      label: 'السيطرة على المرتجع',
      valueLabel: formatPct(stats.retourRate),
      targetLabel: 'الهدف ≤15%',
      score: Math.round(retourScore),
      tone: stats.retourRate <= 15 ? 'emerald' : stats.retourRate <= 25 ? 'amber' : 'rose'
    },
    {
      id: 'margin',
      label: 'هامش الربح الصافي',
      valueLabel: formatPct(netMarginPct),
      targetLabel: 'الهدف 25%+',
      score: Math.round(marginScore),
      tone: netMarginPct >= 20 ? 'emerald' : netMarginPct >= 10 ? 'amber' : 'rose'
    }
  ];

  let topRecommendation = 'ابدأ بتسجيل الطلبات وتحديد تكلفة البضاعة ليحسب المؤشر أداء متجرك بدقة.';
  if (hasEnoughData) {
    if (stats.retourRate >= 22 && stats.confirmedTotal >= 2) {
      topRecommendation =
        'أولوية قصوى: خفض المرتجع عبر استبعاد الولايات الحمراء وتفعيل التأكيد عبر واتساب قبل الشحن.';
    } else if (stats.confirmationRate < 55 && stats.total >= 3) {
      topRecommendation =
        'أكبر فرصة للربح الآن هي سرعة الاتصال بالطلبات الجديدة خلال 15 دقيقة لرفع نسبة التأكيد.';
    } else if (stats.newCount > 0 && stats.deliveredCount === 0) {
      topRecommendation = `لديك ${stats.newCount} طلب جديد قيد الانتظار — قم بتأكيدها وشحنها لتحويل السيولة المعلقة إلى أرباح.`;
    } else if (netMarginPct < 15 && stats.deliveredCount > 0) {
      topRecommendation =
        'هامش الربح ضيق نسبياً — راجع تكلفة الإعلان للطلب (CPA) أو ادفع بالزبائن نحو باقات القطعتين.';
    } else {
      topRecommendation =
        'مؤشراتك صحية جداً — يمكنك مضاعفة ميزانية الإعلانات تدريجياً على الولايات الرابحة.';
    }
  }

  return {
    score: weightedScore,
    gradeLabel,
    gradeTone,
    hasEnoughData,
    pillars,
    topRecommendation
  };
}

export function buildTimeSeries(params: {
  orders: Order[];
  period: PeriodFilter;
  pageFilterId: string;
  landingPages: LandingPage[];
  returnCostPerParcel: number;
  dailyAdSpendEstimate: number;
}): TimeSeriesPoint[] {
  const { orders, period, pageFilterId, landingPages, returnCostPerParcel, dailyAdSpendEstimate } =
    params;

  const scoped =
    pageFilterId === 'all'
      ? orders
      : orders.filter(
          o => o.landingPageId === pageFilterId || o.items[0]?.productId === pageFilterId
        );

  const now = new Date();
  const todayStartMs = getAlgeriaStartOfDayMs(now);

  // Mode 1: Today -> 12 two-hour blocks across Algeria day (00:00 .. 22:00)
  if (period === 'today') {
    const shiftedNow = new Date(now.getTime() + ALGERIA_UTC_OFFSET_MS);
    const currentHour = shiftedNow.getUTCHours();
    const buckets: TimeSeriesPoint[] = Array.from({ length: 12 }).map((_, idx) => {
      const startH = idx * 2;
      const label = `${String(startH).padStart(2, '0')}:00`;
      const endH = startH + 2;
      return {
        key: `h-${startH}`,
        label,
        fullLabel: `اليوم ${label} – ${String(endH).padStart(2, '0')}:00`,
        orders: 0,
        confirmed: 0,
        delivered: 0,
        retour: 0,
        revenue: 0,
        deliveredRevenue: 0,
        estimatedProfit: 0,
        isCurrent: currentHour >= startH && currentHour < endH
      };
    });

    for (const ord of scoped) {
      const ts = new Date(ord.createdAt).getTime();
      if (Number.isNaN(ts) || ts < todayStartMs) continue;
      const shifted = new Date(ts + ALGERIA_UTC_OFFSET_MS);
      const bIdx = Math.min(11, Math.floor(shifted.getUTCHours() / 2));
      const b = buckets[bIdx];
      b.orders += 1;
      if (everConfirmedOrder(ord)) b.confirmed += 1;
      if (ord.status !== 'cancelled') b.revenue += ord.subtotal || 0;
      if (ord.status === 'delivered') {
        b.delivered += 1;
        b.deliveredRevenue += ord.subtotal || 0;
        const { cost } = resolveOrderCost(ord, landingPages);
        b.estimatedProfit += (ord.subtotal || 0) - cost;
      } else if (isRetourOrder(ord)) {
        b.retour += 1;
        b.estimatedProfit -= returnCostPerParcel;
      }
    }

    return buckets;
  }

  // Mode 2: 7d, 30d, or All (last 14 days by default for clean resolution, or 30d)
  const numDays = period === '7d' ? 7 : period === '30d' ? 30 : 14;
  const bucketMap = new Map<string, TimeSeriesPoint>();
  const orderedKeys: string[] = [];

  for (let i = numDays - 1; i >= 0; i--) {
    const dayStartMs = todayStartMs - i * 86400000;
    const dateObj = new Date(dayStartMs + 12 * 3600000); // noon Algeria
    const key = getAlgeriaDateKey(dateObj);
    const dow = getAlgeriaDayOfWeek(dateObj);
    const shortDate = formatAlgeriaDate(dateObj, { day: 'numeric', month: 'short' });
    const label = numDays <= 7 ? DAY_NAMES_AR[dow] : shortDate;
    const fullLabel = `${DAY_NAMES_AR[dow]}، ${shortDate}`;

    orderedKeys.push(key);
    bucketMap.set(key, {
      key,
      label,
      fullLabel,
      orders: 0,
      confirmed: 0,
      delivered: 0,
      retour: 0,
      revenue: 0,
      deliveredRevenue: 0,
      estimatedProfit: 0,
      isCurrent: i === 0
    });
  }

  for (const ord of scoped) {
    const key = getAlgeriaDateKey(ord.createdAt);
    const b = bucketMap.get(key);
    if (!b) continue;
    b.orders += 1;
    if (everConfirmedOrder(ord)) b.confirmed += 1;
    if (ord.status !== 'cancelled') b.revenue += ord.subtotal || 0;
    if (ord.status === 'delivered') {
      b.delivered += 1;
      b.deliveredRevenue += ord.subtotal || 0;
      const { cost } = resolveOrderCost(ord, landingPages);
      b.estimatedProfit += (ord.subtotal || 0) - cost;
    } else if (isRetourOrder(ord)) {
      b.retour += 1;
      b.estimatedProfit -= returnCostPerParcel;
    }
  }

  // Spread ad spend proportionally across days that have activity (or evenly if none)
  const activeDaysCount = orderedKeys.filter(k => (bucketMap.get(k)?.orders || 0) > 0).length;
  const perActiveDayAd =
    dailyAdSpendEstimate > 0 && activeDaysCount > 0
      ? (dailyAdSpendEstimate * numDays) / activeDaysCount
      : 0;

  return orderedKeys.map(k => {
    const b = bucketMap.get(k)!;
    if (b.orders > 0 && perActiveDayAd > 0) {
      b.estimatedProfit = Math.round(b.estimatedProfit - perActiveDayAd);
    } else {
      b.estimatedProfit = Math.round(b.estimatedProfit);
    }
    return b;
  });
}

export function buildHourlyActivity(orders: Order[]): {
  buckets: HourlyBucket[];
  peakBlockLabel: string;
  peakCount: number;
} {
  // 8 blocks of 3 hours for crisp visual readability
  const blocks: HourlyBucket[] = Array.from({ length: 8 }).map((_, i) => {
    const h = i * 3;
    return {
      hour: h,
      label: `${String(h).padStart(2, '0')}h`,
      count: 0,
      revenue: 0
    };
  });

  for (const ord of orders) {
    const ts = new Date(ord.createdAt).getTime();
    if (Number.isNaN(ts)) continue;
    const shifted = new Date(ts + ALGERIA_UTC_OFFSET_MS);
    const idx = Math.min(7, Math.floor(shifted.getUTCHours() / 3));
    blocks[idx].count += 1;
    if (ord.status !== 'cancelled') {
      blocks[idx].revenue += ord.subtotal || 0;
    }
  }

  let peak = blocks[0];
  for (const b of blocks) {
    if (b.count > peak.count) peak = b;
  }

  const endHour = (peak.hour + 3) % 24;
  const peakBlockLabel =
    peak.count > 0
      ? `${String(peak.hour).padStart(2, '0')}:00 – ${String(endHour).padStart(2, '0')}:00`
      : '—';

  return {
    buckets: blocks,
    peakBlockLabel,
    peakCount: peak.count
  };
}

export function buildWilayaAnalytics(params: {
  orders: Order[];
  landingPages: LandingPage[];
  returnCostPerParcel: number;
}): { wilayaRows: WilayaAnalyticsRow[]; regionRows: RegionAnalyticsRow[] } {
  const { orders, landingPages, returnCostPerParcel } = params;
  const byWilaya = new Map<string, { code: string; name: string; orders: Order[] }>();

  for (const ord of orders) {
    const meta = ALGERIA_WILAYAS.find(w => w.id === ord.wilayaId || w.nameAr === ord.wilayaName);
    const wId = meta?.code || ord.wilayaId || ord.wilayaName || 'unknown';
    const existing = byWilaya.get(wId);
    if (existing) {
      existing.orders.push(ord);
    } else {
      byWilaya.set(wId, {
        code: meta?.code || ord.wilayaId || '—',
        name: meta?.nameAr || ord.wilayaName || 'غير محددة',
        orders: [ord]
      });
    }
  }

  const wilayaRows: WilayaAnalyticsRow[] = Array.from(byWilaya.entries()).map(([id, entry]) => {
    const stats = computeCohortStats(entry.orders, landingPages);
    const retourLoss = stats.retourCount * returnCostPerParcel;
    const netProfit = stats.productRevenue - stats.cogs - retourLoss;
    const adAdvice: WilayaAdvice =
      stats.confirmedTotal >= 2 && stats.retourRate >= 25
        ? 'exclude'
        : stats.confirmedTotal >= 2 && stats.retourRate >= 15
          ? 'watch'
          : netProfit > 0 && stats.deliveryRate >= 65
            ? 'scale'
            : 'neutral';

    return {
      id,
      code: entry.code,
      name: entry.name,
      regionId: resolveWilayaRegion(entry.code),
      stats,
      retourLoss,
      netProfit,
      adAdvice
    };
  });

  const regionRows: RegionAnalyticsRow[] = (Object.keys(ALGERIA_REGION_META) as AlgeriaRegionId[]).map(
    regionId => {
      const meta = ALGERIA_REGION_META[regionId];
      const matching = wilayaRows.filter(w => w.regionId === regionId);
      const ordersCount = matching.reduce((s, w) => s + w.stats.total, 0);
      const confirmedTotal = matching.reduce((s, w) => s + w.stats.confirmedTotal, 0);
      const deliveredCount = matching.reduce((s, w) => s + w.stats.deliveredCount, 0);
      const retourCount = matching.reduce((s, w) => s + w.stats.retourCount, 0);
      const revenue = matching.reduce((s, w) => s + w.stats.productRevenue, 0);
      const retourLoss = matching.reduce((s, w) => s + w.retourLoss, 0);
      const netProfit = matching.reduce((s, w) => s + w.netProfit, 0);

      return {
        id: regionId,
        label: meta.label,
        shortLabel: meta.shortLabel,
        wilayaCount: matching.length,
        ordersCount,
        confirmedTotal,
        deliveredCount,
        retourCount,
        deliveryRate: confirmedTotal > 0 ? (deliveredCount / confirmedTotal) * 100 : 0,
        retourRate: confirmedTotal > 0 ? (retourCount / confirmedTotal) * 100 : 0,
        revenue,
        retourLoss,
        netProfit
      };
    }
  );

  return { wilayaRows, regionRows };
}

export function buildPageAnalytics(params: {
  orders: Order[];
  landingPages: LandingPage[];
  draftPageAdSpend: Record<string, number>;
  returnCostPerParcel: number;
}): PageAnalyticsRow[] {
  const { orders, landingPages, draftPageAdSpend, returnCostPerParcel } = params;
  const knownIds = new Set(landingPages.map(p => p.id));

  const rows: PageAnalyticsRow[] = landingPages.map(page => {
    const pageOrders = orders.filter(
      o => o.landingPageId === page.id || o.items[0]?.productId === page.id
    );
    const stats = computeCohortStats(pageOrders, landingPages);
    const pageAds = Math.max(0, Number(draftPageAdSpend[page.id]) || 0);
    const retourLoss = stats.retourCount * returnCostPerParcel;
    const netProfit = stats.productRevenue - stats.cogs - pageAds - retourLoss;
    const marginPct = stats.productRevenue > 0 ? (netProfit / stats.productRevenue) * 100 : 0;
    const roas = pageAds > 0 ? stats.productRevenue / pageAds : 0;

    return {
      id: page.id,
      title: page.title || page.slug,
      image: page.mainImage,
      isPublished: page.isPublished,
      stock: page.stock,
      stats,
      pageAds,
      retourLoss,
      netProfit,
      marginPct,
      roas
    };
  });

  const unlinkedOrders = orders.filter(o => {
    const pid = o.landingPageId || o.items[0]?.productId;
    return !pid || !knownIds.has(pid);
  });

  if (unlinkedOrders.length > 0) {
    const stats = computeCohortStats(unlinkedOrders, landingPages);
    const retourLoss = stats.retourCount * returnCostPerParcel;
    const netProfit = stats.productRevenue - stats.cogs - retourLoss;
    rows.push({
      id: '__unlinked__',
      title: 'طلبات أخرى / غير مرتبطة بصفحة',
      image: '',
      isPublished: true,
      stock: null,
      stats,
      pageAds: 0,
      retourLoss,
      netProfit,
      marginPct: stats.productRevenue > 0 ? (netProfit / stats.productRevenue) * 100 : 0,
      roas: 0
    });
  }

  return rows;
}

export function buildCallCenterAnalytics(
  orders: Order[],
  apiConfig?: StoreApiConfig | null
): CallCenterAgentRow[] {
  const metaMap = apiConfig?.orderCallCenter;
  if (!metaMap) return [];

  const buckets = new Map<string, { name: string; orders: Order[] }>();
  for (const ord of orders) {
    const meta = metaMap[ord.id];
    if (!meta) continue;
    const agentKey = meta.confirmedByAgentId || meta.assignedAgentId;
    const agentName = meta.confirmedByAgentName || meta.assignedAgentName;
    if (!agentKey && !agentName) continue;
    const key = agentKey || agentName || 'unknown';
    const existing = buckets.get(key);
    if (existing) {
      existing.orders.push(ord);
    } else {
      buckets.set(key, { name: agentName || 'موظف تأكيد', orders: [ord] });
    }
  }

  return Array.from(buckets.entries())
    .map(([agentKey, entry]) => {
      const assignedCount = entry.orders.length;
      const confirmedCount = entry.orders.filter(everConfirmedOrder).length;
      const deliveredCount = entry.orders.filter(o => o.status === 'delivered').length;
      const cancelledCount = entry.orders.filter(o => o.status === 'cancelled').length;
      const revenue = entry.orders
        .filter(o => o.status === 'delivered')
        .reduce((sum, o) => sum + (o.subtotal || 0), 0);

      return {
        agentKey,
        agentName: entry.name,
        assignedCount,
        confirmedCount,
        deliveredCount,
        cancelledCount,
        confirmationRate: assignedCount > 0 ? (confirmedCount / assignedCount) * 100 : 0,
        deliveryRate: confirmedCount > 0 ? (deliveredCount / confirmedCount) * 100 : 0,
        revenue
      };
    })
    .sort((a, b) => b.confirmedCount - a.confirmedCount);
}

export function computeRepeatCustomerRate(orders: Order[]): {
  uniqueCustomers: number;
  repeatCustomers: number;
  repeatRatePct: number;
} {
  const counts = new Map<string, number>();
  for (const ord of orders) {
    const key = normalizePhoneCanonical(ord.customerPhone || '');
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const uniqueCustomers = counts.size;
  let repeatCustomers = 0;
  for (const c of counts.values()) {
    if (c >= 2) repeatCustomers += 1;
  }
  return {
    uniqueCustomers,
    repeatCustomers,
    repeatRatePct: uniqueCustomers > 0 ? (repeatCustomers / uniqueCustomers) * 100 : 0
  };
}

export function buildPriorityActions(params: {
  stats: CohortStats;
  abandonedOrders: AbandonedOrder[];
  customerReviews: CustomerReviewSubmission[];
  lowStockCount: number;
  lowVariantCount: number;
  highRetourWilayasCount: number;
}): PriorityActionItem[] {
  const {
    stats,
    abandonedOrders,
    customerReviews,
    lowStockCount,
    lowVariantCount,
    highRetourWilayasCount
  } = params;
  const items: PriorityActionItem[] = [];

  if (stats.newCount > 0) {
    items.push({
      id: 'new_orders',
      tone: 'amber',
      title: `${stats.newCount} طلب جديد بانتظار التأكيد`,
      subtitle: 'سرعة الاتصال ترفع نسبة التأكيد بأكثر من 20%',
      actionLabel: 'فتح الطلبات',
      target: 'orders'
    });
  }

  const freshAbandoned = abandonedOrders.filter(a => a.status === 'new');
  if (freshAbandoned.length > 0) {
    const val = freshAbandoned.reduce((s, a) => s + (a.subtotal || a.total || 0), 0);
    items.push({
      id: 'abandoned',
      tone: 'blue',
      title: `${freshAbandoned.length} سلة متروكة قابلة للاسترجاع`,
      subtitle: `قيمة محتملة ${formatCompactDZD(val)}`,
      actionLabel: 'استرجاع الآن',
      target: 'abandoned'
    });
  }

  if (highRetourWilayasCount > 0) {
    items.push({
      id: 'high_retour',
      tone: 'rose',
      title: `${highRetourWilayasCount} ولاية مرتفع مرتجعها (+25%)`,
      subtitle: 'انسخ القائمة لاستبعادها من حملات الإعلانات',
      actionLabel: 'عرض الولايات',
      target: 'wilayas'
    });
  }

  if (lowStockCount > 0 || lowVariantCount > 0) {
    const totalAlerts = lowStockCount + lowVariantCount;
    items.push({
      id: 'low_stock',
      tone: 'rose',
      title: `${totalAlerts} تنبيه مخزون أو مقاسات منخفضة`,
      subtitle: 'تجنّب توقف الإعلانات بسبب نفاد الكمية',
      actionLabel: 'تزويد المخزون',
      target: 'stock'
    });
  }

  if (stats.missingCostDeliveredCount > 0) {
    items.push({
      id: 'missing_cogs',
      tone: 'amber',
      title: `${stats.missingCostDeliveredCount} طلب بدون سعر تكلفة`,
      subtitle: 'أضف سعر التكلفة لحساب صافي الربح بدقة 100%',
      actionLabel: 'تعديل الأسعار',
      target: 'pages'
    });
  }

  const pendingReviews = customerReviews.filter(r => r.status === 'pending').length;
  if (pendingReviews > 0) {
    items.push({
      id: 'pending_reviews',
      tone: 'emerald',
      title: `${pendingReviews} تقييم زبون بانتظار الاعتماد`,
      subtitle: 'نشر التقييمات يرفع معدل التحويل في صفحات الهبوط',
      actionLabel: 'مراجعة التقييمات',
      target: 'reviews'
    });
  }

  return items;
}

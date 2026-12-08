import React, { useMemo, useState } from 'react';
import {
  Star,
  CheckCircle2,
  XCircle,
  Trash2,
  Copy,
  Check,
  MessageCircle,
  Camera,
  ShieldCheck,
  MapPin,
  RefreshCw,
  Send,
  ExternalLink,
  X,
  Save,
  Sparkles,
  Link2
} from 'lucide-react';
import type {
  CustomerReviewStatus,
  CustomerReviewSubmission,
  LandingPage,
  Order,
  Store,
  StoreApiConfig
} from '../../types';
import {
  DEFAULT_WHATSAPP_REVIEW_TEMPLATE,
  buildReviewWhatsAppHref,
  buildReviewWhatsAppMessage,
  createPostDeliveryReviewLink
} from '../../services/reviewsApi';

interface Props {
  store: Store;
  orders: Order[];
  landingPages: LandingPage[];
  apiConfig: StoreApiConfig | null;
  reviews: CustomerReviewSubmission[];
  reviewInvites: Array<{ orderNumber: string; reviewUrl: string; submitted: boolean }>;
  isRefreshing: boolean;
  onRefresh: () => void;
  onModerateReview: (review: CustomerReviewSubmission, status: CustomerReviewStatus) => Promise<void>;
  onDeleteReview: (review: CustomerReviewSubmission) => Promise<void>;
  onSaveReviewSettings: (patch: {
    whatsappReviewTemplate?: string;
    reviewAutoSendWhatsApp?: boolean;
  }) => Promise<void>;
  onPreviewPage: (slug: string) => void;
  onNotify: (msg: string) => void;
}

export const ReviewsTab: React.FC<Props> = ({
  store,
  orders,
  landingPages,
  apiConfig,
  reviews,
  reviewInvites,
  isRefreshing,
  onRefresh,
  onModerateReview,
  onDeleteReview,
  onSaveReviewSettings,
  onPreviewPage,
  onNotify
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | CustomerReviewStatus>('pending');
  const [pageFilter, setPageFilter] = useState<string>('all');
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [copiedOrderNum, setCopiedOrderNum] = useState<string | null>(null);
  const [generatedLinks, setGeneratedLinks] = useState<Record<string, string>>({});
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  const [templateText, setTemplateText] = useState<string>(
    () => apiConfig?.whatsappReviewTemplate || DEFAULT_WHATSAPP_REVIEW_TEMPLATE
  );
  const [autoSendWa, setAutoSendWa] = useState<boolean>(
    () => Boolean(apiConfig?.reviewAutoSendWhatsApp)
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const stats = useMemo(() => {
    const pending = reviews.filter(r => r.status === 'pending').length;
    const approved = reviews.filter(r => r.status === 'approved').length;
    const withPhoto = reviews.filter(r => Boolean(r.photoUrl)).length;
    const avg =
      reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / reviews.length).toFixed(1)
        : '0.0';
    return { pending, approved, withPhoto, avg };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter(r => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (pageFilter !== 'all' && r.landingPageId !== pageFilter) return false;
      return true;
    });
  }, [reviews, statusFilter, pageFilter]);

  const submittedOrderSet = useMemo(() => {
    const set = new Set<string>();
    reviews.forEach(r => set.add(r.orderNumber.toUpperCase()));
    reviewInvites.forEach(i => {
      if (i.submitted) set.add(i.orderNumber.toUpperCase());
    });
    return set;
  }, [reviews, reviewInvites]);

  const inviteUrlByOrder = useMemo(() => {
    const map: Record<string, string> = { ...generatedLinks };
    reviewInvites.forEach(i => {
      if (i.reviewUrl) map[i.orderNumber.toUpperCase()] = i.reviewUrl;
    });
    return map;
  }, [reviewInvites, generatedLinks]);

  const deliveredOrdersReady = useMemo(() => {
    return orders
      .filter(
        o =>
          o.status === 'delivered' && !submittedOrderSet.has(o.orderNumber.toUpperCase())
      )
      .slice(0, 12);
  }, [orders, submittedOrderSet]);

  const ensureReviewLink = async (order: Order): Promise<string | null> => {
    const existing = inviteUrlByOrder[order.orderNumber.toUpperCase()];
    if (existing) return existing;
    setBusyOrderId(order.id);
    const lp = landingPages.find(p => p.id === order.landingPageId);
    const res = await createPostDeliveryReviewLink({ store, order, landingPage: lp });
    setBusyOrderId(null);
    if (!res.ok || !res.reviewUrl) {
      onNotify(res.message || 'تعذر توليد رابط التقييم');
      return null;
    }
    setGeneratedLinks(prev => ({
      ...prev,
      [order.orderNumber.toUpperCase()]: res.reviewUrl!
    }));
    return res.reviewUrl;
  };

  const handleCopyInviteLink = async (order: Order) => {
    const url = await ensureReviewLink(order);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedOrderNum(order.orderNumber);
      onNotify(`تم نسخ رابط تقييم الطلب #${order.orderNumber}`);
      window.setTimeout(() => {
        setCopiedOrderNum(curr => (curr === order.orderNumber ? null : curr));
      }, 2500);
    } catch {
      onNotify('تم إنشاء الرابط بنجاح: ' + url);
    }
  };

  const handleAction = async (review: CustomerReviewSubmission, nextStatus: CustomerReviewStatus) => {
    setBusyReviewId(review.id);
    await onModerateReview(review, nextStatus);
    setBusyReviewId(null);
  };

  const handleRemove = async (review: CustomerReviewSubmission) => {
    setBusyReviewId(review.id);
    await onDeleteReview(review);
    setBusyReviewId(null);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    await onSaveReviewSettings({
      whatsappReviewTemplate: templateText.trim() || DEFAULT_WHATSAPP_REVIEW_TEMPLATE,
      reviewAutoSendWhatsApp: autoSendWa
    });
    setSavingSettings(false);
  };

  const hasWhatsAppApi = Boolean(
    apiConfig?.whatsappProvider && apiConfig.whatsappProvider !== 'none'
  );

  return (
    <div className="space-y-6">
      {/* Lightbox Photo Preview */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[95] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="relative max-w-2xl w-full" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute -top-11 left-0 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxPhoto}
              alt="صورة تقييم الزبون"
              className="w-full max-h-[82vh] object-contain rounded-2xl bg-slate-900 shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
            <span>تقييمات الزبائن الموثّقة بعد التسليم</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            أرسل رابط التقييم للزبائن بعد استلام طلباتهم ووافق على التقييمات والصور لتظهر مباشرة في صفحة الهبوط.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>تحديث القائمة</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            بانتظار الموافقة
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
            {stats.pending}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            منشورة في الصفحات
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            {stats.approved}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            متوسط التقييم العام
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums flex items-center gap-1.5">
            <span>{stats.avg}</span>
            <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            تقييمات بصور حقيقية
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums flex items-center gap-1.5">
            <span>{stats.withPhoto}</span>
            <Camera className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Section 1: Incoming Customer Reviews Moderation */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'pending', label: `بانتظار الموافقة (${stats.pending})` },
                { id: 'approved', label: `المعتمدة (${stats.approved})` },
                {
                  id: 'rejected',
                  label: `المرفوضة (${reviews.filter(r => r.status === 'rejected').length})`
                },
                { id: 'all', label: `الكل (${reviews.length})` }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={pageFilter}
            onChange={e => setPageFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <option value="all">جميع المنتجات / الصفحات</option>
            {landingPages.map(lp => (
              <option key={lp.id} value={lp.id}>
                {lp.title}
              </option>
            ))}
          </select>
        </div>

        {filteredReviews.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Sparkles className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
              {statusFilter === 'pending'
                ? 'لا توجد تقييمات جديدة بانتظار المراجعة حالياً'
                : 'لا توجد تقييمات مطابقة لهذا الفلتر'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              عند إرسال رابط التقييم لأي طلب مستلم وقيام الزبون بإرسال رأيه وصورة المنتج، سيظهر هنا فوراً للموافقة والنشر.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredReviews.map(rev => {
              const isBusy = busyReviewId === rev.id;
              const matchedPage = landingPages.find(p => p.id === rev.landingPageId);
              return (
                <div
                  key={rev.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {rev.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setLightboxPhoto(rev.photoUrl!)}
                        className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
                        title="عرض صورة الزبون بالحجم الكامل"
                      >
                        <img
                          src={rev.photoUrl}
                          alt={`صورة من ${rev.customerName}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}

                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                          {rev.customerName}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" />
                          <span>مشتري موثّق #{rev.orderNumber}</span>
                        </span>
                        {rev.wilayaName && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <MapPin className="w-3 h-3" />
                            <span>{rev.wilayaName}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-0.5 text-amber-400">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < rev.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          {rev.landingPageTitle}
                        </span>
                        {matchedPage && (
                          <button
                            type="button"
                            onClick={() => onPreviewPage(matchedPage.slug)}
                            className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
                          >
                            <span>معاينة الصفحة</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                        «{rev.comment}»
                      </p>

                      <div className="text-[10px] text-slate-400 tabular-nums">
                        أُرسل بتاريخ{' '}
                        {new Date(rev.submittedAt).toLocaleString('ar-DZ', {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Moderation Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {rev.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAction(rev, 'approved')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>موافقة ونشر في الصفحة</span>
                      </button>
                    )}

                    {rev.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAction(rev, 'rejected')}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-amber-400 hover:text-amber-600 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{rev.status === 'approved' ? 'إخفاء من الصفحة' : 'رفض'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRemove(rev)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300 cursor-pointer disabled:opacity-60"
                      title="حذف نهائي"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Delivered Orders Ready for Review Invite + WhatsApp Template */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Delivered Orders Queue */}
        <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-600" />
                <span>طلبات مستلمة جاهزة لدعوة التقييم</span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                انسخ رابط التقييم التلقائي أو أرسله مباشرة للزبون عبر واتساب لجمع تقييم موثّق بصورة المنتج.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-black tabular-nums">
              {deliveredOrdersReady.length}
            </span>
          </div>

          {deliveredOrdersReady.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              لا توجد طلبات مستلمة بدون تقييم حالياً. بمجرد تحويل أي طلب إلى حالة «تم التسليم» سيظهر هنا تلقائياً.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {deliveredOrdersReady.map(ord => {
                const lp = landingPages.find(p => p.id === ord.landingPageId);
                const productTitle =
                  lp?.title || ord.items?.[0]?.title || ord.bundleLabel || 'المنتج';
                const cachedUrl = inviteUrlByOrder[ord.orderNumber.toUpperCase()];
                const isBusy = busyOrderId === ord.id;
                const waHref = cachedUrl
                  ? buildReviewWhatsAppHref(
                      ord.customerPhone,
                      buildReviewWhatsAppMessage({
                        customerName: ord.customerName,
                        storeName: store.name,
                        productName: productTitle,
                        orderNumber: ord.orderNumber,
                        reviewUrl: cachedUrl,
                        template: templateText
                      })
                    )
                  : '';

                return (
                  <div
                    key={ord.id}
                    className="p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {ord.customerName}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          #{ord.orderNumber}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                        {productTitle} · {ord.wilayaName}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleCopyInviteLink(ord)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-400 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {copiedOrderNum === ord.orderNumber ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>نسخ الرابط</span>
                          </>
                        )}
                      </button>

                      {cachedUrl ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>إرسال واتساب</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            const url = await ensureReviewLink(ord);
                            if (url) {
                              onNotify(
                                `تم توليد رابط تقييم الطلب #${ord.orderNumber} — اضغط الآن على زر واتساب للإرسال`
                              );
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>توليد رابط واتساب</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* WhatsApp Post-Delivery Review Message Settings */}
        <form
          onSubmit={handleSaveTemplate}
          className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4 self-start"
        >
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>إعداد رسالة طلب التقييم التلقائية</span>
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              يمكنك استخدام المتغيرات:{' '}
              <code className="font-mono text-[10px]">{'{customerName}'}</code>،{' '}
              <code className="font-mono text-[10px]">{'{productName}'}</code>،{' '}
              <code className="font-mono text-[10px]">{'{orderNumber}'}</code>،{' '}
              <code className="font-mono text-[10px]">{'{reviewUrl}'}</code>
            </p>
          </div>

          <textarea
            value={templateText}
            onChange={e => setTemplateText(e.target.value)}
            rows={5}
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
          />

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSendWa}
              onChange={e => setAutoSendWa(e.target.checked)}
              className="mt-0.5 rounded accent-emerald-600"
            />
            <span className="text-xs leading-relaxed">
              <strong className="block text-slate-800 dark:text-slate-100">
                إرسال رابط التقييم تلقائياً عبر WhatsApp API فور التسليم
              </strong>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {hasWhatsAppApi
                  ? 'مفعّل — سيتم إرسال الرسالة تلقائياً عند تغيير حالة الطلب إلى «تم التسليم».'
                  : 'يتطلب تفعيل مزود WhatsApp API من قسم «الدفع والربط البرمجي» (ويمكنك دائماً الإرسال يدوياً بضغطة زر).'}
              </span>
            </span>
          </label>

          <button
            type="submit"
            disabled={savingSettings}
            className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingSettings ? 'جارٍ الحفظ...' : 'حفظ إعدادات التقييمات'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

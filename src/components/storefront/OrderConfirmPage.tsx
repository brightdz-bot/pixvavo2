import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  ShieldCheck,
  MapPin,
  Package,
  Truck,
  ArrowRight,
  AlertCircle
} from 'lucide-react';
import {
  fetchOrderConfirmationDetails,
  submitCustomerOrderDecision,
  type OrderConfirmationSummary
} from '../../services/integrations';
import { formatDZD } from '../../data/wilayas';
import { ThemeToggle } from '../common/ThemeToggle';

interface Props {
  token: string;
  onReturnToStore: () => void;
}

export const OrderConfirmPage: React.FC<Props> = ({ token, onReturnToStore }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderConfirmationSummary | null>(null);
  const [submitting, setSubmitting] = useState<'confirm' | 'cancel' | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [resultNote, setResultNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      const res = await fetchOrderConfirmationDetails(token);
      if (!active) return;
      if (!res.ok || !res.order) {
        setError(res.message || 'رابط التأكيد غير صالح أو انتهت صلاحيته');
        setOrder(null);
      } else {
        setOrder(res.order);
      }
      setLoading(false);
    }
    if (token) {
      void load();
    } else {
      setError('رابط التأكيد غير مكتمل');
      setLoading(false);
    }
    return () => {
      active = false;
    };
  }, [token]);

  const handleDecision = async (decision: 'confirm' | 'cancel') => {
    if (!token || submitting) return;
    setSubmitting(decision);
    setError(null);
    const res = await submitCustomerOrderDecision(token, decision);
    setSubmitting(null);
    if (!res.ok || !res.order) {
      setError(res.message || 'تعذر تنفيذ العملية حالياً، يرجى المحاولة مجدداً');
      return;
    }
    setOrder(res.order);
    setConfirmingCancel(false);
    setResultNote(res.message || null);
  };

  const paymentLabel =
    order?.paymentMethod === 'chargily'
      ? 'البطاقة الذهبية / CIB'
      : order?.paymentMethod === 'baridimob'
      ? 'تحويل بريدي موب'
      : 'الدفع نقداً عند الاستلام';

  const deliveryLabel =
    order?.deliveryType === 'stop' ? 'الاستلام من مكتب التوصيل' : 'توصيل إلى باب المنزل';

  return (
    <div
      className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-6"
      dir="rtl"
    >
      {/* Clean Top Bar */}
      <header className="max-w-xl w-full mx-auto flex items-center justify-between gap-6 py-2">
        <span className="text-base font-bold text-slate-900 dark:text-white whitespace-nowrap truncate">
          {order?.storeName || 'تأكيد الطلبية'}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <ThemeToggle />
          <button
            type="button"
            onClick={onReturnToStore}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>المتجر</span>
          </button>
        </div>
      </header>

      <main className="w-full max-w-xl mx-auto my-6 sm:my-10">
        {loading ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600 dark:text-emerald-400" />
            <span className="text-sm font-semibold">جارٍ التحقق من تفاصيل طلبيتك...</span>
          </div>
        ) : !order ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                تعذر العثور على الطلبية
              </h1>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
                {error || 'رابط التأكيد غير صالح أو انتهت صلاحيته.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onReturnToStore}
              className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
            >
              العودة إلى واجهة المتجر
            </button>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            {/* Status Header */}
            <div className="p-6 sm:p-8 border-b border-slate-200 dark:border-slate-800 space-y-2">
              {order.status === 'confirmed' ? (
                <>
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white text-balance">
                    تم تأكيد طلبيتك #{order.orderNumber} بنجاح
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {resultNote ||
                      'وصلنا تأكيدك فوراً، وجارٍ تجهيز الطرد لشحنه إلى عنوانك في أقرب وقت.'}
                  </p>
                </>
              ) : order.status === 'cancelled' ? (
                <>
                  <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-3">
                    <XCircle className="w-6 h-6" />
                  </div>
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white text-balance">
                    تم إلغاء الطلبية #{order.orderNumber}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {resultNote ||
                      'تم تسجيل إلغاء طلبيتك وإشعار المتجر بذلك. يسعدنا خدمتك في أي وقت لاحق.'}
                  </p>
                </>
              ) : (
                <>
                  <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center mb-3">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white text-balance">
                    أكّد طلبيتك رقم #{order.orderNumber}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    مرحباً {order.customerName}، يرجى مراجعة تفاصيل طلبيتك أدناه والضغط على زر التأكيد لنباشر الشحن فوراً.
                  </p>
                </>
              )}

              {/* Clean Unboxed Metadata Line */}
              <div className="pt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>#{order.orderNumber}</span>
                <span aria-hidden="true">·</span>
                <span>{paymentLabel}</span>
                {order.isPreview && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700 dark:text-amber-400 font-semibold">
                      طلب معاينة تجريبي
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Receipt Summary (Hairline Dividers, Zero Nested Cards) */}
            <div className="p-6 sm:p-8 divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <div className="pb-4 flex items-start gap-3">
                <Package className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">المنتج المطلوب</div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {order.bundleDetails || 'طلب من المتجر'}
                  </div>
                </div>
              </div>

              <div className="py-4 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">الزبون والوجهة</div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {order.customerName}
                  </div>
                  {(order.wilayaName || order.commune) && (
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {[order.wilayaName, order.commune].filter(Boolean).join(' - ')}
                    </div>
                  )}
                </div>
              </div>

              <div className="py-4 flex items-start gap-3">
                <Truck className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">طريقة التوصيل</div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {deliveryLabel}
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between gap-4">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  المبلغ الإجمالي
                </span>
                <span className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {formatDZD(order.total)}
                </span>
              </div>
            </div>

            {/* Action Area */}
            {error && (
              <div className="mx-6 sm:mx-8 mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                {error}
              </div>
            )}

            {order.status === 'pending' && (
              <div className="px-6 sm:px-8 pb-6 sm:pb-8 space-y-3">
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void handleDecision('confirm')}
                  className="w-full min-h-[48px] py-3.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting === 'confirm' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جارٍ تأكيد الطلبية...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      <span>تأكيد الطلبية الآن</span>
                    </>
                  )}
                </button>

                {!confirmingCancel ? (
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => setConfirmingCancel(true)}
                    className="w-full min-h-[44px] py-2.5 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:border-rose-300 dark:hover:text-rose-400 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60"
                  >
                    إلغاء هذه الطلبية
                  </button>
                ) : (
                  <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 space-y-3">
                    <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                      هل أنت متأكد من إلغاء الطلبية #{order.orderNumber}؟ سيتم إشعار المتجر فوراً.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={submitting !== null}
                        onClick={() => void handleDecision('cancel')}
                        className="flex-1 min-h-[42px] py-2 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {submitting === 'cancel' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <span>نعم، إلغاء الطلبية</span>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={submitting !== null}
                        onClick={() => setConfirmingCancel(false)}
                        className="min-h-[42px] py-2 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        تراجع
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {order.status !== 'pending' && order.decidedAt && (
              <div className="px-6 sm:px-8 pb-6 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                تم تسجيل القرار بتاريخ{' '}
                {new Date(order.decidedAt).toLocaleString('ar-DZ', {
                  dateStyle: 'medium',
                  timeStyle: 'short'
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="text-center text-[11px] text-slate-500 dark:text-slate-400 py-2">
        تأكيد طلبية آمن وموثّق — {order?.storeName || 'المتجر'}
      </footer>
    </div>
  );
};

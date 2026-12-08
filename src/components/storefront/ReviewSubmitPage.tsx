import React, { useEffect, useRef, useState } from 'react';
import {
  Star,
  Camera,
  CheckCircle2,
  Loader2,
  AlertCircle,
  ArrowRight,
  Trash2,
  ShieldCheck,
  MapPin,
  Package
} from 'lucide-react';
import {
  compressCustomerReviewPhoto,
  fetchReviewInviteByToken,
  submitCustomerPhotoReview,
  type PublicReviewInvite
} from '../../services/reviewsApi';
import { ThemeToggle } from '../common/ThemeToggle';

interface Props {
  token: string;
  onReturnToStore: (slug?: string) => void;
}

const RATING_LABELS: Record<number, string> = {
  5: 'ممتاز جداً — أنصح به بقوة',
  4: 'جيد جداً — راضٍ عن المنتج',
  3: 'جيد — مقبول',
  2: 'أقل من المتوقع',
  1: 'غير راضٍ عن التجربة'
};

const QUICK_REVIEW_PHRASES = [
  'جودة ممتازة ما شاء الله',
  'مطابق للصور تماماً',
  'التوصيل كان سريعاً',
  'تغليف أنيق وتعامل راقٍ',
  'أنصح بالشراء من هذا المتجر'
];

export const ReviewSubmitPage: React.FC<Props> = ({ token, onReturnToStore }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<PublicReviewInvite | null>(null);

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [authorName, setAuthorName] = useState('');
  const [comment, setComment] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      const res = await fetchReviewInviteByToken(token);
      if (!active) return;
      if (!res.ok || !res.invite) {
        setError(res.message || 'رابط التقييم غير صالح أو انتهت صلاحيته.');
        setInvite(null);
      } else {
        setInvite(res.invite);
        setAuthorName(res.invite.customerName || '');
      }
      setLoading(false);
    }
    if (token) {
      void load();
    } else {
      setError('رابط التقييم غير مكتمل.');
      setLoading(false);
    }
    return () => {
      active = false;
    };
  }, [token]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setError(null);
    try {
      const compressed = await compressCustomerReviewPhoto(file);
      setPhotoDataUrl(compressed);
    } catch (err: any) {
      setError(err?.message || 'تعذر تجهيز الصورة، يرجى اختيار صورة أخرى.');
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAppendPhrase = (phrase: string) => {
    setComment(prev => {
      const trimmed = prev.trim();
      if (!trimmed) return phrase;
      if (trimmed.includes(phrase)) return trimmed;
      return `${trimmed}، ${phrase}`;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || submitting) return;
    if (comment.trim().length < 4) {
      setError('يرجى كتابة رأيك القصير حول المنتج قبل الإرسال.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await submitCustomerPhotoReview({
      token,
      rating,
      authorName: authorName.trim() || invite?.customerName || 'زبون موثّق',
      comment: comment.trim(),
      photoDataUrl: photoDataUrl || undefined
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.message || 'تعذر إرسال التقييم حالياً، يرجى المحاولة مجدداً.');
      return;
    }

    setSuccessMessage(
      res.message || 'شكراً لك! تم استلام تقييمك الموثّق بنجاح وسيظهر في صفحة المنتج فور مراجعته.'
    );
    setInvite(prev =>
      prev
        ? {
            ...prev,
            alreadySubmitted: true,
            submittedReview: res.review
          }
        : prev
    );
  };

  const activeStars = hoverRating || rating;

  return (
    <div
      className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-6"
      dir="rtl"
    >
      {/* Top Bar */}
      <header className="max-w-xl w-full mx-auto flex items-center justify-between gap-4 py-2">
        <span className="text-base font-extrabold text-slate-900 dark:text-white truncate">
          {invite?.storeName || 'تقييم المنتج'}
        </span>
        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => onReturnToStore(invite?.landingPageSlug || undefined)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للمتجر</span>
          </button>
        </div>
      </header>

      <main className="w-full max-w-xl mx-auto my-6 sm:my-10">
        {loading ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600 dark:text-emerald-400" />
            <span className="text-sm font-semibold">جارٍ التحقق من تفاصيل طلبك...</span>
          </div>
        ) : !invite ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                تعذر فتح رابط التقييم
              </h1>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
                {error || 'رابط التقييم غير صالح أو انتهت صلاحيته.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onReturnToStore()}
              className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
            >
              العودة إلى واجهة المتجر
            </button>
          </div>
        ) : invite.alreadySubmitted ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                شكراً لمشاركتك تقييمك!
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
                {successMessage ||
                  'تم تسجيل تقييمك الموثّق للطلب بنجاح، وسيتم عرضه على صفحة المنتج فور اعتماد المتجر.'}
              </p>
            </div>

            {invite.submittedReview && (
              <div className="text-right p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {invite.landingPageTitle}
                  </span>
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < (invite.submittedReview?.rating || 5)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {invite.submittedReview.comment}
                </p>
                {invite.submittedReview.photoUrl && (
                  <img
                    src={invite.submittedReview.photoUrl}
                    alt="صورة التقييم"
                    className="w-28 h-28 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                  />
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => onReturnToStore(invite.landingPageSlug || undefined)}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              تصفح المزيد من المنتجات
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm"
          >
            {/* Verified Product Header */}
            <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center gap-4">
              {invite.productImageUrl ? (
                <img
                  src={invite.productImageUrl}
                  alt={invite.landingPageTitle}
                  className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                  <Package className="w-7 h-7" />
                </div>
              )}
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>طلب مستلم وموثّق #{invite.orderNumber}</span>
                </div>
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                  {invite.landingPageTitle}
                </h1>
                {invite.wilayaName && (
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <MapPin className="w-3 h-3" />
                    <span>{invite.wilayaName}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {/* 1. Star Rating */}
              <div className="space-y-2.5 text-center">
                <label className="block text-sm font-extrabold text-slate-800 dark:text-slate-100">
                  كيف كانت تجربتك مع المنتج؟
                </label>
                <div className="flex items-center justify-center gap-2" dir="ltr">
                  {[1, 2, 3, 4, 5].map(starVal => {
                    const filled = starVal <= activeStars;
                    return (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setRating(starVal)}
                        onMouseEnter={() => setHoverRating(starVal)}
                        onMouseLeave={() => setHoverRating(0)}
                        aria-label={`${starVal} نجوم`}
                        className="p-1.5 rounded-xl transition-transform hover:scale-110 active:scale-95 cursor-pointer"
                      >
                        <Star
                          className={`w-9 h-9 transition-colors ${
                            filled
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-700'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  {RATING_LABELS[activeStars]}
                </div>
              </div>

              {/* 2. Display Name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  الاسم الذي سيظهر مع التقييم
                </label>
                <input
                  type="text"
                  value={authorName}
                  onChange={e => setAuthorName(e.target.value)}
                  maxLength={80}
                  placeholder="مثال: أمين ب."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* 3. Review Text + Quick Phrases */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  شاركنا رأيك الصادق حول الجودة والتوصيل
                </label>
                <textarea
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  rows={4}
                  maxLength={600}
                  required
                  placeholder="اكتب تجربتك مع المنتج هنا لمساعدة الزبائن الآخرين..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {QUICK_REVIEW_PHRASES.map(phrase => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => handleAppendPhrase(phrase)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-400 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                    >
                      + {phrase}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Optional Real Product Photo Upload */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  أضف صورة حقيقية للمنتج بعد الاستلام (اختياري)
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />

                {photoDataUrl ? (
                  <div className="relative inline-block">
                    <img
                      src={photoDataUrl}
                      alt="معاينة صورة المنتج"
                      className="w-32 h-32 object-cover rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl('')}
                      aria-label="حذف الصورة"
                      className="absolute -top-2 -left-2 w-7 h-7 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-md hover:bg-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={photoBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-5 px-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {photoBusy ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                        <span className="text-xs font-semibold">جارٍ ضغط وتجهيز الصورة...</span>
                      </>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <Camera className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold">التقط أو اختر صورة للمنتج</span>
                        <span className="text-[11px] text-slate-400">
                          الصور الحقيقية تزيد ثقة الزبائن الآخرين
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || photoBusy}
                className="w-full min-h-[48px] py-3.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-extrabold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جارٍ إرسال التقييم...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    <span>إرسال التقييم الآن</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </main>

      <footer className="text-center text-[11px] text-slate-500 dark:text-slate-400 py-2">
        تقييم موثّق للزبائن المستلمين — {invite?.storeName || 'المتجر'}
      </footer>
    </div>
  );
};

import type { CustomerReviewStatus, CustomerReviewSubmission, LandingPage, Order, Store } from '../types';
import { buildStoreBaseOrigin } from '../utils/urlRouting';
import { resizeImageToDataUrl } from './branding';
import { getMerchantAuthHeaders } from './platformApi';

export interface PublicReviewInvite {
  storeName: string;
  orderNumber: string;
  landingPageTitle: string;
  landingPageSlug?: string;
  productImageUrl?: string;
  customerName: string;
  wilayaName?: string;
  alreadySubmitted: boolean;
  submittedReview?: {
    rating: number;
    comment: string;
    photoUrl?: string;
    status: CustomerReviewStatus;
    submittedAt: string;
  };
}

export const DEFAULT_WHATSAPP_REVIEW_TEMPLATE =
  'مرحباً {customerName}، نتمنى أن يكون طلبك «{productName}» (#{orderNumber}) من {storeName} قد نال إعجابك!\nيسعدنا جداً تقييمك السريع وإضافة صورة للمنتج عبر هذا الرابط (30 ثانية فقط):\n{reviewUrl}\nشكراً لثقتك بنا!';

export function buildReviewWhatsAppMessage(params: {
  customerName: string;
  storeName: string;
  productName: string;
  orderNumber: string;
  reviewUrl: string;
  template?: string;
}): string {
  const tpl = params.template?.trim() || DEFAULT_WHATSAPP_REVIEW_TEMPLATE;
  return tpl
    .replace(/\{customerName\}/g, params.customerName || 'الزبون الكريم')
    .replace(/\{storeName\}/g, params.storeName || 'المتجر')
    .replace(/\{productName\}/g, params.productName || 'المنتج')
    .replace(/\{orderNumber\}/g, params.orderNumber || '')
    .replace(/\{reviewUrl\}/g, params.reviewUrl || '');
}

export function buildReviewWhatsAppHref(phone: string, message: string): string {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  let normalized = digits;
  if (digits.startsWith('0') && digits.length === 10) {
    normalized = `213${digits.slice(1)}`;
  } else if (digits.startsWith('00')) {
    normalized = digits.slice(2);
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export async function createPostDeliveryReviewLink(params: {
  store: Store;
  order: Order;
  landingPage?: LandingPage;
}): Promise<{ ok: boolean; reviewUrl?: string; token?: string; alreadySubmitted?: boolean; message?: string }> {
  const { store, order, landingPage } = params;
  const baseOrigin = buildStoreBaseOrigin(
    store.customDomain,
    typeof window !== 'undefined' ? window.location.origin : ''
  );
  const productTitle =
    landingPage?.title || order.items?.[0]?.title || order.bundleLabel || 'المنتج';
  const productImageUrl = landingPage?.mainImage || order.items?.[0]?.imageUrl || '';

  try {
    const authHeaders = await getMerchantAuthHeaders();
    const resp = await fetch('/api/reviews/create-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({
        storeId: store.id,
        storeName: store.name,
        orderId: order.id,
        orderNumber: order.orderNumber,
        landingPageId: order.landingPageId || landingPage?.id || '',
        landingPageTitle: productTitle,
        landingPageSlug: landingPage?.slug || '',
        productImageUrl,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        wilayaName: order.wilayaName,
        baseOrigin
      })
    });
    const data = await resp.json();
    if (!resp.ok || !data?.ok) {
      return { ok: false, message: data?.message || 'تعذر إنشاء رابط التقييم حالياً' };
    }
    return {
      ok: true,
      reviewUrl: data.reviewUrl,
      token: data.token,
      alreadySubmitted: Boolean(data.alreadySubmitted)
    };
  } catch {
    return { ok: false, message: 'تعذر الاتصال بالخادم لإنشاء رابط التقييم' };
  }
}

export async function fetchReviewInviteByToken(
  token: string
): Promise<{ ok: boolean; invite?: PublicReviewInvite; message?: string }> {
  try {
    const resp = await fetch(`/api/reviews/invite?token=${encodeURIComponent(token)}`);
    const data = await resp.json();
    if (!resp.ok || !data?.ok || !data.invite) {
      return { ok: false, message: data?.message || 'رابط التقييم غير صالح أو منتهي الصلاحية' };
    }
    return { ok: true, invite: data.invite as PublicReviewInvite };
  } catch {
    return { ok: false, message: 'تعذر تحميل تفاصيل التقييم حالياً' };
  }
}

export async function submitCustomerPhotoReview(input: {
  token: string;
  rating: number;
  authorName: string;
  comment: string;
  photoDataUrl?: string;
}): Promise<{ ok: boolean; message?: string; review?: PublicReviewInvite['submittedReview'] }> {
  try {
    const resp = await fetch('/api/reviews/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    const data = await resp.json();
    if (!resp.ok || !data?.ok) {
      return { ok: false, message: data?.message || 'تعذر إرسال التقييم حالياً' };
    }
    return { ok: true, message: data.message, review: data.review };
  } catch {
    return { ok: false, message: 'تعذر الاتصال بالخادم، يرجى المحاولة مجدداً' };
  }
}

export async function fetchStoreCustomerReviews(storeId: string): Promise<{
  ok: boolean;
  reviews: CustomerReviewSubmission[];
  invites: Array<{ orderNumber: string; reviewUrl: string; submitted: boolean }>;
}> {
  try {
    const authHeaders = await getMerchantAuthHeaders();
    const resp = await fetch(`/api/reviews/list?storeId=${encodeURIComponent(storeId)}`, {
      headers: authHeaders
    });
    const data = await resp.json();
    if (!resp.ok || !data?.ok) {
      return { ok: false, reviews: [], invites: [] };
    }
    return {
      ok: true,
      reviews: Array.isArray(data.reviews) ? data.reviews : [],
      invites: Array.isArray(data.invites) ? data.invites : []
    };
  } catch {
    return { ok: false, reviews: [], invites: [] };
  }
}

export async function moderateStoreCustomerReview(
  storeId: string,
  reviewId: string,
  status: CustomerReviewStatus
): Promise<{ ok: boolean; review?: CustomerReviewSubmission; message?: string }> {
  try {
    const authHeaders = await getMerchantAuthHeaders();
    const resp = await fetch('/api/reviews/moderate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ storeId, reviewId, status })
    });
    const data = await resp.json();
    if (!resp.ok || !data?.ok) {
      return { ok: false, message: data?.message || 'تعذر تحديث حالة التقييم' };
    }
    return { ok: true, review: data.review };
  } catch {
    return { ok: false, message: 'تعذر الاتصال بالخادم' };
  }
}

export async function deleteStoreCustomerReview(
  storeId: string,
  reviewId: string
): Promise<{ ok: boolean }> {
  try {
    const authHeaders = await getMerchantAuthHeaders();
    const resp = await fetch(
      `/api/reviews/${encodeURIComponent(reviewId)}?storeId=${encodeURIComponent(storeId)}`,
      { method: 'DELETE', headers: authHeaders }
    );
    const data = await resp.json();
    return { ok: Boolean(resp.ok && data?.ok) };
  } catch {
    return { ok: false };
  }
}

export async function compressCustomerReviewPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP)');
  }
  const compressed = await resizeImageToDataUrl(file, 880, false);
  if (compressed.length > 680_000) {
    // Re-compress slightly smaller if original photo had high entropy
    return resizeImageToDataUrl(file, 640, false);
  }
  return compressed;
}

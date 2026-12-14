import type { Express, Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  deriveSigningSecret,
  readSupabasePlatformSetting,
  resolvePublicOriginFromRequest,
  verifyMerchantAccess,
  writeSupabasePlatformSetting
} from './storeAuth.ts';

export type ReviewModerationStatus = 'pending' | 'approved' | 'rejected';

export interface ReviewInviteRecord {
  key: string; // `${storeId}:${orderNumber}`
  storeId: string;
  storeName: string;
  orderId: string;
  orderNumber: string;
  landingPageId: string;
  landingPageTitle: string;
  landingPageSlug?: string;
  productImageUrl?: string;
  customerName: string;
  customerPhone?: string;
  wilayaName?: string;
  token: string;
  reviewUrl: string;
  createdAt: string;
  submittedReviewId?: string;
}

export interface StoredCustomerReview {
  id: string;
  inviteKey: string;
  storeId: string;
  storeName: string;
  landingPageId: string;
  landingPageTitle: string;
  landingPageSlug?: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone?: string;
  wilayaName?: string;
  rating: number;
  comment: string;
  photoUrl?: string;
  status: ReviewModerationStatus;
  submittedAt: string;
  reviewedAt?: string;
}

interface PersistedReviewsFile {
  __v: 1;
  invites: Record<string, ReviewInviteRecord>;
  reviews: Record<string, StoredCustomerReview>;
}

const REVIEWS_FILE_PATH = process.env.VERCEL
  ? '/tmp/.brightdz-customer-reviews.json'
  : path.resolve(process.cwd(), '.brightdz-customer-reviews.json');

const REVIEWS_SETTING_KEY = 'customer_reviews_state';

const REVIEW_SIGNING_SECRET = deriveSigningSecret(
  'customer_review',
  'REVIEW_TOKEN_SECRET',
  'ORDER_CONFIRM_SECRET',
  'SESSION_SECRET'
);

const MAX_PHOTO_DATA_URL_LEN = 700_000; // ~500KB binary base64 cap

function loadReviewsStore(): PersistedReviewsFile {
  try {
    if (fs.existsSync(REVIEWS_FILE_PATH)) {
      const parsed = JSON.parse(
        fs.readFileSync(REVIEWS_FILE_PATH, 'utf8')
      ) as Partial<PersistedReviewsFile>;
      return {
        __v: 1,
        invites: parsed?.invites && typeof parsed.invites === 'object' ? parsed.invites : {},
        reviews: parsed?.reviews && typeof parsed.reviews === 'object' ? parsed.reviews : {}
      };
    }
  } catch {
    // non-fatal
  }
  return { __v: 1, invites: {}, reviews: {} };
}

const reviewsStore: PersistedReviewsFile = loadReviewsStore();

let reviewsHydrated = false;
let reviewsHydrationPromise: Promise<void> | null = null;

async function ensureReviewsHydrated(): Promise<void> {
  if (reviewsHydrated) return;
  if (!reviewsHydrationPromise) {
    reviewsHydrationPromise = (async () => {
      try {
        const remote = await readSupabasePlatformSetting<Partial<PersistedReviewsFile>>(
          REVIEWS_SETTING_KEY
        );
        if (remote && typeof remote === 'object') {
          if (remote.invites && typeof remote.invites === 'object') {
            reviewsStore.invites = { ...remote.invites, ...reviewsStore.invites };
          }
          if (remote.reviews && typeof remote.reviews === 'object') {
            reviewsStore.reviews = { ...remote.reviews, ...reviewsStore.reviews };
          }
        }
      } catch {
        // non-fatal
      } finally {
        reviewsHydrated = true;
        reviewsHydrationPromise = null;
      }
    })();
  }
  await reviewsHydrationPromise;
}

async function persistReviewsStore(): Promise<boolean> {
  try {
    // Keep most recent 2000 invites to avoid unbounded growth
    const inviteEntries = Object.entries(reviewsStore.invites);
    if (inviteEntries.length > 2000) {
      inviteEntries
        .sort(
          (a, b) =>
            new Date(b[1].createdAt || 0).getTime() - new Date(a[1].createdAt || 0).getTime()
        )
        .slice(2000)
        .forEach(([k]) => {
          delete reviewsStore.invites[k];
        });
    }
    fs.writeFileSync(REVIEWS_FILE_PATH, JSON.stringify(reviewsStore, null, 2), 'utf8');
  } catch {
    // non-fatal on read-only serverless filesystems
  }
  return writeSupabasePlatformSetting(REVIEWS_SETTING_KEY, reviewsStore);
}

function makeInviteKey(storeId: string, orderNumber: string): string {
  return `${storeId.trim()}:${orderNumber.trim().toUpperCase()}`;
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface SignedReviewTokenPayload {
  s: string; // storeId
  o: string; // orderNumber
  exp: number;
}

export function createReviewToken(storeId: string, orderNumber: string, ttlDays = 90): string {
  const payload: SignedReviewTokenPayload = {
    s: storeId.trim(),
    o: orderNumber.trim().toUpperCase(),
    exp: Date.now() + ttlDays * 24 * 60 * 60 * 1000
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', REVIEW_SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyReviewToken(
  rawToken: string
): { storeId: string; orderNumber: string } | null {
  const token = String(rawToken || '').trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const body = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', REVIEW_SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as SignedReviewTokenPayload;
    if (!parsed || !parsed.s || !parsed.o || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Date.now()) return null;
    return { storeId: parsed.s, orderNumber: parsed.o };
  } catch {
    return null;
  }
}

function isValidReviewPhoto(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > MAX_PHOTO_DATA_URL_LEN) return undefined;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function mountCustomerReviewRoutes(app: Express) {
  app.use('/api/reviews', async (_req, _res, next) => {
    await ensureReviewsHydrated();
    next();
  });

  // 1. Merchant generates (or retrieves) a signed post-delivery review invite link
  app.post('/api/reviews/create-link', async (req: Request, res: Response) => {
    const body = req.body || {};
    const storeId = String(body.storeId || '').trim();
    const orderNumber = String(body.orderNumber || '').trim().toUpperCase();
    if (!storeId || !orderNumber) {
      res.status(400).json({ ok: false, message: 'بيانات الطلب غير مكتملة' });
      return;
    }

    const auth = await verifyMerchantAccess(req, storeId, { allowStaff: true });
    if (!auth.ok) {
      res.status(auth.status).json({ ok: false, code: auth.code, message: auth.message });
      return;
    }

    const key = makeInviteKey(storeId, orderNumber);
    const existing = reviewsStore.invites[key];
    const origin = resolvePublicOriginFromRequest(req, String(body.baseOrigin || '').trim());
    const token = existing?.token || createReviewToken(storeId, orderNumber);
    const reviewUrl = `${origin}/review?token=${encodeURIComponent(token)}`;

    const record: ReviewInviteRecord = {
      key,
      storeId,
      storeName: String(body.storeName || existing?.storeName || 'المتجر').trim().slice(0, 120),
      orderId: String(body.orderId || existing?.orderId || orderNumber).trim().slice(0, 120),
      orderNumber,
      landingPageId: String(body.landingPageId || existing?.landingPageId || '')
        .trim()
        .slice(0, 120),
      landingPageTitle: String(body.landingPageTitle || existing?.landingPageTitle || 'المنتج')
        .trim()
        .slice(0, 180),
      landingPageSlug: String(body.landingPageSlug || existing?.landingPageSlug || '')
        .trim()
        .slice(0, 140),
      productImageUrl: String(body.productImageUrl || existing?.productImageUrl || '')
        .trim()
        .slice(0, 600),
      customerName: String(body.customerName || existing?.customerName || 'الزبون الكريم')
        .trim()
        .slice(0, 120),
      customerPhone: String(body.customerPhone || existing?.customerPhone || '')
        .trim()
        .slice(0, 32),
      wilayaName: String(body.wilayaName || existing?.wilayaName || '').trim().slice(0, 80),
      token,
      reviewUrl,
      createdAt: existing?.createdAt || new Date().toISOString(),
      submittedReviewId: existing?.submittedReviewId
    };

    reviewsStore.invites[key] = record;
    await persistReviewsStore();

    res.json({
      ok: true,
      token,
      reviewUrl,
      alreadySubmitted: Boolean(record.submittedReviewId)
    });
  });

  // 2. Public endpoint: Customer opens their review link and loads verified order/product info
  app.get('/api/reviews/invite', (req: Request, res: Response) => {
    const token = String(req.query.token || '').trim();
    const verified = verifyReviewToken(token);
    if (!verified) {
      res.status(400).json({ ok: false, message: 'رابط التقييم غير صالح أو انتهت صلاحيته.' });
      return;
    }

    const key = makeInviteKey(verified.storeId, verified.orderNumber);
    const invite = reviewsStore.invites[key];
    if (!invite) {
      res.status(404).json({ ok: false, message: 'لم يتم العثور على سجل هذا الطلب.' });
      return;
    }

    const existingReview = invite.submittedReviewId
      ? reviewsStore.reviews[invite.submittedReviewId]
      : undefined;

    res.json({
      ok: true,
      invite: {
        storeName: invite.storeName,
        orderNumber: invite.orderNumber,
        landingPageTitle: invite.landingPageTitle,
        landingPageSlug: invite.landingPageSlug,
        productImageUrl: invite.productImageUrl,
        customerName: invite.customerName,
        wilayaName: invite.wilayaName,
        alreadySubmitted: Boolean(existingReview),
        submittedReview: existingReview
          ? {
              rating: existingReview.rating,
              comment: existingReview.comment,
              photoUrl: existingReview.photoUrl,
              status: existingReview.status,
              submittedAt: existingReview.submittedAt
            }
          : undefined
      }
    });
  });

  // 3. Public endpoint: Customer submits verified rating, comment, and optional product photo
  app.post('/api/reviews/submit', async (req: Request, res: Response) => {
    const body = req.body || {};
    const token = String(body.token || '').trim();
    const verified = verifyReviewToken(token);
    if (!verified) {
      res.status(400).json({ ok: false, message: 'رابط التقييم غير صالح أو انتهت صلاحيته.' });
      return;
    }

    const key = makeInviteKey(verified.storeId, verified.orderNumber);
    const invite = reviewsStore.invites[key];
    if (!invite) {
      res.status(404).json({ ok: false, message: 'لم يتم العثور على دعوة التقييم لهذا الطلب.' });
      return;
    }

    if (invite.submittedReviewId && reviewsStore.reviews[invite.submittedReviewId]) {
      res.status(409).json({
        ok: false,
        message: 'لقد قمت بإرسال تقييمك لهذا الطلب مسبقاً. شكراً لمشاركتك!'
      });
      return;
    }

    const ratingNum = Math.round(Number(body.rating));
    if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      res.status(400).json({ ok: false, message: 'يرجى اختيار تقييم من 1 إلى 5 نجوم.' });
      return;
    }

    const comment = String(body.comment || '').trim().slice(0, 600);
    if (comment.length < 4) {
      res.status(400).json({ ok: false, message: 'يرجى كتابة تعليق قصير يصف تجربتك مع المنتج.' });
      return;
    }

    const authorName =
      String(body.authorName || invite.customerName || 'زبون موثّق').trim().slice(0, 80) ||
      'زبون موثّق';

    const rawPhoto = typeof body.photoDataUrl === 'string' ? body.photoDataUrl.trim() : '';
    let photoUrl: string | undefined;
    if (rawPhoto) {
      photoUrl = isValidReviewPhoto(rawPhoto);
      if (!photoUrl) {
        res.status(400).json({
          ok: false,
          message: 'صيغة الصورة غير مدعومة أو حجمها كبير جداً. يرجى اختيار صورة أصغر (JPG/PNG/WebP).'
        });
        return;
      }
    }

    const id = `crev_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const review: StoredCustomerReview = {
      id,
      inviteKey: key,
      storeId: invite.storeId,
      storeName: invite.storeName,
      landingPageId: invite.landingPageId,
      landingPageTitle: invite.landingPageTitle,
      landingPageSlug: invite.landingPageSlug,
      orderId: invite.orderId,
      orderNumber: invite.orderNumber,
      customerName: authorName,
      customerPhone: invite.customerPhone,
      wilayaName: invite.wilayaName,
      rating: ratingNum,
      comment,
      photoUrl,
      status: 'pending',
      submittedAt: new Date().toISOString()
    };

    reviewsStore.reviews[id] = review;
    invite.submittedReviewId = id;
    reviewsStore.invites[key] = invite;
    await persistReviewsStore();

    res.json({
      ok: true,
      review: {
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        photoUrl: review.photoUrl,
        status: review.status,
        submittedAt: review.submittedAt
      },
      message: 'شكراً لك! تم استلام تقييمك الموثّق بنجاح وسيظهر في صفحة المنتج فور مراجعته.'
    });
  });

  // 4. Merchant endpoint: List all submitted customer reviews for a store
  app.get('/api/reviews/list', async (req: Request, res: Response) => {
    const storeId = String(req.query.storeId || '').trim();
    if (!storeId) {
      res.status(400).json({ ok: false, message: 'Missing storeId' });
      return;
    }

    const auth = await verifyMerchantAccess(req, storeId, { allowStaff: true });
    if (!auth.ok) {
      res.status(auth.status).json({ ok: false, code: auth.code, message: auth.message });
      return;
    }

    const reviews = Object.values(reviewsStore.reviews)
      .filter(r => r.storeId === storeId)
      .sort(
        (a, b) =>
          new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime()
      );

    const invitedOrderNumbers = Object.values(reviewsStore.invites)
      .filter(i => i.storeId === storeId)
      .map(i => ({
        orderNumber: i.orderNumber,
        reviewUrl: i.reviewUrl,
        submitted: Boolean(i.submittedReviewId)
      }));

    res.json({ ok: true, reviews, invites: invitedOrderNumbers });
  });

  // 5. Merchant endpoint: Approve or reject a submitted customer review
  app.post('/api/reviews/moderate', async (req: Request, res: Response) => {
    const body = req.body || {};
    const storeId = String(body.storeId || '').trim();
    const reviewId = String(body.reviewId || '').trim();
    const status = String(body.status || '').trim() as ReviewModerationStatus;

    if (!storeId || !reviewId || !['pending', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ ok: false, message: 'معطيات المراجعة غير صالحة' });
      return;
    }

    const auth = await verifyMerchantAccess(req, storeId, { allowStaff: true });
    if (!auth.ok) {
      res.status(auth.status).json({ ok: false, code: auth.code, message: auth.message });
      return;
    }

    const existing = reviewsStore.reviews[reviewId];
    if (!existing || existing.storeId !== storeId) {
      res.status(404).json({ ok: false, message: 'التقييم غير موجود' });
      return;
    }

    existing.status = status;
    existing.reviewedAt = new Date().toISOString();
    reviewsStore.reviews[reviewId] = existing;
    await persistReviewsStore();

    res.json({ ok: true, review: existing });
  });

  // 6. Merchant endpoint: Permanently delete a review submission
  app.delete('/api/reviews/:reviewId', async (req: Request, res: Response) => {
    const reviewId = String(req.params.reviewId || '').trim();
    const storeId = String(req.query.storeId || '').trim();
    const existing = reviewsStore.reviews[reviewId];
    const targetStoreId = storeId || existing?.storeId || '';
    if (!targetStoreId) {
      res.status(404).json({ ok: false, message: 'التقييم غير موجود' });
      return;
    }

    const auth = await verifyMerchantAccess(req, targetStoreId, { allowStaff: true });
    if (!auth.ok) {
      res.status(auth.status).json({ ok: false, code: auth.code, message: auth.message });
      return;
    }

    if (!existing || (storeId && existing.storeId !== storeId)) {
      res.status(404).json({ ok: false, message: 'التقييم غير موجود' });
      return;
    }

    const invite = reviewsStore.invites[existing.inviteKey];
    if (invite && invite.submittedReviewId === reviewId) {
      delete invite.submittedReviewId;
    }
    delete reviewsStore.reviews[reviewId];
    await persistReviewsStore();

    res.json({ ok: true });
  });
}

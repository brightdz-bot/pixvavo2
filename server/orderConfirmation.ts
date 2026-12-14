import express from 'express';
import type { Express, Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { ServerStoreApiConfig } from './apiApp.ts';
import {
  dispatchMerchantAlert,
  isSafeExternalWebhookUrl,
  normalizePhoneE164,
  normalizeWhatsAppDigits,
  type StoreWhatsAppDispatcher
} from './merchantAlerts.ts';
import {
  deriveSigningSecret,
  readSupabasePlatformSetting,
  resolvePublicOriginFromRequest,
  verifyMerchantAccess,
  writeSupabasePlatformSetting
} from './storeAuth.ts';

export type CustomerConfirmStatus = 'pending' | 'confirmed' | 'cancelled';
export type CustomerConfirmChannel = 'web_link' | 'whatsapp_button';

export interface OrderConfirmationRecord {
  storeId: string;
  storeName: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  wilayaName: string;
  commune: string;
  deliveryType: 'home' | 'stop';
  bundleDetails: string;
  total: number;
  paymentMethod: 'cod' | 'chargily' | 'baridimob';
  status: CustomerConfirmStatus;
  channel?: CustomerConfirmChannel;
  token: string;
  confirmUrl: string;
  isPreview?: boolean;
  createdAt: string;
  decidedAt?: string;
}

interface PersistedConfirmationsStore {
  __v: 1;
  records: Record<string, OrderConfirmationRecord>;
}

const CONFIRMATIONS_FILE_PATH = process.env.VERCEL
  ? '/tmp/.brightdz-order-confirmations.json'
  : path.resolve(process.cwd(), '.brightdz-order-confirmations.json');

const CONFIRMATIONS_SETTING_KEY = 'order_confirmations_state';

const CONFIRM_SIGNING_SECRET = deriveSigningSecret(
  'order_confirm',
  'ORDER_CONFIRM_SECRET',
  'SESSION_SECRET'
);

const DEFAULT_VERIFY_TOKEN = (process.env.META_WHATSAPP_VERIFY_TOKEN || '').trim();

function loadConfirmationsStore(): Record<string, OrderConfirmationRecord> {
  try {
    if (fs.existsSync(CONFIRMATIONS_FILE_PATH)) {
      const parsed = JSON.parse(
        fs.readFileSync(CONFIRMATIONS_FILE_PATH, 'utf8')
      ) as Partial<PersistedConfirmationsStore>;
      if (parsed?.records && typeof parsed.records === 'object') {
        return parsed.records;
      }
    }
  } catch {
    // non-fatal
  }
  return {};
}

const confirmationRecords: Record<string, OrderConfirmationRecord> = loadConfirmationsStore();

let confirmationsHydrated = false;
let confirmationsHydrationPromise: Promise<void> | null = null;

async function ensureConfirmationsHydrated(): Promise<void> {
  if (confirmationsHydrated) return;
  if (!confirmationsHydrationPromise) {
    confirmationsHydrationPromise = (async () => {
      try {
        const remote = await readSupabasePlatformSetting<Partial<PersistedConfirmationsStore>>(
          CONFIRMATIONS_SETTING_KEY
        );
        if (remote?.records && typeof remote.records === 'object') {
          Object.entries(remote.records).forEach(([k, v]) => {
            if (!confirmationRecords[k] && v) {
              confirmationRecords[k] = v;
            }
          });
        }
      } catch {
        // non-fatal
      } finally {
        confirmationsHydrated = true;
        confirmationsHydrationPromise = null;
      }
    })();
  }
  await confirmationsHydrationPromise;
}

async function persistConfirmationsStore(): Promise<boolean> {
  // Keep most recent 1500 confirmation records to avoid unbounded growth
  const entries = Object.entries(confirmationRecords);
  if (entries.length > 1500) {
    entries
      .sort(
        (a, b) =>
          new Date(b[1].createdAt || 0).getTime() - new Date(a[1].createdAt || 0).getTime()
      )
      .slice(1500)
      .forEach(([k]) => {
        delete confirmationRecords[k];
      });
  }
  const payload: PersistedConfirmationsStore = { __v: 1, records: confirmationRecords };
  try {
    fs.writeFileSync(CONFIRMATIONS_FILE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // non-fatal on read-only serverless filesystems
  }
  return writeSupabasePlatformSetting(CONFIRMATIONS_SETTING_KEY, payload);
}

function makeRecordKey(storeId: string, orderNumber: string): string {
  return `${storeId.trim()}:${orderNumber.trim().toUpperCase()}`;
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface SignedConfirmTokenPayload {
  s: string; // storeId
  o: string; // orderNumber
  exp: number;
}

export function createOrderConfirmationToken(
  storeId: string,
  orderNumber: string,
  ttlDays = 14
): string {
  const payload: SignedConfirmTokenPayload = {
    s: storeId.trim(),
    o: orderNumber.trim().toUpperCase(),
    exp: Date.now() + ttlDays * 24 * 60 * 60 * 1000
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', CONFIRM_SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyOrderConfirmationToken(
  rawToken: string
): { storeId: string; orderNumber: string } | null {
  const token = String(rawToken || '').trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const body = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', CONFIRM_SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as SignedConfirmTokenPayload;
    if (!parsed || !parsed.s || !parsed.o || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Date.now()) return null;
    return { storeId: parsed.s, orderNumber: parsed.o };
  } catch {
    return null;
  }
}

export function resolvePublicAppOrigin(reqOrigin?: string): string {
  const raw = String(reqOrigin || process.env.APP_URL || 'http://localhost:3000').trim();
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return `${u.protocol}//${u.host}`;
    }
  } catch {
    // fallback
  }
  return 'http://localhost:3000';
}

export async function createOrUpdateConfirmationRecord(input: {
  storeId: string;
  storeName?: string;
  orderNumber: string;
  customerName?: string;
  customerPhone?: string;
  wilayaName?: string;
  commune?: string;
  deliveryType?: 'home' | 'stop';
  bundleDetails?: string;
  total?: number;
  paymentMethod?: 'cod' | 'chargily' | 'baridimob';
  baseOrigin?: string;
  isPreview?: boolean;
}): Promise<OrderConfirmationRecord> {
  await ensureConfirmationsHydrated();
  const storeId = String(input.storeId || '').trim();
  const orderNumber = String(input.orderNumber || '').trim().toUpperCase();
  const key = makeRecordKey(storeId, orderNumber);
  const existing = confirmationRecords[key];
  const origin = resolvePublicAppOrigin(input.baseOrigin);
  const token = existing?.token || createOrderConfirmationToken(storeId, orderNumber);
  const confirmUrl = `${origin}/confirm-order?token=${encodeURIComponent(token)}`;

  const record: OrderConfirmationRecord = {
    storeId,
    storeName: String(input.storeName || existing?.storeName || 'المتجر').trim().slice(0, 120),
    orderNumber,
    customerName: String(input.customerName || existing?.customerName || 'الزبون الكريم')
      .trim()
      .slice(0, 120),
    customerPhone: String(input.customerPhone || existing?.customerPhone || '').trim().slice(0, 30),
    wilayaName: String(input.wilayaName || existing?.wilayaName || '').trim().slice(0, 80),
    commune: String(input.commune || existing?.commune || '').trim().slice(0, 80),
    deliveryType: input.deliveryType === 'stop' ? 'stop' : existing?.deliveryType || 'home',
    bundleDetails: String(input.bundleDetails || existing?.bundleDetails || '').trim().slice(0, 240),
    total: Math.max(0, Math.round(Number(input.total ?? existing?.total ?? 0))),
    paymentMethod:
      input.paymentMethod === 'chargily' || input.paymentMethod === 'baridimob'
        ? input.paymentMethod
        : existing?.paymentMethod || 'cod',
    status: existing?.status || 'pending',
    channel: existing?.channel,
    token,
    confirmUrl,
    isPreview: Boolean(input.isPreview ?? existing?.isPreview),
    createdAt: existing?.createdAt || new Date().toISOString(),
    decidedAt: existing?.decidedAt
  };

  confirmationRecords[key] = record;
  await persistConfirmationsStore();
  return record;
}

export function getConfirmationRecordByToken(rawToken: string): OrderConfirmationRecord | null {
  const verified = verifyOrderConfirmationToken(rawToken);
  if (!verified) return null;
  const key = makeRecordKey(verified.storeId, verified.orderNumber);
  return confirmationRecords[key] || null;
}

export function getStoreConfirmationLedger(
  storeId: string
): Record<
  string,
  {
    orderNumber: string;
    status: CustomerConfirmStatus;
    channel?: CustomerConfirmChannel;
    decidedAt?: string;
    confirmUrl: string;
  }
> {
  const out: Record<
    string,
    {
      orderNumber: string;
      status: CustomerConfirmStatus;
      channel?: CustomerConfirmChannel;
      decidedAt?: string;
      confirmUrl: string;
    }
  > = {};
  const cleanStore = storeId.trim();
  for (const rec of Object.values(confirmationRecords)) {
    if (rec.storeId !== cleanStore || rec.isPreview) continue;
    out[rec.orderNumber.toUpperCase()] = {
      orderNumber: rec.orderNumber,
      status: rec.status,
      channel: rec.channel,
      decidedAt: rec.decidedAt,
      confirmUrl: rec.confirmUrl
    };
  }
  return out;
}

async function syncOrderStatusToSupabase(
  storeId: string,
  orderNumber: string,
  nextStatus: 'confirmed' | 'cancelled'
): Promise<void> {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim();
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!url || !key || !uuidRe.test(storeId)) return;

  const headers: Record<string, string> = {
    apikey: key,
    ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };

  try {
    // Prefer atomic update_order_status RPC (restores both general & variant stock on cancel and records status_history)
    const lookupRes = await fetch(
      `${url}/rest/v1/orders?store_id=eq.${encodeURIComponent(storeId)}&order_number=eq.${encodeURIComponent(orderNumber)}&select=id&limit=1`,
      { method: 'GET', headers }
    );
    if (lookupRes.ok) {
      const rows = (await lookupRes.json().catch(() => null)) as Array<{ id?: string }> | null;
      const orderId = rows?.[0]?.id;
      if (orderId && uuidRe.test(orderId)) {
        const rpcRes = await fetch(`${url}/rest/v1/rpc/update_order_status`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            p_order_id: orderId,
            p_new_status: nextStatus,
            p_note:
              nextStatus === 'confirmed'
                ? 'تم تأكيد الطلب من طرف الزبون عبر رابط التأكيد'
                : 'تم إلغاء الطلب من طرف الزبون عبر رابط التأكيد',
            p_tracking_code: null
          })
        });
        if (rpcRes.ok) return;
      }
    }

    // Fallback PATCH when the latest SQL migration hasn't been executed yet
    await fetch(
      `${url}/rest/v1/orders?store_id=eq.${encodeURIComponent(storeId)}&order_number=eq.${encodeURIComponent(orderNumber)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          status: nextStatus,
          updated_at: new Date().toISOString()
        })
      }
    );
  } catch {
    // non-fatal
  }
}

export async function sendCustomerConfirmationSms(
  cfg: ServerStoreApiConfig,
  customerPhone: string,
  message: string
): Promise<{ ok: boolean; message: string }> {
  const to = normalizePhoneE164(customerPhone);
  if (!to || to.length < 10) {
    return { ok: false, message: 'رقم هاتف الزبون غير صالح للرسائل القصيرة' };
  }

  const provider = cfg.smsProvider || 'twilio';

  try {
    if (provider === 'twilio') {
      const sid = (cfg.smsAccountSid || '').trim();
      const auth = (cfg.smsAuthToken || '').trim();
      const from = (cfg.smsFromNumber || '').trim();
      if (!sid || !auth || !from) {
        return { ok: false, message: 'إعدادات Twilio SMS غير مكتملة' };
      }
      const basic = Buffer.from(`${sid}:${auth}`, 'utf8').toString('base64');
      const form = new URLSearchParams({ To: to, From: from, Body: message });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basic}`,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: form.toString()
        }
      );
      return { ok: res.ok, message: res.ok ? 'تم إرسال SMS التأكيد للزبون' : `Twilio HTTP ${res.status}` };
    }

    if (provider === 'vonage') {
      const apiKey = (cfg.smsAccountSid || '').trim();
      const apiSecret = (cfg.smsAuthToken || '').trim();
      const from = (cfg.smsFromNumber || 'BrightDZ').trim().slice(0, 11);
      if (!apiKey || !apiSecret) {
        return { ok: false, message: 'إعدادات Vonage SMS غير مكتملة' };
      }
      const res = await fetch('https://rest.nexmo.com/sms/json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: apiKey,
          api_secret: apiSecret,
          to: to.replace(/^\+/, ''),
          from,
          text: message,
          type: 'unicode'
        })
      });
      const json = (await res.json().catch(() => null)) as any;
      const ok = res.ok && json?.messages?.[0]?.status === '0';
      return { ok, message: ok ? 'تم إرسال SMS التأكيد للزبون' : 'تعذر إرسال Vonage SMS' };
    }

    if (provider === 'webhook') {
      const url = (cfg.smsWebhookUrl || '').trim();
      if (!url || !isSafeExternalWebhookUrl(url)) {
        return { ok: false, message: 'رابط بوابة SMS المخصصة غير صالح' };
      }
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if ((cfg.smsAuthToken || '').trim()) {
        headers.Authorization = `Bearer ${(cfg.smsAuthToken || '').trim()}`;
      }
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to,
          phone: to,
          from: (cfg.smsFromNumber || '').trim() || undefined,
          message,
          text: message,
          event: 'customer_order_confirmation'
        })
      });
      return { ok: res.ok, message: res.ok ? 'تم إرسال SMS التأكيد للزبون' : `Webhook HTTP ${res.status}` };
    }
  } catch {
    return { ok: false, message: 'تعذر الاتصال ببوابة SMS' };
  }

  return { ok: false, message: 'مزود SMS غير مدعوم' };
}

export interface OrderConfirmationDependencies {
  getConfig: (storeId: string) => Promise<ServerStoreApiConfig | undefined>;
  getAllConfigs: () => ServerStoreApiConfig[];
  dispatchWhatsApp: StoreWhatsAppDispatcher;
}

export async function processCustomerOrderDecision(
  params: {
    storeId: string;
    orderNumber: string;
    decision: 'confirm' | 'cancel';
    channel: CustomerConfirmChannel;
  },
  deps: OrderConfirmationDependencies
): Promise<{
  ok: boolean;
  alreadyDecided?: boolean;
  record?: OrderConfirmationRecord;
  alertsSent?: number;
  message: string;
}> {
  const key = makeRecordKey(params.storeId, params.orderNumber);
  const record = confirmationRecords[key];
  if (!record) {
    return { ok: false, message: 'لم يتم العثور على هذه الطلبية أو انتهت صلاحية الرابط' };
  }

  const nextStatus: CustomerConfirmStatus =
    params.decision === 'confirm' ? 'confirmed' : 'cancelled';

  if (record.status === nextStatus) {
    return {
      ok: true,
      alreadyDecided: true,
      record,
      alertsSent: 0,
      message:
        nextStatus === 'confirmed'
          ? 'تم تأكيد هذه الطلبية مسبقاً بنجاح'
          : 'تم إلغاء هذه الطلبية مسبقاً'
    };
  }

  record.status = nextStatus;
  record.channel = params.channel;
  record.decidedAt = new Date().toISOString();
  await persistConfirmationsStore();

  // Persist status change to Supabase orders table when connected (skip synthetic preview orders)
  if (!record.isPreview) {
    await syncOrderStatusToSupabase(record.storeId, record.orderNumber, nextStatus);
  }

  let alertsSent = 0;
  const cfg = await deps.getConfig(record.storeId);
  if (cfg) {
    const alertResult = await dispatchMerchantAlert(
      cfg,
      {
        storeId: record.storeId,
        storeName: record.storeName,
        eventType: nextStatus === 'confirmed' ? 'customer_confirmed' : 'customer_cancelled',
        dedupeKey: `${record.storeId}:cust_${nextStatus}:${record.orderNumber}`,
        orderNumber: record.orderNumber,
        customerName: record.customerName,
        customerPhone: record.customerPhone,
        wilayaName: record.wilayaName,
        commune: record.commune,
        deliveryType: record.deliveryType,
        bundleDetails: record.bundleDetails,
        total: record.total,
        paymentMethod: record.paymentMethod,
        confirmChannel: params.channel
      },
      deps.dispatchWhatsApp
    );
    alertsSent = (alertResult.channels || []).reduce((sum, r) => sum + (r.sent || 0), 0);

    // When confirmed/cancelled inside WhatsApp itself, send an instant polite acknowledgement back to customer
    if (
      params.channel === 'whatsapp_button' &&
      cfg.whatsappProvider === 'meta_cloud' &&
      record.customerPhone
    ) {
      const ackMsg =
        nextStatus === 'confirmed'
          ? `شكراً لك ${record.customerName}، تم تأكيد طلبيتك رقم #${record.orderNumber} بنجاح من متجر ${record.storeName}. جارٍ تجهيزها للشحن الآن.`
          : `تم تسجيل إلغاء طلبيتك رقم #${record.orderNumber} من متجر ${record.storeName} بناءً على طلبك. يسعدنا خدمتك في أي وقت.`;
      void deps
        .dispatchWhatsApp(cfg, {
          phone: record.customerPhone,
          message: ackMsg,
          orderNumber: record.orderNumber,
          customerName: record.customerName,
          status: nextStatus,
          total: record.total
        })
        .catch(() => {});
    }
  }

  return {
    ok: true,
    alreadyDecided: false,
    record,
    alertsSent,
    message:
      nextStatus === 'confirmed'
        ? 'تم تأكيد طلبيتك بنجاح وإشعار المتجر فوراً'
        : 'تم إلغاء الطلبية وإشعار المتجر بذلك'
  };
}

function findLatestPendingOrderByPhone(
  phoneDigits: string,
  phoneNumberId?: string,
  allConfigs: ServerStoreApiConfig[] = []
): OrderConfirmationRecord | null {
  const cleanTarget = normalizeWhatsAppDigits(phoneDigits);
  if (!cleanTarget) return null;

  const matchingStoreIds = phoneNumberId
    ? new Set(
        allConfigs
          .filter(c => (c.whatsappPhoneNumberId || '').trim() === phoneNumberId.trim())
          .map(c => c.storeId)
      )
    : null;

  const candidates = Object.values(confirmationRecords)
    .filter(rec => {
      if (rec.status !== 'pending') return false;
      if (matchingStoreIds && matchingStoreIds.size > 0 && !matchingStoreIds.has(rec.storeId)) {
        return false;
      }
      const recDigits = normalizeWhatsAppDigits(rec.customerPhone);
      return recDigits === cleanTarget || recDigits.endsWith(cleanTarget.slice(-9));
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return candidates[0] || null;
}

function parseButtonDecisionId(
  rawId: string
): { decision: 'confirm' | 'cancel'; storeId: string; orderNumber: string } | null {
  const trimmed = String(rawId || '').trim();
  const match = /^(confirm|cancel):([^:]+):(.+)$/i.exec(trimmed);
  if (!match) return null;
  return {
    decision: match[1].toLowerCase() === 'confirm' ? 'confirm' : 'cancel',
    storeId: match[2].trim(),
    orderNumber: match[3].trim().toUpperCase()
  };
}

function detectNaturalTextDecision(text: string): 'confirm' | 'cancel' | null {
  const normalized = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ة]/g, 'ه');
  if (!normalized || normalized.length > 40) return null;
  if (
    normalized === '1' ||
    normalized === 'نعم' ||
    normalized === 'تاكيد' ||
    normalized === 'مؤكد' ||
    normalized === 'اكد' ||
    normalized === 'تاكيد الطلبيه' ||
    normalized === 'ok' ||
    normalized === 'yes' ||
    normalized === 'oui' ||
    normalized === 'confirm' ||
    normalized === 'confirmer'
  ) {
    return 'confirm';
  }
  if (
    normalized === '2' ||
    normalized === 'لا' ||
    normalized === 'الغاء' ||
    normalized === 'الغاء الطلبيه' ||
    normalized === 'cancel' ||
    normalized === 'annuler' ||
    normalized === 'non'
  ) {
    return 'cancel';
  }
  return null;
}

/**
 * Mount Meta WhatsApp Cloud API Webhook BEFORE express.json() so X-Hub-Signature-256
 * HMAC verification runs over exact unmodified request bytes.
 */
export function mountWhatsAppRawWebhookRoute(
  app: Express,
  deps: OrderConfirmationDependencies
) {
  // 1. Meta Webhook Verification Handshake (GET)
  app.get('/api/whatsapp/webhook', (req: Request, res: Response) => {
    const mode = String(req.query['hub.mode'] || '').trim();
    const token = String(req.query['hub.verify_token'] || '').trim();
    const challenge = String(req.query['hub.challenge'] || '').trim();

    if (mode !== 'subscribe' || !token || !challenge) {
      res.status(403).send('Forbidden');
      return;
    }

    const validTokens = new Set<string>();
    if (DEFAULT_VERIFY_TOKEN) validTokens.add(DEFAULT_VERIFY_TOKEN);
    const envToken = (process.env.META_WHATSAPP_VERIFY_TOKEN || '').trim();
    if (envToken) validTokens.add(envToken);
    for (const cfg of deps.getAllConfigs()) {
      const storeToken = String(cfg.whatsappWebhookVerifyToken || '').trim();
      if (storeToken) validTokens.add(storeToken);
    }
    const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
    if (!isProd && validTokens.size === 0) {
      validTokens.add('brightdz_wa_confirm_verify');
    }

    let matched = false;
    for (const candidate of validTokens) {
      if (safeEqualStrings(token, candidate)) {
        matched = true;
        break;
      }
    }

    if (!matched) {
      res.status(403).send('Invalid verify token');
      return;
    }

    res.status(200).type('text/plain').send(challenge);
  });

  // 2. Meta Incoming Interactive Button & Message Replies (POST)
  app.post(
    '/api/whatsapp/webhook',
    express.raw({ type: 'application/json', limit: '512kb' }),
    async (req: Request, res: Response) => {
      await ensureConfirmationsHydrated();
      const rawBuf = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(
            typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}),
            'utf8'
          );

      let payload: any;
      try {
        payload = JSON.parse(rawBuf.toString('utf8'));
      } catch {
        res.status(400).json({ ok: false, message: 'Invalid JSON payload' });
        return;
      }

      const allConfigs = deps.getAllConfigs();
      const firstPhoneNumberId = String(
        payload?.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id || ''
      ).trim();

      // Verify X-Hub-Signature-256 (mandatory in production)
      const matchingCfg = firstPhoneNumberId
        ? allConfigs.find(c => (c.whatsappPhoneNumberId || '').trim() === firstPhoneNumberId)
        : undefined;
      const appSecret =
        String(matchingCfg?.whatsappAppSecret || '').trim() ||
        (process.env.META_WHATSAPP_APP_SECRET || '').trim();
      const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

      if (!appSecret) {
        if (isProd) {
          res.status(403).json({
            ok: false,
            message: 'Meta WhatsApp App Secret is not configured for webhook verification'
          });
          return;
        }
      } else {
        const sigHeader = String(req.headers['x-hub-signature-256'] || '').trim();
        const expected =
          'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBuf).digest('hex');
        if (!sigHeader || !safeEqualStrings(sigHeader, expected)) {
          res.status(403).json({ ok: false, message: 'Invalid Meta webhook signature' });
          return;
        }
      }

      const entries = Array.isArray(payload?.entry) ? payload.entry : [];
      for (const entry of entries) {
        const changes = Array.isArray(entry?.changes) ? entry.changes : [];
        for (const change of changes) {
          const val = change?.value || {};
          const metaPhoneId = String(val?.metadata?.phone_number_id || '').trim();
          const messages = Array.isArray(val?.messages) ? val.messages : [];

          for (const msg of messages) {
            const fromPhone = String(msg?.from || '').trim();
            const buttonReplyId = String(
              msg?.interactive?.button_reply?.id || msg?.button?.payload || ''
            ).trim();
            const textBody = String(
              msg?.text?.body ||
                msg?.interactive?.button_reply?.title ||
                msg?.button?.text ||
                ''
            ).trim();

            const parsedButton = buttonReplyId ? parseButtonDecisionId(buttonReplyId) : null;
            if (parsedButton) {
              await processCustomerOrderDecision(
                {
                  storeId: parsedButton.storeId,
                  orderNumber: parsedButton.orderNumber,
                  decision: parsedButton.decision,
                  channel: 'whatsapp_button'
                },
                deps
              );
              continue;
            }

            const textDecision = detectNaturalTextDecision(textBody);
            if (textDecision && fromPhone) {
              const latestOrder = findLatestPendingOrderByPhone(fromPhone, metaPhoneId, allConfigs);
              if (latestOrder) {
                await processCustomerOrderDecision(
                  {
                    storeId: latestOrder.storeId,
                    orderNumber: latestOrder.orderNumber,
                    decision: textDecision,
                    channel: 'whatsapp_button'
                  },
                  deps
                );
              }
            }
          }
        }
      }

      res.status(200).json({ ok: true, received: true });
    }
  );
}

/**
 * Mount JSON routes for customer confirmation page, merchant confirmation sync,
 * and live confirmation preview testing.
 */
export function mountOrderConfirmationRoutes(
  app: Express,
  deps: OrderConfirmationDependencies
) {
  // Public: Read order receipt details for a signed confirmation token
  app.get('/api/orders/confirmation-details', async (req: Request, res: Response) => {
    await ensureConfirmationsHydrated();
    const token = String(req.query?.token || '').trim();
    if (!token) {
      res.status(400).json({ ok: false, message: 'رمز التأكيد مفقود' });
      return;
    }
    const record = getConfirmationRecordByToken(token);
    if (!record) {
      res.status(404).json({
        ok: false,
        message: 'رابط التأكيد غير صالح أو انتهت صلاحيته. يرجى التواصل مع المتجر.'
      });
      return;
    }
    res.json({
      ok: true,
      order: {
        orderNumber: record.orderNumber,
        storeName: record.storeName,
        customerName: record.customerName,
        wilayaName: record.wilayaName,
        commune: record.commune,
        deliveryType: record.deliveryType,
        bundleDetails: record.bundleDetails,
        total: record.total,
        paymentMethod: record.paymentMethod,
        status: record.status,
        channel: record.channel,
        createdAt: record.createdAt,
        decidedAt: record.decidedAt,
        isPreview: Boolean(record.isPreview)
      }
    });
  });

  // Public: Submit customer confirm or cancel decision
  app.post('/api/orders/confirm', async (req: Request, res: Response) => {
    await ensureConfirmationsHydrated();
    const token = String(req.body?.token || '').trim();
    const rawDecision = String(req.body?.decision || '').trim().toLowerCase();
    const decision =
      rawDecision === 'confirm' ? 'confirm' : rawDecision === 'cancel' ? 'cancel' : null;

    if (!token || !decision) {
      res.status(400).json({ ok: false, message: 'بيانات التأكيد غير مكتملة' });
      return;
    }

    const verified = verifyOrderConfirmationToken(token);
    if (!verified) {
      res.status(403).json({
        ok: false,
        message: 'رابط التأكيد غير صالح أو انتهت صلاحيته'
      });
      return;
    }

    const result = await processCustomerOrderDecision(
      {
        storeId: verified.storeId,
        orderNumber: verified.orderNumber,
        decision,
        channel: 'web_link'
      },
      deps
    );

    if (!result.ok || !result.record) {
      res.status(404).json({ ok: false, message: result.message });
      return;
    }

    res.json({
      ok: true,
      alreadyDecided: result.alreadyDecided,
      alertsSent: result.alertsSent,
      message: result.message,
      order: {
        orderNumber: result.record.orderNumber,
        storeName: result.record.storeName,
        customerName: result.record.customerName,
        wilayaName: result.record.wilayaName,
        commune: result.record.commune,
        deliveryType: result.record.deliveryType,
        bundleDetails: result.record.bundleDetails,
        total: result.record.total,
        paymentMethod: result.record.paymentMethod,
        status: result.record.status,
        channel: result.record.channel,
        decidedAt: result.record.decidedAt,
        isPreview: Boolean(result.record.isPreview)
      }
    });
  });

  // Merchant: Fetch all self-confirmed / self-cancelled order statuses for a store
  app.get('/api/orders/confirmations', async (req: Request, res: Response) => {
    const storeId = String(req.query?.storeId || '').trim();
    if (!storeId) {
      res.status(400).json({ ok: false, message: 'Missing storeId' });
      return;
    }
    const auth = await verifyMerchantAccess(req, storeId, { allowStaff: true });
    if (!auth.ok) {
      res.status(auth.status).json({ ok: false, code: auth.code, message: auth.message });
      return;
    }
    await ensureConfirmationsHydrated();
    res.json({
      ok: true,
      confirmations: getStoreConfirmationLedger(storeId)
    });
  });

  // Merchant: Generate a real signed preview confirmation link to test the full loop live
  app.post('/api/orders/confirmation-preview', async (req: Request, res: Response) => {
    const storeId = String(req.body?.storeId || '').trim();
    if (!storeId) {
      res.status(400).json({ ok: false, message: 'Missing storeId' });
      return;
    }
    const auth = await verifyMerchantAccess(req, storeId, { allowStaff: true });
    if (!auth.ok) {
      res.status(auth.status).json({ ok: false, code: auth.code, message: auth.message });
      return;
    }
    await ensureConfirmationsHydrated();
    const orderNumber = `TEST-${Math.floor(1000 + Math.random() * 9000)}`;
    const record = await createOrUpdateConfirmationRecord({
      storeId,
      storeName: String(req.body?.storeName || 'متجرك التجريبي'),
      orderNumber,
      customerName: 'أحمد بن علي (تجربة)',
      customerPhone: '0550123456',
      wilayaName: 'الجزائر العاصمة',
      commune: 'باب الزوار',
      deliveryType: 'home',
      bundleDetails: 'منتج تجريبي (الكمية: 1)',
      total: 3900,
      paymentMethod: 'cod',
      baseOrigin: resolvePublicOriginFromRequest(req, String(req.body?.baseOrigin || '').trim()),
      isPreview: true
    });

    res.json({
      ok: true,
      orderNumber: record.orderNumber,
      confirmUrl: record.confirmUrl
    });
  });
}

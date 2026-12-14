import type { Request } from 'express';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SignedSessionSummary {
  kind: 'owner' | 'staff';
  sub: string;
  email: string;
  name: string;
  storeId?: string;
  role?: 'order_confirmer' | 'catalog_manager';
}

export type SignedSessionVerifier = (rawAuthHeader?: string) => SignedSessionSummary | null;

let registeredSignedSessionVerifier: SignedSessionVerifier | null = null;

export function registerSignedSessionVerifier(verifier: SignedSessionVerifier): void {
  registeredSignedSessionVerifier = verifier;
}

export function cleanEnvValue(raw?: string): string {
  return String(raw || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();
}

export function isSupabaseConfiguredOnServer(): boolean {
  const url = cleanEnvValue(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL);
  const key = cleanEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_ANON_KEY
  );
  return Boolean(url && key && url.startsWith('http') && url !== 'https://your-project.supabase.co');
}

export function getSupabaseAdminCredentials(): {
  url: string;
  key: string;
  headers: Record<string, string>;
} | null {
  const url = cleanEnvValue(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
  const key = cleanEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  )
    .replace(/^Bearer\s+/i, '')
    .replace(/\s+/g, '');

  if (!url || !key) return null;
  return {
    url,
    key,
    headers: {
      apikey: key,
      ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
      'Content-Type': 'application/json',
      Accept: 'application/json'
    }
  };
}

/**
 * Derives a process-consistent cryptographic signing secret.
 * 1. Uses the first non-empty explicit environment variable if provided.
 * 2. Otherwise deterministically derives a domain-separated key via HMAC-SHA256
 *    from server-only secrets (SUPABASE_SERVICE_ROLE_KEY / PLATFORM_OWNER_PASSWORD)
 *    so Vercel serverless cold starts never invalidate tokens across instances.
 * 3. Only falls back to an ephemeral random secret in pure local dev without server secrets.
 */
export function deriveSigningSecret(purpose: string, ...explicitEnvNames: string[]): string {
  for (const name of explicitEnvNames) {
    const val = cleanEnvValue(process.env[name]);
    if (val) return val;
  }

  const fallbackSeed =
    cleanEnvValue(process.env.SESSION_SECRET) ||
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY) ||
    cleanEnvValue(process.env.SUPABASE_SECRET_KEY) ||
    cleanEnvValue(process.env.PLATFORM_OWNER_PASSWORD);

  if (fallbackSeed) {
    return crypto
      .createHmac('sha256', fallbackSeed)
      .update(`brightdz:signing-secret:v1:${purpose}`)
      .digest('hex');
  }

  return crypto.randomBytes(32).toString('hex');
}

export function resolvePublicOriginFromRequest(req?: Request, explicitOrigin?: string): string {
  const candidates: string[] = [];
  if (explicitOrigin) candidates.push(explicitOrigin);
  if (process.env.APP_URL) candidates.push(process.env.APP_URL);
  if (process.env.VERCEL_URL) {
    const rawVercel = cleanEnvValue(process.env.VERCEL_URL);
    if (rawVercel) {
      candidates.push(/^https?:\/\//i.test(rawVercel) ? rawVercel : `https://${rawVercel}`);
    }
  }
  if (req) {
    const originHeader = String(req.headers.origin || '').trim();
    if (originHeader) candidates.push(originHeader);
    const forwardedHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim();
    const host = forwardedHost || String(req.headers.host || '').trim();
    if (host) {
      const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      const proto =
        forwardedProto === 'https' || forwardedProto === 'http'
          ? forwardedProto
          : process.env.VERCEL
          ? 'https'
          : req.protocol || 'http';
      candidates.push(`${proto}://${host}`);
    }
  }

  for (const raw of candidates) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // try next candidate
    }
  }

  return 'http://localhost:3000';
}

export function isSafeGoogleAppsScriptUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'script.google.com' || host === 'script.googleusercontent.com';
  } catch {
    return false;
  }
}

export function isPrivateOrBlockedIp(ipRaw: string): boolean {
  const ip = String(ipRaw || '').trim().toLowerCase();
  if (!ip) return true;

  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmark
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    if (ip.startsWith('ff')) return true; // Multicast
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrBlockedIp(mapped);
    }
    return false;
  }

  return true;
}

export async function isSafePublicHttpUrl(rawUrl: string): Promise<{ ok: boolean; parsed?: URL; reason?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, reason: 'Malformed URL' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Unsupported protocol' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return { ok: false, reason: 'Blocked host' };
  }

  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      return { ok: false, reason: 'Blocked IP' };
    }
    return { ok: true, parsed };
  }

  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      return { ok: false, reason: 'Host resolution failed' };
    }
    for (const rec of records) {
      if (isPrivateOrBlockedIp(rec.address)) {
        return { ok: false, reason: 'Blocked resolved IP' };
      }
    }
  } catch {
    return { ok: false, reason: 'Host resolution failed' };
  }

  return { ok: true, parsed };
}

export async function readSupabasePlatformSetting<T = any>(key: string): Promise<T | null> {
  const creds = getSupabaseAdminCredentials();
  if (!creds) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `${creds.url}/rest/v1/platform_settings?key=eq.${encodeURIComponent(key)}&select=value&limit=1`,
      {
        method: 'GET',
        headers: creds.headers,
        signal: controller.signal
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const rows = (await res.json().catch(() => null)) as Array<{ value?: T }> | null;
    if (Array.isArray(rows) && rows[0] && rows[0].value !== undefined) {
      return rows[0].value;
    }
    return null;
  } catch {
    return null;
  }
}

export async function writeSupabasePlatformSetting(key: string, value: unknown): Promise<boolean> {
  const creds = getSupabaseAdminCredentials();
  if (!creds) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${creds.url}/rest/v1/platform_settings?on_conflict=key`, {
      method: 'POST',
      headers: {
        ...creds.headers,
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        key,
        value,
        updated_at: new Date().toISOString()
      }),
      signal: controller.signal
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export type MerchantAuthResult =
  | {
      ok: true;
      actor: 'supabase_owner' | 'platform_owner' | 'staff' | 'local_demo';
      userId?: string;
      staffRole?: 'order_confirmer' | 'catalog_manager';
      supabaseUrl?: string;
      serviceRoleKey?: string;
      restHeaders?: Record<string, string>;
      usesServiceKey?: boolean;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
    };

export async function verifyMerchantAccess(
  req: Request,
  storeId: string,
  options?: {
    allowStaff?: boolean;
    allowedStaffRoles?: Array<'order_confirmer' | 'catalog_manager'>;
    requireStoreId?: boolean;
  }
): Promise<MerchantAuthResult> {
  const cleanStoreId = String(storeId || '').trim();
  const requireStoreId = options?.requireStoreId !== false;
  if (requireStoreId && !cleanStoreId) {
    return { ok: false, status: 400, code: 'missing_store_id', message: 'معرّف المتجر مفقود' };
  }

  const rawAuthHeader = String(req.headers.authorization || '').trim();

  // 1. Check signed Platform Owner or Store Staff HMAC bearer token first
  if (rawAuthHeader && registeredSignedSessionVerifier) {
    const signedSession = registeredSignedSessionVerifier(rawAuthHeader);
    if (signedSession) {
      if (signedSession.kind === 'owner') {
        return { ok: true, actor: 'platform_owner', userId: signedSession.sub };
      }
      if (signedSession.kind === 'staff') {
        if (!options?.allowStaff) {
          return {
            ok: false,
            status: 403,
            code: 'staff_forbidden',
            message: 'هذا الإجراء متاح لمالك المتجر فقط'
          };
        }
        if (cleanStoreId && signedSession.storeId && signedSession.storeId !== cleanStoreId) {
          return {
            ok: false,
            status: 403,
            code: 'wrong_store',
            message: 'غير مصرح لك بالوصول إلى بيانات متجر آخر'
          };
        }
        if (
          options?.allowedStaffRoles &&
          signedSession.role &&
          !options.allowedStaffRoles.includes(signedSession.role)
        ) {
          return {
            ok: false,
            status: 403,
            code: 'role_forbidden',
            message: 'ليس لديك صلاحية تنفيذ هذا الإجراء ضمن دورك الوظيفي'
          };
        }
        return {
          ok: true,
          actor: 'staff',
          userId: signedSession.sub,
          staffRole: signedSession.role
        };
      }
    }
  }

  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const hasSupabase = isSupabaseConfiguredOnServer();
  const isUuidStore = UUID_RE.test(cleanStoreId);

  // 2. Local demo mode fallback ONLY in non-production environments without Supabase and non-UUID stores
  if (!hasSupabase && !isProd && !isUuidStore) {
    return { ok: true, actor: 'local_demo' };
  }

  // 3. Require Bearer token (Supabase JWT) in production, Vercel, or whenever Supabase is configured
  const accessToken = rawAuthHeader.toLowerCase().startsWith('bearer ')
    ? rawAuthHeader.slice(7).trim()
    : '';
  if (!accessToken) {
    return {
      ok: false,
      status: 401,
      code: 'unauthorized',
      message: 'يرجى تسجيل الدخول كمالك المتجر أولاً'
    };
  }

  const supabaseUrl = cleanEnvValue(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
  const serviceRoleKey = cleanEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  )
    .replace(/^Bearer\s+/i, '')
    .replace(/\s+/g, '');
  const anonKey = cleanEnvValue(
    process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  );

  if (!supabaseUrl || (!serviceRoleKey && !anonKey)) {
    return {
      ok: false,
      status: 401,
      code: 'unauthorized',
      message: 'جلسة المصادقة غير صالحة أو إعدادات المصادقة غير مكتملة'
    };
  }

  try {
    const userHeaders: Record<string, string> = {
      apikey: anonKey || serviceRoleKey,
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json'
    };

    const userCtrl = new AbortController();
    const userTimer = setTimeout(() => userCtrl.abort(), 6000);
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: userHeaders,
      signal: userCtrl.signal
    });
    clearTimeout(userTimer);
    const userJson = (await userRes.json().catch(() => null)) as any;
    const userId = String(userJson?.id || '').trim();
    if (!userRes.ok || !userId) {
      return {
        ok: false,
        status: 401,
        code: 'invalid_session',
        message: 'انتهت جلسة تسجيل الدخول، يرجى تحديث الصفحة وإعادة الدخول'
      };
    }

    const srHeaders: Record<string, string> | null = serviceRoleKey
      ? {
          apikey: serviceRoleKey,
          ...(serviceRoleKey.startsWith('eyJ') ? { Authorization: `Bearer ${serviceRoleKey}` } : {}),
          Accept: 'application/json'
        }
      : null;

    let usesServiceKey = Boolean(srHeaders);
    let activeHeaders: Record<string, string> = srHeaders || userHeaders;

    if (cleanStoreId && isUuidStore) {
      let storeRes = await fetch(
        `${supabaseUrl}/rest/v1/stores?id=eq.${encodeURIComponent(cleanStoreId)}&owner_id=eq.${encodeURIComponent(userId)}&select=id&limit=1`,
        { method: 'GET', headers: activeHeaders }
      );
      if (!storeRes.ok && usesServiceKey) {
        usesServiceKey = false;
        activeHeaders = userHeaders;
        storeRes = await fetch(
          `${supabaseUrl}/rest/v1/stores?id=eq.${encodeURIComponent(cleanStoreId)}&owner_id=eq.${encodeURIComponent(userId)}&select=id&limit=1`,
          { method: 'GET', headers: userHeaders }
        );
      }
      const storeRows = (await storeRes.json().catch(() => [])) as any[];
      const ownsStore = storeRes.ok && Array.isArray(storeRows) && storeRows.length > 0;

      if (!ownsStore) {
        const profileRes = await fetch(
          `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,role,store_id&limit=1`,
          { method: 'GET', headers: activeHeaders }
        );
        const profileRows = (await profileRes.json().catch(() => [])) as any[];
        const profileRow = profileRes.ok && Array.isArray(profileRows) ? profileRows[0] : null;
        const isProfileOwnerOrAdmin =
          Boolean(profileRow) &&
          (profileRow.role === 'admin' ||
            String(profileRow.store_id || '').toLowerCase() === cleanStoreId.toLowerCase());

        if (!isProfileOwnerOrAdmin) {
          return {
            ok: false,
            status: 403,
            code: 'forbidden',
            message: 'غير مصرح لك بتنفيذ هذا الإجراء على هذا المتجر'
          };
        }
      }
    }

    return {
      ok: true,
      actor: 'supabase_owner',
      userId,
      supabaseUrl,
      serviceRoleKey,
      restHeaders: activeHeaders,
      usesServiceKey
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 500,
      code: 'verify_failed',
      message: `تعذر التحقق من الصلاحيات: ${err?.message || 'خطأ شبكة'}`
    };
  }
}

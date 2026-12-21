import type { Request, Response, NextFunction } from 'express';

export const CANONICAL_PRODUCTION_ORIGIN = 'https://brightdz.vercel.app';

export const PERMISSIONS_POLICY_VALUE =
  'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()';

export const HSTS_VALUE = 'max-age=63072000; includeSubDomains; preload';

const VERCEL_PREVIEW_ORIGIN_RE = /^https:\/\/brightdz(?:-[a-z0-9-]+)?\.vercel\.app$/i;
const LOCAL_DEV_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

function isPreviewIframeHost(hostHeader: string): boolean {
  const host = hostHeader.toLowerCase();
  if (!host) return false;
  return (
    host.includes('.run.app') ||
    host.includes('localhost') ||
    host.includes('127.0.0.1') ||
    host.includes('0.0.0.0')
  );
}

export function buildContentSecurityPolicy(options: {
  isProd: boolean;
  enforceFrameAncestors: boolean;
}): string {
  const { isProd, enforceFrameAncestors } = options;

  const scriptSrc = isProd
    ? "script-src 'self' https://connect.facebook.net https://analytics.tiktok.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://connect.facebook.net https://analytics.tiktok.com";

  const directives: string[] = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    ...(enforceFrameAncestors ? ["frame-ancestors 'self'"] : []),
    "form-action 'self' https://pay.chargily.net https://script.google.com https://script.googleusercontent.com",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://connect.facebook.net https://*.facebook.net https://www.facebook.com https://*.facebook.com https://graph.facebook.com https://*.run.app https://*.on.aws https://analytics.tiktok.com https://business-api.tiktok.com https://script.google.com https://script.googleusercontent.com https://fonts.googleapis.com https://fonts.gstatic.com" +
      (isProd ? '' : ' ws://localhost:* ws://127.0.0.1:*'),
    "frame-src 'self' https://pay.chargily.net https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com https://www.tiktok.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    ...(isProd ? ['upgrade-insecure-requests'] : [])
  ];

  return directives.join('; ');
}

function getConfiguredAllowedOrigins(): Set<string> {
  const allowed = new Set<string>([CANONICAL_PRODUCTION_ORIGIN]);
  const rawList = String(process.env.ALLOWED_ORIGINS || '').trim();
  if (rawList) {
    for (const entry of rawList.split(',')) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          allowed.add(parsed.origin.toLowerCase());
        }
      } catch {
        // Ignore malformed entries
      }
    }
  }
  const appUrl = String(process.env.APP_URL || '').trim();
  if (appUrl) {
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        allowed.add(parsed.origin.toLowerCase());
      }
    } catch {
      // Ignore malformed APP_URL
    }
  }
  const vercelUrl = String(process.env.VERCEL_URL || '').trim();
  if (vercelUrl) {
    try {
      const withProto = /^https?:\/\//i.test(vercelUrl) ? vercelUrl : `https://${vercelUrl}`;
      const parsed = new URL(withProto);
      allowed.add(parsed.origin.toLowerCase());
    } catch {
      // Ignore malformed VERCEL_URL
    }
  }
  return allowed;
}

export function isAllowedCorsOrigin(originHeader: string, req: Request): boolean {
  let parsed: URL;
  try {
    parsed = new URL(originHeader);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }

  const normalizedOrigin = parsed.origin.toLowerCase();
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

  // 1. Same-host match (supports custom merchant domains hosted on Bright DZ)
  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim();
  const reqHost = (forwardedHost || String(req.headers.host || '')).trim().toLowerCase();
  if (reqHost && parsed.host.toLowerCase() === reqHost) {
    return true;
  }

  // 2. Canonical origin + explicitly configured ALLOWED_ORIGINS / APP_URL
  if (getConfiguredAllowedOrigins().has(normalizedOrigin)) {
    return true;
  }

  // 3. Project Vercel preview deployments
  if (VERCEL_PREVIEW_ORIGIN_RE.test(normalizedOrigin)) {
    return true;
  }

  // 4. Local development origins only outside production
  if (!isProd && LOCAL_DEV_ORIGIN_RE.test(normalizedOrigin)) {
    return true;
  }

  return false;
}

export function createSecurityHeadersMiddleware(options?: { isProd?: boolean }) {
  const isProd =
    options?.isProd ?? (process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL));

  return (req: Request, res: Response, next: NextFunction) => {
    res.removeHeader('X-Powered-By');

    const forwardedHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim();
    const host = forwardedHost || String(req.headers.host || '');
    const isPreview = !isProd || (!process.env.VERCEL && isPreviewIframeHost(host));
    const enforceFrameAncestors = !isPreview;

    const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
    if (isProd || proto === 'https' || req.secure) {
      res.setHeader('Strict-Transport-Security', HSTS_VALUE);
    }

    res.setHeader(
      'Content-Security-Policy',
      buildContentSecurityPolicy({ isProd, enforceFrameAncestors })
    );

    if (enforceFrameAncestors) {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY_VALUE);
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

    next();
  };
}

export function createStrictCorsMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const rawOrigin = String(req.headers.origin || '').trim();

    // Never emit wildcard CORS on API responses
    res.removeHeader('Access-Control-Allow-Origin');

    if (!rawOrigin) {
      // Same-origin navigations and server-to-server webhooks (Chargily, Meta WhatsApp)
      next();
      return;
    }

    res.vary('Origin');

    if (isAllowedCorsOrigin(rawOrigin, req)) {
      res.setHeader('Access-Control-Allow-Origin', rawOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Max-Age', '600');

      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    if (req.method === 'OPTIONS') {
      res.status(403).json({ ok: false, message: 'Cross-origin request blocked by CORS policy' });
      return;
    }

    // Disallowed cross-origin request: do not attach Access-Control-Allow-Origin so browser blocks response reading
    next();
  };
}

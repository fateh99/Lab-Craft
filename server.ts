import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import {
  adminAuth,
  isProductionEnvironment,
  parseCookieHeader,
} from './src/server/adminAuth.ts';
import {
  isAllowedCorsOrigin,
  mapSafeServerError,
  parseAllowedOrigins,
  validateAdminCredentialsPayload,
} from './src/server/serverSecurity.ts';

const IS_DEV_MODE =
  process.env.NODE_ENV !== 'production' &&
  process.env.npm_lifecycle_event !== 'start';
const RAW_ENV_PORT = Number(process.env.PORT);
const NGINX_PORT = Number(process.env.NGINX_PORT);
const PORT = IS_DEV_MODE
  ? Number(process.env.DEFAULT_APP_PORT) || 3000
  : RAW_ENV_PORT && RAW_ENV_PORT !== NGINX_PORT
    ? RAW_ENV_PORT
    : 3000;
const SESSION_COOKIE_NAME = 'labcraft_admin_session';
const SESSION_MAX_AGE_SEC = 7 * 24 * 60 * 60;
const TRUST_PROXY_HOPS = (() => {
  const raw = process.env.TRUST_PROXY_HOPS;
  if (raw === undefined || raw === '') return 1;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 5 ? parsed : 1;
})();

const EXTRA_ALLOWED_ORIGINS = parseAllowedOrigins(process.env.ALLOWED_ORIGINS);

function isAiStudioPreviewEmbed(req: Request): boolean {
  const host = (req.get('x-forwarded-host') || req.get('host') || '').toLowerCase();
  return (
    /^ais-(dev|pre)-/i.test(host) ||
    req.get('sec-fetch-dest') === 'iframe'
  );
}

function buildContentSecurityPolicy(req: Request): string {
  const allowAiStudioFrame = isAiStudioPreviewEmbed(req);
  const frameAncestors = allowAiStudioFrame
    ? "'self' https://aistudio.google.com https://*.googleusercontent.com"
    : "'none'";
  const scriptSrc = IS_DEV_MODE
    ? "'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://accounts.google.com https://www.gstatic.com"
    : "'self' https://apis.google.com https://accounts.google.com https://www.gstatic.com";
  const firebaseConnect =
    "https://firestore.googleapis.com https://*.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://accounts.google.com https://booming-enigma-28chg.firebaseapp.com";
  const connectSrc = IS_DEV_MODE
    ? `'self' ws: wss: ${firebaseConnect}`
    : `'self' ${firebaseConnect}`;

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://upload.wikimedia.org https://lh3.googleusercontent.com",
    "media-src 'self' data: blob:",
    `connect-src ${connectSrc}`,
    "frame-src 'self' https://booming-enigma-28chg.firebaseapp.com https://accounts.google.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ];

  if (isSecureRequest(req)) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

function isTrustedMutationRequest(req: Request): boolean {
  const origin = req.get('origin');
  const host = req.get('x-forwarded-host') || req.get('host');

  // Whenever Origin is present, strictly require it to match the request host or ALLOWED_ORIGINS
  if (origin) {
    return isAllowedCorsOrigin(origin, host, EXTRA_ALLOWED_ORIGINS);
  }

  // Without Origin (e.g., same-origin fetch in restricted contexts), require explicit SPA header
  return req.get('x-requested-with') === 'LabCraft-Admin';
}

function isSecureRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.get('x-forwarded-proto');
  return typeof proto === 'string' && proto.split(',')[0].trim() === 'https';
}

function buildSessionCookie(
  token: string,
  maxAgeSec: number,
  isHttps: boolean
): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

/**
 * Derives a rate-limit client key solely from Express's proxy-aware `req.ip`
 * (governed by `trust proxy`) or direct socket address — never blindly trusting
 * raw client-spoofable X-Forwarded-For headers.
 */
function getClientKey(req: Request): string {
  const trustedIp =
    TRUST_PROXY_HOPS > 0
      ? req.ip || req.socket.remoteAddress
      : req.socket.remoteAddress;
  return (trustedIp || 'local').trim();
}

async function createServer() {
  const app = express();
  app.set('trust proxy', TRUST_PROXY_HOPS);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Standard security, HSTS & CSP headers on all responses
  app.use((req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=()'
    );
    if (isSecureRequest(req)) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains; preload'
      );
    }
    if (!isAiStudioPreviewEmbed(req)) {
      res.setHeader('X-Frame-Options', 'DENY');
    }
    res.setHeader('Content-Security-Policy', buildContentSecurityPolicy(req));

    // Mirror Vercel cache-busting policy for shell, service worker, manifest, and hashed Vite assets
    if (
      req.path === '/' ||
      req.path === '/index.html' ||
      req.path === '/sw.js' ||
      req.path === '/manifest.json'
    ) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      if (req.path === '/sw.js') {
        res.setHeader('Service-Worker-Allowed', '/');
      }
    } else if (req.path.startsWith('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }

    next();
  });

  // Strict CORS & non-cacheable headers on all /api/* routes (never wildcard *)
  app.use('/api', (req: Request, res: Response, next) => {
    res.setHeader('Vary', 'Origin');
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');

    const origin = req.get('origin');
    const host = req.get('x-forwarded-host') || req.get('host');
    if (origin) {
      if (!isAllowedCorsOrigin(origin, host, EXTRA_ALLOWED_ORIGINS)) {
        res.status(403).json({ error: 'forbidden_origin' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, X-Requested-With'
      );
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  // GET /api/admin/status — verifies HttpOnly session cookie (needsBootstrap is strictly false in production)
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const session = adminAuth.verifySessionToken(cookies[SESSION_COOKIE_NAME]);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      authenticated: session.valid,
      username: session.valid ? session.username : null,
      needsBootstrap: !isProductionEnvironment() && adminAuth.needsBootstrap(),
    });
  });

  // POST /api/admin/bootstrap — disabled strictly in production; one-time dev-only setup
  app.post('/api/admin/bootstrap', (req: Request, res: Response) => {
    if (isProductionEnvironment()) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(403).json({ error: 'bootstrap_disabled' });
      return;
    }
    if (!isTrustedMutationRequest(req)) {
      res.status(403).json({ error: 'forbidden_origin' });
      return;
    }

    const clientKey = getClientKey(req);
    if (adminAuth.isRateLimited(clientKey)) {
      res.setHeader(
        'Retry-After',
        String(adminAuth.getRetryAfterSeconds(clientKey))
      );
      res.status(429).json({ error: 'too_many_attempts' });
      return;
    }

    const validated = validateAdminCredentialsPayload(req.body);
    if (!validated.ok) {
      adminAuth.recordFailedAttempt(clientKey);
      res.status(400).json({ error: validated.error });
      return;
    }

    const claimed = adminAuth.claimInitialAdmin(
      validated.username,
      validated.password
    );
    if (!claimed.ok) {
      adminAuth.recordFailedAttempt(clientKey);
      const statusCode =
        claimed.reason === 'bootstrap_disabled'
          ? 403
          : claimed.reason === 'already_claimed'
            ? 409
            : 400;
      res.status(statusCode).json({ error: claimed.reason });
      return;
    }

    adminAuth.clearFailedAttempts(clientKey);
    const token = adminAuth.createSessionToken(claimed.username);
    res.setHeader(
      'Set-Cookie',
      buildSessionCookie(token, SESSION_MAX_AGE_SEC, isSecureRequest(req))
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      authenticated: true,
      username: claimed.username,
    });
  });

  // POST /api/admin/login — verifies credentials strictly on the server
  app.post('/api/admin/login', (req: Request, res: Response) => {
    if (!isTrustedMutationRequest(req)) {
      res.status(403).json({ error: 'forbidden_origin' });
      return;
    }

    const clientKey = getClientKey(req);
    if (adminAuth.isRateLimited(clientKey)) {
      res.setHeader(
        'Retry-After',
        String(adminAuth.getRetryAfterSeconds(clientKey))
      );
      res.status(429).json({ error: 'too_many_attempts' });
      return;
    }

    const validated = validateAdminCredentialsPayload(req.body);
    if (!validated.ok) {
      adminAuth.recordFailedAttempt(clientKey);
      res.status(400).json({ error: validated.error });
      return;
    }

    const verified = adminAuth.verifyCredentials(
      validated.username,
      validated.password
    );
    if (!verified.ok || !verified.username) {
      adminAuth.recordFailedAttempt(clientKey);
      res.status(401).json({ error: 'invalid_credentials' });
      return;
    }

    adminAuth.clearFailedAttempts(clientKey);
    const token = adminAuth.createSessionToken(verified.username);
    res.setHeader(
      'Set-Cookie',
      buildSessionCookie(token, SESSION_MAX_AGE_SEC, isSecureRequest(req))
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      authenticated: true,
      username: verified.username,
    });
  });

  // POST /api/admin/logout — clears HttpOnly admin session cookie
  app.post('/api/admin/logout', (req: Request, res: Response) => {
    if (!isTrustedMutationRequest(req)) {
      res.status(403).json({ error: 'forbidden_origin' });
      return;
    }

    res.setHeader(
      'Set-Cookie',
      buildSessionCookie('', 0, isSecureRequest(req))
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({ authenticated: false });
  });

  // Lightweight health check endpoint for Cloud Run readiness/liveness probes
  app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true });
  });

  // Mount Vite middleware in dev (`npm run dev`); serve prebuilt dist/ in production / `npm start`
  const distDir = path.resolve(import.meta.dirname ?? process.cwd(), 'dist');
  const hasBuiltDist = fs.existsSync(path.join(distDir, 'index.html'));

  if (IS_DEV_MODE || !hasBuiltDist) {
    // Initialize Vite in parallel so port 3000 binds immediately for readiness probes
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: !disableHmr,
          watch: disableHmr ? null : undefined,
        },
        appType: 'spa',
      })
    );
    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use((req, res, next) => {
      vitePromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Safe global error handler: logs internally on server, never exposes stack traces or paths to clients
  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      console.error('Unhandled Express error:', err);
      if (res.headersSent) return;
      const safe = mapSafeServerError(err);
      res.setHeader('Cache-Control', 'no-store');
      res.status(safe.status).json(safe.body);
    }
  );

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LabCraft server running at http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start LabCraft server:', err);
  process.exit(1);
});

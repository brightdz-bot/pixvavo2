import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './server/apiApp.ts';
import { createSecurityHeadersMiddleware } from './server/securityHeaders.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const COMPRESSIBLE_CONTENT_TYPE =
  /^(text\/|application\/(javascript|json|xml|xhtml\+xml|manifest\+json)|image\/svg\+xml)/i;

function createCompressionMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'HEAD') {
      next();
      return;
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
    const encoding = acceptEncoding.includes('br')
      ? 'br'
      : acceptEncoding.includes('gzip')
      ? 'gzip'
      : '';

    if (!encoding) {
      next();
      return;
    }

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    const origWriteHead = res.writeHead.bind(res);

    let decided = false;
    let compressor: zlib.BrotliCompress | zlib.Gzip | null = null;

    const shouldCompress = () => {
      if (res.statusCode === 204 || res.statusCode === 304) return false;
      if (res.getHeader('Content-Encoding')) return false;
      const contentType = String(res.getHeader('Content-Type') || '');
      if (!COMPRESSIBLE_CONTENT_TYPE.test(contentType)) return false;
      const rawLength = res.getHeader('Content-Length');
      const numericLength =
        typeof rawLength === 'number'
          ? rawLength
          : typeof rawLength === 'string'
          ? Number(rawLength)
          : NaN;
      if (Number.isFinite(numericLength) && numericLength < 1024) return false;
      return true;
    };

    const ensureDecided = () => {
      if (decided) return;
      decided = true;
      if (!shouldCompress()) return;

      res.removeHeader('Content-Length');
      res.setHeader('Content-Encoding', encoding);
      res.vary('Accept-Encoding');

      compressor =
        encoding === 'br'
          ? zlib.createBrotliCompress({
              params: {
                [zlib.constants.BROTLI_PARAM_QUALITY]: 4
              }
            })
          : zlib.createGzip({ level: 6 });

      compressor.on('data', (chunk: Buffer) => {
        if (!origWrite(chunk)) {
          compressor?.pause();
          res.once('drain', () => {
            compressor?.resume();
          });
        }
      });
      compressor.on('drain', () => {
        res.emit('drain');
      });
      compressor.on('end', () => {
        origEnd();
      });
      compressor.on('error', () => {
        if (!res.writableEnded) origEnd();
      });
      res.on('close', () => {
        compressor?.destroy();
      });
    };

    (res as any).writeHead = function (statusCode: number, ...args: any[]) {
      if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null) {
        for (const [k, v] of Object.entries(args[0])) {
          if (v !== undefined) res.setHeader(k, v as any);
        }
        ensureDecided();
        return origWriteHead(statusCode);
      }
      if (args.length === 2 && typeof args[1] === 'object' && args[1] !== null) {
        for (const [k, v] of Object.entries(args[1])) {
          if (v !== undefined) res.setHeader(k, v as any);
        }
        ensureDecided();
        return origWriteHead(statusCode, args[0]);
      }
      ensureDecided();
      return (origWriteHead as any)(statusCode, ...args);
    };

    (res as any).write = function (chunk: any, encodingArg?: any, cb?: any) {
      ensureDecided();
      if (compressor) {
        if (typeof encodingArg === 'function') {
          return compressor.write(chunk, encodingArg);
        }
        return compressor.write(chunk, encodingArg, cb);
      }
      return (origWrite as any)(chunk, encodingArg, cb);
    };

    (res as any).end = function (chunk?: any, encodingArg?: any, cb?: any) {
      ensureDecided();
      if (compressor) {
        if (typeof chunk === 'function') {
          compressor.end(chunk);
          return res;
        }
        if (typeof encodingArg === 'function') {
          compressor.end(chunk, encodingArg);
          return res;
        }
        if (chunk !== undefined) {
          compressor.end(chunk, encodingArg, cb);
        } else {
          compressor.end();
        }
        return res;
      }
      return (origEnd as any)(chunk, encodingArg, cb);
    };

    next();
  };
}

async function startServer() {
  const apiApp = createApiApp();
  const isProd = process.env.NODE_ENV === 'production';

  const app = express();
  app.disable('x-powered-by');
  app.use(createSecurityHeadersMiddleware({ isProd }));
  if (isProd) {
    app.use(createCompressionMiddleware());
  }
  app.use(apiApp);

  // Vite dev middleware or static dist serving
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        etag: true,
        lastModified: true,
        setHeaders(res, filePath) {
          const normalized = filePath.replace(/\\/g, '/');
          if (
            normalized.endsWith('/index.html') ||
            normalized.endsWith('/sw.js') ||
            normalized.endsWith('/registerSW.js') ||
            normalized.endsWith('/manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          } else if (normalized.includes('/assets/products/')) {
            res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
          } else if (normalized.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        }
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const portArgIdx = process.argv.indexOf('--port');
  const cliPort = portArgIdx !== -1 ? Number(process.argv[portArgIdx + 1]) : NaN;
  const port =
    Number.isFinite(cliPort) && cliPort > 0
      ? cliPort
      : isProd
      ? Number(process.env.PORT) || 3000
      : 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Bright DZ server listening on http://0.0.0.0:${port}`);
  });
}

startServer();

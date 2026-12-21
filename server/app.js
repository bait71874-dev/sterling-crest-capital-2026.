import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachUser, rateLimit } from './auth.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import customerRoutes from './routes/customer.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIR = path.join(__dirname, '..', 'dist', 'client');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
    next();
  });

  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  // Basic same-origin check for state-changing requests.
  app.use((req, res, next) => {
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) {
      const origin = req.get('origin');
      if (origin) {
        try {
          const host = new URL(origin).host;
          if (host !== req.get('host')) return res.status(403).json({ error: 'Cross-origin request blocked.' });
        } catch {
          return res.status(403).json({ error: 'Invalid origin.' });
        }
      }
    }
    next();
  });

  app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 300, keyPrefix: 'api' }));
  app.use(attachUser);

  app.use('/api/auth', authRoutes);
  app.use('/api', publicRoutes);
  app.use('/api/customer', customerRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));

  // Static client (single-page app with hash routing fallback).
  if (fs.existsSync(CLIENT_DIR)) {
    app.use(
      express.static(CLIENT_DIR, {
        index: false,
        setHeaders(res, filePath) {
          if (/\.(js|css|svg|woff2?|png|jpg|webp)$/.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(CLIENT_DIR, 'index.html'));
    });
  } else {
    app.use((_req, res) => {
      res.status(503).type('text/plain').send('Client bundle not built yet. Run "npm run build".');
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error('[server error]', err && err.message ? err.message : err);
    if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large.' });
    if (err && err instanceof SyntaxError) return res.status(400).json({ error: 'Invalid JSON body.' });
    res.status(500).json({ error: 'Unexpected server error. Please try again.' });
  });

  return app;
}

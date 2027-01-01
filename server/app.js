import express from 'express';
import cors from 'cors';
import {
  APP_ORIGIN,
  IS_PROD,
  NIMC_MODE,
  PAYMENT_MODE,
  SMS_PROVIDER,
  USE_SUPABASE,
} from './config.js';
import { attachUser } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import vehicleRoutes from './routes/vehicles.js';
import paymentRoutes from './routes/payments.js';
import verifyRoutes from './routes/verify.js';
import adminRoutes from './routes/admin.js';

export function createApp() {
  const app = express();

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      origin: IS_PROD ? APP_ORIGIN : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(attachUser);

  const api = express.Router();

  api.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'VREG ID API',
      timestamp: new Date().toISOString(),
      modes: {
        database: USE_SUPABASE ? 'supabase' : 'sqlite',
        storage: USE_SUPABASE ? 'supabase-storage' : 'local-disk',
        payment: PAYMENT_MODE,
        ninVerification: NIMC_MODE,
        smsProvider: SMS_PROVIDER,
      },
    });
  });

  api.use('/auth', authRoutes);
  api.use('/vehicles', vehicleRoutes);
  api.use('/payments', paymentRoutes);
  api.use('/verify', verifyRoutes);
  api.use('/admin', adminRoutes);

  // Mount under both /api (Express / Vite proxy) and /.netlify/functions/api (Netlify rewrite)
  app.use('/api', api);
  app.use('/.netlify/functions/api', api);

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err.message);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File exceeds the 5 MB upload limit.' });
    }
    res.status(err.status || 400).json({ error: err.message || 'Unexpected server error.' });
  });

  return app;
}

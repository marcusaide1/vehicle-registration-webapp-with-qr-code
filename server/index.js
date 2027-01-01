import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { PORT, ROOT_DIR, USE_SUPABASE } from './config.js';
import { createApp } from './app.js';

const app = createApp();

// Serve built frontend when running via Node/Docker
const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(
    `VREG ID Server listening on http://localhost:${PORT} (database: ${USE_SUPABASE ? 'Supabase PostgreSQL' : 'Local SQLite'})`
  );
});

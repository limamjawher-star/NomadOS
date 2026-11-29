import 'dotenv/config';
import express from 'express';
import path from 'path';

const app = express();
const PORT = Number(process.env.PORT || 3000);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('Invalid PORT');
const isProduction = process.argv.includes('--production') || process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));
app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'ok', aiEnabled: false });
});
// Fail closed until authentication, validation and quotas are verified.
app.use('/api/ai', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.status(503).json({ error: 'Use the authenticated Supabase assistant; legacy API disabled.' });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, { dotfiles: 'deny' }));
    app.get('/{*splat}', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch((error: unknown) => {
  console.error('Server startup failed:', error);
  process.exitCode = 1;
});

import type { IncomingMessage, ServerResponse } from 'http';
import { getApiApp, flushNeonSync } from '../server.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const app = await getApiApp();

    await new Promise<void>((resolve) => {
      res.on('finish', async () => {
        try {
          await flushNeonSync();
        } catch (err) {
          console.warn('[Vercel API] Neon flush warning:', err);
        }
        resolve();
      });
      res.on('close', () => resolve());
      app(req as any, res as any);
    });
  } catch (err: any) {
    console.error('[Vercel API] Handler error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err?.message || 'Internal Server Error' }));
    }
  }
}

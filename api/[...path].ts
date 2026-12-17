import type { IncomingMessage, ServerResponse } from 'http';
import { getApiApp, flushNeonSync } from '../server';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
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
}

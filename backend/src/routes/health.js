import { Router } from 'express';
import { verifyDatabaseReadiness } from '../db/readiness.js';

export default function healthRouter(database) {
  const router = Router();
  router.get('/health', (request, response) => response.json({ status: 'ok' }));
  router.get('/ready', async (request, response) => {
    response.set('Cache-Control', 'no-store');
    try {
      await verifyDatabaseReadiness(database);
      response.json({ status: 'ready' });
    } catch {
      response.status(503).json({ status: 'unavailable' });
    }
  });
  return router;
}

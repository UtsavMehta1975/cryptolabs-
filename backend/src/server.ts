/**
 * Express HTTP server for MagicChef (`cryptolekh-backend`).
 *
 * All decoding, Magic search, and scoring calculations are delegated exclusively
 * to `./calculator.ts` so backend developers only need to edit that single file.
 */

import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import {
  executeRecipeCalculation,
  getOperations,
  runMagicCalculation,
} from './calculator.js';
import type { ExecuteRecipeRequest, MagicRequest } from './types.js';

const app = express();
const PORT = Number(process.env.PORT ?? 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : '*';

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'cryptolekh-backend',
    backendMode: 'real',
  });
});

// List available operations
app.get('/api/operations', (_req: Request, res: Response) => {
  res.json(getOperations());
});

// Run Magic auto-decoding engine
app.post('/api/magic', (req: Request, res: Response) => {
  const body = req.body as Partial<MagicRequest> | undefined;
  if (!body || typeof body.input !== 'string') {
    res.status(400).json({ error: 'Request body must include a string "input" field.' });
    return;
  }

  const depth = typeof body.depth === 'number' ? body.depth : 3;
  const intensive = Boolean(body.intensive);

  const result = runMagicCalculation({
    input: body.input,
    depth,
    intensive,
  });

  res.json(result);
});

// Execute an explicit recipe chain
app.post('/api/execute', (req: Request, res: Response) => {
  const body = req.body as Partial<ExecuteRecipeRequest> | undefined;
  if (!body || typeof body.input !== 'string' || !body.recipe) {
    res.status(400).json({
      error: 'Request body must include "input" (string) and "recipe" (Recipe).',
    });
    return;
  }

  const result = executeRecipeCalculation(body.input, body.recipe);
  res.json(result);
});

// Centralized JSON error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : 'Internal server error';
  res.status(400).json({ error: message });
});

app.listen(PORT, () => {
  console.log(`MagicChef backend listening on http://localhost:${PORT}`);
});

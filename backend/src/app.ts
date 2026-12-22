import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import routes from './routes';
import { errorHandler } from './middleware/error';
import { connectMongo } from './config/db';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(rateLimit({ windowMs: 60_000, limit: 300 }));

let connected = false;
async function ensureDb(): Promise<void> {
  if (!connected) {
    await connectMongo();
    connected = true;
  }
}

app.use(async (_req, res, next) => {
  try {
    await ensureDb();
    next();
  } catch (e: any) {
    console.error('[DB ERROR]', e);
    res.status(500).json({ error: 'DB_CONNECTION_FAILED', message: e?.message });
  }
});

app.get('/', (_req, res) => res.json({ service: 'NABD API', status: 'ok' }));
app.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api', routes);
app.use(errorHandler);

export function createApp() {
  return app;
}

export default app;
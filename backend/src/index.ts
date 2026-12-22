import { createApp } from './app';
import { connectMongo } from './config/db';

let connected = false;
async function ensureDb(): Promise<void> {
  if (!connected) {
    await connectMongo();
    connected = true;
  }
}

const app = createApp();

app.use(async (_req, res, next) => {
  try {
    await ensureDb();
    next();
  } catch (e: any) {
    console.error('[DB ERROR]', e);
    res.status(500).json({ error: 'DB_CONNECTION_FAILED', message: e?.message });
  }
});

export default app;
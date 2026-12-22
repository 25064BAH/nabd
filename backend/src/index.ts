import { createApp } from './app';
import { connectMongo } from './config/db';

// Connexion MongoDB au démarrage (une seule fois par instance)
let connected = false;
async function ensureDb() {
  if (!connected) {
    await connectMongo();
    connected = true;
  }
}

const app = createApp();

// Middleware pour garantir la connexion DB avant chaque requête
app.use(async (_req, _res, next) => {
  try {
    await ensureDb();
    next();
  } catch (e) {
    next(e);
  }
});

export default app;
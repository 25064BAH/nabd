import { createApp } from './app';
import { env, isMailConfigured } from './config/env';
import { connectMongo } from './config/db';

(async () => {
  await connectMongo();
  const app = createApp();

  app.listen(env.port, () => {
    console.log(`[NABD] Backend running on http://localhost:${env.port} (MongoDB)`);
    console.log(isMailConfigured() ? '[MAIL] SMTP configuré' : '[MAIL] SMTP non configuré — mode interne');
  });
})().catch((e) => {
  console.error('Startup error', e);
  process.exit(1);
});
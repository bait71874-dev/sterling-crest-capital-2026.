import { initDb, DB_FILE } from './db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

async function main() {
  await initDb();
  const app = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Sterling Crest Capital listening on http://${HOST}:${PORT} (database: ${DB_FILE})`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

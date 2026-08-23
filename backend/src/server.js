import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';

await connectDatabase();
const server = app.listen(env.port, () => {
  console.log(`Akıllı Bayat API ${env.port} portunda çalışıyor.`);
});

async function shutdown(signal) {
  console.log(`${signal} alındı, güvenli kapanış başlatılıyor.`);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { startDeliveryQueue } from './services/delivery-queue.js';

await connectDatabase();
const stopDeliveryQueue = startDeliveryQueue();
const server = app.listen(env.port, env.host, () => {
  console.log(`Akıllı Bayat API ${env.port} portunda çalışıyor.`);
});
server.requestTimeout = 180000;
server.headersTimeout = 15000;
server.keepAliveTimeout = 5000;

async function shutdown(signal) {
  stopDeliveryQueue();
  console.log(`${signal} alındı, güvenli kapanış başlatılıyor.`);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

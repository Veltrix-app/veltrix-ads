import Redis from 'ioredis';
import { queueCatalog } from './jobs/catalog.js';

const redisUrl = process.env.REDIS_URL;
let connection: Redis | null = null;

async function bootstrap() {
  console.log('[worker] Veltrix Ads worker booting');
  console.table(queueCatalog);

  if (!redisUrl) {
    console.log(
      '[worker] REDIS_URL not set. Running in standby mode until infrastructure is configured.',
    );
    await holdProcess();
    return;
  }

  const candidate = new Redis(redisUrl, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
    enableOfflineQueue: false,
  });

  try {
    await candidate.connect();
    await candidate.ping();
    connection = candidate;
    console.log(
      '[worker] Connected to Redis. Queue consumers are ready to be implemented.',
    );
  } catch (error) {
    console.warn(
      '[worker] Redis is unreachable. Remaining in standby so web and api can still run locally.',
      error instanceof Error ? error.message : error,
    );
    candidate.disconnect();
    await holdProcess();
    return;
  }

  await holdProcess();
}

async function holdProcess() {
  return new Promise<void>((resolve) => {
    const shutdown = async () => {
      console.log('[worker] Shutting down worker');
      if (connection) {
        await connection.quit();
      }
      resolve();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  });
}

bootstrap().catch(async (error) => {
  console.error('[worker] Fatal bootstrap error', error);
  if (connection) {
    await connection.quit();
  }
  process.exit(1);
});

const Redis = require('ioredis');

let redisClient = null;
const memoryStore = new Map();

function getRedisClient() {
  if (redisClient) return redisClient;
  const host = process.env.REDIS_HOST || '127.0.0.1';
  const port = parseInt(process.env.REDIS_PORT || '6379', 10);
  const password = process.env.REDIS_PASSWORD || undefined;

  redisClient = new Redis({
    host,
    port,
    password: password || undefined,
    lazyConnect: true,
    connectTimeout: 1200,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    retryStrategy: () => null
  });
  redisClient.on('error', () => {});
  return redisClient;
}

function getMemEntry(key) {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry;
}

async function getRateLimitCount(scope, identifier) {
  const key = `rl:${scope}:${identifier}`;
  try {
    const client = getRedisClient();
    if (client.status === 'wait') await client.connect();
    const val = await client.get(key);
    return Number(val || 0);
  } catch {
    const entry = getMemEntry(key);
    return entry ? entry.count : 0;
  }
}

async function incrementRateLimit(scope, identifier, windowSeconds) {
  const key = `rl:${scope}:${identifier}`;
  try {
    const client = getRedisClient();
    if (client.status === 'wait') await client.connect();
    const count = await client.incr(key);
    if (count === 1) await client.expire(key, windowSeconds);
    return Number(count);
  } catch {
    const existing = getMemEntry(key);
    const nextCount = (existing ? existing.count : 0) + 1;
    memoryStore.set(key, {
      count: nextCount,
      expiresAt: existing ? existing.expiresAt : Date.now() + windowSeconds * 1000
    });
    return nextCount;
  }
}

async function clearRateLimit(scope, identifier) {
  const key = `rl:${scope}:${identifier}`;
  memoryStore.delete(key);
  try {
    const client = getRedisClient();
    if (client.status === 'ready') await client.del(key);
  } catch {
    // Bỏ qua lỗi khi xóa khóa tạm
  }
}

async function closeRedisClient() {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch {
      redisClient.disconnect();
    }
    redisClient = null;
  }
}

module.exports = {
  getRateLimitCount,
  incrementRateLimit,
  clearRateLimit,
  closeRedisClient
};

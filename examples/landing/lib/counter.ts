/**
 * Visitor + live-presence counter. Pure logic over a KvStore so it can be
 * tested without Next. No IPs are stored; only a random client UUID.
 */
import { InMemoryKvStore, RateLimiter } from '@ahtmljs/kv';
import { UpstashKvStore } from '@ahtmljs/kv/upstash';
import type { KvStore } from '@ahtmljs/schema';

export const LIVE_WINDOW_MS = 60_000;
const DAY_TTL_MS = 25 * 3600_000;
const K_TOTAL = 'ahtml:landing:visitors';
const K_LIVE = 'ahtml:landing:live'; // JSON {id: lastSeenMs}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|fetch|curl|wget|python|axios|node|go-http|java|scrapy|gpt|claude|perplexity|bytespider|ccbot|facebookexternalhit|monitor|uptime/i;

export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
export const isBot = (ua: string | null | undefined) => !ua || BOT.test(ua);

/** Count this id once per UTC day. Returns true if it was newly counted. */
export async function recordVisit(kv: KvStore, id: string, now = Date.now()): Promise<boolean> {
  const day = new Date(now).toISOString().slice(0, 10);
  // incr is atomic on Upstash; n === 1 means first sighting today.
  const n = await kv.incr(`ahtml:landing:seen:${id}:${day}`, DAY_TTL_MS);
  if (n !== 1) return false;
  await kv.incr(K_TOTAL);
  return true;
}

async function loadLive(kv: KvStore, now: number): Promise<Record<string, number>> {
  let map: Record<string, number> = {};
  try { map = JSON.parse((await kv.get(K_LIVE)) ?? '{}'); } catch { /* corrupt: start over */ }
  for (const k of Object.keys(map)) if (now - map[k]! > LIVE_WINDOW_MS) delete map[k];
  return map;
}

// ponytail: read-modify-write on one JSON map; concurrent heartbeats can drop
// an entry (self-heals on the next 25s beat). Upgrade: Redis ZADD/ZREMRANGEBYSCORE/ZCARD.
// Also bounded by traffic: the map holds only ids seen in the last 60s.
export async function heartbeat(kv: KvStore, id: string, now = Date.now()): Promise<void> {
  const map = await loadLive(kv, now);
  map[id] = now;
  await kv.set(K_LIVE, JSON.stringify(map), LIVE_WINDOW_MS * 2);
}

export async function leave(kv: KvStore, id: string, now = Date.now()): Promise<void> {
  const map = await loadLive(kv, now);
  delete map[id];
  await kv.set(K_LIVE, JSON.stringify(map), LIVE_WINDOW_MS * 2);
}

export async function readCounts(kv: KvStore, now = Date.now()) {
  const [total, map] = await Promise.all([kv.get(K_TOTAL), loadLive(kv, now)]);
  return { visitors: Number(total) || 0, live: Object.keys(map).length };
}

/** Upstash REST over fetch: avoids adding @upstash/redis as a dependency. */
function restRedis(url: string, token: string) {
  const cmd = async (...args: (string | number)[]) => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(args),
      cache: 'no-store',
    });
    if (!r.ok) throw new Error(`upstash ${r.status}`);
    return ((await r.json()) as { result: unknown }).result;
  };
  return {
    get: async (k: string) => (await cmd('GET', k)) as string | null,
    set: (k: string, v: string, o?: { ex?: number; px?: number }) =>
      o?.px ? cmd('SET', k, v, 'PX', o.px) : cmd('SET', k, v),
    del: (k: string) => cmd('DEL', k),
    incr: async (k: string) => (await cmd('INCR', k)) as number,
    expire: (k: string, s: number) => cmd('EXPIRE', k, s),
  };
}

const g = globalThis as { __ahtmlCounterKv?: KvStore };

/** Upstash when env is set (Vercel's KV_REST_API_* also accepted), else in-memory. */
export function getStore(): KvStore {
  if (g.__ahtmlCounterKv) return g.__ahtmlCounterKv;
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  // ponytail: in-memory fallback is per server instance (resets on cold start, not shared); production needs Upstash.
  return (g.__ahtmlCounterKv = url && token ? new UpstashKvStore(restRedis(url, token)) : new InMemoryKvStore());
}

const NO_STORE = { 'Cache-Control': 'no-store' };

/** Shared route handlers. `kind` picks what POST records. */
export function makeHandlers(kind: 'visit' | 'presence') {
  const limiter = (kv: KvStore) =>
    new RateLimiter(kv, { limit: kind === 'visit' ? 5 : 10, windowMs: 60_000, prefix: `ahtml:landing:rl:${kind}:` });

  async function POST(req: Request): Promise<Response> {
    let body: { id?: unknown; leave?: unknown } = {};
    try { body = await req.json(); } catch { /* sendBeacon may send text/plain; handled below */ }
    if (!isUuid(body.id)) return Response.json({ error: 'invalid_id' }, { status: 400, headers: NO_STORE });
    if (isBot(req.headers.get('user-agent'))) return Response.json({ skipped: true }, { headers: NO_STORE });
    const kv = getStore();
    try {
      if (!(await limiter(kv).check(body.id)).allowed) {
        return Response.json({ error: 'rate_limited' }, { status: 429, headers: NO_STORE });
      }
      if (kind === 'visit') await recordVisit(kv, body.id);
      else if (body.leave === true) await leave(kv, body.id);
      else await heartbeat(kv, body.id);
      return Response.json(await readCounts(kv), { headers: NO_STORE });
    } catch {
      return Response.json({ error: 'unavailable' }, { status: 503, headers: NO_STORE });
    }
  }

  async function GET(): Promise<Response> {
    try { return Response.json(await readCounts(getStore()), { headers: NO_STORE }); }
    catch { return Response.json({ error: 'unavailable' }, { status: 503, headers: NO_STORE }); }
  }

  return { POST, GET };
}

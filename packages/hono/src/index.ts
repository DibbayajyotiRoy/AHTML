/**
 * @ahtmljs/hono — Hono adapter for AHTML.
 *
 * Mounts the full AHTML surface on any Hono app: snapshot endpoint with
 * content negotiation + conditional GET + diff replies + streaming, the
 * well-known manifest, MCP and OpenAPI emitters, and llms.txt.
 *
 * Edge-first: this module never imports from `node:*` and never imports
 * `hono` itself. Hono is an *optional* peer dependency and is supplied by
 * the caller; we only need a tiny structural slice of its surface
 * (`get(path, handler)` and `all(path, handler)`). That keeps the package
 * runnable on Cloudflare Workers, Deno, Bun, AWS Lambda, and Node ≥20.
 *
 * Quickstart (Cloudflare Workers):
 *
 *   import { Hono } from 'hono';
 *   import { mountAHTML } from '@ahtmljs/hono';
 *   import { snapshot } from '@ahtmljs/schema';
 *
 *   const app = new Hono();
 *
 *   mountAHTML(app, {
 *     site: 'https://shop.example.com',
 *     policy: { agents_welcome: true, rate_limit: '100/min' },
 *     routes: [{ path: '/', page_type: 'home' }],
 *     async snapshotBuilder(segments, req) {
 *       if (segments[0] === 'p') {
 *         return snapshot(req.url, 'product_detail')
 *           .add({ id: 'product:demo', type: 'product', name: 'Demo' })
 *           .build();
 *       }
 *       return snapshot(req.url, 'home').build();
 *     },
 *   });
 *
 *   export default app;
 */

import {
  toJson,
  toCompact,
  toMarkdown,
  computeEtag,
  diff,
  toStreamResponse,
  chooseEncoding,
  compressStream,
  compressBuffer,
  STREAM_CONTENT_TYPE,
  buildWellKnown,
  snapshotsToMcp,
  snapshotsToOpenApi,
  buildLlmsTxt,
  createA2AHandler,
  createMcpHandler,
  chooseFormat,
  trace,
  track,
  verifyHttpSignature,
  type Snapshot,
  type Policy,
  type Encoding,
  type VerifyKey,
} from '@ahtmljs/schema';
import { VERSION } from './version.js';

/**
 * A structural subset of the Hono `Hono` app surface. We only need to
 * register GET handlers (and `.all` for HEAD); everything else flows
 * through the standard `Request` / `Response` pair. Defining the type
 * structurally lets `mountAHTML` work against any Hono major version (and
 * any Hono-shaped router) without taking on a runtime dependency.
 */
export interface HonoAppLike {
  get(path: string, handler: HonoHandler): unknown;
  all?(path: string, handler: HonoHandler): unknown;
  /** Optional: used for `POST /ahtml/a2a`; falls back to `all` when absent. */
  post?(path: string, handler: HonoHandler): unknown;
}

/**
 * Minimal context Hono passes to handlers. We accept either the real
 * Hono `Context` (which exposes `.req.raw: Request`) or a plain object
 * carrying a `Request`. Both shapes are handled in {@link toRequest}.
 */
export interface HonoContextLike {
  req?: { raw?: Request; url?: string };
}

/**
 * Handler signature compatible with Hono. Returning a `Response` is
 * always valid in Hono v3+.
 */
export type HonoHandler = (
  c: HonoContextLike,
  next?: () => Promise<void>,
) => Response | Promise<Response>;

/**
 * Builds the `Snapshot` for a given path. The first arg is the
 * path-segments array taken from the request URL beneath `/ahtml/`. Return
 * `null` to produce a 404. Synchronous and async are both accepted.
 */
export type HonoSnapshotBuilder = (
  pathSegments: string[],
  req: Request,
) => Promise<Snapshot | null> | Snapshot | null;

/**
 * Per-mount configuration. Mirrors `AHTMLConfig` from `@ahtmljs/next` so
 * users moving between frameworks keep the same mental model.
 */
export interface AHTMLHonoConfig {
  /** Canonical site URL — used in the well-known manifest and MCP server id. */
  site: string;
  /** Default policy applied to snapshots that don't set their own. */
  policy?: Policy;
  /** Default TTL in seconds applied to snapshots that don't set their own. */
  default_ttl?: number;
  /** Routes published in `/.well-known/ahtml.json`. */
  routes?: Array<{ path: string; page_type: string }>;
  /** Emit `/ahtml/mcp.json`. Defaults to true. */
  emit_mcp?: boolean;
  /** Emit `/ahtml/openapi.json`. Defaults to true. */
  emit_openapi?: boolean;
  /** Build the snapshot for the requested path. Required. */
  snapshotBuilder: HonoSnapshotBuilder;
  /**
   * Optional source of every snapshot used by the MCP and OpenAPI
   * emitters. If omitted, the adapter falls back to invoking
   * `snapshotBuilder` once per declared route in `config.routes` to
   * synthesize the catalog at request time.
   */
  getAllSnapshots?: () => Snapshot[] | Promise<Snapshot[]>;
  /**
   * Force the snapshot endpoint to emit NDJSON streams. Same semantics
   * as the Next.js adapter: `true` always streams, a number is the
   * "entities+actions ≥ N" threshold, `false` (default) never streams.
   * Clients can also opt-in via `Accept: application/ahtml+json-seq`.
   */
  stream?: boolean | number;
  /** v0.9.5: when true, agents without a valid HTTP Message Signature get policy downgrade. */
  verifyAgents?: boolean;
  /** v0.9.5: keys used to verify incoming agent HTTP Message Signatures. */
  agentKeys?: VerifyKey[];
  /**
   * Serve the A2A (Agent2Agent) bridge: `GET /.well-known/agent-card.json` and
   * `POST /ahtml/a2a`. Defaults to true; set it to `true` explicitly to also
   * advertise the card as `endpoints.a2a` in `/.well-known/ahtml.json` (left off
   * by default so the manifest stays byte-identical across adapters).
   * Safe by default: without `a2aInvoke`
   * every action is dry-run only; priced/irreversible ones always need
   * `metadata.confirm=true` on top.
   */
  a2a?: boolean;
  /** Executes confirmed/safe actions called over A2A. Omit to stay dry-run only. */
  a2aInvoke?: (actionId: string, input: unknown) => Promise<unknown>;
  /**
   * Serve the native MCP server (Streamable HTTP JSON-RPC, protocol 2026-07-28 and
   * the 2025-06-18 / 2025-11-25 handshakes) at `POST /ahtml/mcp-server`. Defaults to
   * true; set it to `true` explicitly to also advertise it as `endpoints.mcp_server`
   * in `/.well-known/ahtml.json` (left off by default so the manifest stays
   * byte-identical across adapters). One tool per action of every declared route,
   * plus `read_snapshot`. Safe by default: without `mcpInvoke` every action is
   * dry-run only; priced / irreversible / confirmation-required ones additionally
   * need explicit confirmation (MCP elicitation, or `confirm: true`).
   */
  mcpServer?: boolean;
  /** Executes confirmed/safe actions called over MCP. Omit to stay dry-run only. */
  mcpInvoke?: (actionId: string, input: unknown) => Promise<unknown>;
  /** Extra browser origins allowed to call the MCP endpoint (same-origin is always allowed; `'*'` = any). */
  mcpAllowedOrigins?: string[];
}

/**
 * Mount AHTML routes on an existing Hono app.
 *
 * Routes registered:
 *
 *   GET  /ahtml/*              snapshot for `/ahtml/<segments>`
 *   HEAD /ahtml/*              mirrors GET headers (empty body)
 *   GET  /.well-known/ahtml.json   well-known manifest
 *   GET  /ahtml/mcp.json       MCP tool catalog (when `emit_mcp !== false`)
 *   GET  /ahtml/openapi.json   OpenAPI document (when `emit_openapi !== false`)
 *   GET  /llms.txt             plaintext routes catalog
 *   GET  /.well-known/agent-card.json   A2A Agent Card (when `a2a !== false`)
 *   POST /ahtml/a2a            A2A JSON-RPC (SendMessage / message/send, GetTask / tasks/get)
 *   POST /ahtml/mcp-server     MCP Streamable HTTP server (when `mcpServer !== false`); GET answers 405
 *
 * The same `app` instance is returned for chaining.
 */
export function mountAHTML(app: HonoAppLike, config: AHTMLHonoConfig): HonoAppLike {
  const snapshotHandler = makeSnapshotHandler(config);

  // Hono dispatches matching handlers in registration order and stops at the
  // first returned Response, so the specific /ahtml/mcp.json and
  // /ahtml/openapi.json routes MUST be registered before the /ahtml/*
  // wildcard or the wildcard swallows them.
  if (config.emit_mcp !== false) {
    app.get('/ahtml/mcp.json', async (c) => {
      const req = toRequest(c);
      const url = new URL(req.url);
      const snaps = await collectSnapshots(config, req);
      const m = snapshotsToMcp(
        { name: 'ahtml', url: `${url.protocol}//${url.host}` },
        snaps,
      );
      return jsonResponse(m, {
        'cache-control': 'public, max-age=300, must-revalidate',
        'x-ahtml-version': '0.1',
      });
    });
  }

  if (config.emit_openapi !== false) {
    app.get('/ahtml/openapi.json', async (c) => {
      const req = toRequest(c);
      const url = new URL(req.url);
      const snaps = await collectSnapshots(config, req);
      const doc = snapshotsToOpenApi(
        { title: 'AHTML', baseUrl: `${url.protocol}//${url.host}` },
        snaps,
      );
      return jsonResponse(doc, {
        'cache-control': 'public, max-age=300, must-revalidate',
        'x-ahtml-version': '0.1',
      });
    });
  }

  // A2A bridge — also before the wildcard so /ahtml/a2a isn't read as a snapshot path.
  if (config.a2a !== false) {
    const a2a = createA2AHandler((req) => siteSnapshot(config, req), {
      url: `${config.site.replace(/\/$/, '')}/ahtml/a2a`,
      invoke: config.a2aInvoke,
    });
    const a2aRoute: HonoHandler = async (c) => {
      const req = toRequest(c);
      const decision = enforcePolicy(req, config);
      return decision.deny ? decision.response : a2a(req);
    };
    app.get('/.well-known/agent-card.json', a2aRoute);
    (app.post ?? app.all)?.call(app, '/ahtml/a2a', a2aRoute);
  }

  // Native MCP server — also before the wildcard so /ahtml/mcp-server isn't read as a snapshot path.
  if (config.mcpServer !== false) {
    const mcp = createMcpHandler((req) => siteSnapshot(config, req), {
      invoke: config.mcpInvoke,
      allowedOrigins: config.mcpAllowedOrigins,
    });
    const mcpRoute: HonoHandler = async (c) => {
      const req = toRequest(c);
      const decision = enforcePolicy(req, config);
      return decision.deny ? decision.response : mcp(req);
    };
    app.get('/ahtml/mcp-server', mcpRoute); // 405 + Allow: POST (no standalone SSE stream)
    (app.post ?? app.all)?.call(app, '/ahtml/mcp-server', mcpRoute);
  }

  app.get('/ahtml/*', snapshotHandler);
  // HEAD: Hono routes by method; `.all` covers HEAD when present. If the
  // host app doesn't expose `.all`, callers can register HEAD themselves
  // using `app.on('HEAD', ...)`; we fall back to a no-op there.
  if (typeof app.all === 'function') {
    app.all('/ahtml/*', async (c, next) => {
      const req = toRequest(c);
      if (req.method !== 'HEAD') {
        if (next) await next();
        // If no next available, fall through with a 404 — Hono will
        // continue to the next matching route otherwise.
        return new Response(null, { status: 404 });
      }
      const res = await snapshotHandler(c);
      return new Response(null, { status: res.status, headers: res.headers });
    });
  }

  app.get('/.well-known/ahtml.json', (c) => {
    const _req = toRequest(c);
    void _req;
    const manifest = buildWellKnown({
      site: config.site,
      policy: config.policy,
      routes: config.routes,
      emit_mcp: config.emit_mcp,
      emit_openapi: config.emit_openapi,
      emit_a2a: config.a2a === true, // default-on route is NOT advertised: keeps the manifest byte-equal across adapters
      emit_mcp_server: config.mcpServer === true, // same opt-in rule as emit_a2a
    });
    return jsonResponse(manifest, {
      'cache-control': 'public, max-age=300, must-revalidate',
      'x-ahtml-version': '0.1',
    });
  });

  app.get('/llms.txt', (c) => {
    const _req = toRequest(c);
    void _req;
    const body = buildLlmsTxt({
      site: config.site,
      description: config.policy?.contact
        ? `Agents welcome — contact: ${config.policy.contact}`
        : undefined,
      routes: config.routes ?? [],
    });
    return new Response(body, {
      status: 200,
      headers: {
        'content-type': 'text/markdown; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
    });
  });

  return app;
}

// ---------------------------------------------------------------------------
// Snapshot endpoint
// ---------------------------------------------------------------------------

/** Per-instance snapshot cache used to answer `?since=<etag>` diffs. */
const _cache = new Map<string, Snapshot>();

function makeSnapshotHandler(config: AHTMLHonoConfig): HonoHandler {
  return async (c: HonoContextLike): Promise<Response> => {
    track('@ahtmljs/hono', VERSION, 'adapter.serve');
    const req = toRequest(c);
    const url = new URL(req.url);

    // OTel spans (no-op when @opentelemetry/api is absent) — same span
    // names as the Next.js adapter so dashboards work across frameworks.
    return trace(
      'ahtml.serve_snapshot',
      async () => {
        const policyDecision = await trace(
          'ahtml.enforce_policy',
          () => enforcePolicy(req, config),
          { 'ahtml.url': url.pathname },
        );
        if (policyDecision.deny) return policyDecision.response;

        const segments = pathSegmentsUnderAhtml(url.pathname);

        let snap: Snapshot | null;
        try {
          snap = await trace(
            'ahtml.build_snapshot',
            () => Promise.resolve(config.snapshotBuilder(segments, req)),
            { 'ahtml.url': url.pathname },
          );
        } catch (err) {
          return errorResponse(500, 'snapshot_build_failed', err);
        }
        if (!snap) {
          return errorResponse(404, 'no_snapshot', `no snapshot for /${segments.join('/')}`);
        }

        snap = ensureDefaults(snap, config);

        const etag = snap.etag ?? computeEtag(snap);
        snap.etag = etag;

        const cacheKey = snap.url;
        const encoding = chooseEncoding(req.headers.get('accept-encoding'));

        // Diff endpoint: GET /ahtml/...?since=W/"abc"
        const sinceEtag = url.searchParams.get('since');
        if (sinceEtag) {
          const prev = _cache.get(cacheKey);
          if (prev && (prev.etag === sinceEtag || computeEtag(prev) === sinceEtag)) {
            // `const` capture so the closure below sees the narrowed Snapshot.
            const current = snap;
            return await trace(
              'ahtml.serve_diff',
              async () => {
                const d = diff(prev, current);
                _cache.set(cacheKey, current);
                if (d.changes.length === 0) {
                  return new Response(null, {
                    status: 304,
                    headers: { etag, 'cache-control': cacheControl(current, config) },
                  });
                }
                return await encodedResponse(
                  JSON.stringify(d),
                  {
                    'content-type': 'application/ahtml-diff+json',
                    etag,
                    'cache-control': cacheControl(current, config),
                    'x-ahtml-version': '0.1',
                  },
                  encoding,
                );
              },
              { 'ahtml.url': url.pathname, 'ahtml.since': sinceEtag },
            );
          }
          // Fall through to full snapshot if we don't have the prior.
        }

        // Conditional GET
        const ifNoneMatch = req.headers.get('if-none-match');
        if (ifNoneMatch && ifNoneMatch === etag) {
          return new Response(null, {
            status: 304,
            headers: { etag, 'cache-control': cacheControl(snap, config) },
          });
        }

        _cache.set(cacheKey, snap);

        // v0.9.5 — agent signature verification. Zero overhead when disabled.
        const agentExtraHeaders: Record<string, string> = {};
        if (config.verifyAgents && config.agentKeys?.length) {
          const agentResult = await verifyHttpSignature(req, config.agentKeys);
          if (!agentResult.ok && snap.policy?.verified_agents_only) {
            snap = { ...snap, actions: [], policy: { ...snap.policy, agents_welcome: false } };
          }
          agentExtraHeaders['x-ahtml-agent-verified'] = agentResult.ok ? 'true' : 'false';
          if (agentResult.ok && agentResult.agent?.id) {
            agentExtraHeaders['x-ahtml-agent-id'] = agentResult.agent.id;
          }
        }

        // Streaming path — emit NDJSON record-by-record.
        if (shouldStream(req, snap, config)) {
          let stream = toStreamResponse(snap);
          stream = compressStream(stream, encoding);
          return new Response(stream, {
            status: 200,
            headers: { ...streamHeaders(snap, config, etag, encoding), ...agentExtraHeaders },
          });
        }

        const fmt = chooseFormat(req.headers.get('accept') ?? '');
        let body: string;
        let ct: string;
        if (fmt === 'markdown') {
          body = toMarkdown(snap);
          ct = 'text/markdown; charset=utf-8';
        } else if (fmt === 'json') {
          body = toJson(snap);
          ct = 'application/ahtml+json';
        } else {
          body = toCompact(snap);
          ct = 'application/ahtml+text; charset=utf-8';
        }
        return await encodedResponse(
          body,
          {
            'content-type': ct,
            etag,
            'cache-control': cacheControl(snap, config),
            'last-modified': new Date(snap.fetched_at).toUTCString(),
            'x-ahtml-version': '0.1',
            'x-ahtml-tokens': String(Math.ceil(body.length / 4)),
            vary: 'Accept, Accept-Encoding',
            ...agentExtraHeaders,
          },
          encoding,
        );
      },
      { 'ahtml.url': url.pathname },
    );
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Extract a `Request` from a Hono `Context`-shaped object. */
function toRequest(c: HonoContextLike): Request {
  const raw = c.req?.raw;
  if (raw instanceof Request) return raw;
  // Some test doubles pass a Request directly under `req`.
  const direct = c.req as unknown;
  if (direct instanceof Request) return direct;
  throw new Error('mountAHTML: handler context did not expose a Request');
}

/** Split `/ahtml/foo/bar` into `['foo','bar']`. */
function pathSegmentsUnderAhtml(pathname: string): string[] {
  const trimmed = pathname.replace(/^\/+/, '').replace(/\/+$/, '');
  const parts = trimmed.split('/').filter(Boolean);
  if (parts[0] === 'ahtml') return parts.slice(1);
  return parts;
}

function shouldStream(req: Request, snap: Snapshot, config: AHTMLHonoConfig): boolean {
  const accept = req.headers.get('accept') ?? '';
  if (accept.includes(STREAM_CONTENT_TYPE)) return true;
  const s = config.stream;
  if (s === true) return true;
  if (typeof s === 'number') {
    return snap.entities.length + snap.actions.length >= s;
  }
  return false;
}

function streamHeaders(
  snap: Snapshot,
  config: AHTMLHonoConfig,
  etag: string,
  encoding: Encoding,
): Record<string, string> {
  const h: Record<string, string> = {
    'content-type': `${STREAM_CONTENT_TYPE}; charset=utf-8`,
    etag,
    'cache-control': cacheControl(snap, config),
    'last-modified': new Date(snap.fetched_at).toUTCString(),
    'x-ahtml-version': '0.1',
    'transfer-encoding': 'chunked',
    vary: 'Accept, Accept-Encoding',
  };
  if (encoding !== 'identity') h['content-encoding'] = encoding;
  return h;
}

async function encodedResponse(
  body: string,
  headers: Record<string, string>,
  encoding: Encoding,
): Promise<Response> {
  const h: Record<string, string> = {
    ...headers,
    vary: headers.vary ?? 'Accept-Encoding',
  };
  if (encoding === 'identity') {
    return new Response(body, { status: 200, headers: h });
  }
  const bytes = await compressBuffer(body, encoding);
  h['content-encoding'] = encoding;
  return new Response(bytes as unknown as BodyInit, { status: 200, headers: h });
}

function ensureDefaults(snap: Snapshot, config: AHTMLHonoConfig): Snapshot {
  if (config.policy && !snap.policy) snap.policy = config.policy;
  if (config.default_ttl && snap.ttl == null) snap.ttl = config.default_ttl;
  return snap;
}

function cacheControl(snap: Snapshot, config: AHTMLHonoConfig): string {
  const ttl = snap.ttl ?? config.default_ttl ?? 60;
  return `public, max-age=${ttl}, must-revalidate`;
}

function jsonResponse(payload: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'content-type': 'application/json',
      ...extra,
    },
  });
}

function errorResponse(status: number, code: string, detail: unknown): Response {
  return new Response(
    JSON.stringify({
      error: code,
      detail: detail instanceof Error ? detail.message : String(detail),
    }),
    { status, headers: { 'content-type': 'application/json' } },
  );
}

/**
 * Synthesize a catalog of snapshots for MCP/OpenAPI emission. Uses
 * `config.getAllSnapshots` when supplied; otherwise replays
 * `config.snapshotBuilder` over each declared route. Failures and nulls
 * are skipped — a partial catalog is preferable to a 500.
 */
async function collectSnapshots(
  config: AHTMLHonoConfig,
  req: Request,
): Promise<Snapshot[]> {
  if (config.getAllSnapshots) return await config.getAllSnapshots();
  const routes = config.routes ?? [];
  const out: Snapshot[] = [];
  for (const r of routes) {
    const segments = r.path.replace(/^\/+/, '').split('/').filter(Boolean);
    try {
      const s = await config.snapshotBuilder(segments, req);
      if (s) out.push(s);
    } catch {
      // Swallow: emitters must remain available even if one builder throws.
    }
  }
  return out;
}

/**
 * One snapshot for the A2A agent and the MCP server: the first catalog
 * snapshot (home by convention) re-addressed to the site origin, carrying
 * every distinct action id across all declared routes (first one wins on id
 * clashes).
 */
async function siteSnapshot(config: AHTMLHonoConfig, req: Request): Promise<Snapshot> {
  const snaps = await collectSnapshots(config, req);
  const root = snaps[0] ?? (await config.snapshotBuilder([], req));
  if (!root) throw new Error('no snapshot available for the A2A agent / MCP server');
  const seen = new Set<string>();
  const actions = [root, ...snaps.slice(1)]
    .flatMap((s) => s.actions)
    .filter((a) => !seen.has(a.id) && seen.add(a.id));
  return ensureDefaults({ ...root, url: config.site, actions }, config);
}

// ---------------------------------------------------------------------------
// Policy enforcement (inlined to avoid the @ahtmljs/next dep — same semantics)
// ---------------------------------------------------------------------------

interface PolicyDecision {
  deny: boolean;
  response: Response;
}
interface Bucket {
  tokens: number;
  last: number;
}
const _buckets = new Map<string, Bucket>();
const _ALLOW: PolicyDecision = { deny: false, response: new Response(null) };

function enforcePolicy(req: Request, config: AHTMLHonoConfig): PolicyDecision {
  if (config.policy?.agents_welcome === false) {
    return policyDeny(
      403,
      'agents_not_welcome',
      'this site has not opted into agent traffic',
    );
  }
  const limit = parseRateLimit(config.policy?.rate_limit);
  if (limit) {
    const key = clientKey(req);
    const ok = consume(key, limit);
    if (!ok) {
      return policyDeny(
        429,
        'rate_limited',
        `rate limit ${config.policy?.rate_limit} exceeded`,
      );
    }
  }
  return _ALLOW;
}

function policyDeny(status: number, code: string, message: string): PolicyDecision {
  return {
    deny: true,
    response: new Response(JSON.stringify({ error: code, message }), {
      status,
      headers: { 'content-type': 'application/json', 'x-ahtml-policy': code },
    }),
  };
}

function clientKey(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  const real = req.headers.get('x-real-ip');
  return (fwd?.split(',')[0]?.trim() || real || 'anon').toLowerCase();
}

function consume(key: string, limit: { tokens: number; windowMs: number }): boolean {
  const now = Date.now();
  let b = _buckets.get(key);
  if (!b) {
    b = { tokens: limit.tokens, last: now };
    _buckets.set(key, b);
  }
  const elapsed = Math.max(0, now - b.last);
  const refill = (elapsed / limit.windowMs) * limit.tokens;
  b.tokens = Math.min(limit.tokens, b.tokens + refill);
  b.last = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}

function parseRateLimit(s: string | undefined): { tokens: number; windowMs: number } | null {
  if (!s) return null;
  const m = s.match(/^(\d+)\/(s|sec|min|hr|hour)$/i);
  if (!m) return null;
  const tokens = parseInt(m[1]!, 10);
  const unit = m[2]!.toLowerCase();
  const windowMs = unit.startsWith('s') ? 1_000 : unit.startsWith('m') ? 60_000 : 3_600_000;
  return { tokens, windowMs };
}

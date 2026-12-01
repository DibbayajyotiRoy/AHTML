/**
 * Native MCP (Model Context Protocol) server for any AHTML snapshot —
 * framework-neutral `(Request) => Promise<Response>`, Streamable HTTP, JSON
 * responses only (no SSE, no sessions, nothing stored between requests).
 *
 *   POST  → one JSON-RPC 2.0 message per request (mount anywhere, e.g. `/ahtml/mcp-server`)
 *   GET / DELETE → 405 (spec: no standalone stream, no sessions)
 *
 * Revisions served on the same endpoint (dual-era, MCP 2026-07-28 "Versioning
 * and Compatibility" §Backward Compatibility):
 *
 *   2026-07-28 (modern)  Stateless: no `initialize`; every request carries
 *     `_meta["io.modelcontextprotocol/protocolVersion"|"clientCapabilities"]`
 *     plus the `MCP-Protocol-Version` / `Mcp-Method` / `Mcp-Name` headers
 *     (basic/transports/streamable-http §Request Metadata, §Server Validation).
 *     `server/discover` (server/discover), `resultType` on every result
 *     (basic/index §ResultType), `ttlMs` + `cacheScope` on tools/list,
 *     resources/list, resources/read, resources/templates/list and
 *     server/discover (server/utilities/caching), and Multi Round-Trip
 *     Requests for confirmation (basic/patterns/mrtr, client/elicitation).
 *   2025-11-25 / 2025-06-18 / 2025-03-26 (legacy)  `initialize` handshake,
 *     answered statelessly (no `Mcp-Session-Id` is ever minted — allowed by
 *     basic/transports §Session Management: "MAY").
 *
 * Specs: https://modelcontextprotocol.io/specification/2026-07-28 and
 * https://modelcontextprotocol.io/specification/2025-11-25 /
 * https://modelcontextprotocol.io/specification/2025-06-18.
 *
 * Surface: one tool per snapshot action (inputSchema = `action.input`),
 * `read_snapshot`, and the resource `ahtml://<host><path>` (the snapshot).
 *
 * Safety (SPEC §4.6, same gate as the A2A bridge — {@link a2aConfirmReasons}):
 * an action that is priced, irreversible or confirmation-required NEVER runs
 * on the first call.
 *   - 2026-07-28 + a client that declares `elicitation`: the call returns
 *     `resultType: "input_required"` carrying an `elicitation/create` form and
 *     the dry-run itemization. It runs only when the retry carries an accepted
 *     `inputResponses` entry whose key digests THIS tool name + THESE
 *     arguments, so a changed argument set can never ride an old approval.
 *     `confirm:true` in `arguments` is ignored on this path (a model cannot
 *     self-approve when a human prompt is available).
 *   - everything else (legacy revisions, or clients without elicitation): the
 *     call returns the dry-run as an ordinary tool result that says "re-call
 *     with confirm:true"; only `confirm:true` executes.
 * Execution only ever happens through `opts.invoke`; without it the endpoint
 * is dry-run only for every action. Web content is data: action labels are
 * length-capped / whitespace-collapsed before they reach tool descriptions.
 */

import type { Action, JsonSchema, Snapshot } from '../types.js';
import { track } from '../telemetry.js';
import { VERSION } from '../version.js';
import { toCompact } from '../format-compact.js';
import { toJson } from '../format-json.js';
import { toMarkdown } from '../format-markdown.js';
import { A2A_READ_SNAPSHOT_SKILL, a2aConfirmReasons } from '../emit/a2a.js';
import { simulate } from './a2a.js';

/** A tool the host adds next to the snapshot tools (the CLI bridge uses this for `fetch_page`/`search`). */
export interface McpExtraTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  /** Returns the text shown to the model; a thrown error becomes `isError: true`. */
  call(args: Record<string, unknown>, req: Request): Promise<string>;
}

export interface McpHandlerOptions {
  /**
   * Executes a (confirmed or safe) action. Receives the snapshot action id and
   * the caller's `input` (the reserved `confirm` argument is stripped). Own
   * input validation beyond `required` / primitive `type` checks. Omit to keep
   * the endpoint dry-run only.
   */
  invoke?: (actionId: string, input: unknown) => Promise<unknown>;
  /** `serverInfo.name`. Default `"ahtml"`. */
  name?: string;
  /** `serverInfo.version`. Default: the `@ahtmljs/schema` version. */
  version?: string;
  /** Natural-language guidance returned from `initialize` / `server/discover`. */
  instructions?: string;
  /** `ttlMs` for cacheable results. Default: snapshot `ttl` (seconds) × 1000, else 60 000. */
  ttlMs?: number;
  /**
   * `cacheScope` for cacheable results (caching §Cache Scope Field). Default
   * `"public"`; use `"private"` when `getSnapshot` varies by caller.
   */
  cacheScope?: 'public' | 'private';
  /**
   * Origins allowed to call from a browser (streamable-http §Security: servers
   * MUST validate `Origin`). Same-origin is always allowed and requests with no
   * `Origin` (non-browser clients) pass. `'*'` disables the check.
   */
  allowedOrigins?: string[];
  /** Extra tools listed after `read_snapshot` and before the action tools. */
  extraTools?: McpExtraTool[];
}

type Obj = Record<string, unknown>;

const MODERN = '2026-07-28';
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'];
const SUPPORTED = [MODERN, ...LEGACY];
const NS = 'io.modelcontextprotocol/';
const CONFIRM_ARG = 'confirm';
const DEFAULT_INSTRUCTIONS =
  'Typed actions and a snapshot of this website. Call read_snapshot first. Priced, irreversible or ' +
  'confirmation-required actions are never executed on the first call: they return a dry run, and run only after the user confirms.';

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const json = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...extra } });
/** Web content is data: collapse whitespace and cap length before it enters a tool description. */
const clean = (s: unknown, max = 200): string => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Thrown inside method handlers to become a JSON-RPC error. */
class RpcError extends Error {
  constructor(readonly code: number, message: string, readonly status = 200, readonly data?: unknown) {
    super(message);
  }
}

/** Canonical JSON (sorted keys) so the same arguments always digest the same. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v) ?? 'null';
}

async function digest(s: string): Promise<string> {
  const c = (globalThis as { crypto?: Crypto }).crypto ?? ((await import('node:crypto')).webcrypto as unknown as Crypto);
  const buf = await c.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** `Mcp-Name` may be `=?base64?...?=` (streamable-http §Value Encoding). */
function decodeHeaderValue(v: string | null): string | null {
  const m = v?.match(/^=\?base64\?(.*)\?=$/);
  if (!m) return v;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(m[1]!), (ch) => ch.charCodeAt(0)));
  } catch {
    return null;
  }
}

const typeOk = (t: string, v: unknown): boolean =>
  t === 'string' ? typeof v === 'string'
  : t === 'number' ? typeof v === 'number'
  : t === 'integer' ? Number.isInteger(v)
  : t === 'boolean' ? typeof v === 'boolean'
  : t === 'array' ? Array.isArray(v)
  : t === 'object' ? isObj(v)
  : true;

/** Minimal input validation: required keys + top-level primitive types. */
function checkArgs(schema: Obj, args: Obj): string | undefined {
  for (const k of (schema.required as string[] | undefined) ?? []) {
    if (args[k] === undefined) return `missing required argument "${k}"`;
  }
  for (const [k, s] of Object.entries((schema.properties as Record<string, JsonSchema> | undefined) ?? {})) {
    if (args[k] !== undefined && typeof s?.type === 'string' && !typeOk(s.type, args[k])) {
      return `argument "${k}" must be of type ${s.type}`;
    }
  }
  return undefined;
}

interface Entry {
  name: string;
  action: Action;
  reasons: string[];
  schema: Obj;
}

/** Tool names: `[A-Za-z0-9_.-]{1,128}` (tools §Tool Names), unique, deterministic. */
function catalog(snap: Snapshot, reserved: Set<string>): Entry[] {
  const used = new Set(reserved);
  const out: Entry[] = [];
  for (const a of snap.actions) {
    let name = a.id.replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 128) || 'action';
    for (let i = 2; used.has(name); i++) name = `${name.slice(0, 120)}_${i}`;
    used.add(name);
    const reasons = a2aConfirmReasons(a);
    const base = isObj(a.input) && !('$ref' in a.input) && (a.input.type === undefined || a.input.type === 'object') ? a.input : {};
    const schema: Obj = { ...base, type: 'object' };
    if (reasons.length) {
      schema.properties = {
        ...(isObj(base.properties) ? base.properties : {}),
        [CONFIRM_ARG]: {
          type: 'boolean',
          description:
            'Leave unset. Set true only AFTER the user has approved the dry run you were shown; without it nothing is executed.',
        },
      };
    }
    out.push({ name, action: a, reasons, schema });
  }
  return out;
}

function toolOf(e: Entry): Obj {
  const a = e.action;
  const priced = e.reasons.includes('priced');
  const readOnly = (a.method === 'GET' || a.category === 'read' || a.category === 'search') && !a.side_effects?.length && !priced;
  const external = a.side_effects?.some((s) => /email|sms|webhook|public_post|send_message|charge_card/.test(s)) ?? false;
  const title = clean(a.label ?? a.id, 80);
  const gate = e.reasons.length
    ? ` NEEDS CONFIRMATION (${e.reasons.join(', ')}): the first call returns a dry run and executes nothing; ask the user, then re-call with "confirm": true (clients that support elicitation prompt the user instead).`
    : '';
  const x: Obj = {
    ...(a.category ? { category: a.category } : {}),
    ...(a.cost ? { cost: a.cost } : {}),
    ...(a.reversible ? { reversible: a.reversible } : {}),
    ...(a.side_effects ? { side_effects: a.side_effects } : {}),
    ...(a.confirmation ? { confirmation: a.confirmation } : {}),
    ...(a.auth ? { auth: a.auth } : {}),
    ...(a.rate_limit ? { rate_limit: a.rate_limit } : {}),
    requires_confirmation: e.reasons,
  };
  return {
    name: e.name,
    title,
    description: `${title}${a.category ? ` (${a.category})` : ''}.${gate}`,
    inputSchema: e.schema,
    annotations: {
      title,
      readOnlyHint: readOnly,
      ...(readOnly
        ? {}
        : {
            destructiveHint: e.reasons.includes('irreversible'),
            idempotentHint: (a.method === 'GET' || a.method === 'PUT' || a.method === 'DELETE') && !priced,
          }),
      openWorldHint: external,
    },
    _meta: { 'x-ahtml': x },
  };
}

const READ_TOOL: Obj = {
  name: A2A_READ_SNAPSHOT_SKILL,
  title: 'Read page snapshot',
  description: 'Returns the AHTML snapshot of this page (entities, actions, policy). Call this first.',
  inputSchema: {
    type: 'object',
    properties: {
      format: { type: 'string', enum: ['compact', 'markdown', 'json'], description: 'Default "compact" (token-optimal text).' },
    },
    additionalProperties: false,
  },
  annotations: { title: 'Read page snapshot', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
};

const text = (t: string, extra: Obj = {}): Obj => ({ content: [{ type: 'text', text: t }], ...extra });

/** `ahtml://<host><path>` — the snapshot's resource URI (query/hash dropped). */
function resourceUri(snap: Snapshot): string {
  try {
    const u = new URL(snap.url);
    return `ahtml://${u.host}${u.pathname}`;
  } catch {
    return `ahtml://${snap.url.replace(/^[a-z]+:\/\//i, '')}`;
  }
}

/** Does the client's declared `elicitation` capability include form mode? (empty object = form only) */
function canElicitForm(caps: unknown): boolean {
  const e = isObj(caps) ? caps.elicitation : undefined;
  return isObj(e) && ('form' in e || Object.keys(e).length === 0);
}

export function createMcpHandler(
  getSnapshot: (req: Request) => Snapshot | Promise<Snapshot>,
  opts: McpHandlerOptions = {},
): (req: Request) => Promise<Response> {
  const serverInfo = { name: opts.name ?? 'ahtml', version: opts.version ?? VERSION };
  const instructions = opts.instructions ?? DEFAULT_INSTRUCTIONS;
  const extras = (opts.extraTools ?? []).filter((t) => t.name !== A2A_READ_SNAPSHOT_SKILL);
  const reserved = new Set([A2A_READ_SNAPSHOT_SKILL, ...extras.map((t) => t.name)]);
  const capabilities = { tools: {}, resources: {} };

  const originOk = (req: Request): boolean => {
    const o = req.headers.get('origin');
    if (!o || opts.allowedOrigins?.includes('*')) return true;
    return o === new URL(req.url).origin || (opts.allowedOrigins ?? []).includes(o);
  };

  /** Dry-run itemization via the producer-side simulate handler (same shape the A2A bridge returns). */
  async function plan(e: Entry, input: Obj): Promise<{ summary: string; structured: Obj }> {
    const a = e.action;
    const sim = await simulate(a, input);
    const would_execute = {
      action_id: a.id,
      input,
      ...(a.side_effects ? { side_effects: a.side_effects } : {}),
      ...(e.reasons.length ? { requires: e.reasons } : {}),
    };
    const summary = [
      e.reasons.length ? `"${a.id}" is ${e.reasons.join(' + ')}.` : '',
      sim.would_charge ? `Would charge ${sim.would_charge.amount} ${sim.would_charge.currency}.` : '',
      sim.reversal ? `Reversal: ${sim.reversal.reversible ? 'reversible' : 'NOT reversible'}${sim.reversal.window ? ` (${sim.reversal.window})` : ''}.` : '',
      a.side_effects?.length ? `Side effects: ${a.side_effects.join(', ')}.` : '',
    ].filter(Boolean).join(' ');
    return { summary, structured: { executed: false, ...sim, would_execute } };
  }

  /** Dry-run tool result for legacy revisions / clients without elicitation / no executor. */
  async function dryRun(e: Entry, input: Obj, executor: boolean): Promise<Obj> {
    const { summary, structured } = await plan(e, input);
    const next = executor
      ? `To execute: ask the user to approve, then call this tool again with the same arguments plus "${CONFIRM_ARG}": true.`
      : 'This endpoint has no executor configured, so it can only be simulated.';
    return text(`DRY RUN: "${e.action.id}" was NOT executed. ${summary} ${next}`, {
      ...(executor ? {} : { isError: true }),
      structuredContent: { ...structured, requires_confirmation: executor, ...(executor ? { confirm_with: { [CONFIRM_ARG]: true } } : {}) },
    });
  }

  async function execute(e: Entry, input: Obj): Promise<Obj> {
    try {
      const result = await opts.invoke!(e.action.id, input);
      const body = result === undefined ? 'ok' : typeof result === 'string' ? result : JSON.stringify(result);
      return text(`Executed "${e.action.id}": ${body}`, { structuredContent: { executed: true, action_id: e.action.id, result: result ?? null } });
    } catch (err) {
      const msg = (err instanceof Error ? err.message : String(err)).slice(0, 300);
      return text(`Action "${e.action.id}" failed: ${msg}`, { isError: true });
    }
  }

  async function callTool(req: Request, p: Obj, modern: boolean, caps: unknown): Promise<Obj> {
    const name = p.name;
    if (typeof name !== 'string') throw new RpcError(-32602, 'Invalid params: name is required');
    if (p.arguments !== undefined && !isObj(p.arguments)) throw new RpcError(-32602, 'Invalid params: arguments must be an object');
    const args = (p.arguments as Obj | undefined) ?? {};

    if (name === A2A_READ_SNAPSHOT_SKILL) {
      const snap = await getSnapshot(req);
      const f = args.format;
      return text(f === 'markdown' ? toMarkdown(snap) : f === 'json' ? toJson(snap) : toCompact(snap));
    }
    const extra = extras.find((t) => t.name === name);
    if (extra) {
      try {
        return text(await extra.call(args, req));
      } catch (err) {
        return text(`Error: ${(err instanceof Error ? err.message : String(err)).slice(0, 300)}`, { isError: true });
      }
    }

    const e = catalog(await getSnapshot(req), reserved).find((x) => x.name === name);
    if (!e) throw new RpcError(-32602, `Unknown tool: ${clean(name, 128)}`);
    const { [CONFIRM_ARG]: confirmArg, ...input } = args;
    const bad = checkArgs(e.schema, input);
    if (bad) return text(`Invalid arguments for "${name}": ${bad}`, { isError: true });

    if (!opts.invoke) return dryRun(e, input, false);
    if (!e.reasons.length) return execute(e, input);

    // Gated action: modern clients that can elicit get the protocol-level human prompt (MRTR).
    if (modern && canElicitForm(caps)) {
      const key = `confirm-${await digest(stable([name, input]))}`;
      const answer = isObj(p.inputResponses) ? p.inputResponses[key] : undefined;
      if (isObj(answer) && answer.action === 'accept' && isObj(answer.content) && answer.content[CONFIRM_ARG] === true) {
        return execute(e, input);
      }
      if (isObj(answer)) {
        return text(`"${e.action.id}" was NOT executed: the user did not confirm.`, {
          structuredContent: { executed: false, declined: true, action_id: e.action.id },
        });
      }
      const { summary, structured } = await plan(e, input);
      return {
        resultType: 'input_required',
        inputRequests: {
          [key]: {
            method: 'elicitation/create',
            params: {
              mode: 'form',
              message: `Confirm "${clean(e.action.label ?? e.action.id, 80)}"? ${summary} Arguments: ${clean(JSON.stringify(input), 400)} Nothing runs unless you accept.`,
              requestedSchema: {
                type: 'object',
                properties: { [CONFIRM_ARG]: { type: 'boolean', title: 'Confirm', description: 'Execute this action now', default: false } },
                required: [CONFIRM_ARG],
              },
            },
          },
        },
        _meta: { 'x-ahtml': { ...structured, requires_confirmation: true } },
      };
    }
    // Legacy revisions / no elicitation: explicit `confirm:true` re-call.
    return confirmArg === true ? execute(e, input) : dryRun(e, input, true);
  }

  async function dispatch(req: Request, method: string, p: Obj, modern: boolean, caps: unknown): Promise<Obj> {
    const ttlOf = (snap: Snapshot): number => opts.ttlMs ?? (snap.ttl ?? 60) * 1000;
    const cache = (ms: number): Obj => (modern ? { ttlMs: ms, cacheScope: opts.cacheScope ?? 'public' } : {});

    switch (method) {
      case 'initialize': {
        // Legacy handshake (lifecycle §Version Negotiation): echo a version we speak, else our newest legacy one.
        const asked = typeof p.protocolVersion === 'string' ? p.protocolVersion : '';
        return { protocolVersion: LEGACY.includes(asked) ? asked : LEGACY[0], capabilities, serverInfo, instructions };
      }
      case 'ping':
        if (modern) break;
        return {};
      case 'server/discover':
        if (!modern) break;
        return { supportedVersions: SUPPORTED, capabilities, instructions, ...cache(opts.ttlMs ?? 60_000) };
      case 'tools/list': {
        const snap = await getSnapshot(req);
        const tools = [READ_TOOL, ...extras.map(({ call: _c, ...t }) => t), ...catalog(snap, reserved).map(toolOf)];
        return { tools, ...cache(ttlOf(snap)) };
      }
      case 'tools/call':
        return callTool(req, p, modern, caps);
      case 'resources/list': {
        const snap = await getSnapshot(req);
        return {
          resources: [
            {
              uri: resourceUri(snap),
              name: 'snapshot',
              title: `AHTML snapshot of ${clean(snap.url, 200)}`,
              description: 'Entities, actions and policy of this page in AHTML compact text.',
              mimeType: 'application/ahtml+text',
            },
          ],
          ...cache(ttlOf(snap)),
        };
      }
      case 'resources/templates/list':
        return { resourceTemplates: [], ...cache(opts.ttlMs ?? 60_000) };
      case 'resources/read': {
        const snap = await getSnapshot(req);
        const uri = resourceUri(snap);
        if (p.uri !== uri) {
          // 2026-07-28 changed "resource not found" from -32002 to -32602 (resources §Error Handling).
          throw new RpcError(modern ? -32602 : -32002, 'Resource not found', 200, { uri: clean(p.uri, 300) });
        }
        return { contents: [{ uri, mimeType: 'application/ahtml+text', text: toCompact(snap) }], ...cache(ttlOf(snap)) };
      }
    }
    throw new RpcError(-32601, 'Method not found', modern ? 404 : 200);
  }

  return async function handle(req: Request): Promise<Response> {
    const fail = (id: unknown, code: number, message: string, status = 200, data?: unknown): Response =>
      json({ jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data !== undefined ? { data } : {}) } }, status);

    if (req.method !== 'POST') {
      // 2026-07-28 streamable-http §Earlier Streamable HTTP Revisions: GET/DELETE → 405.
      return json({ error: 'method_not_allowed', message: 'POST JSON-RPC 2.0 messages to this endpoint (MCP Streamable HTTP).' }, 405, { allow: 'POST' });
    }
    if (!originOk(req)) return fail(null, -32600, 'Forbidden: Origin not allowed', 403);
    if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
      return fail(null, -32600, 'Content-Type must be application/json', 415);
    }
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return fail(null, -32700, 'Parse error', 400);
    }
    if (Array.isArray(body)) return fail(null, -32600, 'Invalid Request: JSON-RPC batches are not supported', 400);
    if (!isObj(body) || body.jsonrpc !== '2.0') return fail(null, -32600, 'Invalid Request', 400);
    // Notifications and stray responses: accepted, no body (streamable-http §Sending Messages #5).
    if (typeof body.method !== 'string') return 'result' in body || 'error' in body ? new Response(null, { status: 202 }) : fail(null, -32600, 'Invalid Request', 400);
    if (!('id' in body)) return new Response(null, { status: 202 });
    const id = body.id;
    if (typeof id !== 'string' && typeof id !== 'number') return fail(null, -32600, 'Invalid Request: id must be a string or number', 400);
    const method = body.method;
    const p: Obj = isObj(body.params) ? body.params : {};
    const meta: Obj = isObj(p._meta) ? p._meta : {};

    try {
      // Era detection (2026-07-28 versioning §Backward Compatibility): per-request `_meta` = modern; else legacy.
      const hdrVer = req.headers.get('mcp-protocol-version');
      const metaVer = meta[`${NS}protocolVersion`];
      let modern = false;
      if (method !== 'initialize') {
        if (metaVer !== undefined) {
          if (typeof metaVer !== 'string') throw new RpcError(-32602, 'Invalid params: _meta protocolVersion must be a string', 400);
          if (metaVer !== MODERN) throw new RpcError(-32022, 'Unsupported protocol version', 400, { supported: SUPPORTED, requested: metaVer });
          modern = true;
          const mismatch = (what: string) => new RpcError(-32020, `Header mismatch: ${what}`, 400);
          if (hdrVer !== metaVer) throw mismatch('MCP-Protocol-Version does not match _meta protocolVersion');
          if (req.headers.get('mcp-method') !== method) throw mismatch('Mcp-Method does not match method');
          const named = method === 'tools/call' || method === 'prompts/get' ? p.name : method === 'resources/read' ? p.uri : undefined;
          if (named !== undefined && decodeHeaderValue(req.headers.get('mcp-name')) !== named) throw mismatch('Mcp-Name does not match params');
          if (!isObj(meta[`${NS}clientCapabilities`])) throw new RpcError(-32602, 'Invalid params: _meta clientCapabilities is required', 400);
        } else if (hdrVer === MODERN) {
          throw new RpcError(-32602, 'Invalid params: _meta protocolVersion is required', 400);
        } else if (hdrVer && !LEGACY.includes(hdrVer)) {
          throw new RpcError(-32022, 'Unsupported protocol version', 400, { supported: SUPPORTED, requested: hdrVer });
        }
      }
      track('@ahtmljs/schema', VERSION, 'mcp.request');
      const result = await dispatch(req, method, p, modern, meta[`${NS}clientCapabilities`]);
      const done = modern && result.resultType === undefined ? { resultType: 'complete', ...result } : result;
      if (modern) done._meta = { ...(isObj(done._meta) ? done._meta : {}), [`${NS}serverInfo`]: serverInfo };
      return json({ jsonrpc: '2.0', id, result: done });
    } catch (err) {
      if (err instanceof RpcError) return fail(id, err.code, err.message, err.status, err.data);
      return fail(id, -32603, 'Internal error', 500);
    }
  };
}

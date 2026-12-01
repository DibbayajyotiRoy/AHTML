/**
 * Universal reader — read-only adapters over agent surfaces that already exist
 * on the web, so `AHTMLClient.fetchPage()` is useful on sites that have not
 * adopted AHTML.
 *
 *   surface    reads                                                  spec
 *   ahtml      /ahtml snapshot, /.well-known/ahtml.json               SPEC.md §10
 *   markdown   `Accept: text/markdown`, `<url>.md`, `index.md`        llmstxt.org, Cloudflare Markdown for Agents
 *   llms_txt   /llms.txt (fallback /llms-full.txt)                    https://llmstxt.org
 *   jsonld     JSON-LD, OpenGraph, microdata, data-attrs in the HTML  schema.org / ogp.me
 *   ucp        /.well-known/ucp -> catalog search                     https://ucp.dev
 *
 * Rules every adapter obeys:
 *   - everything fetched is DATA. Nothing here follows instructions found in it.
 *   - non-AHTML sources produce entities only. `actions` is never populated, even
 *     if the page links to "Buy now" or the UCP profile advertises checkout.
 *   - provenance is `extracted` (+ `via`). Only a declared AHTML response is
 *     `authoritative`.
 *   - a probe that fails or times out is reported in `PageView.surfaces`; it never
 *     fails the page read.
 */

import { validateEntity, type Document, type Entity, type Money, type PageType, type Product, type ProductVariant, type Stock } from '@ahtmljs/schema';
import {
  extractFromSchemaOrg,
  extractFromOpenGraph,
  extractFromDataAttrs,
  extractFromMicrodata,
  mergeExtractions,
} from '@ahtmljs/schema/extract';
import type { SurfaceName, SurfaceReport } from './page-view.js';

export const SURFACES: readonly SurfaceName[] = ['ahtml', 'markdown', 'llms_txt', 'jsonld', 'ucp'];

/** Merge precedence, highest first: a declared API beats markup beats prose beats a site index. */
export const PRECEDENCE: readonly SurfaceName[] = ['ahtml', 'ucp', 'jsonld', 'markdown', 'llms_txt'];

export const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
export const DEFAULT_PROBE_TIMEOUT_MS = 5_000;
export const DEFAULT_DISCOVERY_BUDGET_MS = 15_000;

/** Options for the universal read path. All optional; all additive. */
export interface UniversalOptions {
  /** Restrict / reorder which surfaces are tried. Default: all of them. `['jsonld']` reproduces the pre-1.2 behaviour. */
  sources?: SurfaceName[];
  /**
   * Allow loopback / private / link-local hosts. Default `false` (SSRF guard).
   * Set it for local development or trusted intranets only.
   */
  allowPrivateNetwork?: boolean;
  /** Max decoded bytes per response. Default 5 MiB. */
  maxBytes?: number;
  /** Timeout for each discovery probe (not the page itself). Default 5000 ms. */
  probeTimeoutMs?: number;
  /** Total wall-clock budget for all discovery probes after the page itself. Default 15000 ms. */
  discoveryBudgetMs?: number;
  /** UCP catalog read. Without `query` and `agentProfile` the profile is detected but no catalog call is made. */
  ucp?: UcpOptions;
}

export interface UcpOptions {
  /**
   * URL of YOUR platform's UCP profile. The UCP REST/MCP bindings require every
   * request to carry it (`UCP-Agent: profile="..."`); the client never invents one.
   */
  agentProfile?: string;
  /** Free-text catalog search. UCP search needs a query or filter; none is derived from the URL. */
  query?: string;
  /** Max products. Default 10, hard cap 50. */
  limit?: number;
}

export interface SendInit {
  method?: 'GET' | 'POST';
  headers: Record<string, string>;
  body?: string;
  /** Override the per-probe timeout (ms). */
  timeoutMs?: number;
}

/** Guarded, time-boxed request supplied by the client. Throws on guard / network failure. */
export type Send = (url: string, init: SendInit) => Promise<Response>;

export interface ProbeContext {
  send: Send;
  page: URL;
  allowPrivateNetwork: boolean;
  /** Headers for secondary probes: identity only, never the caller's bearer token. */
  headers: (accept: string) => Record<string, string>;
}

export interface ProbeResult {
  report: SurfaceReport;
  entities: Entity[];
  pageType?: PageType;
}

// --- helpers ----------------------------------------------------------------

export function slug(s: string): string {
  const out = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return out || 'page';
}

const isMarkdownType = (ct: string) => /^text\/(x-)?markdown\b/i.test(ct);
const looksLikeHtml = (t: string) => /^\s*<(!doctype|html|head|body|\?xml)/i.test(t);

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function errDetail(err: unknown): string {
  if (err instanceof Error) return err.message.slice(0, 160);
  return 'request failed';
}

/** Run a probe; any failure becomes a not-found report instead of an exception. */
export async function safeProbe(
  surface: SurfaceName,
  url: string | undefined,
  fn: () => Promise<ProbeResult>,
): Promise<ProbeResult> {
  try {
    return await fn();
  } catch (err) {
    return { report: { surface, found: false, used: false, ...(url && { url }), detail: errDetail(err) }, entities: [] };
  }
}

const notFound = (surface: SurfaceName, url: string, detail: string): ProbeResult => ({
  report: { surface, found: false, used: false, url, detail },
  entities: [],
});

// --- markdown ----------------------------------------------------------------

function parseFrontmatter(text: string): { meta: Record<string, string>; body: string } {
  const m = /^---\r?\n([\s\S]{0,4000}?)\r?\n---[ \t]*(\r?\n|$)/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta: Record<string, string> = {};
  for (const line of m[1]!.split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (kv) meta[kv[1]!.toLowerCase()] = kv[2]!.trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  return { meta, body: text.slice(m[0].length) };
}

/** A markdown page body becomes ONE document entity. The text is stored verbatim, as data. */
export function markdownDocument(page: URL, text: string): Document {
  const { meta, body } = parseFrontmatter(text);
  const content = body.trim();
  const h1 = /^#\s+(.+?)\s*#*\s*$/m.exec(content)?.[1];
  const tail = page.pathname.split('/').filter(Boolean).pop() ?? '';
  const last = safeDecode(tail).replace(/\.(md|html?)$/i, '');
  const title = meta.title || h1 || last || page.hostname;
  return {
    id: `document:${slug(page.pathname === '/' ? 'index' : page.pathname)}`,
    type: 'document',
    title,
    ...(meta.description && { summary: meta.description }),
    content,
    word_count: content ? content.split(/\s+/).length : 0,
    canonical_url: page.href,
  };
}

/** Did the page URL itself answer with markdown (content negotiation, or a `.md` URL served as text/plain)? */
export function isMarkdownResponse(contentType: string, page: URL, body: string): boolean {
  if (looksLikeHtml(body) || !body.trim()) return false;
  return isMarkdownType(contentType) || (/^text\/plain\b/i.test(contentType) && /\.(md|markdown)$/i.test(page.pathname));
}

export function markdownReport(url: string): SurfaceReport {
  return { surface: 'markdown', found: true, used: true, url };
}

/** `https://x/docs/a` -> `https://x/docs/a.md`; `https://x/docs/` -> `https://x/docs/index.md`. */
export function markdownCandidate(page: URL): string | null {
  if (/\.(md|markdown|txt)$/i.test(page.pathname)) return null;
  const u = new URL(page.origin);
  u.pathname = page.pathname.endsWith('/') ? `${page.pathname}index.md` : `${page.pathname}.md`;
  return u.href;
}

export async function probeMarkdownSuffix(ctx: ProbeContext): Promise<ProbeResult> {
  const url = markdownCandidate(ctx.page);
  if (!url) return notFound('markdown', ctx.page.href, 'URL is already a text document');
  return safeProbe('markdown', url, async () => {
    const res = await ctx.send(url, { headers: ctx.headers('text/markdown, text/plain;q=0.5') });
    if (!res.ok) return notFound('markdown', url, `HTTP ${res.status}`);
    const ct = res.headers.get('content-type') ?? '';
    const text = await res.text();
    // SPAs answer every path with 200 text/html; plain-text hosts (S3, raw git) label .md as text/plain.
    if (!(isMarkdownType(ct) || /^text\/plain\b/i.test(ct)) || looksLikeHtml(text) || !text.trim()) {
      return notFound('markdown', url, `not markdown (${ct || 'no content-type'})`);
    }
    return { report: markdownReport(url), entities: [markdownDocument(ctx.page, text)], pageType: 'document' };
  });
}

// --- llms.txt ----------------------------------------------------------------

const MAX_LLMS_LINKS = 200; // ponytail: a plain cap; paginate if a real site needs more than 200 index links

/** Parse the llmstxt.org format: H1 title, `>` summary, details, `##` sections of `- [name](url): notes`. */
export function parseLlmsTxt(text: string, fileUrl: string): Document[] {
  const lines = text.split(/\r?\n/);
  let title = '';
  const summary: string[] = [];
  const details: string[] = [];
  let section = '';
  let inSections = false;
  const links: Document[] = [];
  const used = new Set<string>();

  for (const line of lines) {
    const h2 = /^##\s+(.+?)\s*$/.exec(line);
    if (h2) {
      inSections = true;
      section = h2[1]!;
      continue;
    }
    if (!inSections) {
      const h1 = /^#\s+(.+?)\s*$/.exec(line);
      if (h1 && !title) title = h1[1]!;
      else if (line.startsWith('>')) summary.push(line.replace(/^>\s?/, ''));
      else if (line.trim() && !h1) details.push(line.trim());
      continue;
    }
    const item = /^\s*[-*+]\s+\[([^\]]+)\]\(\s*([^)\s]+)[^)]*\)\s*(?::\s*(.*))?$/.exec(line);
    if (!item || links.length >= MAX_LLMS_LINKS) continue;
    let href: URL;
    try {
      href = new URL(item[2]!, fileUrl);
    } catch {
      continue;
    }
    if (href.protocol !== 'http:' && href.protocol !== 'https:') continue;
    let id = `document:llms-${slug(item[1]!)}`;
    for (let n = 2; used.has(id); n++) id = `document:llms-${slug(item[1]!)}-${n}`;
    used.add(id);
    links.push({
      id,
      type: 'document',
      title: item[1]!,
      ...(item[3] && { summary: item[3].trim() }),
      canonical_url: href.href,
      ...(section && { tags: [section] }),
    });
  }

  const root: Document = {
    id: 'document:llms-txt',
    type: 'document',
    title: title || new URL(fileUrl).hostname,
    ...(summary.length && { summary: summary.join(' ').trim() }),
    ...(details.length && { content: details.join('\n') }),
    canonical_url: fileUrl,
  };
  return [root, ...links];
}

export async function probeLlmsTxt(ctx: ProbeContext): Promise<ProbeResult> {
  const first = `${ctx.page.origin}/llms.txt`;
  return safeProbe('llms_txt', first, async () => {
    // Report the most informative miss: a size-cap or content-type failure beats a plain 404.
    let miss: ProbeResult | undefined;
    const fail = (url: string, detail: string) => {
      if (!miss || (miss.report.detail === 'HTTP 404' && detail !== 'HTTP 404')) miss = notFound('llms_txt', url, detail);
    };
    for (const url of [first, `${ctx.page.origin}/llms-full.txt`]) {
      try {
        const res = await ctx.send(url, { headers: ctx.headers('text/plain, text/markdown;q=0.9') });
        if (!res.ok) {
          fail(url, `HTTP ${res.status}`);
          continue;
        }
        const ct = res.headers.get('content-type') ?? '';
        const text = await res.text();
        if (/html/i.test(ct) || looksLikeHtml(text) || !text.trim()) {
          fail(url, `not llms.txt (${ct || 'no content-type'})`);
          continue;
        }
        return { report: { surface: 'llms_txt', found: true, used: true, url }, entities: parseLlmsTxt(text, url) };
      } catch (err) {
        fail(url, errDetail(err));
      }
    }
    return miss!;
  });
}

// --- JSON-LD / OpenGraph / microdata ----------------------------------------

/** The pre-existing HTML extractors, unchanged. Extracted actions are discarded: markup is untrusted. */
export function extractFromHtml(html: string, pageUrl: string): ProbeResult {
  const merged = mergeExtractions([
    extractFromDataAttrs(html),
    extractFromSchemaOrg(html),
    extractFromMicrodata(html),
    extractFromOpenGraph(html),
  ]);
  const used = merged.entities.length > 0;
  return {
    report: {
      surface: 'jsonld',
      found: used,
      used,
      url: pageUrl,
      ...(!used && { detail: 'no structured data in the HTML' }),
    },
    entities: merged.entities,
    ...(merged.page_type && { pageType: merged.page_type as PageType }),
  };
}

// --- /.well-known/ahtml.json -------------------------------------------------

/**
 * Where does the AHTML manifest say this page's snapshot lives? Returns null when
 * it names nothing usable. The URL must be same-origin as the page: a manifest is
 * data, and must not be able to redirect the reader (or its bearer token) elsewhere.
 */
export function manifestSnapshotUrl(manifest: unknown, page: URL): string | null {
  if (!manifest || typeof manifest !== 'object') return null;
  const m = manifest as { ahtml?: unknown; snapshot_url_template?: unknown; routes?: unknown };
  if (typeof m.ahtml !== 'string') return null;
  const routes = Array.isArray(m.routes) ? (m.routes as { path?: unknown; snapshot_url?: unknown }[]) : [];
  const route = routes.find((r) => r && r.path === page.pathname && typeof r.snapshot_url === 'string');
  const raw =
    (route?.snapshot_url as string | undefined) ??
    (typeof m.snapshot_url_template === 'string' && m.snapshot_url_template.includes('{path}')
      ? m.snapshot_url_template.replace('{path}', page.pathname.replace(/^\//, ''))
      : undefined);
  if (!raw) return null;
  try {
    const u = new URL(raw, page);
    return u.origin === page.origin ? u.href : null;
  } catch {
    return null;
  }
}

// --- UCP ----------------------------------------------------------------------

const UCP_SERVICE = 'dev.ucp.shopping';
const UCP_CATALOG_SEARCH = 'dev.ucp.shopping.catalog.search';

interface UcpBinding {
  transport?: unknown;
  endpoint?: unknown;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

function minorUnitExponent(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/** UCP prices are `{ amount, currency }` with `amount` in ISO 4217 minor units; AHTML `Money` is major units. */
function ucpMoney(v: unknown): Money | undefined {
  if (!isObj(v) || typeof v.amount !== 'number' || !Number.isFinite(v.amount)) return undefined;
  const currency = str(v.currency)?.toUpperCase();
  if (!currency || !/^[A-Z]{3}$/.test(currency)) return undefined;
  const exp = minorUnitExponent(currency);
  return { amount: Math.round(v.amount) / 10 ** exp, currency };
}

function ucpStock(v: unknown): Stock | undefined {
  if (!isObj(v)) return undefined;
  switch (v.status) {
    case 'in_stock':
    case 'out_of_stock':
    case 'preorder':
    case 'discontinued':
      return { status: v.status };
  }
  if (v.status === undefined && typeof v.available === 'boolean') return { status: v.available ? 'in_stock' : 'out_of_stock' };
  return undefined; // incl. "backorder": no honest AHTML equivalent
}

const httpUrl = (v: unknown): string | undefined => {
  const s = str(v);
  if (!s) return undefined;
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : undefined;
  } catch {
    return undefined;
  }
};

/** Map one UCP Product (https://ucp.dev/latest/specification/reference/) to an AHTML Product. Read-only: no actions. */
export function ucpProduct(p: unknown): Product | null {
  if (!isObj(p)) return null;
  const id = str(p.id);
  const name = str(p.title);
  if (!id || !name) return null;

  const desc = isObj(p.description) ? str(p.description.plain) ?? str(p.description.markdown) : str(p.description);
  const range = isObj(p.price_range) ? p.price_range : {};
  const min = ucpMoney(range.min);
  const max = ucpMoney(range.max);
  const list = isObj(p.list_price_range) ? ucpMoney(p.list_price_range.min) : undefined;

  const variants: ProductVariant[] = [];
  for (const v of Array.isArray(p.variants) ? p.variants : []) {
    if (!isObj(v) || !str(v.id)) continue;
    const price = ucpMoney(v.price);
    const stock = ucpStock(v.availability);
    variants.push({
      id: `variant:${slug(String(v.id))}`,
      name: str(v.title) ?? name,
      ...(price && { price }),
      ...(stock && { stock }),
    });
  }

  const images = (Array.isArray(p.media) ? p.media : []).flatMap((m) => {
    if (!isObj(m) || m.type !== 'image') return [];
    const url = httpUrl(m.url);
    return url
      ? [{ url, ...(str(m.alt_text) && { alt: str(m.alt_text)! }), ...(typeof m.width === 'number' && { width: m.width }), ...(typeof m.height === 'number' && { height: m.height }) }]
      : [];
  });

  const attributes: Record<string, string | number | boolean> = { ucp_product_id: id };
  const pageUrl = httpUrl(p.url);
  if (pageUrl) attributes.url = pageUrl;
  if (min && max && max.amount !== min.amount) attributes.price_max = max.amount; // `price` is then the lowest variant price
  const rating = isObj(p.rating) ? p.rating : undefined;
  const stock = variants.length === 1 ? variants[0]!.stock : undefined;

  return {
    id: `product:${slug(id)}`,
    type: 'product',
    name,
    ...(desc && { description: desc }),
    ...(min && { price: min }),
    ...(list && { list_price: list }),
    ...(stock && { stock }),
    ...(variants.length && { variants }),
    ...(images.length && { images }),
    ...(rating && rating.scale_max === 5 && typeof rating.value === 'number' && typeof rating.count === 'number' && { rating: { average: rating.value, count: rating.count } }),
    attributes,
  };
}

function ucpRequestId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * UCP discovery: GET `/.well-known/ucp` (https://ucp.dev/latest/specification/overview/).
 * The profile is public. A catalog read is made only when the caller supplies a
 * `query` AND their own `agentProfile`, because the REST and MCP bindings require
 * `UCP-Agent: profile="<platform profile>"` on every request.
 */
export async function probeUcp(ctx: ProbeContext, opts: UcpOptions = {}): Promise<ProbeResult> {
  const profileUrl = `${ctx.page.origin}/.well-known/ucp`;
  return safeProbe('ucp', profileUrl, async () => {
    const res = await ctx.send(profileUrl, { headers: ctx.headers('application/json') });
    if (!res.ok) return notFound('ucp', profileUrl, `HTTP ${res.status}`);
    let doc: unknown;
    try {
      doc = JSON.parse(await res.text());
    } catch {
      return notFound('ucp', profileUrl, 'not JSON');
    }
    const ucp = isObj(doc) && isObj(doc.ucp) ? doc.ucp : undefined;
    if (!ucp || typeof ucp.version !== 'string' || !isObj(ucp.services)) {
      return notFound('ucp', profileUrl, 'not a UCP business profile');
    }
    const seen = (detail: string): ProbeResult => ({
      report: { surface: 'ucp', found: true, used: false, url: profileUrl, detail },
      entities: [],
    });

    if (!opts.query) return seen('UCP profile found; pass ucp.query (and ucp.agentProfile) to read the catalog');
    if (!opts.agentProfile) return seen('catalog needs your platform profile: pass ucp.agentProfile (sent as UCP-Agent)');
    if (!isObj(ucp.capabilities) || !(UCP_CATALOG_SEARCH in ucp.capabilities)) {
      return seen(`profile does not advertise ${UCP_CATALOG_SEARCH}`);
    }

    const raw = ucp.services[UCP_SERVICE];
    const bindings = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(isObj) as UcpBinding[];
    const pick = (t: string) => bindings.find((b) => b.transport === t && typeof b.endpoint === 'string');
    const rest = pick('rest');
    const mcp = rest ? undefined : pick('mcp');
    const binding = rest ?? mcp;
    if (!binding) return seen('no usable REST or MCP shopping binding in the profile');

    const endpoint = new URL(binding.endpoint as string, profileUrl);
    if (endpoint.protocol !== 'https:' && !ctx.allowPrivateNetwork) return seen('UCP requires HTTPS; endpoint is not https');

    const limit = Math.min(50, Math.max(1, Math.floor(opts.limit ?? 10)));
    const agent = `profile="${opts.agentProfile.replace(/"/g, '')}"`;
    const search = { query: opts.query, pagination: { limit } };
    const call = rest
      ? ctx.send(`${endpoint.href.replace(/\/$/, '')}/catalog/search`, {
          method: 'POST',
          headers: { ...ctx.headers('application/json'), 'content-type': 'application/json', 'ucp-agent': agent, 'request-id': ucpRequestId() },
          body: JSON.stringify(search),
        })
      : ctx.send(endpoint.href, {
          method: 'POST',
          headers: { ...ctx.headers('application/json'), 'content-type': 'application/json', 'ucp-agent': agent, 'request-id': ucpRequestId() },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: { name: 'search_catalog', arguments: { meta: { 'ucp-agent': { profile: opts.agentProfile } }, catalog: search } },
          }),
        });
    const out = await call;
    if (!out.ok) return seen(`catalog request failed: HTTP ${out.status}`);
    let body: unknown;
    try {
      body = JSON.parse(await out.text());
    } catch {
      return seen('catalog response was not JSON');
    }
    const payload = rest ? body : isObj(body) && isObj(body.result) ? body.result.structuredContent : undefined;
    const list = isObj(payload) && Array.isArray(payload.products) ? payload.products : [];
    const products = list.slice(0, limit).map(ucpProduct).filter((p): p is Product => p !== null);
    return {
      report: {
        surface: 'ucp',
        found: true,
        used: products.length > 0,
        url: profileUrl,
        detail: `${rest ? 'rest' : 'mcp'} catalog search returned ${products.length} product(s)`,
      },
      entities: products,
      pageType: products.length === 1 ? 'product_detail' : 'product_list',
    };
  });
}

// --- merge ---------------------------------------------------------------------

export interface Layers {
  entities: Partial<Record<SurfaceName, Entity[]>>;
  pageTypes: Partial<Record<SurfaceName, PageType | undefined>>;
}

/**
 * Combine surfaces. Entities with the same id merge field-by-field with the
 * higher-precedence surface winning; otherwise they are listed in precedence
 * order. Entities that fail structural validation are dropped.
 */
export function mergeLayers(l: Layers): { entities: Entity[]; pageType: PageType; via?: SurfaceName } {
  const byId = new Map<string, Entity>();
  let via: SurfaceName | undefined;
  for (const s of PRECEDENCE) {
    const es = l.entities[s] ?? [];
    if (es.length && !via) via = s;
    for (const e of es) {
      if (validateEntity(e).some((i) => i.severity === 'error')) continue;
      const prev = byId.get(e.id);
      byId.set(e.id, prev ? ({ ...e, ...prev } as Entity) : e);
    }
  }
  const pageType = PRECEDENCE.map((s) => l.pageTypes[s]).find(Boolean) ?? 'other';
  return { entities: [...byId.values()], pageType, ...(via && { via }) };
}

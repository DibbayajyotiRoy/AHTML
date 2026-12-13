/**
 * Network guard for the universal reader (`AHTMLClient.fetchPage()`).
 *
 * Everything `fetchPage` requests — the page itself, discovery probes, and any
 * URL named by third-party data (an AHTML manifest, a UCP profile, an llms.txt)
 * — goes through `guardedFetch`, which enforces:
 *
 *   - http/https only;
 *   - no loopback / private / link-local / reserved / metadata addresses and no
 *     internal-looking hostnames, unless `allowPrivateNetwork` is set;
 *   - hostnames are resolved and every returned address is checked (Node only);
 *   - redirects are followed manually, up to 5 hops, re-checking each hop and
 *     dropping `Authorization` on a cross-origin hop (non-GET requests are never
 *     redirected);
 *   - a hard cap on decoded body bytes and a body-read deadline, so a server
 *     cannot stall after the headers or stream forever.
 *
 * Known limit: the DNS check and the connection are separate lookups, so a
 * hostile resolver can still rebind between them. If you must read URLs from
 * untrusted parties, also deny egress to private ranges at the network layer.
 */

import { AHTMLError } from '@ahtmljs/schema';

export interface GuardOptions {
  allowPrivateNetwork: boolean;
  /** Max decoded response body bytes. */
  maxBytes: number;
  /** Deadline for reading the body once headers have arrived. */
  bodyTimeoutMs: number;
  /** Resolve hostnames and reject private results. Off when a custom `fetch` is injected. */
  resolveDns: boolean;
  maxRedirects?: number;
}

const MAX_REDIRECTS = 5;

function blocked(url: string, why: string): AHTMLError {
  return new AHTMLError({
    code: 'POLICY_DENIED',
    retryable: false,
    message: `blocked by the client SSRF guard: ${why}`,
    hint: 'Only http(s) URLs on public hosts are fetched by default. Pass { allowPrivateNetwork: true } for hosts you trust (e.g. local development).',
    context: url,
  });
}

function tooLarge(url: string, max: number): AHTMLError {
  return new AHTMLError({
    code: 'HTTP_STATUS',
    retryable: false,
    message: `response exceeded the ${max}-byte size cap`,
    hint: 'Raise `maxBytes` if you really need responses this large.',
    context: url,
  });
}

// --- address classification -------------------------------------------------

function v4Private(a: number, b: number, c: number): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local + cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast, reserved, broadcast
  );
}

function parseV4(h: string): [number, number, number, number] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (!m) return null;
  const o = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])] as [number, number, number, number];
  return o.every((n) => n <= 255) ? o : null;
}

function parseV6(raw: string): number[] | null {
  let h = raw.split('%')[0]!.toLowerCase();
  const dot = h.lastIndexOf('.');
  if (dot !== -1) {
    const colon = h.lastIndexOf(':');
    const v4 = parseV4(h.slice(colon + 1));
    if (!v4) return null;
    h = `${h.slice(0, colon + 1)}${((v4[0] << 8) | v4[1]).toString(16)}:${((v4[2] << 8) | v4[3]).toString(16)}`;
  }
  const halves = h.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = 8 - left.length - right.length;
  if (halves.length === 1 ? left.length !== 8 : fill < 0) return null;
  const groups = [...left, ...Array<string>(halves.length === 2 ? fill : 0).fill('0'), ...right];
  if (groups.length !== 8 || !groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => parseInt(g, 16));
}

/** True when `ip` (a v4 or v6 literal, no brackets) is not a publicly routable unicast address. */
export function isPrivateAddress(ip: string): boolean {
  const v4 = parseV4(ip);
  if (v4) return v4Private(v4[0], v4[1], v4[2]);
  const g = parseV6(ip);
  if (!g) return true; // unparseable literal: refuse
  const [g0, g1, g2, g3, g4, g5, g6, g7] = g as [number, number, number, number, number, number, number, number];
  const embedded = (hi: number, lo: number) => v4Private(hi >> 8, hi & 255, lo >> 8);
  if (g.slice(0, 5).every((x) => x === 0) && (g5 === 0xffff || g5 === 0)) return embedded(g6, g7); // ::ffff:a.b.c.d, ::a.b.c.d, ::, ::1
  if (g0 === 0x64 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) return embedded(g6, g7); // NAT64
  if (g0 === 0x2002) return embedded(g1, g2); // 6to4
  return (
    (g0 & 0xfe00) === 0xfc00 || // fc00::/7 unique-local
    (g0 & 0xffc0) === 0xfe80 || // link-local
    (g0 & 0xffc0) === 0xfec0 || // site-local (deprecated)
    (g0 & 0xff00) === 0xff00 // multicast
  );
}

function hostnameProblem(hostname: string): string | null {
  let h = hostname.toLowerCase().replace(/\.$/, '');
  if (h.startsWith('[') && h.endsWith(']')) {
    h = h.slice(1, -1);
    return isPrivateAddress(h) ? `address ${h} is not publicly routable` : null;
  }
  if (parseV4(h)) return isPrivateAddress(h) ? `address ${h} is not publicly routable` : null;
  if (
    !h.includes('.') ||
    h === 'localhost' ||
    /\.(localhost|local|internal|localdomain|lan|home\.arpa)$/.test(h)
  ) {
    return `host "${h}" is an internal name`;
  }
  return null;
}

async function checkResolved(url: string, hostname: string): Promise<void> {
  const h = hostname.replace(/^\[|\]$/g, '');
  if (parseV4(h) || h.includes(':')) return; // literal already classified
  let addrs: { address: string }[];
  try {
    const spec = 'node:dns/promises'; // variable specifier: keeps browser bundlers from resolving it
    const dns = (await import(spec)) as typeof import('node:dns/promises');
    addrs = await dns.lookup(h, { all: true });
  } catch {
    return; // no DNS API here, or the name does not resolve: let the fetch report it
  }
  const bad = addrs.find((a) => isPrivateAddress(a.address));
  if (bad) throw blocked(url, `host "${h}" resolves to non-public address ${bad.address}`);
}

/** Throws `AHTMLError('POLICY_DENIED')` unless `raw` is an http(s) URL on an allowed host. */
export async function assertSafeUrl(
  raw: string,
  o: Pick<GuardOptions, 'allowPrivateNetwork' | 'resolveDns'>,
): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw blocked(raw, 'not a valid URL');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw blocked(raw, `scheme "${u.protocol}" is not http(s)`);
  }
  if (u.username || u.password) throw blocked(raw, 'URLs with embedded credentials are refused');
  if (o.allowPrivateNetwork) return u;
  const why = hostnameProblem(u.hostname);
  if (why) throw blocked(raw, why);
  if (o.resolveDns) await checkResolved(raw, u.hostname);
  return u;
}

// --- body cap + deadline ----------------------------------------------------

function capBody(res: Response, url: string, o: GuardOptions): Response {
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > o.maxBytes) {
    void res.body?.cancel().catch(() => {});
    throw tooLarge(url, o.maxBytes);
  }
  if (!res.body) return res;
  let seen = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limited = res.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      start(ctl) {
        timer = setTimeout(
          () =>
            ctl.error(
              new AHTMLError({
                code: 'TIMEOUT',
                message: `response body not finished within ${o.bodyTimeoutMs}ms`,
                context: url,
              }),
            ),
          o.bodyTimeoutMs,
        );
        (timer as { unref?: () => void }).unref?.();
      },
      transform(chunk, ctl) {
        seen += chunk.byteLength;
        if (seen > o.maxBytes) {
          clearTimeout(timer);
          ctl.error(tooLarge(url, o.maxBytes));
          return;
        }
        ctl.enqueue(chunk);
      },
      flush() {
        clearTimeout(timer);
      },
    }),
  );
  return new Response(limited, { status: res.status, statusText: res.statusText, headers: res.headers });
}

// --- the guarded fetch ------------------------------------------------------

/** Wrap `inner` so every request (and redirect hop) obeys the guard. */
export function guardedFetch(inner: typeof fetch, o: GuardOptions): typeof fetch {
  return (async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    let url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init.method ?? 'GET').toUpperCase();
    let headers: Record<string, string> = {};
    new Headers(init.headers).forEach((v, k) => (headers[k] = v));
    const max = o.maxRedirects ?? MAX_REDIRECTS;

    for (let hop = 0; ; hop++) {
      const u = await assertSafeUrl(url, o);
      const res = await inner(u.href, { ...init, headers, redirect: 'manual' });
      // Browsers hide manual redirects (opaqueredirect) — and a browser's own same-origin rules apply, not ours.
      if (res.type === 'opaqueredirect') return capBody(await inner(u.href, { ...init, headers }), u.href, o);
      const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
      if (!location) return capBody(res, u.href, o);
      if (method !== 'GET' && method !== 'HEAD') return res; // never replay a request body across a redirect
      void res.body?.cancel().catch(() => {});
      if (hop >= max) {
        throw new AHTMLError({ code: 'HTTP_STATUS', retryable: false, message: `more than ${max} redirects`, context: url });
      }
      let next: URL;
      try {
        next = new URL(location, u);
      } catch {
        throw blocked(url, 'redirect to an invalid URL');
      }
      if (next.origin !== u.origin) {
        headers = { ...headers };
        delete headers['authorization'];
      }
      url = next.href;
    }
  }) as typeof fetch;
}

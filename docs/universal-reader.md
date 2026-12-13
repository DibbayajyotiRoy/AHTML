# Universal reader — `fetchPage()` over agent surfaces that already exist

`AHTMLClient.fetchPage(url)` returns a typed `PageView` for **any** URL. When the
site publishes AHTML you get its snapshot. When it does not, the client reads
whichever existing agent-facing surface the site does expose — markdown routes,
`llms.txt`, schema.org / OpenGraph markup, a UCP catalog — and adapts it into the
same `Product` / `Document` entities. You write one read path; it improves as
sites add surfaces, and it works today on sites that have never heard of AHTML.

```ts
import { AHTMLClient } from '@ahtmljs/agent';

const client = new AHTMLClient();
const page = await client.fetchPage('https://docs.example.com/guide/install');

page.provenance;   // 'authoritative' (declared AHTML) | 'extracted' (everything else)
page.via;          // 'ahtml' | 'ucp' | 'jsonld' | 'markdown' | 'llms_txt' | undefined
page.surfaces;     // [{ surface: 'markdown', found: true, used: true, url: '…/install.md' }, …]
page.documents;    // Document[]   (markdown body, llms.txt index)
page.products;     // Product[]    (JSON-LD, UCP)
page.actions;      // always [] unless the site itself served AHTML
```

This is a **read** path. It is honest about where data came from and it never
invents the thing AHTML exists to provide — declared actions.

## What it reads

Discovery is cheapest-first. Step 1 is the page request you were making anyway;
step 2 is one small request; step 3 fires concurrently, each probe time-boxed.

| # | Surface (`via`) | How it is found | Becomes | Spec |
|---|---|---|---|---|
| 1 | `ahtml` | The page URL negotiates `application/ahtml+text` / `+json`; else `/.well-known/ahtml.json` names a same-origin snapshot for this path | The AHTML snapshot, `authoritative`. **Ends discovery.** | [SPEC.md §10, §11](../SPEC.md) |
| 1 | `markdown` | Same request also sends `Accept: text/markdown`; a `text/markdown` reply is used | One `Document` (frontmatter `title`/`description`, body verbatim) | [Cloudflare Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/), [Vercel](https://vercel.com/kb/guide/how-to-serve-documentation-for-agents) |
| 3 | `markdown` | `<url>.md`, or `<dir>/index.md` for a trailing slash | Same `Document` | [llmstxt.org](https://llmstxt.org/) ("provide a clean markdown version … `.md` appended"); Vercel's [docs guide](https://vercel.com/kb/guide/how-to-serve-documentation-for-agents) describes `.md` URLs, and Mintlify's generated `llms.txt` links `.md` pages |
| 3 | `llms_txt` | `/llms.txt`, else `/llms-full.txt` (site root only) | A site `Document` (H1, `>` summary, details) plus one pointer `Document` per `- [name](url): notes` link (max 200; `http(s)` only) | [llmstxt.org](https://llmstxt.org/) |
| 3 | `jsonld` | The HTML already fetched: JSON-LD, OpenGraph, microdata, `data-` attributes (the original extractors, unchanged) | `Product` / `Document` / … | [schema.org](https://schema.org/), [ogp.me](https://ogp.me/) |
| 3 | `ucp` | `/.well-known/ucp` → catalog search | `Product`s | [UCP overview](https://ucp.dev/latest/specification/overview/), [catalog search](https://ucp.dev/latest/specification/shopping/catalog/search/) |

If the page itself answers with markdown, the client makes one more request for
its HTML (`Accept: text/html` only) so structured data is not lost.

### UCP specifics

- **Discovery path:** `GET /.well-known/ucp` — "Businesses publish their profile at
  `/.well-known/ucp`" ([overview](https://ucp.dev/latest/specification/overview/)).
  The JSON has a required top-level `ucp` with `version`, `services`, and
  `capabilities`. Version at time of writing: `2026-08-25`.
- **What is read:** capability `dev.ucp.shopping.catalog.search` through the
  profile's `dev.ucp.shopping` binding — REST `POST {endpoint}/catalog/search`
  ([REST binding](https://ucp.dev/latest/specification/shopping/catalog/rest/)), or
  MCP JSON-RPC `tools/call` `search_catalog`
  ([MCP binding](https://ucp.dev/latest/specification/shopping/catalog/mcp/)).
  REST is preferred when both are advertised. Only a plain-JSON MCP response is
  supported (not an SSE stream).
- **You must supply your platform profile.** The bindings require every request to
  carry `UCP-Agent: profile="<your platform profile URL>"` (MCP: `meta.ucp-agent.profile`).
  The client never invents one. Without it the profile is *detected* and reported in
  `page.surfaces`, but no catalog request is made:

  ```ts
  const page = await client.fetchPage('https://shop.example.com/', {
    ucp: { agentProfile: 'https://your-agent.example/ucp-profile.json', query: 'running shoes', limit: 10 },
  });
  page.products; // Product[] from the business's own catalog
  ```

- **A `query` is required** by UCP search; none is guessed from the URL.
- **Units:** UCP `amount` is in ISO 4217 minor units; AHTML `Money` is in major units.
  `29900 USD` becomes `299`; `1500 JPY` stays `1500` (the exponent comes from `Intl`).
  If a product's variants span a price range, `price` is the lowest and
  `attributes.price_max` is the highest. The product's own URL is `attributes.url`.
- **Endpoints must be `https`** (UCP: "All UCP communication MUST occur over HTTPS"),
  unless you set `allowPrivateNetwork` for local testing.
- Read-only. UCP's checkout / cart / order capabilities are **not** mapped to
  actions (see below).

## Provenance and precedence

- `provenance` is `'authoritative'` **only** when the site served AHTML. Everything
  else is `'extracted'`, and `snapshot.provenance.via` names the surface:
  `{ source: 'extracted', via: 'ucp' }`. `via` is additive and also round-trips
  through the compact and JSON formats (`source` and `via` lines in `@provenance`).
- When several surfaces contribute, entities with the same `id` are merged field by
  field, and the higher-precedence surface wins each field:

  **`ahtml` > `ucp` > `jsonld` > `markdown` > `llms_txt`**

  A business's declared catalog API beats markup in the page, which beats prose
  converted from it, which beats a site-level index. `via` is the highest-precedence
  surface that contributed entities; entities are listed in the same order.
  `page_type` comes from the same ordering.
- Different surfaces usually produce different entity ids (a markdown `Document`
  and a JSON-LD `Article` are not merged), so you may see both. That is deliberate:
  merging them on a heuristic would be a guess.
- `page.surfaces` lists every probed surface in a fixed order with `found`, `used`,
  `url`, and a short `detail` for misses (`HTTP 404`, `timed out`, `not markdown`,
  `size cap`, …). A probe failure never fails the page read.

### No fabricated actions

Non-AHTML sources yield `snapshot.actions === []`, always. A `Buy now` link in the
markdown, a `potentialAction` in JSON-LD, or `checkout` in a UCP profile does not
become an `Action`: none of them declares cost, reversibility, side effects and
confirmation in the terms `runAction()` enforces, and an action built from
guesses would be a way to walk an agent into a purchase. If you want actions, the
site has to publish AHTML (or you must model them yourself, explicitly).

### Treat the content as data

Markdown bodies, `llms.txt` text, product titles and descriptions are untrusted
text from the page's author. The reader stores them verbatim and never acts on
them, but *your* agent will put them in a prompt — so frame them as quoted
content, not instructions. If you render markdown or the `html` a site returns,
sanitize it; the reader does not.

## Choosing and limiting sources

```ts
// Only structured data in the HTML — one request, the pre-universal behaviour.
await client.fetchPage(url, { sources: ['jsonld'] });

// Just markdown and llms.txt.
await client.fetchPage(url, { sources: ['markdown', 'llms_txt'] });
```

`sources` defaults to all five. On a site with none of these surfaces the default
costs up to six requests (the page, `ahtml.json`, `<url>.md`, `llms.txt`,
`llms-full.txt`, `ucp`; after the page and `ahtml.json` the rest run concurrently,
and each miss is typically a quick 404). Pass `sources` if you want fewer.

| Option (on `fetchPage()` or `new AHTMLClient()`) | Default | |
|---|---|---|
| `sources` | all | Which surfaces to try |
| `allowPrivateNetwork` | `false` | Allow loopback / private hosts (see below) |
| `maxBytes` | 5 MiB | Cap on decoded bytes of any one response |
| `probeTimeoutMs` | 5000 | Timeout per discovery probe (headers *and* body) |
| `discoveryBudgetMs` | 15000 | Total budget for all probes after the page |
| `timeout` | 30000 | The page request itself (existing option) |
| `ucp.agentProfile`, `ucp.query`, `ucp.limit` | – / – / 10 (max 50) | UCP catalog read |

## Safety limits

Every request `fetchPage()` makes — the page, each probe, and any URL named by
fetched data (an AHTML manifest, a UCP profile) — goes through one guard:

- **http/https only.** `file:`, `ftp:`, `javascript:`, and URLs with embedded
  credentials are refused.
- **No private networks by default.** Loopback, RFC 1918, link-local (including
  `169.254.169.254` cloud metadata), CGNAT, multicast/reserved, IPv6 equivalents
  (including `::ffff:` mapped, NAT64, 6to4, ULA) and internal-looking names
  (`localhost`, `*.local`, `*.internal`, dotless hosts) raise
  `AHTMLError('POLICY_DENIED')` before any request is sent. In Node (when no custom `fetch` is
  injected) hostnames are also resolved and every returned address is checked. Set `allowPrivateNetwork: true`
  for local development or a network you trust.
- **Redirects are followed by the client**, at most 5, re-checking each hop;
  `Authorization` is dropped on a cross-origin hop; a redirect on a non-GET
  request is never followed.
- **Size cap** on decoded bytes (also bounds decompression bombs), enforced on
  `Content-Length` and while streaming. Oversize raises `HTTP_STATUS` with a
  "size cap" message (a probe just reports it in `page.surfaces`).
- **Timeouts** cover time-to-headers *and* time-to-body, so a server that sends
  headers and then stalls cannot hang the call. Probes never retry.
- **Your bearer token is sent only to the page URL** (and to an AHTML snapshot
  on the same origin as the page). Discovery probes send identity only.
- A manifest or profile is data: an AHTML manifest naming a snapshot on another
  origin is ignored.

Known limit: the DNS check and the connection are separate lookups, so a hostile
resolver could rebind between them. If you read URLs supplied by untrusted
parties, also deny private egress at the network layer.

## What is deliberately not supported

| Surface | Status |
|---|---|
| **WebMCP** | Skipped. It exposes tools from inside a page's JavaScript context in a browser; there is nothing for a server-side client to fetch. `@ahtmljs/webmcp` is the in-browser side. |
| **MCP Server Card** (`/.well-known/mcp/server-card.json`) | Skipped. Still a draft (SEP-1649, succeeded by [SEP-2127](https://modelcontextprotocol.io/seps/2127-mcp-server-cards)) and the filename has moved between drafts. A card also only *describes* a server; using it means opening an MCP session and calling arbitrary tools, which has no typed mapping to entities. |
| **Shopify Storefront MCP** (bespoke) | Skipped. Shopify's [Storefront MCP](https://shopify.dev/docs/agents/catalog/storefront-mcp) now implements the UCP Catalog MCP binding (`https://{store}/api/ucp/mcp`, tools `search_catalog` / `lookup_catalog` / `get_product`, every request carrying `meta.ucp-agent.profile`), and the earlier `/api/mcp` + `search_shop_catalog` shape is being replaced. A store that advertises that endpoint in its UCP profile is read through the UCP path; there is no hardcoded Shopify URL. Not verified against a live store here. |
| UCP `lookup_catalog` / `get_product`, cart, checkout, orders | Not implemented. Lookup needs product ids the URL does not give; the rest are writes. |
| `llms.txt` below the site root | Only `/llms.txt` and `/llms-full.txt` at the origin are tried. |
| Python | The `ahtml` Python package has no `fetch_page()` (and no HTML extractors), so there is no universal read path to port. It does parse and emit the new `source` / `via` provenance lines, covered by a cross-implementation fixture. |

## Verification status

The adapters are tested against local HTTP fixtures and injected fetch functions
only (`packages/agent/src/__tests__/universal.test.ts`): each surface, precedence,
timeouts (headers and body), SSRF cases, the size cap, provenance labels, and
"no fabricated actions". They have **not** been run against live Cloudflare,
Vercel, Mintlify, or UCP merchants; response shapes follow the specs linked above,
which may change (UCP is versioned by date).

# MCP: the live server and the static catalog

AHTML gives a site two different MCP-related things. Only one of them is an MCP
server.

| What | URL | Is it an MCP server? |
| --- | --- | --- |
| **Live MCP server** (`createMcpHandler`) | `POST /ahtml/mcp-server` | **Yes.** Streamable HTTP JSON-RPC. Claude, ChatGPT, Cursor and the official SDKs connect to it. |
| **Static tool catalog** (`snapshotsToMcp`) | `GET /ahtml/mcp.json` | **No.** A custom JSON manifest (`schema_version: "0.1"`) that lists the actions as tool definitions. No MCP client can connect to it; it is for crawlers, directories and the AHTML tooling. Unchanged, kept for backward compatibility. |

Before this server existed, only the CLI could speak real MCP (`ahtml mcp`
over stdio, and `ahtml bridge` over HTTP). Now a site can serve MCP itself,
from the same snapshots, with no second process.

## Connect

```bash
claude mcp add --transport http shop https://shop.example.com/ahtml/mcp-server
```

ChatGPT custom connectors, Cursor and the MCP Inspector take the same URL.
The endpoint is public like the rest of `/ahtml/*`; put your own auth in front
of it if your actions need it (see "Auth and abuse" below).

## Mount it

**Hono** (on by default, `mcpServer: false` to opt out):

```ts
import { Hono } from 'hono';
import { mountAHTML } from '@ahtmljs/hono';

mountAHTML(new Hono(), {
  site: 'https://shop.example.com',
  routes: [{ path: '/', page_type: 'home' }],
  snapshotBuilder: async (segments, req) => /* ... */,
  // mcpInvoke: async (actionId, input) => runAction(actionId, input), // opt in to execution
  // mcpServer: true,   // also advertise endpoints.mcp_server in /.well-known/ahtml.json
});
```

Adds `POST /ahtml/mcp-server` (GET answers 405). The server exposes the
distinct actions of every declared route.

**Next.js** (`@ahtmljs/next/mcp`):

```ts
// app/ahtml/mcp-server/route.ts
import { createMcpServerRoute } from '@ahtmljs/next/mcp';
export const { GET, POST } = createMcpServerRoute(() => buildHomeSnapshot(), {
  // invoke: async (actionId, input) => ...   // omit = dry-run only
});
```

Set `emit_mcp_server: true` in `withAHTML(...)` to advertise it as
`endpoints.mcp_server` in `/.well-known/ahtml.json`.

**Any runtime** (Workers, Bun, Deno, Express, Vite, SvelteKit, Astro, ...):
`createMcpHandler` from `@ahtmljs/schema` is a plain
`(Request) => Promise<Response>`. The Vite, SvelteKit and Astro adapters still
serve only the static catalog; mount this handler on a route of your own there.

```ts
import { createMcpHandler } from '@ahtmljs/schema';
export default { fetch: createMcpHandler((req) => buildSnapshot(req), { invoke }) };
```

**Any URL** (no code on the site): `npx @ahtmljs/cli bridge https://shop.example.com`
serves the same handler at `http://localhost:8787/mcp`, next to the A2A agent.

The path `/ahtml/mcp-server` is an AHTML convention, not an MCP requirement:
the spec only asks for "a single HTTP endpoint path", for example `/mcp`. The
suffix keeps it distinct from the static `/ahtml/mcp.json`.

## What it exposes

- **Tools.** `read_snapshot` (`format`: `compact` | `markdown` | `json`) plus
  one tool per snapshot action. `inputSchema` is the action's `input` (a `$ref`
  or a missing schema becomes `{ "type": "object" }`). Tool names are the action
  ids with characters outside `[A-Za-z0-9_.-]` replaced by `_`. The list is in
  a deterministic order (snapshot order) so clients and prompt caches can rely on it.
- **Resources.** The snapshot as `ahtml://<host><path>` (for example
  `ahtml://shop.example.com/p/mbp`), `application/ahtml+text`.
- **Annotations**, mapped from the action contract:

  | MCP annotation | Rule |
  | --- | --- |
  | `readOnlyHint` | `method: GET` or category `read` / `search`, with no `side_effects` and not priced |
  | `destructiveHint` | irreversible (`reversible: false`, or a `delete` that does not declare reversibility). Only set on non-read-only tools |
  | `idempotentHint` | HTTP-idempotent method (`GET`/`PUT`/`DELETE`) and not priced. Only set on non-read-only tools |
  | `openWorldHint` | `side_effects` reach outside the site (`email_*`, `sms`, `webhook`, `public_post`, `send_message`, `charge_card`) |

  The full AHTML contract (`cost`, `reversible`, `side_effects`, `confirmation`,
  `auth`, `rate_limit`, `requires_confirmation`) is under the tool's
  `_meta["x-ahtml"]`. MCP clients must treat annotations as untrusted hints, so
  the safety below does not depend on them.

Action labels come from the page, so they are data: whitespace is collapsed and
they are length-capped before they reach a tool description.

## Safety: gated actions never run on the first call

An action is **gated** when it is priced (`cost.amount > 0`, purchase or
subscription cost, or a `charge_card` side effect), irreversible, or has
`confirmation: "required"` (SPEC section 4.6). This is the same rule as the
[A2A bridge](a2a.md). The dry run is the same `simulate()` itemization
(`would_charge`, `reversal`, `would_execute`).

- **No `invoke` configured:** nothing ever executes. Every call returns the
  simulation with `isError: true` and "no executor configured". This is the
  default for Hono and for the `createMcpHandler` / `createMcpServerRoute` defaults.
- **Safe action + `invoke`:** executes directly.
- **Gated action + `invoke`:**
  - *2026-07-28 client that declares `elicitation`:* the call returns
    `resultType: "input_required"` with an `elicitation/create` form and the
    dry-run itemization in the message. Compliant clients show it to the user and
    retry the same call with `inputResponses`. The action runs only if the user
    accepts with `confirm: true`. The `inputRequests` key is a digest of the tool
    name and the exact arguments, so a retry with changed arguments cannot reuse
    an earlier approval. `confirm: true` in the arguments is ignored on this path:
    a model cannot approve on the user's behalf when a human prompt is available.
  - *Any other client (2025-11-25, 2025-06-18, 2025-03-26, or no `elicitation`
    capability):* the call returns the dry run as an ordinary tool result that
    says "re-call with `confirm: true`". Only the boolean `true` executes; the
    reserved `confirm` argument is stripped before `invoke` sees the input.
    Hosts should still ask the user first: the tool description and the
    `destructiveHint` / `openWorldHint` annotations are there to trigger that.

`invoke(actionId, input)` is yours to implement and validate. The handler only
checks `required` keys and primitive `type`s of top-level properties, and
returns failures as `isError` tool results.

## Protocol revisions

One endpoint serves both eras, as the 2026-07-28 spec allows
([Versioning and Compatibility, "Backward Compatibility"](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning#backward-compatibility-with-initialization-based-versions)).
A request that carries `_meta["io.modelcontextprotocol/protocolVersion"]` is
served as 2026-07-28; `initialize` selects the earlier handshake. Nothing is
stored between requests and no `Mcp-Session-Id` is minted, so it works on
serverless and behind any load balancer.

| Revision | Spec | What is implemented |
| --- | --- | --- |
| **2026-07-28** (current) | [spec](https://modelcontextprotocol.io/specification/2026-07-28), [changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog) | Stateless requests with per-request `_meta` ([basic](https://modelcontextprotocol.io/specification/2026-07-28/basic)); `MCP-Protocol-Version` / `Mcp-Method` / `Mcp-Name` header validation, `HeaderMismatch` -32020, `UnsupportedProtocolVersion` -32022 ([Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)); `server/discover` ([Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)); `resultType` on every result; `ttlMs` + `cacheScope` on `tools/list`, `resources/list`, `resources/read`, `resources/templates/list`, `server/discover` ([Caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching)); `input_required` + elicitation ([MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr), [Elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)); tools and resources ([Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)). GET/DELETE answer 405 as the transport page prescribes. |
| **2025-11-25** | [spec](https://modelcontextprotocol.io/specification/2025-11-25) | `initialize` handshake ([Lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)), tools, resources, `structuredContent`, annotations. Sessions are optional in [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and are not used. |
| **2025-06-18** | [spec](https://modelcontextprotocol.io/specification/2025-06-18) | Same as above (the revision most clients negotiate today). |
| **2025-03-26** | [spec](https://modelcontextprotocol.io/specification/2025-03-26) | Handshake and tools only; JSON-RPC batches (removed in 2025-06-18) are not supported. |

`ttlMs` defaults to the snapshot's `ttl` (seconds, 60 when unset) and
`cacheScope` to `"public"`. If your `getSnapshot` varies by caller, pass
`cacheScope: "private"`.

Verified against the official TypeScript SDKs: `@modelcontextprotocol/sdk`
1.x (2025-11-25 handshake) and `@modelcontextprotocol/client` 2.x (both its
legacy mode and its `server/discover` + elicitation 2026-07-28 mode); see
`packages/schema/src/__tests__/mcp.test.ts`.

### Not implemented

Streaming responses (every reply is a single JSON object, so there is no SSE
and no `Last-Event-ID`), `subscriptions/listen` and `listChanged` /
`resources/subscribe` notifications, the `io.modelcontextprotocol/tasks`
extension, prompts, completion, logging, JSON-RPC batches, OAuth authorization
([Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)),
and MCP Server Cards ([SEP-2127](https://modelcontextprotocol.io/seps/2127-mcp-server-cards)).
Because there is no change stream, clients re-read `tools/list` when `ttlMs`
expires. Servers that declare no `listChanged` are valid per the Tools spec.

## Auth and abuse

- **Policy.** The Hono and Next shells honor `policy.agents_welcome: false`
  (403) and Hono also applies `policy.rate_limit`, like every other AHTML route.
- **Origin.** Streamable HTTP requires validating `Origin` against DNS
  rebinding. Requests without `Origin` (non-browser clients) and same-origin
  requests pass; any other origin gets 403 unless listed in `allowedOrigins`
  (Hono: `mcpAllowedOrigins`; `'*'` disables the check). Behind a proxy that
  rewrites the host, list your public origin.
- **CORS.** Not handled here; add it in your framework if browser-based MCP
  clients must call the endpoint.
- **Authenticated actions.** Put your auth middleware in front of the route
  and have `invoke` check the caller. The handler runs `getSnapshot(req)` and
  `invoke` for every request and keeps no per-caller state.

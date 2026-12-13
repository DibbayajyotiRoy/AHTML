/**
 * Next.js adapter for the AHTML MCP surfaces. As of v0.8.0 this module
 * is a thin shell that re-exports the framework-neutral emitter from
 * `@ahtmljs/schema` and wraps it in a Next-flavored Request → Response handler.
 *
 * Two different things live here:
 *
 *   - {@link createMcpRoute}        `GET /ahtml/mcp.json` — the static tool CATALOG
 *                                   (a custom JSON manifest; no MCP client connects to it).
 *   - {@link createMcpServerRoute}  `POST /ahtml/mcp-server` — a live MCP SERVER
 *                                   (Streamable HTTP JSON-RPC) that Claude, ChatGPT, Cursor and
 *                                   the official SDKs connect to.
 */

import { createMcpHandler, snapshotsToMcp, type McpHandlerOptions, type Snapshot } from '@ahtmljs/schema';
import { getConfig } from './index.js';

export { snapshotsToMcp };
export type { McpManifest, McpToolDefinition, McpHandlerOptions } from '@ahtmljs/schema';

export function createMcpRoute(getAllSnapshots: () => Snapshot[] | Promise<Snapshot[]>) {
  async function GET(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const snaps = await getAllSnapshots();
    const m = snapshotsToMcp(
      { name: 'ahtml', url: `${url.protocol}//${url.host}` },
      snaps,
    );
    return new Response(JSON.stringify(m, null, 2), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }
  return { GET };
}

/**
 * A live MCP server for your site. One tool per snapshot action + `read_snapshot`.
 *
 *   // app/ahtml/mcp-server/route.ts
 *   import { createMcpServerRoute } from '@ahtmljs/next/mcp';
 *   export const { GET, POST } = createMcpServerRoute(() => buildHomeSnapshot(), {
 *     // invoke: async (actionId, input) => ...   // omit = dry-run only
 *   });
 *
 * Connect with `claude mcp add --transport http shop https://shop.example.com/ahtml/mcp-server`.
 * Safe by default: without `invoke` nothing executes; priced / irreversible /
 * confirmation-required actions additionally need explicit confirmation.
 * Set `emit_mcp_server: true` in `withAHTML(...)` to advertise it in `/.well-known/ahtml.json`.
 */
export function createMcpServerRoute(
  getSnapshot: (req: Request) => Snapshot | Promise<Snapshot>,
  opts: McpHandlerOptions = {},
) {
  const handle = createMcpHandler(getSnapshot, opts);
  async function route(req: Request): Promise<Response> {
    // Same opt-out as the snapshot route: no agent traffic when the site says no.
    if (getConfig().policy?.agents_welcome === false) {
      return new Response(
        JSON.stringify({ error: 'agents_not_welcome', message: 'this site has not opted into agent traffic' }),
        { status: 403, headers: { 'content-type': 'application/json', 'x-ahtml-policy': 'agents_not_welcome' } },
      );
    }
    return handle(req);
  }
  return { GET: route, POST: route };
}

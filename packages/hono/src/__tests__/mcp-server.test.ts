import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { snapshot } from '@ahtmljs/schema';
import { mountAHTML, type AHTMLHonoConfig } from '../index.js';

const SITE = 'https://shop.example.com';
const MCP = `${SITE}/ahtml/mcp-server`;

const build = (extra: Partial<AHTMLHonoConfig> = {}): AHTMLHonoConfig => ({
  site: SITE,
  policy: { agents_welcome: true },
  routes: [
    { path: '/', page_type: 'home' },
    { path: '/p/demo', page_type: 'product_detail' },
  ],
  async snapshotBuilder(segments, req) {
    const b = snapshot(req.url, segments[0] === 'p' ? 'product_detail' : 'home');
    if (segments[0] === 'p') {
      b.add({ id: 'product:demo', type: 'product', name: 'Demo' }).action({
        id: 'buy',
        category: 'transact',
        cost: { amount: 5, currency: 'USD', category: 'purchase' },
        confirmation: 'required',
      });
    } else {
      b.action({ id: 'subscribe', category: 'create' });
    }
    return b.build();
  },
  ...extra,
});

const rpc = (app: Hono, method: string, params?: unknown, headers: Record<string, string> = {}) =>
  app.request(MCP, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'mcp-protocol-version': '2025-06-18', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });

describe('@ahtmljs/hono MCP server', () => {
  test('POST /ahtml/mcp-server is not shadowed by /ahtml/*; tools = read_snapshot + actions from every route', async () => {
    const app = new Hono();
    mountAHTML(app, build());
    const init = (await (await rpc(app, 'initialize', { protocolVersion: '2025-06-18' })).json()) as any;
    assert.equal(init.result.protocolVersion, '2025-06-18');
    const list = (await (await rpc(app, 'tools/list')).json()) as any;
    assert.deepEqual(list.result.tools.map((t: any) => t.name), ['read_snapshot', 'subscribe', 'buy']);
    const snap = (await (await rpc(app, 'tools/call', { name: 'read_snapshot' })).json()) as any;
    assert.match(snap.result.content[0].text, /subscribe/);
  });

  test('GET /ahtml/mcp-server is 405 with Allow: POST (not a snapshot path)', async () => {
    const app = new Hono();
    mountAHTML(app, build());
    const res = await app.request(MCP);
    assert.equal(res.status, 405);
    assert.equal(res.headers.get('allow'), 'POST');
  });

  test('default is dry-run only: nothing executes without mcpInvoke, even with confirm', async () => {
    const app = new Hono();
    mountAHTML(app, build());
    for (const name of ['subscribe', 'buy']) {
      const r = (await (await rpc(app, 'tools/call', { name, arguments: { confirm: true } })).json()) as any;
      assert.equal(r.result.isError, true);
      assert.equal(r.result.structuredContent.simulated, true);
      assert.equal(r.result.structuredContent.executed, false);
    }
  });

  test('mcpInvoke: safe runs, priced needs confirm:true', async () => {
    const calls: string[] = [];
    const app = new Hono();
    mountAHTML(app, build({ mcpInvoke: async (id) => (calls.push(id), 'done') }));
    const safe = (await (await rpc(app, 'tools/call', { name: 'subscribe', arguments: {} })).json()) as any;
    assert.equal(safe.result.structuredContent.executed, true);
    const dry = (await (await rpc(app, 'tools/call', { name: 'buy', arguments: {} })).json()) as any;
    assert.match(dry.result.content[0].text, /DRY RUN/);
    assert.deepEqual(calls, ['subscribe']);
    const ok = (await (await rpc(app, 'tools/call', { name: 'buy', arguments: { confirm: true } })).json()) as any;
    assert.equal(ok.result.structuredContent.executed, true);
    assert.deepEqual(calls, ['subscribe', 'buy']);
  });

  test('2026-07-28 request works through the adapter (server/discover + headers)', async () => {
    const app = new Hono();
    mountAHTML(app, build());
    const res = await app.request(MCP, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'mcp-protocol-version': '2026-07-28', 'mcp-method': 'server/discover' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'server/discover',
        params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} } },
      }),
    });
    const r = (await res.json()) as any;
    assert.equal(r.result.resultType, 'complete');
    assert.ok(r.result.supportedVersions.includes('2026-07-28'));
  });

  test('mcpServer:false does not mount it', async () => {
    const app = new Hono();
    mountAHTML(app, build({ mcpServer: false }));
    assert.equal((await rpc(app, 'tools/list')).status, 404);
  });

  test('agents_welcome:false returns 403', async () => {
    const app = new Hono();
    mountAHTML(app, build({ policy: { agents_welcome: false } }));
    assert.equal((await rpc(app, 'tools/list')).status, 403);
  });

  test('well-known advertises endpoints.mcp_server only on explicit mcpServer:true', async () => {
    const wk = async (cfg: Partial<AHTMLHonoConfig>) => {
      const app = new Hono();
      mountAHTML(app, build(cfg));
      return ((await (await app.request(`${SITE}/.well-known/ahtml.json`)).json()) as any).endpoints;
    };
    assert.equal((await wk({})).mcp_server, undefined);
    const on = await wk({ mcpServer: true });
    assert.equal(on.mcp_server, MCP);
    assert.equal(on.mcp, `${SITE}/ahtml/mcp.json`, 'static catalog stays in place');
  });
});

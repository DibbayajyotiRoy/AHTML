import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { snapshot } from '@ahtmljs/schema';
import { createMcpServerRoute } from '../mcp.js';
import { withAHTML } from '../index.js';
import { buildManifest } from '../well-known.js';

const URL_ = 'https://shop.com/ahtml/mcp-server';
const snap = () =>
  snapshot('https://shop.com/', 'home')
    .action({ id: 'subscribe', category: 'create' })
    .action({ id: 'buy', category: 'transact', cost: { amount: 9, currency: 'USD', category: 'purchase' } })
    .build();

const post = (route: ReturnType<typeof createMcpServerRoute>, method: string, params?: unknown) =>
  route.POST(
    new Request(URL_, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'mcp-protocol-version': '2025-06-18' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }),
  );

describe('createMcpServerRoute', () => {
  test('POST speaks MCP; GET is 405; gated action stays a dry run', async () => {
    const calls: string[] = [];
    const route = createMcpServerRoute(() => snap(), { invoke: async (id) => (calls.push(id), 1) });
    const list = (await (await post(route, 'tools/list')).json()) as any;
    assert.deepEqual(list.result.tools.map((t: any) => t.name), ['read_snapshot', 'subscribe', 'buy']);
    const ok = (await (await post(route, 'tools/call', { name: 'subscribe' })).json()) as any;
    assert.equal(ok.result.structuredContent.executed, true);
    const gated = (await (await post(route, 'tools/call', { name: 'buy' })).json()) as any;
    assert.match(gated.result.content[0].text, /DRY RUN/);
    assert.deepEqual(calls, ['subscribe']);
    assert.equal((await route.GET(new Request(URL_))).status, 405);
  });

  test('agents_welcome:false returns 403', async () => {
    withAHTML({}, { site: 'https://shop.com', policy: { agents_welcome: false } });
    try {
      const route = createMcpServerRoute(() => snap());
      assert.equal((await post(route, 'tools/list')).status, 403);
    } finally {
      withAHTML({}, { site: 'https://shop.com', policy: { agents_welcome: true } });
    }
  });

  test('emit_mcp_server advertises the endpoint in the well-known manifest', () => {
    assert.equal(buildManifest({ site: 'https://shop.com' }).endpoints.mcp_server, undefined);
    assert.equal(buildManifest({ site: 'https://shop.com', emit_mcp_server: true }).endpoints.mcp_server, URL_);
  });
});

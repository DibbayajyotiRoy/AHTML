/**
 * serverInfo.version must be the real package version (it used to be a stale hard-coded "0.9.3").
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createMcpHandler } from '../commands/mcp.js';

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };

test('stdio `ahtml mcp` initialize reports the package.json version', async () => {
  // Port 1 refuses instantly: the manifest probe is swallowed, no network needed.
  const mcp = await createMcpHandler('http://127.0.0.1:1');
  const reply = (await mcp.handle({ jsonrpc: '2.0', id: 1, method: 'initialize' })) as { result: { serverInfo: { name: string; version: string } } };
  assert.equal(reply.result.serverInfo.name, 'ahtml-mcp');
  assert.equal(reply.result.serverInfo.version, pkg.version);
});

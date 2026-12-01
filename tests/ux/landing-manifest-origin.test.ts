/**
 * Regression: the demo's /.well-known/ahtml.json once advertised
 * https://github.com/<owner>/<repo>/ahtml/... (the landing config's `site` default
 * was the GitHub repo URL). Every site URL in the manifest must share the origin
 * of the request that fetched it, using the landing's real config.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWellKnownRoute } from '@ahtmljs/next/well-known';

test('landing manifest URLs share the request origin', async () => {
  delete process.env.SITE_URL; // the deployed default: nothing pinned
  const { ahtmlConfig } = await import('../../examples/landing/lib/ahtml-config.js');

  for (const origin of ['https://ahtmljs.vercel.app', 'http://localhost:4010']) {
    const res = createWellKnownRoute(ahtmlConfig).GET(new Request(`${origin}/.well-known/ahtml.json`));
    const m = (await res.json()) as any;
    const urls: string[] = [
      m.site,
      m.snapshot_url_template,
      m.endpoints.snapshot,
      m.endpoints.mcp,
      m.endpoints.openapi,
      ...m.routes.map((r: any) => r.snapshot_url),
    ];
    assert.ok(m.routes.length >= 5);
    for (const u of urls) {
      assert.ok(u === origin || u.startsWith(`${origin}/`), `${u} is not on ${origin}`);
      assert.doesNotMatch(u, /github\.com/);
    }
  }
});

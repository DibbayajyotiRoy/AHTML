import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createWellKnownRoute } from '../well-known.js';
import { createLlmsTxtRoute } from '../llms-txt.js';
import type { AHTMLConfig } from '../index.js';

const routes = [
  { path: '/', page_type: 'home' },
  { path: '/demo/products/a', page_type: 'product_detail' },
];

/** Every absolute http(s) URL in the manifest that points at this site (policy.terms_url etc. are external by design). */
function siteUrls(m: any): string[] {
  return [
    m.site,
    m.snapshot_url_template,
    m.endpoints.snapshot,
    m.endpoints.mcp,
    m.endpoints.openapi,
    ...m.routes.map((r: any) => r.snapshot_url),
  ];
}

describe('createWellKnownRoute origin', () => {
  test('empty site → every manifest URL shares the request origin', async () => {
    const config: AHTMLConfig = { site: '', routes, policy: { agents_welcome: true } };
    const origin = 'http://localhost:4010';
    const res = createWellKnownRoute(config).GET(new Request(`${origin}/.well-known/ahtml.json`));
    const m = (await res.json()) as any;
    const urls = siteUrls(m);
    assert.equal(urls.length, 5 + routes.length);
    for (const u of urls) assert.ok(u === origin || u.startsWith(`${origin}/`), `${u} is not on ${origin}`);
    assert.equal(m.routes[1].snapshot_url, `${origin}/ahtml/demo/products/a`);
  });

  test('configured site wins over the request origin', async () => {
    const config: AHTMLConfig = { site: 'https://shop.example.com/', routes };
    const res = createWellKnownRoute(config).GET(new Request('http://internal:3000/.well-known/ahtml.json'));
    const m = (await res.json()) as any;
    for (const u of siteUrls(m)) assert.ok(u.startsWith('https://shop.example.com'), u);
  });

  test('llms.txt: empty site → links use the request origin', async () => {
    const config: AHTMLConfig = { site: '', routes, policy: { agents_welcome: true } };
    const res = await createLlmsTxtRoute(undefined, config).GET(new Request('http://localhost:4010/llms.txt'));
    const body = await res.text();
    assert.match(body, /\(http:\/\/localhost:4010\/demo\/products\/a\)/);
    assert.doesNotMatch(body, /github\.com/);
  });
});

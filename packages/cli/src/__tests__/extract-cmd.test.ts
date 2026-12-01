/**
 * `ahtml extract --json` must emit a snapshot that passes AHTML's own
 * validate() — including the page_type default — and surface SoftwareApplication
 * pricing. Driven through the built CLI against a local fixture server (no
 * external network).
 */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { promisify } from 'node:util';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, type Snapshot, type Product } from '@ahtmljs/schema';

const cliJs = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist/cli.js');
const run = promisify(execFile);

const ld = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const PAGES: Record<string, string> = {
  '/app': `<html><head>${ld({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', name: 'Actuity' },
      {
        '@type': 'SoftwareApplication',
        name: 'Actuity',
        offers: [
          { '@type': 'Offer', name: 'Free', price: '0.00', priceCurrency: 'USD' },
          { '@type': 'Offer', name: 'Starter', price: '29.00', priceCurrency: 'USD' },
          { '@type': 'Offer', name: 'Growth', price: '79.00', priceCurrency: 'USD' },
        ],
      },
    ],
  })}</head><body></body></html>`,
  '/post': `<html><head>${ld({ '@type': 'BlogPosting', headline: 'Hello' })}</head><body></body></html>`,
  '/bare': '<html><body><p>nothing structured here</p></body></html>',
};

let server: Server;
let base: string;
before(async () => {
  server = createServer((req, res) => {
    const body = PAGES[req.url ?? ''];
    res.writeHead(body ? 200 : 404, { 'content-type': 'text/html' }).end(body ?? '');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const extract = async (path: string): Promise<Snapshot> => {
  const { stdout } = await run(process.execPath, [cliJs, 'extract', base + path, '--json']);
  return JSON.parse(stdout) as Snapshot;
};

describe('ahtml extract --json (validity)', () => {
  test('SoftwareApplication tiers are extracted and the snapshot validates', async () => {
    const snap = await extract('/app');
    assert.deepEqual(validate(snap), []);
    assert.equal(snap.page_type, 'product_detail');
    const [app] = snap.entities as Product[];
    assert.deepEqual(app!.variants!.map((v) => v.price!.amount), [0, 29, 79]);
  });

  test('document-only page validates as article', async () => {
    const snap = await extract('/post');
    assert.deepEqual(validate(snap), []);
    assert.equal(snap.page_type, 'article');
  });

  test('page with no entities falls back to a valid neutral page_type, not "generic"', async () => {
    const snap = await extract('/bare');
    assert.deepEqual(validate(snap), []);
    assert.equal(snap.page_type, 'other');
  });
});

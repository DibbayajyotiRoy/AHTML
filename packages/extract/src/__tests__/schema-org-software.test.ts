/**
 * The universal pipeline picks up SoftwareApplication pricing and array
 * @type through the built-in schema-org plugin (no separate code path).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExtractor, pageFromHtml } from '../index.js';
import type { Product } from '@ahtmljs/schema';

const HTML = `<html><head><script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', name: 'Actuity' },
    {
      '@type': ['SoftwareApplication', 'Product'],
      name: 'Actuity',
      offers: [
        { '@type': 'Offer', name: 'Free', price: '0.00', priceCurrency: 'USD' },
        { '@type': 'Offer', name: 'Starter', price: '29.00', priceCurrency: 'USD' },
        { '@type': 'Offer', name: 'Growth', price: '79.00', priceCurrency: 'USD' },
      ],
    },
  ],
})}</script></head><body></body></html>`;

test('createExtractor() extracts SoftwareApplication tiers via the schema-org plugin', () => {
  const merged = createExtractor().extract(pageFromHtml('https://actuity.example/', HTML));
  const [app] = merged.entities as Product[];
  assert.equal(merged.entities.length, 1);
  assert.equal(app!.name, 'Actuity');
  assert.deepEqual(
    app!.variants!.map((v) => v.price!.amount),
    [0, 29, 79],
  );
  assert.ok(app!.variants!.every((v) => v.price!.currency === 'USD'));
});

/**
 * schema.org JSON-LD extractor: SoftwareApplication pricing, array @type,
 * AggregateOffer. Fixtures are written by hand (no network at test time).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { extractFromSchemaOrg } from '../extract/schema-org.js';
import { snapshot } from '../snapshot.js';
import { validate } from '../validate.js';
import type { Product } from '../types.js';

const page = (json: unknown) =>
  `<html><head><script type="application/ld+json">${JSON.stringify(json)}</script></head><body></body></html>`;

const products = (html: string) =>
  extractFromSchemaOrg(html).entities.filter((e): e is Product => e.type === 'product');

// Modeled on the @graph actuity.tech ships: Organization + WebSite + a
// SoftwareApplication carrying three priced Offers.
const ACTUITY = page({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': '#org', name: 'Actuity', url: 'https://actuity.example' },
    { '@type': 'WebSite', '@id': '#site', name: 'Actuity', url: 'https://actuity.example' },
    {
      '@type': 'SoftwareApplication',
      name: 'Actuity',
      url: 'https://actuity.example',
      description: 'Checks whether AI agents can use a website.',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      offers: [
        { '@type': 'Offer', name: 'Free', price: '0.00', priceCurrency: 'USD', url: 'https://actuity.example/pricing' },
        {
          '@type': 'Offer', name: 'Starter', price: '29.00', priceCurrency: 'USD',
          priceSpecification: { '@type': 'UnitPriceSpecification', price: '29.00', priceCurrency: 'USD' },
        },
        { '@type': 'Offer', name: 'Growth', price: '79.00', priceCurrency: 'USD' },
      ],
    },
  ],
});

describe('schema-org: SoftwareApplication', () => {
  test('actuity-shaped graph yields $0 / $29 / $79 tiers with currency', () => {
    const [app, ...rest] = products(ACTUITY);
    assert.equal(rest.length, 0, 'one product for the app, not one per offer');
    assert.equal(app!.id, 'product:actuity');
    assert.equal(app!.name, 'Actuity');
    assert.equal(app!.description, 'Checks whether AI agents can use a website.');
    assert.deepEqual(app!.attributes, { url: 'https://actuity.example' });
    assert.deepEqual(app!.price, { amount: 0, currency: 'USD' }, 'price is the cheapest tier');
    assert.deepEqual(
      app!.variants!.map((v) => [v.name, v.price]),
      [
        ['Free', { amount: 0, currency: 'USD' }],
        ['Starter', { amount: 29, currency: 'USD' }],
        ['Growth', { amount: 79, currency: 'USD' }],
      ],
    );
    assert.equal(new Set(app!.variants!.map((v) => v.id)).size, 3);
  });

  test('result builds a snapshot that passes validate()', () => {
    const b = extractFromSchemaOrg(ACTUITY).entities.reduce((s, e) => s.add(e), snapshot('https://actuity.example', 'product_detail'));
    assert.deepEqual(validate(b.build()), []);
  });

  test('WebApplication / MobileApplication with a single Offer map price, no variants', () => {
    for (const t of ['WebApplication', 'MobileApplication']) {
      const [p] = products(page({ '@type': t, name: 'App', offers: { '@type': 'Offer', price: 9.5, priceCurrency: 'EUR' } }));
      assert.deepEqual(p!.price, { amount: 9.5, currency: 'EUR' }, t);
      assert.equal(p!.variants, undefined, t);
    }
  });

  test('unpriced / currency-less offers are skipped, app still extracted', () => {
    const [p] = products(page({ '@type': 'SoftwareApplication', name: 'App', offers: [{ price: '', priceCurrency: 'USD' }, { price: 5 }] }));
    assert.equal(p!.name, 'App');
    assert.equal(p!.price, undefined);
  });
});

describe('schema-org: array @type', () => {
  test('["Product","SoftwareApplication"] matches and uses all offers', () => {
    const [p] = products(page({
      '@type': ['Product', 'SoftwareApplication'],
      name: 'Dual',
      offers: [{ name: 'A', price: 10, priceCurrency: 'USD' }, { name: 'B', price: 20, priceCurrency: 'USD' }],
    }));
    assert.deepEqual(p!.price, { amount: 10, currency: 'USD' });
    assert.equal(p!.variants!.length, 2);
  });

  test('array containing Product keeps legacy Product mapping', () => {
    const [p] = products(page({ '@type': ['Product', 'Thing'], name: 'Mug', offers: { price: 12, priceCurrency: 'USD' } }));
    assert.deepEqual(p!.price, { amount: 12, currency: 'USD' });
  });

  test('array @type matches Article types too; unrelated arrays are ignored', () => {
    const docs = extractFromSchemaOrg(page({ '@type': ['Article', 'CreativeWork'], headline: 'Hello' })).entities;
    assert.equal(docs[0]!.type, 'document');
    assert.equal(extractFromSchemaOrg(page({ '@type': ['Thing', 'Place'], name: 'x' })).entities.length, 0);
  });
});

describe('schema-org: AggregateOffer', () => {
  test('lowPrice is the price, highPrice kept as attributes.price_high', () => {
    const [p] = products(page({
      '@type': 'SoftwareApplication',
      name: 'Range',
      offers: { '@type': 'AggregateOffer', lowPrice: '29', highPrice: '79', priceCurrency: 'USD', offerCount: 3 },
    }));
    assert.deepEqual(p!.price, { amount: 29, currency: 'USD' });
    assert.equal(p!.attributes!.price_high, 79);
    assert.equal(p!.variants, undefined);
  });

  test('nested offers become variants and inherit the aggregate currency', () => {
    const [p] = products(page({
      '@type': 'SoftwareApplication',
      name: 'Nested',
      offers: {
        '@type': 'AggregateOffer', lowPrice: 5, highPrice: 50, priceCurrency: 'GBP',
        offers: [{ name: 'Lite', price: 5 }, { name: 'Pro', price: 50 }],
      },
    }));
    assert.deepEqual(p!.price, { amount: 5, currency: 'GBP' });
    assert.deepEqual(p!.variants!.map((v) => v.price!.amount), [5, 50]);
    assert.equal(p!.variants![0]!.price!.currency, 'GBP');
  });
});

describe('schema-org: Product behavior unchanged', () => {
  test('Product with an offers array still takes the first offer', () => {
    const [p] = products(page({
      '@type': 'Product', name: 'Widget',
      offers: [{ price: 30, priceCurrency: 'USD' }, { price: 10, priceCurrency: 'USD' }],
    }));
    assert.deepEqual(p!.price, { amount: 30, currency: 'USD' });
    assert.equal(p!.variants, undefined);
    assert.equal(p!.attributes, undefined);
  });
});

/**
 * Extract entities from inline schema.org JSON-LD blocks.
 *
 * If a site already publishes JSON-LD (most e-commerce, news, recipes do),
 * we get a free Level-0 AHTML snapshot with zero developer work.
 */

import type { Entity, Product, Document, Money } from '../types.js';
import type { Extraction } from './merge.js';

const PRODUCT_TYPES = new Set(['Product', 'IndividualProduct', 'ProductModel']);
const APP_TYPES = new Set(['SoftwareApplication', 'WebApplication', 'MobileApplication']);
const ARTICLE_TYPES = new Set(['Article', 'BlogPosting', 'NewsArticle']);

export function extractFromSchemaOrg(html: string): Extraction {
  const entities: Entity[] = [];
  const blocks = matchAll(html, /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const block of blocks) {
    try {
      const data = JSON.parse(block);
      visit(data, entities);
    } catch {
      // skip malformed blocks
    }
  }
  return { source: 'schema-org', entities, actions: [] };
}

function visit(node: unknown, out: Entity[]): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const n of node) visit(n, out);
    return;
  }
  const obj = node as Record<string, unknown>;
  // `@type` may be a string or an array (e.g. ["Product","SoftwareApplication"]).
  const types = ([] as unknown[]).concat(obj['@type']);
  const is = (set: Set<string>) => types.some((t) => typeof t === 'string' && set.has(t));
  const isApp = is(APP_TYPES);

  if (is(PRODUCT_TYPES) || isApp) {
    const name = String(obj.name ?? '');
    const id = `product:${slug(name)}`;
    const p: Product = {
      id,
      type: 'product',
      name,
      ...(typeof obj.brand === 'object' && obj.brand && { brand: String((obj.brand as Record<string, unknown>).name ?? '') }),
      ...(typeof obj.description === 'string' && { description: obj.description }),
      ...(typeof obj.sku === 'string' && { sku: obj.sku }),
    };
    const offers = obj.offers as Record<string, unknown> | undefined;
    if (offers) {
      const offer = Array.isArray(offers) ? offers[0] : offers;
      if (offer) {
        if (isApp) {
          applyAppOffers(p, offers);
        } else if (offer.price !== undefined && offer.priceCurrency) {
          p.price = { amount: Number(offer.price), currency: String(offer.priceCurrency) };
        }
        const avail = String(offer.availability ?? '').toLowerCase();
        if (avail.includes('instock')) p.stock = { status: 'in_stock' };
        else if (avail.includes('outofstock')) p.stock = { status: 'out_of_stock' };
        else if (avail.includes('preorder')) p.stock = { status: 'preorder' };
      }
    }
    const rating = obj.aggregateRating as Record<string, unknown> | undefined;
    if (rating) {
      p.rating = {
        average: Number(rating.ratingValue ?? 0),
        count: Number(rating.reviewCount ?? rating.ratingCount ?? 0),
      };
    }
    if (isApp && typeof obj.url === 'string') p.attributes = { ...p.attributes, url: obj.url };
    out.push(p);
  } else if (is(ARTICLE_TYPES)) {
    const title = String(obj.headline ?? obj.name ?? '');
    const d: Document = {
      id: `document:${slug(title)}`,
      type: 'document',
      title,
      ...(typeof obj.datePublished === 'string' && { published_at: obj.datePublished }),
      ...(typeof obj.dateModified === 'string' && { modified_at: obj.dateModified }),
      ...(typeof obj.description === 'string' && { summary: obj.description }),
      ...(typeof obj.articleBody === 'string' && { content: obj.articleBody }),
      ...(typeof obj.inLanguage === 'string' && { language: obj.inLanguage }),
    };
    const author = obj.author;
    if (typeof author === 'object' && author) d.author = String((author as Record<string, unknown>).name ?? '');
    else if (typeof author === 'string') d.author = author;
    out.push(d);
  }

  // Recurse into nested arrays/objects so we catch deep entities
  for (const v of Object.values(obj)) visit(v, out);
}

/**
 * SoftwareApplication pricing: one Product, `price` = cheapest offer ("from $X"),
 * and when there are several tiers each one becomes a `variants[]` entry so no
 * price is lost. AggregateOffer with nested `offers` is expanded; without them
 * `lowPrice` is the price and `highPrice` lands in `attributes.price_high`.
 * ponytail: cheapest by raw amount, assumes one currency per app.
 */
function applyAppOffers(p: Product, raw: unknown): void {
  const tiers: Array<{ name?: string; money: Money; high?: number }> = [];
  const walk = (o: unknown, inherited?: unknown): void => {
    if (Array.isArray(o)) return o.forEach((x) => walk(x, inherited));
    if (!o || typeof o !== 'object') return;
    const r = o as Record<string, unknown>;
    const currency = r.priceCurrency ?? inherited;
    if (r.offers) return walk(r.offers, currency);
    const val = r.price ?? r.lowPrice;
    const amount = val === undefined || val === null || val === '' ? NaN : Number(val);
    if (!Number.isFinite(amount) || !currency) return;
    const high = Number(r.highPrice);
    tiers.push({
      ...(typeof r.name === 'string' && r.name && { name: r.name }),
      money: { amount, currency: String(currency) },
      ...(r.highPrice !== undefined && Number.isFinite(high) && { high }),
    });
  };
  walk(raw);
  if (!tiers.length) return;
  p.price = tiers.reduce((a, b) => (b.money.amount < a.money.amount ? b : a)).money;
  if (tiers.length > 1) {
    const seen = new Set<string>();
    p.variants = tiers.map((t, i) => {
      const name = t.name ?? `Offer ${i + 1}`;
      let id = `${p.id}:${slug(name)}`;
      if (seen.has(id)) id += `-${i + 1}`;
      seen.add(id);
      return { id, name, price: t.money };
    });
  } else if (tiers[0]!.high !== undefined) {
    p.attributes = { ...p.attributes, price_high: tiers[0]!.high };
  }
}

function matchAll(s: string, re: RegExp): string[] {
  const r: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) r.push(m[1]!);
  return r;
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'unknown';
}

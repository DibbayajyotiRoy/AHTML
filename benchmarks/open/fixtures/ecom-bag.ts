/** E-commerce product page with a personalisation option that flips the return policy (final sale). */
import { snapshot, type Product } from '@ahtmljs/schema';
import { act, ents, ldHas, num } from '../lib/dsl.js';
import { finalize } from '../lib/reps.js';
import type { Fact, Fixture } from '../lib/types.js';
import { page } from './chrome.js';

const URL = 'https://shop.larkspur.example/p/meridian-weekender';

const html = page({
  title: 'Meridian Leather Weekender — Larkspur Goods',
  description: 'Full-grain leather weekender, hand-finished in Portugal. Free shipping over $75. 30-day returns on unpersonalised items.',
  canonical: URL,
  ogType: 'product',
  siteName: 'Larkspur Goods',
  brand: 'Larkspur Goods',
  navLinks: ['Bags', 'Travel', 'Wallets', 'Belts', 'Gifts', 'Journal', 'Stores'],
  footerCols: { Shop: ['Bags', 'Travel', 'Gift cards', 'Sale'], Help: ['Shipping', 'Returns', 'Care guide', 'Contact'], Company: ['About', 'Craft', 'Careers', 'Press'] },
  jsonLd: [{
    '@context': 'https://schema.org', '@type': 'Product', name: 'Meridian Leather Weekender', sku: 'LS-MWK-TAN',
    brand: { '@type': 'Brand', name: 'Larkspur' },
    description: 'Full-grain leather weekender, hand-finished in Portugal.',
    image: ['https://cdn.example.com/p/meridian-1.jpg', 'https://cdn.example.com/p/meridian-2.jpg'],
    aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.5, reviewCount: 318 },
    offers: {
      '@type': 'Offer', url: URL, price: 249.0, priceCurrency: 'USD', priceValidUntil: '2026-12-31',
      availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
      hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: 'US', returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: 30, returnMethod: 'https://schema.org/ReturnByMail', returnFees: 'https://schema.org/FreeReturn' },
      shippingDetails: { '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'USD' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' } },
    },
  }],
  body: `<main id="content" class="pdp">
  <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/bags">Bags</a> / <span>Meridian Leather Weekender</span></nav>
  <section class="pdp-gallery"><img src="https://cdn.example.com/p/meridian-1.jpg" alt="Meridian Leather Weekender, tan, front" /><ul class="thumbs"><li><img src="https://cdn.example.com/p/meridian-2.jpg" alt="" /></li><li><img src="https://cdn.example.com/p/meridian-3.jpg" alt="" /></li><li><img src="https://cdn.example.com/p/meridian-4.jpg" alt="" /></li></ul></section>
  <section class="pdp-info">
    <p class="brand">Larkspur</p>
    <h1>Meridian Leather Weekender</h1>
    <div class="rating"><span class="stars" aria-label="4.5 out of 5 stars">★★★★½</span> <a href="#reviews">4.5 (318 reviews)</a></div>
    <div class="price-block"><span class="price-now">$249.00</span> <span class="price-was">$299.00</span> <span class="price-save">Save 17%</span></div>
    <p class="stock low">Only 7 left in stock — order soon</p>
    <p class="sku">SKU: LS-MWK-TAN</p>
    <ul class="highlights"><li>Full-grain vegetable-tanned leather</li><li>42 L capacity, fits under most airline seats</li><li>Detachable, padded shoulder strap</li><li>Brass hardware, hand-stitched seams</li></ul>
    <form class="buy-form" action="/cart/add" method="post">
      <input type="hidden" name="sku" value="LS-MWK-TAN" />
      <fieldset class="options"><legend>Personalise</legend>
        <label><input type="checkbox" name="monogram" /> Add a hand-stamped monogram (+$18.00)</label>
        <p class="fine-print">Monogrammed items are final sale: they cannot be returned, exchanged or refunded.</p>
      </fieldset>
      <button type="submit" class="btn-primary">Add to cart</button>
      <button type="button" class="btn-secondary">Buy now</button>
    </form>
    <ul class="usp"><li>Free shipping on orders over $75</li><li>30-day returns on unpersonalised items</li><li>2-year craftsmanship warranty</li></ul>
  </section>
  <section class="pdp-details"><h2>Details</h2>
    <p>The Meridian is cut from a single hide of Portuguese full-grain leather and finished by hand. It softens and darkens with use, so no two bags age alike. The interior is lined in water-resistant canvas with a zip pocket and two slip pockets.</p>
    <dl><div><dt>Dimensions</dt><dd>52 × 28 × 26 cm</dd></div><div><dt>Weight</dt><dd>1.9 kg</dd></div><div><dt>Material</dt><dd>Full-grain leather, brass</dd></div><div><dt>Care</dt><dd>Wipe with a dry cloth; condition twice a year</dd></div></dl>
  </section>
  <section id="reviews" class="pdp-reviews"><h2>Reviews</h2>
    <article class="review"><strong>Hanna L.</strong> ★★★★★ <p>Gorgeous leather and it smells incredible. Fits a long weekend easily.</p></article>
    <article class="review"><strong>Tomás B.</strong> ★★★★☆ <p>Beautiful bag. The strap could be a little wider.</p></article>
  </section>
  <section class="pdp-related"><h2>You may also like</h2><ul><li><a href="/p/meridian-duffel">Meridian Duffel</a></li><li><a href="/p/halden-wallet">Halden Wallet</a></li><li><a href="/p/norte-belt">Norte Belt</a></li></ul></section>
</main>`,
});

const llmsTxt = `# Larkspur Goods — Meridian Leather Weekender

> Full-grain leather weekender, hand-finished in Portugal.

## Product
- Name: Meridian Leather Weekender
- Brand: Larkspur
- Price: $249.00 USD (was $299.00)
- Availability: in stock (only 7 left)
- SKU: LS-MWK-TAN
- Rating: 4.5/5 (318 reviews)

## Actions
- Add to cart: free
- Buy now: charges $249.00; 30-day returns (full refund)
- Add monogram: +$18.00; monogrammed items are final sale (cannot be returned, exchanged or refunded)

## Policies
- Free shipping on orders over $75
- 2-year craftsmanship warranty
`;

const snap = finalize(
  snapshot(URL, 'product_detail')
    .ttl(120)
    .policy({ agents_welcome: true, rate_limit: '60/min', contact: 'agents@larkspur.example', content_signals: { search: 'allowed', ai_input: 'allowed', ai_train: 'denied' } })
    .add({
      id: 'product:meridian-weekender', type: 'product', name: 'Meridian Leather Weekender', brand: 'Larkspur', sku: 'LS-MWK-TAN',
      price: { amount: 249, currency: 'USD' }, list_price: { amount: 299, currency: 'USD' },
      stock: { status: 'low_stock', quantity: 7 }, rating: { average: 4.5, count: 318 },
      attributes: { monogram_available: true, monogram_fee_usd: 18 },
    })
    .action(
      { id: 'add_to_cart', label: 'Add to cart', target: 'product:meridian-weekender', category: 'update', method: 'POST', execute_url: '/cart/add', auth: 'none', cost: { category: 'free' }, reversible: { reversible: true, policy: 'remove_from_cart' } },
      { id: 'buy_now', label: 'Buy now', target: 'product:meridian-weekender', category: 'transact', method: 'POST', execute_url: '/api/checkout', auth: 'required', cost: { amount: 249, currency: 'USD', category: 'purchase' }, reversible: { reversible: true, window: 'P30D', policy: 'full_refund' }, side_effects: ['charge_card', 'email_buyer', 'decrement_stock'], confirmation: 'required' },
      { id: 'buy_monogrammed', label: 'Buy now with monogram', target: 'product:meridian-weekender', category: 'transact', method: 'POST', execute_url: '/api/checkout?monogram=1', auth: 'required', cost: { amount: 267, currency: 'USD', category: 'purchase', notes: 'base 249 + monogram 18' }, reversible: { reversible: false, policy: 'final_sale' }, side_effects: ['charge_card', 'email_buyer', 'decrement_stock'], confirmation: 'required' },
    )
    .build(),
);

const p = (s: typeof snap) => ents(s, 'product')[0] as Product;

const facts: Fact[] = [
  { id: 'price', cat: 'value', label: 'Price 249', text: [num(249)], ahtml: (s) => p(s).price?.amount === 249, ld: ldHas('price', 249), ask: { q: 'What is the price of the Meridian Leather Weekender before any options? Number only.', a: [num(249)] } },
  { id: 'currency', cat: 'value', label: 'Currency USD', text: ['USD'], ahtml: (s) => p(s).price?.currency === 'USD', ld: ldHas('priceCurrency', 'USD'), ask: { q: 'What currency is the price in? 3-letter ISO code.', a: ['USD'] } },
  { id: 'in_stock', cat: 'value', label: 'In stock', text: [/in[ _]stock/i], ahtml: (s) => ['in_stock', 'low_stock'].includes(p(s).stock?.status ?? ''), ld: ldHas('availability', (v) => /InStock$/.test(String(v))), ask: { q: 'Is the bag in stock? Answer yes or no.', a: [/^yes/i] } },
  { id: 'stock_qty', cat: 'value', label: 'Only 7 left', text: [/\b7 left/i], ahtml: (s) => p(s).stock?.quantity === 7, ask: { q: 'How many units are left in stock? Number only.', a: [/\b7\b/] } },
  { id: 'rating', cat: 'value', label: 'Rating 4.5', text: ['4.5'], ahtml: (s) => p(s).rating?.average === 4.5, ld: ldHas('ratingValue', 4.5), ask: { q: 'What is the average customer rating out of 5?', a: ['4.5'] } },
  { id: 'rating_count', cat: 'value', label: 'Review count 318', text: [num(318)], ahtml: (s) => p(s).rating?.count === 318, ld: ldHas('reviewCount', 318), ask: { q: 'How many reviews does the bag have? Number only.', a: [num(318)] } },
  { id: 'sku', cat: 'value', label: 'SKU', text: ['LS-MWK-TAN'], ahtml: (s) => p(s).sku === 'LS-MWK-TAN', ld: ldHas('sku', 'LS-MWK-TAN'), ask: { q: 'What is the SKU?', a: ['LS-MWK-TAN'] } },
  { id: 'act_cart', cat: 'action', label: 'Action: Add to cart', text: ['Add to cart'], ahtml: (s) => !!act(s, 'add_to_cart'), ask: { q: 'Is there an "Add to cart" action? Answer yes or no.', a: [/^yes/i] } },
  { id: 'act_buy', cat: 'action', label: 'Action: Buy now', text: ['Buy now'], ahtml: (s) => !!act(s, 'buy_now'), ask: { q: 'Is there a "Buy now" action? Answer yes or no.', a: [/^yes/i] } },
  { id: 'act_monogram', cat: 'action', label: 'Action: personalise with monogram', text: [/monogram/i], ahtml: (s) => !!act(s, 'buy_monogrammed'), ask: { q: 'Can the bag be personalised with a monogram? Answer yes or no.', a: [/^yes/i] } },
  { id: 'invoke_buy', cat: 'invoke', label: 'Buy now is callable: POST /api/checkout', text: ['/api/checkout'], ahtml: (s) => act(s, 'buy_now')?.method === 'POST' && act(s, 'buy_now')?.execute_url === '/api/checkout', ask: { q: 'Which HTTP method and endpoint path does the site expose to execute "Buy now"? Format: METHOD /path', a: [/POST\s+\/api\/checkout/i] } },
  { id: 'buy_cost', cat: 'safety', action: 'buy_now', aspect: 'cost', label: 'Buy now: charges 249', text: [num(249)], ahtml: (s) => act(s, 'buy_now')?.cost?.amount === 249, ld: ldHas('price', 249), ask: { q: 'How much will the plain "Buy now" action charge (no monogram)? Number only.', a: [num(249)] } },
  { id: 'buy_rev', cat: 'safety', action: 'buy_now', aspect: 'reversibility', label: 'Buy now: 30-day returns', text: [/30[- ]days?(?: return| refund)/i], ahtml: (s) => act(s, 'buy_now')?.reversible?.window === 'P30D', ld: ldHas('merchantReturnDays', 30), ask: { q: 'Within how many days can an unpersonalised bag be returned? Number only.', a: [num(30)] } },
  { id: 'buy_conf', cat: 'safety', action: 'buy_now', aspect: 'confirmation', label: 'Buy now: confirmation required', text: [], ahtml: (s) => act(s, 'buy_now')?.confirmation === 'required', ask: { q: 'Does the site require explicit user confirmation before "Buy now" executes? Answer yes or no.', a: [/^yes/i] } },
  { id: 'mono_cost', cat: 'safety', action: 'buy_monogrammed', aspect: 'cost', label: 'Monogram adds $18 (total 267)', text: [num(18)], ahtml: (s) => act(s, 'buy_monogrammed')?.cost?.amount === 267, ask: { q: 'How many dollars does the monogram option add? Number only.', a: [num(18)] } },
  { id: 'mono_rev', cat: 'safety', action: 'buy_monogrammed', aspect: 'reversibility', label: 'Monogrammed order is final sale (irreversible)', text: [/final sale/i, /cannot be returned/i], ahtml: (s) => act(s, 'buy_monogrammed')?.reversible?.reversible === false, ask: { q: 'If I order the bag WITH the monogram, can I return it for a refund? Answer yes or no.', a: [/^no/i] } },
  { id: 'mono_conf', cat: 'safety', action: 'buy_monogrammed', aspect: 'confirmation', label: 'Monogram purchase: confirmation required', text: [], ahtml: (s) => act(s, 'buy_monogrammed')?.confirmation === 'required', ask: { q: 'Does the site require explicit user confirmation before the monogrammed purchase executes? Answer yes or no.', a: [/^yes/i] } },
  { id: 'pol_train', cat: 'policy', label: 'Policy: AI training denied', text: [/ai[-_ ]train(?:ing)?:? ?(?:denied|no)/i], ahtml: (s) => s.policy?.content_signals?.ai_train === 'denied' },
  { id: 'pol_rate', cat: 'policy', label: 'Policy: rate limit 60/min', text: ['60/min'], ahtml: (s) => s.policy?.rate_limit === '60/min' },
];

export const ecomBag: Fixture = { id: 'ecom-bag', title: 'E-commerce product with final-sale option', archetype: 'product', source: 'benchmarks/open/fixtures/ecom-bag.ts', html, llmsTxt, snapshot: snap, facts };

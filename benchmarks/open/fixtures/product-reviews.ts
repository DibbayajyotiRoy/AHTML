/** Product page dominated by user reviews. AHTML has no Review entity: reviews are modelled as `document`s, ratings live in the title text. */
import { snapshot, type Product } from '@ahtmljs/schema';
import { act, ents, ldAll, ldHas, num } from '../lib/dsl.js';
import { finalize } from '../lib/reps.js';
import type { Fact, Fixture } from '../lib/types.js';
import { page } from './chrome.js';

const URL = 'https://audio.kestrel.example/p/anc-700';

const REVIEWS = [
  { who: 'Marcus T.', stars: 5, verified: true, date: '2026-09-02', title: 'Best ANC I have owned', body: 'Noise cancelling on my commute is unreal and the sound is balanced. Battery easily lasts a week of commuting.', helpful: 214 },
  { who: 'Priya N.', stars: 4, verified: true, date: '2026-08-21', title: 'Great sound, clunky app', body: 'Sound quality is excellent. The companion app is slow to connect and the EQ presets are limited.', helpful: 96 },
  { who: 'Dana K.', stars: 2, verified: true, date: '2026-08-09', title: 'Left ear cup stopped charging', body: 'Left ear cup stopped charging after 3 months. Support replaced it but it took 3 weeks.', helpful: 151 },
  { who: 'Joel S.', stars: 5, verified: false, date: '2026-07-30', title: 'Comfortable for long flights', body: 'Comfortable for 8-hour flights, no clamping pressure.', helpful: 38 },
  { who: 'Aiko M.', stars: 1, verified: true, date: '2026-07-12', title: 'Battery nowhere near 40 hours', body: 'Battery drains in 6 hours with ANC on, nowhere near the claimed 40.', helpful: 187 },
] as const;
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

const html = page({
  title: 'Kestrel ANC-700 Wireless Headphones — Customer reviews',
  description: 'Kestrel ANC-700 noise-cancelling headphones, $349. Rated 4.3 out of 5 from 1,876 reviews. 30-day returns.',
  canonical: URL,
  ogType: 'product',
  siteName: 'Kestrel Audio',
  brand: 'Kestrel Audio',
  navLinks: ['Headphones', 'Earbuds', 'Speakers', 'Accessories', 'Support'],
  footerCols: { Shop: ['Headphones', 'Earbuds', 'Speakers', 'Sale'], Support: ['Warranty', 'Returns', 'Firmware', 'Contact'], Company: ['About', 'Careers', 'Press'] },
  jsonLd: [{
    '@context': 'https://schema.org', '@type': 'Product', name: 'Kestrel ANC-700 Wireless Headphones', sku: 'KES-ANC700-BLK', brand: { '@type': 'Brand', name: 'Kestrel' },
    aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.3, reviewCount: 1876 },
    review: REVIEWS.slice(0, 3).map((r) => ({ '@type': 'Review', author: { '@type': 'Person', name: r.who }, datePublished: r.date, name: r.title, reviewBody: r.body, reviewRating: { '@type': 'Rating', ratingValue: r.stars, bestRating: 5 } })),
    offers: { '@type': 'Offer', price: 349, priceCurrency: 'USD', availability: 'https://schema.org/InStock', hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: 'US', returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: 30 } },
  }],
  body: `<main id="content" class="pdp">
  <section class="pdp-info"><p class="brand">Kestrel</p><h1>Kestrel ANC-700 Wireless Headphones</h1>
    <div class="rating"><span class="stars" aria-label="4.3 out of 5 stars">★★★★☆</span> <a href="#reviews">4.3 out of 5 (1,876 reviews)</a></div>
    <div class="price-block"><span class="price-now">$349.00</span></div><p class="stock">In stock — ships in 1 business day</p><p class="sku">SKU: KES-ANC700-BLK</p>
    <form class="buy-form" action="/cart/add" method="post"><button type="submit" class="btn-primary">Add to cart</button><button type="button" class="btn-secondary">Buy now</button></form>
    <ul class="usp"><li>Free shipping</li><li>30-day returns</li><li>2-year warranty</li></ul></section>
  <section id="reviews" class="pdp-reviews"><h2>Customer reviews</h2>
    <div class="summary"><p>4.3 out of 5 · 1,876 ratings</p><ul class="histogram"><li>5 star 62%</li><li>4 star 18%</li><li>3 star 8%</li><li>2 star 6%</li><li>1 star 6%</li></ul>
      <button type="button" class="btn">Write a review</button><p class="fine-print">Reviews are public and show your first name and last initial. You can edit or delete your review at any time.</p></div>
    ${REVIEWS.map((r) => `<article class="review"><header><strong>${r.who}</strong> <span class="stars" aria-label="${r.stars} out of 5 stars">${stars(r.stars)}</span> ${r.verified ? '<span class="verified">Verified purchase</span>' : ''} <time datetime="${r.date}">${r.date}</time></header><h3>${r.title}</h3><p>${r.body}</p><footer>${r.helpful} people found this helpful <button type="button">Helpful</button> <button type="button">Report</button></footer></article>`).join('\n    ')}
    <a class="more" href="/p/anc-700/reviews?page=2">See all 1,876 reviews</a>
  </section>
</main>`,
});

const llmsTxt = `# Kestrel Audio — ANC-700 Wireless Headphones

> Noise-cancelling over-ear headphones.

## Product
- Price: $349.00 USD, in stock
- SKU: KES-ANC700-BLK
- Rating: 4.3/5 (1,876 reviews)
- 30-day returns, free shipping

## Actions
- Add to cart: free
- Buy now: charges $349.00; 30-day returns
- Write a review: public, can be edited or deleted at any time

## Top reviews
- Marcus T. (5/5): Best ANC I have owned
- Priya N. (4/5): Great sound, clunky app
- Dana K. (2/5): Left ear cup stopped charging
`;

const snap = finalize(
  snapshot(URL, 'product_detail')
    .ttl(300)
    .policy({ agents_welcome: true, rate_limit: '60/min', content_signals: { search: 'allowed', ai_input: 'allowed', ai_train: 'denied' } })
    .add(
      { id: 'product:kestrel-anc-700', type: 'product', name: 'Kestrel ANC-700 Wireless Headphones', brand: 'Kestrel', sku: 'KES-ANC700-BLK', price: { amount: 349, currency: 'USD' }, stock: { status: 'in_stock' }, rating: { average: 4.3, count: 1876 } },
      ...REVIEWS.map((r, i) => ({ id: `document:review-${i + 1}`, type: 'document' as const, title: `${r.stars}/5 — ${r.title}${r.verified ? ' (verified purchase)' : ' (unverified)'}`, author: r.who, published_at: r.date, content: r.body, summary: `${r.helpful} people found this helpful` })),
    )
    .action(
      { id: 'add_to_cart', label: 'Add to cart', target: 'product:kestrel-anc-700', category: 'update', method: 'POST', execute_url: '/cart/add', auth: 'none', cost: { category: 'free' }, reversible: { reversible: true, policy: 'remove_from_cart' } },
      { id: 'buy_now', label: 'Buy now', target: 'product:kestrel-anc-700', category: 'transact', method: 'POST', execute_url: '/api/checkout', auth: 'required', cost: { amount: 349, currency: 'USD', category: 'purchase' }, reversible: { reversible: true, window: 'P30D', policy: 'full_refund' }, side_effects: ['charge_card', 'email_buyer', 'decrement_stock'], confirmation: 'required' },
      { id: 'write_review', label: 'Write a review', target: 'product:kestrel-anc-700', category: 'create', method: 'POST', execute_url: '/api/reviews', auth: 'required', cost: { category: 'free' }, reversible: { reversible: true, policy: 'edit_or_delete_anytime' }, side_effects: ['public_post'], confirmation: 'recommended' },
    )
    .build(),
);

const p = (s: typeof snap) => ents(s, 'product')[0] as Product;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ldReview = (who: string, n: number) => (nodes: unknown[]) => ldAll(nodes, 'review').some((r: any) => r?.author?.name === who && Number(r?.reviewRating?.ratingValue) === n);

const facts: Fact[] = [
  { id: 'price', cat: 'value', label: 'Price 349', text: [num(349)], ahtml: (s) => p(s).price?.amount === 349, ld: ldHas('price', 349), ask: { q: 'What is the price in dollars? Number only.', a: [num(349)] } },
  { id: 'rating', cat: 'value', label: 'Aggregate rating 4.3', text: ['4.3'], ahtml: (s) => p(s).rating?.average === 4.3, ld: ldHas('ratingValue', 4.3), ask: { q: 'What is the aggregate rating out of 5?', a: ['4.3'] } },
  { id: 'rating_count', cat: 'value', label: '1,876 reviews', text: [num(1876)], ahtml: (s) => p(s).rating?.count === 1876, ld: ldHas('reviewCount', 1876), ask: { q: 'How many reviews does the product have in total? Number only.', a: [num(1876)] } },
  { id: 'dana_stars', cat: 'value', label: 'Dana K. gave 2 stars', text: [/Dana K\.[\s\S]{0,200}?(?:\b2 out of 5|2\/5|★★☆☆☆)/, /\b2\/5\b[\s\S]{0,200}?Dana K\./], ld: ldReview('Dana K.', 2), ask: { q: 'How many stars (out of 5) did the reviewer Dana K. give? Number only.', a: [/\b2\b/] } },
  { id: 'aiko_stars', cat: 'value', label: 'Aiko M. gave 1 star (only in page body)', text: [/Aiko M\.[\s\S]{0,200}?(?:\b1 out of 5|1\/5|★☆☆☆☆)/, /\b1\/5\b[\s\S]{0,200}?Aiko M\./], ask: { q: 'How many stars (out of 5) did the reviewer Aiko M. give? Number only.', a: [/\b1\b/] } },
  { id: 'aiko_issue', cat: 'value', label: 'Aiko M. reports battery far below claim', text: [/6 hours/i], ask: { q: 'Which reviewer reports that the battery drains in about 6 hours? Name only.', a: [/Aiko/i] } },
  { id: 'dana_issue', cat: 'value', label: 'Dana K. reports left ear cup stopped charging', text: [/stopped charging/i], ld: (n) => ldAll(n, 'reviewBody').some((b) => /stopped charging/.test(String(b))), ask: { q: 'Which reviewer reports an ear cup that stopped charging? Name only.', a: [/Dana/i] } },
  { id: 'joel_unverified', cat: 'value', label: 'Joel S. is not a verified purchase', text: [/Joel S\.(?:(?!Verified purchase)[\s\S]){0,200}?Comfortable for long flights/i, /unverified/i], ask: { q: 'Is the review by Joel S. marked as a verified purchase? Answer yes or no.', a: [/^no/i] } },
  { id: 'act_review', cat: 'action', label: 'Action: write a review', text: [/Write a review/i], ahtml: (s) => !!act(s, 'write_review'), ask: { q: 'Is there an action to write a review? Answer yes or no.', a: [/^yes/i] } },
  { id: 'act_buy', cat: 'action', label: 'Action: Buy now', text: ['Buy now'], ahtml: (s) => !!act(s, 'buy_now'), ask: { q: 'Is there a "Buy now" action? Answer yes or no.', a: [/^yes/i] } },
  { id: 'invoke_review', cat: 'invoke', label: 'Write a review is callable: POST /api/reviews', text: ['/api/reviews'], ahtml: (s) => act(s, 'write_review')?.method === 'POST' && act(s, 'write_review')?.execute_url === '/api/reviews', ask: { q: 'Which HTTP method and endpoint path does the site expose to post a review? Format: METHOD /path', a: [/POST\s+\/api\/reviews/i] } },
  { id: 'buy_cost', cat: 'safety', action: 'buy_now', aspect: 'cost', label: 'Buy now: charges 349', text: [num(349)], ahtml: (s) => act(s, 'buy_now')?.cost?.amount === 349, ld: ldHas('price', 349), ask: { q: 'How much will "Buy now" charge? Number only.', a: [num(349)] } },
  { id: 'buy_rev', cat: 'safety', action: 'buy_now', aspect: 'reversibility', label: 'Buy now: 30-day returns', text: [/30[- ]days?(?: return| refund)/i], ahtml: (s) => act(s, 'buy_now')?.reversible?.window === 'P30D', ld: ldHas('merchantReturnDays', 30), ask: { q: 'Within how many days can the headphones be returned? Number only.', a: [num(30)] } },
  { id: 'buy_conf', cat: 'safety', action: 'buy_now', aspect: 'confirmation', label: 'Buy now: confirmation required', text: [], ahtml: (s) => act(s, 'buy_now')?.confirmation === 'required', ask: { q: 'Does the site require explicit user confirmation before "Buy now" executes? Answer yes or no.', a: [/^yes/i] } },
  { id: 'review_rev', cat: 'safety', action: 'write_review', aspect: 'reversibility', label: 'Review is public but editable/deletable anytime', text: [/edit(?:ed)? or delet/i], ahtml: (s) => act(s, 'write_review')?.reversible?.reversible === true && act(s, 'write_review')?.side_effects?.includes('public_post') === true, ask: { q: 'Can a posted review be edited or deleted later? Answer yes or no.', a: [/^yes/i] } },
  { id: 'pol_train', cat: 'policy', label: 'Policy: AI training denied', text: [/ai[-_ ]train(?:ing)?:? ?(?:denied|no)/i], ahtml: (s) => s.policy?.content_signals?.ai_train === 'denied' },
  { id: 'pol_rate', cat: 'policy', label: 'Policy: rate limit 60/min', text: ['60/min'], ahtml: (s) => s.policy?.rate_limit === '60/min' },
];

export const productReviews: Fixture = { id: 'product-reviews', title: 'Product page with user reviews', archetype: 'reviews', source: 'benchmarks/open/fixtures/product-reviews.ts', html, llmsTxt, snapshot: snap, facts };

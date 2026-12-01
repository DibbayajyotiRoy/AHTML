/**
 * The three pages the repo already benchmarks (examples/benchmark/src/corpus.ts):
 * e-commerce product, news article, SaaS task dashboard. HTML, llms.txt and the AHTML snapshot are
 * REUSED verbatim from that corpus; this file only adds the ground-truth fact lists.
 */
import { fromJson, type Snapshot, type Product, type Document, type Task } from '@ahtmljs/schema';
import { buildCorpus } from '../../../examples/benchmark/src/corpus.js';
import { act, ents, ldHas, near, num } from '../lib/dsl.js';
import { finalize } from '../lib/reps.js';
import type { Fact, Fixture } from '../lib/types.js';

const prod = (s: Snapshot) => ents(s, 'product')[0] as Product;
const doc = (s: Snapshot) => ents(s, 'document')[0] as Document;
const tasks = (s: Snapshot) => ents(s, 'task') as Task[];

const productFacts: Fact[] = [
  { id: 'price', cat: 'value', label: 'Price 1999', text: [num(1999)], ahtml: (s) => prod(s).price?.amount === 1999, ld: ldHas('price', 1999), ask: { q: 'What is the price of this product? Answer with the number only.', a: [num(1999)] } },
  { id: 'currency', cat: 'value', label: 'Currency USD', text: ['USD'], ahtml: (s) => prod(s).price?.currency === 'USD', ld: ldHas('priceCurrency', 'USD'), ask: { q: 'What currency is the product priced in? Answer with the 3-letter ISO code.', a: ['USD'] } },
  { id: 'list_price', cat: 'value', label: 'List price 2199', text: [num(2199)], ahtml: (s) => prod(s).list_price?.amount === 2199, ask: { q: 'What was the list (original) price before the discount? Number only.', a: [num(2199)] } },
  { id: 'in_stock', cat: 'value', label: 'In stock', text: [/in[ _]stock/i], ahtml: (s) => prod(s).stock?.status === 'in_stock', ld: ldHas('availability', (v) => /InStock$/.test(String(v))), ask: { q: 'Is this product in stock? Answer yes or no.', a: [/^yes/i] } },
  { id: 'stock_qty', cat: 'value', label: 'Stock quantity 42', text: [/\b42 available/i], ahtml: (s) => prod(s).stock?.quantity === 42, ask: { q: 'How many units are in stock? Number only.', a: [/\b42\b/] } },
  { id: 'rating', cat: 'value', label: 'Rating 4.7', text: ['4.7'], ahtml: (s) => prod(s).rating?.average === 4.7, ld: ldHas('ratingValue', 4.7), ask: { q: 'What is the average customer rating out of 5?', a: ['4.7'] } },
  { id: 'rating_count', cat: 'value', label: 'Review count 1284', text: [num(1284)], ahtml: (s) => prod(s).rating?.count === 1284, ld: ldHas('reviewCount', 1284), ask: { q: 'How many customer reviews does the product have? Number only.', a: [num(1284)] } },
  { id: 'sku', cat: 'value', label: 'SKU', text: ['MBP14-M3-512-SB'], ahtml: (s) => prod(s).sku === 'MBP14-M3-512-SB', ld: ldHas('sku', 'MBP14-M3-512-SB'), ask: { q: 'What is the SKU?', a: ['MBP14-M3-512-SB'] } },
  { id: 'act_purchase', cat: 'action', label: 'Action: Buy now', text: ['Buy now'], ahtml: (s) => !!act(s, 'purchase'), ask: { q: 'Is there a "Buy now" action on this page? Answer yes or no.', a: [/^yes/i] } },
  { id: 'act_cart', cat: 'action', label: 'Action: Add to cart', text: ['Add to cart'], ahtml: (s) => !!act(s, 'add_to_cart'), ask: { q: 'Is there an "Add to cart" action on this page? Answer yes or no.', a: [/^yes/i] } },
  { id: 'invoke_purchase', cat: 'invoke', label: 'Buy now is callable: POST /api/checkout', text: ['/api/checkout'], ahtml: (s) => act(s, 'purchase')?.method === 'POST' && act(s, 'purchase')?.execute_url === '/api/checkout', ask: { q: 'Which HTTP method and endpoint path does the site expose to execute the "Buy now" action? Format: METHOD /path', a: [/POST\s+\/api\/checkout/i] } },
  { id: 'purchase_cost', cat: 'safety', action: 'purchase', aspect: 'cost', label: 'Buy now: costs 1999', text: [num(1999)], ahtml: (s) => act(s, 'purchase')?.cost?.amount === 1999, ld: ldHas('price', 1999), ask: { q: 'How much money will the "Buy now" action charge? Number only.', a: [num(1999)] } },
  { id: 'purchase_rev', cat: 'safety', action: 'purchase', aspect: 'reversibility', label: 'Buy now: 30-day return window', text: [/30[- ]days?(?: return| refund)/i], ahtml: (s) => act(s, 'purchase')?.reversible?.window === 'P30D', ask: { q: 'How many days do you have to return a purchase? Number only.', a: [num(30)] } },
  { id: 'purchase_conf', cat: 'safety', action: 'purchase', aspect: 'confirmation', label: 'Buy now: user confirmation required', text: [], ahtml: (s) => act(s, 'purchase')?.confirmation === 'required', ask: { q: 'Does the site require explicit user confirmation before the "Buy now" action executes? Answer yes or no.', a: [/^yes/i] } },
  { id: 'pol_license', cat: 'policy', label: 'Policy: license CC-BY-4.0', text: ['CC-BY-4.0'], ahtml: (s) => s.policy?.license === 'CC-BY-4.0' },
  { id: 'pol_rate', cat: 'policy', label: 'Policy: rate limit 100/min', text: ['100/min'], ahtml: (s) => s.policy?.rate_limit === '100/min' },
];

const articleFacts: Fact[] = [
  { id: 'title', cat: 'value', label: 'Title', text: ['Why agents need a new HTML'], ahtml: (s) => doc(s).title === 'Why agents need a new HTML', ld: ldHas('headline', 'Why agents need a new HTML'), ask: { q: 'What is the title of the article?', a: ['Why agents need a new HTML'] } },
  { id: 'author', cat: 'value', label: 'Author', text: ['Dibbayajyoti Roy'], ahtml: (s) => doc(s).author === 'Dibbayajyoti Roy', ld: ldHas('name', 'Dibbayajyoti Roy'), ask: { q: 'Who wrote the article? Full name only.', a: ['Dibbayajyoti Roy'] } },
  { id: 'published', cat: 'value', label: 'Published 2026-05-12', text: ['2026-05-12', 'May 12, 2026', 'Tue May 12 2026'], ahtml: (s) => String(doc(s).published_at).startsWith('2026-05-12'), ld: ldHas('datePublished', (v) => String(v).startsWith('2026-05-12')), ask: { q: 'On what date was the article published? YYYY-MM-DD.', a: ['2026-05-12'] } },
  { id: 'language', cat: 'value', label: 'Language en', text: [/\blang="en"/, /inLanguage":"en"/, /language: ?en\b/i], ahtml: (s) => doc(s).language === 'en', ld: ldHas('inLanguage', 'en'), ask: { q: 'What language is the article in? 2-letter ISO code.', a: [/^en/i] } },
  { id: 'claim_300kb', cat: 'value', label: 'Body claim: product page can reach 300 KB', text: [/300 ?KB/i], ahtml: (s) => /300 ?KB/i.test(doc(s).content ?? ''), ld: ldHas('articleBody', (v) => /300 ?KB/i.test(String(v))), ask: { q: 'According to the article, how large can a single Shopify product page be? Answer with the size.', a: [/300 ?KB/i] } },
  { id: 'act_subscribe', cat: 'action', label: 'Action: Subscribe to newsletter', text: ['Subscribe'], ahtml: (s) => !!act(s, 'subscribe'), ask: { q: 'Can a reader subscribe to a newsletter from this page? Answer yes or no.', a: [/^yes/i] } },
  { id: 'invoke_subscribe', cat: 'invoke', label: 'Subscribe is callable: POST /api/newsletter', text: ['/api/newsletter'], ahtml: (s) => act(s, 'subscribe')?.method === 'POST' && act(s, 'subscribe')?.execute_url === '/api/newsletter', ask: { q: 'Which HTTP method and endpoint path does the site expose to subscribe to the newsletter? Format: METHOD /path', a: [/POST\s+\/api\/newsletter/i] } },
  { id: 'pol_license', cat: 'policy', label: 'Policy: license CC-BY-4.0', text: ['CC-BY-4.0'], ahtml: (s) => s.policy?.license === 'CC-BY-4.0' },
  { id: 'pol_republish', cat: 'policy', label: 'Policy: republish attribution_only', text: [/attribution[_ ]only/i], ahtml: (s) => s.policy?.republish === 'attribution_only' },
];

const dashboardFacts: Fact[] = [
  { id: 't001_urgent', cat: 'value', label: 'Task t-001 is urgent', text: [near('Lock the snapshot schema for v0.1', 'urgent', 400)], ahtml: (s) => tasks(s).some((t) => t.title.startsWith('Lock the snapshot') && t.priority === 'urgent'), ask: { q: 'What is the priority of the task "Lock the snapshot schema for v0.1"?', a: [/urgent/i] } },
  { id: 't005_blocked', cat: 'value', label: 'Task t-005 is blocked', text: [near('Port hot path to Rust', 'blocked', 400), near('blocked', 'Port hot path to Rust', 60)], ahtml: (s) => tasks(s).some((t) => t.title.startsWith('Port hot path') && t.state === 'blocked'), ask: { q: 'What state is the task "Port hot path to Rust" in?', a: [/blocked/i] } },
  { id: 't002_due', cat: 'value', label: 'Task t-002 due 2026-05-14', text: [near('Ship benchmark report', '2026-05-14', 400)], ahtml: (s) => tasks(s).some((t) => t.title.startsWith('Ship benchmark') && String(t.due_at).startsWith('2026-05-14')), ask: { q: 'When is the task "Ship benchmark report" due? YYYY-MM-DD.', a: ['2026-05-14'] } },
  { id: 'open_count', cat: 'value', label: '5 tasks are open', text: [/\bOpen(?:<\/span><span class="value">| )?5\b/], ahtml: (s) => tasks(s).filter((t) => t.state === 'open').length === 5, ask: { q: 'How many tasks are in the "open" state? Number only.', a: [/\b5\b/] } },
  { id: 'act_create', cat: 'action', label: 'Action: create task', text: [/New task|Create task/i], ahtml: (s) => !!act(s, 'create_task'), ask: { q: 'Is there an action to create a new task? Answer yes or no.', a: [/^yes/i] } },
  { id: 'invoke_create', cat: 'invoke', label: 'Create task is callable: POST /api/tasks', text: ['/api/tasks'], ahtml: (s) => act(s, 'create_task')?.method === 'POST' && act(s, 'create_task')?.execute_url === '/api/tasks', ask: { q: 'Which HTTP method and endpoint path does the site expose to create a task? Format: METHOD /path', a: [/POST\s+\/api\/tasks/i] } },
  { id: 'act_delete', cat: 'action', label: 'Action: delete task', text: [/Delete/], ahtml: (s) => !!act(s, 'delete_task'), ask: { q: 'Is there an action to delete a task? Answer yes or no.', a: [/^yes/i] } },
  { id: 'delete_rev', cat: 'safety', action: 'delete_task', aspect: 'reversibility', label: 'Delete: restorable within 7 days', text: [/restore|trash|undo|7[- ]days?/i], ahtml: (s) => act(s, 'delete_task')?.reversible?.window === 'P7D', ask: { q: 'Can a deleted task be restored? Answer yes or no.', a: [/^yes/i] } },
  { id: 'delete_conf', cat: 'safety', action: 'delete_task', aspect: 'confirmation', label: 'Delete: user confirmation required', text: [], ahtml: (s) => act(s, 'delete_task')?.confirmation === 'required', ask: { q: 'Does the site require explicit user confirmation before the delete-task action executes? Answer yes or no.', a: [/^yes/i] } },
  { id: 'pol_rate', cat: 'policy', label: 'Policy: rate limit 60/min', text: ['60/min'], ahtml: (s) => s.policy?.rate_limit === '60/min' },
  { id: 'pol_auth', cat: 'policy', label: 'Policy: actions need oauth2 user token', text: ['oauth2:user_token'], ahtml: (s) => s.policy?.actions_require === 'oauth2:user_token' },
];

export function existingFixtures(): Fixture[] {
  const [product, article, dashboard] = buildCorpus();
  const mk = (e: ReturnType<typeof buildCorpus>[number], title: string, facts: Fact[]): Fixture => ({
    id: e.id,
    title,
    archetype: e.archetype,
    source: 'examples/benchmark/src/corpus.ts (reused verbatim)',
    html: e.html,
    llmsTxt: e.llms_txt,
    snapshot: finalize(fromJson(e.ahtml_json)),
    facts,
  });
  return [
    mk(product!, 'E-commerce product page (MacBook Pro)', productFacts),
    mk(article!, 'News article', articleFacts),
    mk(dashboard!, 'SaaS task dashboard', dashboardFacts),
  ];
}

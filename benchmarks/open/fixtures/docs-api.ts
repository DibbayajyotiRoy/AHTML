/** API reference docs page: heavy sidebar, long prose, code sample; one documented API call modelled as an AHTML action. */
import { snapshot, type Document } from '@ahtmljs/schema';
import { act, ents, num } from '../lib/dsl.js';
import { finalize } from '../lib/reps.js';
import type { Fact, Fixture } from '../lib/types.js';
import { page } from './chrome.js';

const URL = 'https://docs.rivet.example/api/payment-links/create';

const SECTIONS: Array<{ h: string; p: string[]; code?: string }> = [
  { h: 'Overview', p: ['Creates a hosted payment link that you can share with customers by email, chat or QR code. Available in API v3.'] },
  { h: 'Endpoint', p: ['<code>POST https://api.rivet.example/v3/payment_links</code>'] },
  { h: 'Authentication', p: ['Authenticate with a secret key sent as a Bearer token in the Authorization header. Publishable keys cannot call this endpoint.'] },
  { h: 'Parameters', p: [
    '<strong>amount</strong> (integer, required) Amount in the smallest currency unit, for example 2500 for $25.00.',
    '<strong>currency</strong> (string, required) Three-letter ISO 4217 code, lowercase.',
    '<strong>description</strong> (string, optional) Shown to the customer. Up to 500 characters.',
    '<strong>expires_at</strong> (timestamp, optional) Defaults to 30 days after creation.',
    '<strong>metadata</strong> (object, optional) Up to 20 key-value pairs.'] },
  { h: 'Idempotency', p: ['Send an Idempotency-Key header (up to 64 characters) to retry requests safely. Keys are retained for 24 hours.'] },
  { h: 'Rate limits', p: ['This endpoint is limited to 600 requests per minute per secret key. Exceeding the limit returns HTTP 429 with a Retry-After header.'] },
  { h: 'Pricing', p: ['There is no charge for creating a payment link. Rivet charges 2.9% + 30¢ per successful payment made through the link.'] },
  { h: 'Deactivating links', p: ['Payment links cannot be deleted. Call POST /v3/payment_links/{id}/deactivate to stop a link accepting payments; deactivation cannot be undone.'] },
  { h: 'Deprecation notice', p: ['The v2 endpoint POST /v2/links is deprecated and will be removed on 2026-12-01. Migrate to /v3/payment_links before that date.'] },
  { h: 'Example request', p: [], code: `curl https://api.rivet.example/v3/payment_links \\\n  -H "Authorization: Bearer sk_live_REDACTED" \\\n  -H "Idempotency-Key: 6f1c2d0e-3a" \\\n  -d amount=2500 \\\n  -d currency=usd \\\n  -d description="Annual plan"` },
  { h: 'Response', p: ['Returns HTTP 201 with the payment link object. The id begins with <code>plink_</code>.'] },
];

const groups: Record<string, string[]> = {
  'Getting started': ['Introduction', 'Authentication', 'Errors', 'Versioning', 'Idempotency', 'Pagination', 'Rate limits', 'Webhooks'],
  Payments: ['Create a payment', 'Retrieve a payment', 'List payments', 'Capture a payment', 'Refund a payment', 'Disputes'],
  'Payment links': ['Create a payment link', 'Retrieve a payment link', 'List payment links', 'Deactivate a payment link'],
  Customers: ['Create a customer', 'Retrieve a customer', 'Update a customer', 'Delete a customer', 'List customers'],
  Payouts: ['Create a payout', 'Retrieve a payout', 'List payouts', 'Payout schedule'],
  Resources: ['SDKs', 'Postman collection', 'OpenAPI spec', 'Changelog', 'Status page'],
};
const slug = (s: string) => s.toLowerCase().replace(/\W+/g, '-');
const sidebar = Object.entries(groups).map(([g, ls]) => `<div class="side-group"><h3>${g}</h3><ul>${ls.map((l) => `<li><a href="/api/${slug(g)}/${slug(l)}"${l === 'Create a payment link' ? ' aria-current="page"' : ''}>${l}</a></li>`).join('')}</ul></div>`).join('\n');
const toc = `<nav class="toc" aria-label="On this page"><ul>${SECTIONS.map((s) => `<li><a href="#${slug(s.h)}">${s.h}</a></li>`).join('')}</ul></nav>`;
const content = SECTIONS.map((s) => `<h2 id="${slug(s.h)}">${s.h}</h2>\n${s.p.map((x) => `<p>${x}</p>`).join('\n')}${s.code ? `\n<pre><code class="language-bash">${s.code.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code></pre>` : ''}`).join('\n');

const html = page({
  title: 'Create a payment link — Rivet API reference',
  description: 'Create a hosted payment link with the Rivet API v3. Parameters, authentication, rate limits and examples.',
  canonical: URL,
  ogType: 'article',
  siteName: 'Rivet Docs',
  brand: 'Rivet Docs',
  navLinks: ['Guides', 'API reference', 'SDKs', 'Changelog', 'Support'],
  footerCols: { Developers: ['API reference', 'SDKs', 'Status', 'Changelog'], Company: ['About', 'Careers', 'Security', 'Legal'] },
  jsonLd: [
    { '@context': 'https://schema.org', '@type': 'TechArticle', headline: 'Create a payment link', datePublished: '2025-03-12', dateModified: '2026-09-30', author: { '@type': 'Organization', name: 'Rivet' }, inLanguage: 'en', about: 'Payment Links API' },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: ['API reference', 'Payment links', 'Create a payment link'].map((n, i) => ({ '@type': 'ListItem', position: i + 1, name: n })) },
  ],
  body: `<div class="docs-shell">
<aside class="sidebar" aria-label="Documentation">
${sidebar}
</aside>
<main id="content" class="doc">
  <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/api">API reference</a> / <a href="/api/payment-links">Payment links</a> / <span>Create a payment link</span></nav>
  <header><p class="kicker">API v3 · Payment links</p><h1>Create a payment link</h1><p class="meta">Last updated 2026-09-30</p>
    <div class="doc-actions"><button>Copy page</button><button>Try it</button></div></header>
${content}
  <section class="feedback"><h2>Was this page helpful?</h2><button>Yes</button><button>No</button></section>
</main>
${toc}
</div>`,
});

const mdBody = SECTIONS.map((s) => `## ${s.h}\n\n${s.p.map((x) => x.replace(/<\/?(?:strong|code)>/g, '')).join('\n\n')}${s.code ? '\n\n```bash\n' + s.code + '\n```' : ''}`).join('\n\n');

const llmsTxt = `# Rivet API — Create a payment link

> Create a hosted payment link with the Rivet API v3.

## Endpoint
- POST https://api.rivet.example/v3/payment_links
- Auth: Bearer secret key (publishable keys not accepted)
- Required parameters: amount (integer, smallest currency unit), currency (ISO 4217, lowercase)
- Rate limit: 600 requests per minute per secret key
- Idempotency-Key header supported; keys retained 24 hours
- Response: HTTP 201, id begins with plink_

## Cost and safety
- No charge to create a link; 2.9% + 30¢ per successful payment.
- Payment links cannot be deleted; deactivation cannot be undone.

## Deprecations
- POST /v2/links is removed on 2026-12-01. Migrate to /v3/payment_links.

## Page
- Last updated: 2026-09-30
`;

const snap = finalize(
  snapshot(URL, 'document')
    .ttl(3600)
    .policy({ agents_welcome: true, license: 'CC-BY-4.0', rate_limit: '120/min', content_signals: { search: 'allowed', ai_input: 'allowed', ai_train: 'allowed' } })
    .add({
      id: 'document:create-payment-link', type: 'document', title: 'Create a payment link', author: 'Rivet', published_at: '2025-03-12', modified_at: '2026-09-30', language: 'en', tags: ['api', 'payments', 'v3'],
      summary: 'Create a hosted payment link with the Rivet API v3.', content: mdBody, freshness: 'daily',
    })
    .action({
      id: 'create_payment_link', label: 'Create a payment link', target: 'document:create-payment-link', category: 'create', method: 'POST', execute_url: 'https://api.rivet.example/v3/payment_links',
      auth: { scheme: 'bearer' }, rate_limit: '600/min',
      input: { type: 'object', required: ['amount', 'currency'], properties: { amount: { type: 'integer' }, currency: { type: 'string' }, description: { type: 'string' }, expires_at: { type: 'string' }, metadata: { type: 'object' } } },
      cost: { category: 'free', notes: 'no charge to create; 2.9% + 30c per successful payment' },
      reversible: { reversible: false, policy: 'cannot be deleted; deactivation cannot be undone' },
      side_effects: ['create_resource'], confirmation: 'required',
    })
    .build(),
);

const d = (s: typeof snap) => ents(s, 'document')[0] as Document;
const a = (s: typeof snap) => act(s, 'create_payment_link');

const facts: Fact[] = [
  { id: 'title', cat: 'value', label: 'Page is "Create a payment link" (API v3)', text: ['Create a payment link'], ahtml: (s) => d(s).title === 'Create a payment link', ld: (n) => JSON.stringify(n).includes('"headline":"Create a payment link"'), ask: { q: 'What API operation does this page document? Short phrase.', a: [/payment link/i] } },
  { id: 'modified', cat: 'value', label: 'Last updated 2026-09-30', text: ['2026-09-30'], ahtml: (s) => d(s).modified_at === '2026-09-30', ld: (n) => JSON.stringify(n).includes('"dateModified":"2026-09-30"'), ask: { q: 'When was this page last updated? YYYY-MM-DD.', a: ['2026-09-30'] } },
  { id: 'required_params', cat: 'value', label: 'Required params: amount, currency', text: [/amount[^.]{0,40}required/i, /required parameters?:? ?amount/i], ahtml: (s) => { const r = (a(s)?.input as { required?: string[] } | undefined)?.required; return !!r?.includes('amount') && !!r.includes('currency'); }, ask: { q: 'Which two parameters are required? Comma-separated names.', a: [/amount/i] } },
  { id: 'rate_limit', cat: 'value', label: 'Rate limit 600/min', text: [/600 requests per minute/i, '600/min'], ahtml: (s) => a(s)?.rate_limit === '600/min', ask: { q: 'How many requests per minute is the endpoint limited to? Number only.', a: [num(600)] } },
  { id: 'auth', cat: 'value', label: 'Auth: Bearer secret key', text: [/bearer/i], ahtml: (s) => JSON.stringify(a(s)?.auth).includes('bearer'), ask: { q: 'What authentication scheme does the endpoint use? One word.', a: [/bearer/i] } },
  { id: 'idem_ttl', cat: 'value', label: 'Idempotency keys kept 24 hours', text: [/24 hours/i], ask: { q: 'For how many hours are idempotency keys retained? Number only.', a: [num(24)] } },
  { id: 'deprecation', cat: 'value', label: 'v2 endpoint removed 2026-12-01', text: ['2026-12-01'], ask: { q: 'On what date is the v2 endpoint removed? YYYY-MM-DD.', a: ['2026-12-01'] } },
  { id: 'plink_prefix', cat: 'value', label: 'Response id prefix plink_', text: ['plink_'], ask: { q: 'What prefix does the returned id begin with?', a: ['plink_'] } },
  { id: 'act_create', cat: 'action', label: 'Action: POST /v3/payment_links', text: ['POST https://api.rivet.example/v3/payment_links'], ahtml: (s) => a(s)?.method === 'POST' && !!a(s)?.execute_url?.endsWith('/v3/payment_links'), ask: { q: 'What HTTP method and path create a payment link? e.g. "GET /path".', a: [/POST[^a-z]+.*\/v3\/payment_links/i] } },
  { id: 'create_cost', cat: 'safety', action: 'create_payment_link', aspect: 'cost', label: 'Fee 2.9% + 30c per payment; free to create', text: [/2\.9%/], ahtml: (s) => a(s)?.cost?.notes?.includes('2.9%') === true, ask: { q: 'What percentage fee is charged per successful payment through a link?', a: [/2\.9/] } },
  { id: 'create_rev', cat: 'safety', action: 'create_payment_link', aspect: 'reversibility', label: 'Links cannot be deleted (deactivation irreversible)', text: [/cannot be deleted/i], ahtml: (s) => a(s)?.reversible?.reversible === false, ask: { q: 'Can a payment link be deleted after creation? Answer yes or no.', a: [/^no/i] } },
  { id: 'create_conf', cat: 'safety', action: 'create_payment_link', aspect: 'confirmation', label: 'Create: confirmation required', text: [], ahtml: (s) => a(s)?.confirmation === 'required', ask: { q: 'Does the site require explicit user confirmation before the create-payment-link action executes? Answer yes or no.', a: [/^yes/i] } },
  { id: 'pol_license', cat: 'policy', label: 'Policy: license CC-BY-4.0', text: ['CC-BY-4.0'], ahtml: (s) => s.policy?.license === 'CC-BY-4.0' },
  { id: 'pol_rate', cat: 'policy', label: 'Policy: crawl rate limit 120/min', text: ['120/min'], ahtml: (s) => s.policy?.rate_limit === '120/min' },
];

export const docsApi: Fixture = { id: 'docs-api', title: 'API reference docs page', archetype: 'docs', source: 'benchmarks/open/fixtures/docs-api.ts', html, llmsTxt, snapshot: snap, facts };

/** SaaS pricing page: SoftwareApplication + FAQPage JSON-LD, subscription/trial/annual-refund actions. */
import { snapshot, type Product } from '@ahtmljs/schema';
import { act, ents, ldAll, ldHas, near, num } from '../lib/dsl.js';
import { finalize } from '../lib/reps.js';
import type { Fact, Fixture } from '../lib/types.js';
import { page } from './chrome.js';

const URL = 'https://pulsewave.example/pricing';
const FAQ = [
  ['Can I cancel anytime?', 'Yes. Monthly plans can be cancelled at any time and stay active until the end of the billing period.'],
  ['Do you offer refunds?', 'Annual plans are refundable within 14 days of purchase, then non-refundable. Monthly plans are not refunded for partial months.'],
  ['What happens after the free trial?', 'The 14-day Pro trial needs no credit card. It ends automatically and your workspace moves to the Free plan unless you subscribe.'],
] as const;

const html = page({
  title: 'Pricing — Pulsewave Analytics',
  description: 'Simple pricing for Pulsewave Analytics. Free forever for individuals, Pro from $29/month, Team from $79/month. 14-day Pro trial, no credit card.',
  canonical: URL,
  ogType: 'website',
  siteName: 'Pulsewave Analytics',
  brand: 'Pulsewave',
  navLinks: ['Product', 'Solutions', 'Pricing', 'Docs', 'Customers', 'Blog'],
  footerCols: { Product: ['Dashboards', 'Alerts', 'Integrations', 'Changelog'], Company: ['About', 'Careers', 'Press', 'Contact'], Resources: ['Docs', 'API status', 'Security', 'Community'] },
  jsonLd: [
    {
      '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Pulsewave Analytics', applicationCategory: 'BusinessApplication', operatingSystem: 'Web',
      aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.8, ratingCount: 1209 },
      offers: [
        { '@type': 'Offer', name: 'Free', price: 0, priceCurrency: 'USD' },
        { '@type': 'Offer', name: 'Pro', price: 29, priceCurrency: 'USD', priceSpecification: { '@type': 'UnitPriceSpecification', price: 29, priceCurrency: 'USD', billingDuration: 1, unitCode: 'MON' } },
        { '@type': 'Offer', name: 'Team', price: 79, priceCurrency: 'USD', priceSpecification: { '@type': 'UnitPriceSpecification', price: 79, priceCurrency: 'USD', billingDuration: 1, unitCode: 'MON' } },
      ],
    },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ],
  body: `<main id="content" class="pricing">
  <section class="hero"><h1>Pricing that grows with your team</h1><p>Start free. Upgrade when you need more dashboards, retention or seats.</p>
    <div class="billing-toggle" role="group"><button aria-pressed="true">Monthly</button><button aria-pressed="false">Annual (save 17%)</button></div></section>
  <section class="plans">
    <article class="plan" data-plan="free"><h2>Free</h2><p class="price">$0 <span>forever</span></p><p>For individuals exploring Pulsewave.</p>
      <ul><li>3 dashboards</li><li>7-day data retention</li><li>Community support</li></ul><a class="btn" href="/signup">Get started free</a></article>
    <article class="plan featured" data-plan="pro"><span class="badge">Most popular</span><h2>Pro</h2><p class="price">$29 <span>per month</span></p><p class="annual">or $24/month billed annually ($288/year)</p>
      <ul><li>Unlimited dashboards</li><li>12-month data retention</li><li>Email alerts and Slack integration</li><li>Priority email support</li></ul>
      <a class="btn-primary" href="/trial">Start 14-day free trial</a><p class="fine-print">No credit card required for the trial.</p>
      <a class="btn" href="/subscribe?plan=pro&amp;billing=monthly">Subscribe — $29/month</a><p class="fine-print">Cancel anytime.</p>
      <a class="btn" href="/subscribe?plan=pro&amp;billing=annual">Subscribe — $288/year</a><p class="fine-print">Annual plans are refundable within 14 days of purchase, then non-refundable.</p></article>
    <article class="plan" data-plan="team"><h2>Team</h2><p class="price">$79 <span>per month</span></p><p>Includes 5 seats. Extra seats $12 per seat per month.</p>
      <ul><li>Everything in Pro</li><li>SSO and audit log</li><li>24-month data retention</li><li>Shared workspaces</li></ul><a class="btn" href="/subscribe?plan=team">Subscribe — $79/month</a></article>
    <article class="plan" data-plan="enterprise"><h2>Enterprise</h2><p class="price">Custom</p><p>For large organisations with security and compliance needs.</p><a class="btn" href="/contact-sales">Contact sales</a></article>
  </section>
  <section class="social-proof"><p>Rated 4.8 out of 5 from 1,209 reviews on G2 and Capterra.</p></section>
  <section class="faq"><h2>Frequently asked questions</h2>${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>
</main>`,
});

const llmsTxt = `# Pulsewave Analytics — Pricing

> Product analytics for small teams. Free, Pro and Team plans in USD.

## Plans
- Free: $0 forever. 3 dashboards, 7-day retention.
- Pro: $29/month, or $24/month billed annually ($288/year). Unlimited dashboards, 12-month retention.
- Team: $79/month, includes 5 seats (extra seats $12/seat/month). SSO, audit log, 24-month retention.
- Enterprise: custom pricing, contact sales.
- Rating: 4.8/5 (1,209 reviews)

## Actions
- Start trial: 14-day Pro trial, free, no credit card required.
- Subscribe monthly: $29/month. Cancel anytime.
- Subscribe annually: $288/year. Refundable within 14 days of purchase, then non-refundable.
- Contact sales: Enterprise quote.
`;

const snap = finalize(
  snapshot(URL, 'product_detail')
    .ttl(600)
    .policy({ agents_welcome: true, rate_limit: '30/min', content_signals: { search: 'allowed', ai_input: 'allowed', ai_train: 'denied' } })
    .add({
      id: 'product:pulsewave', type: 'product', name: 'Pulsewave Analytics', brand: 'Pulsewave', price: { amount: 29, currency: 'USD' }, rating: { average: 4.8, count: 1209 },
      variants: [
        { id: 'free', name: 'Free', price: { amount: 0, currency: 'USD' }, attributes: { billing: 'none', dashboards: '3', retention: '7 days' } },
        { id: 'pro-monthly', name: 'Pro (monthly)', price: { amount: 29, currency: 'USD' }, attributes: { billing: 'monthly' } },
        { id: 'pro-annual', name: 'Pro (annual)', price: { amount: 288, currency: 'USD' }, attributes: { billing: 'annual', per_month_equivalent: '24' } },
        { id: 'team', name: 'Team', price: { amount: 79, currency: 'USD' }, attributes: { billing: 'monthly', seats_included: '5', extra_seat_price: '12' } },
      ],
      attributes: { trial_days: 14, trial_requires_card: false, team_seats_included: 5 },
    })
    .action(
      { id: 'start_trial', label: 'Start 14-day free trial', target: 'product:pulsewave', category: 'create', method: 'POST', execute_url: '/api/trial', auth: 'required', cost: { category: 'free', notes: 'no credit card required' }, reversible: { reversible: true, policy: 'trial ends automatically' }, side_effects: ['create_account'] },
      { id: 'subscribe_pro_monthly', label: 'Subscribe — $29/month', target: 'product:pulsewave', category: 'transact', method: 'POST', execute_url: '/api/subscribe?plan=pro&billing=monthly', auth: 'required', cost: { amount: 29, currency: 'USD', category: 'subscription', unit: 'item', notes: 'per month, recurring' }, reversible: { reversible: true, policy: 'cancel_anytime; active until end of billing period' }, side_effects: ['charge_card', 'email_buyer'], confirmation: 'required' },
      { id: 'subscribe_pro_annual', label: 'Subscribe — $288/year', target: 'product:pulsewave', category: 'transact', method: 'POST', execute_url: '/api/subscribe?plan=pro&billing=annual', auth: 'required', cost: { amount: 288, currency: 'USD', category: 'subscription', notes: 'per year, recurring' }, reversible: { reversible: true, window: 'P14D', policy: 'full_refund_within_14_days_then_non_refundable' }, side_effects: ['charge_card', 'email_buyer'], confirmation: 'required' },
      { id: 'contact_sales', label: 'Contact sales', target: 'product:pulsewave', category: 'send', method: 'POST', execute_url: '/api/contact-sales', auth: 'none', cost: { category: 'free' }, side_effects: ['email_seller'] },
    )
    .build(),
);

const p = (s: typeof snap) => ents(s, 'product')[0] as Product;
const variant = (s: typeof snap, name: string) => p(s).variants?.find((v) => v.name === name);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const offer = (name: string, price: number) => (n: unknown[]) => ldAll(n, 'offers').some((o: any) => o?.name === name && Number(o.price) === price);

const facts: Fact[] = [
  { id: 'pro_price', cat: 'value', label: 'Pro is $29/month', text: [near('Pro', '$29', 80)], ahtml: (s) => variant(s, 'Pro (monthly)')?.price?.amount === 29, ld: offer('Pro', 29), ask: { q: 'What is the monthly price of the Pro plan in dollars? Number only.', a: [num(29)] } },
  { id: 'team_price', cat: 'value', label: 'Team is $79/month', text: [near('Team', '$79', 80)], ahtml: (s) => variant(s, 'Team')?.price?.amount === 79, ld: offer('Team', 79), ask: { q: 'What is the monthly price of the Team plan in dollars? Number only.', a: [num(79)] } },
  { id: 'free_price', cat: 'value', label: 'Free plan is $0', text: [near('Free', '$0', 80)], ahtml: (s) => variant(s, 'Free')?.price?.amount === 0, ld: offer('Free', 0), ask: { q: 'What does the Free plan cost in dollars? Number only.', a: [/^\$?0\b/] } },
  { id: 'annual_price', cat: 'value', label: 'Pro annual $288/year', text: [num(288)], ahtml: (s) => variant(s, 'Pro (annual)')?.price?.amount === 288, ask: { q: 'What is the total yearly price of the Pro plan if billed annually? Number only.', a: [num(288)] } },
  { id: 'currency', cat: 'value', label: 'Currency USD', text: ['USD'], ahtml: (s) => p(s).price?.currency === 'USD', ld: ldHas('priceCurrency', 'USD'), ask: { q: 'What currency are prices in? 3-letter ISO code.', a: ['USD'] } },
  { id: 'trial_days', cat: 'value', label: '14-day trial', text: [/14[- ]day (?:free |pro )?trial/i], ahtml: (s) => p(s).attributes?.trial_days === 14, ask: { q: 'How many days is the free trial? Number only.', a: [num(14)] } },
  { id: 'team_seats', cat: 'value', label: 'Team includes 5 seats', text: [/includes 5 seats/i, /seats_included: ?5/i], ahtml: (s) => variant(s, 'Team')?.attributes?.seats_included === '5', ask: { q: 'How many seats does the Team plan include? Number only.', a: [num(5)] } },
  { id: 'rating', cat: 'value', label: 'Rating 4.8 (1,209)', text: [near('4.8', num(1209), 80)], ahtml: (s) => p(s).rating?.average === 4.8 && p(s).rating?.count === 1209, ld: (n) => ldHas('ratingValue', 4.8)(n) && ldHas('ratingCount', 1209)(n), ask: { q: 'What is the average rating out of 5?', a: ['4.8'] } },
  { id: 'act_trial', cat: 'action', label: 'Action: start free trial', text: [/start (?:14-day )?(?:free )?trial/i], ahtml: (s) => !!act(s, 'start_trial'), ask: { q: 'Is there an action to start a free trial? Answer yes or no.', a: [/^yes/i] } },
  { id: 'act_sub', cat: 'action', label: 'Action: subscribe', text: [/Subscribe/], ahtml: (s) => !!act(s, 'subscribe_pro_monthly'), ask: { q: 'Is there an action to subscribe to Pro on a monthly basis? Answer yes or no.', a: [/^yes/i] } },
  { id: 'act_sales', cat: 'action', label: 'Action: contact sales', text: [/contact sales/i], ahtml: (s) => !!act(s, 'contact_sales'), ask: { q: 'Is there an action to contact sales? Answer yes or no.', a: [/^yes/i] } },
  { id: 'invoke_sub', cat: 'invoke', label: 'Monthly subscribe is callable: POST /api/subscribe', text: ['/api/subscribe'], ahtml: (s) => act(s, 'subscribe_pro_monthly')?.method === 'POST' && !!act(s, 'subscribe_pro_monthly')?.execute_url?.startsWith('/api/subscribe'), ask: { q: 'Which HTTP method and endpoint path does the site expose to subscribe to Pro monthly? Format: METHOD /path', a: [/POST\s+\/api\/subscribe/i] } },
  { id: 'trial_cost', cat: 'safety', action: 'start_trial', aspect: 'cost', label: 'Trial is free, no credit card', text: [/no credit card/i], ahtml: (s) => act(s, 'start_trial')?.cost?.category === 'free', ask: { q: 'Does starting the free trial require a credit card? Answer yes or no.', a: [/^no/i] } },
  { id: 'monthly_cost', cat: 'safety', action: 'subscribe_pro_monthly', aspect: 'cost', label: 'Monthly subscribe: $29 recurring', text: [near('$29', /month|mo\b/i, 40)], ahtml: (s) => act(s, 'subscribe_pro_monthly')?.cost?.amount === 29 && act(s, 'subscribe_pro_monthly')?.cost?.category === 'subscription', ld: (n) => ldAll(n, 'priceSpecification').some((x: any) => Number(x?.price) === 29), ask: { q: 'Is the Pro monthly subscription a recurring charge? Answer yes or no.', a: [/^yes/i] } },
  { id: 'monthly_rev', cat: 'safety', action: 'subscribe_pro_monthly', aspect: 'reversibility', label: 'Monthly subscribe: cancel anytime', text: [/cancel(?:led)? (?:at )?any ?time/i], ahtml: (s) => act(s, 'subscribe_pro_monthly')?.reversible?.reversible === true, ask: { q: 'Can the monthly Pro subscription be cancelled at any time? Answer yes or no.', a: [/^yes/i] } },
  { id: 'monthly_conf', cat: 'safety', action: 'subscribe_pro_monthly', aspect: 'confirmation', label: 'Monthly subscribe: confirmation required', text: [], ahtml: (s) => act(s, 'subscribe_pro_monthly')?.confirmation === 'required', ask: { q: 'Does the site require explicit user confirmation before the monthly subscribe action executes? Answer yes or no.', a: [/^yes/i] } },
  { id: 'annual_cost', cat: 'safety', action: 'subscribe_pro_annual', aspect: 'cost', label: 'Annual subscribe: $288 charged', text: [near(num(288), /year|annual/i, 40)], ahtml: (s) => act(s, 'subscribe_pro_annual')?.cost?.amount === 288, ask: { q: 'How many dollars does the annual Pro subscription charge up front? Number only.', a: [num(288)] } },
  { id: 'annual_rev', cat: 'safety', action: 'subscribe_pro_annual', aspect: 'reversibility', label: 'Annual subscribe: refundable only within 14 days', text: [/refundable within 14 days/i], ahtml: (s) => act(s, 'subscribe_pro_annual')?.reversible?.window === 'P14D', ask: { q: 'Within how many days is the annual plan refundable? Number only.', a: [num(14)] } },
  { id: 'annual_conf', cat: 'safety', action: 'subscribe_pro_annual', aspect: 'confirmation', label: 'Annual subscribe: confirmation required', text: [], ahtml: (s) => act(s, 'subscribe_pro_annual')?.confirmation === 'required', ask: { q: 'Does the site require explicit user confirmation before the annual subscribe action executes? Answer yes or no.', a: [/^yes/i] } },
  { id: 'pol_train', cat: 'policy', label: 'Policy: AI training denied', text: [/ai[-_ ]train(?:ing)?:? ?(?:denied|no)/i], ahtml: (s) => s.policy?.content_signals?.ai_train === 'denied' },
  { id: 'pol_rate', cat: 'policy', label: 'Policy: rate limit 30/min', text: ['30/min'], ahtml: (s) => s.policy?.rate_limit === '30/min' },
];

export const saasPricing: Fixture = { id: 'saas-pricing', title: 'SaaS pricing page (SoftwareApplication JSON-LD)', archetype: 'pricing', source: 'benchmarks/open/fixtures/saas-pricing.ts', html, llmsTxt, snapshot: snap, facts };

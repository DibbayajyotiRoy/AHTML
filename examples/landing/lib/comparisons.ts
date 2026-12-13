export type Row = readonly [feature: string, them: string, ahtml: string];

export type Comparison = {
  slug: string;
  competitor: string;
  competitorUrl: string;
  title: string;
  description: string;
  oneLiner: string;
  positioning: string;
  similarities: readonly string[];
  whenToUseThem: readonly string[];
  whenToUseAhtml: readonly string[];
  rows: readonly Row[];
};

export const COMPARISONS: Record<string, Comparison> = {
  'llms-txt': {
    slug: 'llms-txt',
    competitor: 'llms.txt',
    competitorUrl: 'https://llmstxt.org',
    title: 'AHTML vs llms.txt: when each one wins',
    description:
      'llms.txt is a markdown index of your site for LLMs. AHTML is a typed-entity + typed-action snapshot that compiles down to llms.txt for free. Use llms.txt for read-only docs sites; use AHTML when agents need to take action.',
    oneLiner: 'llms.txt tells an LLM what your site contains. AHTML tells an agent what your site can do.',
    positioning: 'AHTML compiles to llms.txt as a free byproduct. Installing AHTML gives you both, plus MCP and OpenAPI, all from one source of truth.',
    similarities: [
      'Both are open, and both aim to make a site easier for AI to read.',
      'Both can be served as a static endpoint with no auth.',
      'Both are additive: your existing HTML stays as it is.',
    ],
    whenToUseThem: [
      'You only need to expose a documentation index (links + descriptions).',
      'You don’t expose any actions, only read-only content.',
      'You can’t install a framework plugin (e.g. pure static HTML hosting).',
    ],
    whenToUseAhtml: [
      'Agents need to do things on your site, such as add to cart, file a ticket or book a slot.',
      'You want prices, SKUs and availability as typed fields, with no hand-written markup.',
      'You want an MCP server and OpenAPI generated for you, with llms.txt coming along too.',
      'You want signed, fresh snapshots so agents can trust what they read.',
    ],
    rows: [
      ['Format', 'Markdown', 'Compact text + JSON, plus emits llms.txt'],
      ['Typed entities (price, SKU, availability)', 'No', '✓'],
      ['Typed actions (cost, reversible, side-effects)', 'No', '✓'],
      ['Confirmation contract', 'No', '✓'],
      ['Freshness, TTL and ETag', 'No', '✓'],
      ['Emits MCP', 'No', '✓'],
      ['Emits OpenAPI 3.1', 'No', '✓'],
      ['Emits llms.txt', '✓ (is the format)', '✓ (auto)'],
      ['Token efficiency for fact-extraction', 'good', '5.3× less text, 100% vs 83% correct (our tests, partial run)'],
      ['Cryptographic signing (v0.2)', 'No', '✓'],
      ['Site-wide policy block', 'partial', '✓'],
      ['Framework plugin (Next/Vite/SvelteKit)', 'No', '✓'],
      ['License', 'CC BY 4.0', 'MIT (libraries)'],
    ],
  },

  firecrawl: {
    slug: 'firecrawl',
    competitor: 'Firecrawl',
    competitorUrl: 'https://firecrawl.dev',
    title: 'AHTML vs Firecrawl: site-emitted vs externally-crawled',
    description:
      'Firecrawl is a hosted crawler that turns your existing HTML into LLM-ready markdown from the outside. AHTML emits the same kind of structure from inside your app, with typed actions, MCP, and OpenAPI included. Different architectures, different trade-offs.',
    oneLiner: 'Firecrawl reads your site from the outside. AHTML emits structured data from the inside.',
    positioning: 'Firecrawl and AHTML solve adjacent problems: Firecrawl turns any URL into clean markdown via external crawl, AHTML turns your own app into a typed agent surface. The two compose, Firecrawl can crawl AHTML endpoints and get even cleaner output.',
    similarities: [
      'Both make web content easier for LLMs to consume.',
      'Both reduce token cost vs raw HTML.',
      'Both expose JSON-shaped output.',
    ],
    whenToUseThem: [
      'You need to scrape sites you don’t own.',
      'You can’t deploy a plugin to the target site.',
      'You’re fine paying per-request for a hosted service.',
    ],
    whenToUseAhtml: [
      'You own the site and want zero per-request inference cost.',
      'Agents need to take typed actions, not just read.',
      'You want MCP and OpenAPI emitted alongside the snapshot.',
      'You want sub-100ms response times (no remote crawl in the loop).',
      'You want cryptographic provenance (v0.2 signed snapshots).',
    ],
    rows: [
      ['Architecture', 'Hosted crawler (external)', 'Framework plugin (in-app)'],
      ['Works on sites you don’t own', '✓', 'No'],
      ['Zero per-request cost', 'No', '✓'],
      ['Latency', 'Crawl + parse round-trip', 'Single in-process call'],
      ['Typed actions (cost / reversible / side-effects)', 'No', '✓'],
      ['MCP server emitted', 'No', '✓'],
      ['OpenAPI 3.1 emitted', 'No', '✓'],
      ['llms.txt emitted', 'No', '✓'],
      ['Auth-walled data support', 'limited', '✓ (in your auth context)'],
      ['Signed provenance', 'No', '✓ (v0.2 roadmap)'],
      ['Pricing', 'Per-request SaaS', 'Free (MIT)'],
    ],
  },

  'schema-org': {
    slug: 'schema-org',
    competitor: 'schema.org JSON-LD',
    competitorUrl: 'https://schema.org',
    title: 'AHTML vs schema.org JSON-LD: extends, doesn’t replace',
    description:
      'schema.org JSON-LD describes what a thing is. AHTML adds typed actions, freshness, and a site-wide policy on top, and ingests your existing JSON-LD as a free Level-0 source.',
    oneLiner: 'schema.org describes entities. AHTML describes entities AND the actions you can take on them.',
    positioning: 'AHTML is not a competitor to schema.org. AHTML reads your existing schema.org markup to bootstrap a Level-0 snapshot with zero code changes.',
    similarities: [
      'Both describe typed things such as products, articles and events.',
      'Both can sit inside a page or be served from their own endpoint.',
      'Both are published as open standards anyone can use.',
    ],
    whenToUseThem: [
      'Search-engine rich results are all you need, and agents are not a goal.',
      'You’re happy writing JSON-LD by hand for each page type.',
      'You don’t need freshness, TTL, or rate-limit signaling.',
    ],
    whenToUseAhtml: [
      'You want agents to act on your pages, not only read them.',
      'You already have schema.org data and want actions, with cost and undo rules, added on top.',
      'You want each snapshot to carry its own freshness, TTL and ETag.',
      'You want a site-wide manifest at /.well-known/ahtml.json that agents can find first.',
    ],
    rows: [
      ['Typed entities', '✓', '✓ (ingests schema.org)'],
      ['Typed actions (with cost/reversibility)', '✓ (Action partial)', '✓ (first-class contract)'],
      ['Says a person must confirm', 'No', '✓'],
      ['Side-effect declarations', 'No', '✓'],
      ['Says how fresh it is (TTL)', 'No', '✓'],
      ['Conditional fetch (ETag)', 'No', '✓'],
      ['Rules for the whole site', 'No', '✓'],
      ['Rate-limit signaling', 'No', '✓'],
      ['Auto-generated from your data layer', 'No', '✓'],
      ['Emits MCP + OpenAPI + llms.txt', 'No', '✓'],
      ['Proof a page is genuine', 'No', '✓ (v0.2)'],
      ['Format', 'JSON-LD', 'JSON / compact text'],
    ],
  },
};

export const COMPARISON_SLUGS = Object.keys(COMPARISONS);

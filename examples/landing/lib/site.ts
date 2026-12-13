export const SITE_URL = process.env.SITE_URL ?? 'https://ahtml.dibbayajyoti.com';
export const GITHUB_URL = 'https://github.com/DibbayajyotiRoy/AHTML';
export const NPM_URL = 'https://www.npmjs.com/org/ahtmljs';

export const PRIMARY_NAV = [
  { href: '/#contract', label: 'Contract', hideOnPhone: true },
  { href: '/integrations/next', label: 'Integrations', hideOnPhone: false },
  { href: '/blog', label: 'Blog', hideOnPhone: false },
  { href: '/vs/llms-txt', label: 'Compare', hideOnPhone: true },
] as const;

export const FOOTER_GROUPS = [
  {
    title: 'Product',
    links: [
      { href: '/#contract', label: 'The action contract' },
      { href: '/integrations/next', label: 'Next.js' },
      { href: '/integrations/vite', label: 'Vite' },
      { href: '/integrations/sveltekit', label: 'SvelteKit' },
      { href: '/integrations/astro', label: 'Astro' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { href: '/blog', label: 'Blog' },
      { href: '/tools/agent-readiness', label: 'Score your site' },
      { href: '/vs/llms-txt', label: 'AHTML vs llms.txt' },
      { href: '/vs/schema-org', label: 'AHTML vs schema.org' },
      { href: '/demo/products/mbp-14-m3', label: 'Live demo product' },
    ],
  },
  {
    title: 'Project',
    links: [
      { href: '/about', label: 'About' },
      { href: GITHUB_URL, label: 'GitHub' },
      { href: '/contact', label: 'Contact' },
      { href: '/security', label: 'Security' },
      { href: '/privacy', label: 'Privacy' },
    ],
  },
  {
    title: 'Machine reading',
    links: [
      { href: '/ahtml', label: 'Live snapshot' },
      { href: '/ahtml/mcp.json', label: 'MCP tools' },
      { href: '/ahtml/openapi.json', label: 'OpenAPI 3.1' },
      { href: '/llms.txt', label: 'llms.txt' },
      { href: '/.well-known/ahtml.json', label: 'Discovery manifest' },
    ],
  },
] as const;

export function absoluteUrl(path = '/') {
  return new URL(path, SITE_URL).toString();
}

export const SITE_DESCRIPTION =
  'Give AI agents a clean version of every page, actions they can call, and rules they must follow. One setup outputs MCP, OpenAPI, llms.txt and an A2A agent card. Free and open source.';
export const CREATOR = {
  name: 'Dibbayajyoti Roy',
  github: 'https://github.com/DibbayajyotiRoy',
  site: 'https://dibbayajyoti.com',
  about: 'https://dibbayajyoti.com/about',
  // Add LinkedIn, X or an npm profile URL here and it lands in every page's structured data.
  sameAs: ['https://github.com/DibbayajyotiRoy', 'https://dibbayajyoti.com', 'https://dibbayajyoti.com/about'],
};
export const PERSON_ID = `${SITE_URL}/#creator`;
export const SOFTWARE_ID = `${SITE_URL}/#software`;

// Serialize JSON-LD safely for inline <script>: escape "<" (and U+2028/2029) to prevent breakout.
export const ldJson = (data: unknown) =>
  JSON.stringify(data).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16));

// Per-page openGraph. A page-level openGraph replaces the root one, so url, siteName and image are repeated here.
export const pageOg = (path: string, title: string, description: string, type: 'website' | 'article' = 'website') => ({
  title, description, url: path, siteName: 'AHTML', type, locale: 'en_US',
  images: [{ url: '/opengraph-image.png', width: 1200, height: 630 }],
});

export const HOME_FAQ = [
  { q: 'What is AHTML?', a: 'AHTML is an open-source toolkit that gives AI agents a clean version of every page on your site, actions they can call, and rules they must follow. One setup outputs MCP, OpenAPI, llms.txt and an A2A agent card.' },
  { q: 'Who made AHTML?', a: 'AHTML is built by Dibbayajyoti Roy. It is finished and needs no maintenance.' },
  { q: 'Is AHTML free?', a: 'Yes. AHTML is free and open source under the MIT license.' },
  { q: 'How is AHTML different from llms.txt and MCP?', a: 'llms.txt is a plain list of links for AI models to read, and MCP is a protocol agents use to call tools. AHTML sits underneath both. You describe your pages and actions once, and it generates llms.txt, an MCP server, OpenAPI and an A2A agent card from that one description, with rules attached.' },
  { q: 'How do I make my website readable by ChatGPT and other AI agents?', a: 'Give agents a compact, typed version of each page instead of raw HTML, and publish a llms.txt file and a sitemap. Allow AI crawlers in robots.txt. With AHTML you install one package for your framework, and it serves all of these from a single setup. You can score your site for free on this page.' },
  { q: 'How do I add it to my site?', a: 'Install the package for your framework, for example @ahtmljs/next for Next.js, and add the setup files. The Next.js guide on this site walks through it.' },
];

// Meta descriptions read best at 160 characters or fewer. Cut on a word, end with a full stop.
export const clip160 = (s: string) => {
  if (s.length <= 160) return s;
  const cut = s.slice(0, 159);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
  const head = stop > 90 ? cut.slice(0, stop) : cut.slice(0, cut.lastIndexOf(' '));
  return head.replace(/[ ,;:.]+$/, '') + '.';
};

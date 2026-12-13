import { posts } from '@/lib/posts';
import type { Block } from '@/lib/posts/types';
import { SITE_URL, SITE_DESCRIPTION, GITHUB_URL, NPM_URL, CREATOR, HOME_FAQ } from '@/lib/site';

export const dynamic = 'force-static';

const block = (b: Block): string => {
  switch (b.type) {
    case 'p': return b.text;
    case 'h2': return `### ${b.text}`;
    case 'list': return b.items.map((t) => `- ${t}`).join('\n');
    case 'callout': return `> ${b.text}`;
    case 'code': return '```' + b.lang + '\n' + b.code + '\n```';
    case 'stats': return b.items.map((s) => `- ${s.value}: ${s.label}`).join('\n');
    case 'table': return [
      b.caption ? `${b.caption}\n` : '',
      `| ${b.head.join(' | ')} |`, `| ${b.head.map(() => '---').join(' | ')} |`,
      ...b.rows.map((r) => `| ${r.join(' | ')} |`),
    ].join('\n');
  }
};

const post = (p: (typeof posts)[number]) => [
  `## ${p.title}`,
  `${SITE_URL}/blog/${p.slug} · ${p.date} · by ${CREATOR.name} · ${p.tags.join(', ')}`,
  `Headline result: ${p.hero.value} ${p.hero.label}`,
  p.summary,
  ...p.blocks.map(block),
  `Sources:\n${p.sources.map((s) => `- [${s.label}](${s.href})`).join('\n')}`,
].join('\n\n');

export function GET() {
  const body = [
    '# AHTML: the HTML of the agent web',
    `> ${SITE_DESCRIPTION}`,
    `Site: ${SITE_URL} · Short index: ${SITE_URL}/llms.txt`,
    '## What AHTML is',
    'AHTML is an MIT-licensed, open-source format plus 16 `@ahtmljs/*` npm packages. They give AI agents a compact, typed version of each page; turn site actions into calls that state cost, undo and confirmation rules (MCP server, OpenAPI, llms.txt, A2A agent card, WebMCP); and enforce "ask a person first" rules before risky actions run. AHTML reads existing JSON-LD; it does not emit it.',
    `## Who made it\n${CREATOR.name} (GitHub: ${CREATOR.github}, site: ${CREATOR.site}) builds and maintains AHTML.`,
    '## Install',
    '```bash\nnpm i @ahtmljs/next            # Next.js\nnpx @ahtmljs/cli doctor        # score a site and get a badge\n```',
    `Other frameworks: Vite, Hono, Astro, SvelteKit, LangChain and Python. Guides: ${SITE_URL}/integrations/next. Packages: ${NPM_URL}. Source and spec: ${GITHUB_URL}.`,
    '## Features',
    [
      'Agent-ready pages: a compact and a JSON version of every page, served automatically.',
      'Actions agents can call: a live MCP server, OpenAPI, an A2A agent card and WebMCP, all from one setup.',
      'Ask-first rules: actions that need a person\'s OK do not run until it is confirmed.',
      'Works on any site: agents can read sites that have not adopted AHTML yet (universal reader).',
      'Signed pages: ES256 / EdDSA, did:web.',
      'Only what changed: agents fetch just the changes since their last visit (diff + ETag).',
      'Safe fetching: an SSRF guard against reaching private networks.',
      'Score your site: `npx @ahtmljs/cli doctor`, or the free web tool at ' + `${SITE_URL}/tools/agent-readiness.`,
    ].map((t) => `- ${t}`).join('\n'),
    '## FAQ',
    HOME_FAQ.map(({ q, a }) => `**${q}**\n${a}`).join('\n\n'),
    '# Blog (full text)',
    ...posts.map(post),
    '## Links',
    [
      `Comparisons: ${SITE_URL}/vs/llms-txt, ${SITE_URL}/vs/firecrawl, ${SITE_URL}/vs/schema-org`,
      `Machine-readable: ${SITE_URL}/.well-known/ahtml.json, ${SITE_URL}/ahtml, ${SITE_URL}/ahtml/mcp.json, ${SITE_URL}/ahtml/openapi.json`,
      `Spec: ${GITHUB_URL}/blob/main/SPEC.md`,
    ].map((t) => `- ${t}`).join('\n'),
  ].join('\n\n') + '\n';
  return new Response(body, { headers: { 'content-type': 'text/markdown; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}

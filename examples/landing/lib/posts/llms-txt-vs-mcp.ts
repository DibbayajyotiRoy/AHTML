import type { Post } from './types';

export const post: Post = {
  slug: 'llms-txt-vs-mcp',
  title: 'llms.txt vs MCP vs AHTML: what is the difference?',
  date: '2026-12-13',
  summary:
    'llms.txt is a list of links for AI to read. MCP lets an AI call tools. AHTML describes your pages and actions once and generates both. Here is how they differ and when each one is enough.',
  readingMinutes: 4,
  tags: ['llms.txt', 'mcp', 'comparison'],
  hero: { value: '3 jobs', label: 'read, act, and generate both' },
  blocks: [
    { type: 'p', text: 'These three names come up together, but they do different jobs. Here is the plain version.' },
    {
      type: 'table',
      caption: 'The three side by side',
      head: ['', 'What it is', 'What an AI can do with it'],
      rows: [
        ['llms.txt', 'A text file at /llms.txt with a list of your best pages and a line on each', 'Find and read your pages'],
        ['MCP', 'A standard way for an AI app to connect to tools and data', 'Call actions, like "search" or "place an order"'],
        ['AHTML', 'A toolkit that takes one description of your pages and actions and generates the rest', 'Read clean facts, see the rules for each action, and get llms.txt and an MCP server for free'],
      ],
    },
    { type: 'h2', text: 'llms.txt' },
    { type: 'p', text: 'It is a simple Markdown file. You write it by hand or generate it. It points AI to the pages that matter. It cannot describe an action, such as a purchase, and it carries no rules.' },
    { type: 'p', text: 'It is also not universal. Some AI companies have said they do not read it. Treat it as a cheap hint.' },
    { type: 'h2', text: 'MCP' },
    { type: 'p', text: 'MCP, the Model Context Protocol, lets an AI app talk to your service the same way every time. You build a server that lists tools. Each tool is something the AI may do. MCP tool labels are hints from the tool author. They are not enforced by themselves.' },
    { type: 'h2', text: 'AHTML' },
    { type: 'p', text: 'AHTML sits under both. You describe a page once: its facts and its actions, including the price, whether it can be undone, and whether a person must approve it. AHTML then generates llms.txt, an MCP server, an OpenAPI file and an agent card from that one description. It can also refuse to run an action until it is confirmed.' },
    { type: 'h2', text: 'Which one do you need?' },
    {
      type: 'list',
      items: [
        'Only want AI to find your content: a llms.txt file and a sitemap are enough.',
        'Want AI to do things in your product: you need an MCP server.',
        'Want both, without keeping them in sync by hand, and want rules on risky actions: that is what AHTML is for.',
      ],
    },
    { type: 'callout', text: 'You can use them together. AHTML does not replace MCP or llms.txt. It writes them for you.' },
  ],
  sources: [
    { label: 'llms.txt proposal', href: 'https://llmstxt.org/' },
    { label: 'Model Context Protocol', href: 'https://modelcontextprotocol.io' },
    { label: 'AHTML on GitHub', href: 'https://github.com/DibbayajyotiRoy/AHTML' },
  ],
};

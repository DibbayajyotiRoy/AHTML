import type { Post } from './types';

export const post: Post = {
  slug: 'readable-by-chatgpt',
  title: 'How do I make my website readable by ChatGPT?',
  date: '2026-12-13',
  summary:
    'Let the AI crawlers in, give them a clean copy of each page, and list your pages in a sitemap and an llms.txt file. Here are the five steps, in order, with what each one does and does not do.',
  readingMinutes: 4,
  tags: ['chatgpt', 'seo', 'ai crawlers', 'how-to'],
  hero: { value: '5 steps', label: 'to a site AI can read' },
  blocks: [
    { type: 'p', text: 'Short answer: let the AI crawlers in, give them a clean version of each page, and make your pages easy to find. Nothing here needs a paid tool.' },
    { type: 'h2', text: '1. Let the AI crawlers in' },
    { type: 'p', text: 'Many sites block AI bots by accident, through robots.txt or a host setting. If the bot cannot fetch your page, no AI can read it.' },
    {
      type: 'table',
      caption: 'Common AI crawlers and who runs them',
      head: ['Crawler name', 'Run by', 'What it does'],
      rows: [
        ['GPTBot', 'OpenAI', 'Collects pages for training'],
        ['OAI-SearchBot', 'OpenAI', 'Finds pages for ChatGPT search'],
        ['ChatGPT-User', 'OpenAI', 'Opens a page when a person asks ChatGPT to'],
        ['ClaudeBot', 'Anthropic', 'Collects pages for training'],
        ['PerplexityBot', 'Perplexity', 'Finds pages for its answers'],
        ['Google-Extended', 'Google', 'Controls whether Gemini may use your pages'],
      ],
    },
    { type: 'p', text: 'To allow them all, your robots.txt needs a rule for each name that does not say Disallow. If you use Cloudflare, also check that "Block AI bots" is off. It overrides robots.txt.' },
    { type: 'h2', text: '2. Show them the words, not just the scripts' },
    { type: 'p', text: 'Most AI crawlers do not run JavaScript. If your page text only appears after a script runs, they see an empty page. Make sure the main text is in the HTML the server sends.' },
    { type: 'h2', text: '3. Give them a short copy of each page' },
    { type: 'p', text: 'A normal page carries a lot of menus, footers and scripts. An AI pays to read every word of that. A compact version holds the same facts in far less text. On our 8 test pages, the compact AHTML version was 625 tokens against 3,284 for the raw HTML, about 5.3 times less. Those are our own pages, so treat it as an early result.' },
    { type: 'h2', text: '4. Make your pages easy to find' },
    {
      type: 'list',
      items: [
        'A sitemap.xml that lists every page.',
        'A llms.txt file: a plain list of your best pages, with one line on each.',
        'Structured data (JSON-LD) on key pages, so the facts are labelled.',
      ],
    },
    { type: 'h2', text: '5. Write answers, not slogans' },
    { type: 'p', text: 'AI assistants quote pages that answer a question in the first sentence. Put the answer first, then the detail. A short FAQ with real questions helps.' },
    { type: 'h2', text: 'What this does not do' },
    {
      type: 'list',
      items: [
        'No step guarantees ChatGPT will mention you. It decides on its own.',
        'Support for llms.txt is uneven. Some AI companies have said they do not use it. It costs a few minutes, so it is a cheap extra, not a fix.',
        'Being mentioned on other sites (GitHub, Reddit, news) matters as much as your own pages.',
      ],
    },
    { type: 'callout', text: 'You can check your own site for free with the AHTML score tool on this site. It runs these checks and tells you what to fix.' },
  ],
  sources: [
    { label: 'OpenAI: crawlers and how to allow or block them', href: 'https://platform.openai.com/docs/bots' },
    { label: 'llms.txt proposal', href: 'https://llmstxt.org/' },
    { label: 'AHTML token benchmark', href: 'https://github.com/DibbayajyotiRoy/AHTML/tree/main/benchmarks' },
  ],
};

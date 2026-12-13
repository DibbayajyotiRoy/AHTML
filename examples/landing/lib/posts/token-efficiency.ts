import type { Post } from './types';

export const post: Post = {
  slug: 'token-efficiency',
  title: 'Agents can read your page in a fifth of the text',
  date: '2026-10-23',
  summary:
    'An open, repeatable benchmark of how much text an AI agent must read to get a page\'s facts, across raw HTML, Markdown, llms.txt, JSON-LD and AHTML. It includes the places where AHTML loses.',
  readingMinutes: 5,
  tags: ['benchmark', 'tokens', 'llms.txt', 'JSON-LD'],
  hero: { value: '5.3×', label: 'less text than raw HTML' },
  blocks: [
    {
      type: 'p',
      text: 'When an AI agent visits your page, it reads everything: menus, cookie banners, tracking scripts and footers. A typical page in our test was over 3,000 tokens long. A token is a chunk of text that an AI reads and pays for. Most of those tokens carry no facts. We wanted to know how much smaller a page can get, and what you lose on the way.',
    },
    { type: 'h2', text: 'What we measured' },
    {
      type: 'p',
      text: 'We built 8 realistic pages: a product page, a news article, a dashboard, a shopping bag, a pricing page, API docs, a hotel booking and a page of reviews. For each page we wrote a list of ground-truth facts. There are 93 content facts. They cover prices, availability, ratings, which buttons exist, and, for risky actions, what they cost and whether you can undo them.',
    },
    {
      type: 'p',
      text: 'Then we turned each page into several forms an agent could read. We counted the tokens in each form. We also checked how many of the 93 facts an agent could find in it, and how many were stored as typed data instead of loose prose.',
    },
    { type: 'h2', text: 'The results' },
    {
      type: 'stats',
      items: [
        { value: '5.3×', label: 'fewer tokens than raw HTML (625 vs 3,284)' },
        { value: '93/93', label: 'content facts found in AHTML compact' },
        { value: '85/93', label: 'facts as typed data, vs 40/93 in raw HTML' },
        { value: '12/12', label: 'cost and undo terms typed, vs 2/12' },
      ],
    },
    {
      type: 'table',
      caption: 'Mean tokens per page and content facts found, out of 93. Fewer tokens is cheaper.',
      head: ['Format', 'Mean tokens', 'Facts found', 'Facts as typed data'],
      rows: [
        ['Raw HTML', '3,284', '92', '40'],
        ['Markdown', '454', '86', '0'],
        ['llms.txt (hand-written, fact-rich)', '231', '85', '0'],
        ['JSON-LD only', '250', '45', '40'],
        ['AHTML compact', '625', '93', '85'],
        ['Markdown + JSON-LD + llms.txt', '937', '91', '40'],
        ['AHTML made automatically from HTML', '208', '35', '24'],
      ],
    },
    {
      type: 'p',
      text: 'AHTML compact used about a fifth of the text of raw HTML and still found every fact. The stack of Markdown, JSON-LD and llms.txt together took 937 tokens and found 91 of the 93. The compact form also lost nothing when we wrote it out and read it back, on all 8 pages.',
    },
    { type: 'h2', text: 'What this means for your site' },
    {
      type: 'list',
      items: [
        'If agents read your raw HTML today, they pay for about five times more text than they need to.',
        'Your page text is probably fine. Raw HTML already held 92 of the 93 facts. The gain is in how cheaply and how reliably they can be read.',
        'Facts that matter before an agent acts, like what a button costs and whether you can undo it, are usually only prose. AHTML stores them as fields.',
        'If you already publish good prose, JSON-LD and llms.txt, you have most of the content covered.',
      ],
    },
    { type: 'h2', text: 'Where AHTML doesn\'t win' },
    {
      type: 'p',
      text: 'AHTML compact is not the smallest option. Markdown took 454 tokens and a hand-written llms.txt took 231, against 625 for AHTML. JSON-LD alone took 250.',
    },
    {
      type: 'p',
      text: 'Per token, llms.txt packs in more facts: 46.0 facts per 1,000 tokens, against 18.6 for AHTML compact. If all you want is a cheap summary, a good llms.txt is hard to beat.',
    },
    {
      type: 'p',
      text: 'On page content, AHTML adds very little. Compared with the best mix of other formats, it found 2 more facts out of 93. The real edge is typed data and actions: cost, undo terms, a callable endpoint and a must-confirm flag for each action. Those are declared as data. Other formats mostly leave them as prose or leave them out.',
    },
    {
      type: 'callout',
      text: 'If your site does nothing, AHTML is weaker than JSON-LD. Auto-extracting AHTML from plain HTML found 35 of 93 facts. The page\'s own JSON-LD found 45 of 93. The extractor only understands a few schema.org types.',
    },
    {
      type: 'p',
      text: 'This benchmark also measures only whether a fact is available. It does not test whether agents make fewer mistakes because of it.',
    },
    { type: 'h2', text: 'How we tested' },
    {
      type: 'p',
      text: 'The default mode is deterministic. It needs no API key and no network, and it gives the same output every time apart from the timestamp. Tokens are counted with real tokenizers: the Claude tokenizer, plus two OpenAI ones. We report the Claude counts here. Each fact is scored as typed, as plain text found by an exact string match, or as absent. You can run it yourself:',
    },
    { type: 'code', lang: 'bash', code: 'npm ci\nnpm run build:packages\nnpm run benchmark:open' },
    { type: 'h2', text: 'Caveats' },
    {
      type: 'list',
      items: [
        'One author wrote the page fixtures, the AHTML snapshots and the fact list. That makes the snapshots a best case. Real sites are messier.',
        'There are only 8 pages and 126 facts in total, with no confidence intervals. A different set of pages would move the numbers.',
        'The llms.txt files were written by hand and are deliberately thorough. Typical llms.txt files are shorter indexes, and that form found only 14 of 93 facts.',
        'The pages are synthetic and state costs and terms in plain view. Many real pages bury them, which would lower the score of every text format.',
        'The optional test with real language models was not run, so there are no accuracy numbers for agents.',
      ],
    },
  ],
  sources: [
    { label: 'Benchmark write-up (docs/benchmark.md)', href: 'https://github.com/DibbayajyotiRoy/AHTML/blob/main/docs/benchmark.md' },
    { label: 'Benchmark code, fixtures and results', href: 'https://github.com/DibbayajyotiRoy/AHTML/tree/main/benchmarks/open' },
  ],
};

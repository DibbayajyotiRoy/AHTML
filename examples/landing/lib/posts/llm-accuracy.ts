import type { Post } from './types';

export const post: Post = {
  slug: 'llm-accuracy',
  title: 'Can an AI answer from it? 100% from AHTML, 83% from raw HTML',
  date: '2026-11-25',
  summary:
    'We gave one small AI model each version of a page and asked it questions. AHTML got every answer right. Raw HTML got 83% and needed about five times the text. This is a partial, early result.',
  readingMinutes: 4,
  tags: ['benchmark', 'accuracy', 'llm'],
  hero: { value: '100%', label: 'correct answers (partial run)' },
  blocks: [
    {
      type: 'p',
      text: 'Shorter is only good if the AI still gets the answer right. A page that costs few tokens but leaves out the price, the refund rule or the "this cannot be undone" warning is not a win. So we tested it. We gave an AI model one version of a page at a time and asked it questions.',
    },
    {
      type: 'callout',
      text: 'This is a partial, early result. The run stopped after 744 of 2,200 planned calls because our API credit ran out. Only 3 of 8 pages finished. Read the numbers as a first look, not a verdict.',
    },
    { type: 'h2', text: 'What we asked' },
    {
      type: 'p',
      text: 'The model was gpt-4o-mini, a small and cheap model. For each page we made several versions of it: raw HTML, Markdown, llms.txt, JSON-LD, AHTML in compact and JSON form, a few combinations, and AHTML that was auto-extracted from the HTML.',
    },
    {
      type: 'p',
      text: 'The questions came in three kinds. Value questions ask for a fact, such as a price. Action questions ask what a user or agent can do, such as whether an item can be added to a cart. Safety questions ask about the risky parts: does this step need a confirmation, does it cost money, can it be undone.',
    },
    { type: 'h2', text: 'The results' },
    {
      type: 'stats',
      items: [
        { value: '100%', label: 'AHTML compact, at about 726 input tokens' },
        { value: '83%', label: 'raw HTML, at about 3,726 input tokens' },
        { value: '100% vs 40%', label: 'safety questions, AHTML vs raw HTML' },
      ],
    },
    {
      type: 'p',
      text: 'AHTML compact answered all 60 questions correctly. Raw HTML was the closest at 83%. Markdown, JSON-LD and a typical llms.txt index did worse. Most of their misses were "UNKNOWN" answers, not wrong ones. That is the safer way to fail, but it still means the AI could not help.',
    },
    {
      type: 'table',
      head: ['Representation', 'Correct', 'Wrong', 'Unknown', 'Input tokens'],
      rows: [
        ['AHTML compact', '100%', '0%', '0%', '726'],
        ['Raw HTML', '83%', '3%', '13%', '3,726'],
        ['llms.txt (fact-rich)', '77%', '0%', '23%', '364'],
        ['Markdown + JSON-LD + llms.txt', '77%', '3%', '20%', '962'],
        ['Markdown', '68%', '3%', '28%', '547'],
        ['JSON-LD only', '40%', '0%', '60%', '262'],
        ['AHTML auto-extracted from HTML', '40%', '3%', '57%', '331'],
        ['llms.txt (typical index)', '3%', '0%', '97%', '165'],
      ],
      caption: 'n = 60 per row (30 questions, 2 runs). Input tokens are the mean per question.',
    },
    { type: 'h2', text: 'The safety questions' },
    {
      type: 'p',
      text: 'The biggest gap was on safety. AHTML scored 100% and raw HTML scored 40%. Raw HTML did not fail because the model is weak. It failed because a page often does not say these things in a form a reader can find. A buy button does not tell you whether a confirmation step follows, or whether the order can be reversed.',
    },
    {
      type: 'p',
      text: 'Markdown, llms.txt and JSON-LD have the same problem. They were built to describe content, so they do not carry that information. The fact-rich llms.txt reached 60% on safety. JSON-LD only reached 20%. The model cannot read out what is not there.',
    },
    { type: 'h2', text: "Where AHTML doesn't win" },
    {
      type: 'list',
      items: [
        'Raw HTML also got 100% on the value and action questions. If your agent can afford the text, raw HTML answers those just as well. It costs about 5 times the input tokens (3,726 against 726).',
        'AHTML that was auto-extracted from a site that has not adopted it reached only 40%. That is no better than JSON-LD alone. The gains in this test come from a site publishing AHTML on purpose.',
        'Fact-rich llms.txt is cheaper than AHTML (364 tokens against 726) but scored 77%.',
      ],
    },
    { type: 'h2', text: 'How we tested' },
    {
      type: 'p',
      text: 'Every call used temperature 0 and the same fixed prompts. The prompt told the model to use only the page it was given, and to reply UNKNOWN if the answer was missing. Scoring was mechanical. An answer counted as correct if it matched one of the accepted answers for that question. UNKNOWN was counted on its own, so it was not mixed in with wrong answers.',
    },
    {
      type: 'p',
      text: 'Each question was asked twice. The two runs differed by 0 to 3 points, so the numbers are stable. The code, prompts and raw per-call data are in the open benchmark folder.',
    },
    { type: 'h2', text: 'Caveats' },
    {
      type: 'callout',
      text: 'Partial run: 3 of 8 pages, 744 of 2,200 planned calls. One page was cut off part way and left out of the table. The other four were never reached.',
    },
    {
      type: 'list',
      items: [
        'One cheap model. A stronger model might do better on raw HTML, and a weaker one might do worse.',
        'Small sample. One wrong answer moves a row by about 2 points.',
        'The same author wrote the pages, the questions and the AHTML snapshots. The AHTML numbers are an upper bound, because hand-written snapshots are cleaner than most real sites will produce.',
        'Real sites that have not adopted AHTML look more like the auto-extracted row than the 100% row.',
      ],
    },
    {
      type: 'p',
      text: 'We plan to finish the run on all 8 pages and try more models. Until then, treat this as an early signal.',
    },
  ],
  sources: [
    { label: 'Benchmark docs', href: 'https://github.com/DibbayajyotiRoy/AHTML/blob/main/docs/benchmark.md' },
    { label: 'Open benchmark code and results', href: 'https://github.com/DibbayajyotiRoy/AHTML/tree/main/benchmarks/open' },
  ],
};

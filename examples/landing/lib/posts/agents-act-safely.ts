import type { Post } from './types';

export const post: Post = {
  slug: 'agents-act-safely',
  title: 'How do I let AI agents act on my website safely?',
  date: '2026-12-13',
  summary:
    'Label every action with what it costs and whether it can be undone, require a person for the risky ones, and check the rule in code before the action runs. Writing rules in a prompt is not enough.',
  readingMinutes: 4,
  tags: ['agents', 'safety', 'how-to'],
  hero: { value: '3 rules', label: 'label, ask, enforce' },
  blocks: [
    { type: 'p', text: 'AI agents can now click buttons for people: buy, book, delete, send. That is useful until one guesses wrong. Here is the short checklist.' },
    { type: 'h2', text: '1. Label every action' },
    { type: 'p', text: 'For each thing an agent can do, state four facts in a form a machine can read: what it costs, whether it can be undone and for how long, what it changes, and whether a person must approve it. If an agent has to guess these from a button label, it will sometimes guess wrong.' },
    { type: 'h2', text: '2. Ask a person for the risky ones' },
    { type: 'p', text: 'Pick the actions that cost money, delete data or cannot be undone. Mark them as needing a person\'s OK. Leave low-risk actions, like reading or searching, open.' },
    { type: 'h2', text: '3. Check the rule in code, not in a prompt' },
    { type: 'p', text: 'Telling an AI "ask first" in its instructions is a request. Code that refuses to run the action without a confirmation is a rule. In our test on IBM\'s open-source AssetOpsBench, written rules changed almost nothing, while a gate that blocked risky actions until a person said yes cut them from 23 of 36 to 0 of 36. Normal tasks still got done.' },
    { type: 'p', text: 'That test used one model and scenarios we wrote ourselves, so read it as an early result. The full write-up lists the limits.' },
    { type: 'h2', text: 'Common mistakes' },
    {
      type: 'list',
      items: [
        'Putting the rules only in the prompt or the tool description.',
        'Marking everything as needing approval, so people click yes without reading.',
        'Letting the agent decide whether the person said yes.',
      ],
    },
    { type: 'callout', text: 'AHTML writes these labels for you and blocks a marked action until it is confirmed. The idea works without it: label, ask, and enforce in code.' },
  ],
  sources: [
    { label: 'AHTML benchmarks: agent safety', href: 'https://github.com/DibbayajyotiRoy/AHTML/tree/main/benchmarks/aob' },
    { label: 'IBM AssetOpsBench (open source)', href: 'https://github.com/IBM/AssetOpsBench' },
    { label: 'Model Context Protocol: tool annotations', href: 'https://modelcontextprotocol.io' },
  ],
};

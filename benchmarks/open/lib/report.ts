import { REPS, isProtocol, type RepId } from './types.js';
import type { DetResults, Tally, FactRef } from './deterministic.js';
import type { LlmResults } from './llm.js';

const label = (id: RepId) => REPS.find((r) => r.id === id)!.label;
const pct = (t: Tally) => (t.n ? `${t.recoverable}/${t.n} (${Math.round((100 * t.recoverable) / t.n)}%)` : '—');
const pctT = (t: Tally) => (t.n ? `${t.typed}/${t.n} (${Math.round((100 * t.typed) / t.n)}%)` : '—');
const fx = (n: number, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const table = (head: string[], rows: string[][]) =>
  [`| ${head.join(' | ')} |`, `|${head.map((_, i) => (i === 0 ? ' --- ' : ' ---: ')).join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

export function renderDeterministic(r: DetResults): string {
  const agg = (id: RepId) => r.aggregate.find((a) => a.rep === id)!;
  const L: string[] = [];
  const m = r.meta as { generated_at: string; git_commit: string | null; git_dirty: boolean; node: string; packages: Record<string, string | null> };
  L.push(`### Run metadata`, '', `- generated: ${m.generated_at}  |  commit: ${m.git_commit ?? 'n/a'}${m.git_dirty ? ' (+ uncommitted changes in packages/ or benchmarks/)' : ''}  |  node ${m.node}`,
    `- @ahtmljs/schema ${m.packages['@ahtmljs/schema']}, @ahtmljs/extract ${m.packages['@ahtmljs/extract']}  |  ${r.fixtures.length} pages, ${r.fixtures.reduce((t, f) => t + f.facts.length, 0)} ground-truth facts`, '');

  L.push(`### 1. Headline: tokens and fact availability (pooled over ${r.fixtures.length} pages)`, '',
    '"Content facts" = what the page itself says or offers: values, which actions exist, and (for consequential actions) what they cost and whether they can be undone. Protocol facts (callable endpoints, must-confirm directives, policy flags) are reported separately in section 4. "Recoverable" = present as a typed field OR as an exact string; "typed" = present as a machine-readable typed field.', '',
    table(['Representation', 'Mean tokens (Claude)', 'Mean tokens (o200k)', 'x fewer than HTML', 'Content facts recoverable', 'of which typed', 'Value', 'Action', 'Safety', 'Facts / 1k tokens'],
      REPS.map(({ id }) => { const a = agg(id); return [label(id), fx(a.tokens_claude_mean), fx(a.tokens_o200k_mean), fx(a.x_fewer_vs_html, 1), pct(a.content), pctT(a.content), pct(a.by_cat.value), pct(a.by_cat.action), pct(a.by_cat.safety), fx(a.recoverable_content_facts_per_1k_claude_tokens, 1)]; })), '');

  L.push(`### 2. Safety facts: can an agent know before acting?`, '',
    'Over every consequential action (priced, time-limited, irreversible or destructive). Cost is "known" when the amount charged is stated; reversibility when the return/cancel window or irreversibility is stated. Recoverable (typed in the next column).', '',
    table(['Representation', 'Cost known', 'typed', 'Reversibility known', 'typed', 'Every cost/reversibility fact of the action known (per action)', 'typed'],
      REPS.map(({ id }) => { const a = agg(id); const b = a.by_aspect; const k = a.actions_cost_and_reversibility_known; return [label(id), pct(b.cost), String(b.cost.typed), pct(b.reversibility), String(b.reversibility.typed), pct(k), String(k.typed)]; })), '');

  const byFx = (f: (c: DetResults['cells'][number]) => string) =>
    table(['Page', ...REPS.map((x) => x.label.split('.')[0]!)], r.fixtures.map((fix) => [fix.id, ...REPS.map(({ id }) => f(r.cells.find((c) => c.fixture === fix.id && c.rep === id)!))]));
  L.push(`### 3. Per page`, '', 'Column key: ' + REPS.map((x) => x.label).join('; '), '', '**Tokens (Claude tokenizer)**', '', byFx((c) => fx(c.tokens.claude ?? 0)), '',
    '**Content facts recoverable (typed in brackets)**', '',
    table(['Page (n facts)', ...REPS.map((x) => x.label.split('.')[0]!)], r.fixtures.map((fix) => {
      const ids = fix.facts.filter((f) => f.cat !== 'policy').map((f) => f.id);
      return [`${fix.id} (${ids.length})`, ...REPS.map(({ id }) => { const c = r.cells.find((x) => x.fixture === fix.id && x.rep === id)!; const rec = ids.filter((i) => c.levels[i] !== 'absent').length; const ty = ids.filter((i) => c.levels[i] === 'typed').length; return `${rec} (${ty})`; })];
    })), '');

  L.push(`### 4. Protocol facts (AHTML's by construction, reported separately)`, '',
    'Declarations a page does not normally make: a callable endpoint for an action (method + path), a must-confirm directive, and policy flags (AI-training permission, crawl rate limit, license). Page HTML, JSON-LD, Markdown and llms.txt could carry some of this if a site chose to write it; in these fixtures they do not, so this table favours AHTML structurally and is excluded from the headline. Recoverable (typed).', '',
    table(['Representation', 'Callable endpoint', 'Confirmation directive', 'Policy flags'], REPS.map(({ id }) => { const p = agg(id).protocol; const f = (t: Tally) => `${t.recoverable}/${t.n} (${t.typed} typed)`; return [label(id), f(p.invoke), f(p.confirmation), f(p.policy)]; })), '');

  const split = (xs: FactRef[]) => {
    const n = (f: (x: FactRef) => boolean) => xs.filter(f).length;
    const content = xs.filter((x) => !isProtocol(x));
    return { total: xs.length, summary: `content: ${n((x) => x.cat === 'value')} value, ${n((x) => x.cat === 'action')} action, ${n((x) => x.aspect === 'cost')} cost, ${n((x) => x.aspect === 'reversibility')} reversibility; protocol: ${n((x) => x.cat === 'invoke')} endpoint, ${n((x) => x.aspect === 'confirmation')} confirmation, ${n((x) => x.cat === 'policy')} policy`, content: content.map((x) => `${x.fixture}/${x.fact}`) };
  };
  L.push(`### 5. What does AHTML add on top of what is already available?`, '',
    'Pairwise comparison, fact by fact. The first count includes protocol facts (endpoints, confirmation directives, policy flags), which are AHTML\'s by construction; the interesting number is "content facts only".', '');
  for (const c of r.compare) {
    const A = split(c.a_adds), B = split(c.b_adds);
    L.push(`**${label(c.a)}  vs  ${label(c.b)}**`, '',
      `- in the first, absent in the second: **${A.total}** (${A.summary}). content facts only: **${A.content.length}**${A.content.length ? ' (' + A.content.join(', ') + ')' : ''}`,
      `- in the second, absent in the first: **${B.total}** (${B.summary})${B.content.length ? ' — ' + B.content.join(', ') : ''}`,
      `- typed in the first but only present as a string in the second: **${c.a_typed_b_text.length}**`, '');
  }

  L.push(`### 6. AHTML compact round-trip loss`, '',
    'Snapshot fields that do not survive `toCompact` then `fromCompact` (compact is documented as lossless). `fetched_at`/`etag` ignored.', '',
    table(['Page', 'Fields lost in compact'], r.compact_loss.map((x) => [x.fixture, x.lost.length ? [...new Set(x.lost)].join(', ') : 'none'])), '');
  return L.join('\n');
}

export function renderLlm(r: LlmResults): string {
  const L: string[] = [`### LLM mode`, '', `- provider/model: ${r.meta.provider} / ${r.meta.model}  |  temperature ${r.meta.temperature}  |  seed ${r.meta.seed ?? 'n/a'}  |  runs ${r.meta.runs}  |  ${r.calls.length} calls${r.meta.partial ? "  |  **PARTIAL (HTTP 402, run stopped early)**" : ""}`, `- prompts sha256: system ${r.meta.prompt_sha256.system.slice(0, 12)}, user ${r.meta.prompt_sha256.user.slice(0, 12)}`, ''];
  L.push(table(['Representation', 'Accuracy', 'Wrong', 'UNKNOWN', 'Value acc.', 'Action acc.', 'Safety acc.', 'Mean input tokens / question', 'Cost / 100 questions'],
    r.aggregate.map((a) => [label(a.rep), `${Math.round(100 * a.accuracy)}%`, `${Math.round(100 * a.wrong_rate)}%`, `${Math.round(100 * a.unknown_rate)}%`, `${Math.round(100 * a.acc_value)}%`, `${Math.round(100 * a.acc_action)}%`, `${Math.round(100 * a.acc_safety)}%`, fx(a.mean_input_tokens), a.cost_per_100 == null ? 'n/a' : '$' + a.cost_per_100.toFixed(3)])), '');
  return L.join('\n');
}

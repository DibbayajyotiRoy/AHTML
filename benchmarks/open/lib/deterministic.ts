/** Deterministic mode: tokens + fact availability. No network, no API key, no randomness. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { toCompact, fromCompact, type Snapshot } from '@ahtmljs/schema';
import { measure } from '../../../examples/benchmark/src/tokenize.js';
import { allFixtures } from '../fixtures/index.js';
import { buildParts, evalFact, joinText } from './reps.js';
import { REPS, isProtocol, type Fixture, type RepId, type FactCat, type SafetyAspect } from './types.js';
import type { Level } from './dsl.js';

export interface Cell {
  fixture: string;
  rep: RepId;
  bytes: number;
  bytes_gzip: number;
  tokens: { cl100k: number | null; o200k: number | null; claude: number | null };
  levels: Record<string, Level>;
}
export interface Tally { n: number; recoverable: number; typed: number }
export interface Aggregate {
  rep: RepId;
  tokens_claude_total: number;
  tokens_claude_mean: number;
  tokens_o200k_mean: number;
  tokens_cl100k_mean: number;
  /** HTML total tokens / this rep's total tokens (Claude tokenizer) */
  x_fewer_vs_html: number;
  /** content facts = everything except protocol facts (value + action existence + safety cost/reversibility) */
  content: Tally;
  by_cat: Record<'value' | 'action' | 'safety', Tally>;
  by_aspect: Record<'cost' | 'reversibility', Tally>;
  /** protocol facts: callable endpoint, must-confirm directive, policy flags */
  protocol: { invoke: Tally; confirmation: Tally; policy: Tally };
  /** consequential actions where EVERY cost/reversibility fact the action has was declared before acting */
  actions_cost_and_reversibility_known: Tally;
  recoverable_content_facts_per_1k_claude_tokens: number;
}
export interface FactRef { fixture: string; fact: string; cat: FactCat; aspect?: SafetyAspect }
export interface Compare { a: RepId; b: RepId; a_adds: FactRef[]; b_adds: FactRef[]; a_typed_b_text: FactRef[] }
export interface DetResults {
  meta: Record<string, unknown>;
  fixtures: Array<{ id: string; title: string; archetype: string; source: string; facts: Array<{ id: string; cat: FactCat; label: string; action?: string; aspect?: SafetyAspect }> }>;
  cells: Cell[];
  aggregate: Aggregate[];
  compare: Compare[];
  compact_loss: Array<{ fixture: string; lost: string[] }>;
}

const tally = (): Tally => ({ n: 0, recoverable: 0, typed: 0 });
const add = (t: Tally, l: Level) => { t.n++; if (l !== 'absent') t.recoverable++; if (l === 'typed') t.typed++; };

function leaves(o: unknown, path = '', out: Map<string, string> = new Map()): Map<string, string> {
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) leaves(v, path ? `${path}.${k}` : k, out);
  else out.set(path, JSON.stringify(o));
  return out;
}
/** Snapshot fields that do not survive toCompact -> fromCompact (the compact format is documented as lossless). */
export function compactLoss(s: Snapshot): string[] {
  const a = leaves(s);
  const b = leaves(fromCompact(toCompact(s)));
  return [...a].filter(([k, v]) => !['etag', 'fetched_at'].includes(k) && b.get(k) !== v).map(([k]) => k.replace(/\.\d+/g, '[]'));
}

const sh = (cmd: string, args: string[]) => { try { return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const pkgVersion = (name: string) => {
  try { return JSON.parse(readFileSync(fileURLToPath(new URL(`../../../packages/${name}/package.json`, import.meta.url)), 'utf8')).version as string; } catch { return null; }
};

export async function runDeterministic(only?: string[]): Promise<DetResults> {
  const fixtures: Fixture[] = allFixtures().filter((f) => !only || only.includes(f.id));
  const cells: Cell[] = [];
  const parts = new Map<string, ReturnType<typeof buildParts>>();
  for (const f of fixtures) {
    const p = buildParts(f);
    parts.set(f.id, p);
    for (const r of REPS) {
      const ps = p[r.id];
      const text = joinText(ps);
      const m = await measure(text);
      const levels: Record<string, Level> = {};
      for (const fact of f.facts) levels[fact.id] = evalFact(fact, ps);
      cells.push({ fixture: f.id, rep: r.id, bytes: m.bytes, bytes_gzip: m.bytes_gzip, tokens: { cl100k: m.tokens_cl100k, o200k: m.tokens_o200k, claude: m.tokens_claude }, levels });
    }
  }

  const factMeta = new Map(fixtures.map((f) => [f.id, new Map(f.facts.map((x) => [x.id, x]))]));
  const cellOf = (fx: string, rep: RepId) => cells.find((c) => c.fixture === fx && c.rep === rep)!;
  const htmlTotal = fixtures.reduce((t, f) => t + (cellOf(f.id, 'html').tokens.claude ?? 0), 0);

  const aggregate: Aggregate[] = REPS.map(({ id: rep }) => {
    const rc = cells.filter((c) => c.rep === rep);
    const sum = (k: 'cl100k' | 'o200k' | 'claude') => rc.reduce((t, c) => t + (c.tokens[k] ?? 0), 0);
    const a: Aggregate = {
      rep, tokens_claude_total: sum('claude'), tokens_claude_mean: sum('claude') / rc.length, tokens_o200k_mean: sum('o200k') / rc.length, tokens_cl100k_mean: sum('cl100k') / rc.length,
      x_fewer_vs_html: htmlTotal / Math.max(sum('claude'), 1),
      content: tally(), by_cat: { value: tally(), action: tally(), safety: tally() }, by_aspect: { cost: tally(), reversibility: tally() }, protocol: { invoke: tally(), confirmation: tally(), policy: tally() },
      actions_cost_and_reversibility_known: tally(), recoverable_content_facts_per_1k_claude_tokens: 0,
    };
    const perAction = new Map<string, { cost?: Level; reversibility?: Level }>();
    for (const c of rc) {
      for (const [id, lv] of Object.entries(c.levels)) {
        const f = factMeta.get(c.fixture)!.get(id)!;
        if (isProtocol(f)) { add(f.cat === 'policy' ? a.protocol.policy : f.cat === 'invoke' ? a.protocol.invoke : a.protocol.confirmation, lv); continue; }
        add(a.content, lv);
        add(a.by_cat[f.cat as 'value' | 'action' | 'safety'], lv);
        if (f.aspect) {
          add(a.by_aspect[f.aspect as 'cost' | 'reversibility'], lv);
          perAction.set(`${c.fixture}/${f.action}`, { ...perAction.get(`${c.fixture}/${f.action}`), [f.aspect]: lv });
        }
      }
    }
    for (const v of perAction.values()) {
      const lv = Object.values(v); // only the aspects the ground truth says this action has
      a.actions_cost_and_reversibility_known.n++;
      if (lv.every((l) => l !== 'absent')) a.actions_cost_and_reversibility_known.recoverable++;
      if (lv.every((l) => l === 'typed')) a.actions_cost_and_reversibility_known.typed++;
    }
    a.recoverable_content_facts_per_1k_claude_tokens = a.content.recoverable / (a.tokens_claude_total / 1000);
    return a;
  });

  const compare = (a: RepId, b: RepId): Compare => {
    const out: Compare = { a, b, a_adds: [], b_adds: [], a_typed_b_text: [] };
    for (const f of fixtures) for (const fact of f.facts) {
      const la = cellOf(f.id, a).levels[fact.id]!;
      const lb = cellOf(f.id, b).levels[fact.id]!;
      const tag: FactRef = { fixture: f.id, fact: fact.id, cat: fact.cat, ...(fact.aspect && { aspect: fact.aspect }) };
      if (la !== 'absent' && lb === 'absent') out.a_adds.push(tag);
      if (lb !== 'absent' && la === 'absent') out.b_adds.push(tag);
      if (la === 'typed' && lb === 'text') out.a_typed_b_text.push(tag);
    }
    return out;
  };

  return {
    meta: {
      generated_at: new Date().toISOString(),
      benchmark: 'ahtml-open-benchmark v1',
      mode: 'deterministic',
      node: process.version,
      git_commit: sh('git', ['rev-parse', '--short', 'HEAD']),
      git_dirty: (sh('git', ['status', '--porcelain', '--', 'packages', 'benchmarks']) ?? '') !== '',
      packages: { '@ahtmljs/schema': pkgVersion('schema'), '@ahtmljs/extract': pkgVersion('extract') },
      tokenizers: ['gpt-tokenizer cl100k_base', 'gpt-tokenizer o200k_base', '@anthropic-ai/tokenizer (claude)'],
      fixtures: fixtures.length,
      reps: REPS.map((r) => r.id),
    },
    fixtures: fixtures.map((f) => ({ id: f.id, title: f.title, archetype: f.archetype, source: f.source, facts: f.facts.map(({ id, cat, label, action, aspect }) => ({ id, cat, label, action, aspect })) })),
    cells,
    aggregate,
    compare: [compare('compact+llmstxt', 'llmstxt'), compare('compact+llmstxt', 'compact'), compare('compact', 'best_non_ahtml'), compare('json', 'best_non_ahtml'), compare('compact', 'markdown'), compare('compact', 'jsonld'), compare('compact', 'html')],
    compact_loss: fixtures.map((f) => ({ fixture: f.id, lost: compactLoss(f.snapshot) })),
  };
}

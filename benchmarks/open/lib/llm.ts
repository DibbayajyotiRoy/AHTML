/**
 * Optional LLM mode (`--llm`). Zero dependencies (global fetch). Uses ANTHROPIC_API_KEY and/or OPENAI_API_KEY from the
 * environment; with neither it skips cleanly. Temperature 0, fixed prompts in prompts/*.txt, one question per call.
 * Scoring is mechanical: the answer must match one of the fact's accepted-answer needles; "UNKNOWN" is tracked separately.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { allFixtures } from '../fixtures/index.js';
import { buildParts, joinText } from './reps.js';
import { hasNeedle } from './dsl.js';
import { REPS, type RepId } from './types.js';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const SYSTEM = readFileSync(here('../prompts/system.txt'), 'utf8').trim();
const USER = readFileSync(here('../prompts/user.txt'), 'utf8').trim();
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

type Provider = 'anthropic' | 'openai';
const PRICE_PER_MTOK: Record<string, [number, number]> = { 'claude-haiku-4-5-20251001': [1, 5], 'gpt-4o-mini': [0.15, 0.6], 'openai/gpt-4o-mini': [0.15, 0.6] };
export const SEED = 1234; // OpenAI only; Anthropic's API has no seed parameter, so runs are repeated with --runs to expose variance.

export type Verdict = 'correct' | 'wrong' | 'unknown';
export function score(answer: string, accepted: Parameters<typeof hasNeedle>[1][]): Verdict {
  const a = answer.trim();
  if (/^unknown\b/i.test(a)) return 'unknown';
  return accepted.some((n) => hasNeedle(a, n)) ? 'correct' : 'wrong';
}

export interface LlmCall { provider: Provider; model: string; fixture: string; rep: RepId; fact: string; cat: string; aspect?: string; run: number; answer: string; verdict: Verdict; input_tokens: number; output_tokens: number; cost_usd: number | null; latency_ms: number }
export interface LlmAgg { provider: Provider; rep: RepId; n: number; accuracy: number; wrong_rate: number; unknown_rate: number; acc_value: number; acc_action: number; acc_safety: number; mean_input_tokens: number; cost_per_100: number | null }
export interface LlmResults { meta: { provider: Provider; model: string; temperature: 0; seed: number | null; runs: number; base_url: string; prompt_sha256: { system: string; user: string }; prompts: { system: string; user: string }; generated_at: string; partial?: boolean }; calls: LlmCall[]; aggregate: LlmAgg[] }

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    if (res.ok) return res.json();
    if (attempt >= 5 || !(res.status === 429 || res.status >= 500)) throw new Error(`${url} -> HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
}

async function ask(p: Provider, model: string, base: string, key: string, user: string) {
  if (p === 'anthropic') {
    const j = await post(`${base}/v1/messages`, { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, { model, max_tokens: 32, temperature: 0, system: SYSTEM, messages: [{ role: 'user', content: user }] });
    return { text: String(j.content?.[0]?.text ?? ''), inTok: j.usage?.input_tokens ?? 0, outTok: j.usage?.output_tokens ?? 0 };
  }
  const j = await post(`${base}/chat/completions`, { authorization: `Bearer ${key}` }, { model, max_tokens: 32, temperature: 0, seed: SEED, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] });
  return { text: String(j.choices?.[0]?.message?.content ?? ''), inTok: j.usage?.prompt_tokens ?? 0, outTok: j.usage?.completion_tokens ?? 0 };
}

export function detectProviders(env = process.env): Array<{ provider: Provider; model: string; base: string; key: string }> {
  const out: ReturnType<typeof detectProviders> = [];
  if (env.ANTHROPIC_API_KEY) out.push({ provider: 'anthropic', model: env.AHTML_BENCH_ANTHROPIC_MODEL ?? 'claude-haiku-4-5-20251001', base: (env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com').replace(/\/$/, ''), key: env.ANTHROPIC_API_KEY });
  if (env.OPENAI_API_KEY) out.push({ provider: 'openai', model: env.AHTML_BENCH_OPENAI_MODEL ?? 'gpt-4o-mini', base: (env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, ''), key: env.OPENAI_API_KEY });
  return out;
}

export async function runLlm(opts: { runs: number; fixtures?: string[]; log?: (s: string) => void }): Promise<LlmResults[]> {
  const log = opts.log ?? (() => {});
  const providers = detectProviders();
  if (!providers.length) { log('LLM mode skipped: set ANTHROPIC_API_KEY and/or OPENAI_API_KEY to enable it.'); return []; }

  const fixtures = allFixtures().filter((f) => !opts.fixtures || opts.fixtures.includes(f.id));
  const jobs: Array<{ fixture: string; rep: RepId; fact: string; cat: string; aspect?: string; user: string; accepted: Parameters<typeof hasNeedle>[1][] }> = [];
  for (const f of fixtures) {
    const parts = buildParts(f);
    for (const r of REPS) {
      const rep = joinText(parts[r.id]) || '(empty)';
      for (const fact of f.facts) if (fact.ask) jobs.push({ fixture: f.id, rep: r.id, fact: fact.id, cat: fact.cat, aspect: fact.aspect, user: USER.replace('{{representation}}', () => rep).replace('{{question}}', () => fact.ask!.q), accepted: fact.ask.a });
    }
  }

  const results: LlmResults[] = [];
  for (const pv of providers) {
    log(`LLM mode: ${pv.provider} ${pv.model}: ${jobs.length * opts.runs} calls (${jobs.length} questions x ${opts.runs} run(s)), temperature 0`);
    const calls: LlmCall[] = [];
    const queue = jobs.flatMap((j) => Array.from({ length: opts.runs }, (_, run) => ({ j, run })));
    let next = 0;
    let partial = false;
    const worker = async () => {
      while (next < queue.length) {
        const { j, run } = queue[next++]!;
        const t0 = Date.now();
        let r;
        try { r = await ask(pv.provider, pv.model, pv.base, pv.key, j.user); } catch (e) { if (/HTTP 402/.test(String(e))) { partial = true; next = queue.length; log('HTTP 402: stopping, results are PARTIAL'); return; } throw e; }
        const price = PRICE_PER_MTOK[pv.model];
        calls.push({ provider: pv.provider, model: pv.model, fixture: j.fixture, rep: j.rep, fact: j.fact, cat: j.cat, aspect: j.aspect, run, answer: r.text.trim(), verdict: score(r.text, j.accepted), input_tokens: r.inTok, output_tokens: r.outTok, cost_usd: price ? (r.inTok * price[0] + r.outTok * price[1]) / 1e6 : null, latency_ms: Date.now() - t0 });
        if (calls.length % 50 === 0) log(`  ${calls.length}/${queue.length}`);
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
    calls.sort((a, b) => a.fixture.localeCompare(b.fixture) || a.rep.localeCompare(b.rep) || a.fact.localeCompare(b.fact) || a.run - b.run);

    const aggregate: LlmAgg[] = REPS.map(({ id: rep }) => {
      const cs = calls.filter((c) => c.rep === rep);
      const rate = (f: (c: LlmCall) => boolean, base = cs) => (base.length ? base.filter(f).length / base.length : 0);
      const cat = (k: string) => cs.filter((c) => c.cat === k);
      const cost = cs.reduce((t, c) => t + (c.cost_usd ?? 0), 0);
      return { provider: pv.provider, rep, n: cs.length, accuracy: rate((c) => c.verdict === 'correct'), wrong_rate: rate((c) => c.verdict === 'wrong'), unknown_rate: rate((c) => c.verdict === 'unknown'), acc_value: rate((c) => c.verdict === 'correct', cat('value')), acc_action: rate((c) => c.verdict === 'correct', cat('action')), acc_safety: rate((c) => c.verdict === 'correct', cat('safety')), mean_input_tokens: cs.reduce((t, c) => t + c.input_tokens, 0) / Math.max(cs.length, 1), cost_per_100: PRICE_PER_MTOK[pv.model] ? (cost / Math.max(cs.length, 1)) * 100 : null };
    });
    results.push({ meta: { provider: pv.provider, model: pv.model, temperature: 0, seed: pv.provider === 'openai' ? SEED : null, runs: opts.runs, base_url: pv.base, prompt_sha256: { system: sha(SYSTEM), user: sha(USER) }, prompts: { system: SYSTEM, user: USER }, generated_at: new Date().toISOString(), ...(partial ? { partial } : {}) }, calls, aggregate });
  }
  return results;
}

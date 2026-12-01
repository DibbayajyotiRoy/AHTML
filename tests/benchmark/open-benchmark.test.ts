/**
 * Guards for benchmarks/open: the ground truth is self-consistent, the deterministic run is reproducible,
 * the converter behaves, and LLM mode skips cleanly without a key / works against a mock endpoint.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { _setTelemetryTransport } from '@ahtmljs/schema';
import { allFixtures } from '../../benchmarks/open/fixtures/index.js';
import { buildParts, evalFact } from '../../benchmarks/open/lib/reps.js';
import { runDeterministic } from '../../benchmarks/open/lib/deterministic.js';
import { htmlToMarkdown } from '../../benchmarks/open/lib/html2md.js';
import { detectProviders, runLlm, score } from '../../benchmarks/open/lib/llm.js';
import { REPS } from '../../benchmarks/open/lib/types.js';

_setTelemetryTransport(() => {});

test('every ground-truth fact is recoverable from at least one representation (no mis-specified facts)', () => {
  for (const f of allFixtures()) {
    const ids = new Set<string>();
    const parts = buildParts(f);
    for (const fact of f.facts) {
      assert.ok(!ids.has(fact.id), `${f.id}: duplicate fact id ${fact.id}`);
      ids.add(fact.id);
      assert.ok(REPS.some((r) => evalFact(fact, parts[r.id]) !== 'absent'), `${f.id}/${fact.id} is recoverable nowhere: fix the fact or the fixture`);
    }
  }
});

test('deterministic run is reproducible (identical apart from the timestamp)', async () => {
  const strip = (r: Awaited<ReturnType<typeof runDeterministic>>) => JSON.stringify({ ...r, meta: { ...r.meta, generated_at: 0 } });
  assert.equal(strip(await runDeterministic()), strip(await runDeterministic()));
});

test('htmlToMarkdown drops chrome and keeps headings, lists, links, code', () => {
  const md = htmlToMarkdown('<html><head><title>x</title><script>evil()</script></head><body><nav><a href="/a">Nav</a></nav><main><h1>Title</h1><p>Hello <b>world</b></p><ul><li>One</li></ul><a href="/x">link</a><pre>code()</pre></main><footer>foot</footer></body></html>');
  assert.match(md, /# Title/);
  assert.match(md, /Hello \*\*world\*\*/);
  assert.match(md, /- One/);
  assert.match(md, /\[link\]\(\/x\)/);
  assert.match(md, /code\(\)/);
  assert.doesNotMatch(md, /Nav|foot|evil/);
});

test('score(): correct / wrong / unknown', () => {
  assert.equal(score('$1,999.00', [/1[,. ]?999/]), 'correct');
  assert.equal(score('Yes', [/^yes/i]), 'correct');
  assert.equal(score('no', [/^yes/i]), 'wrong');
  assert.equal(score('UNKNOWN', [/^yes/i]), 'unknown');
});

test('LLM mode: no key -> skipped cleanly', async () => {
  assert.deepEqual(detectProviders({}), []);
  const saved = { a: process.env.ANTHROPIC_API_KEY, o: process.env.OPENAI_API_KEY };
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    assert.deepEqual(await runLlm({ runs: 1 }), []);
  } finally {
    if (saved.a) process.env.ANTHROPIC_API_KEY = saved.a;
    if (saved.o) process.env.OPENAI_API_KEY = saved.o;
  }
});

test('LLM mode against a mock Anthropic endpoint: temperature 0, one call per question per rep', async () => {
  const bodies: Array<Record<string, unknown>> = [];
  const srv = createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      bodies.push(JSON.parse(b));
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ content: [{ type: 'text', text: 'UNKNOWN' }], usage: { input_tokens: 100, output_tokens: 2 } }));
    });
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const env = { ...process.env };
  process.env.ANTHROPIC_API_KEY = 'test-key';
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  delete process.env.OPENAI_API_KEY;
  try {
    const out = await runLlm({ runs: 1, fixtures: ['ecom-bag'] });
    const questions = allFixtures().find((f) => f.id === 'ecom-bag')!.facts.filter((f) => f.ask).length;
    assert.equal(out.length, 1);
    assert.equal(out[0]!.calls.length, questions * REPS.length);
    assert.ok(bodies.every((b) => b.temperature === 0));
    assert.ok(out[0]!.calls.every((c) => c.verdict === 'unknown'));
    assert.equal(out[0]!.aggregate.length, REPS.length);
  } finally {
    srv.close();
    process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_BASE_URL = env.ANTHROPIC_BASE_URL;
    for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_BASE_URL'] as const) if (env[k] === undefined) delete process.env[k];
    if (env.OPENAI_API_KEY) process.env.OPENAI_API_KEY = env.OPENAI_API_KEY;
  }
});

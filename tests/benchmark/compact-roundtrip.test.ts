/**
 * Compact round-trip property: for every snapshot we ship as a fixture,
 * fromCompact(toCompact(s)) deep-equals the canonical JSON of s.
 *
 * Found by the open benchmark (docs/benchmark.md, appendix "compact round-trip
 * audit"): content_signals and reversible.policy were silently dropped.
 *
 * Sources: the open-benchmark fixtures, the 1.0 conformance corpus and the
 * Python SDK's cross-implementation fixtures.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _setTelemetryTransport, fromCompact, fromJson, toCompact, toJson, type Snapshot } from '@ahtmljs/schema';
import { allFixtures } from '../../benchmarks/open/fixtures/index.js';

_setTelemetryTransport(() => {});

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const readSnap = (...p: string[]) => fromJson(readFileSync(join(root, ...p), 'utf8'));

const sources: Array<[string, Snapshot]> = [
  ...allFixtures().map((f): [string, Snapshot] => [`benchmark/${f.id}`, f.snapshot]),
  ...readdirSync(join(root, 'packages/conformance/corpus/1.0/roundtrip'))
    .filter((n) => n.endsWith('.input.json'))
    .map((n): [string, Snapshot] => [`corpus/${n}`, readSnap('packages/conformance/corpus/1.0/roundtrip', n)]),
  ...(JSON.parse(readFileSync(join(root, 'python/tests/fixtures/manifest.json'), 'utf8')) as string[]).map(
    (n): [string, Snapshot] => [`python/${n}`, readSnap('python/tests/fixtures', `${n}.json`)],
  ),
];

const canon = (s: Snapshot) => JSON.parse(toJson(s)) as unknown;

/** Fields compact still does not carry (tracked data loss, not intent). Delete an entry when it is fixed. */
const KNOWN_GAPS = [
  'actions[].cost.checkout_url',
  'actions[].cost.rails',
  'policy.per_agent_policy',
  'policy.verified_agents_only',
];

describe('compact round-trip property', () => {
  test('fixture set is non-trivial and exercises the previously lossy fields', () => {
    assert.ok(sources.length >= 18, `only ${sources.length} snapshots found`);
    const all = sources.map(([, s]) => s);
    assert.ok(all.some((s) => s.policy?.content_signals), 'no fixture carries policy.content_signals');
    assert.ok(all.some((s) => s.actions.some((a) => a.reversible?.reversible === false && a.reversible.policy)), 'no fixture has an irreversible action with a policy');
    assert.ok(all.some((s) => s.actions.some((a) => a.reversible?.reversible && !a.reversible.window && a.reversible.policy)), 'no fixture has a policy-only reversible');
    assert.ok(all.some((s) => s.provenance?.source && s.provenance.via), 'no fixture carries provenance.source and provenance.via');
  });

  for (const [name, s] of sources) {
    test(`${name}: fromCompact(toCompact(s)) deep-equals the canonical JSON`, () => {
      const text = toCompact(s);
      assert.deepEqual(canon(fromCompact(text)), canon(s));
      assert.equal(toCompact(fromCompact(text)), text, 'compact re-emit is not stable');
    });
  }

  test('known gaps are exactly the tracked list (a fixed gap must be removed from KNOWN_GAPS)', () => {
    const s = fromJson(
      JSON.stringify({
        ahtml: '0.1', url: 'https://x.com/', fetched_at: '2026-01-01T00:00:00.000Z', page_type: 'other',
        policy: { agents_welcome: true, verified_agents_only: true, per_agent_policy: { 'did:web:a.com': { rate_limit: '1/min' } } },
        provenance: { issuer: 'did:web:x.com', source: 'extracted' },
        entities: [],
        actions: [{ id: 'a', cost: { amount: 1, currency: 'USD', category: 'purchase', rails: ['x402'], checkout_url: 'https://x.com/pay' } }],
      }),
    );
    const flat = (o: unknown, p = '', out = new Map<string, string>()): Map<string, string> => {
      if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) flat(v, p ? `${p}.${k}` : k, out);
      else out.set(p, JSON.stringify(o));
      return out;
    };
    const a = flat(canon(s));
    const b = flat(canon(fromCompact(toCompact(s))));
    const lost = [...a.keys()]
      .filter((k) => b.get(k) !== a.get(k))
      .map((k) => k.replace(/\.\d+/g, '[]').replace(/^(actions\[\]\.cost\.rails)\[\]$/, '$1').replace(/^(policy\.per_agent_policy)\..*/, '$1'));
    assert.deepEqual([...new Set(lost)].sort(), KNOWN_GAPS);
  });
});

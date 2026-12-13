/**
 * Tiny helpers for writing ground-truth facts. Everything here is deliberately
 * dumb: exact-string / regex presence for text, plain predicates for structure.
 */
import type { Snapshot, Action, Entity } from '@ahtmljs/schema';

export type Needle = string | RegExp;
export type Level = 'typed' | 'text' | 'absent';

const squash = (s: string) => s.replace(/\s+/g, ' ');

/** Exact (case-insensitive, whitespace-collapsed) string or regex presence. */
export function hasNeedle(text: string, n: Needle): boolean {
  const t = squash(text);
  return typeof n === 'string' ? t.toLowerCase().includes(squash(n).toLowerCase()) : n.test(t);
}

/** A number as it appears in prose: 1999 matches 1999, 1,999, 1.999, 1 999 (+ optional cents). */
export function num(n: number): RegExp {
  const s = String(n);
  const body = n >= 1000 ? `${s.slice(0, -3)}[,. \\u00a0]?${s.slice(-3)}` : s;
  return new RegExp(`(?<![\\d.,])${body}(?:[.,]\\d{1,2})?(?![\\d]|[.,]\\d{3})`);
}

/** `a` followed by `b` within `n` characters (works across markup and table cells). */
export function near(a: Needle, b: Needle, n = 240): RegExp {
  const src = (x: Needle) => (typeof x === 'string' ? x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : x.source);
  return new RegExp(`${src(a)}[\\s\\S]{0,${n}}?${src(b)}`, 'i');
}

// ---- AHTML snapshot helpers ------------------------------------------------
export const act = (s: Snapshot, id: string): Action | undefined => s.actions.find((a) => a.id === id);
export const ents = (s: Snapshot, type: Entity['type']): Entity[] => s.entities.filter((e) => e.type === type);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyEntity = any;

// ---- JSON-LD helpers -------------------------------------------------------
/** Every value stored under `key` at any depth (arrays flattened one level). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function ldAll(node: any, key: string, out: any[] = []): any[] {
  if (Array.isArray(node)) node.forEach((n) => ldAll(n, key, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === key) Array.isArray(v) ? out.push(...v) : out.push(v);
      ldAll(v, key, out);
    }
  }
  return out;
}

export type LdPredicate = (nodes: unknown[]) => boolean;
/** `ldHas('price', 249)` — some node anywhere has price == 249 (case-insensitive string compare). */
export function ldHas(key: string, expect: string | number | ((v: unknown) => boolean)): LdPredicate {
  return (nodes) =>
    ldAll(nodes, key).some((v) =>
      typeof expect === 'function' ? expect(v) : String(v).toLowerCase() === String(expect).toLowerCase(),
    );
}

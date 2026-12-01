import type { Snapshot } from '@ahtmljs/schema';
import type { Needle, LdPredicate } from './dsl.js';

/**
 * value/action/safety = what the page itself says or offers ("content" facts).
 * policy/invoke + safety:confirmation = "protocol" facts: declarations a page does not normally make
 * (crawl/AI-use policy, a callable endpoint for an action, a must-confirm directive). They are AHTML's
 * by construction, so they are reported separately and never mixed into the content headline.
 */
export type FactCat = 'value' | 'action' | 'safety' | 'policy' | 'invoke';
export type SafetyAspect = 'cost' | 'reversibility' | 'confirmation';

/** One ground-truth fact about a page, plus how to recognise it in each kind of representation. */
export interface Fact {
  id: string;
  cat: FactCat;
  label: string;
  /** safety facts only: which action and which aspect (used for the "known before acting" metric). */
  action?: string;
  aspect?: SafetyAspect;
  /** Text recognition: ANY needle present (case-insens. string or regex) => the fact is recoverable as text. */
  text?: Needle[];
  /** Typed recognition on a parsed AHTML snapshot. */
  ahtml?: (s: Snapshot) => boolean;
  /** Typed recognition on parsed JSON-LD (array of root nodes). */
  ld?: LdPredicate;
  /** LLM mode: the question and acceptable answers. */
  ask?: { q: string; a: Needle[] };
}

export const isProtocol = (f: Pick<Fact, 'cat' | 'aspect'>) => f.cat === 'policy' || f.cat === 'invoke' || f.aspect === 'confirmation';

export interface Fixture {
  id: string;
  title: string;
  archetype: string;
  /** where the fixture came from, for provenance in the results file */
  source: string;
  html: string;
  /** hand-written, fact-rich, page-level llms.txt-style summary (generous upper bound; see docs/benchmark.md) */
  llmsTxt: string;
  /** the AHTML snapshot a site adopting AHTML would serve for this page */
  snapshot: Snapshot;
  facts: Fact[];
}

export const REPS = [
  { id: 'html', label: 'a. Raw HTML' },
  { id: 'markdown', label: 'b. Readability-style Markdown' },
  { id: 'llmstxt', label: 'c. llms.txt (fact-rich page summary)' },
  { id: 'llmstxt_idx', label: 'c2. llms.txt (typical index, from meta description)' },
  { id: 'jsonld', label: 'd. JSON-LD only' },
  { id: 'compact', label: 'e. AHTML compact' },
  { id: 'json', label: 'f. AHTML JSON' },
  { id: 'compact+llmstxt', label: 'g. AHTML compact + llms.txt' },
  { id: 'best_non_ahtml', label: 'h. Best non-AHTML (Markdown + JSON-LD + llms.txt)' },
  { id: 'extracted', label: 'i. AHTML auto-extracted from HTML (no adoption)' },
] as const;
export type RepId = (typeof REPS)[number]['id'];

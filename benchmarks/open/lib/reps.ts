import { toCompact, fromCompact, toJson, fromJson, snapshot, computeEtag, type Snapshot } from '@ahtmljs/schema';
import { extractFromSchemaOrg, extractFromOpenGraph, extractFromDataAttrs, extractFromMicrodata, mergeExtractions } from '@ahtmljs/extract';
import { htmlToMarkdown } from './html2md.js';
import { hasNeedle, type Level } from './dsl.js';
import type { Fact, Fixture, RepId } from './types.js';

/** A piece of a representation: its text (what the LLM reads) + whatever typed structure it carries. */
export interface Part {
  text: string;
  ahtml?: Snapshot;
  ld?: unknown[];
}

const FIXED_TIME = '2026-01-01T00:00:00.000Z';

/** Pin the only non-deterministic field so token counts and results are reproducible. */
export function finalize(s: Snapshot): Snapshot {
  s.fetched_at = FIXED_TIME;
  s.etag = computeEtag(s);
  return s;
}

export function jsonLdBlocks(html: string): string[] {
  return [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]!.trim());
}

function parseLd(blocks: string[]): unknown[] {
  const out: unknown[] = [];
  for (const b of blocks) {
    try { out.push(JSON.parse(b)); } catch { /* malformed block: an agent would skip it too */ }
  }
  return out;
}

function meta(html: string, name: string): string | undefined {
  const m = new RegExp(`<meta[^>]*(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html);
  return m?.[1];
}

/** What a typical site's llms.txt is: an index of links with one-line descriptions. Derived mechanically. */
export function llmsTxtIndex(f: Fixture): string {
  const title = /<title>([\s\S]*?)<\/title>/i.exec(f.html)?.[1]?.trim() ?? f.title;
  const desc = meta(f.html, 'description');
  const host = new URL(f.snapshot.url).host;
  return `# ${host}\n\n## Pages\n\n- [${title}](${f.snapshot.url})${desc ? `: ${desc}` : ''}\n`;
}

/** Same pipeline the `ahtml extract` CLI uses (JSON-LD + OpenGraph + microdata + data-attrs), no site adoption. */
export function extractSnapshot(html: string, url: string): Snapshot {
  const merged = mergeExtractions([extractFromDataAttrs(html), extractFromSchemaOrg(html), extractFromMicrodata(html), extractFromOpenGraph(html)]);
  let b = snapshot(url, (merged.page_type as Parameters<typeof snapshot>[1]) ?? 'other');
  for (const e of merged.entities) b = b.add(e);
  for (const a of merged.actions) b = b.action(a);
  return finalize(b.build());
}

const safe = <T>(fn: () => T): T | undefined => { try { return fn(); } catch { return undefined; } };

export function buildParts(f: Fixture): Record<RepId, Part[]> {
  const ldBlocks = jsonLdBlocks(f.html);
  const ldText = ldBlocks.join('\n');
  const ldPart: Part = { text: ldText, ld: parseLd(ldBlocks) };
  const compactText = toCompact(f.snapshot);
  const jsonText = toJson(f.snapshot);
  const md: Part = { text: htmlToMarkdown(f.html) };
  const llms: Part = { text: f.llmsTxt };
  const compact: Part = { text: compactText, ahtml: safe(() => fromCompact(compactText)) };
  const extracted = safe(() => extractSnapshot(f.html, f.snapshot.url));
  const extractedText = extracted ? toCompact(extracted) : '';
  return {
    html: [{ text: f.html, ld: ldPart.ld }],
    markdown: [md],
    llmstxt: [llms],
    llmstxt_idx: [{ text: llmsTxtIndex(f) }],
    jsonld: [ldPart],
    compact: [compact],
    json: [{ text: jsonText, ahtml: safe(() => fromJson(jsonText)) }],
    'compact+llmstxt': [compact, llms],
    best_non_ahtml: [md, ldPart, llms],
    extracted: [{ text: extractedText, ahtml: extracted && safe(() => fromCompact(extractedText)) }],
  };
}

export const joinText = (parts: Part[]) => parts.map((p) => p.text).filter(Boolean).join('\n\n');

export function evalFact(f: Fact, parts: Part[]): Level {
  const typed = parts.some((p) => (p.ahtml && safe(() => f.ahtml?.(p.ahtml!))) || (p.ld && safe(() => f.ld?.(p.ld!))));
  if (typed) return 'typed';
  const text = joinText(parts);
  return f.text?.some((n) => hasNeedle(text, n)) ? 'text' : 'absent';
}

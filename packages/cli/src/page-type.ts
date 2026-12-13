import type { PageType } from '@ahtmljs/schema';
import type { Extraction } from '@ahtmljs/extract';

/**
 * page_type for a snapshot built from extractors. An explicit page_type wins;
 * otherwise infer from entities, falling back to the spec's neutral `other`
 * (SPEC.md §1: "generic" is not a page_type and fails validate()).
 */
export function pageTypeFor(merged: Extraction): PageType {
  if (merged.page_type) return merged.page_type as PageType;
  const n = (t: string) => merged.entities.filter((e) => e.type === t).length;
  if (n('product') === 1) return 'product_detail';
  if (n('product') > 1) return 'product_list';
  if (n('document') > 0) return 'article';
  return 'other';
}

import type { Snapshot, Entity, Product, Document, Task, Profile, Action, ProvenanceVia } from '@ahtmljs/schema';

export type ProvenanceSource = 'authoritative' | 'extracted';

/**
 * An existing web surface the universal reader can read from.
 * Same vocabulary as `snapshot.provenance.via`.
 */
export type SurfaceName = ProvenanceVia;

/** What the universal reader found for one surface. See `PageView.surfaces`. */
export interface SurfaceReport {
  surface: SurfaceName;
  /** The surface exists at this site/URL (e.g. a 200 with the right content type). */
  found: boolean;
  /** Its data made it into `page.snapshot`. `found && !used` means it was seen but yielded nothing readable. */
  used: boolean;
  /** Where it was read from. */
  url?: string;
  /** Short human-readable reason (why not found / not used). Never page content. */
  detail?: string;
}

export interface PageViewOptions {
  provenance?: ProvenanceSource;
  surfaces?: SurfaceReport[];
}

/**
 * A typed view over an AHTML snapshot. Provides typed accessors that replace
 * the fetch→cheerio→readability→custom-parser pipeline.
 *
 *   const page = await client.fetchPage('https://shop.example.com/p/x');
 *   page.products   // Product[]
 *   page.documents  // Document[]
 *   page.actions    // Action[]
 *   page.provenance // 'authoritative' | 'extracted'
 *   page.via        // 'ahtml' | 'ucp' | 'markdown' | 'llms_txt' | 'jsonld' | undefined
 *   page.surfaces   // which agent surfaces the site exposed
 */
export class PageView {
  readonly provenance: ProvenanceSource;
  /** Every surface the universal reader probed, found or not. Empty for views built by hand. */
  readonly surfaces: SurfaceReport[];

  constructor(
    readonly snapshot: Snapshot,
    opts: PageViewOptions = {},
  ) {
    this.provenance = opts.provenance ?? (snapshot.provenance?.source ?? 'authoritative');
    this.surfaces = opts.surfaces ?? [];
  }

  /** The highest-precedence surface that contributed data (`'ahtml'` for authoritative views). */
  get via(): SurfaceName | undefined {
    return this.snapshot.provenance?.via ?? (this.provenance === 'authoritative' ? 'ahtml' : undefined);
  }

  get products(): Product[] {
    return this.snapshot.entities.filter((e): e is Product => e.type === 'product');
  }

  get documents(): Document[] {
    return this.snapshot.entities.filter((e): e is Document => e.type === 'document');
  }

  get tasks(): Task[] {
    return this.snapshot.entities.filter((e): e is Task => e.type === 'task');
  }

  get profiles(): Profile[] {
    return this.snapshot.entities.filter((e): e is Profile => e.type === 'profile');
  }

  get entities(): Entity[] {
    return this.snapshot.entities;
  }

  get actions(): Action[] {
    return this.snapshot.actions;
  }
}

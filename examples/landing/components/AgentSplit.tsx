import type { CSSProperties } from 'react';

// What a person sees vs what an agent reads. The agent side is REAL output, excerpted from
// GET /ahtml/demo/products/mbp-14-m3 (lines kept verbatim, gaps marked "...").
// All text is in the DOM from the first paint; CSS reveals it line by line (clip-path), so no layout shift.
const EXCERPT: Array<{ t: string; hot?: boolean }> = [
  { t: '@ahtml 0.1' },
  { t: '@page_type product_detail' },
  { t: '' },
  { t: '[product:mbp-14-m3]' },
  { t: '  name: MacBook Pro 14" M3' },
  { t: '  price: 1999 USD' },
  { t: '  stock: in_stock (42)' },
  { t: '  rating: 4.7 (1284)' },
  { t: '' },
  { t: '(action) purchase' },
  { t: '  label: Buy now' },
  { t: '  cost: 1999 USD purchase' },
  { t: '  reversible: P30D full_refund' },
  { t: '  confirmation: required', hot: true },
];

export default function AgentSplit() {
  return (
    <figure className="split" aria-labelledby="split-cap">
      <figcaption id="split-cap" className="sr-only">The same product page, as a person sees it and as an AI agent reads it with AHTML.</figcaption>
      <div className="split-card split-human" aria-hidden="true">
        <p className="split-tag">What a person sees</p>
        <div className="split-page">
          <span className="split-dots"><i /><i /><i /></span>
          <p className="split-title">MacBook Pro 14&quot; M3</p>
          <p className="split-price"><b>$1,999</b> <s>$2,199</s></p>
          <p className="split-meta">In stock · 4.7 stars</p>
          <span className="split-buy">Buy now</span>
        </div>
      </div>
      <div className="split-card split-agent">
        <p className="split-tag">What an agent reads</p>
        <pre tabIndex={0} aria-label="Compact AHTML output for the product page"><code>{EXCERPT.map((l, i) => (
          <span key={i} className={l.hot ? 'sl hot' : 'sl'} style={{ '--i': i } as CSSProperties}>{l.t || ' '}{i === EXCERPT.length - 1 && <span className="caret" aria-hidden="true" />}</span>
        ))}</code></pre>
        <p className="split-count"><b>3,284 &rarr; 625 tokens</b> on our test pages</p>
      </div>
      <div className="split-stamp-wrap" aria-hidden="true"><div className="hero-stamp"><span>Agent<b>ready</b>&#10003;</span></div></div>
    </figure>
  );
}

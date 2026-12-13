import Link from 'next/link';
import Mascot from '@/components/mascot/Mascot';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main id="main" className="nf">
      <div className="wrap nf-grid">
        <div className="nf-main">
          <p className="nf-num" aria-hidden="true">404</p>
          <h1 className="sr-only">404, page not found</h1>
          <span className="nf-stamp" aria-hidden="true">Not found</span>
          <p className="nf-line">This page isn&apos;t here. Agents get a 404 too, and in AHTML it&apos;s typed, so they know exactly what happened.</p>
          <div className="nf-links">
            <Link className="cta" href="/">Home</Link>
            <Link className="cta cta-alt" href="/blog">Blog</Link>
            <Link className="cta cta-alt" href="/#contract">Try it</Link>
          </div>
        </div>
        <Mascot pose="think" size={220} className="nf-mascot" />
      </div>
    </main>
  );
}

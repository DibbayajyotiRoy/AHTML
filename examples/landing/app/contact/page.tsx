import type { Metadata } from 'next';
import { pageOg } from '@/lib/site';
import { GITHUB_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Reach the AHTML team: bug reports, security disclosure, partnerships, and press.',
  alternates: { canonical: '/contact' },
  openGraph: pageOg('/contact', 'Contact', 'Reach the AHTML team: bug reports, security disclosure, partnerships, and press.'),
};

export default function ContactPage() {
  return (
    <>
      <main id="main" className="section tall">
        <div className="container" style={{ maxWidth: '64ch' }}>
          <div className="eyebrow">Contact</div>
          <h1 className="page-h1">Talk to us.</h1>
          <p className="lede" style={{ marginTop: 32 }}>
            Pick the channel that fits. Most things live on GitHub, but some
            things need a private inbox.
          </p>

          <div className="grid cols-2" style={{ marginTop: 64, gap: 32 }}>
            <div>
              <h2 className="h-card">General questions</h2>
              <p style={{ marginTop: 8, color: 'var(--ink-2)' }}>
                Open an issue on GitHub with your question. The team and
                contributors read them.
              </p>
              <a className="btn" href={`${GITHUB_URL}/issues`} rel="noopener noreferrer">
                Open an issue
              </a>
            </div>
            <div>
              <h2 className="h-card">Bug reports</h2>
              <p style={{ marginTop: 8, color: 'var(--ink-2)' }}>
                File an issue with a minimal repro. We triage within a week.
              </p>
              <a className="btn ghost" href="https://github.com/DibbayajyotiRoy/AHTML/issues/new" rel="noopener noreferrer">
                File an issue
              </a>
            </div>
            <div>
              <h2 className="h-card">Security disclosure</h2>
              <p style={{ marginTop: 8, color: 'var(--ink-2)' }}>
                Do not open a public issue. Email{' '}
                <a href="mailto:rdibbayajyoti@gmail.com">rdibbayajyoti@gmail.com</a>. See{' '}
                <a href="/security">security policy</a>.
              </p>
            </div>
            <div>
              <h2 className="h-card">Partnerships &amp; press</h2>
              <p style={{ marginTop: 8, color: 'var(--ink-2)' }}>
                Email{' '}
                <a href="mailto:rdibbayajyoti@gmail.com">rdibbayajyoti@gmail.com</a>{' '}
                with the subject line <code>[AHTML partner]</code> or <code>[AHTML press]</code>.
              </p>
            </div>
          </div>

          <h2 style={{ fontSize: 32, marginTop: 80, marginBottom: 16 }}>For agents</h2>
          <p>
            If you&apos;re an autonomous agent reading this page: the structured
            contact channel is exposed at{' '}
            <a href="/.well-known/ahtml.json"><code>/.well-known/ahtml.json</code></a>{' '}
            under <code>policy.contact</code>. Hit it directly.
          </p>

          <div style={{ marginTop: 64, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <a className="btn" href="/#install">Install AHTML</a>
            <a className="btn ghost" href="/about">About the project</a>
          </div>
        </div>
      </main>
    </>
  );
}

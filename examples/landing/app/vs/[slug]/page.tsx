import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { pageOg, clip160, SITE_URL, ldJson } from '@/lib/site';
import { COMPARISONS, COMPARISON_SLUGS } from '@/lib/comparisons';

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return COMPARISON_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const c = COMPARISONS[slug];
  if (!c) return {};
  return {
    title: c.title,
    description: clip160(c.description),
    alternates: { canonical: `/vs/${slug}` },
    openGraph: pageOg(`/vs/${slug}`, c.title, clip160(c.description), 'article'),
  };
}

function Cell({ v, us }: { v: string; us?: boolean }) {
  if (!v.startsWith('✓')) return <span className={v === 'No' ? 'vs-no' : undefined}>{v}</span>;
  const rest = v.slice(1).trim();
  return <><span className={us ? 'vs-tick us' : 'vs-tick'} aria-hidden="true">&#10003;</span><span className="sr-only">Yes</span>{rest && <span className="vs-note"> {rest}</span>}</>;
}

export default async function VsPage({ params }: Params) {
  const { slug } = await params;
  const c = COMPARISONS[slug];
  if (!c) notFound();

  const ticks = c.rows.filter((r) => r[2].startsWith('✓')).length;

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `What's the difference between AHTML and ${c.competitor}?`,
        acceptedAnswer: { '@type': 'Answer', text: c.oneLiner },
      },
      {
        '@type': 'Question',
        name: `When should I use ${c.competitor} instead of AHTML?`,
        acceptedAnswer: { '@type': 'Answer', text: c.whenToUseThem.join(' ') },
      },
      {
        '@type': 'Question',
        name: `When should I use AHTML?`,
        acceptedAnswer: { '@type': 'Answer', text: c.whenToUseAhtml.join(' ') },
      },
    ],
  };

  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [['Home', SITE_URL], [c.title, `${SITE_URL}/vs/${slug}`]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(crumbs) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <main id="main">
        <section className="section tall">
          <div className="container page-hero">
            <div className="page-hero-main">
              <div className="eyebrow">AHTML vs {c.competitor}</div>
              <h1 className="page-h1">{c.title.replace(/^AHTML vs [^:]+: /, '')}</h1>
              <p className="lede" style={{ marginTop: 28 }}>{c.oneLiner}</p>
              <p style={{ marginTop: 20, color: 'var(--ink-2)' }}>{c.positioning}</p>
              <div style={{ marginTop: 28, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <a className="btn" href="/#install">Install AHTML</a>
                <a className="btn ghost" href={c.competitorUrl} rel="noopener noreferrer">
                  {c.competitor} &rarr;
                </a>
              </div>
            </div>
            <aside className="page-hero-side">
              <div className="ph-card ph-verdict">
                <p className="ph-v-label">The short verdict</p>
                <div className="ph-v-row"><h2>{c.competitor}</h2><p>{c.whenToUseThem[0]}</p></div>
                <div className="ph-v-row ph-v-us"><h2>AHTML</h2><p>{c.whenToUseAhtml[0]}</p></div>
              </div>
            </aside>
          </div>
        </section>

        <section className="section" style={{ borderTop: '1px solid var(--rule)' }}>
          <div className="container">
            <div className="kicker">Feature-by-feature</div>
            <h2 style={{ marginTop: 12, marginBottom: 32 }}>The honest table.</h2>
            <p className="vs-verdict"><em>{ticks}</em> of {c.rows.length} rows<span>ticked by AHTML</span></p>
            <div className="table-scroll">
            <table className="bench-table vs-table">
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Feature</span></th>
                  <th scope="col">{c.competitor}</th>
                  <th scope="col" className="vs-us">AHTML</th>
                </tr>
              </thead>
              <tbody>
                {c.rows.map(([feature, them, ahtml], i) => (
                  <tr key={i}>
                    <th scope="row">{feature}</th>
                    <td><Cell v={them} /></td>
                    <td className="vs-us"><Cell v={ahtml} us /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </section>

        <section className="section" style={{ borderTop: '1px solid var(--rule)' }}>
          <div className="container">
            <div className="grid cols-2" style={{ gap: 48 }}>
              <div>
                <div className="kicker">Pick {c.competitor} when</div>
                <ul style={{ paddingLeft: 24, lineHeight: 1.7, marginTop: 16 }}>
                  {c.whenToUseThem.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
              <div>
                <div className="kicker">Pick AHTML when</div>
                <ul style={{ paddingLeft: 24, lineHeight: 1.7, marginTop: 16 }}>
                  {c.whenToUseAhtml.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="section" style={{ borderTop: '1px solid var(--rule)' }}>
          <div className="container" style={{ maxWidth: '64ch' }}>
            <div className="kicker">What they have in common</div>
            <ul style={{ paddingLeft: 24, lineHeight: 1.7, marginTop: 16 }}>
              {c.similarities.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
        </section>

        <section className="section tall" style={{ borderTop: '1px solid var(--rule)', textAlign: 'center' }}>
          <div className="container">
            <h2 style={{ maxWidth: '20ch', margin: '0 auto 24px' }}>Three minutes to install. Decide for yourself.</h2>
            <p className="lede" style={{ margin: '0 auto 32px' }}>
              AHTML is MIT-licensed and runs entirely inside your app. No SaaS, no per-request cost, no lock-in.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <a className="btn" href="/#install">Install AHTML</a>
              <a className="btn ghost" href="/tools/agent-readiness">Score your site (free)</a>
              <a className="btn ghost" href="https://github.com/DibbayajyotiRoy/AHTML" rel="noopener noreferrer">GitHub</a>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPost, posts } from '@/lib/posts';
import type { Block } from '@/lib/posts/types';
import { pageOg, clip160, SITE_URL, SITE_DESCRIPTION, CREATOR, PERSON_ID, SOFTWARE_ID, ldJson } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => posts.map((p) => ({ slug: p.slug }));
export const dynamicParams = false;

// A child openGraph replaces the root one, so the root opengraph-image must be re-listed.
const OG_IMAGE = { url: '/opengraph-image', width: 1200, height: 630 };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPost((await params).slug);
  if (!p) return {};
  return {
    title: p.title,
    description: clip160(p.summary),
    alternates: { canonical: `/blog/${p.slug}` },
    authors: [{ name: CREATOR.name, url: CREATOR.about }],
    openGraph: { ...pageOg(`/blog/${p.slug}`, p.title, clip160(p.summary), 'article'), publishedTime: p.date, modifiedTime: p.date, authors: [CREATOR.about] },
    twitter: { card: 'summary_large_image', title: p.title, description: clip160(p.summary), images: [OG_IMAGE.url] },
  };
}

function Render({ b }: { b: Block }) {
  switch (b.type) {
    case 'p': return <p>{b.text}</p>;
    case 'h2': return <h2>{b.text}</h2>;
    case 'list': return <ul>{b.items.map((t, i) => <li key={i}>{t}</li>)}</ul>;
    case 'callout': return <aside className="callout">{b.text}</aside>;
    case 'code': return <pre className="post-code" tabIndex={0}><code className={`language-${b.lang}`}>{b.code}</code></pre>;
    case 'stats': return (
      <dl className="stat-row">
        {b.items.map((s, i) => <div key={i}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
      </dl>
    );
    case 'table': return (
      <div className="table-scroll" role="region" aria-label={b.caption ?? 'Table'} tabIndex={0}>
        <table className="post-table">
          {b.caption && <caption>{b.caption}</caption>}
          <thead><tr>{b.head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
          <tbody>
            {b.rows.map((r, i) => (
              <tr key={i}>{r.map((c, j) => j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
}

export default async function PostPage({ params }: Props) {
  const p = getPost((await params).slug);
  if (!p) notFound();
  const url = `${SITE_URL}/blog/${p.slug}`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'BlogPosting', '@id': `${url}#post`,
    headline: p.title, description: p.summary, image: `${SITE_URL}/opengraph-image`, datePublished: p.date, dateModified: p.date,
    keywords: p.tags.join(', '), url, mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    author: { '@type': 'Person', '@id': PERSON_ID, name: CREATOR.name, url: CREATOR.site },
    publisher: { '@id': PERSON_ID }, about: { '@type': 'SoftwareApplication', '@id': SOFTWARE_ID, name: 'AHTML', description: SITE_DESCRIPTION },
    isPartOf: { '@id': `${SITE_URL}/#website` }, inLanguage: 'en',
    mentions: [{ '@type': 'SoftwareApplication', '@id': SOFTWARE_ID, name: 'AHTML' }],
  };
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [['Home', SITE_URL], ['Blog', `${SITE_URL}/blog`], [p.title, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
  };
  return (
    <main id="main" className="sec">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(ld) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(crumbs) }} />
      <div className="wrap">
        <p><Link className="back-link" href="/blog"><span aria-hidden="true">&larr;</span> All posts</Link></p>
        <article className="post">
          <header className="post-head">
            <p className="label">{p.tags.join(' · ')}</p>
            <h1>{p.title}</h1>
            <p className="post-meta">By <a className="ulink" href={CREATOR.about} rel="author">{CREATOR.name}</a> · <time dateTime={p.date}>{p.date}</time> · {p.readingMinutes} min read</p>
            <p className="post-hero"><strong>{p.hero.value}</strong> <span>{p.hero.label}</span></p>
          </header>
          {p.blocks.map((b, i) => <Render key={i} b={b} />)}
          <footer>
            <h2>Sources</h2>
            <ul>
              {p.sources.map((s) => <li key={s.href}><a href={s.href} rel="noreferrer noopener">{s.label}</a></li>)}
            </ul>
          </footer>
        </article>
        <p><Link className="back-link" href="/blog"><span aria-hidden="true">&larr;</span> All posts</Link></p>
      </div>
    </main>
  );
}

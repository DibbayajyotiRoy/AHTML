import type { Metadata } from 'next';
import { pageOg } from '@/lib/site';
import Link from 'next/link';
import Mascot from '@/components/mascot/Mascot';
import { posts } from '@/lib/posts';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'One write-up per AHTML benchmark: what we measured, how, and what the numbers do and do not show.',
  alternates: { canonical: '/blog' },
  openGraph: pageOg('/blog', 'Blog', 'One write-up per AHTML benchmark: what we measured, how, and what the numbers do and do not show.'),
};

export default function BlogIndex() {
  return (
    <main id="main" className="sec">
      <div className="wrap">
        <div className="sec-head">
          <p className="label">Blog</p>
          <h1>One post per benchmark. <Mascot pose="think" size={72} className="blog-mascot" /></h1>
          <p>What we measured, how, and the caveats.</p>
        </div>
        <ul className="num-grid">
          {posts.map((p) => (
            <li key={p.slug}>
              <strong>{p.hero.value}</strong>
              <p>{p.hero.label}</p>
              <h2 className="post-card-h"><Link href={`/blog/${p.slug}`} className="stretch">{p.title}</Link></h2>
              <p>{p.summary}</p>
              <small><time dateTime={p.date}>{p.date}</time> · {p.readingMinutes} min read</small>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

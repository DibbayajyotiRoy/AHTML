import type { Metadata } from 'next';
import Link from 'next/link';
import AgentSplit from '@/components/AgentSplit';
import CopyButton from '@/components/CopyButton';
import Mascot from '@/components/mascot/Mascot';
import { GITHUB_URL, HOME_FAQ, ldJson, pageOg } from '@/lib/site';

const HOME_TITLE = 'AHTML: make your site ready for AI agents';
const HOME_DESC = 'Give AI agents a clean version of every page, actions they can call, and rules they must follow. One free, open-source setup. Works with Next.js, Vite and more.';
export const metadata: Metadata = {
  description: HOME_DESC,
  openGraph: pageOg('/', HOME_TITLE, HOME_DESC),
  twitter: { card: 'summary_large_image', title: HOME_TITLE, description: HOME_DESC },
};

const BENCH_URL = `${GITHUB_URL}/tree/main/benchmarks`;
const INSTALL = 'npm i @ahtmljs/next';

const POST: Record<string, string> = {
  '5.3× less text': 'token-efficiency', '12 of 12': 'token-efficiency', 'Nothing lost': 'token-efficiency',
  '100% correct': 'llm-accuracy', '100% vs 40%': 'llm-accuracy', '0 of 36': 'agent-safety',
};

const numbers = [
  ['5.3× less text', 'Agents read your page in about a fifth of the words: 625 vs 3,284 tokens for raw HTML.', '8 test pages'],
  ['100% correct', 'An AI answered every question right from AHTML, vs 83% from the raw page.', 'gpt-4o-mini, 60 questions on 3 pages. Partial run.'],
  ['12 of 12', 'Actions where an agent can read the price and the undo rules as clean data. Raw HTML: 2 of 12.', '8 test pages'],
  ['0 of 36', 'Risky actions taken when AHTML enforced the rules, vs 23 of 36 without, and 24 when the rules were only written in the AI\'s instructions. Normal tasks still got done.', 'IBM AssetOpsBench work orders, gpt-4o-mini'],
  ['100% vs 40%', 'Safety questions answered correctly (e.g. "does this need a person\'s OK?"), from AHTML vs from the raw page.', 'Same partial run as the second card'],
  ['Nothing lost', 'Shrinking the page to its compact form kept every field, on 8 of 8 pages.', 'Round-trip test'],
];

export default function Page() {
  return (
    <main id="main">
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-main">
            <p className="hero-meta label"><span>Free and open source</span><span>MIT license</span></p>
            <h1>
              <span className="ln"><span>Make your site</span></span>
              <span className="ln"><span>ready for</span></span>
              <span className="ln"><span><mark>AI agents.</mark></span></span>
            </h1>
            <div className="hero-foot">
              <p className="hero-sub">AI agents now read, shop and book on the web for people. When a page is messy, they guess. When there are no rules, they can do things nobody agreed to. AHTML gives them clean facts and clear rules, so they get it right and people stay in charge.</p>
              <div className="hero-act">
                <div className="install">
                  <code><span className="prompt" aria-hidden="true">$</span>{INSTALL}</code>
                  <CopyButton text={INSTALL} location="home_hero" packageName="@ahtmljs/next" audience="publisher" />
                </div>
                <div className="hero-links">
                  <a className="cta" href="#numbers">See the numbers <span className="arrow" aria-hidden="true">&rarr;</span></a>
                </div>
              </div>
            </div>
          </div>
          <AgentSplit />
        </div>
      </section>

      <section className="sec plain" aria-labelledby="plain-h">
        <div className="wrap">
          <div className="sec-head">
            <p className="label">How it helps</p>
            <h2 id="plain-h">Better for agents. Safer for people.</h2>
          </div>
          <ol className="plain-grid">
            <li><Mascot pose="read" className="plain-mascot" /><h3>For agents</h3><p>Every page says what it is and what is on it, in plain facts. Less to read, nothing to guess, fewer mistakes.</p></li>
            <li><Mascot pose="safe" className="plain-mascot" /><h3>For people</h3><p>Anything risky, like buying or deleting, can ask a person first. The rule is checked before the action runs, not after.</p></li>
            <li><Mascot pose="wave" className="plain-mascot" /><h3>For your site</h3><p>Agents understand your pages, so they can find your site, recommend it and use it the right way.</p></li>
          </ol>
        </div>
      </section>

      <section className="sec dark" id="numbers" aria-labelledby="numbers-h">
        <div className="wrap">
          <div className="sec-head">
            <h2 id="numbers-h">Does it help? We tested it.</h2>
          </div>
          <ul className="num-grid stamped">
            {numbers.map(([big, text, src], n) => (
              <li key={big} className={n === 0 ? 'lead' : undefined}><strong>{n === 0 ? <><em>{String(big).split(' ')[0]}</em> {String(big).split(' ').slice(1).join(' ')}</> : big}</strong><p>{text}</p><small>{src}</small><Link className="stretch post-link" href={`/blog/${POST[big as string]}`}>Read the write-up <span aria-hidden="true">&rarr;</span><span className="sr-only"> on {big}</span></Link></li>
            ))}
          </ul>
          <p className="caveat">All tests are ours, on our own test pages, so treat them as early results. Method and write-ups are on the <Link href="/blog">blog</Link>; raw data is in the repo&apos;s <a href={BENCH_URL} rel="noreferrer noopener">benchmarks folder on GitHub</a>.</p>
        </div>
      </section>

      <section className="sec alt" aria-labelledby="status-h">
        <div className="wrap">
          <div className="sec-head">
            <p className="label">Status</p>
            <h2 id="status-h">AHTML is finished.</h2>
            <p>It is complete and works as it is. It needs no maintenance. It is free and open source (MIT), so you can use it, copy it or change it however you like.</p>
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="faq-h">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson({
          '@context': 'https://schema.org', '@type': 'FAQPage',
          mainEntity: HOME_FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        }) }} />
        <div className="wrap">
          <div className="sec-head">
            <p className="label">Questions</p>
            <h2 id="faq-h">The short answers</h2>
          </div>
          <dl>
            {HOME_FAQ.map(({ q, a }) => <div key={q} style={{ marginBottom: 24 }}><dt><h3>{q}</h3></dt><dd style={{ margin: 0 }}>{a}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="closer dark" aria-labelledby="close-h">
        <div className="wrap">
          <h2 id="close-h">Help agents get your site right.</h2>
          <div className="install">
            <code><span className="prompt" aria-hidden="true">$</span>{INSTALL}</code>
            <CopyButton text={INSTALL} location="home_closer" packageName="@ahtmljs/next" audience="publisher" />
          </div>
          <div className="closer-row">
            <Link className="cta" href="/integrations/next">Set up Next.js <span className="arrow" aria-hidden="true">&rarr;</span></Link>
            <Link className="cta cta-alt" href="/tools/agent-readiness">Score your site</Link>
          </div>
          <p className="facts"><span>36.6k downloads (Nov 2026)</span><span>Free and open source</span></p>
        </div>
      </section>
    </main>
  );
}

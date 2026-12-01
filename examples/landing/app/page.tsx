import type { Metadata } from 'next';
import Link from 'next/link';
import AgentSplit from '@/components/AgentSplit';
import ContractDemo from '@/components/ContractDemo';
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

const features: [string, string, string?][] = [
  ['Agent-ready pages', 'A compact and a JSON version of every page, served automatically. Agents read the facts, not the page furniture.'],
  ['Actions agents can call', 'A live MCP server, OpenAPI, an A2A agent card and WebMCP, all from one setup.'],
  ['Works on any site', 'Agents can read sites that haven\'t adopted AHTML yet.', 'universal reader'],
  ['Ask-first rules', 'Mark actions that need a person\'s OK. They won\'t run until it\'s confirmed. The check happens before anything risky runs, not after.'],
  ['Proof it\'s genuine', 'Pages can be signed, so agents know they really came from you.', 'ES256 / EdDSA, did:web'],
  ['Only what changed', 'Agents fetch just the changes since their last visit.', 'diff + ETag'],
  ['Safe fetching', 'Blocks agents from being tricked into reaching private networks.', 'SSRF guard'],
  ['Score your site', 'One command checks your site and gives it a score and a badge.', 'npx @ahtmljs/cli doctor'],
];
const FEAT_CLASS: Record<string, string> = { 'Agent-ready pages': 'f-wide', 'Ask-first rules': 'f-hero', 'Score your site': 'f-ink' };

const guards = [
  ['Labels on AI tools', 'MCP tool annotations', 'The tool\'s author', 'No. They\'re hints; the MCP team itself says they "aren\'t enforcement".'],
  ['Built-in safety switches', 'OpenAI Agents SDK, LangGraph, Claude SDK', 'The app\'s developer', 'Yes, but only inside that one toolkit.'],
  ['AI gateways', 'proxies you run', 'You, by hand', 'Yes, for traffic you route through them.'],
  ['AHTML', '', 'The website or tool owner, once', 'Yes, the action won\'t run without a confirmation. For a real person\'s OK, route it through their app (MCP elicitation).'],
];

export default function Page() {
  return (
    <main id="main">
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-main">
            <p className="hero-meta label"><span>Free and open source</span><span>MIT license</span><span>16 packages</span></p>
            <h1>
              <span className="ln"><span>Make your site</span></span>
              <span className="ln"><span>ready for</span></span>
              <span className="ln"><span><mark>AI agents.</mark></span></span>
            </h1>
            <div className="hero-foot">
              <p className="hero-sub">AI agents now read, shop and book on the web for people. AHTML gives every page a clean version agents can read in a fifth of the text. It turns your buttons into actions they can call, and sets rules that are checked before anything risky runs.</p>
              <div className="hero-act">
                <div className="install">
                  <code><span className="prompt" aria-hidden="true">$</span>{INSTALL}</code>
                  <CopyButton text={INSTALL} location="home_hero" packageName="@ahtmljs/next" audience="publisher" />
                </div>
                <div className="hero-links">
                  <a className="cta" href="#numbers">See the numbers <span className="arrow" aria-hidden="true">&rarr;</span></a>
                  <a className="cta cta-alt" href="#contract">Try it</a>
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
            <p className="label">In plain words</p>
            <h2 id="plain-h">Three things your site needs for AI agents.</h2>
          </div>
          <ol className="plain-grid">
            <li><Mascot pose="read" className="plain-mascot" /><h3>Read</h3><p>Agents get a clean version of each page: every fact, in about a fifth of the text. Faster and cheaper for them, with less guessing.</p></li>
            <li><Mascot pose="act" className="plain-mascot" /><h3>Act</h3><p>Every button becomes an action agents can call, with the price and refund rules spelled out. One setup produces what agent tools already use. <small className="gt-sub">MCP server · OpenAPI · llms.txt · A2A agent card · WebMCP</small></p></li>
            <li><Mascot pose="safe" className="plain-mascot" /><h3>Stay safe</h3><p>Risky actions need a person&apos;s OK, and AHTML checks for it before anything runs. Agents can practise an action first, without changing anything.</p></li>
          </ol>
        </div>
      </section>

      <section className="sec dark" id="numbers" aria-labelledby="numbers-h">
        <div className="wrap">
          <div className="sec-head">
            <h2 id="numbers-h">How AHTML does in our tests.</h2>
          </div>
          <ul className="num-grid stamped">
            {numbers.map(([big, text, src], n) => (
              <li key={big} className={n === 0 ? 'lead' : undefined}><strong>{n === 0 ? <><em>{String(big).split(' ')[0]}</em> {String(big).split(' ').slice(1).join(' ')}</> : big}</strong><p>{text}</p><small>{src}</small><Link className="stretch post-link" href={`/blog/${POST[big as string]}`}>Read the write-up <span aria-hidden="true">&rarr;</span><span className="sr-only"> on {big}</span></Link></li>
            ))}
          </ul>
          <p className="caveat">All tests are ours, on our own test pages, so treat them as early results. Method and write-ups are on the <Link href="/blog">blog</Link>; raw data is in the repo&apos;s <a href={BENCH_URL} rel="noreferrer noopener">benchmarks folder on GitHub</a>.</p>
        </div>
      </section>

      <section className="sec" aria-labelledby="feat-h">
        <div className="wrap">
          <div className="sec-head">
            <p className="label">What you get</p>
            <h2 id="feat-h">Everything in the box.</h2>
          </div>
          <ul className="feat-grid">
            {features.map(([t, d, s]) => (
              <li key={t} className={FEAT_CLASS[t]}>{t === 'Ask-first rules' && <Mascot pose="safe" size={150} className="feat-mascot" />}{t === 'Agent-ready pages' && <Mascot pose="read" size={96} className="feat-mascot" />}<h3>{t}</h3><p>{d}</p>{s && <small>{s}</small>}</li>
            ))}
          </ul>
          <p className="fine feat-foot">Works with Next.js, Vite, Hono, Astro, SvelteKit, LangChain and Python. 800+ automated tests.</p>
        </div>
      </section>

      <section className="sec" id="contract" aria-labelledby="contract-h">
        <div className="wrap">
          <div className="sec-head">
            <p className="label">Try it</p>
            <h2 id="contract-h">Here&apos;s what an action label looks like.</h2>
            <p>This is a real example from the spec: a purchase that costs money and needs a person&apos;s OK. Flip the switch to see the AI ignore a warning, then get stopped by a rule.</p>
          </div>
          <ContractDemo />
        </div>
      </section>

      <section className="sec alt" aria-labelledby="guards-h">
        <div className="wrap">
          <div className="sec-head">
            <p className="label">Safety, compared</p>
            <h2 id="guards-h">Other tools suggest. AHTML checks.</h2>
          </div>
          <table className="gt">
            <thead><tr><th scope="col">Approach</th><th scope="col">Who writes the rules</th><th scope="col">Does it actually stop the AI?</th></tr></thead>
            <tbody>
              {guards.map(([name, lives, who, what]) => (
                <tr key={name} className={name === 'AHTML' ? 'us' : undefined}>
                  <th scope="row">{name}{lives && <small className="gt-sub">{lives}</small>}</th>
                  <td data-l="Who writes the rules">{who}</td>
                  <td data-l="Does it actually stop the AI?">{what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sec" aria-labelledby="next-h">
        <div className="wrap">
          <div className="sec-head">
            <p className="label">Coming next</p>
            <h2 id="next-h">Not built yet. Here&apos;s what&apos;s next.</h2>
          </div>
          <ul className="next-grid stamped">
            <li><h3>Step-by-step rules</h3><p>For example: only close a job after it has been approved. <small><code>requires_state</code></small></p></li>
            <li><h3>Approval tied to what the person saw</h3><p>A yes applies only to the exact action the person reviewed.</p></li>
            <li><h3>A guard for existing AI tools</h3><p>Add AHTML&apos;s checks in front of tools that already exist, without rewriting them. <small><code>ahtml guard</code></small></p></li>
          </ul>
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
          <h2 id="close-h">Ready for AI agents. <span>In one setup.</span></h2>
          <div className="install">
            <code><span className="prompt" aria-hidden="true">$</span>{INSTALL}</code>
            <CopyButton text={INSTALL} location="home_closer" packageName="@ahtmljs/next" audience="publisher" />
          </div>
          <div className="closer-row">
            <Link className="cta" href="/integrations/next">Set up Next.js <span className="arrow" aria-hidden="true">&rarr;</span></Link>
            <Link className="cta cta-alt" href="/tools/agent-readiness">Score your site</Link>
          </div>
          <p className="facts"><span>36.6k downloads (Nov 2026)</span><span>Free and open source</span><span>16 packages</span></p>
        </div>
      </section>
    </main>
  );
}

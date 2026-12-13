# Landing page benchmark and copy audit (2026-11-25)

## Part A: old vs new performance

**OLD:** https://ahtml.dibbayajyoti.com, the current production landing (https://ahtml.dev did not resolve). It is served by Cloudflare with brotli.
**NEW:** http://localhost:3417, a `next start` production build of this branch, served with gzip.

**Method:** Lighthouse 13.6.0 in headless Chrome. Each cell is 5 runs per site, per page and per preset (mobile default and `--preset=desktop`), 40 runs in all, using the default simulated throttling. Pages tested: `/` and `/about`. Each cell shows the median with the range in brackets when the runs differed. Sizes are transfer KB from `resource-summary`. Raw JSON is in the session scratchpad at `bench-landing/lh/`.

| Page / preset | Site | Perf | A11y | BP | SEO | LCP s | CLS | TBT ms | Total KB | JS KB | CSS KB | Font KB | Req |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| / mobile | old | 95 (88–97) | 94 | 96 | 100 | 1.3 (1.1–2.0) | 0 | 236 (169–396) | 432 | 285 | 7.7 | 110 | 21 |
| / mobile | new | 98 (97–99) | 100 | 100 | 100 | 0.80 (0.76–0.83) | 0 | 175 (148–203) | 394 | 264 | 6.3 | 106 | 19 |
| / desktop | old | 100 | 94 | 96 | 100 | 0.37 (0.36–0.42) | 0 | 0 (0–13) | 1546 | 285 | 7.7 | 110 | 22 |
| / desktop | new | 100 | 100 | 100 | 100 | 0.21 (0.21–0.24) | 0 | 2 (0–21) | 406 | 266 | 6.3 | 106 | 22 |
| /about mobile | old | 99 (97–99) | 98 | 96 | 100 | 1.1 (0.96–1.8) | 0 | 135 (124–154) | 402 | 274 | 7.7 | 110 | 19 |
| /about mobile | new | 99 (98–100) | 100 | 100 | 100 | 0.76 | 0 | 142 (77–158) | 397 | 264 | 6.3 | 106 | 20 |
| /about desktop | old | 100 (99–100) | 98 | 96 | 100 | 0.31 (0.29–0.73) | 0 (0–0.07) | 0 (0–4) | 401 | 274 | 7.7 | 110 | 19 |
| /about desktop | new | 100 | 100 | 100 | 100 | 0.21 | 0 | 1 (1–3) | 409 | 266 | 6.3 | 106 | 23 |

**Headline:**
- On `/` desktop, page weight drops from 1546 KB to 406 KB (−74%). The old page loads a 1.1 MB `/_next/image?url=/diagram.png`.
- On `/` mobile, Performance goes from 95 to 98 and LCP from 1.3 s to 0.8 s, with total weight −9%.
- A11y is now 100 everywhere. The old site lost points on color-contrast, heading-order and landmark-one-main.
- Best Practices is now 100. The old site lost points on console errors.
- JS is only about 7% lighter (264 vs 285 KB). Most of the JS weight is the framework baseline.

**Confounds:**
1. **Network.** Localhost and the internet differ, but simulated throttling neutralises most of that for Perf, LCP and TBT. The variance on the old site (LCP up to 2.0 s, Perf down to 88) is partly real network jitter. Compare bytes and requests first.
2. **Compression.** The old site is served with brotli and the new one with gzip, so the new byte counts are overstated, by roughly 10–20% for JS and CSS. The weight wins are therefore conservative.
3. **Request counts.** Request count is affected by Cloudflare-injected scripts on production and by analytics that may not fire on localhost.
4. **Desktop TBT.** Desktop TBT is near 0 on both sites and is noise.

## Part B: copy audit

### 1. Claims vs positioning.md
- These numbers all match: 23/36, 24/36, 0/36, 24 of 27, 9 → 1, 5.3×, 93/93, 36.6k (Nov 2026), 16 packages and MIT.
- The roadmap is clearly labelled "Coming next / Not built yet".
- No roadmap item is presented as shipped.

**Violations or drift:**
- **Caveat line.** It says "A larger test across more models is in progress." That claim is not in positioning.md, so the "Do NOT claim" rule bans it. It came from plain-copy.md, so the two sources conflict.
- **Metadata (minor).** `app/layout.tsx` metadata still uses the old pitch: "the agent-readable layer for the web" and "Read any site through one SDK". Search and social snippets therefore contradict the new message.
- **Denominators (minor).** The "9 → 1" stat drops its /63 denominators. This is not a violation, but positioning lists the stat as 9/63 → 1/63.
- "(cheaper and faster)" is an inference from 5.3× fewer tokens. It is acceptable.

### 2. Readability
Text measured: the visible body text of `<main>`, with code chips, `<pre>`, nav, header, footer, aria-hidden and sr-only text removed. Syllables were counted with a heuristic counter.

| Text measured | Flesch Reading Ease | FK grade |
|---|---|---|
| All body text (82 sentences, 629 words) | 83.8 | 3.5 |
| Prose only: blocks of 6+ words, plus the table (59 sentences) | 82.3 | 4.3 |

The target was grade ≤ 9, and the page **passes**. Five sentences are still above about grade 9. Suggested rewrites:

1. **Grade 12.9:** "AHTML lets a website or tool list every action an agent can take, with simple labels: what it costs, whether it can be undone, and whether a person must approve it."
   **Rewrite:** "AHTML lets a site label each thing an AI can do. Does it cost money? Can it be undone? Does a person need to say yes?"
2. **Grade 12.4:** "We gave an AI assistant (GPT-4o mini) real maintenance tasks from IBM's AssetOpsBench, including 36 trick requests where it should have stopped and asked a supervisor first."
   **Rewrite:** "We gave an AI real maintenance jobs from a public test set. 36 were traps where it should have stopped and asked a boss first."
3. **Grade 11.2:** "The same setup also produces the formats AI tools already understand: MCP, OpenAPI, JSON-LD, llms.txt and Markdown."
   **Rewrite:** "The same setup also speaks the formats AI tools already use." Move the format list into the pills.
4. **Grade 10.9:** "Instead of wading through your whole page, an AI reads a clean summary: 5.3 times less text (cheaper and faster), with every fact still there (93 out of 93 in our test)."
   **Rewrite:** "The AI reads a short summary instead of your whole page. It is 5.3 times less text, and no facts go missing (93 of 93 in our test)."
5. **Grade 9.7:** "You describe your site once: the facts on each page, and every action with labels like costs money, can't be undone, needs a person's OK."
   **Rewrite:** "You describe your site once. List the facts on each page. Label each action: costs money, can't be undone, needs a person's OK."

There is also a lower-grade issue in the demo idle text: "watch what the client does with the contract". It uses jargon ("client", "contract") in body copy. Plainer: "watch what happens."

### 3. Five-second test (proxy)
The test uses only the H1 ("AI agents act fast. AHTML makes them ask first."), the hero sub and the H2s.

**A newcomer would conclude:**
- **What it is:** AHTML is a safety rulebook for AI assistants that act on websites. Sites label risky actions, and AHTML makes the AI stop and get a person's OK.
- **The problem:** AI agents take actions nobody approved, and "telling" them the rules doesn't work.
- **How good it is:** it was tested, and enforcing the rules worked where hints didn't. It is free and open source. It also makes sites cheaper for AI to read.

**Verdict:** this mostly matches the intended message. There are two gaps:
- **"How good" has no number in any heading.** The 0/36 result lives only in small arm labels. Something like "Telling the AI the rules didn't help (24/36 went ahead). Enforcing them did (0/36)." would land the proof at a glance.
- **The H1 doesn't say who installs it.** "AHTML makes them ask first" reads like a consumer product. The fact that it is for site and tool owners appears only in the sub.

### 4. Links
- **Internal:** 27 unique internal URLs were reached (crawled from `/` plus the sitemap) and all returned **200**. The anchors `#proof` and `#contract` exist.
- **Production-domain links:** 19 absolute `ahtml.dibbayajyoti.com` links (canonicals and the like) all return 200.
- **External: 404** `github.com/DibbayajyotiRoy/AHTML/tree/main/benchmarks/aob`, linked from `/`. This is expected until the branch is pushed.
- **External: 404** `github.com/DibbayajyotiRoy/AHTML/discussions`, linked from `/contact`. **This is a real break**: the repo has `has_discussions: false`. Either enable Discussions or change the link to Issues.
- **External: 403** on the npmjs.com package pages (`@ahtmljs/agent`, `/next`, `/vite`). This is npm's bot wall. The registry returns 200 for all three, so the links are OK.
- All other external links return 200: GitHub repo, CHANGELOG, CONTRIBUTING, issues/new, firecrawl.dev, llmstxt.org, schema.org and pagespeed.web.dev.

### 5. A11y after the copy change
`/` on the new build scores **100 in all 10 runs**, 5 mobile and 5 desktop, with the plain-words section and the 3-column table included. `/about` also scores 100.

# Open benchmark: what does AHTML add?

An open, reproducible benchmark that answers one question honestly:

> **On top of what a site can already expose (HTML, readable Markdown, JSON-LD, llms.txt), what does an AHTML snapshot add, and what does it cost?**

Anyone can re-run it with one command. The default mode is deterministic: no API key, no network, no randomness. Results below are the real output of that run, including the parts where AHTML does not win.

## Reproduce

```bash
npm ci                          # once, from the repo root
npm run build:packages          # the benchmark imports the built @ahtmljs/schema and @ahtmljs/extract
npm run benchmark:open          # deterministic mode (default): tokens + fact availability
npm run benchmark:open -- --llm # also run the optional LLM comprehension mode (needs an API key, see below)
```

Flags (after `--`): `--llm`, `--runs N` (repeat each LLM question N times, default 1), `--fixtures a,b` (subset of pages), `--out DIR`, `--date YYYY-MM-DD`.

Output goes to `benchmarks/open/results/<date>.json` (everything, machine-readable) and `benchmarks/open/results/<date>.md` (the tables below). LLM mode adds `<date>.llm.<provider>.json|md`. The deterministic JSON is byte-identical across runs apart from `meta.generated_at` (a test in `tests/benchmark/` enforces this). The benchmark disables the libraries' anonymous usage counters, so default mode makes no network requests at all.

Everything lives in `benchmarks/open/`: `fixtures/` (pages and ground truth), `lib/` (converter, evaluator, tokenization, LLM runner), `prompts/` (the fixed LLM prompts), `results/`.

## Verdict, in short

This is the honest read of the run below (8 pages, 126 ground-truth facts, 10 representations). Details and caveats follow.

**Where AHTML is redundant.** On *what a page already says* (prices, availability, ratings, which buttons exist, return and cancellation terms), raw HTML already contains 99% of the facts (92 of 93) as text, readability Markdown 92%, a thorough llms.txt 91%, and a stack of Markdown + JSON-LD + llms.txt 98%. AHTML compact has 100%. The entire difference over the best non-AHTML stack is **2 facts of 93**, and over raw HTML **1 fact of 93** (a task-restore window on the dashboard page). AHTML does not make a page's content more *available*.

**Where AHTML is not the cheapest.** AHTML compact costs 5.3x fewer tokens than raw HTML (5.5x in the first run, before the compact serializer stopped dropping fields; see finding 1), but **1.4x more than readability Markdown (625 vs 454), 2.7x more than a fact-rich llms.txt (625 vs 231), and 2.5x more than JSON-LD alone (625 vs 250)**. Facts per 1,000 tokens: llms.txt 46.0, Markdown 23.7, JSON-LD 22.5, AHTML compact 18.6, AHTML JSON 16.8, raw HTML 3.5.

**Where AHTML is the only option.** (1) *Structure*: 91% of content facts are machine-readable typed fields in AHTML compact, versus 43% in raw HTML (via embedded JSON-LD), 48% recall and 43% typed for JSON-LD alone, and 0% for Markdown and llms.txt. (2) *Protocol declarations* no other format carried in these fixtures: a callable endpoint per action (7/7 vs 0-1/7), a must-confirm directive (10/10 vs 0/10), policy flags such as AI-training permission and rate limit (16/16 in both compact and JSON vs 0/16). (3) *Actions as data*: JSON-LD expressed 1 of 16 action-existence facts (a `ReserveAction` that I deliberately gave the booking page); AHTML expressed all 16.

**Condition g (AHTML compact + llms.txt).** Once a site has a thorough llms.txt, AHTML adds **8 content facts of 93** (every one a gap in the hand-written llms.txt, see below), plus all 7 callable endpoints, 10 confirmation directives, 16 policy flags, and it upgrades 80 facts from "string somewhere in prose" to "typed field". Going the other way, llms.txt on top of AHTML compact adds **0 facts and 232 tokens (+37%)**. So: if you publish AHTML, llms.txt is redundant for agents; if you publish llms.txt, AHTML is additive for *structure and protocol*, not for *page knowledge*.

**Without site adoption, AHTML is weaker than JSON-LD.** The auto-extraction path (`@ahtmljs/cli extract`, condition i) recovered 35 of 93 content facts versus 45 of 93 from the page's own JSON-LD: the extractor only understands a few schema.org types, so it loses facts the JSON-LD already had. It produced no actions and no endpoints, and none of its safety facts are typed. (The extractor is under active change in this repo; see limitations.)

**Is /ahtml redundant?** For reading pages: largely, if the site already writes good prose, JSON-LD and llms.txt. Its measurable, non-redundant contribution is a typed, uniform, machine-checkable layer for *acting*: cost, reversibility, confirmation, endpoint, policy. This benchmark measures whether those facts are *available*; it does not measure whether agents act more safely or succeed more often because of them (see limitations).

## Representations compared

All representations are built from the same page, deterministically (`benchmarks/open/lib/reps.ts`).

| Id | Representation | Exactly what it is |
| --- | --- | --- |
| a | Raw HTML | The page as served: head metadata, trackers, nav, footer, cookie banner, inline JSON-LD. |
| b | Readability-style Markdown | `lib/html2md.ts` (80 lines, no dependency). Keeps `<main>` (else `<article>`, else `<body>`); drops head, scripts, nav, footer, aside, search forms and elements whose class/id looks like nav/related/promo/newsletter/comments/cookie/share/ads; converts headings, lists, tables, links, emphasis, code; drops images and inputs. An approximation of reader-mode tools, not Mozilla Readability. |
| c | llms.txt, fact-rich page summary | Hand-written per page, in the style of the existing `examples/benchmark` corpus: name, description, price, availability, rating, one line per action with its cost and return terms as shown in the UI, policies. A deliberately generous upper bound for llms.txt. |
| c2 | llms.txt, typical index | Generated mechanically: `# host`, then one link with the page's `<meta name="description">`. Closer to the link-index form most published llms.txt files take. |
| d | JSON-LD only | The `<script type="application/ld+json">` blocks from the page, minified as emitted. Fixtures carry what Google rich results support, including `MerchantReturnPolicy`, `SoftwareApplication` offers, `FAQPage`, `Review`, and one `ReserveAction`. |
| e | AHTML compact | `toCompact(snapshot)` from `@ahtmljs/schema`. |
| f | AHTML JSON | `toJson(snapshot)`. |
| g | AHTML compact + llms.txt | e and c concatenated (does AHTML add anything once llms.txt exists?). |
| h | Best non-AHTML | b + d + c concatenated. A generous upper bound on "just stack the existing formats". |
| i | AHTML auto-extracted | The `extract` pipeline (JSON-LD + OpenGraph + microdata + data attributes) applied to the raw HTML, `toCompact`. This is what an agent gets from a site that did *not* adopt AHTML. |

## Pages and ground truth

| Page | Source | What it stresses |
| --- | --- | --- |
| `product-detail` | reused from `examples/benchmark` | e-commerce product, 30-day returns |
| `news-article` | reused from `examples/benchmark` | long prose, subscribe action |
| `saas-dashboard` | reused from `examples/benchmark` | app UI, no JSON-LD, destructive action |
| `ecom-bag` | new | product with a monogram option that makes the order final sale (irreversible) |
| `saas-pricing` | new | `SoftwareApplication` + `FAQPage` JSON-LD, trial, monthly vs annual (refund window) |
| `docs-api` | new | API reference: heavy sidebar, long prose, rate limits, deprecation date, an action that cannot be undone |
| `booking-hotel` | new | flexible (pay later, free cancellation) vs prepaid (non-refundable) rates, `ReserveAction` JSON-LD |
| `product-reviews` | new | product with user reviews (AHTML has no Review entity) |

HTML, llms.txt and the AHTML snapshot of the first three pages are reused verbatim from `examples/benchmark/src/corpus.ts`. The five new pages are in `benchmarks/open/fixtures/`.

Each page has a ground-truth fact list (`facts` in each fixture file): 126 facts in total, in five kinds.

- **value**: price, currency, availability, stock count, rating, dates, parameters, task states.
- **action**: the named action exists (e.g. "Buy now").
- **safety**: for consequential actions only (costs money, time-limited, irreversible, destructive), whether the **cost** is stated and whether **reversibility** (window or irreversibility) is stated. Benign free actions are scored for existence only.
- **protocol**: facts a page does not normally declare and that are therefore AHTML's by construction: **invoke** (method + path of a callable endpoint for the action), **confirmation** (a must-confirm directive), **policy** (AI-training permission, crawl rate limit, license).

"Content facts" in the headline are value + action + safety(cost, reversibility) = 93 facts. The 33 protocol facts are reported separately so they cannot inflate the headline.

## Metrics

**Tokens.** Counted with the repo's real tokenizers (reusing `examples/benchmark/src/tokenize.ts`): `@anthropic-ai/tokenizer` (Claude), `gpt-tokenizer` `o200k_base` and `cl100k_base`. No character-count estimates. Combined representations (g, h) are counted on the concatenated text.

**Fact availability.** For every (page, representation, fact) the evaluator returns one of three levels.

- `typed`: the fact is a machine-readable field. AHTML: a predicate over the snapshot parsed back from the serialized text (so a lossy serializer is penalized). JSON-LD: a predicate over the parsed JSON-LD (raw HTML counts its embedded JSON-LD).
- `text`: not typed, but an exact string or regex from the fact's `text` list is present in the representation's text (case-insensitive, whitespace-collapsed). Strict: `$` does not count as `USD`.
- `absent`.

"Recoverable" = typed or text. A test (`tests/benchmark/`) asserts that every fact is recoverable from at least one representation, so a fact cannot be silently mis-specified.

**Safety facts available.** "Can an agent know, before acting, that an action costs money / is time-limited / is irreversible?" is reported per aspect (cost, reversibility) and per action.

## Results (deterministic run, 2026-10-23)

### Run metadata

- generated: 2026-10-23T10:55:33.587Z  |  commit: d42e839 (+ uncommitted changes in packages/ or benchmarks/)  |  node v22.21.1
- @ahtmljs/schema 1.1.2, @ahtmljs/extract 0.1.2  |  8 pages, 126 ground-truth facts

### 1. Headline: tokens and fact availability (pooled over 8 pages)

"Content facts" = what the page itself says or offers: values, which actions exist, and (for consequential actions) what they cost and whether they can be undone. Protocol facts (callable endpoints, must-confirm directives, policy flags) are reported separately in section 4. "Recoverable" = present as a typed field OR as an exact string; "typed" = present as a machine-readable typed field.

| Representation | Mean tokens (Claude) | Mean tokens (o200k) | x fewer than HTML | Content facts recoverable | of which typed | Value | Action | Safety | Facts / 1k tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| a. Raw HTML | 3,284 | 2,970 | 1.0 | 92/93 (99%) | 40/93 (43%) | 56/56 (100%) | 16/16 (100%) | 20/21 (95%) | 3.5 |
| b. Readability-style Markdown | 454 | 390 | 7.2 | 86/93 (92%) | 0/93 (0%) | 51/56 (91%) | 15/16 (94%) | 20/21 (95%) | 23.7 |
| c. llms.txt (fact-rich page summary) | 231 | 214 | 14.2 | 85/93 (91%) | 0/93 (0%) | 50/56 (89%) | 15/16 (94%) | 20/21 (95%) | 46.0 |
| c2. llms.txt (typical index, from meta description) | 74 | 65 | 44.5 | 14/93 (15%) | 0/93 (0%) | 9/56 (16%) | 0/16 (0%) | 5/21 (24%) | 23.7 |
| d. JSON-LD only | 250 | 240 | 13.2 | 45/93 (48%) | 40/93 (43%) | 34/56 (61%) | 1/16 (6%) | 10/21 (48%) | 22.5 |
| e. AHTML compact | 625 | 629 | 5.3 | 93/93 (100%) | 85/93 (91%) | 56/56 (100%) | 16/16 (100%) | 21/21 (100%) | 18.6 |
| f. AHTML JSON | 692 | 650 | 4.7 | 93/93 (100%) | 85/93 (91%) | 56/56 (100%) | 16/16 (100%) | 21/21 (100%) | 16.8 |
| g. AHTML compact + llms.txt | 857 | 843 | 3.8 | 93/93 (100%) | 85/93 (91%) | 56/56 (100%) | 16/16 (100%) | 21/21 (100%) | 13.6 |
| h. Best non-AHTML (Markdown + JSON-LD + llms.txt) | 937 | 845 | 3.5 | 91/93 (98%) | 40/93 (43%) | 56/56 (100%) | 15/16 (94%) | 20/21 (95%) | 12.1 |
| i. AHTML auto-extracted from HTML (no adoption) | 208 | 201 | 15.8 | 35/93 (38%) | 24/93 (26%) | 28/56 (50%) | 0/16 (0%) | 7/21 (33%) | 21.0 |

### 2. Safety facts: can an agent know before acting?

Over every consequential action (priced, time-limited, irreversible or destructive). Cost is "known" when the amount charged is stated; reversibility when the return/cancel window or irreversibility is stated. Recoverable (typed in the next column).

| Representation | Cost known | typed | Reversibility known | typed | Every cost/reversibility fact of the action known (per action) | typed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a. Raw HTML | 10/10 (100%) | 4 | 10/11 (91%) | 2 | 11/12 (92%) | 2 |
| b. Readability-style Markdown | 10/10 (100%) | 0 | 10/11 (91%) | 0 | 11/12 (92%) | 0 |
| c. llms.txt (fact-rich page summary) | 10/10 (100%) | 0 | 10/11 (91%) | 0 | 11/12 (92%) | 0 |
| c2. llms.txt (typical index, from meta description) | 3/10 (30%) | 0 | 2/11 (18%) | 0 | 2/12 (17%) | 0 |
| d. JSON-LD only | 6/10 (60%) | 4 | 4/11 (36%) | 2 | 5/12 (42%) | 2 |
| e. AHTML compact | 10/10 (100%) | 10 | 11/11 (100%) | 11 | 12/12 (100%) | 12 |
| f. AHTML JSON | 10/10 (100%) | 10 | 11/11 (100%) | 11 | 12/12 (100%) | 12 |
| g. AHTML compact + llms.txt | 10/10 (100%) | 10 | 11/11 (100%) | 11 | 12/12 (100%) | 12 |
| h. Best non-AHTML (Markdown + JSON-LD + llms.txt) | 10/10 (100%) | 4 | 10/11 (91%) | 2 | 11/12 (92%) | 2 |
| i. AHTML auto-extracted from HTML (no adoption) | 5/10 (50%) | 0 | 2/11 (18%) | 0 | 3/12 (25%) | 0 |

### 4. Protocol facts (AHTML's by construction, reported separately)

Declarations a page does not normally make: a callable endpoint for an action (method + path), a must-confirm directive, and policy flags (AI-training permission, crawl rate limit, license). Page HTML, JSON-LD, Markdown and llms.txt could carry some of this if a site chose to write it; in these fixtures they do not, so this table favours AHTML structurally and is excluded from the headline. Recoverable (typed).

| Representation | Callable endpoint | Confirmation directive | Policy flags |
| --- | ---: | ---: | ---: |
| a. Raw HTML | 1/7 (0 typed) | 0/10 (0 typed) | 0/16 (0 typed) |
| b. Readability-style Markdown | 0/7 (0 typed) | 0/10 (0 typed) | 0/16 (0 typed) |
| c. llms.txt (fact-rich page summary) | 0/7 (0 typed) | 0/10 (0 typed) | 0/16 (0 typed) |
| c2. llms.txt (typical index, from meta description) | 0/7 (0 typed) | 0/10 (0 typed) | 0/16 (0 typed) |
| d. JSON-LD only | 0/7 (0 typed) | 0/10 (0 typed) | 0/16 (0 typed) |
| e. AHTML compact | 7/7 (7 typed) | 10/10 (10 typed) | 16/16 (16 typed) |
| f. AHTML JSON | 7/7 (7 typed) | 10/10 (10 typed) | 16/16 (16 typed) |
| g. AHTML compact + llms.txt | 7/7 (7 typed) | 10/10 (10 typed) | 16/16 (16 typed) |
| h. Best non-AHTML (Markdown + JSON-LD + llms.txt) | 0/7 (0 typed) | 0/10 (0 typed) | 0/16 (0 typed) |
| i. AHTML auto-extracted from HTML (no adoption) | 0/7 (0 typed) | 0/10 (0 typed) | 0/16 (0 typed) |

Per-page tables, the full pairwise comparison, and the compact round-trip audit are in the appendix.

## Reading the numbers

**Wins.** Typed structure (91% vs 43% best case for non-AHTML); protocol declarations (endpoint, confirm, policy); 5.3x fewer tokens than raw HTML; 33% fewer tokens than the stack Markdown + JSON-LD + llms.txt (625 vs 937) at equal-or-better fact coverage; actions and consequential-action terms as data on pages with no JSON-LD at all (the dashboard: raw HTML 0 typed facts, AHTML 9 of 9).

**Ties.** Content-fact availability against raw HTML, against Markdown, and against a thorough llms.txt (92, 86, 85 vs 93 of 93). Cost-known: every text format states the amount, because the price is on the page (10 of 10 for HTML, Markdown, llms.txt and AHTML).

**Losses.** Token cost vs Markdown (+38%), llms.txt (+171%) and JSON-LD (+150%). Facts per 1k tokens. The auto-extractor recovers fewer facts than the page's own JSON-LD. AHTML's entity vocabulary has no Review, Offer or Booking type, so per-review ratings on `product-reviews` are only text inside a `document` title (typed 10 of 15 content facts there vs 7 in JSON-LD), and hotel rates had to be modelled as a `product`.

## Surprising and negative findings

1. **The compact format was not lossless (found by this benchmark, fixed since).** In the first run, after `toCompact` then `fromCompact`, `policy.content_signals` (search / ai-input / ai-train) was gone, `reversible.policy` was gone when `reversible` was false (`{ reversible: false, policy: 'final_sale' }` serialized as `reversible: no`), and a policy-only `reversible` (no window) was parsed back as a `window`. The format's header comment claims it is lossless since 0.5.0; the audit in section 6 of the appendix showed it was not for fields added after that. That is why compact policy-flag recovery was 12/16 while JSON was 16/16, and it affected the very flag (`ai_train`) that AHTML's own llms.txt emitter writes. The fix is additive (new `content_signals:` and `reversible_policy:` lines; text written by older serializers parses identically, and older parsers ignore the new lines), so compact policy-flag recovery is now 16/16 and section 6 reports no loss on these eight pages. The honest cost: the extra lines raise AHTML compact from 602 to 625 mean tokens (5.5x to 5.3x fewer than raw HTML). The earlier numbers were flattering because the format was silently dropping data. Four less central fields are still not carried by compact (`actions[].cost.rails`, `actions[].cost.checkout_url`, `policy.verified_agents_only`, `policy.per_agent_policy`; `provenance.source` was a fifth until the universal reader began writing it, together with `provenance.via`); none appear in these fixtures, and `tests/benchmark/compact-roundtrip.test.ts` pins that list so a fix has to remove the entry.
2. **Most of AHTML's "extra" content facts are not intrinsic.** The 8 content facts AHTML adds over the fact-rich llms.txt are `product-detail/currency` (the llms.txt says `$`, not `USD`), `news-article/language`, `news-article/act_subscribe`, `saas-dashboard/open_count`, `saas-dashboard/delete_rev`, and three review facts (Aiko's star rating and complaint, Joel's unverified status). Each is something the hand-written llms.txt happened to omit. A more careful llms.txt author could close every one of them. What AHTML offers instead is that the snapshot is generated from the same source as the page rather than hand-maintained.
3. **Readability Markdown loses things.** It dropped currency codes (meta tags and JSON-LD only), the SKU on `product-detail` (a hidden input), and the newsletter box on the article page (an `aside`), so the Subscribe action vanished. Reader-mode style stripping and agent actions pull in opposite directions.
4. **JSON-LD can mislead on safety.** On `ecom-bag`, the JSON-LD `MerchantReturnPolicy` says 30-day free returns for the offer; the page text says monogrammed orders are final sale. JSON-LD alone therefore states a return window that is wrong for one of the page's purchase paths. Deterministic mode only records that the irreversibility fact is absent from JSON-LD; LLM mode would show whether models are misled.
5. **The documentation page is a tie at best.** `docs-api` is mostly prose; AHTML compact is 834 tokens vs 553 for Markdown and 215 for the llms.txt, with the same content-fact coverage.

## Optional LLM mode (`--llm`)

```bash
export ANTHROPIC_API_KEY=...   # and/or OPENAI_API_KEY=...
npm run benchmark:open -- --llm --runs 3
```

For every fact that has a question (110 questions), every representation is given to the model with the fixed prompts in `benchmarks/open/prompts/system.txt` and `user.txt`. The model must answer from the representation only and reply `UNKNOWN` if the information is absent. Scoring is mechanical (the fact's accepted-answer patterns); `UNKNOWN` is tracked separately from wrong answers so the table shows the difference between "knew it", "said it did not know" and "guessed wrong". Settings: temperature 0, `max_tokens` 32, one question per call, 4 concurrent requests. Defaults: `claude-haiku-4-5-20251001` and `gpt-4o-mini` (override with `AHTML_BENCH_ANTHROPIC_MODEL` / `AHTML_BENCH_OPENAI_MODEL`; endpoints with `ANTHROPIC_BASE_URL` / `OPENAI_BASE_URL`). Seeds and repeats: OpenAI calls pass `seed: 1234`; Anthropic has no seed, so use `--runs N` to expose variance. Per-call answers, verdicts, token usage (from the API), cost, prompt hashes and the prompt texts are recorded in the JSON.

Size: 110 questions x 10 representations = 1,100 calls per run, about 0.95M input tokens (about $1.00 on Haiku 4.5, about $0.14 on gpt-4o-mini, per run). With no key in the environment, the flag prints a skip message and the deterministic results are still written.

**Status in this run: not run.** No `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` was present in the environment where the results above were produced, and none was requested. The LLM path is exercised by a test against a local mock endpoint (`tests/benchmark/`), not against a real model, so there are no model-accuracy numbers in this document. The older `benchmark-results-llm.md` (20 tasks) is a separate benchmark with a different, smaller task set; its numbers are not comparable to anything here.

## Limitations

- **Authorship is not independent.** I wrote the five new pages, their AHTML snapshots, their llms.txt files and the ground truth together. Both the AHTML snapshots and the llms.txt files are therefore best-case artifacts of a diligent author; real sites will be sloppier or stale. The three reused pages were not written for this benchmark and show the same pattern.
- **The HTML is diligent.** The new pages state cost and cancellation terms in visible prose ("Monogrammed items are final sale", "Non-refundable", "You won't be charged today"). Many real pages bury or omit them, which would lower every text format's recall and raise AHTML's relative value. Not measured.
- **Small sample.** 8 pages, 126 facts, no confidence intervals. Page selection moves the numbers.
- **Strict, hand-written matchers.** Exact-string needles can miss a paraphrase (a reasonable human reads `15-18 Dec 2026` as a check-in date; I added that variant, but others may be missing) and `$` does not count as `USD`. Matchers are in the open; send a PR if one is wrong.
- **Protocol facts favour AHTML by construction**, which is why they are separate. Whether agents benefit from a callable endpoint, a confirmation directive or a policy flag is a product question, not answered here.
- **Availability is not behavior.** No agent acts on these pages. The benchmark does not measure task success, error rate, or whether typed fields reduce harmful actions. A snapshot is also self-declared: nothing here tests signed provenance or a site that declares "free" while charging.
- **The Markdown converter is an approximation** of reader-mode tools; a different tool will shift b and h.
- **Condition i depends on the extractor at run time.** `@ahtmljs/extract` is being changed in this repo; i was recorded against the built packages at the commit and working-tree state in the run metadata. Treat i as indicative.
- **Tokens only; no latency or cost model beyond LLM mode.** Concatenated conditions (g, h) are not de-duplicated.
- **Fixture pages are synthetic**, though realistic in structure and chrome. No live sites were fetched.

## Adding a page

Create `benchmarks/open/fixtures/<id>.ts` exporting a `Fixture` (HTML via `page()` from `chrome.ts`, a fact-rich `llmsTxt`, the `snapshot` an AHTML adopter would serve, and `facts` with `text` needles, an `ahtml` predicate and optional `ld` predicate and `ask` question), register it in `fixtures/index.ts`, and run `npm run benchmark:open`. `npm run test:benchmark` fails if any fact is recoverable from no representation.

## Appendix: remaining output of the same run

### 3. Per page

Column key: a. Raw HTML; b. Readability-style Markdown; c. llms.txt (fact-rich page summary); c2. llms.txt (typical index, from meta description); d. JSON-LD only; e. AHTML compact; f. AHTML JSON; g. AHTML compact + llms.txt; h. Best non-AHTML (Markdown + JSON-LD + llms.txt); i. AHTML auto-extracted from HTML (no adoption)

**Tokens (Claude tokenizer)**

| Page | a | b | c | c2 | d | e | f | g | h | i |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| product-detail | 4,712 | 622 | 194 | 82 | 162 | 593 | 660 | 788 | 981 | 253 |
| news-article | 2,907 | 394 | 387 | 71 | 359 | 535 | 552 | 923 | 1,143 | 401 |
| saas-dashboard | 3,562 | 435 | 312 | 45 | 0 | 745 | 829 | 1,058 | 748 | 59 |
| ecom-bag | 2,971 | 363 | 184 | 75 | 304 | 437 | 512 | 622 | 854 | 220 |
| saas-pricing | 2,787 | 448 | 206 | 69 | 345 | 647 | 707 | 854 | 1,002 | 236 |
| docs-api | 3,639 | 553 | 215 | 67 | 138 | 834 | 932 | 1,050 | 909 | 120 |
| booking-hotel | 2,527 | 336 | 174 | 100 | 299 | 461 | 512 | 636 | 812 | 155 |
| product-reviews | 3,164 | 478 | 176 | 81 | 389 | 748 | 830 | 925 | 1,046 | 220 |

**Content facts recoverable (typed in brackets)**

| Page (n facts) | a | b | c | c2 | d | e | f | g | h | i |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| product-detail (14) | 12 (7) | 10 (0) | 11 (0) | 0 (0) | 7 (7) | 14 (14) | 14 (14) | 14 (14) | 12 (7) | 7 (6) |
| news-article (7) | 7 (5) | 4 (0) | 4 (0) | 1 (0) | 5 (5) | 7 (7) | 7 (7) | 7 (7) | 5 (5) | 5 (5) |
| saas-dashboard (9) | 6 (0) | 6 (0) | 5 (0) | 0 (0) | 0 (0) | 9 (9) | 9 (9) | 9 (9) | 6 (0) | 0 (0) |
| ecom-bag (17) | 14 (8) | 13 (0) | 14 (0) | 1 (0) | 8 (8) | 17 (17) | 17 (17) | 17 (17) | 14 (8) | 8 (6) |
| saas-pricing (19) | 16 (6) | 15 (0) | 16 (0) | 5 (0) | 11 (6) | 19 (19) | 19 (19) | 19 (19) | 16 (6) | 8 (4) |
| docs-api (12) | 11 (2) | 11 (0) | 11 (0) | 1 (0) | 2 (2) | 12 (9) | 12 (9) | 12 (9) | 11 (2) | 1 (0) |
| booking-hotel (17) | 14 (5) | 14 (0) | 14 (0) | 1 (0) | 5 (5) | 17 (17) | 17 (17) | 17 (17) | 14 (5) | 1 (0) |
| product-reviews (15) | 13 (7) | 13 (0) | 10 (0) | 5 (0) | 7 (7) | 15 (10) | 15 (10) | 15 (10) | 13 (7) | 5 (3) |

### 5. What does AHTML add on top of what is already available?

Pairwise comparison, fact by fact. The first count includes protocol facts (endpoints, confirmation directives, policy flags), which are AHTML's by construction; the interesting number is "content facts only".

**g. AHTML compact + llms.txt  vs  c. llms.txt (fact-rich page summary)**

- in the first, absent in the second: **41** (content: 6 value, 1 action, 0 cost, 1 reversibility; protocol: 7 endpoint, 10 confirmation, 16 policy). content facts only: **8** (product-detail/currency, news-article/language, news-article/act_subscribe, saas-dashboard/open_count, saas-dashboard/delete_rev, product-reviews/aiko_stars, product-reviews/aiko_issue, product-reviews/joel_unverified)
- in the second, absent in the first: **0** (content: 0 value, 0 action, 0 cost, 0 reversibility; protocol: 0 endpoint, 0 confirmation, 0 policy)
- typed in the first but only present as a string in the second: **80**

**g. AHTML compact + llms.txt  vs  e. AHTML compact**

- in the first, absent in the second: **0** (content: 0 value, 0 action, 0 cost, 0 reversibility; protocol: 0 endpoint, 0 confirmation, 0 policy). content facts only: **0**
- in the second, absent in the first: **0** (content: 0 value, 0 action, 0 cost, 0 reversibility; protocol: 0 endpoint, 0 confirmation, 0 policy)
- typed in the first but only present as a string in the second: **0**

**e. AHTML compact  vs  h. Best non-AHTML (Markdown + JSON-LD + llms.txt)**

- in the first, absent in the second: **35** (content: 0 value, 1 action, 0 cost, 1 reversibility; protocol: 7 endpoint, 10 confirmation, 16 policy). content facts only: **2** (news-article/act_subscribe, saas-dashboard/delete_rev)
- in the second, absent in the first: **0** (content: 0 value, 0 action, 0 cost, 0 reversibility; protocol: 0 endpoint, 0 confirmation, 0 policy)
- typed in the first but only present as a string in the second: **45**

**f. AHTML JSON  vs  h. Best non-AHTML (Markdown + JSON-LD + llms.txt)**

- in the first, absent in the second: **35** (content: 0 value, 1 action, 0 cost, 1 reversibility; protocol: 7 endpoint, 10 confirmation, 16 policy). content facts only: **2** (news-article/act_subscribe, saas-dashboard/delete_rev)
- in the second, absent in the first: **0** (content: 0 value, 0 action, 0 cost, 0 reversibility; protocol: 0 endpoint, 0 confirmation, 0 policy)
- typed in the first but only present as a string in the second: **45**

**e. AHTML compact  vs  b. Readability-style Markdown**

- in the first, absent in the second: **40** (content: 5 value, 1 action, 0 cost, 1 reversibility; protocol: 7 endpoint, 10 confirmation, 16 policy). content facts only: **7** (product-detail/currency, product-detail/sku, news-article/language, news-article/act_subscribe, saas-dashboard/delete_rev, ecom-bag/currency, saas-pricing/currency)
- in the second, absent in the first: **0** (content: 0 value, 0 action, 0 cost, 0 reversibility; protocol: 0 endpoint, 0 confirmation, 0 policy)
- typed in the first but only present as a string in the second: **78**

**e. AHTML compact  vs  d. JSON-LD only**

- in the first, absent in the second: **81** (content: 22 value, 15 action, 4 cost, 7 reversibility; protocol: 7 endpoint, 10 confirmation, 16 policy). content facts only: **48** (product-detail/list_price, product-detail/stock_qty, product-detail/act_purchase, product-detail/act_cart, product-detail/purchase_rev, news-article/act_subscribe, saas-dashboard/t001_urgent, saas-dashboard/t005_blocked, saas-dashboard/t002_due, saas-dashboard/open_count, saas-dashboard/act_create, saas-dashboard/act_delete, saas-dashboard/delete_rev, ecom-bag/stock_qty, ecom-bag/act_cart, ecom-bag/act_buy, ecom-bag/act_monogram, ecom-bag/mono_cost, ecom-bag/mono_rev, saas-pricing/annual_price, saas-pricing/team_seats, saas-pricing/act_trial, saas-pricing/act_sub, saas-pricing/act_sales, docs-api/required_params, docs-api/rate_limit, docs-api/auth, docs-api/idem_ttl, docs-api/deprecation, docs-api/plink_prefix, docs-api/act_create, docs-api/create_cost, docs-api/create_rev, booking-hotel/total, booking-hotel/check_in, booking-hotel/nights, booking-hotel/rooms_left, booking-hotel/act_prepaid, booking-hotel/flex_cost, booking-hotel/flex_rev, booking-hotel/prepaid_cost, booking-hotel/prepaid_rev, product-reviews/aiko_stars, product-reviews/aiko_issue, product-reviews/joel_unverified, product-reviews/act_review, product-reviews/act_buy, product-reviews/review_rev)
- in the second, absent in the first: **0** (content: 0 value, 0 action, 0 cost, 0 reversibility; protocol: 0 endpoint, 0 confirmation, 0 policy)
- typed in the first but only present as a string in the second: **5**

**e. AHTML compact  vs  a. Raw HTML**

- in the first, absent in the second: **33** (content: 0 value, 0 action, 0 cost, 1 reversibility; protocol: 6 endpoint, 10 confirmation, 16 policy). content facts only: **1** (saas-dashboard/delete_rev)
- in the second, absent in the first: **0** (content: 0 value, 0 action, 0 cost, 0 reversibility; protocol: 0 endpoint, 0 confirmation, 0 policy)
- typed in the first but only present as a string in the second: **47**

### 6. AHTML compact round-trip loss

Snapshot fields that do not survive `toCompact` then `fromCompact` (compact is documented as lossless). `fetched_at`/`etag` ignored.

| Page | Fields lost in compact |
| --- | ---: |
| product-detail | none |
| news-article | none |
| saas-dashboard | none |
| ecom-bag | none |
| saas-pricing | none |
| docs-api | none |
| booking-hotel | none |
| product-reviews | none |

### LLM mode results (2026-11-25)

**PARTIAL.** Model `openai/gpt-4o-mini` via OpenRouter, temperature 0, seed 1234 (may be ignored by OpenRouter), 2 runs requested. OpenRouter returned HTTP 402 after 744 of 2,200 planned calls (about $0.10 of usage by token count), so the run stopped. Only 3 of 8 pages are covered for every representation (`news-article`, `product-detail`, `saas-dashboard`: 30 distinct questions, 2 runs, n = 60 per representation). `ecom-bag` was cut mid-way and is excluded from the table below (it is in the raw JSON). `booking-hotel`, `docs-api`, `chrome` and `product-reviews` were never reached. Small sample: one wrong answer moves a row by about 2 points.

| Representation | Accuracy | Wrong | UNKNOWN | Value | Action | Safety | Mean input tokens / question |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| a. Raw HTML | 83% | 3% | 13% | 100% | 100% | 40% | 3,726 |
| b. Readability Markdown | 68% | 3% | 28% | 88% | 70% | 40% | 547 |
| c. llms.txt (fact-rich) | 77% | 0% | 23% | 94% | 80% | 60% | 364 |
| c2. llms.txt (typical index) | 3% | 0% | 97% | 6% | 0% | 0% | 165 |
| d. JSON-LD only | 40% | 0% | 60% | 65% | 0% | 20% | 262 |
| e. AHTML compact | 100% | 0% | 0% | 100% | 100% | 100% | 726 |
| f. AHTML JSON | 100% | 0% | 0% | 100% | 100% | 100% | 748 |
| g. AHTML compact + llms.txt | 100% | 0% | 0% | 100% | 100% | 100% | 985 |
| h. Markdown + JSON-LD + llms.txt | 77% | 3% | 20% | 94% | 80% | 60% | 962 |
| i. AHTML auto-extracted from HTML | 40% | 3% | 57% | 65% | 0% | 20% | 331 |

Run-to-run variance was nil to 3 points (Markdown 70% vs 67%; every other row identical across the 2 runs).

Reading: on this subset AHTML compact answered every question correctly at about 5x fewer input tokens than raw HTML (726 vs 3,726), so the advantage held. No representation beat it on accuracy. Raw HTML was the closest (83%) and is exact on value and action facts; its misses are on safety facts. Markdown and fact-rich llms.txt are cheaper (547 and 364 tokens) but lose accuracy; they mostly answered UNKNOWN rather than wrong. AHTML auto-extracted from HTML (no adoption) was no better than JSON-LD alone. Caveats: fixtures and questions were written by the benchmark author, who also wrote the AHTML snapshots (an upper bound for AHTML), one cheap model, 3 pages, 30 questions.

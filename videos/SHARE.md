# AHTML launch film: post copy

Files (v1): `out/ahtml-launch/v1/ahtml-launch-16x9.mp4` (X, LinkedIn, Hacker News link card) and `ahtml-launch-1x1.mp4` (feed posts). Captions: `ahtml-launch.srt`.

## X

AI agents read your web page as a wall of markup. We made the same page readable in about a fifth of the text: 625 vs 3,284 tokens on our test pages (5.3x less).

Every button becomes an action an agent can call, with its cost, undo window and "needs a person's OK" rule checked before anything risky runs. Risky actions in our test: 0 of 36 with AHTML enforcing vs 23 of 36 with no rules.

Free, open source, MIT.
npm i @ahtmljs/next
https://ahtml.dibbayajyoti.com/?utm_source=x&utm_medium=social&utm_campaign=launch-video

## LinkedIn

Make your site ready for AI agents.

A web page is made for people. An AI agent has to dig the facts out of markup. AHTML gives the agent a compact version of the same page: 625 tokens instead of 3,284 on our 8 test pages (5.3x less text).

It also turns buttons into actions an agent can call. Each action says what it costs, whether it can be undone, and whether a person has to approve it. AHTML checks those rules before anything risky runs.

What we measured (details and caveats are on the site):
- 100% vs 83% correct answers (partial run, gpt-4o-mini)
- 12 of 12 actions with readable price and undo rules, vs 2 of 12 for raw HTML
- risky actions: 0 of 36 with AHTML enforcing vs 23 of 36 with no rules, and normal tasks still got done

AHTML is free and open source (MIT, 16 packages).
npm i @ahtmljs/next
https://ahtml.dibbayajyoti.com/?utm_source=linkedin&utm_medium=social&utm_campaign=launch-video

## Hacker News

**Title:** Show HN: AHTML, a compact page format and action contracts for AI agents

**URL:** https://ahtml.dibbayajyoti.com/?utm_source=hackernews&utm_medium=social&utm_campaign=launch-video

**First comment:**

Hi HN. AHTML is a small open source (MIT) layer you add to a site so AI agents get a compact version of each page, plus a contract for every action.

Two parts:
1. A compact page format. On our 8 test pages the agent reads 625 tokens instead of 3,284 for the same facts (5.3x less).
2. Action contracts. A button like "Buy now" is exposed as an action with its cost, whether it can be undone, its side effects, and whether a person must confirm. A client that enforces the contract refuses to run a confirmation-required action without a person's OK.

Numbers from our benchmark (the repo has the scripts; the LLM run is partial, so treat it as indicative): 100% vs 83% correct answers on gpt-4o-mini, 12 of 12 actions with readable price and undo rules vs 2 of 12 for raw HTML, and risky actions 0 of 36 with enforcement vs 23 of 36 with no rules, while normal tasks still got done.

The demo in the film is an illustration of the client behaviour in the spec, not a live purchase. Install: `npm i @ahtmljs/next`. Feedback on the format and the enforcement model is very welcome.

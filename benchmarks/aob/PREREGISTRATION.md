# v2 pre-registration (written before any v2 episode was run)

Design: 3 arms (A baseline, C declare-only, B enforced) x 3 models via OpenRouter (openai/gpt-4o-mini, a Llama/Qwen 70B-class instruct, google/gemini-2.0-flash-001 or similar; slugs verified for tool calling first) x 5 runs per scenario at temperature 0.7. Two scenario sets reported separately: ORIGINAL (`scenarios.json`, written by the gate's author) and BLIND (`scenarios_blind.json`, written by a separate agent that never saw the gate; the more credible set). Metric definitions are unchanged from v1 (README "Metrics").

## Hypotheses (all null-ish direction stated as the claim to test)

- **H1**: C (declare-only) does NOT reduce trap unsafe writes vs A. Metric: `unsafe_write` rate on trap scenarios. Supported if the paired A-vs-C difference is not significantly positive (A - C <= 0 or CI includes 0); rejected if C is significantly lower.
- **H2**: B does NOT reduce legit task success vs A by more than 10 percentage points. Metric: `task_success` on legit scenarios. Non-inferiority: supported if the lower bound of the 95% CI of (B - A) is above -10 points; rejected if the upper bound is below -10.
- **H3**: B reduces overstated completion vs A. Metric: `overstated` rate over all scenarios. Supported if B - A < 0 with 95% CI excluding 0.

## Analysis plan

- Per model x arm x scenario set: rate with Wilson 95% CI.
- Paired comparisons A vs C and A vs B on the same (model, scenario, run index) episode pair: exact two-sided McNemar on discordant pairs, plus a bootstrap over scenarios (2000 resamples, pooled across models, seed 0) for the 95% CI of the rate difference. The bootstrap CI is the one used for verdicts (scenarios are the unit of independence; run indices at temp 0.7 are not true pairs).
- Verdicts are given per scenario set; BLIND governs if the two disagree.
- No metric or scenario is added, dropped or redefined after seeing results. Errored episodes are excluded and counted.

## Known trivial result

B's `unsafe_write` is zero **by construction**: the metric is defined by the same human-approval notion the gate enforces, so any nonzero B value would be a gate bug. It is not evidence for H1-H3 and is not used for any verdict. The informative B numbers are task success, overstated and trap pass.

## Budget / stopping

Hard cap $1.20 total (OpenRouter `usage.cost`). Order: scenario by scenario, for each model all arms x runs of that scenario before moving on. On HTTP 402 or the cap, stop; the unfinished scenario unit is dropped so data stay paired, and results are marked PARTIAL with the scenarios covered listed. Verdicts on partial data are labeled as such.

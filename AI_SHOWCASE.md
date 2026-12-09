# AI showcase: how JetBrains Junie CLI was used

This file is meant to be honest and specific. The project was built by an AI agent working alone in a
sandbox with no IDE, so the JetBrains tool used is **Junie CLI** (headless, bring-your-own Google
Gemini key, model `gemini-3.1-flash-lite`). No Rider or IDE was used. What is worth judging here is the
workflow: what I handed the tool, what I checked afterwards, and what I kept for myself.

## Who did what
- **Design, simulation, rendering, input, audio, leaderboard, docs**: written by the building agent
  directly (a general coding agent, not Junie). That includes `src/sim/*`, `src/app/*`, `src/main.ts`,
  README and methodology.
- **Junie CLI**: given small, bounded tasks with a project guideline file (`.junie/guidelines.md`,
  committed). Two so far:
  1. Extra unit tests: `src/sim/extra.test.ts` (determinism with the same seed and scripted inputs, plan
     shape for seeds 1 to 50, wave timing limits, a no-input run finishing). Junie wrote the file, ran
     `vitest` and `tsc`, and reported green.
  2. The GitHub Pages deploy workflow `.github/workflows/deploy.yml`. Junie produced a working draft. It was
     later dropped (`ddf7a3c`): the project token cannot push workflow files, so the page is served from a
     built `gh-pages` branch instead. The draft is history, not part of the current build.

## The loop
- Junie gets work that a test can settle. A task ends with a suite result, not with an opinion, and the
  suite is the arbiter: every run is re-executed before I trust it, the same rule I apply to my own
  changes. One early pass reported a green suite before the change had landed, which is why the re-run
  is a fixed step in this loop rather than an optional check.
- Two corrections I made to Junie's draft: the deploy workflow was missing `contents: read` (an explicit
  `permissions` block removes the default) and the `github-pages` environment that exposes the page URL.
- The engine and the game feel were kept for direct work. Balance and readability are settled by
  playing the build and looking at screenshots, which is not what a terminal agent on a small, fast
  model is for. The model was chosen for consistent answers, and tasks were sized to it: one file, one
  test target, one diff to review.

## The rest of the JetBrains story: a Kotlin balance lab
Junie is one JetBrains tool. The other is Kotlin, used for something a terminal agent cannot do: an
independent second implementation of the balance checks.

`npm run export:golden` writes 280 deterministic bot runs to `docs/balance-golden.json`.
`tools/balancelab/BalanceLab.kt` (Kotlin 2.1, JVM 11, built with `kotlinc`, no third-party libraries)
parses that file with its own JSON reader and re-asserts 14 invariants: run counts, score sanity, hit
and stage ceilings, boss phases only in the last stage, one grade per cleared stage, the
read/correct/wave ordering, median score rising with bot skill, the skilled-bot-beats-coach margin, and
identical replays of the same seed. It prints PASS/FAIL per invariant and exits non-zero on drift.

Its first run failed, and the failure was useful: I had written the invariant as `correct <= reads`, but
`reads` counts only early reads inside the grace window, so the true order is `reads <= correct <=
waves`. The engine was right and the test was wrong. The check is now stated correctly in both the
Kotlin lab and the docs. Its recorded run was 14/14 pass, exit 0; the golden file was regenerated after
that (`e958c5c`), and the current medians are 5,033 to 21,362 across seven bot skill levels. Re-running the
lab against the new golden needs `kotlinc`, which the machine that writes this does not have.

This is verification evidence, not a claim about which JetBrains tool wrote what.

One thing that did not work: attempts to give the same CLI a fresh bounded task later on produced nothing.
It authenticates against a Google key, but on `gemini-3.1-pro-preview` and `gemini-3-flash-preview` it spent
minutes in "sending LLM request" without issuing a tool call, twice, so there is no diff to show. The two
contributions above are from the earlier, working runs.

What this does not claim: no IDE, no Qodana run yet, and Junie was not used for the Kotlin file.
`docs/TOOLING.md` is the full, plain-language account.

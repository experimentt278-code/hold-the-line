# AI showcase: how JetBrains Junie CLI was used

This file is meant to be honest and specific. The project was built by an AI agent working alone in a sandbox with no IDE, so the JetBrains tool used is **Junie CLI** (headless, bring-your-own Google Gemini key, model `gemini-3.1-flash-lite`). No Rider or IDE was used.

## Who did what
- **Design, simulation, rendering, input, audio, leaderboard, docs**: written by the building agent directly (a general coding agent, not Junie). That includes `src/sim/*`, `src/app/*`, `src/main.ts`, README and methodology.
- **Junie CLI**: given small, bounded tasks with a project guideline file (`.junie/guidelines.md`, committed). Tasks so far:
  1. Extra unit tests: `src/sim/extra.test.ts` (determinism with the same seed and scripted inputs, plan shape for seeds 1 to 50, wave timing limits, a no-input run finishing). Junie wrote the file, ran `vitest` and `tsc`, and all tests passed.
  2. The GitHub Pages deploy workflow `.github/workflows/deploy.yml`. Junie produced a working draft. I corrected it: it was missing `contents: read` (the explicit `permissions` block removes the default) and the `github-pages` environment with the page URL output.

## What went wrong, honestly
- The larger Gemini models were often "overloaded" on the free key and Junie gave up after retries. The lite model worked, so tasks were kept small.
- An earlier attempt to have Junie write the whole simulation from a spec was dropped because quality from the small model was not good enough for the core engine. The core game was written directly and reviewed with tests.
- A first run of Junie reported "all tests passed" before it had made any change. Results were always re-checked by running the tests myself.

## Why this split
Junie is good for well-scoped, verifiable edits (tests, CI config). The game feel and tuning needed fast iteration with screenshots, which a headless terminal agent on a lite model does not do well. The `.junie` folder is committed so the setup is reproducible.

## The rest of the JetBrains story: a Kotlin balance lab
Junie is one JetBrains tool. The other is Kotlin, and the project uses it for something Junie cannot do from a terminal: an independent second implementation of the balance checks.

`npm run export:golden` writes 280 deterministic bot runs to `docs/balance-golden.json`. `tools/balancelab/BalanceLab.kt` (Kotlin 2.1, JVM 11, built with `kotlinc`, no third-party libraries) parses that file with its own JSON reader and re-asserts 14 invariants: run counts, score sanity, hit and stage ceilings, boss phases only in the last stage, one grade per cleared stage, the read/correct/wave ordering, median score rising with bot skill, the skilled-bot-beats-coach margin, and identical replays of the same seed. It prints PASS/FAIL per invariant and exits non-zero on drift.

Its first run failed, and the failure was useful: I had written the invariant as `correct <= reads`, but `reads` counts only early reads inside the grace window, so the true order is `reads <= correct <= waves`. The engine was right and the test was wrong. The check is now stated correctly in both the Kotlin lab and the docs. Last run: 14/14 pass, exit 0, medians 5,033 to 24,407 across seven bot skill levels.

What this does not claim: no IDE, no Qodana run yet, and Junie was not used for the Kotlin file. `docs/TOOLING.md` is the full, plain-language account.

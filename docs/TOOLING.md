# Tooling write-up (draft for the submission form)

This is the honest version of the "how it was built" answer. It names what was actually used, what each tool contributed, and what is deliberately not claimed.

## The build, in one paragraph
Hold the Line is a TypeScript, canvas-2D booth game with no runtime dependencies. The whole simulation (`src/sim`) is pure and deterministic: no `Math.random`, no DOM, no network, no timers of its own. That choice is what makes everything else testable: a run is a function of a seed, so the balance lab, the Ghost Coach, the attract-mode demo and the test suite all drive the same engine.

## Tools and what each one did

| Tool | Role | Evidence in the repo |
| --- | --- | --- |
| JetBrains Junie CLI (headless, Gemini-backed) | Bounded, verifiable edits only: the extra determinism test file and a draft of the Pages deploy workflow, both reviewed and corrected by hand | `.junie/guidelines.md`, `src/sim/extra.test.ts`, `AI_SHOWCASE.md` |
| TypeScript 5 (strict) | The whole game and simulation | `tsconfig.json`, `npx tsc --noEmit` in CI |
| Vite | Dev server and single-page build | `vite.config.ts`, `npm run build` |
| Vitest | 90 tests: determinism, scoring, strikes, parries, wave types, boss, missions, upgrades, balance, leaderboard, visitor runs, the lost-wave answer line, the boss story on the results screen, and the input routing that keeps a letter out of the mute shortcut | `src/**/*.test.ts` |
| GitHub Pages | Serves the built game at the public URL. The hosted-Actions deploy was dropped in `ddf7a3c`: the project token has no workflow scope, so the page is a built `gh-pages` branch pushed from the machine that builds it | `ddf7a3c`, `vite.config.ts` |
| Kotlin 2.1 / JVM 11 | Independent balance lab: re-reads the exported golden runs and re-asserts 14 invariants in a second language | `tools/balancelab/BalanceLab.kt`, `docs/balance-golden.json` |

## What Junie was good at, and where it was not
Junie is strong on small tasks with a hard success test: "write this test file, run vitest and tsc, report". It is weak on game feel, which needs a human or an agent looking at screenshots and iterating on numbers. The first attempt to have it write the simulation from a spec was dropped: the small model's output was not good enough for the core engine, and it once reported "all tests passed" before making a change. Every Junie result was re-verified by running the tests.

One more thing, because a write-up that only lists wins is worth less: the two Junie contributions above were made early. Later attempts to get the same CLI to do a fresh bounded task did not produce anything. It installs from npm and authenticates against a Google key, but on two models (`gemini-3.1-pro-preview`, `gemini-3-flash-preview`) it sat in "sending LLM request" for minutes without issuing a single tool call, twice, so there is no diff to show for it. That is the tool being unresponsive on the day, not a claim about its ceiling; the earlier runs did real work.

## Verification discipline
- The simulation is deterministic, so every test asserts exact behaviour rather than ranges where it matters.
- Balance is measured, not guessed: a bot with a skill knob plays 40 seeds at each of 7 skill levels (280 runs) and the medians are compared across skill levels: 5,033 at skill 0 rising to 21,362 at skill 1, with a coach bot at 0.25 in between.
- Session length is a test, not a hope: a full run must stay under 180 seconds.
- Every visual claim in the docs was checked by screenshotting the running build and reading the image, not by trusting the code.

## Two implementations, one truth
`npm run export:golden` writes 280 bot runs (7 skill levels x 40 seeds) to `docs/balance-golden.json`. The Kotlin lab in `tools/balancelab` parses that file with its own JSON reader and re-checks the invariants the TypeScript engine claims: hit and stage ceilings, boss phases only in the last stage, one grade per cleared stage, read/correct/wave ordering, median score rising with skill, and identical replays of the same seed. It prints a PASS/FAIL line per invariant and exits non-zero on drift. Last run: 14/14 pass, exit 0, against the golden regenerated for v3.17.

That lab already earned its place: its first run failed on an invariant I had written wrong (`correct <= reads`), which forced a check of what `reads` actually counts. It counts only early reads inside the grace window, so the true ordering is `reads <= correct <= waves`, and the engine was right. The failure was in the test, and it is now stated correctly in both files.

## Not claimed
- No JetBrains IDE (no Rider, no IntelliJ) was used: this was built headless.
- No Qodana or static-analysis run is claimed yet. If the repo is published, adding a Qodana check to CI is the plan, and this file will say when it has actually run.
- No asset was copied from another game: all art is drawn with canvas paths, all audio is synthesised with WebAudio oscillators and noise buffers.

## Next
- Wire the Kotlin lab into CI once the repo is public, so the cross-language check runs on every push.
- Add a Qodana (JetBrains static analysis) job at the same time, and only then list it here.

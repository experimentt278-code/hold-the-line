# Tooling write-up (draft for the submission form)

This is the honest version of the "how it was built" answer. It names what was actually used, what each tool contributed, and what is deliberately not claimed.

## The build, in one paragraph
Hold the Line is a TypeScript, canvas-2D booth game with no runtime dependencies. The whole simulation (`src/sim`) is pure and deterministic: no `Math.random`, no DOM, no network, no timers of its own. That choice is what makes everything else testable: a run is a function of a seed, so the balance lab, the Ghost Coach, the attract-mode demo and the test suite all drive the same engine.

## Tools and what each one did

| Tool | Role | Evidence in the repo |
| --- | --- | --- |
| JetBrains Junie CLI (headless, Gemini-backed) | Bounded, verifiable edits only: the extra determinism test file and a draft of the Pages deploy workflow, both reviewed and corrected by hand | `.junie/guidelines.md`, `AI_SHOWCASE.md`, commits `7d5fac1`, `0b4c5bd` |
| TypeScript 5 (strict) | The whole game and simulation | `tsconfig.json`, `npx tsc --noEmit` in CI |
| Vite | Dev server and single-page build | `vite.config.ts`, `npm run build` |
| Vitest | 58 tests: determinism, scoring, strikes, parries, wave types, boss, missions, upgrades, balance, leaderboard | `src/**/*.test.ts` |
| GitHub Actions | Test, build and deploy on every push | `.github/workflows/deploy.yml` |

## What Junie was good at, and where it was not
Junie is strong on small tasks with a hard success test: "write this test file, run vitest and tsc, report". It is weak on game feel, which needs a human or an agent looking at screenshots and iterating on numbers. The first attempt to have it write the simulation from a spec was dropped: the small model's output was not good enough for the core engine, and it once reported "all tests passed" before making a change. Every Junie result was re-verified by running the tests.

## Verification discipline
- The simulation is deterministic, so every test asserts exact behaviour rather than ranges where it matters.
- Balance is measured, not guessed: a bot with a skill knob plays 40 to 60 seeds per configuration and the median is compared across skill levels (a skilled bot must beat a coach bot, which must beat a guessing bot).
- Session length is a test, not a hope: a full run must stay under 180 seconds.
- Every visual claim in the docs was checked by screenshotting the running build and reading the image, not by trusting the code.

## Not claimed
- No JetBrains IDE (no Rider, no IntelliJ) was used: this was built headless.
- No Qodana or static-analysis run is claimed yet. If the repo is published, adding a Qodana check to CI is the plan, and this file will say when it has actually run.
- No asset was copied from another game: all art is drawn with canvas paths, all audio is synthesised with WebAudio oscillators and noise buffers.

## Next
A small Kotlin/JVM balance lab (Kotlin being JetBrains' language) that reads a golden run exported by the TypeScript engine and re-checks the scoring invariants independently. It is only worth adding if it runs and fails loudly on drift; otherwise the honest answer is that TypeScript plus Vitest is the whole toolchain.

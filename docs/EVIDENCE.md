# Verify this submission in about three minutes

Everything below runs offline after `npm ci`. Each line names a claim and the command or file that settles it, so a judge does not have to take any of it on trust.

| Claim | How to check it |
| --- | --- |
| It builds, types are strict, no runtime dependencies | `npm ci && npm run build` (`tsc --noEmit` runs first). `package.json` has no `dependencies`. |
| The test suite passes | `npm test` prints 87 passing tests in 13 files. |
| The simulation is deterministic | `npm test -- src/sim/extra.test.ts` replays the same seed twice and compares scores. No `Math.random` anywhere in `src/sim`: `grep -rn "Math.random" src/sim` returns nothing. |
| A full run stays under three minutes | `npm test -- src/sim/balance.test.ts` and `src/sim/stages.test.ts` assert the plan length and the session ceiling. |
| A visitor run is one stage and about 20 seconds | `npm test -- src/sim/visitor.test.ts`: it plays a visitor run out, asserts three waves, one grade, and a run under 40 seconds, and asserts the waves are the same prefix the full run uses on that seed. |
| The first wave is always fair | `npm test -- src/sim/onboarding.test.ts` checks 120 seeds: the first wave of a run is a push with no bait, no parry, no sidestep, no double smoke, a 9 s runway, the smoke 5.6 s before it lands, and pips that agree with the smoke. Later stage-1 waves still bring fakes, so the check cannot pass by making stage 1 trivial. |
| A lost wave tells you the answer | Lose a wave on the deployed page: the line above CORE HIT names the tell that was true (`SMOKE: LEFT`), the true tell is drawn again in its lane for two seconds (`THE TELL WAS HERE`), and the loadout and results screens total them (`BEATEN BY  SMOKE x2`, plus a one-line tip). `npm test -- src/sim/hints.test.ts` covers every wave type, including that a flanker is named by the lane it moved to. |
| The boss fight is reported back | Finish a run and reach the last stage: the right column names the boss (`BOSS · LAST STAND` / `BOSS · GAUNTLET`), the phases broken, and the phase that stopped you with what it asked for. `npm test -- src/sim/bossstory.test.ts` covers both bosses, all three counts, and a run that never reached it. |
| Balance is measured, not guessed | `npm run export:golden` writes 280 bot runs to `docs/balance-golden.json`; `tools/balancelab/BalanceLab.kt` re-reads that file in Kotlin and re-asserts 14 invariants with its own JSON reader (`kotlinc tools/balancelab/BalanceLab.kt -include-runtime -d lab.jar && java -jar lab.jar docs/balance-golden.json`). |
| No network, no accounts, no data collected | `grep -rn "fetch(\|XMLHttpRequest\|WebSocket" src` returns nothing; the only storage is `localStorage` for the local leaderboard. |
| The title screen reads from two metres | Open the deployed page: one name, one row of three verbs, one plate that says `PRESS ANY KEY OR TAP`, and nothing else competing with them. Shrink the page to a third of its size and all three still read. |
| The booth behaviour works | Open the deployed page with `?kiosk=1` (fullscreen, hidden cursor, auto-restart 30 s after results) and `?view=leaderboard` on a second screen. |
| The demo video is one continuous run | The video is recorded from `?demo=1&seed=...`, which plays the bot through the real HUD on a deterministic seed. Same seed, same run: `?seed=63`. |

## What is in the box

- `src/sim/`: the pure simulation (plan, waves, scoring, missions, upgrades, bot). No DOM, no timers, no network.
- `src/app/`: rendering, audio, leaderboard storage. `src/main.ts`: input, screens, booth modes.
- `docs/TOOLING.md`: which JetBrains tools were used and what each one actually did, including what was rejected.
- `docs/METHODOLOGY.md`: how balance and session length are measured rather than guessed.
- `AI_SHOWCASE.md`: the workflow story, including the two corrections that went back into Junie's work.

## Honest limits

- No JetBrains IDE was used to build this: it was written headless. The JetBrains tools used are Junie CLI and Kotlin.
- The Kotlin balance lab is not wired into CI: the repository token used for publishing has no workflow scope, so a workflow file cannot be pushed. It is a local command, and the last run is recorded in `docs/TOOLING.md`.
- The leaderboard is per-browser by design (a booth has one machine). There is no server, so there is no global ranking.

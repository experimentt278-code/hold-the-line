# Change list: missions, upgrades, stages, UI polish

All of this was built by the building agent (a general coding agent), not by Junie. Junie's two contributions are still the extra test file and the deploy workflow draft described in AI_SHOWCASE.md.

## Structure
- The run is now five stages of three waves instead of three heats of four. Stage names, taglines and difficulty settings live in one table in `src/sim/plan.ts`.
- Stage length 7.0 / 6.2 / 5.6 / 5.0 / 4.4 s, 1.1 s between waves, 8 s loadout between stages. A clean run is about 2 minutes 10 seconds, inside the three-minute booth target.
- Each stage adds one thing: pings fade out, fakes become guaranteed, waves speed up, and late stages score 1.1x, 1.2x, 1.5x.
- A stage banner announces each stage by name and tagline.

## Coins and upgrades
- Coins are earned in play: 1 per wave held, +1 per early read, +1 per clutch, +2 per stage cleared. They exist only inside the run.
- Between stages a loadout screen offers three upgrades, cheapest first, priced 3 to 8 coins. One purchase per stage. Keyboard 1/2/3, click a card, or Enter to skip; it times out after 8 seconds.
- Seven upgrades: Reinforced Core (+1 hit, max 2), Combo Shield (max 3), Clutch Grip (+0.35 s window, max 2), Read Window (read bonus if you arrive within 0.4 s of the smoke), Coin Magnet, Score Chip (+20% each), Med Kit.
- Everything is deterministic from the run seed: the same seed offers the same shelf and rolls the same missions.

## Missions
- Three per stage from a pool of six: land 2 early reads, land 2 clutches, hold 4 in a row, take no Core hits, hold every wave, win the first wave.
- Each pays 2 to 3 coins, and clearing all three pays a 3 coin bonus. Stage one never asks for a perfect stage.
- Progress shows as three chips across the top of the screen, and cleared missions are listed on the results screen.

## UI polish
- New top bar: stage number and name, a thin wave timer, and the wave counter.
- Coin counter with a diamond coin glyph in the top right.
- Mission chips with live progress and a tick when done.
- Loadout screen: cards with name, wrapped blurb, price, key badge, dimmed when unaffordable, mission recap on the left, timer bar along the bottom.
- Results screen: rank, score, stage reached, accuracy, reads, clutches, the upgrades you finished with, missions cleared, coach comparison.
- Attract screen names the loop (earn coins, buy upgrades, missions pay bonuses) and the stage count.
- Core hit cells now scale with the hit budget, so a Reinforced Core visibly shows four cells.

## Rules and constraints kept
- No network calls, no accounts, no data collected, no personal data. Coins and upgrades are in-run only; there is no payment or purchase surface anywhere.
- Booth behaviour kept: attract mode, kiosk reset, 30 s auto-restart after results, local leaderboard, offline, `?seed`, `?daily`, `?view=leaderboard`.
- Nothing public, nothing submitted.

## Tests
- 44 tests across 7 files, all passing: sim determinism and scoring, mission rolls and payouts, upgrade offers and caps, stage transitions and loadout, balance (skilled bot beats a guessing bot, coach in between), leaderboard storage.
- `npx tsc --noEmit` clean, `vite build` succeeds.

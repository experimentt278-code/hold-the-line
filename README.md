# Hold the Line

A booth arcade game: three lanes, one Core, about two minutes of reading fakes. Six stages ending in a three-phase boss, focus charges you spend on strikes, parries against armour, coins to spend on upgrades between stages, stage grades, missions that pay bonuses, and a two-player mode on one keyboard.

Built for the Cloud9 x JetBrains "Sky's The Limit" hackathon, Category 3 (Event Mini Game). It runs in any modern browser with no install, no account, no network call and no data collected. All names, art and sound are original and generated in code.

## Play

- Solo: tap or press any key on the attract screen.
- Two players on one screen: press **V** on the attract screen (P1 A/D, P2 arrows).
- Visitor run: press **Q** on the attract screen (or open `?mode=visitor`) for one stage, about twenty seconds. A passer-by gets a whole game; visitor scores keep their own board so they never mix with full runs.
- Controls: **A / D** or **arrow keys** (hold to slide), tap a lane on touch screens, or a gamepad stick or d-pad. **SPACE** strikes or parries. **P** or **Esc** pauses, **M** mutes.
- Between stages: **1 / 2 / 3** buys an upgrade, **Enter** skips. The screen moves on by itself after 6.5 seconds.
- Press **S** on the results screen to save a score card image.

### How to read a wave
| Tell | What it looks like | What it means |
| --- | --- | --- |
| Smoke puff | grey cloud with a dashed ring | the strongest tell: the real push is in that lane |
| Flash pop | white starburst | usually bait, a fake in another lane |
| Buy pips | 1 to 3 orange diamonds on top of a lane | heavy buy is likely real, light buy is usually a fake |
| Footsteps | white ripples that flicker | noise, can be a lure |
| Intel ping | green crosshair | an exact read, short window |
| Second smoke | two identical puffs | a split: the buy pips are the only truth, heavy pips are real |
| Sidestep arrow | violet chevrons and label | a flanker moves: strike it before it goes, or follow it |
| Hard flash, no smoke | one bright flash | a rush: 2.7 seconds, get there now |
| Plate ring | violet dashed ring and closing circle | armoured: holding works, a SPACE parry in the last half second pays more |

Every tell has a shape as well as a colour, so the game does not rely on colour alone.

The first wave of every run is a clean read: one honest smoke, no fake, nine seconds of runway, and the pips agree with the smoke. The first countdown names the three tells, so the first wave is never the first time a player hears the words.

Lose a wave and the game names the answer on screen for two seconds, and draws a ghost of the true tell back in its own lane (`THE TELL WAS HERE`), so a miss shows the thing that was missed (`SIDESTEP: RIGHT`, `PIPS: MID`), and the tally of what beat you shows on the between-stage screen and again at the end (`BEATEN BY  SIDESTEP x2`), with the tip for the top cause. A booth player gets one run, so the run has to teach while it punishes.

## Stages

Six stages, three waves each. The schedule is at most about two and a half minutes with every loadout played out (a test keeps it under three minutes for several seeds), and shorter in practice: a strike ends a wave before it lands, and the self-play bot's full run measures 91.7 s from page load to the results screen.

| Stage | Name | What changes |
| --- | --- | --- |
| 1 | FIRST BLOOD | straight pushes, intel pings are common |
| 2 | BAIT & SWITCH | fakes appear more often |
| 3 | DARK MAP | splits: two smokes, only the pips are true |
| 4 | BREACH | rushes and armoured pushes, parries matter |
| 5 | DOUBLE FEINT | flankers that sidestep, everything faster |
| 6 | LAST STAND | the boss: three phases, each harder than the last |

## Focus, strikes and parries

- **Focus** charges sit under the coin counter. Early reads, parries and stage clears bank them; FOCUS CELL upgrades raise the cap.
- **Strike (SPACE)** spends one charge: if the squad is in your lane at that moment the push is broken before it lands, worth 180 x combo x stage plus 2 coins. Miss and the charge is gone and the push still lands.
- **Parry (SPACE)** inside the last half second of an armoured push pays +120 base, +1 focus and +1 coin. Holding without a parry still counts.

## Run modifiers

One is rolled from the seed and named in the HUD: **CLEAR SKIES** (none), **FOG** (buy pips hidden; splits never appear under fog), **BLACKOUT** (no footstep ripples), **SURGE** (12% faster), **MIRROR** (fake flashes also fire in the real lane).

## Coins, upgrades and missions

- **Coins** are earned in play: 1 per wave held, +1 for an early read, +1 for a clutch, +2 for clearing a stage. They exist only inside a run. There is nothing to buy with real money and nothing to cash out.
- **Missions**: three per stage, rolled from the run seed (land reads, land clutches, hold four in a row, take no hits, hold every wave, win the first wave). Each pays 2 to 3 coins; clearing all three pays a 3 coin bonus.
- **Upgrades** are bought at the loadout screen between stages, one per stage from eleven: Reinforced Core (+1 hit), Combo Shield, Clutch Grip, Read Window, Coin Magnet, Score Chip, Med Kit, Focus Cell (+1 charge), Parry Plate (+0.18 s), Breach Round (+40% strike score), Read Antenna (reads bank 2 focus). Three are offered, cheapest first, and the shelf is deterministic from the seed.

## Scoring
Correct hold +100, early read +50, clutch rotation +40, parry +120, strike break +180, boss phase +400, boss kill +1500, combo multiplier up to x5, +250 for a clean stage, all multiplied by the stage score multiplier and any Score Chip. Every stage is graded S to C and grades pay coins. Three Core hits end the run (more with Reinforced Core). Ranks: Rookie, Scout, Analyst, Head Coach, Oracle (2800 / 6000 / 9500 / 14000). A built-in **Ghost Coach** (a bot on the same seed, upgrades included) plays beside you; beat its score for the "Beat the Coach" badge.

## Booth setup
- `?kiosk=1`: fullscreen on first tap, hidden cursor, no scrollbars, auto-restart 30 s after results.
- Attract mode loops a bot demo, including the loadout screen, and returns after idle.
- `?view=leaderboard`: a big second-screen leaderboard that syncs over BroadcastChannel, no server, no Wi-Fi. Two columns: full runs and visitor runs.
- `?mode=visitor`: start on a one-stage visitor run instead of the full six.
- `?seed=123` reproduces a run exactly; `?daily=1` uses the date as the seed.

## Development

```
npm ci
npm test        # vitest: 90 tests across sim, v3 mechanics, visitor runs, missions, upgrades, stages, balance, leaderboard, boss story, input routing
npm run build   # tsc --noEmit && vite build
npx vite preview
```

TypeScript strict, Vite, canvas 2D, no runtime dependencies. The simulation (`src/sim`) is pure and deterministic: no `Math.random`, no DOM, no network.

## Tooling

`docs/TOOLING.md` is the write-up of what was used to build this and what each tool contributed: TypeScript and Vite for the game, Vitest for the suite, JetBrains Junie for bounded edits that were reviewed and re-verified, Kotlin for an independent balance lab that re-reads the exported golden runs, and headless Chrome plus ffmpeg for the capture rig. `docs/METHODOLOGY.md` covers how balance and session length are measured rather than guessed.

## License

MIT, see [LICENSE](LICENSE). All names, art and sound are original and generated in code.

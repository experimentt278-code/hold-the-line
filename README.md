# Hold the Line

A booth arcade game: three lanes, one Core, ninety seconds of reading fakes. Five stages, coins to spend on upgrades between stages, missions that pay bonuses, and a two-player mode on one keyboard.

Built for the Cloud9 x JetBrains "Sky's The Limit" hackathon, Category 3 (Event Mini Game). It runs in any modern browser with no install, no account, no network call and no data collected. All names, art and sound are original and generated in code.

## Play

- Solo: tap or press any key on the attract screen.
- Two players on one screen: press **V** on the attract screen (P1 A/D, P2 arrows).
- Controls: **A / D** or **arrow keys** (hold to slide), tap a lane on touch screens, or a gamepad stick or d-pad. **P** or **Esc** pauses, **M** mutes.
- Between stages: **1 / 2 / 3** buys an upgrade, **Enter** skips. The screen moves on by itself after 8 seconds.
- Press **S** on the results screen to save a score card image.

### How to read a wave
| Tell | What it looks like | What it means |
| --- | --- | --- |
| Smoke puff | grey cloud with a dashed ring | the strongest tell: the real push is in that lane |
| Flash pop | white starburst | usually bait, a fake in another lane |
| Buy pips | 1 to 3 orange diamonds on top of a lane | heavy buy is likely real, light buy is usually a fake |
| Footsteps | white ripples that flicker | noise, can be a lure |
| Intel ping | green crosshair | an exact read, short window |

Every tell has a shape as well as a colour, so the game does not rely on colour alone.

## Stages

Five stages, three waves each. A clean run is about two minutes ten; most runs end earlier.

| Stage | Name | What changes |
| --- | --- | --- |
| 1 | FIRST BLOOD | straight pushes, intel pings are common |
| 2 | BAIT & SWITCH | fakes appear more often |
| 3 | DARK MAP | pings almost gone, read the buy pips |
| 4 | DOUBLE FEINT | every wave has a bait, waves are faster |
| 5 | FINAL STAND | fastest pushes, scores count 1.5x |

## Coins, upgrades and missions

- **Coins** are earned in play: 1 per wave held, +1 for an early read, +1 for a clutch, +2 for clearing a stage. They exist only inside a run. There is nothing to buy with real money and nothing to cash out.
- **Missions**: three per stage, rolled from the run seed (land reads, land clutches, hold four in a row, take no hits, hold every wave, win the first wave). Each pays 2 to 3 coins; clearing all three pays a 3 coin bonus.
- **Upgrades** are bought at the loadout screen between stages, one per stage: Reinforced Core (+1 hit), Combo Shield, Clutch Grip, Read Window, Coin Magnet, Score Chip, Med Kit. Three are offered, cheapest first, and the shelf is deterministic from the seed.

## Scoring
Correct hold +100, early read +50, clutch rotation +40, combo multiplier up to x5, +250 for a clean stage, all multiplied by the stage score multiplier and any Score Chip. Three Core hits end the run (more with Reinforced Core). Ranks: Rookie, Scout, Analyst, Head Coach, Oracle. A built-in **Ghost Coach** (a bot on the same seed, upgrades included) plays beside you; beat its score for the "Beat the Coach" badge.

## Booth setup
- `?kiosk=1`: fullscreen on first tap, hidden cursor, no scrollbars, auto-restart 30 s after results.
- Attract mode loops a bot demo, including the loadout screen, and returns after idle.
- `?view=leaderboard`: a big second-screen leaderboard that syncs over BroadcastChannel, no server, no Wi-Fi.
- `?seed=123` reproduces a run exactly; `?daily=1` uses the date as the seed.

## Development

```
npm ci
npm test        # vitest: sim, missions, upgrades, stages, balance, leaderboard
npm run build   # tsc --noEmit && vite build
npx vite preview
```

TypeScript strict, Vite, canvas 2D, no runtime dependencies. The simulation (`src/sim`) is pure and deterministic: no `Math.random`, no DOM, no network.

# Hold the Line

A 90-second real-time arcade game for an esports booth. Three lanes lead to your Core. The attackers fake, you read the tells, and you hold the right lane when the push lands.

Built for the Cloud9 x JetBrains "Sky's The Limit" hackathon, Category 3 (Event Mini Game). It runs in any modern browser with no install, no account and no data collected. All names, art and sound are original and generated in code.

## Play

- Solo: tap or press any key on the attract screen.
- Two players on one screen: press **V** on the attract screen.
- Controls: **A / D** or **arrow keys** (hold to slide), tap a lane on touch screens, or use a gamepad stick or d-pad. **P** or **Esc** pauses, **M** mutes.
- Press **S** on the results screen to save a score card image.

### How to read a wave
| Tell | What it looks like | What it means |
| --- | --- | --- |
| Smoke puff | grey cloud with a dashed ring | the strongest tell: the real push is in that lane |
| Flash pop | white starburst | usually bait, a fake in another lane |
| Buy pips | 1 to 3 orange diamonds on top of a lane | heavy buy is likely real, light buy is likely a fake |
| Footsteps | white ripples that flicker | noise, can be a lure |
| Intel ping | green crosshair | an exact read, short window |

Every tell has a shape as well as a colour, so the game does not rely on colour alone.

### Scoring
Correct hold +100, early read (already in the lane at the smoke puff) +50, clutch rotation in the last 0.6 s +40, combo multiplier up to x5, +250 for a perfect heat. Three Core hits end the run. Ranks: Rookie, Scout, Analyst, Head Coach, Oracle. A built-in **Ghost Coach** (a simple bot on the same seed) plays beside you. Beat its score for the "Beat the Coach" badge.

## Booth setup
- `?kiosk=1`: fullscreen on first tap, hidden cursor, no scrollbars, auto-restart 30 s after results.
- Attract mode loops a bot demo and returns after idle.
- `?view=leaderboard`: a big-screen live leaderboard. Open it in a second window on the same browser. It updates through BroadcastChannel and localStorage, no server.
- `?seed=123` reproduces a run exactly. `?daily=1` uses one seed per day.
- The leaderboard keeps the top 10 with 3-letter initials only.

## Run it
```
npm install
npm run dev      # local dev server
npm test         # unit tests (simulation, scoring, determinism, leaderboard)
npm run build    # type-check and build to dist/
```

## How it is built
TypeScript (strict), Vite, canvas 2D. The simulation in `src/sim` is pure and deterministic (seeded RNG, no `Math.random`), separate from rendering and input in `src/app` and `src/main.ts`. See [docs/METHODOLOGY.md](docs/METHODOLOGY.md) and [AI_SHOWCASE.md](AI_SHOWCASE.md).

## License
MIT, see [LICENSE](LICENSE).

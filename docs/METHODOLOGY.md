# Methodology

## Design goal
A booth game must be understood in five seconds, be fair, and be fun to watch from behind the player. The core skill is information reading under time pressure, the same skill a coach or analyst uses in a tactical shooter, without using any real game's maps, names or art.

## Deterministic simulation
`src/sim` holds the whole game as pure functions and classes:
- `rng.ts`: seeded RNG (no `Math.random`).
- `plan.ts`: builds a run from a seed: 3 heats of 4 waves. Each wave has a real lane, an optional bait lane, a smoke time, a bait flash time, an optional exact ping and per-lane buy pips. Difficulty ramps per heat: shorter waves, more bait, fewer pings.
- `game.ts`: fixed-step state machine (countdown, wave, rest, over) with scoring, combo, clutch, read bonus and Core hits.
- `bot.ts`: a reading bot with a skill knob. It drives the attract-mode demo, the Ghost Coach and the balance tests.

The same seed always gives the same plan and the same result for the same inputs. That is what makes `?seed=` demos and the unit tests reliable.

## Balance
The bot was run across 280 seeded runs (7 skill levels x 40 seeds) by `npm run export:golden`, plus `src/sim/balance.test.ts`, which keeps the ordering guessing < coach < skilled. Medians run from 5,033 at skill 0 to 21,362 at skill 1, so a perfect run scores roughly four times a guessing run. Rank cut-offs sit at 2,800 / 6,000 / 9,500 / 14,000, which is inside that measured spread rather than above it. The Ghost Coach plays at skill 0.25, so a good human can beat it. These numbers come from simulation, not from human playtests. Human playtesting is still needed, and the thresholds are easy to change in `rankFor`.

## Booth and accessibility choices
- 1280x720 logical canvas scaled to fit, large type, high contrast.
- Shape plus colour for every signal (lane shapes, pip diamonds, smoke ring, flash star, ping crosshair).
- Synthesised WebAudio only, mute key, pause key.
- No network calls, no analytics, no accounts. The only stored data is the local top-10 list with 3-letter initials.

## Testing
Vitest covers determinism, scoring, combo, rank thresholds, plan shape for many seeds, and the leaderboard. Rendering was checked by loading the production build in headless Chrome and inspecting screenshots.

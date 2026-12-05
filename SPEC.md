# Hold the Line: product spec

A booth arcade mini game for an esports event (Cloud9 x JetBrains hackathon, Category 3, Event Mini Game). Runs in any modern browser, no install, no accounts, no data collected, no network. All names, art and sound are original. No third-party trademarks or game assets.

## Core idea
Top-down, stylised tactical map with THREE lanes (Left, Mid, Right) leading to a central objective ("the Core"). The player controls ONE defender token and must be in the right lane when the attackers commit. Attackers play fakes: a squad shows early in one lane, then the real push comes elsewhere. The player reads TELLS and moves in real time:
- Footstep ripples that flicker in a lane (noise, can be fake)
- Utility flashes (smoke puffs, flash pops) that precede a real push
- A buy indicator per squad (light buy = likely fake or eco, heavy buy = likely real)
- A shrinking "intel bar" (a short window where an enemy ping is exact)

Holding the correct lane when the push lands scores. Being late or wrong costs a "Core hit" (3 Core hits end the run early, more with the Reinforced Core upgrade).

## Run structure
Five stages of three waves. Stage durations 7.0 / 6.2 / 5.6 / 5.0 / 4.4 seconds, 1.1 s rest between waves, an 8 s loadout between stages. A clean run is about 2 minutes 10 seconds, inside the three-minute booth target; most runs end earlier.

Stage escalation (the difficulty curve is the stage table in `src/sim/plan.ts`):
1. FIRST BLOOD: bait 35%, intel ping 90%, score x1.0
2. BAIT & SWITCH: bait 80%, ping 60%, x1.0
3. DARK MAP: bait 95%, ping 12%, x1.1
4. DOUBLE FEINT: bait 100%, no ping, x1.2
5. FINAL STAND: bait 100%, no ping, fastest, x1.5

- Movement: hold left/right (or A/D, or touch zones, or gamepad stick/d-pad) to slide the token between lane positions with snappy easing. Lane commit is by position, so rotation takes time and costs risk: this is the skill.
- Scoring: correct hold +100, early read +50, clutch rotation in the last 0.6 s +40, combo multiplier up to x5, clean stage +250, multiplied by the stage multiplier and Score Chip upgrades.
- Core hits: wrong lane when a push lands. 3 hits (base) = run over.
- End screen: score, rank title (Rookie, Scout, Analyst, Head Coach, Oracle), stage reached, accuracy, reads, clutches, upgrades taken, missions cleared, top 10 local leaderboard with 3-letter arcade initials only (no personal data), "Play again" focused.
- Ghost Coach: a stored best run (seed-based, upgrades included) that appears as a faint second token. Beat the ghost's score for a "Beat the Coach" badge.

## Coins, missions, upgrades
- Coins: 1 per held wave, +1 per early read, +1 per clutch, +2 per stage cleared, plus mission payouts. Per run only; nothing is bought with money, nothing cashes out, no wallet, no payment surface anywhere.
- Missions: three per stage rolled deterministically from the run seed out of six (reads, clutches, combo 4, no hits, perfect stage, first wave). Each pays 2 to 3 coins, all three pay +3.
- Upgrades: one purchase per loadout, three offers per stage, deterministic shelf, priced 3 to 8 coins, capped levels except Med Kit. Effects are sim-side and tested.

## Modes
1. Solo run (priority 1).
2. Versus (priority 2): two players on one screen, same seed, split inputs (P1 A/D, P2 arrows or gamepads), each with their own token and Core. Higher score wins. No loadout in versus.
3. Booth view: ?view=leaderboard shows a big-screen live leaderboard, syncing from the play screen via BroadcastChannel/localStorage. No server.

## Booth features (first-class)
- Attract mode: looping demo (bot plays, including buying upgrades), big "Tap or press any key to play", resets to attract after idle.
- Kiosk mode via ?kiosk=1: fullscreen, hidden cursor, no scrollbars, no selection, auto-restart after results (30 s).
- Big-screen readable: 1280x720 logical canvas scaled to fit, large type, high contrast, colour-blind safe (distinct shapes and patterns plus colour, never colour alone).
- Synthesised WebAudio sound (no external audio), mute toggle (M), pause (P / Esc).
- Deterministic seeds: ?seed=123 reproduces a run (for demo video and tests). Daily seed option.
- Achievement card: results screen can render a card to a PNG (canvas), no network.

## Visual and game feel
Deep navy and cyan "sky" theme, warm orange for attackers, soft cloud parallax, crisp vector shapes, glow, easing, particles, screen shake on a Core hit, combo flare, confetti on a stage clear, juicy tick sounds. Smooth 60 fps. Stage banner at every stage change. Mission chips across the top. Coin counter in the HUD.

## Tech
TypeScript (strict), Vite, HTML canvas 2D (no heavy framework). Pure deterministic simulation module (seeded RNG, no Math.random in sim), separate from rendering and input. Vitest unit tests for sim, missions, upgrades, stages, scoring, determinism and leaderboard. GitHub Actions workflow to build and deploy to GitHub Pages. MIT license.

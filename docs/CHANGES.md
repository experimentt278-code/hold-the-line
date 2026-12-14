# v3.17.5: the Junie workflow is inspectable again

- `AI_SHOWCASE.md` and the submission both say Junie produced the Pages workflow draft. That file was deleted in `ddf7a3c` when the token could not push workflows, which left the claim resting on prose. The committed version now sits at `docs/junie/deploy-workflow.yml` with a header naming what it is, what I corrected in it, and why it is not live.

# v3.17.4: the test count follows the tests

- The suite is 90 tests in 14 files since v3.17.3, so `docs/EVIDENCE.md` and `docs/TOOLING.md` now say 90 and name the input routing among what is covered. The submission page carries the same figure and is being corrected to match.

# v3.17.3: a player called MOE is recorded as MOE

- Found while proving the booth reset end to end: a visitor run ended, I typed M, O, E and pressed Enter, and the board saved `OEA`. The mute shortcut is global and runs before the screen-specific key handling, so the first M was eaten by the mute toggle and the initials shifted left, with the padder filling the third slot.
- The fix is one shared predicate, `enteringInitials()`, used by both the key handler and the results screen so they cannot disagree about when the game is in text entry, plus `isMuteShortcut(key, entering)` in `src/app/input.ts`. The rule is tested, so reordering the handler cannot quietly bring the bug back.
- Why it mattered: at a booth the board is the record of who played. A wrong name is a wrong record, and the player whose initials start with M is exactly the one who would notice. 87 tests became 90.
- The rest of the reset is sound and now proven: run ends, initials typed, board saves, the next key starts a fresh run at score zero with an empty kit and fresh missions.

# v3.17.2: a run is about two minutes, on screen and on the page

- The attract screen still said "6 stages, a boss, about two and a half minutes" while the submission page said two. Two figures for the same thing on two public surfaces, and the screen was the wrong one: two and a half minutes is the plan's ceiling with every loadout played out (145.6 s), not what a run takes.
- Measured rather than reasoned: the simulation prints a game clock of 89.6 s for the demo seed's full run, and across 300 seeds the bot medians 77.3 s at skill 1 (max 96.1) and 74.3 s at skill 0. The attract caption, `docs/BOOTH.md` and the README now say about two minutes.
- `docs/DEMO-SCRIPT.md` is deleted as a plan and replaced with a pointer to `docs/DEMO-SHOTLIST.md`. Two scripts with two sets of timecodes was a trap; the shot list is the one written against the current build.

# v3.17.1: the submission page's numbers, measured rather than inferred

- An accuracy pass on the project description, done properly: every figure checked against the build instead of against the previous version of the page.
- `70 tests` became `87 tests over the simulation`. `about eighty seconds` for the bot's run became `about two minutes`: a demo run of seed 63 measured 119.6 s end to end from page load to the results screen. A run for a person stays `about two and a half minutes`, which is the plan's own length with every loadout played out (145.6 s), and the page's old `about two minutes` was short. The visitor run went from `twenty five seconds` to `twenty seconds`: measured 18 s of play after the page settles.
- The first pass at this got two of those wrong in the other direction, because I reasoned from the plan instead of watching the clock: I claimed the eighty-second figure was stale by computing 119.6 s, then "confirmed" it with a polling loop that reported a false positive at 92 s. The real measurement is a promise inside the page that resolves when the run ends, and it says 119.6 s. The same method says the visitor run is 18 s, not the thirty seconds the first pass wrote. Both corrected here, and the page re-verified signed out.

# v3.17: the first wave makes you move

- A first-timer starts in MID, and 104 of 300 seeds opened with the first wave landing in MID: they won the first wave by standing still and learned nothing about the only verb the game has. The first wave now never lands in MID, so the first win is earned by moving.
- The fix is one line in the first-wave override in `buildPlan`, and it is deterministic per seed. `src/sim/onboarding.test.ts` asserts it across 120 seeds alongside the rest of the first-wave promises.
- It is a bigger change than it looks: the first wave's truth feeds the next wave's lane choice, so the 35% of seeds that used to open in MID get a different plan after that. The balance golden was regenerated and the Kotlin lab re-run against it: 14/14 invariants pass, medians 5,033 at skill 0 to 21,455 at skill 1, still monotonic.

# v3.16.4: the board only holds human scores

- A demo run used to file its own score under `BOT`, so a recorded run left a board that read like five invented players at the same number. A judge looking at that has good reason to doubt every other number on the page. Demo runs now never touch the leaderboard: `saveScore` is not called from `finishRun` for them at all.
- With an empty board the results screen printed `BOOTH BEST 0`, which reads as a broken number. The block is now drawn only when there is a record to show; the coach line carries the target until someone beats it.
- Checked on a true 16:9 viewport (1280x720) with storage cleared first, which is the shape the video and the screenshots use.

# v3.16: the boss fight tells its own story on the results screen

- A run that reached the last stage now reports the boss in the right column: which of the two bosses the seed rolled (`BOSS · LAST STAND` or `BOSS · GAUNTLET`), how far it got (`ALL THREE PHASES BROKEN`, `BROKE 2 OF 3`, `NO PHASES BROKEN`), and, when it fell short, the phase that stopped it and what that phase asked for (`PHASE 3 WAS TWO SMOKES AND ARMOUR`). A run that died before the last stage shows nothing.
- The phase names come from the same place the plan does: LAST STAND is a push, two smokes, a sidestep; THE GAUNTLET is a rush with almost no warning, an early sidestep, then two smokes behind armour. So the line a player reads is the thing that actually beat them.
- `bossStory` in `src/sim/bossstory.ts` is pure and tested in `src/sim/bossstory.test.ts` (6 tests): no boss before the last stage, both boss names, all three counts, the clamp, and a check that the name matches what `buildPlan` rolled for four seeds.
- Two cleanups that came from looking at the screen rather than the code: the `· BOSS BROKEN` suffix came off the grades line, since the boss block now says it better and the screen was claiming it three times; and the left-hand score list on a visitor run was showing the full-run board, because `drawMiniBoard` read `board` instead of the board the run files to.

# v3.15: the title screen rebuilt for the two-metre test

- The attract screen was nine lines of text at eight sizes, and the two loudest were the game's name and the instruction, which left a passer-by nothing to land on. It is now three tiers: the name, then one row of three verbs (READ / MOVE / STRIKE) with a short line each, then one plate that says `PRESS ANY KEY OR TAP` and is the only thing on the screen shaped like a button.
- Cut from the screen: the all-caps `EARN COINS · BUY UPGRADES · PARRY THE ARMOUR · STRIKE BEFORE IT LANDS` line and the `SMOKE / PIPS / RIPPLES` legend. Both still exist where they are needed: the tell legend on the first countdown of a run, the upgrade loop on the loadout screen.
- The live game behind the title no longer draws its teaching captions through the overlay. They were landing on the tagline (`RIPPLES = noise, not the truth` straight across it), so the ambience layer is now the lanes and the tokens only.
- The score board moved out of the title's way: it was drawn at the top right, where a run of real scores ran into the last word of the name. It is now the top three, lower right, next to the call to action, so the target and the button are one glance. A browser with no scores shows nothing rather than an invented target.
- Verified on the deployed page at 1280x720 and shrunk to 34% as a stand-in for distance: the name, the three verbs and the plate all still read; only the two-player line does not, which is what it is for.

# v3.14: a lost wave replays the tell that was true

- Losing a wave now draws the true tell again, in its own lane, for two seconds, dimmed: the smoke puff and its dashed ring, the three pips on a split, chevrons on a sidestep, the flash on a rush, the plate ring on a boss, labelled "THE TELL WAS HERE". The answer line names it, the replay shows it. A player who never noticed the puff now sees where it was, in the lane it was in.
- The replay lives on `Fx` (`replayAge`, `replayLane`, `replayKind`), set from the same `missHint` the answer line and the tally use, so all three always agree.
- Not covered by a test: the drawing is visual. `src/sim/hints.test.ts` covers which tell and which lane the replay is asked for; the pixels were checked on the live build.

# v3.13.2: a phone in portrait gets told to turn, not a strip of game

- On a real 390x844 phone viewport the game rendered as a 390x219 strip between two black bands: the canvas keeps its 16:9 ratio, so a tall phone cannot fill it. Judges do open these on phones, and a strip reads as a broken page.
- `index.html` now carries a portrait overlay: a phone glyph turned sideways, "TURN YOUR PHONE SIDEWAYS", one line of why, and a "PLAY IN A TALL WINDOW ANYWAY" button so nobody is locked out if they cannot rotate. `main.ts` toggles it from the viewport ratio on load, resize and orientation change.
- Landscape and the booth kiosk are unchanged: the overlay only shows when the window is taller than it is wide.

# v3.13.1: the first screen was a collision, fixed

- The countdown number was drawn on top of the stage title, so "STAGE 1 FIRST BLOOD" was unreadable at the moment a player first looks at the screen. The plate is now four stacked lines, each with its own space: stage title, one guidance line, the tells legend on the first wave of a run, then the countdown number. Checked at desktop size and at a 390 px wide phone embed.
- Two guidance texts shared the same spot: the stage tagline in the banner and the countdown line under it. The banner plate now carries the stage name alone, and the countdown carries one guidance line. Stage taglines still appear on the between-stage screen, where they are read just before the stage they describe.
- The tells legend stays, on its own line under the guidance line.

# v3.13: the first ten seconds

- The first wave of every run is now a clean read: a plain push, no bait lane, no parry, no sidestep, no double smoke, a nine second runway instead of seven, the smoke at 3.4 s so there is 5.6 s to act, and the buy pips on the true lane. Before this, roughly a third of seeds opened with a fake in another lane, which is a cruel first impression for someone who has never played.
- The first countdown of a run names the three tells under the tagline: `SMOKE = real lane · PIPS = how heavy · RIPPLES = noise`. The in-wave captions then repeat each one the first time it appears, so the words arrive before the trick does.
- Later stage-1 waves keep their fakes, so the stage still teaches by stage two. The balance golden was regenerated: medians 5,033 (skill 0) to 21,362 (skill 1), rank cut-offs still inside that spread.
- 2 new tests in `src/sim/onboarding.test.ts` (81 in 12 files): 120 seeds asserting the first wave is clean and fair, and a guard that later stage-1 waves still carry bait.

# v3.12: the coaching line reaches the loadout screen and the results screen

- The tally of what beat you now shows on the between-stage loadout screen, bottom left, where a player is already stopped and choosing an upgrade: `BEATEN BY  SMOKE x2`. That pause is the one moment mid-run where the lesson can change the next stage. First placement was top right and it ran into the stage headline, so it moved after looking at it on the live build.
- The results screen gained the tip for the top cause under the tally: `TIP: FOLLOW THE VIOLET CHEVRONS`, `TIP: TWO SMOKES: COUNT THE PIPS`, and so on. Same words every run, so a booth player reads the rule once and applies it on the second run.
- `hintTip` in `src/sim/hints.ts` picks the tip for the tell that beat the run most often, with a test for the empty case (a clean run shows no line at all).
- 79 tests in 11 files.

# v3.11: a lost wave names the answer, and the results screen adds it up

- A lost wave now prints the tell that was true, above the CORE HIT line, for two seconds: `SMOKE: MID`, `PIPS: LEFT`, `SIDESTEP: RIGHT`, `RUSH: MID`, `BOSS: LEFT`. A booth player gets one run, so a loss has to teach something; before this, the screen only said CORE HIT.
- The results screen adds them up: `BEATEN BY  SIDESTEP x2  ·  SMOKE x1`, biggest cause first, at most two named. That is the line that tells a player what to change on the next run.
- `src/sim/hints.ts` decides which tell carried the truth, as a pure function: a boss phase and a rush override the ordinary tells, a split with two smokes is settled by the pips, and a flanker is named by the lane it moved to, not the lane it started in.
- 8 new tests in `src/sim/hints.test.ts` (78 in 11 files): one per wave type, a sweep over a real plan asserting every wave maps to a lane and a tell and that the plan actually contains smoke, pips, sidestep and boss waves, and the summary ordering and truncation.
- `docs/EVIDENCE.md` had drifted to 70 tests in 10 files; corrected, with a new row for how to check this feature.

# v3.10.2: docs say what is measured, and what the tools actually did

- `docs/METHODOLOGY.md` carried balance numbers from an older engine: 200 seeds, medians ~1,750/6,300/7,300, rank cut-offs 1,500/3,000/4,500/6,000, coach at skill 0.4. The current golden file and code say otherwise: 280 runs (7 skills x 40 seeds), medians 4,847 to 21,362, cut-offs 2,800/6,000/9,500/14,000, coach at 0.25. The page now states the measured numbers.
- `docs/TOOLING.md`: the GitHub Actions row was stale (that deploy was dropped in `ddf7a3c`); it now describes the `gh-pages` branch that actually serves the page. The Junie row cites the files it produced instead of the initial commit. Balance bullet says 40 seeds per skill level, with the real medians.
- `AI_SHOWCASE.md`: medians corrected to the regenerated golden, the dropped deploy draft is labelled as history, and a failed late CLI attempt is recorded plainly.
- README: the bot's perfect run is "about eighty seconds" (measured 75-84 s across five seeds), matching the submission page.

# v3.10: visitor run, booth-best line, two-column board

- `GameOptions.stageCount`: a run can play a prefix of the plan, so a visitor run is stage 1 only (three waves, about 25 s) and a full run is unchanged. The visitor waves are the same prefix the seed already produces, so the same seed still replays identically.
- **Q** on the attract screen, or `?mode=visitor`, starts a visitor run. Visitor scores file to their own leaderboard key, so a twenty five second run never mixes with a two and a half minute run.
- Results screen now shows the booth best and how far the next rank is (`nextRankFor`). This is the one-more-run hook: a player can see exactly what beating the machine takes.
- `?view=leaderboard` shows two columns, full runs and visitor runs.
- `rankFor` and `nextRankFor` read one ladder table, so the rank and the next-rank line cannot drift apart.
- New `docs/BOOTH.md` (the run sheet for whoever works the stand) and `docs/EVIDENCE.md` (how to check every claim in about three minutes).
- 70 tests in 10 files, 7 of them new: visitor run shape, prefix equality with the full run, run length under 40 s, stage-count clamping, rank ladder consistency, and the separate visitor board. `tsc --noEmit` clean, `vite build` clean.

## v3.9 - the attract screen teaches the tells

- The attract screen now names the three tells a first-time player will meet in wave one: smoke is the
  real lane, pips are how heavy the buy is, ripples are noise. A judge can read it in the four seconds
  before they press a key, instead of learning it by losing.
- "TAP OR PRESS ANY KEY TO PLAY" was drawn in orange at 60% alpha, which read as brown on the dark
  background. It is white now, never below 84% alpha, and it is the brightest thing on the screen
  after the title.
- The HUD said COACH with no explanation. The hint line now says "COACH is the bot to beat".

## v3.8 - the tells name themselves

- Every tell is now named in-game the first time it appears in a run: smoke, buy pips, footstep
  ripples, a rush, an armoured plate. One line at a time, held for about three seconds, in the lane
  the tell is in. The strongest tell goes first, so the noise never teaches before the signal.
- A newcomer learns the vocabulary inside the first wave instead of from the README, and a returning
  player sees each line once per run and then never again. Purely visual: the simulation is untouched,
  so the 63 tests and the balance invariants are unchanged.

## v3.7 - run modifiers are real, and a clean demo seed

- FOG now actually hides the buy pips and BLACKOUT actually removes the footstep ripples. Both were
  named in the HUD with nothing behind them: a judge could roll FOG and still see every pip.
- README said the between-stage screen moves on after 8 seconds; the timer is 6.5.
- The demo video is re-shot on seed 63 (CLEAR SKIES) so the tells the narration names are all visible,
  with captions positioned so they never cover the core or the scorecard.

## v3.6: the demo ends on the scorecard, with a voice-over

- Demo mode now holds on the results screen instead of looping back to the attract screen. The page
  still sets `data-run-ended`, and `tools/record-demo.mjs` takes `TAIL=<seconds>` so a take records the
  scorecard after the last wave. The recorder also writes a `marks` list (phase and stage with a
  timestamp every 400 ms), which is what the narration and captions are timed against.
- A demo run files its own score on the local board under the initials `BOT`. It is the bot's run, so
  the scorecard shows a working leaderboard without inventing a human player, and the initials prompt
  is skipped in demo mode.
- Demo mode plays the first between-stage loadout at the real 6.5 s timer so the grade, the coins and
  the upgrade shelf stay on screen long enough to read. Every other stage keeps the bot's pace.
- Fixed a layout bug on the results screen: the last three mission lines printed on top of the PLAY
  AGAIN line. The mission block now sits above it with its own band.
- Final demo: one continuous 94.7 s run at 1280x720, the game's own audio under a generated voice-over,
  captions burned from `docs/demo-captions.ass` and timed to each spoken line. Every claim in the
  captions is visible in the frame at that moment.


- The recorder now stops when the page says the run ended instead of at a guessed second. The page
  publishes `data-game` (the simulation phase) and `data-run-ended` (set the moment a demo run
  finishes), and `tools/record-demo.mjs` polls them. Frames are also written out as they are captured,
  so a killed run still has its timings.
- What that exposed: the self-play bot finishes a full six-stage run in about 78 seconds, so the
  "restart" I had been seeing mid-video was the run completing and the attract loop starting again,
  not the bot dying. Correcting an earlier note: the loadout-timer change was right on its own (the bot
  should meet the same timer a player does) but it was not the cause of the restart.
- Captions: `docs/demo-captions.ass` holds the burned-in caption track, one line per stage, timed
  against the recorded run and checked in frame at each stage.
- Result: a single continuous 78-second run, stages 1 to 6 in order, the game's own audio, captions at
  the bottom clear of the HUD. 63 tests pass, `tsc` clean, `vite build` clean.

## v3.4: the demo bot plays a full game

- Demo mode now uses the real between-stage loadout timer instead of the attract screen's 0.8 seconds.
  The short timer left the bot no time to buy upgrades, so its run drifted from the simulated one and
  ended early; with the real timer the recorded run matches `simulateBotRun` and plays the whole game.
- Recorded a 98-second draft from one seeded run: stages 1 to 6 with the game's own audio, a labelled
  cut to the last stand, 1280x720, nothing cropped.

## v3.3: readable popups, and a demo that can start anywhere

- Popups now avoid each other. A boss phase can fire a parry, a strike and a stage clear in the same
  second, and three 34px lines on one band were unreadable: each popup is measured and nudged up until
  it clears the ones already drawn, so the newest line always stays legible.
- `?stage=N` (demo mode only) starts the self-play run at a later stage by letting the bot play the
  earlier stages at full speed first. Deterministic, so a late stage can be re-recorded exactly, and
  the booth demo can be pointed at the boss for a visitor who wants to see it. The skipped stages'
  clear banners are dropped, so the jump opens on a clean board.
- Verified on real captures at 1280x720: LAST STAND 3/3 with two segments broken, and GAUNTLET 2/3
  mid-sidestep, both uncropped with a clean HUD. 63 tests pass, `tsc` clean, `vite build` clean.

## v3.2: a second boss pattern

- The boss is no longer one fixed sequence. `bossFor(seed)` rolls one of two patterns per run, so a
  second run does not meet the same last stand, and the boss bar names the one you are fighting.
- LAST STAND (unchanged): a fast push, then double smoke, then a sidestep in the last phase.
- THE GAUNTLET (new): phase 1 is a rush with almost no warning (the smoke lands at 62% of the wave),
  phase 2 sidesteps early (45% of the wave) so a strike has to be spent sooner, and phase 3 is an
  armoured double smoke that wants a parry.
- Both patterns keep the rules that make the boss readable: a smoke tell inside every phase, a real
  lane with at least one pip, and a fixed deterministic plan per seed.
- Five new tests in `src/sim/boss.test.ts`: both patterns appear across seeds and are deterministic,
  the plan and the pattern agree, each pattern's phase order holds, and every boss phase keeps a
  readable smoke tell. 63 tests pass in 9 files, `tsc --noEmit` clean, `vite build` clean.

# Change list v3: deeper run, a boss, strikes, parries, grades, run modifiers

Built by the building agent. Junie's two earlier contributions are unchanged (the extra test file and the deploy workflow draft).

## Why this round
Mo's note was that the game was too simple: a two-key reaction loop. So this round adds decision depth on three axes (what to spend, when to commit, what to read), a real ending, and a reason to replay the same cabinet.

## New mechanics
- **FOCUS and STRIKE.** You hold focus charges (1 to start, up to 4 with upgrades). SPACE fires a strike up your lane. If the squad is in that lane at that moment, the push is **broken**: it never lands, it scores 180 x combo x stage, pays 2 coins and counts as held. Miss and the charge is gone while the push still lands. Early reads bank focus, so reading early is now worth more than reacting.
- **PARRY.** Armoured pushes show a violet plate ring. Holding the lane still works, but SPACE inside the last half second (0.45 s, +0.18 s per upgrade) is a parry: +120 base score, +1 focus, +1 coin. A new skill axis: timing, not just reading.
- **WAVE TYPES.** push, split (two identical smokes, only the buy pips tell the truth), flanker (announced sidestep: strike it before it moves or follow it), rush (2.7 s, one hard flash, no smoke), boss.
- **Run modifier.** One rolled from the seed and shown in the HUD: FOG (pips hidden, and split waves never appear because they would be unreadable), BLACKOUT (no footsteps), SURGE (12% faster), MIRROR (the fake flash also fires in the real lane), or CLEAR SKIES.
- **Grades.** Every stage is graded S to C from accuracy plus at least one read, parry or strike. S pays 4 coins, A 2, B 1.

## Structure
- Six stages of three waves, 18 waves, clean run about 2 minutes 28 seconds including loadouts (tested under 180 s for several seeds).
- Stage 6 is **LAST STAND**: three boss phases (fast armoured push, double smoke, sidestepping rush). Breaking all three pays a 1500 point kill bonus and a boss-broken result screen.
- Between stages: 6.5 s loadout, one upgrade, now from a pool of eleven.

## Upgrades added
FOCUS CELL (+1 charge held), PARRY PLATE (+0.18 s), BREACH ROUND (+40% strike score), READ ANTENNA (reads bank 2 focus). The existing seven are unchanged.

## Missions added
Land a parry, break a push with a strike, finish the stage with an S. Pool is nine, three rolled per stage, stage one never asks for a perfect stage or an S.

## Rendering and feel
- Two identical smoke puffs for a split; a violet SIDESTEP chevron and label for a flanker; a hard white flash for a rush; a closing PARRY ring on armoured pushes; a strike beam up your lane.
- Focus charges as diamonds under the coin counter, a LAST STAND boss bar with three phase segments, and the run modifier named in the HUD.
- New sounds: strike, break, parry, sidestep, boss roar, boss fanfare. All synthesised, no files, no network.
- Results screen now shows parries, strikes, stage grades and the boss badge. Loadout shows the grade you just earned.

## Booth constraints kept
Offline, no accounts, no data collected, deterministic seeds, kiosk mode, local leaderboard, two-player mode (versus has no strikes: pure reading duel). Session stays under three minutes.

## Tests
58 tests in 8 files, all passing. New coverage: strike break / miss / no charge / versus refusal, parry scoring, flanker landing lane, split pips are always the real lane, fog never produces an unreadable split, modifier determinism, boss kill bonus, grade thresholds, focus cap, session length under 180 s, skilled bot beats guessing bot.
`npx tsc --noEmit` clean, `vite build` clean.

## Layout fix (same day, second pass)
- The board is now sized from the box it actually sits in (the canvas parent), never from the window. Sizing from the window is what cropped the left and right lanes and the mission chips when the page was narrower than the window.
- `canvas.focus()` on start was removed: it scrolled the host page to the canvas on load.
- Hosted page CSS: `.htl-stage` is a 16:9 box and the canvas fills it, so the whole board is visible at any card width.
- HUD overlaps fixed: the LAST STAND segments sit beside the stage title, FOCUS sits above its charges, the loadout grade is on the cleared line, and the results screen no longer draws BOSS BROKEN on top of BEAT THE COACH.
- Verified on the published page and at 968x544 inside the page frame: LEFT/MID/RIGHT labels, the three mission chips, the coin counter, focus charges, modifier name and the core all inside the frame.


---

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

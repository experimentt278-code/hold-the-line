# The 90-second take: a shot list

Written against the current build (v3.17.1) and measured, not estimated. The numbers below come from
running the thing: `?demo=1&seed=63` plays a full run in **91.7 s** from page load to the results
screen, at 1280x720, ending on Stage 6/6, accuracy 100%, grades S S S S S S, all three boss phases
broken, score 26,947.

That changes the shape of the video: a 91.7 s run is a 90 s video. There is almost nothing to cut, so
this is one continuous take with the attract screen trimmed off the front, not a montage.

## What `seed=63` actually is

The URL seed is hashed: `?seed=63` runs internal seed **61422**, which rolls CLEAR SKIES (no modifier)
and the LAST STAND boss. Any claim about "seed 63" means that run. It replays identically, which is
what makes a bad take cost two minutes and nothing else.

## The takes

**Take A, the title, 5 s.**
`https://experimentt278-code.github.io/hold-the-line/` (no parameters). The attract screen with the
bot playing behind it. Stop after 5 s. Use 3 s of it.

**Take B, the run, 91.7 s, with audio.**
```bash
npm run build && npx vite preview --port 4173 &
parec --device=htl.monitor --format=s16le --rate=48000 --channels=2 --raw > /tmp/audio.raw &
PULSE_SINK=htl MUTE=0 SECONDS=100 OUT_DIR=/tmp/frames \
  PAGE_URL="http://127.0.0.1:4173/?demo=1&audio=1&seed=63" node tools/record-demo.mjs
```
No hands, no input, no faked state. The recorder writes numbered frames plus `frames.json` with each
frame's real timestamp and the stage and phase marks.

**Start from a clean profile.** The capture profile in this sandbox still carries BOT rows from before
demo runs stopped filing scores. Either clear storage or use a fresh `--user-data-dir`; a take with a
populated board in it is a take you have to throw away.

**Audio.** The sandbox ffmpeg has no pulse input, so capture the sink with `parec` (or `arecord`)
alongside the frames and mux them after, rather than trying to record audio through ffmpeg directly.

## The cut

Cut on the marks, not on guessed seconds: `frames.json` names the second each stage and phase begins,
and that is where a caption belongs. The beats, in order, with the caption each one carries:

| Beat | Where | Caption (burned, bottom strip) |
| --- | --- | --- |
| Title | Take A, first 3 s | HOLD THE LINE |
| First wave | Take B, stage 1 wave 1 | Read the tells. Smoke is the push. |
| The buy | Take B, stage 1 wave 2 or 3 | Pips are the buy: how heavy it is. |
| The loop | Take B, the loadout the demo holds (after stage 1) | Between stages: a grade, coins, one upgrade. |
| Fakes | Take B, stage 2 | The fakes cost you the core. |
| Two smokes | Take B, stage 3 wave 2 | Two smokes? Only the pips are true. |
| Armour | Take B, stage 4 wave 3 | Armour answers to timing: parry the last half second. |
| Flankers | Take B, stage 5 wave 1 | Flankers sidestep. Strike before it moves. |
| The boss | Take B, stage 6 | Three phases of everything you have learned. |
| Results | Take B, last 6 s | Two minutes a run. No network, no account. |

Because the run is 91.7 s and the target is 90 s, the arithmetic is: 3 s of title, then Take B from
about 0:00 to 1:27. Five seconds of slack is enough to drop one slow rest and still land the results
screen inside the 90.

## Rules that keep it honest

- Every number in the captions is one the game prints or the plan asserts: two minutes is the run
  length a person gets, no network and no account are true of the build.
- No seeded leaderboard. The board is empty because nobody has played on that machine; the results
  screen shows the coach's score instead, which is real and labelled as the bot.
- The attract shot is the real attract screen, not a title card laid over footage.
- Captions stay in the bottom strip, clear of the pips and the core; the loadout beat uses the raised
  style so it does not cover the buy prompt.

## Why this shape

The beats are ordered the way a person learns the game: the name, one honest tell, the buy, the loop,
then the three tricks in the order the stages introduce them, then the boss, then what the run was
worth. A judge who watches once should be able to say what the game is, what it asks of them, and that
it is finished.

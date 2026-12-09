# The 90-second take: a shot list

Written against the current build (v3.16.4). Every timecode below is a position inside one recorded
take, not a guess: seed 63 rolls CLEAR SKIES (no modifier) and THE GAUNTLET boss, and its wave times
were read off the plan, so a take recorded today and a take recorded on the day of the deadline land
on the same frames.

## The two takes

**Take A, the title, 6 s.**
`https://experimentt278-code.github.io/hold-the-line/` (no parameters). The attract screen with the
bot playing behind it. Nothing to drive: it is already looping when the page opens. Stop after 6 s.

**Take B, the run, 120 s, with audio.**
```bash
npm run build && npx vite preview --port 4173 &
PULSE_SINK=htl MUTE=0 SECONDS=125 OUT_DIR=/tmp/frames \
  PAGE_URL="http://127.0.0.1:4173/?demo=1&audio=1&seed=63" node tools/record-demo.mjs
```
The bot plays the whole run: 3 s countdown, six stages, one loadout held on screen (between stages 1
and 2, 6.5 s), the rest skipped, and it ends on the results screen at 119.6 s. No hands, no input, no
faked state. The same seed replays identically, so a bad take costs two minutes and nothing else.

## The cut

| # | Out | In-take | Picture | Caption (burned, bottom strip) |
| --- | --- | --- | --- | --- |
| 1 | 0:00-0:03 | A 0.0-3.0 | Title over the live board | HOLD THE LINE |
| 2 | 0:03-0:12 | B 3.0-12.0 | Stage 1 wave 1: the smoke lands in LEFT at 6.4 s, bot already there | Read the tells. Smoke is the push. |
| 3 | 0:12-0:20 | B 13.1-21.1 | Stage 1 wave 2: the buy pips over RIGHT | Pips are the buy: how heavy it is. |
| 4 | 0:20-0:29 | B 28.2-34.7 | The loadout: grade, coins, one upgrade | Between stages: a grade, coins, one upgrade. |
| 5 | 0:29-0:38 | B 34.7-40.9 | Stage 2 wave 1: the bait flash in LEFT, truth in RIGHT | The fakes cost you the core. |
| 6 | 0:38-0:47 | B 68.7-74.3 | Stage 3 wave 2: two smokes, pips decide | Two smokes? Only the pips are true. |
| 7 | 0:47-0:55 | B 97.4-102.4 | Stage 4 wave 3: armoured push, the parry ring closes, PARRY | Armour answers to timing: parry the last half second. |
| 8 | 0:55-1:03 | B 108.9-113.5 | Stage 5 wave 1: flanker, violet chevrons, SIDESTEP | Flankers sidestep. Strike before it moves. |
| 9 | 1:03-1:23 | B 129.5-145.6 | LAST STAND, THE GAUNTLET: three phases, boss bar breaks | Three phases of everything you have learned. |
| 10 | 1:23-1:30 | B 145.6-152.0 | Results: rank, grades, BOSS · GAUNTLET, all three phases broken, coach line | Two minutes a run. No network, no account. |

Total 90 s. Each row is `ffmpeg -ss <in> -t <len>` off the same take, so the cut is ten trims and one
concat; nothing has to be re-recorded if a caption changes.

## Rules that keep it honest

- Every number in the captions is one the game prints: two minutes is the run length the plan asserts,
  no network and no account are true of the build, the coach line is the bot's own score.
- No seeded leaderboard. The board in the video is empty because nobody has played on that machine;
  the results screen shows the coach's score instead, which is real. Do not type initials into it.
- The attract shot is the real attract screen, not a title card laid over footage.
- Captions stay in the bottom strip, clear of the pips and the core; the loadout shot uses the raised
  style so it does not cover the buy prompt.

## Recording with real game audio

```bash
pulseaudio -D --exit-idle-time=-1
pactl load-module module-null-sink sink_name=htl
parec --device=htl.monitor --format=s16le --rate=48000 --channels=2 --raw > /tmp/audio.raw &
# ...the Take B command above...
pkill -f 'parec --device'
ffmpeg -f s16le -ar 48000 -ac 2 -i /tmp/audio.raw -ss <lead> -t <take> -c:a aac /tmp/take.m4a
```

`tools/record-demo.mjs` writes numbered JPEG frames plus `frames.json` with each frame's real
timestamp and the stage and phase marks, so picture and sound are joined on measured time rather than
on an assumed frame rate.

## Why this shape

The 90 seconds are ordered the way a person learns the game: the name, one honest tell, the buy, the
loop, then the three tricks in the order the stages introduce them (fake, double smoke, armour,
sidestep), then the boss, then what the run was worth. A judge who watches once should be able to say
what the game is, what it asks of them, and that it is finished.

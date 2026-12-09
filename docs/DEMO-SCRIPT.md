# Demo video script (superseded)

**The current plan is `docs/DEMO-SHOTLIST.md`**, written against the current build with in-take timecodes. This page is kept for the audio and assembly mechanics only, and its run-length figures are stale: the present build's demo run of seed 63 is 119.6 s, not 86 s.

Judging reads Presentation as its own criterion, so the video has to show the game, not talk over a static frame. Record at 1280x720, 60 fps, game audio on, no music track (the synthesised sound is part of the work).

| Time | Picture | Voice / caption |
| --- | --- | --- |
| 0:00-0:10 | Attract screen, bot demo playing behind the title | "A booth game you can learn in ten seconds: read the tells, hold the lane." |
| 0:10-0:25 | Stage 1 wave: smoke, pips, footsteps | "Every tell is honest. Smoke is the push. Pips are the buy. Footsteps are noise." |
| 0:25-0:40 | Stage 2: bait flash, wrong lane, core hit | "The fakes cost you the core. Three hits and the run is over." |
| 0:40-0:55 | Stage 3 split: two smokes, player reads pips | "DARK MAP gives you two smokes. Only the buy pips are true." |
| 0:55-1:10 | Strike: focus charge spent, PUSH BROKEN | "Focus buys a strike. Read early and you can break the push before it lands." |
| 1:10-1:25 | Armoured push, parry ring, PARRY | "Armour answers to timing: parry in the last half second." |
| 1:25-1:40 | Loadout, grade S, upgrade bought | "Between stages: a grade, coins, one upgrade. Eleven in the pool." |
| 1:40-1:55 | Stage 5 flanker, SIDESTEP chevrons | "Flankers sidestep. Strike them before they move, or follow." |
| 1:55-2:15 | LAST STAND: three phases, boss bar breaking | "The last stand is three phases of everything you have learned." |
| 2:15-2:30 | Results: rank, grades, boss broken, leaderboard | "Two and a half minutes a run. Kiosk mode, local leaderboard, no network, no account." |

## The finished take

`/downloads/htl-demo-final.mp4` (also kept with the release): 91.5 s, 1280x720, 30 fps, one continuous
seeded run of stages 1 to 6 (seed 63, which rolls CLEAR SKIES, so every tell is on screen) that ends on the results screen. The game's own audio sits under a
generated voice-over, one take per script line, and the burned captions are timed to those takes.

How the picture and the voice are joined: the recorder's `marks` list gives the second each stage and
phase begins, each narration line is placed at the beat it describes, and the caption for a line runs
from its start to its start plus its audio duration. Captions sit in the bottom strip, clear of the
pips and the core; the loadout line uses a raised style so it does not cover the buy prompt.

A run is about one minute fifty-five with the between-stage loadouts played out (76.2 s of waves and
rests plus the 6.5 s loadouts). The self-play bot finishes in about 120 s because it skips most
loadouts, which is why the narration says "about two minutes" and not two and a half.

## Starting a take at a later stage

A full run is about 200 seconds, longer than one capture window. `?stage=N` (0-based, demo mode only)
lets the bot play the earlier stages at full speed before the first frame, so a late stage can be
recorded on its own and still be the same deterministic run: `?demo=1&audio=1&stage=5&seed=1` opens on
the boss. The skipped stages' clear banners are dropped, so the board is clean when the take starts.

## Recording with real game audio

The recording rig now captures the game's own synthesised sound, not a music bed:

```bash
pulseaudio -D --exit-idle-time=-1
pactl load-module module-null-sink sink_name=htl
parec --device=htl.monitor --format=s16le --rate=48000 --channels=2 --raw > /tmp/audio.raw &
npm run build && npx vite preview --port 4173 &
PULSE_SINK=htl MUTE=0 PAGE_URL="http://127.0.0.1:4173/?demo=1&audio=1&seed=63" SECONDS=180 OUT_DIR=/tmp/frames node tools/record-demo.mjs
pkill -f 'parec --device'
ffmpeg -f s16le -ar 48000 -ac 2 -i /tmp/audio.raw -ss <lead> -t <take> -c:a aac /tmp/take.m4a
```

Three things make it work and each is required: a null PulseAudio sink so the headless browser has somewhere to play, `--autoplay-policy=no-user-gesture-required` so the WebAudio context is allowed to start with no click, and `?audio=1` because demo mode is silent by design (a booth stand should not talk to an empty room). Verified on a 14-second take: the recorded track peaks at -10.8 dB with the game's own sound, and the frames come from the same browser session, so picture and sound stay in step.

## How the footage is captured
`tools/record-demo.mjs` drives headless Chrome over the DevTools screencast protocol and writes numbered JPEG frames plus a `frames.json` of their real timestamps; `ffmpeg` assembles them into a 30 fps MP4 with the original pacing. The game exposes `?demo=1`, which runs the same bot the attract mode uses, with the real HUD and no title overlay, so a clean run can be recorded with no hands on the keyboard. `?demo=1&seed=63` reproduces the same run.

```bash
npm run build && npx vite preview --port 4173 &
PAGE_URL="http://127.0.0.1:4173/?demo=1&seed=63" SECONDS=78 OUT_DIR=/tmp/frames node tools/record-demo.mjs
# then concat the frames with their timestamps and encode
```

Earlier draft's gaps, now closed: the capture was silent (the synthesised sound is recorded through a
null PulseAudio sink in the final rig), there were no captions or voice-over, and the between-stage
loadout flashed past. Demo mode now holds the first loadout for its real timer, so the grade, coins
and shelf are readable, and the run ends on the scorecard.
## Recording checklist
- Start from `?seed=63&debug=1` so the same run can be re-shot.
- Kiosk mode off, cursor hidden with a full-screen capture; no browser chrome.
- Capture the whole board: 1280x720 canvas, nothing cropped, no scrollbars.
- Every claim in the captions is visible in the frame at that moment. No claim about money, prizes or placement.
- Re-shoot any segment where a HUD element is clipped, and check the exported file frame by frame at the joins.

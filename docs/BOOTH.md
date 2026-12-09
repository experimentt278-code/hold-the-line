# Booth run sheet

One page for whoever is standing next to the machine at the event.

## Setup

1. Open `https://experimentt278-code.github.io/hold-the-line/?kiosk=1` on the play machine. It goes fullscreen on the first tap, hides the cursor, and returns to the attract screen 30 seconds after a run ends, so nobody has to touch it between players.
2. Open `https://experimentt278-code.github.io/hold-the-line/?view=leaderboard` on the second screen. It updates by itself over the local network stack of the browser (BroadcastChannel), so no Wi-Fi, no server, no account.
3. Sound is on by default and **M** mutes it. A stand should usually stay muted until someone is playing.

## The two ways to play

- **Visitor run (Q on the attract screen):** one stage, three waves, about twenty five seconds. Use this when there is a queue or someone is only half interested. Visitor scores go on their own board.
- **Full run (tap or any other key):** six stages, about two and a half minutes, ends with a three-phase boss. Use this when someone wants to sit down and chase the board.

## Controls to say out loud

- **A / D** or the arrow keys to move between the three lanes. On a touch screen, tap the lane.
- **SPACE** strikes a push before it lands, or parries armour.
- **1 / 2 / 3** buys an upgrade between stages; **Enter** skips.

The one line that teaches the game: smoke means the real lane, the buy pips mean how heavy the push is, and ripples are noise.

When someone loses a wave, the game writes the answer on screen for two seconds (`SMOKE: LEFT`, `SIDESTEP: RIGHT`) and the results screen adds up what beat them. Point at that line instead of explaining: it is the same words every time, and it is what makes the second run better than the first.

## Between players

Nothing. The attract screen comes back on its own, and a new run starts on any key or tap.

## If something goes wrong

- Blank screen: reload the page. Everything is local, so a reload loses only the current run.
- No sound: browsers block audio until the first interaction. One tap on the attract screen fixes it.
- Scores missing: the board is stored in this browser's local storage. Clearing site data clears the board, so do not "clean" the machine mid-event.

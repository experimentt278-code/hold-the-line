import { Game, rankFor, nextRankFor } from './sim/game';
import { Bot, simulateBotRun } from './sim/bot';
import { hashSeed } from './sim/rng';
import { STAGES } from './sim/plan';
import { MODIFIER_TEXT } from './sim/types';
import { countHint, hintSummary, hintTip, missHint, type HintCounts } from './sim/hints';
import { bossStory } from './sim/bossstory';
import { priceOf, upgradeLevel } from './sim/upgrades';
import type { Lane } from './sim/types';
import { Sound } from './app/audio';
import { announce, cleanInitials, insertEntry, loadBoard, qualifies, saveBoard, LB_KEY, QUICK_KEY, type Entry } from './app/leaderboard';
import { isMuteShortcut } from './app/input';
import {
  COLORS, H, W, LANE_X, burst, confetti, drawAchievementCard, drawBackground, drawGame, drawLoadout, glowText, laneShape, newFx, updateFx, type Fx,
} from './app/render';

const params = new URLSearchParams(location.search);
const KIOSK = params.get('kiosk') === '1';
/** Demo mode: the bot plays with the real HUD and no title overlay. Used for recording footage. */
const DEMO = params.get('demo') === '1';
/** Demo mode is silent by default (a booth stand should not talk to an empty room); ?audio=1 records its sound. */
const DEMO_AUDIO = DEMO && params.get('audio') === '1';
/**
 * Demo only: start the self-play run at a later stage (0-based), by letting the bot play the earlier
 * stages at full speed before the first frame. Deterministic, so a later stage can be re-recorded
 * exactly, and the booth demo can be pointed at the boss for a passing visitor.
 */
const DEMO_STAGE = DEMO ? Math.max(0, Math.min(5, Number(params.get('stage') ?? 0) || 0)) : 0;
const VIEW = params.get('view');
const FIXED_SEED = params.get('seed');
const DAILY = params.get('daily') === '1';
const COACH_SKILL = 0.25;
/**
 * Visitor run: one stage, about twenty five seconds. A passer-by at a booth gets a whole game in
 * under half a minute, and a judge with thirty seconds can play it instead of only reading about it.
 * Started with Q on the attract screen or by opening the page with ?mode=visitor.
 */
const VISITOR = params.get('mode') === 'visitor' || params.get('quick') === '1';
/** Attract mode does not linger on the loadout screen. */
const ATTRACT_LOADOUT = 0.8;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
canvas.width = W;
canvas.height = H;
if (KIOSK) document.body.classList.add('kiosk');

function fit(): void {
  // Size to the real host box so the 16:9 canvas never spills out of a page or an embed.
  // Embedded, only the host width matters: the page around it sets the height.
  // Always size from the box the game actually sits in. A page can be narrower than the
  // window (a card, an embed), and sizing from the window is what used to crop the board.
  const host = canvas.parentElement;
  const availW = Math.max(320, (host ? host.clientWidth : 0) || window.innerWidth);
  const availH = Math.max(240, window.innerHeight || H);
  const s = Math.min(availW / W, availH / H);
  canvas.style.width = `${Math.floor(W * s)}px`;
  canvas.style.height = `${Math.floor(H * s)}px`;
  updateOrientation();
}
window.addEventListener('resize', fit);

/**
 * Portrait phones get a strip of game between two black bands. Rather than pretend that is fine,
 * say it once and offer a way in anyway, so a judge on a phone is never stuck at a dead screen.
 */
const rotatePlay = document.getElementById('rotate-play');
if (rotatePlay) {
  rotatePlay.addEventListener('click', () => {
    document.body.classList.add('rotate-dismissed');
    fit();
  });
}
function updateOrientation(): void {
  document.body.classList.toggle('portrait', window.innerHeight > window.innerWidth * 1.05);
}
window.addEventListener('orientationchange', updateOrientation);
updateOrientation();
window.addEventListener('load', fit);
if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) new ResizeObserver(fit).observe(canvas.parentElement);
fit();

const sound = new Sound();
let board = loadBoard();
/** Visitor runs are one stage, so they keep their own board and never mix with full runs. */
let visitorBoard = loadBoard(undefined, QUICK_KEY);

/** The board the current run files to. */
function activeBoard(): typeof board {
  return quickRun ? visitorBoard : board;
}

type Mode = 'attract' | 'play' | 'results' | 'paused';
let mode: Mode = 'attract';
let versus = false;
/** True while the current run is a one-stage visitor run. */
let quickRun = VISITOR;
let game: Game;
let ghost: Game | null = null;
let ghostBot: Bot | null = null;
let ghostScore: number | null = null;
let attractBot: Bot | null = null;
let fx: Fx = newFx();
let time = 0;
let idle = 0;
let resultsAge = 0;
let initials = '';
let saved = false;
let seedUsed = 1;
let runCount = 0;
let beatCoach = false;
/** What beat this run, per tell. Shown on the results screen so a single run teaches the rules. */
let missCounts: HintCounts = {};
let toast = '';
let toastLife = 0;
let banner: { title: string; sub: string; age: number } | null = null;
let lastStage = -1;

function pickSeed(): number {
  if (FIXED_SEED !== null) return hashSeed(FIXED_SEED) % 100000;
  if (DAILY) return hashSeed(new Date().toISOString().slice(0, 10)) % 100000;
  return ((Date.now() ^ (runCount * 7919)) >>> 0) % 100000;
}

function stageBanner(stage: number): void {
  const def = STAGES[stage];
  // The banner plate holds the stage name alone: the guidance line and the countdown have their
  // own lines under it, and two texts in one band read as a collision.
  banner = { title: `STAGE ${stage + 1}  ${def.name}`, sub: '', age: 0 };
}

function makeGame(seed: number, players: number, attract: boolean): Game {
  seedUsed = seed;
  fx = newFx();
  const g = new Game(seed, players, {
    onWaveStart: () => sound.tick(),
    onSmoke: () => { fx.smokeAge = 0; if (!attract || DEMO_AUDIO) sound.smoke(); },
    onBaitFlash: () => { fx.flashAge = 0; if (!attract || DEMO_AUDIO) sound.flash(); },
    onPing: () => { fx.pingAge = 0; if (!attract || DEMO_AUDIO) sound.ping(); },
    onShift: () => { fx.shiftAge = 0; if (!attract || DEMO_AUDIO) sound.shift(); },
    onStrike: (_i, _w, outcome) => {
      fx.strikeAge = 0;
      if (attract && !DEMO_AUDIO) return;
      if (outcome === 'break') {
        sound.broke();
        burst(fx, LANE_X[Math.max(0, Math.min(2, Math.round(g.players[0].pos)))] as number, 420, COLORS.yellow, 40, 340);
        fx.popups.push({ x: 640, y: 400, text: 'PUSH BROKEN', color: COLORS.yellow, life: 1.1 });
      } else if (outcome === 'parry') {
        sound.parry();
        fx.popups.push({ x: 640, y: 430, text: 'PARRY', color: COLORS.violet, life: 1 });
      } else if (outcome === 'nocharge') flash('NO FOCUS LEFT');
      else if (outcome === 'miss') flash('WRONG LANE: CHARGE SPENT');
    },
    onLand: (_i, w, results) => {
      fx.landAge = 0;
      for (const r of results) {
        const px = LANE_X[w.realLane];
        if (r.outcome === 'correct') {
          const p = g.players[r.player];
          burst(fx, px, 560, r.clutch ? COLORS.yellow : COLORS.cyan, r.clutch ? 36 : 22);
          fx.popups.push({ x: px + (r.player ? 40 : -40), y: 500, text: `+${r.gained}${r.read ? ' READ' : ''}${r.clutch ? ' CLUTCH' : ''}${r.parried ? ' PARRY' : ''}`, color: r.parried ? COLORS.violet : r.read ? COLORS.green : COLORS.white, life: 1.2 });
          if (!attract || DEMO_AUDIO) sound.good(p.combo);
        } else {
          fx.shake = 1;
          fx.hitFlash = 1;
          burst(fx, 640, 620, COLORS.red, 30, 320);
          fx.popups.push({ x: 640, y: 560, text: 'CORE HIT', color: COLORS.red, life: 1.2 });
          // The answer, in one line: a booth player gets one run, so the loss has to teach.
          const hint = missHint(w);
          countHint(missCounts, hint);
          fx.replayAge = 0;
          fx.replayLane = hint.lane;
          fx.replayKind = hint.kind;
          if (!attract) fx.popups.push({ x: 640, y: 430, text: hint.text, color: COLORS.white, life: 2.2 });
          if (!attract || DEMO_AUDIO) sound.bad();
        }
      }
    },
    onStageClear: (stage, grades) => {
      if (attract && !DEMO_AUDIO) return;
      confetti(fx);
      fx.popups.push({ x: 640, y: 300, text: `STAGE ${stage + 1} CLEARED  ${grades[0] ?? ''}`, color: COLORS.yellow, life: 2 });
      if (stage === STAGES.length - 1) sound.fanfare();
      else sound.win();
    },
    onLoadout: () => { if (!attract || DEMO_AUDIO) sound.tick(); },
    onOver: () => { if (!attract) finishRun(); else document.body.dataset.runEnded = '1'; },
  }, attract && !DEMO ? { loadoutTime: ATTRACT_LOADOUT } : { stageCount: quickRun ? 1 : STAGES.length });
  return g;
}

function startPlay(vs: boolean, quick: boolean = quickRun): void {
  versus = vs;
  quickRun = quick && !vs;
  runCount++;
  const seed = pickSeed();
  game = makeGame(seed, vs ? 2 : 1, false);
  mode = 'play';
  idle = 0;
  saved = false;
  initials = '';
  beatCoach = false;
  missCounts = {};
  lastStage = 0;
  ghost = null; ghostBot = null; ghostScore = null;
  if (!vs) {
    ghost = new Game(seed, 1);
    ghostBot = new Bot(ghost, 0, COACH_SKILL, seed);
    ghostScore = simulateBotRun(seed, COACH_SKILL).score;
  }
  stageBanner(0);
  sound.go();
}

function startAttract(): void {
  mode = 'attract';
  idle = 0;
  const seed = pickSeed();
  game = makeGame(seed, 1, true);
  attractBot = new Bot(game, 0, 0.85, seed);
  if (DEMO_STAGE > 0) {
    let guard = 0;
    while (game.stageIndex < DEMO_STAGE && game.phase !== 'over' && guard++ < 60 * 300) {
      attractBot.update();
      game.step(1 / 60);
    }
    // Demo mode holds on the results screen: the video's ending is the run's own scorecard, not a
    // loop back to the title.
    if (game.phase === 'over') { if (DEMO) { if (mode === 'attract') finishRun(); } else startAttract(); }
    // The skipped stages fired their own clear banners and popups on the way past; drop them so the
    // stage we jump to opens on a clean board.
    fx = newFx();
  }
  ghost = null; ghostBot = null; ghostScore = null;
  lastStage = -1;
  banner = null;
}

function finishRun(): void {
  mode = 'results';
  resultsAge = 0;
  idle = 0;
  initials = '';
  saved = false;
  // A demo run is the bot's run, and it never touches the board: a list of BOT scores would read as
  // invented players on a judge's screen. The results screen still shows what the coach scored.
  if (!versus && ghostScore !== null && game.players[0].score > ghostScore) {
    beatCoach = true;
    confetti(fx);
    sound.win();
  } else sound.over();
}

function saveScore(): void {
  if (saved || versus) return;
  const p = game.players[0];
  if (qualifies(activeBoard(), p.score)) {
    const entry = { initials: cleanInitials(initials), score: p.score, rank: rankFor(p.score).title, at: Date.now() };
    if (quickRun) {
      visitorBoard = insertEntry(visitorBoard, entry);
      saveBoard(visitorBoard, undefined, QUICK_KEY);
    } else {
      board = insertEntry(board, entry);
      saveBoard(board);
    }
    announce();
  }
  saved = true;
}

// ---------- loadout geometry (shared with the renderer) ----------
const CARD_W = 300;
const CARD_H = 300;
const CARD_GAP = 40;
const CARD_Y = 250;

function cardAt(x: number, y: number, count: number): number {
  if (y < CARD_Y || y > CARD_Y + CARD_H) return -1;
  const x0 = W / 2 - (count * CARD_W + (count - 1) * CARD_GAP) / 2;
  for (let i = 0; i < count; i++) {
    const cx = x0 + i * (CARD_W + CARD_GAP);
    if (x >= cx && x <= cx + CARD_W) return i;
  }
  return -1;
}

function buy(index: number): void {
  if (mode !== 'play' || game.phase !== 'loadout') return;
  if (game.chooseUpgrade(0, index)) sound.good(3);
  else flash('NOT ENOUGH COINS');
}

// ---------- input ----------
/**
 * True while the results screen is asking this player for initials. Shared by the key handler and
 * the drawing code so the two cannot disagree about when the game is in text entry.
 */
function enteringInitials(): boolean {
  if (DEMO || mode !== 'results' || versus || saved) return false;
  return qualifies(activeBoard(), game.players[0].score);
}

const held = new Set<string>();

window.addEventListener('keydown', (e) => {
  idle = 0;
  const k = e.key;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
  if (isMuteShortcut(k, enteringInitials())) { sound.muted = !sound.muted; flash(sound.muted ? 'MUTED' : 'SOUND ON'); return; }
  if (VIEW) return;
  if (mode === 'attract') {
    if (k === 'v' || k === 'V') startPlay(true, false);
    else if (k === 'q' || k === 'Q') startPlay(false, true);
    else startPlay(false);
    return;
  }
  if (mode === 'play' && game.phase === 'loadout') {
    if (k === '1' || k === '2' || k === '3') { buy(Number(k) - 1); return; }
    if (k === 'Enter' || k === ' ' || k === 'Escape') { game.skipLoadout(); return; }
    return;
  }
  if (mode === 'play' && k === ' ' && game.phase === 'wave') { game.strike(0); return; }
  if (mode === 'play' && (k === 'p' || k === 'P' || k === 'Escape')) { mode = 'paused'; return; }
  if (mode === 'paused' && (k === 'p' || k === 'P' || k === 'Escape' || k === 'Enter' || k === ' ')) { mode = 'play'; return; }
  if (mode === 'results') {
    if (!versus && !saved && qualifies(activeBoard(), game.players[0].score)) {
      if (/^[a-zA-Z]$/.test(k) && initials.length < 3) initials += k.toUpperCase();
      else if (k === 'Backspace') initials = initials.slice(0, -1);
      else if (k === 'Enter') saveScore();
      return;
    }
    if (k === 's' || k === 'S') { downloadCard(); return; }
    if (k === 'Enter' || k === ' ') { startPlay(versus, quickRun); return; }
    if (k === 'Escape') { startAttract(); return; }
    return;
  }
  held.add(k);
});
window.addEventListener('keyup', (e) => held.delete(e.key));

canvas.addEventListener('pointerdown', (e) => {
  idle = 0;
  sound.tick();
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  const y = ((e.clientY - r.top) / r.height) * H;
  if (mode === 'attract') { startPlay(false, quickRun); return; }
  if (mode === 'paused') { mode = 'play'; return; }
  if (mode === 'play' && game.phase === 'loadout') {
    const idx = cardAt(x, y, game.offers[0]?.length ?? 0);
    if (idx >= 0) buy(idx);
    else game.skipLoadout();
    return;
  }
  if (mode === 'results') {
    if (!versus && !saved && qualifies(activeBoard(), game.players[0].score)) { if (!initials) initials = 'AAA'; saveScore(); return; }
    if (y > 560 && x < 420) downloadCard();
    else startPlay(versus, quickRun);
    return;
  }
  if (mode === 'play' && !versus) {
    const lane = (x < 470 ? 0 : x < 810 ? 1 : 2) as Lane;
    game.setTarget(0, lane);
  }
});

function flash(t: string): void { toast = t; toastLife = 1.2; }

function readInput(): void {
  if (mode === 'attract' || mode === 'paused' || mode === 'results') return;
  if (game.phase === 'loadout') return;
  const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((g): g is Gamepad => !!g) : [];
  const padDir = (g: Gamepad | undefined): number => {
    if (!g) return 0;
    const ax = g.axes[0] ?? 0;
    if (Math.abs(ax) > 0.35) return Math.sign(ax);
    if (g.buttons[14]?.pressed) return -1;
    if (g.buttons[15]?.pressed) return 1;
    return 0;
  };
  const left = (keys: string[]): number => (keys.some((k) => held.has(k)) ? -1 : 0);
  const right = (keys: string[]): number => (keys.some((k) => held.has(k)) ? 1 : 0);
  if (versus) {
    const d0 = left(['a', 'A']) + right(['d', 'D']) + padDir(pads[0]);
    const d1 = left(['ArrowLeft']) + right(['ArrowRight']) + padDir(pads[1]);
    game.setMove(0, d0);
    game.setMove(1, d1);
  } else {
    const d = left(['a', 'A', 'ArrowLeft']) + right(['d', 'D', 'ArrowRight']) + padDir(pads[0]);
    if (d !== 0) game.setMove(0, d);
    else if (held.size === 0) game.setMove(0, 0);
  }
}

// ---------- screens ----------
function drawAttract(): void {
  drawGame(ctx, game, null, fx, time, { versus: false, ghostScore: null, hideHud: true, hideCountdown: true, hideCaptions: true });
  ctx.fillStyle = 'rgba(4,8,20,0.87)';
  ctx.fillRect(0, 0, W, H);
  // The two-metre test: a passer-by has to get the name and the action from three metres of
  // carpet. Everything else on this screen is deliberately quieter than those two.
  glowText(ctx, 'HOLD THE LINE', W / 2, 152, 112, COLORS.cyan);
  glowText(ctx, 'Read the tells. Hold the lane.', W / 2, 214, 30, 'rgba(234,246,255,0.72)', 'center', '600');
  const items: [string, string][] = [['READ', 'smoke shows the lane'], ['MOVE', 'A D, arrows or tap'], ['STRIKE', 'SPACE breaks a push']];
  items.forEach(([a, b], i) => {
    const x = LANE_X[i];
    ctx.fillStyle = COLORS.cyan;
    laneShape(ctx, i, x, 312, 28);
    ctx.fill();
    glowText(ctx, a, x, 372, 44, COLORS.white);
    glowText(ctx, b, x, 408, 21, 'rgba(160,230,255,0.62)', 'center', '600');
  });
  // One action, on its own plate: the only thing on the screen shaped like a button.
  const pulse = 0.9 + 0.1 * Math.sin(time * 4);
  const pw = 620, ph = 80, px = W / 2 - pw / 2, py = 462;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = 'rgba(55,230,255,0.10)';
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 40);
  ctx.fill();
  ctx.stroke();
  glowText(ctx, 'PRESS ANY KEY OR TAP', W / 2, py + 53, 40, COLORS.white);
  ctx.globalAlpha = 1;
  glowText(ctx, '6 stages, a boss, about two minutes', W / 2, 580, 22, 'rgba(160,230,255,0.55)', 'center', '600');
  glowText(ctx, 'V two players   ·   Q one-stage visitor run', W / 2, 616, 18, 'rgba(160,230,255,0.38)', 'center', '600');
  // The board sits in the lower right, clear of the title, so a passer-by sees a score to beat.
  // A fresh browser has none yet; the screen stays clean rather than inventing a target.
  if (board.length) drawMiniBoard(W - 44, 436, 3, 'right');
}

function drawMiniBoard(x: number, y: number, n: number, align: CanvasTextAlign = 'left', list: Entry[] = board): void {
  if (!list.length) return;
  glowText(ctx, 'TOP SCORES', x, y, 22, COLORS.yellow, align);
  list.slice(0, n).forEach((e, i) => glowText(ctx, `${i + 1}. ${e.initials}  ${e.score}`, x, y + 34 + i * 30, 22, COLORS.white, align, '600'));
}

/** Booth best on the board this run files to. */
function bestOnBoard(): number {
  const b = activeBoard();
  return b.length ? b[0].score : 0;
}

function drawResults(): void {
  drawBackground(ctx, time);
  const p = game.players[0];
  if (versus) {
    const w = game.winner();
    glowText(ctx, w === null ? 'DRAW' : `PLAYER ${w + 1} WINS`, W / 2, 130, 110, w === 1 ? COLORS.yellow : COLORS.cyan);
    game.players.forEach((pl, i) => {
      glowText(ctx, `P${i + 1}`, 320 + i * 640, 270, 40, i ? COLORS.yellow : COLORS.cyan);
      glowText(ctx, String(pl.score), 320 + i * 640, 350, 90, COLORS.white);
      glowText(ctx, `${pl.correct}/${pl.waves} held   best x${Math.min(5, 1 + Math.floor(pl.bestCombo / 2))}`, 320 + i * 640, 430, 28, 'rgba(160,230,255,0.9)', 'center', '600');
    });
    glowText(ctx, 'ENTER play again   ESC menu', W / 2, 600, 36, COLORS.orange);
    drawParticlesOnly();
    return;
  }
  const rank = rankFor(p.score);
  const acc = p.waves ? Math.round((p.correct / p.waves) * 100) : 0;
  glowText(ctx, rank.title, W / 2, 96, 96, COLORS.orange);
  glowText(ctx, rank.blurb, W / 2, 160, 28, COLORS.white, 'center', '600');
  glowText(ctx, String(p.score), W / 2, 236, 88, COLORS.white);
  glowText(ctx, `Stage ${p.stage + 1}/${game.stageCount}   Accuracy ${acc}%   Reads ${p.reads}   Parries ${p.parries}   Strikes ${p.strikes}`, W / 2, 296, 24, 'rgba(160,230,255,0.95)', 'center', '600');
  if (p.grades.length) glowText(ctx, `GRADES  ${p.grades.join(' ')}`, W / 2, 326, 22, COLORS.yellow, 'center', '800');
  const upgradesTaken = p.upgrades;
  const kit = [
    upgradesTaken.extraHit ? `CORE +${upgradesTaken.extraHit}` : '',
    upgradesTaken.scoreChip ? `SCORE +${upgradesTaken.scoreChip * 20}%` : '',
    upgradesTaken.comboShield ? 'SHIELD' : '',
    upgradesTaken.clutchWindow ? 'GRIP' : '',
    upgradesTaken.readWindow ? 'READ+' : '',
    upgradesTaken.coinBonus ? 'MAGNET' : '',
  ].filter(Boolean).join('   ');
  if (kit) glowText(ctx, kit, W / 2, 356, 19, COLORS.cyan, 'center', '700');
  if (beatCoach) glowText(ctx, 'BEAT THE COACH', W / 2, 398, 32, COLORS.violet);
  else if (ghostScore !== null) glowText(ctx, `Coach scored ${ghostScore}`, W / 2, 398, 24, COLORS.violet, 'center', '600');
  if (game.missionLog.length) {
    glowText(ctx, `MISSIONS CLEARED ${game.missionLog.length}`, W / 2, 424, 20, COLORS.yellow, 'center', '700');
    game.missionLog.slice(-3).forEach((m, i) => glowText(ctx, `✓ ${m.text}`, W / 2, 446 + i * 18, 17, COLORS.green, 'center', '600'));
  }
  const entering = enteringInitials();
  if (entering) {
    const shown = (initials + '___').slice(0, 3).split('').join(' ');
    glowText(ctx, 'NEW HIGH SCORE: TYPE 3 LETTERS, ENTER', W / 2, 522, 28, COLORS.yellow);
    glowText(ctx, shown, W / 2, 580, 64, COLORS.white);
    glowText(ctx, 'initials only, no personal data', W / 2, 630, 18, 'rgba(160,230,255,0.6)', 'center', '600');
  } else {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 4);
    glowText(ctx, 'PLAY AGAIN: ENTER OR TAP', W / 2, 560, 44, COLORS.orange);
    ctx.globalAlpha = 1;
    glowText(ctx, 'S saves a score card image', W / 2, 616, 20, 'rgba(160,230,255,0.7)', 'center', '600');
  }
  drawMiniBoard(40, 40, 10, 'left', activeBoard());
  const beatenBy = hintSummary(missCounts);
  if (beatenBy) {
    glowText(ctx, beatenBy, 40, 650, 20, COLORS.orange, 'left', '700');
    glowText(ctx, `TIP: ${hintTip(missCounts)}`, 40, 676, 17, 'rgba(160,230,255,0.85)', 'left', '700');
  }
  // The one-more-run hook: what the booth record is, and how far the next rank is.
  const best = bestOnBoard();
  const nextR = nextRankFor(p.score);
  glowText(ctx, quickRun ? 'VISITOR RUN · ONE STAGE' : 'FULL RUN', W - 30, 96, 22, COLORS.cyan, 'right', '800');
  // A board with nothing on it has no record to show; printing a zero reads as a broken number.
  if (best > 0) {
    glowText(ctx, 'BOOTH BEST', W - 30, 150, 20, COLORS.yellow, 'right', '700');
    glowText(ctx, String(best), W - 30, 196, 44, COLORS.white, 'right');
    if (p.score >= best) glowText(ctx, 'NEW BOOTH BEST', W - 30, 228, 20, COLORS.green, 'right', '800');
  }
  if (nextR) {
    glowText(ctx, 'NEXT RANK', W - 30, 296, 20, COLORS.violet, 'right', '700');
    glowText(ctx, `${nextR.title}  +${nextR.need}`, W - 30, 334, 26, COLORS.white, 'right', '700');
  } else {
    glowText(ctx, 'TOP RANK', W - 30, 310, 26, COLORS.violet, 'right', '800');
  }
  // The boss fight, told back: which one the run rolled, how far it got, and the phase that stopped
  // it. Only for a run that reached the last stage, so an early death stays quiet.
  const story = quickRun ? null : bossStory(game.plan.boss, p.bossHits, p.stage, game.stageCount - 1);
  if (story) {
    glowText(ctx, story.title, W - 30, 400, 20, story.broken ? COLORS.red : COLORS.orange, 'right', '800');
    glowText(ctx, story.count, W - 30, 430, 24, COLORS.white, 'right', '800');
    if (story.detail) glowText(ctx, story.detail, W - 30, 456, 16, 'rgba(255,138,42,0.85)', 'right', '600');
  }
  glowText(ctx, `seed ${seedUsed}`, W - 20, H - 14, 16, 'rgba(160,230,255,0.4)', 'right', '600');
  drawParticlesOnly();
}

function drawParticlesOnly(): void {
  for (const q of fx.particles) {
    ctx.globalAlpha = Math.max(0, q.life / q.max);
    ctx.fillStyle = q.color;
    ctx.fillRect(q.x, q.y, q.size, q.size);
  }
  ctx.globalAlpha = 1;
}

function drawPaused(): void {
  ctx.fillStyle = 'rgba(4,8,20,0.7)';
  ctx.fillRect(0, 0, W, H);
  glowText(ctx, 'PAUSED', W / 2, H / 2 - 20, 110, COLORS.cyan);
  glowText(ctx, 'P, Esc or tap to resume', W / 2, H / 2 + 60, 30, COLORS.white, 'center', '600');
}

function drawBoardView(): void {
  drawBackground(ctx, time);
  glowText(ctx, 'LIVE LEADERBOARD', W / 2, 84, 74, COLORS.cyan);
  const cols: { title: string; list: Entry[]; x: number }[] = [
    { title: 'FULL RUNS', list: board, x: 340 },
    { title: 'VISITOR RUNS · ONE STAGE', list: visitorBoard, x: 940 },
  ];
  cols.forEach((c) => {
    glowText(ctx, c.title, c.x, 156, 26, COLORS.yellow, 'center', '800');
    if (!c.list.length) {
      glowText(ctx, 'No scores yet.', c.x, 240, 24, 'rgba(160,230,255,0.7)', 'center', '600');
      return;
    }
    c.list.slice(0, 8).forEach((e, i) => {
      const y = 214 + i * 52;
      const col = i === 0 ? COLORS.yellow : COLORS.white;
      glowText(ctx, String(i + 1).padStart(2, ' '), c.x - 190, y, 34, col, 'right');
      glowText(ctx, e.initials, c.x - 145, y, 34, col, 'left');
      glowText(ctx, e.rank, c.x + 60, y, 22, 'rgba(160,230,255,0.85)', 'right', '600');
      glowText(ctx, String(e.score), c.x + 200, y, 34, col, 'right');
    });
  });
}

function downloadCard(): void {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const cx = c.getContext('2d') as CanvasRenderingContext2D;
  const p = game.players[0];
  const acc = p.waves ? Math.round((p.correct / p.waves) * 100) : 0;
  drawAchievementCard(cx, p.score, rankFor(p.score).title, acc, p.reads, Math.min(5, 1 + Math.floor(p.bestCombo / 2)), location.origin + location.pathname, `STAGE ${p.stage + 1}/${STAGES.length}   GRADES ${p.grades.join(' ') || '-'}`);
  const a = document.createElement('a');
  a.download = 'hold-the-line-card.png';
  a.href = c.toDataURL('image/png');
  a.click();
  flash('CARD SAVED');
}

// ---------- loop ----------
const STEP = 1 / 120;
let acc = 0;
let last = performance.now();

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  if (toastLife > 0) toastLife -= dt;
  if (banner) banner.age += dt;

  if (VIEW === 'leaderboard') {
    drawBoardView();
    requestAnimationFrame(frame);
    return;
  }

  if (mode === 'play') {
    readInput();
    acc += dt;
    while (acc >= STEP) {
      game.step(STEP);
      if (ghost && ghostBot) { ghostBot.update(); ghost.step(STEP); }
      acc -= STEP;
    }
    if (game.stageIndex !== lastStage && game.phase !== 'over') {
      lastStage = game.stageIndex;
      stageBanner(game.stageIndex);
    }
  } else if (mode === 'attract') {
    idle += dt;
    acc += dt;
    while (acc >= STEP) {
      // The demo plays the first loadout at its real 6.5 s timer so the grade, the coins and the
      // upgrade shelf stay on screen long enough to read; every other stage keeps the bot's pace.
      const holdLoadout = DEMO && game.phase === 'loadout' && game.stageIndex === 1 && game.timeLeft > 0.2;
      if (!holdLoadout) attractBot?.update();
      game.step(STEP);
      acc -= STEP;
    }
    // Demo mode holds on the results screen: the video's ending is the run's own scorecard, not a
    // loop back to the title.
    if (game.phase === 'over') { if (DEMO) { if (mode === 'attract') finishRun(); } else startAttract(); }
    // The skipped stages fired their own clear banners and popups on the way past; drop them so the
    // stage we jump to opens on a clean board.
    fx = newFx();
  } else if (mode === 'results') {
    resultsAge += dt;
    idle += dt;
    if (DEMO) { /* hold the scorecard for the camera */ }
    else if (KIOSK && resultsAge > 30) startAttract();
    else if (!KIOSK && idle > 60) startAttract();
  }
  updateFx(fx, dt);

  if (mode === 'attract' && !DEMO) drawAttract();
  else if (mode === 'results') drawResults();
  else if ((mode === 'play' || (mode === 'attract' && DEMO)) && game.phase === 'loadout') {
    const p = game.players[0];
    const offers = game.offers[0] ?? [];
    drawLoadout(ctx, time, {
      stageIndex: game.stageIndex,
      stageTotal: game.stageCount,
      stageName: STAGES[game.stageIndex].name,
      tagline: STAGES[game.stageIndex].tagline,
      coins: p.coins,
      offers,
      prices: offers.map((d) => priceOf(d, upgradeLevel(p.upgrades, d.id))),
      timeLeft: game.timeLeft,
      total: game.loadoutTime,
      missions: game.missionViews(),
      score: p.score,
      grade: p.grades[game.stageIndex - 1],
      beatenBy: hintSummary(missCounts, 1),
    });
  } else {
    drawGame(ctx, game, ghost, fx, time, {
      versus,
      ghostScore,
      coins: game.players[0].coins,
      stageIndex: game.stageIndex,
      stageTotal: game.stageCount,
      stageName: game.stageDef.name,
      missions: game.missionViews(),
      banner: banner ?? undefined,
      focus: game.players[0].focus,
      maxFocus: game.maxFocusOf(0),
      modifier: MODIFIER_TEXT[game.plan.modifier].name,
      bossHits: game.players[0].bossHits,
      bossName: game.plan.boss === 'gauntlet' ? 'GAUNTLET' : 'LAST STAND',
    });
    if (mode === 'paused' && !DEMO) drawPaused();
  }
  if (toastLife > 0) glowText(ctx, toast, W / 2, 680, 28, COLORS.yellow);
  // The page says which screen it is on, so a recorder can stop at the results screen instead of at a
  // guessed second count. Demo mode restarts itself, so this is the only reliable end signal.
  if (document.body.dataset.phase !== mode) document.body.dataset.phase = mode;
  if (document.body.dataset.game !== game.phase) document.body.dataset.game = game.phase;
  if (document.body.dataset.stage !== String(game.stageIndex)) document.body.dataset.stage = String(game.stageIndex);
  requestAnimationFrame(frame);
}

window.addEventListener('storage', (e) => {
  if (e.key === LB_KEY) board = loadBoard();
  else if (e.key === QUICK_KEY) visitorBoard = loadBoard(undefined, QUICK_KEY);
});
try {
  new BroadcastChannel('htl').onmessage = () => {
    board = loadBoard();
    visitorBoard = loadBoard(undefined, QUICK_KEY);
  };
} catch { /* optional */ }
window.addEventListener('blur', () => { if (mode === 'play' && game.phase !== 'loadout') mode = 'paused'; });
if (KIOSK && document.documentElement.requestFullscreen) {
  window.addEventListener('pointerdown', () => { void document.documentElement.requestFullscreen().catch(() => undefined); }, { once: true });
}
// debug handle for automated screenshots: only with ?debug=1
if (params.get('debug') === '1' || location.hash.includes('debug=1')) {
  (window as unknown as Record<string, unknown>).__htl = {
    get game() { return game; },
    get mode() { return mode; },
    startPlay,
  };
}
if (VIEW !== 'leaderboard') startAttract();
requestAnimationFrame(frame);

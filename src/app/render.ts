import { noiseAt, landLane } from '../sim/plan';
import { COUNTDOWN, laneOf, type Game } from '../sim/game';
import type { Lane, MissionView, Wave } from '../sim/types';
import type { TellKind } from '../sim/hints';
import type { UpgradeDef } from '../sim/upgrades';

export const W = 1280;
export const H = 720;
export const LANE_X = [300, 640, 980];
const TOP = 150;
const BOT = 560;
const CORE_Y = 640;

export interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; shape: 'dot' | 'square';
}
export interface Popup { x: number; y: number; text: string; color: string; life: number; }

export interface Fx {
  particles: Particle[];
  popups: Popup[];
  shake: number;
  smokeAge: number;
  flashAge: number;
  pingAge: number;
  landAge: number;
  confetti: number;
  hitFlash: number;
  shiftAge: number;
  strikeAge: number;
  /** A ghost of the tell that was true on the last lost wave, so the miss shows what was missed. */
  replayAge: number;
  replayLane: Lane;
  replayKind: TellKind | null;
}

export const newFx = (): Fx => ({ particles: [], popups: [], shake: 0, smokeAge: 99, flashAge: 99, pingAge: 99, landAge: 99, confetti: 0, hitFlash: 0, shiftAge: 99, strikeAge: 99, replayAge: 99, replayLane: 1, replayKind: null });

export const COLORS = { bg: '#060b1a', navy: '#0b1633', cyan: '#37e6ff', cyanDim: '#1b6f84', orange: '#ff8a2a', white: '#eaf6ff', yellow: '#ffd23f', red: '#ff4d6d', green: '#5dffa8', violet: '#c9b6ff' };

/** Deterministic cloud layer: visual only. */
const clouds = Array.from({ length: 9 }, (_, i) => ({ x: (i * 173) % W, y: 40 + ((i * 97) % 600), s: 0.6 + ((i * 37) % 10) / 10, v: 6 + (i % 4) * 4 }));

/**
 * First-time tell captions: each tell type is named once per run, at the moment it first appears.
 * A newcomer learns the vocabulary inside the game instead of from a README; a returning player
 * sees each line once and then never again. Visual only: the simulation never reads this.
 */
const seenTells = new Set<string>();
let captionRunKey = '';
const captionQueue: { text: string; x: number; y: number; color: string; prio: number }[] = [];
let activeCaption: { text: string; x: number; y: number; color: string; born: number; prio: number } | null = null;

/** Name a tell the first time it appears, and hold the line on screen for a few seconds. */
let captionsQuiet = false;

function tellCaption(ctx: CanvasRenderingContext2D, key: string, text: string, x: number, y: number, color: string, now: number, prio = 2): void {
  if (captionsQuiet) return;
  if (!seenTells.has(key)) {
    seenTells.add(key);
    captionQueue.push({ text, x, y, color, prio });
    captionQueue.sort((a, b) => a.prio - b.prio);
  }
  // a stronger tell arriving in the same moment takes the line: the noise must not teach first
  if (activeCaption && captionQueue.length && activeCaption.prio > captionQueue[0].prio && now - activeCaption.born < 0.5) {
    captionQueue.push(activeCaption);
    captionQueue.sort((a, b) => a.prio - b.prio);
    activeCaption = null;
  }
  // one line at a time: a queue keeps a second new tell from swallowing the first
  if ((!activeCaption || now - activeCaption.born > 3.2) && captionQueue.length) {
    const next = captionQueue.shift() as { text: string; x: number; y: number; color: string; prio: number };
    activeCaption = { ...next, born: now };
  }
  if (!activeCaption) return;
  const age = now - activeCaption.born;
  if (age > 3.2) { activeCaption = null; return; }
  const alpha = age < 0.18 ? age / 0.18 : age > 2.6 ? Math.max(0, (3.2 - age) / 0.6) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '700 17px system-ui, sans-serif';
  const tw = ctx.measureText(activeCaption.text).width;
  const bw = tw + 36;
  const bx = Math.max(10, Math.min(W - bw - 10, activeCaption.x - bw / 2));
  const by = activeCaption.y;
  ctx.fillStyle = 'rgba(4,9,18,0.88)';
  ctx.strokeStyle = activeCaption.color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(bx, by - 17, bw, 32, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = activeCaption.color;
  ctx.beginPath();
  ctx.arc(bx + 15, by - 1, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText(activeCaption.text, bx + 27, by + 1);
  ctx.restore();
}

export function drawBackground(ctx: CanvasRenderingContext2D, time: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1a3f');
  g.addColorStop(1, '#050913');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#9fdcff';
  for (const c of clouds) {
    const x = ((c.x + time * c.v) % (W + 400)) - 200;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(x + k * 46 * c.s, c.y + (k % 2) * 12, 80 * c.s, 30 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function glowText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = '800'): void {
  ctx.save();
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = size * 0.45;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function plainText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', weight = '600'): void {
  ctx.save();
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Word wrap for card blurbs. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, size: number, weight = '600'): string[] {
  ctx.save();
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

function laneShape(ctx: CanvasRenderingContext2D, lane: number, cx: number, cy: number, r: number): void {
  // colour-blind safe: each lane has its own shape as well as its own place
  ctx.beginPath();
  if (lane === 0) {
    ctx.moveTo(cx - r, cy + r * 0.8); ctx.lineTo(cx + r, cy + r * 0.8); ctx.lineTo(cx, cy - r);
  } else if (lane === 1) {
    ctx.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7);
  } else {
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy);
  }
  ctx.closePath();
}

/** Coin glyph: a small diamond, drawn so it reads at a glance. */
function coinGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = COLORS.yellow;
  ctx.shadowColor = COLORS.yellow;
  ctx.shadowBlur = 12;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

function drawLanes(ctx: CanvasRenderingContext2D, game: Game, time: number): void {
  const w = game.phase === 'wave' ? game.wave : null;
  for (let l = 0; l < 3; l++) {
    const x = LANE_X[l];
    ctx.save();
    ctx.fillStyle = 'rgba(55,230,255,0.05)';
    ctx.strokeStyle = 'rgba(55,230,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 135, TOP, 270, BOT - TOP, 22);
    ctx.fill();
    ctx.stroke();
    // lane pattern: dashes scroll toward the Core
    ctx.strokeStyle = 'rgba(55,230,255,0.12)';
    ctx.setLineDash([14, 22]);
    ctx.lineDashOffset = -time * 30;
    ctx.beginPath();
    ctx.moveTo(x, TOP + 10);
    ctx.lineTo(x, BOT - 10);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // lane label with shape marker
    ctx.fillStyle = 'rgba(55,230,255,0.55)';
    laneShape(ctx, l, x - 70, TOP - 26, 11);
    ctx.fill();
    glowText(ctx, ['LEFT', 'MID', 'RIGHT'][l], x + 8, TOP - 26, 22, 'rgba(160,230,255,0.9)', 'center', '700');
    // buy pips (shape-coded): 1 to 3 diamonds. FOG hides them: the smoke is the only tell.
    if (w && game.plan.modifier !== 'fog') {
      const n = w.buy[l];
      if (n > 0) tellCaption(ctx, 'pips', 'PIPS = how heavy the buy is', x, TOP + 60, COLORS.orange, time, 1);
      for (let i = 0; i < 3; i++) {
        const px = x - 40 + i * 40;
        ctx.save();
        ctx.translate(px, TOP + 28);
        ctx.rotate(Math.PI / 4);
        if (i < n) { ctx.fillStyle = COLORS.orange; ctx.fillRect(-9, -9, 18, 18); }
        else { ctx.strokeStyle = 'rgba(255,138,42,0.4)'; ctx.lineWidth = 2; ctx.strokeRect(-9, -9, 18, 18); }
        ctx.restore();
      }
    }
  }
}

/** After a lost wave, the true tell is drawn again in its own lane for two seconds, dimmed. */
function drawTellReplay(ctx: CanvasRenderingContext2D, fx: Fx): void {
  if (fx.replayKind === null || fx.replayAge > 2.2) return;
  const x = LANE_X[fx.replayLane];
  const fade = Math.max(0, 1 - fx.replayAge / 2.2);
  const y = TOP + 210;
  ctx.save();
  ctx.globalAlpha = 0.6 * fade;
  if (fx.replayKind === 'smoke' || fx.replayKind === 'pips' || fx.replayKind === 'boss') {
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 ? '#b8c7d9' : '#8aa0b8';
      ctx.beginPath();
      ctx.arc(x + Math.sin(k * 1.9) * 44, y + Math.cos(k * 2.1) * 34, 22 + (k % 3) * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (fx.replayKind === 'pips') {
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(x - 40 + i * 40, TOP + 28);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = COLORS.orange;
      ctx.fillRect(-8, -8, 16, 16);
      ctx.restore();
    }
  }
  if (fx.replayKind === 'sidestep') {
    ctx.fillStyle = COLORS.violet;
    for (let i = 0; i < 3; i++) {
      const cy = y - 46 + i * 34;
      ctx.beginPath();
      ctx.moveTo(x - 26, cy - 12);
      ctx.lineTo(x + 26, cy);
      ctx.lineTo(x - 26, cy + 12);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (fx.replayKind === 'rush') {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 52, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = COLORS.white;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(x, y, 84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = fade;
  glowText(ctx, 'THE TELL WAS HERE', x, y + 118, 22, 'rgba(234,246,255,0.9)', 'center', '700');
  ctx.globalAlpha = 1;
}

function drawTells(ctx: CanvasRenderingContext2D, game: Game, fx: Fx, time: number): void {
  const w = game.phase === 'wave' ? game.wave : null;
  if (!w) return;
  const t = game.t;
  const truth = landLane(w);
  // footstep ripples: flicker with noise intensity. BLACKOUT kills them, so the smoke and pips carry the read.
  const ripples = game.plan.modifier !== 'blackout';
  for (const l of [0, 1, 2] as Lane[]) {
    if (!ripples) break;
    const n = noiseAt(w, l, t);
    const x = LANE_X[l];
    if (n > 0.45) tellCaption(ctx, 'ripples', 'RIPPLES = noise, not the truth', x, TOP + 60, COLORS.white, time, 3);
    for (let i = 0; i < 3; i++) {
      const phase = (time * 1.6 + i / 3 + l * 0.17) % 1;
      const y = TOP + 120 + i * 90;
      ctx.save();
      ctx.globalAlpha = Math.max(0, n * (1 - phase) * 0.9);
      ctx.strokeStyle = COLORS.white;
      ctx.lineWidth = 2 + n * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(i * 2.3 + l) * 40, y, 14 + phase * 46 * n + 6, (14 + phase * 46 * n + 6) * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // smoke puff: the strongest tell. A split shows two of them, one real and one fake.
  if (fx.smokeAge < 2.2) {
    const a = fx.smokeAge;
    const lanes: Lane[] = w.type === 'rush' ? [] : w.doubleSmoke && w.baitLane !== null ? [w.realLane, w.baitLane] : [w.realLane];
    for (const lane of lanes) {
      const x = LANE_X[lane];
      tellCaption(ctx, 'smoke', 'SMOKE = the real lane', x, TOP + 60, COLORS.white, time, 0);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.75 - a * 0.28);
      for (let k = 0; k < 7; k++) {
        ctx.fillStyle = k % 2 ? '#b8c7d9' : '#8aa0b8';
        ctx.beginPath();
        ctx.arc(x + Math.sin(k * 1.9) * 50 * (0.5 + a * 0.4), TOP + 210 + Math.cos(k * 2.1) * 40 - a * 8, 28 + a * 22 + (k % 3) * 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = COLORS.white;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(x, TOP + 210, 92 + a * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // a rush has no smoke: one hard flash in the real lane, then it is already on you
  if (w.type === 'rush' && fx.smokeAge < 0.55) {
    const a = fx.smokeAge;
    const x = LANE_X[w.realLane];
    tellCaption(ctx, 'rush', 'RUSH = 2.7s, get there now', x, TOP + 60, COLORS.orange, time, 0);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - a / 0.55);
    ctx.fillStyle = '#fff';
    ctx.shadowColor = COLORS.orange;
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.arc(x, TOP + 190, 46 + a * 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // flash pop in the bait lane (shape: starburst, bright white). MIRROR fires it in the real lane too.
  if (fx.flashAge < 0.7 && w.baitLane !== null) {
    const a = fx.flashAge;
    const lanes: Lane[] = w.mirrorFlash ? [w.baitLane, w.realLane] : [w.baitLane];
    for (const lane of lanes) {
      const x = LANE_X[lane];
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - a / 0.7);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 40 : 110 * (0.5 + a);
        const ang = (i / 16) * Math.PI * 2;
        ctx.lineTo(x + Math.cos(ang) * r, TOP + 200 + Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // exact intel ping: a green target marker (shape: crosshair)
  if (fx.pingAge < 1.6) {
    const a = fx.pingAge;
    const x = LANE_X[w.realLane];
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - a / 1.6);
    ctx.strokeStyle = COLORS.green;
    ctx.lineWidth = 4;
    const r = 34 + Math.sin(a * 12) * 4;
    ctx.beginPath(); ctx.arc(x, TOP + 120, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r - 12, TOP + 120); ctx.lineTo(x + r + 12, TOP + 120); ctx.moveTo(x, TOP + 120 - r - 12); ctx.lineTo(x, TOP + 120 + r + 12); ctx.stroke();
    ctx.restore();
  }

  // flanker: an arrow cue at the sidestep, so the move is announced before it happens
  if (w.shiftLane !== null && w.shiftAt >= 0) {
    const cueAt = w.shiftAt - 0.45;
    if (t >= cueAt) {
      const x0 = LANE_X[w.realLane];
      const x1 = LANE_X[w.shiftLane];
      const dir = Math.sign(x1 - x0);
      const y = TOP + 300;
      const pulse = 0.55 + 0.45 * Math.sin(time * 14);
      ctx.save();
      ctx.globalAlpha = t >= w.shiftAt ? 0.9 : pulse;
      ctx.strokeStyle = COLORS.violet;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let k = 0; k < 2; k++) {
        const bx = x0 + dir * (60 + k * 46);
        ctx.moveTo(bx, y - 26);
        ctx.lineTo(bx + dir * 30, y);
        ctx.lineTo(bx, y + 26);
      }
      ctx.stroke();
      ctx.restore();
      glowText(ctx, 'SIDESTEP', x0 + (x1 - x0) / 2, y - 58, 20, COLORS.violet, 'center', '700');
    }
  }

  // armoured push: a plate ring on the landing lane, and a parry window that closes
  if (w.parry) {
    const x = LANE_X[truth];
    tellCaption(ctx, 'plate', 'ARMOURED = hold, or parry the last 0.5s', x, TOP + 60, COLORS.violet, time, 1);
    ctx.save();
    ctx.strokeStyle = 'rgba(201,182,255,0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 10]);
    ctx.lineDashOffset = -time * 20;
    ctx.beginPath();
    ctx.roundRect(x - 120, TOP + 60, 240, BOT - TOP - 110, 18);
    ctx.stroke();
    ctx.restore();
    const window = w.duration - t;
    if (window <= 0.9) {
      const r = 30 + (window / 0.9) * 90;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = COLORS.violet;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(x, BOT - 40, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      glowText(ctx, 'PARRY', x, BOT - 40, 22, COLORS.violet, 'center', '800');
    }
  }

  // a strike beam, fired up the lane the player is standing in
  if (fx.strikeAge < 0.35) {
    const a = fx.strikeAge;
    const x = LANE_X[Math.max(0, Math.min(2, Math.round(game.players[0].pos)))] as number;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - a / 0.35);
    const g = ctx.createLinearGradient(0, BOT, 0, TOP);
    g.addColorStop(0, COLORS.yellow);
    g.addColorStop(1, 'rgba(255,210,63,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 12, TOP, 24, BOT - TOP);
    ctx.restore();
  }

  // the push itself: an orange wedge sprints down the lane it is really in
  const run = Math.max(0, (t - (w.duration - 0.7)) / 0.7);
  if (run > 0) {
    const x = LANE_X[truth];
    const y = TOP + run * (CORE_Y - TOP - 40);
    ctx.save();
    ctx.fillStyle = w.type === 'boss' ? COLORS.red : COLORS.orange;
    ctx.shadowColor = ctx.fillStyle as string;
    ctx.shadowBlur = 24;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 34, y + 26);
      ctx.lineTo(x + i * 34 - 16, y - 12);
      ctx.lineTo(x + i * 34 + 16, y - 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCore(ctx: CanvasRenderingContext2D, x: number, hits: number, maxHits: number, time: number, fx: Fx, label: string): void {
  ctx.save();
  const pulse = 1 + Math.sin(time * 4) * 0.03;
  ctx.translate(x, CORE_Y);
  ctx.scale(pulse, pulse);
  const hurt = hits / maxHits;
  ctx.shadowColor = hurt > 0.6 ? COLORS.red : COLORS.cyan;
  ctx.shadowBlur = 28;
  ctx.fillStyle = hurt > 0.6 ? '#3a1020' : '#0f2a4d';
  ctx.strokeStyle = hurt > 0.6 ? COLORS.red : COLORS.cyan;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 30);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // remaining core hits as cells
  const cells = Math.min(5, maxHits);
  for (let i = 0; i < cells; i++) {
    ctx.fillStyle = i < maxHits - hits ? COLORS.cyan : 'rgba(255,77,109,0.8)';
    ctx.fillRect(x - (cells * 32) / 2 + i * 32 + 3, CORE_Y + 44, 26, 8);
  }
  if (fx.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,77,109,${fx.hitFlash * 0.4})`;
    ctx.fillRect(0, 0, W, H);
  }
  glowText(ctx, label, x, CORE_Y - 52, 16, 'rgba(160,230,255,0.7)', 'center', '700');
}

function drawToken(ctx: CanvasRenderingContext2D, pos: number, i: number, alive: boolean, ghost: boolean, time: number, vs = false): void {
  const x = LANE_X[0] + (LANE_X[2] - LANE_X[0]) * (pos / 2) + (vs ? (i === 1 ? 30 : -30) : 0);
  const y = BOT - 36;
  ctx.save();
  ctx.globalAlpha = ghost ? 0.28 : alive ? 1 : 0.25;
  const col = ghost ? COLORS.violet : i === 0 ? COLORS.cyan : COLORS.yellow;
  ctx.shadowColor = col;
  ctx.shadowBlur = ghost ? 8 : 24;
  ctx.fillStyle = col;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = ghost ? 2 : 3;
  ctx.beginPath();
  if (i === 1 && !ghost) ctx.rect(x - 22, y - 22, 44, 44);
  else ctx.arc(x, y, 22 + Math.sin(time * 8) * (ghost ? 0 : 1), 0, Math.PI * 2);
  ctx.fill();
  if (!ghost) ctx.stroke();
  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, fx: Fx): void {
  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    if (p.shape === 'square') ctx.fillRect(p.x, p.y, p.size, p.size);
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // A boss phase can fire a parry, a strike and a stage clear at once, and three popups drawn on the
  // same band are unreadable. Each popup is measured and nudged up until it clears the ones already
  // placed this frame, so the newest line always stays legible.
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  ctx.save();
  ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
  for (const p of [...fx.popups].sort((a, b) => a.y - b.y)) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    const half = ctx.measureText(p.text).width / 2 + 8;
    let y = p.y;
    for (let guard = 0; guard < 6; guard++) {
      const box = { x0: p.x - half, x1: p.x + half, y0: y - 21, y1: y + 17 };
      const hit = placed.find((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0);
      if (hit === undefined) {
        placed.push(box);
        break;
      }
      y = hit.y0 - 26;
    }
    glowText(ctx, p.text, p.x, y, 34, p.color);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function updateFx(fx: Fx, dt: number): void {
  fx.smokeAge += dt; fx.flashAge += dt; fx.pingAge += dt; fx.landAge += dt; fx.shiftAge += dt; fx.strikeAge += dt;
  fx.shake = Math.max(0, fx.shake - dt * 2.4);
  fx.hitFlash = Math.max(0, fx.hitFlash - dt * 2.5);
  for (const p of fx.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const p of fx.popups) { p.y -= 40 * dt; p.life -= dt; }
  fx.popups = fx.popups.filter((p) => p.life > 0);
}

export function burst(fx: Fx, x: number, y: number, color: string, n: number, speed = 240): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + i * 0.37;
    const s = speed * (0.4 + ((i * 53) % 10) / 14);
    fx.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0.8, max: 0.8, color, size: 3 + (i % 3), shape: i % 2 ? 'dot' : 'square' });
  }
}

export function confetti(fx: Fx): void {
  const cols = [COLORS.cyan, COLORS.orange, COLORS.yellow, COLORS.green, '#fff'];
  for (let i = 0; i < 90; i++) {
    fx.particles.push({ x: (i * 97) % W, y: -20 - ((i * 31) % 200), vx: ((i * 13) % 120) - 60, vy: 80 + ((i * 17) % 160), life: 2.6, max: 2.6, color: cols[i % cols.length], size: 6 + (i % 4), shape: 'square' });
  }
}

export interface HudOpts {
  versus: boolean;
  ghostScore: number | null;
  coins?: number;
  stageIndex?: number;
  stageTotal?: number;
  stageName?: string;
  missions?: MissionView[];
  banner?: { title: string; sub: string; age: number };
  hideHud?: boolean;
  hideCountdown?: boolean;
  /** Attract screen: the live game behind the title is ambience, so its teaching captions stay off. */
  hideCaptions?: boolean;
  focus?: number;
  maxFocus?: number;
  modifier?: string;
  bossHits?: number;
  bossName?: string;
  grade?: string;
}

export function drawGame(ctx: CanvasRenderingContext2D, game: Game, ghost: Game | null, fx: Fx, time: number, opts: HudOpts): void {
  // a new run starts at stage 1 wave 1: that is when the first-time captions are armed again
  if (game.stageIndex === 0 && game.index === 0 && game.phase === 'wave') {
    if (captionRunKey !== 'run') { seenTells.clear(); captionQueue.length = 0; activeCaption = null; captionRunKey = 'run'; }
  } else if (game.stageIndex !== 0 || game.index !== 0) {
    captionRunKey = '';
  }
  captionsQuiet = !!opts.hideCaptions;
  ctx.save();
  if (fx.shake > 0) ctx.translate(Math.sin(time * 90) * fx.shake * 14, Math.cos(time * 77) * fx.shake * 10);
  drawBackground(ctx, time);
  drawLanes(ctx, game, time);
  if (opts.bossHits !== undefined && game.wave?.type === 'boss') drawBossBar(ctx, opts.bossHits, time, opts.bossName ?? 'LAST STAND');
  drawTells(ctx, game, fx, time);
  drawTellReplay(ctx, fx);
  if (opts.versus) {
    drawCore(ctx, 640 - 90, game.players[0].hits, game.maxHitsOf(0), time, fx, 'P1 CORE');
    drawCore(ctx, 640 + 90, game.players[1].hits, game.maxHitsOf(1), time, fx, 'P2 CORE');
  } else {
    drawCore(ctx, 640, game.players[0].hits, game.maxHitsOf(0), time, fx, 'CORE');
  }
  if (ghost) drawToken(ctx, ghost.players[0].pos, 0, true, true, time);
  game.players.forEach((p, i) => drawToken(ctx, p.pos, i, p.alive, false, time, opts.versus));
  drawParticles(ctx, fx);
  ctx.restore();
  if (!opts.hideHud) drawHud(ctx, game, opts);
  if (opts.banner && opts.banner.age < 2.6) drawStageBanner(ctx, opts.banner.title, opts.banner.sub, opts.banner.age);
  captionsQuiet = false;
  if (game.phase === 'countdown' && !opts.hideCountdown) {
    const n = Math.ceil(COUNTDOWN - game.t);
    // One guidance line inside the stage plate, and the number on its own line below it, so the
    // stage title is never covered and two guidance texts never share a spot.
    glowText(ctx, 'Read the tells. Be in the right lane when they land.', W / 2, H / 2 - 2, 26, COLORS.white, 'center', '600');
    // The first countdown of a run names the three tells, so the first wave is not the first time
    // a newcomer hears the words.
    if (game.stageIndex === 0 && game.index === 0) {
      glowText(ctx, 'SMOKE = real lane   ·   PIPS = how heavy   ·   RIPPLES = noise', W / 2, H / 2 + 34, 24, COLORS.yellow, 'center', '700');
    }
    // The number is the last line of the plate: its own space, clear of the title and the lane.
    glowText(ctx, n > 0 ? String(n) : 'GO', W / 2, H / 2 + 82, 60, COLORS.cyan);
  }
}

/** LAST STAND boss: three phase segments beside the stage title, so nothing else is covered. */
function drawBossBar(ctx: CanvasRenderingContext2D, hits: number, time: number, name: string): void {
  const segW = 42;
  const gap = 6;
  const x0 = W / 2 + 150;
  const y = 15;
  for (let i = 0; i < 3; i++) {
    const x = x0 + i * (segW + gap);
    const broken = i < hits;
    ctx.save();
    ctx.fillStyle = broken ? 'rgba(93,255,168,0.25)' : 'rgba(255,77,109,0.3)';
    ctx.strokeStyle = broken ? COLORS.green : COLORS.red;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, segW, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  const pulse = 0.55 + 0.45 * Math.sin(time * 6);
  if (hits >= 3) glowText(ctx, 'BROKEN', x0 + 3 * (segW + gap) + 8, y + 6, 14, COLORS.green, 'left', '800');
  else {
    ctx.globalAlpha = pulse;
    glowText(ctx, `${name} ${hits + 1}/3`, x0 + 3 * (segW + gap) + 8, y + 6, 13, COLORS.red, 'left', '700');
    ctx.globalAlpha = 1;
  }
}

function drawHud(ctx: CanvasRenderingContext2D, game: Game, opts: HudOpts): void {
  const w: Wave | null = game.wave;
  const stageIdx = opts.stageIndex ?? game.stageIndex;
  const stageTotal = opts.stageTotal ?? 5;
  const stageName = opts.stageName ?? game.stageDef.name;
  const wi = Math.min(game.waves.length, game.index + (game.phase === 'wave' ? 1 : 0));

  // top: stage and wave progress
  glowText(ctx, `STAGE ${stageIdx + 1}/${stageTotal}  ${stageName}`, W / 2, 22, 21, 'rgba(160,230,255,0.9)', 'center', '700');
  if (game.phase === 'wave' && w) {
    const f = Math.max(0, 1 - game.t / w.duration);
    ctx.fillStyle = 'rgba(55,230,255,0.15)';
    ctx.fillRect(W / 2 - 190, 40, 380, 5);
    ctx.fillStyle = f < 0.25 ? COLORS.red : COLORS.cyan;
    ctx.fillRect(W / 2 - 190, 40, 380 * f, 5);
  } else {
    ctx.fillStyle = 'rgba(55,230,255,0.12)';
    ctx.fillRect(W / 2 - 190, 40, 380, 5);
  }
  plainText(ctx, `WAVE ${wi}/${game.waves.length}`, W / 2, 58, 14, 'rgba(160,230,255,0.6)', 'center', '700');

  // mission chips
  if (opts.missions && opts.missions.length) drawMissionChips(ctx, opts.missions);

  if (opts.versus) {
    game.players.forEach((p, i) => {
      const x = i === 0 ? 40 : W - 40;
      const al: CanvasTextAlign = i === 0 ? 'left' : 'right';
      glowText(ctx, `P${i + 1}`, x, 36, 24, i === 0 ? COLORS.cyan : COLORS.yellow, al);
      glowText(ctx, String(p.score), x, 84, 52, COLORS.white, al);
      glowText(ctx, p.combo > 1 ? `x${Math.min(5, 1 + Math.floor(p.combo / 2))} COMBO` : '', x, 126, 22, COLORS.orange, al);
    });
  } else {
    const p = game.players[0];
    glowText(ctx, 'SCORE', 40, 30, 20, 'rgba(160,230,255,0.7)', 'left', '700');
    glowText(ctx, String(p.score), 40, 76, 54, COLORS.white, 'left');
    if (p.combo > 1) glowText(ctx, `x${Math.min(5, 1 + Math.floor(p.combo / 2))} COMBO`, 40, 120, 26, COLORS.orange, 'left');
    if (opts.ghostScore !== null && opts.ghostScore !== undefined) glowText(ctx, `COACH ${opts.ghostScore}`, W - 40, 26, 20, COLORS.violet, 'right', '700');
    const coins = opts.coins ?? p.coins;
    coinGlyph(ctx, W - 96, 58, 8);
    glowText(ctx, String(coins), W - 78, 58, 30, COLORS.yellow, 'left');
    // focus charges: one diamond per STRIKE you are holding
    const focus = opts.focus ?? p.focus;
    const maxFocus = opts.maxFocus ?? 1;
    plainText(ctx, 'FOCUS', W - 40, 88, 14, 'rgba(255,210,63,0.85)', 'right', '700');
    for (let i = 0; i < maxFocus; i++) {
      ctx.save();
      ctx.translate(W - 96 - (maxFocus - 1 - i) * 30 + 30, 116);
      ctx.rotate(Math.PI / 4);
      if (i < focus) { ctx.fillStyle = COLORS.yellow; ctx.shadowColor = COLORS.yellow; ctx.shadowBlur = 14; ctx.fillRect(-8, -8, 16, 16); }
      else { ctx.strokeStyle = 'rgba(255,210,63,0.45)'; ctx.lineWidth = 2; ctx.strokeRect(-8, -8, 16, 16); }
      ctx.restore();
    }
    if (opts.modifier && opts.modifier !== 'NONE') glowText(ctx, opts.modifier, W - 40, 152, 17, COLORS.violet, 'right', '700');
  }
  // pause hint
  ctx.fillStyle = 'rgba(160,230,255,0.45)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(opts.ghostScore !== null && opts.ghostScore !== undefined ? 'P pause   M mute   ·   COACH is the bot to beat' : 'P pause   M mute', W - 20, H - 14);
}

function drawMissionChips(ctx: CanvasRenderingContext2D, missions: MissionView[]): void {
  const chipW = 248;
  const gap = 8;
  const totalW = missions.length * chipW + (missions.length - 1) * gap;
  const x0 = W / 2 - totalW / 2;
  missions.forEach((m, i) => {
    const x = x0 + i * (chipW + gap);
    const y = 80;
    ctx.save();
    ctx.fillStyle = m.done ? 'rgba(93,255,168,0.12)' : 'rgba(55,230,255,0.07)';
    ctx.strokeStyle = m.done ? 'rgba(93,255,168,0.6)' : 'rgba(55,230,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, chipW, 28, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    const status = m.done ? '✓' : m.binary ? '·' : `${m.progress}/${m.target}`;
    plainText(ctx, m.text, x + 11, y + 15, 13, m.done ? COLORS.green : 'rgba(200,235,255,0.85)', 'left', '700');
    plainText(ctx, status, x + chipW - 11, y + 15, 13, m.done ? COLORS.green : 'rgba(160,230,255,0.7)', 'right', '700');
  });
}

export function drawStageBanner(ctx: CanvasRenderingContext2D, title: string, sub: string, age: number): void {
  const fadeIn = Math.min(1, age / 0.25);
  const fadeOut = Math.max(0, Math.min(1, (2.6 - age) / 0.5));
  const a = Math.min(fadeIn, fadeOut);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(4,8,20,0.55)';
  ctx.fillRect(0, H / 2 - 120, W, 240);
  glowText(ctx, title, W / 2, H / 2 - 64, 76, COLORS.cyan);
  if (sub) glowText(ctx, sub, W / 2, H / 2 + 2, 26, COLORS.white, 'center', '600');
  ctx.restore();
}

export interface LoadoutOpts {
  stageIndex: number;
  stageTotal: number;
  stageName: string;
  tagline: string;
  coins: number;
  offers: UpgradeDef[];
  prices: number[];
  timeLeft: number;
  total: number;
  missions: MissionView[];
  score: number;
  grade?: string;
  /** What beat the player so far, e.g. "BEATEN BY  SMOKE x2". Empty on a clean run. */
  beatenBy?: string;
}

/** Between-stage loadout: three upgrade cards bought with coins earned in play. */
export function drawLoadout(ctx: CanvasRenderingContext2D, time: number, o: LoadoutOpts): void {
  drawBackground(ctx, time);
  glowText(ctx, `STAGE ${o.stageIndex} CLEARED${o.grade ? `  ·  GRADE ${o.grade}` : ''}`, W / 2, 78, 48, COLORS.green);
  glowText(ctx, `NEXT: STAGE ${o.stageIndex + 1}/${o.stageTotal}  ${o.stageName}`, W / 2, 130, 26, COLORS.cyan, 'center', '700');
  plainText(ctx, o.tagline, W / 2, 162, 19, 'rgba(160,230,255,0.8)', 'center', '600');

  coinGlyph(ctx, W / 2 - 78, 202, 11);
  glowText(ctx, `${o.coins} COINS`, W / 2 - 52, 202, 30, COLORS.yellow, 'left');
  plainText(ctx, `SCORE ${o.score}`, W / 2 + 150, 202, 20, 'rgba(200,235,255,0.8)', 'left', '700');
  // Mid-run teaching: the pause between stages is the moment a player can act on what beat them.
  if (o.beatenBy) glowText(ctx, o.beatenBy, 40, H - 46, 20, COLORS.orange, 'left', '700');

  // stage mission recap, one compact row under the coins
  if (o.missions.length) {
    const cw = 250;
    const cg = 8;
    const cx0 = W / 2 - (o.missions.length * cw + (o.missions.length - 1) * cg) / 2;
    o.missions.forEach((m, i) => {
      const cx = cx0 + i * (cw + cg);
      plainText(ctx, `${m.done ? '✓' : '·'} ${m.text}`, cx + cw / 2, 232, 14, m.done ? COLORS.green : 'rgba(200,235,255,0.6)', 'center', '700');
    });
  }

  const cardW = 300;
  const cardH = 290;
  const gap = 40;
  const x0 = W / 2 - (o.offers.length * cardW + (o.offers.length - 1) * gap) / 2;
  o.offers.forEach((def, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 262;
    const price = o.prices[i];
    const afford = o.coins >= price;
    ctx.save();
    ctx.fillStyle = afford ? 'rgba(12,32,64,0.95)' : 'rgba(12,20,34,0.85)';
    ctx.strokeStyle = afford ? COLORS.cyan : 'rgba(120,150,180,0.35)';
    ctx.lineWidth = afford ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 18);
    ctx.fill();
    ctx.stroke();
    // key badge
    ctx.fillStyle = afford ? COLORS.cyan : 'rgba(120,150,180,0.4)';
    ctx.beginPath();
    ctx.roundRect(x + 14, y + 14, 34, 34, 9);
    ctx.fill();
    ctx.restore();
    plainText(ctx, String(i + 1), x + 31, y + 32, 20, '#04121f', 'center', '800');

    const lines = wrap(ctx, def.blurb, cardW - 44, 16, '600');
    glowText(ctx, def.name, x + cardW / 2, y + 82, 21, afford ? COLORS.white : 'rgba(200,220,240,0.6)');
    lines.forEach((line, k) => plainText(ctx, line, x + cardW / 2, y + 120 + k * 22, 16, afford ? 'rgba(180,225,255,0.9)' : 'rgba(150,175,200,0.7)', 'center', '600'));

    coinGlyph(ctx, x + cardW / 2 - 34, y + cardH - 44, 9);
    glowText(ctx, String(price), x + cardW / 2 - 14, y + cardH - 44, 28, afford ? COLORS.yellow : COLORS.red, 'left');
    if (!afford) plainText(ctx, 'not enough coins', x + cardW / 2, y + cardH - 14, 14, 'rgba(255,120,140,0.85)', 'center', '700');
  });

  // timer bar
  const f = Math.max(0, Math.min(1, o.timeLeft / o.total));
  ctx.fillStyle = 'rgba(55,230,255,0.15)';
  ctx.fillRect(W / 2 - 240, H - 74, 480, 8);
  ctx.fillStyle = f < 0.3 ? COLORS.orange : COLORS.cyan;
  ctx.fillRect(W / 2 - 240, H - 74, 480 * f, 8);
  plainText(ctx, 'PRESS 1 2 3 TO BUY   ·   ENTER TO SKIP', W / 2, H - 40, 18, 'rgba(160,230,255,0.85)', 'center', '700');
}

export function drawAchievementCard(ctx: CanvasRenderingContext2D, score: number, rank: string, accuracy: number, reads: number, bestCombo: number, url: string, stage = ''): void {
  drawBackground(ctx, 3);
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  glowText(ctx, 'HOLD THE LINE', W / 2, 110, 80, COLORS.cyan);
  glowText(ctx, rank, W / 2, 250, 116, COLORS.orange);
  glowText(ctx, `${score} POINTS`, W / 2, 370, 68, COLORS.white);
  glowText(ctx, `Accuracy ${accuracy}%   Reads ${reads}   Best combo x${bestCombo}`, W / 2, 450, 32, 'rgba(160,230,255,0.9)', 'center', '600');
  if (stage) glowText(ctx, stage, W / 2, 510, 28, COLORS.yellow, 'center', '700');
  glowText(ctx, url, W / 2, 620, 26, 'rgba(160,230,255,0.7)', 'center', '600');
}

export { laneOf, laneShape, coinGlyph, plainText, wrap };

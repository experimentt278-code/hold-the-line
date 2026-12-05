import { noiseAt } from '../sim/plan';
import { MAX_HITS, COUNTDOWN, laneOf, type Game } from '../sim/game';
import type { Lane, Wave } from '../sim/types';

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
}

export const newFx = (): Fx => ({ particles: [], popups: [], shake: 0, smokeAge: 99, flashAge: 99, pingAge: 99, landAge: 99, confetti: 0, hitFlash: 0 });

export const COLORS = { bg: '#060b1a', navy: '#0b1633', cyan: '#37e6ff', cyanDim: '#1b6f84', orange: '#ff8a2a', white: '#eaf6ff', yellow: '#ffd23f', red: '#ff4d6d', green: '#5dffa8' };

/** Deterministic cloud layer: visual only. */
const clouds = Array.from({ length: 9 }, (_, i) => ({ x: (i * 173) % W, y: 40 + ((i * 97) % 600), s: 0.6 + ((i * 37) % 10) / 10, v: 6 + (i % 4) * 4 }));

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

function glowText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = '800'): void {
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
export { glowText };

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
    // buy pips (shape-coded): 1 to 3 diamonds
    if (w) {
      const n = w.buy[l];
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

function drawTells(ctx: CanvasRenderingContext2D, game: Game, fx: Fx, time: number): void {
  const w = game.phase === 'wave' ? game.wave : null;
  if (!w) return;
  const t = game.t;
  // footstep ripples: flicker with noise intensity
  for (const l of [0, 1, 2] as Lane[]) {
    const n = noiseAt(w, l, t);
    const x = LANE_X[l];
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
  // smoke puff in the real lane (shape: soft cloud with ring)
  if (fx.smokeAge < 2.2) {
    const a = fx.smokeAge;
    const x = LANE_X[w.realLane];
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
  // flash pop in the bait lane (shape: starburst, bright white)
  if (fx.flashAge < 0.7 && w.baitLane !== null) {
    const a = fx.flashAge;
    const x = LANE_X[w.baitLane];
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
  // the push itself: orange wedge sprints down the real lane in the last 0.7 s
  const run = Math.max(0, (t - (w.duration - 0.7)) / 0.7);
  if (run > 0) {
    const x = LANE_X[w.realLane];
    const y = TOP + run * (CORE_Y - TOP - 40);
    ctx.save();
    ctx.fillStyle = COLORS.orange;
    ctx.shadowColor = COLORS.orange;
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

function drawCore(ctx: CanvasRenderingContext2D, x: number, hits: number, time: number, fx: Fx, label: string): void {
  ctx.save();
  const pulse = 1 + Math.sin(time * 4) * 0.03;
  ctx.translate(x, CORE_Y);
  ctx.scale(pulse, pulse);
  const hurt = hits / MAX_HITS;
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
  // core hits as three cells
  for (let i = 0; i < MAX_HITS; i++) {
    ctx.fillStyle = i < MAX_HITS - hits ? COLORS.cyan : 'rgba(255,77,109,0.8)';
    ctx.fillRect(x - 45 + i * 32, CORE_Y + 44, 26, 8);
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
  const col = ghost ? '#c9b6ff' : i === 0 ? COLORS.cyan : COLORS.yellow;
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
  for (const p of fx.popups) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    glowText(ctx, p.text, p.x, p.y, 34, p.color);
  }
  ctx.globalAlpha = 1;
}

export function updateFx(fx: Fx, dt: number): void {
  fx.smokeAge += dt; fx.flashAge += dt; fx.pingAge += dt; fx.landAge += dt;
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

export interface HudOpts { versus: boolean; ghostScore: number | null; }

export function drawGame(ctx: CanvasRenderingContext2D, game: Game, ghost: Game | null, fx: Fx, time: number, opts: HudOpts): void {
  ctx.save();
  if (fx.shake > 0) ctx.translate(Math.sin(time * 90) * fx.shake * 14, Math.cos(time * 77) * fx.shake * 10);
  drawBackground(ctx, time);
  drawLanes(ctx, game, time);
  drawTells(ctx, game, fx, time);
  if (opts.versus) {
    drawCore(ctx, 640 - 90, game.players[0].hits, time, fx, 'P1 CORE');
    drawCore(ctx, 640 + 90, game.players[1].hits, time, fx, 'P2 CORE');
  } else {
    drawCore(ctx, 640, game.players[0].hits, time, fx, 'CORE');
  }
  if (ghost) drawToken(ctx, ghost.players[0].pos, 0, true, true, time);
  game.players.forEach((p, i) => drawToken(ctx, p.pos, i, p.alive, false, time, opts.versus));
  drawParticles(ctx, fx);
  ctx.restore();
  drawHud(ctx, game, opts);
  if (game.phase === 'countdown') {
    const n = Math.ceil(COUNTDOWN - game.t);
    glowText(ctx, n > 0 ? String(n) : 'GO', W / 2, H / 2 - 40, 180, COLORS.cyan);
    glowText(ctx, 'Read the tells. Be in the right lane when they land.', W / 2, H / 2 + 70, 30, COLORS.white, 'center', '600');
  }
}

function drawHud(ctx: CanvasRenderingContext2D, game: Game, opts: HudOpts): void {
  const w: Wave | null = game.wave;
  const heatLabel = `HEAT ${Math.min(3, (w ? w.heat : 2) + 1)}/3`;
  const wi = Math.min(game.waves.length, game.index + (game.phase === 'wave' ? 1 : 0));
  glowText(ctx, `${heatLabel}   WAVE ${wi}/${game.waves.length}`, W / 2, 28, 22, 'rgba(160,230,255,0.85)', 'center', '700');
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
    if (opts.ghostScore !== null) glowText(ctx, `COACH ${opts.ghostScore}`, W - 40, 30, 22, '#c9b6ff', 'right', '700');
  }
  // countdown bar to the push
  if (game.phase === 'wave' && w) {
    const f = Math.max(0, 1 - game.t / w.duration);
    ctx.fillStyle = 'rgba(55,230,255,0.15)';
    ctx.fillRect(W / 2 - 200, 52, 400, 10);
    ctx.fillStyle = f < 0.25 ? COLORS.red : COLORS.cyan;
    ctx.fillRect(W / 2 - 200, 52, 400 * f, 10);
  }
  // pause hint
  ctx.fillStyle = 'rgba(160,230,255,0.45)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('P pause   M mute', W - 20, H - 14);
}

export function drawAchievementCard(ctx: CanvasRenderingContext2D, score: number, rank: string, accuracy: number, reads: number, bestCombo: number, url: string): void {
  drawBackground(ctx, 3);
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  glowText(ctx, 'HOLD THE LINE', W / 2, 120, 84, COLORS.cyan);
  glowText(ctx, rank, W / 2, 260, 120, COLORS.orange);
  glowText(ctx, `${score} POINTS`, W / 2, 380, 70, COLORS.white);
  glowText(ctx, `Accuracy ${accuracy}%   Reads ${reads}   Best combo x${bestCombo}`, W / 2, 470, 34, 'rgba(160,230,255,0.9)', 'center', '600');
  glowText(ctx, url, W / 2, 620, 28, 'rgba(160,230,255,0.7)', 'center', '600');
}

export { laneOf, laneShape };

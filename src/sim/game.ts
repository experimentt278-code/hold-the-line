import { flatWaves, buildPlan, REST } from './plan';
import type { Lane, Plan, PlayerState, Wave, WaveResult } from './types';

export const MOVE_SPEED = 2.4; // lanes per second
export const MAX_HITS = 3;
export const COUNTDOWN = 3;
/** Window before the push lands in which a lane change counts as a clutch. */
export const CLUTCH_WINDOW = 0.6;

export type Phase = 'countdown' | 'wave' | 'rest' | 'over';

export interface GameEvents {
  onWaveStart?: (index: number, wave: Wave) => void;
  onSmoke?: (index: number, wave: Wave) => void;
  onBaitFlash?: (index: number, wave: Wave) => void;
  onPing?: (index: number, wave: Wave) => void;
  onLand?: (index: number, wave: Wave, results: WaveResult[]) => void;
  onOver?: () => void;
}

export function newPlayer(): PlayerState {
  return { pos: 1, score: 0, combo: 0, bestCombo: 0, hits: 0, correct: 0, reads: 0, clutches: 0, waves: 0, alive: true };
}

export function comboMultiplier(combo: number): number {
  return Math.min(5, 1 + Math.floor(combo / 2));
}

export function laneOf(pos: number): Lane {
  return Math.max(0, Math.min(2, Math.round(pos))) as Lane;
}

/**
 * Pure, deterministic game simulation. Drive it with step(dt) and set player intent
 * with setMove (-1, 0, 1) or setTarget (a lane). Rendering never touches Math.random.
 */
export class Game {
  readonly plan: Plan;
  readonly waves: Wave[];
  readonly players: PlayerState[];
  phase: Phase = 'countdown';
  /** Index of the current wave (or the next one during rest/countdown). */
  index = 0;
  /** Seconds elapsed in the current phase. */
  t = 0;
  /** Total run time, in seconds. */
  clock = 0;
  private move: number[];
  private target: (number | null)[];
  /** Lane the player was in at the moment of the smoke puff (for the read bonus). */
  private laneAtSmoke: (Lane | null)[];
  private lastLaneChange: number[];
  private lanePrev: Lane[];
  private smokeFired = false;
  private baitFired = false;
  private pingFired = false;
  private events: GameEvents;
  results: WaveResult[] = [];

  constructor(seed: number, playerCount = 1, events: GameEvents = {}) {
    this.plan = buildPlan(seed);
    this.waves = flatWaves(this.plan);
    this.players = Array.from({ length: playerCount }, newPlayer);
    this.move = this.players.map(() => 0);
    this.target = this.players.map(() => null);
    this.laneAtSmoke = this.players.map(() => null);
    this.lastLaneChange = this.players.map(() => -99);
    this.lanePrev = this.players.map(() => 1 as Lane);
    this.events = events;
  }

  get wave(): Wave | null {
    return this.index < this.waves.length ? this.waves[this.index] : null;
  }

  /** Index of the heat the current wave belongs to. */
  get heat(): number {
    return this.wave ? this.wave.heat : this.plan.heats.length - 1;
  }

  setMove(player: number, dir: number): void {
    this.move[player] = Math.max(-1, Math.min(1, dir));
    if (dir !== 0) this.target[player] = null;
  }

  setTarget(player: number, lane: Lane | null): void {
    this.target[player] = lane;
  }

  /** Seconds left in the countdown, or until the push lands, or until the next wave. */
  get timeLeft(): number {
    if (this.phase === 'countdown') return COUNTDOWN - this.t;
    if (this.phase === 'wave' && this.wave) return this.wave.duration - this.t;
    if (this.phase === 'rest') return REST - this.t;
    return 0;
  }

  step(dt: number): void {
    if (this.phase === 'over') return;
    this.clock += dt;
    this.t += dt;
    for (let i = 0; i < this.players.length; i++) this.movePlayer(i, dt);

    if (this.phase === 'countdown') {
      if (this.t >= COUNTDOWN) this.startWave();
      return;
    }
    if (this.phase === 'rest') {
      if (this.t >= REST) {
        if (this.index >= this.waves.length || this.players.every((p) => !p.alive)) this.finish();
        else this.startWave();
      }
      return;
    }
    const w = this.wave;
    if (!w) return;
    if (!this.smokeFired && this.t >= w.smokeAt) {
      this.smokeFired = true;
      this.players.forEach((p, i) => (this.laneAtSmoke[i] = laneOf(p.pos)));
      this.events.onSmoke?.(this.index, w);
    }
    if (!this.baitFired && w.baitFlashAt >= 0 && this.t >= w.baitFlashAt) {
      this.baitFired = true;
      this.events.onBaitFlash?.(this.index, w);
    }
    if (!this.pingFired && w.pingAt >= 0 && this.t >= w.pingAt) {
      this.pingFired = true;
      this.events.onPing?.(this.index, w);
    }
    if (this.t >= w.duration) this.land(w);
  }

  private movePlayer(i: number, dt: number): void {
    const p = this.players[i];
    if (!p.alive && this.phase !== 'countdown') {
      // eliminated players still glide to centre so the screen stays tidy
      p.pos += (1 - p.pos) * Math.min(1, dt * 3);
      return;
    }
    const tgt = this.target[i];
    if (tgt !== null) {
      const d = tgt - p.pos;
      const stepLen = MOVE_SPEED * dt;
      p.pos = Math.abs(d) <= stepLen ? tgt : p.pos + Math.sign(d) * stepLen;
    } else if (this.move[i] !== 0) {
      p.pos = Math.max(0, Math.min(2, p.pos + this.move[i] * MOVE_SPEED * dt));
    }
    const lane = laneOf(p.pos);
    if (lane !== this.lanePrev[i]) {
      this.lanePrev[i] = lane;
      this.lastLaneChange[i] = this.phase === 'wave' ? this.t : -99;
    }
  }

  private startWave(): void {
    this.phase = 'wave';
    this.t = 0;
    this.smokeFired = this.baitFired = this.pingFired = false;
    this.laneAtSmoke = this.players.map(() => null);
    this.lastLaneChange = this.players.map(() => -99);
    this.results = [];
    this.events.onWaveStart?.(this.index, this.waves[this.index]);
  }

  private land(w: Wave): void {
    const results: WaveResult[] = [];
    this.players.forEach((p, i) => {
      if (!p.alive) return;
      const lane = laneOf(p.pos);
      p.waves++;
      if (lane === w.realLane) {
        const read = this.laneAtSmoke[i] === w.realLane && this.lastLaneChange[i] < w.smokeAt;
        const clutch = this.lastLaneChange[i] >= w.duration - CLUTCH_WINDOW;
        p.combo++;
        p.bestCombo = Math.max(p.bestCombo, p.combo);
        const mult = comboMultiplier(p.combo);
        const gained = (100 + (read ? 50 : 0) + (clutch ? 40 : 0)) * mult;
        p.score += gained;
        p.correct++;
        if (read) p.reads++;
        if (clutch) p.clutches++;
        results.push({ player: i, outcome: 'correct', gained, read, clutch, lane });
      } else {
        p.combo = 0;
        p.hits++;
        if (p.hits >= MAX_HITS) p.alive = false;
        results.push({ player: i, outcome: 'wrong', gained: 0, read: false, clutch: false, lane });
      }
    });
    this.results = results;
    this.index++;
    // perfect-heat bonus at the end of each heat
    if (this.index % 4 === 0) {
      this.players.forEach((p) => {
        if (p.alive && p.hits === 0 && p.correct >= this.index) p.score += 250;
      });
    }
    this.phase = 'rest';
    this.t = 0;
    this.events.onLand?.(this.index - 1, w, results);
  }

  private finish(): void {
    this.phase = 'over';
    this.events.onOver?.();
  }

  /** Winning player in versus mode: highest score, ties go to fewer hits, else null for a draw. */
  winner(): number | null {
    if (this.players.length < 2) return null;
    const ranked = this.players.map((p, i) => ({ i, s: p.score, h: p.hits })).sort((a, b) => b.s - a.s || a.h - b.h);
    if (ranked[0].s === ranked[1].s && ranked[0].h === ranked[1].h) return null;
    return ranked[0].i;
  }
}

export interface RankInfo {
  title: string;
  blurb: string;
}

export function rankFor(score: number): RankInfo {
  if (score >= 6000) return { title: 'ORACLE', blurb: 'You saw it before they did.' };
  if (score >= 4500) return { title: 'HEAD COACH', blurb: 'Every call landed.' };
  if (score >= 3000) return { title: 'ANALYST', blurb: 'Sharp reads under pressure.' };
  if (score >= 1500) return { title: 'SCOUT', blurb: 'You are starting to see the tells.' };
  return { title: 'ROOKIE', blurb: 'Watch the smoke. Trust the pips.' };
}

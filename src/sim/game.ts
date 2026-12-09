import { flatWaves, buildPlan, REST, STAGES, LOADOUT_TIME, WAVES_PER_HEAT, landLane } from './plan';
import { Rng } from './rng';
import { rollMissions, missionProgress, missionDone, missionPayout } from './missions';
import { applyUpgrade, newUpgradeState, offerUpgrades, priceOf, upgradeLevel, type UpgradeDef } from './upgrades';
import type {
  Grade, Lane, Mission, MissionView, Plan, PlayerState, StageStats, UpgradeId, Wave, WaveResult,
} from './types';

export const MOVE_SPEED = 2.4; // lanes per second
export const MAX_HITS = 3;
export const COUNTDOWN = 3;
/** Window before the push lands in which a lane change counts as a clutch. */
export const CLUTCH_WINDOW = 0.6;
/** Extra clutch window per CLUTCH GRIP upgrade. */
export const CLUTCH_BONUS = 0.35;
/** How late a READ WINDOW upgrade lets you arrive and still get the read bonus. */
export const READ_GRACE = 0.4;
/** Coins for clearing a stage alive. */
export const STAGE_CLEAR_COINS = 2;
/** Base parry window, in seconds before the push lands. */
export const PARRY_WINDOW = 0.45;
/** Extra parry window per PARRY PLATE upgrade. */
export const PARRY_BONUS = 0.18;
/** Score for a parry, and for a push broken by a strike. */
export const PARRY_SCORE = 120;
export const STRIKE_SCORE = 180;
/** Score for breaking one boss phase, and for breaking all three. */
export const BOSS_PHASE_SCORE = 400;
export const BOSS_KILL_SCORE = 1500;
/** Focus charges a run starts with, before upgrades. */
export const BASE_FOCUS = 1;

export type Phase = 'countdown' | 'wave' | 'rest' | 'loadout' | 'over';
export type StrikeOutcome = 'break' | 'miss' | 'nocharge' | 'parry' | 'window' | 'versus';

export interface GameEvents {
  onWaveStart?: (index: number, wave: Wave) => void;
  onSmoke?: (index: number, wave: Wave) => void;
  onBaitFlash?: (index: number, wave: Wave) => void;
  onPing?: (index: number, wave: Wave) => void;
  onShift?: (index: number, wave: Wave) => void;
  onStrike?: (index: number, wave: Wave, outcome: StrikeOutcome) => void;
  onLand?: (index: number, wave: Wave, results: WaveResult[]) => void;
  onLoadout?: (stage: number) => void;
  onStageClear?: (stage: number, grades: Grade[]) => void;
  onOver?: () => void;
}

export interface GameOptions {
  /** Seconds the loadout screen waits before continuing on its own. */
  loadoutTime?: number;
  /**
   * Stages in this run. A visitor run is one stage, so a passer-by can play in about twenty five
   * seconds; a full run is every stage. The waves are a prefix of the full plan, so the same seed
   * always produces the same first stage either way.
   */
  stageCount?: number;
}

export function newPlayer(): PlayerState {
  return {
    pos: 1, score: 0, combo: 0, bestCombo: 0, hits: 0, correct: 0, reads: 0, clutches: 0, parries: 0, strikes: 0,
    waves: 0, alive: true, coins: 0, stage: 0, focus: BASE_FOCUS, bossHits: 0, grades: [], upgrades: newUpgradeState(),
  };
}

function newStats(): StageStats {
  return { hits: 0, correct: 0, waves: 0, reads: 0, clutches: 0, parries: 0, strikes: 0, bestCombo: 0, firstWaveCorrect: false };
}

export function comboMultiplier(combo: number): number {
  return Math.min(5, 1 + Math.floor(combo / 2));
}

export function laneOf(pos: number): Lane {
  return Math.max(0, Math.min(2, Math.round(pos))) as Lane;
}

/** Stage grade from the counters. S needs every wave held and at least one early read. */
export function gradeFor(s: StageStats): Grade {
  if (s.waves === 0) return 'C';
  if (s.correct === s.waves) return s.reads >= 1 || s.parries >= 1 || s.strikes >= 1 ? 'S' : 'A';
  if (s.correct >= s.waves - 1) return 'B';
  return 'C';
}

/** Coins paid for a stage grade. */
export function gradeCoins(g: Grade): number {
  return g === 'S' ? 4 : g === 'A' ? 2 : g === 'B' ? 1 : 0;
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
  /** Index of the current wave (or the next one during rest/countdown/loadout). */
  index = 0;
  /** Seconds elapsed in the current phase. */
  t = 0;
  /** Total run time, in seconds. */
  clock = 0;
  /** Counters for the current stage, per player. */
  stats: StageStats[];
  /** This stage's missions, per player. */
  missions: Mission[][];
  /** Missions completed during the run, for the results screen. */
  missionLog: { stage: number; text: string }[] = [];
  /** Upgrade shelf offered at the current loadout, per player. */
  offers: UpgradeDef[][] = [];
  /** What each player took at the current loadout (null = skipped). */
  picks: (UpgradeId | null)[] = [];
  readonly loadoutTime: number;
  /** Stages this run plays before it ends (1 for a visitor run, all of them for a full run). */
  readonly stageCount: number;
  results: WaveResult[] = [];
  private move: number[];
  private target: (number | null)[];
  /** Lane the player was in at the moment of the smoke puff (for the read bonus). */
  private laneAtSmoke: (Lane | null)[];
  /** Whether the player asked for a parry on this wave. */
  private parryAsked: boolean[];
  private lastLaneChange: number[];
  private lanePrev: Lane[];
  private smokeFired = false;
  private baitFired = false;
  private pingFired = false;
  private shiftFired = false;
  private events: GameEvents;

  constructor(seed: number, playerCount = 1, events: GameEvents = {}, opts: GameOptions = {}) {
    this.plan = buildPlan(seed);
    this.stageCount = Math.max(1, Math.min(STAGES.length, Math.floor(opts.stageCount ?? STAGES.length)));
    this.waves = flatWaves(this.plan).slice(0, this.stageCount * WAVES_PER_HEAT);
    this.players = Array.from({ length: playerCount }, newPlayer);
    this.stats = this.players.map(() => newStats());
    this.missions = this.players.map((_, i) => rollMissions(new Rng(missionSeed(seed, 0, i)), 0));
    this.move = this.players.map(() => 0);
    this.target = this.players.map(() => null);
    this.laneAtSmoke = this.players.map(() => null);
    this.parryAsked = this.players.map(() => false);
    this.lastLaneChange = this.players.map(() => -99);
    this.lanePrev = this.players.map(() => 1 as Lane);
    this.loadoutTime = opts.loadoutTime ?? LOADOUT_TIME;
    this.events = events;
  }

  get wave(): Wave | null {
    return this.index < this.waves.length ? this.waves[this.index] : null;
  }

  /** Index of the stage the current wave belongs to. */
  get heat(): number {
    return this.stageIndex;
  }

  get stageIndex(): number {
    const s = Math.floor(this.index / WAVES_PER_HEAT);
    return Math.max(0, Math.min(this.stageCount - 1, s));
  }

  get stageDef() {
    return STAGES[this.stageIndex];
  }

  /** Core hits a player can take, with upgrades. */
  maxHitsOf(player: number): number {
    return Math.min(5, MAX_HITS + this.players[player].upgrades.extraHit);
  }

  /** Focus charges a player can hold, with upgrades. */
  maxFocusOf(player: number): number {
    return Math.min(4, BASE_FOCUS + this.players[player].upgrades.focusCap);
  }

  /** Parry window in seconds, with upgrades. */
  parryWindowOf(player: number): number {
    return PARRY_WINDOW + this.players[player].upgrades.parryWindow * PARRY_BONUS;
  }

  /** Mission list for the solo player, for the HUD. */
  missionViews(): MissionView[] {
    return this.missionView(0);
  }

  /** Mission list with live progress, for the HUD. */
  missionView(player: number): MissionView[] {
    const s = this.stats[player];
    return this.missions[player].map((m) => ({
      text: m.text,
      progress: Math.min(m.target, missionProgress(m.id, s)),
      target: m.target,
      done: missionDone(m.id, s),
      binary: m.binary,
    }));
  }

  setMove(player: number, dir: number): void {
    this.move[player] = Math.max(-1, Math.min(1, dir));
    if (dir !== 0) this.target[player] = null;
  }

  setTarget(player: number, lane: Lane | null): void {
    this.target[player] = lane;
  }

  /**
   * SPACE. Two different moves share the key:
   * - before the last parry window, a STRIKE spends one focus charge and breaks the push
   *   if the player is standing in the lane the squad is in right now;
   * - inside the last parry window, on an armoured push, it asks for a parry (free).
   */
  strike(player: number): StrikeOutcome {
    if (this.players.length > 1) return 'versus';
    if (this.phase !== 'wave' || !this.wave) return 'window';
    const w = this.wave;
    const p = this.players[player];
    if (!p.alive) return 'window';
    const parryOpen = this.t >= w.duration - this.parryWindowOf(player);
    if (parryOpen) {
      if (w.parry && laneOf(p.pos) === landLane(w)) {
        this.parryAsked[player] = true;
        this.events.onStrike?.(this.index, w, 'parry');
        return 'parry';
      }
      this.events.onStrike?.(this.index, w, 'window');
      return 'window';
    }
    if (p.focus <= 0) {
      this.events.onStrike?.(this.index, w, 'nocharge');
      return 'nocharge';
    }
    p.focus--;
    const here = this.laneAt(w, this.t);
    if (laneOf(p.pos) === here) {
      this.breakWave(player);
      return 'break';
    }
    this.events.onStrike?.(this.index, w, 'miss');
    return 'miss';
  }

  /** The lane the squad is in at time t (a flanker has not moved yet before shiftAt). */
  laneAt(w: Wave, t: number): Lane {
    return w.shiftLane !== null && t >= w.shiftAt ? w.shiftLane : w.realLane;
  }

  /** Buy the offered upgrade at index. Ends the loadout. */
  chooseUpgrade(player: number, index: number): boolean {
    if (this.phase !== 'loadout') return false;
    const def = this.offers[player]?.[index];
    if (!def) return false;
    const p = this.players[player];
    const level = upgradeLevel(p.upgrades, def.id);
    const price = priceOf(def, level);
    if (level >= def.max || p.coins < price) return false;
    p.coins -= price;
    if (def.id === 'medKit') p.hits = Math.max(0, p.hits - 1);
    else p.upgrades = applyUpgrade(p.upgrades, def.id);
    this.picks[player] = def.id;
    this.beginStage();
    return true;
  }

  /** Leave the loadout without buying. */
  skipLoadout(): void {
    if (this.phase === 'loadout') this.beginStage();
  }

  /** Seconds left in the countdown, or until the push lands, or until the next wave. */
  get timeLeft(): number {
    if (this.phase === 'countdown') return COUNTDOWN - this.t;
    if (this.phase === 'wave' && this.wave) return this.wave.duration - this.t;
    if (this.phase === 'rest') return REST - this.t;
    if (this.phase === 'loadout') return this.loadoutTime - this.t;
    return 0;
  }

  step(dt: number): void {
    if (this.phase === 'over') return;
    this.clock += dt;
    this.t += dt;
    if (this.phase === 'loadout') {
      if (this.t >= this.loadoutTime) this.beginStage();
      return;
    }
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
    if (!this.shiftFired && w.shiftAt >= 0 && this.t >= w.shiftAt) {
      this.shiftFired = true;
      this.events.onShift?.(this.index, w);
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
    this.smokeFired = this.baitFired = this.pingFired = this.shiftFired = false;
    this.laneAtSmoke = this.players.map(() => null);
    this.parryAsked = this.players.map(() => false);
    this.lastLaneChange = this.players.map(() => -99);
    this.results = [];
    this.events.onWaveStart?.(this.index, this.waves[this.index]);
  }

  /** A strike broke the push before it landed: score it and move on. */
  private breakWave(player: number): void {
    const w = this.wave!;
    const p = this.players[player];
    const s = this.stats[player];
    const stageMult = this.stageDef.scoreMult;
    p.waves++;
    s.waves++;
    p.correct++;
    s.correct++;
    p.strikes++;
    s.strikes++;
    p.combo++;
    p.bestCombo = Math.max(p.bestCombo, p.combo);
    s.bestCombo = Math.max(s.bestCombo, p.combo);
    const mult = comboMultiplier(p.combo);
    const base = STRIKE_SCORE * (1 + 0.4 * p.upgrades.strikePower);
    const gained = Math.round(base * mult * stageMult * (1 + 0.2 * p.upgrades.scoreChip));
    p.score += gained + (w.type === 'boss' ? Math.round(BOSS_PHASE_SCORE * stageMult) : 0);
    if (w.type === 'boss') p.bossHits++;
    p.coins += 2 + p.upgrades.coinBonus;
    if (this.index % WAVES_PER_HEAT === 0) s.firstWaveCorrect = true;
    this.results = [{ player, outcome: 'correct', gained, read: false, clutch: false, parried: false, struck: true, lane: landLane(w) }];
    this.events.onStrike?.(this.index, w, 'break');
    this.events.onLand?.(this.index, w, this.results);
    this.advance();
  }

  private land(w: Wave): void {
    const results: WaveResult[] = [];
    const stageMult = this.stageDef.scoreMult;
    const firstOfStage = this.index % WAVES_PER_HEAT === 0;
    const truth = landLane(w);
    this.players.forEach((p, i) => {
      if (!p.alive) return;
      const lane = laneOf(p.pos);
      const s = this.stats[i];
      p.waves++;
      s.waves++;
      if (lane === truth) {
        const preRead = this.laneAtSmoke[i] === truth && this.lastLaneChange[i] < w.smokeAt;
        const lateRead = p.upgrades.readWindow > 0 && this.lastLaneChange[i] <= w.smokeAt + READ_GRACE;
        const read = w.shiftLane !== null ? preRead : preRead || lateRead;
        const clutch = this.lastLaneChange[i] >= w.duration - (CLUTCH_WINDOW + p.upgrades.clutchWindow * CLUTCH_BONUS);
        const parried = w.parry && this.parryAsked[i];
        p.combo++;
        p.bestCombo = Math.max(p.bestCombo, p.combo);
        s.bestCombo = Math.max(s.bestCombo, p.combo);
        const mult = comboMultiplier(p.combo);
        const base = 100 + (read ? 50 : 0) + (clutch ? 40 : 0) + (parried ? PARRY_SCORE : 0);
        const gained = Math.round(base * mult * stageMult * (1 + 0.2 * p.upgrades.scoreChip));
        p.score += gained + (w.type === 'boss' ? Math.round(BOSS_PHASE_SCORE * stageMult) : 0);
        if (w.type === 'boss') p.bossHits++;
        p.correct++;
        s.correct++;
        if (read) {
          p.reads++;
          s.reads++;
          p.focus = Math.min(this.maxFocusOf(i), p.focus + 1 + p.upgrades.focusGain);
        }
        if (clutch) {
          p.clutches++;
          s.clutches++;
        }
        if (parried) {
          p.parries++;
          s.parries++;
          p.focus = Math.min(this.maxFocusOf(i), p.focus + 1);
        }
        if (firstOfStage) s.firstWaveCorrect = true;
        p.coins += 1 + p.upgrades.coinBonus + (read ? 1 : 0) + (clutch ? 1 : 0) + (parried ? 1 : 0);
        results.push({ player: i, outcome: 'correct', gained, read, clutch, parried, struck: false, lane });
      } else {
        s.hits++;
        if (p.upgrades.comboShield > 0) p.upgrades = { ...p.upgrades, comboShield: p.upgrades.comboShield - 1 };
        else p.combo = 0;
        p.hits++;
        if (p.hits >= this.maxHitsOf(i)) p.alive = false;
        results.push({ player: i, outcome: 'wrong', gained: 0, read: false, clutch: false, parried: false, struck: false, lane });
      }
    });
    this.results = results;
    this.events.onLand?.(this.index, w, results);
    this.advance();
  }

  /** Move to the rest after a wave, and close the stage if that was the last wave in it. */
  private advance(): void {
    this.index++;
    this.phase = 'rest';
    this.t = 0;
    if (this.index % WAVES_PER_HEAT === 0) this.endStage();
  }

  /** Stage is over: pay missions, grade and the clean-stage bonus, then open the loadout. */
  private endStage(): void {
    // index already points at the next wave: the stage that just ended is the one behind it
    const stage = Math.min(STAGES.length - 1, Math.floor((this.index - 1) / WAVES_PER_HEAT));
    const grades: Grade[] = [];
    this.players.forEach((p, i) => {
      if (!p.alive) return;
      const s = this.stats[i];
      const done = this.missions[i].map((m) => missionDone(m.id, s));
      p.coins += missionPayout(this.missions[i], done) + STAGE_CLEAR_COINS;
      this.missions[i].forEach((m, k) => {
        if (done[k]) this.missionLog.push({ stage, text: m.text });
      });
      if (s.waves > 0 && s.correct === s.waves) p.score += Math.round(250 * this.stageDef.scoreMult);
      const g = gradeFor(s);
      p.grades.push(g);
      grades.push(g);
      p.coins += gradeCoins(g);
      p.focus = Math.min(this.maxFocusOf(i), p.focus + 1);
    });
    this.events.onStageClear?.(stage, grades);
    const more = stage < this.stageCount - 1 && this.players.some((p) => p.alive);
    if (!more) {
      this.finish();
      return;
    }
    if (this.players.length > 1) {
      // versus: straight into the next stage, no shopping on a shared cabinet
      this.beginStage();
      return;
    }
    this.phase = 'loadout';
    this.t = 0;
    this.picks = this.players.map(() => null);
    this.offers = this.players.map((p, i) => offerUpgrades(new Rng(missionSeed(this.plan.seed, stage + 1, i)), p.upgrades, 3));
    this.events.onLoadout?.(stage + 1);
  }

  private beginStage(): void {
    const stage = this.stageIndex;
    this.players.forEach((p, i) => {
      p.stage = stage;
      this.stats[i] = newStats();
      this.missions[i] = rollMissions(new Rng(missionSeed(this.plan.seed, stage, i)), stage);
    });
    this.offers = [];
    this.picks = [];
    this.phase = 'rest';
    this.t = 0;
  }

  private finish(): void {
    // breaking all three boss phases is the run's biggest single payout
    this.players.forEach((p) => {
      if (p.bossHits >= 3) p.score += BOSS_KILL_SCORE;
    });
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

function missionSeed(seed: number, stage: number, player: number): number {
  return (seed ^ ((stage + 1) * 2654435761) ^ (player * 7919)) >>> 0;
}

export interface RankInfo {
  title: string;
  blurb: string;
}

/** The rank ladder, highest first. One table, so the rank and the "next rank" line cannot drift. */
const RANKS: { at: number; title: string; blurb: string }[] = [
  { at: 14000, title: 'ORACLE', blurb: 'You broke the last stand.' },
  { at: 9500, title: 'HEAD COACH', blurb: 'Every call landed.' },
  { at: 6000, title: 'ANALYST', blurb: 'Sharp reads under pressure.' },
  { at: 2800, title: 'SCOUT', blurb: 'You are starting to see the tells.' },
  { at: 0, title: 'ROOKIE', blurb: 'Watch the smoke. Trust the pips.' },
];

export function rankFor(score: number): RankInfo {
  const r = RANKS.find((x) => score >= x.at) ?? RANKS[RANKS.length - 1];
  return { title: r.title, blurb: r.blurb };
}

/** Points to the next rank, or null at the top of the ladder. Drives the "one more run" line. */
export function nextRankFor(score: number): { title: string; need: number } | null {
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (score < RANKS[i].at) return { title: RANKS[i].title, need: RANKS[i].at - score };
  }
  return null;
}

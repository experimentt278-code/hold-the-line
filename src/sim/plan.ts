import { Rng } from './rng';
import type {Lane, Modifier, Plan, Wave, WaveType, BossPattern } from './types';

/** One stage of the run. Stages are the difficulty curve and the level structure. */
export interface StageDef {
  name: string;
  tagline: string;
  waves: number;
  /** Seconds each wave lasts at this stage. */
  duration: number;
  /** Chance a wave shows a bait lane. */
  bait: number;
  /** Chance a wave has an exact intel ping. */
  ping: number;
  /** Score multiplier applied to everything scored in this stage. */
  scoreMult: number;
  /** One entry per wave: what kind of push it is. */
  mix: WaveType[];
  /** Chance a push wave is armoured (a parry opportunity). */
  parry: number;
}

export const STAGES: StageDef[] = [
  { name: 'FIRST BLOOD', tagline: 'Straight pushes. Learn the tells.', waves: 3, duration: 7.0, bait: 0.35, ping: 0.9, scoreMult: 1.0, mix: ['push', 'push', 'push'], parry: 0 },
  { name: 'BAIT & SWITCH', tagline: 'Fakes now. Trust the smoke, not the noise.', waves: 3, duration: 6.2, bait: 0.85, ping: 0.55, scoreMult: 1.0, mix: ['push', 'push', 'push'], parry: 0 },
  { name: 'DARK MAP', tagline: 'Two smokes. Only the pips are true.', waves: 3, duration: 5.6, bait: 0.95, ping: 0.1, scoreMult: 1.1, mix: ['push', 'split', 'push'], parry: 0 },
  { name: 'BREACH', tagline: 'Armour wants a parry. Rushes give you nothing.', waves: 3, duration: 5.0, bait: 0.9, ping: 0, scoreMult: 1.2, mix: ['split', 'rush', 'push'], parry: 1 },
  { name: 'DOUBLE FEINT', tagline: 'It sidesteps. Strike it before it moves.', waves: 3, duration: 4.6, bait: 1.0, ping: 0, scoreMult: 1.4, mix: ['flanker', 'push', 'rush'], parry: 1 },
  { name: 'LAST STAND', tagline: 'Three moves. Break all three.', waves: 3, duration: 5.4, bait: 1.0, ping: 0, scoreMult: 1.6, mix: ['boss', 'boss', 'boss'], parry: 0 },
];

/** Number of stages in a run. Kept as HEATS so older imports still mean "difficulty tiers". */
export const HEATS = STAGES.length;
/** Waves in every stage. */
export const WAVES_PER_HEAT = 3;
/** Seconds between waves. */
export const REST = 1.1;
/** Seconds the between-stage loadout screen waits before continuing on its own. */
export const LOADOUT_TIME = 6.5;
/** Seconds a rush wave lasts. */
export const RUSH_TIME = 2.7;
/** The first wave of a run: a longer runway and a smoke well before it lands, for a first-timer. */
export const FIRST_WAVE_TIME = 9.0;
export const FIRST_WAVE_SMOKE = 3.4;
/** Seconds each boss phase lasts, hardest last. */
export const BOSS_TIMES = [5.6, 5.0, 4.4];

/** One boss pattern per run, rolled from the seed. Deterministic, and named on the boss bar. */
export function bossFor(seed: number): BossPattern {
  const r = new Rng(seed ^ 0x2f6b1a3d);
  return r.chance(0.5) ? 'gauntlet' : 'last-stand';
}

/** One modifier per run, rolled from the seed. Deterministic, mild, and announced up front. */
export function modifierFor(seed: number): Modifier {
  const r = new Rng(seed ^ 0x51ed270b);
  const pool: Modifier[] = ['none', 'none', 'fog', 'blackout', 'surge', 'mirror'];
  return pool[r.int(pool.length)];
}

/** The lane the push lands in: a flanker lands where it sidestepped to. */
export function landLane(w: Wave): Lane {
  return w.shiftLane !== null ? w.shiftLane : w.realLane;
}

/** The lane the squad is in at time t: a flanker is still in its first lane before it moves. */
export function laneAt(w: Wave, t: number): Lane {
  return w.shiftLane !== null && t >= w.shiftAt ? w.shiftLane : w.realLane;
}

function pickLane(rng: Rng, prevReal: Lane | null): Lane {
  let real = rng.int(3) as Lane;
  if (prevReal !== null && real === prevReal && rng.chance(0.55)) real = ((real + 1 + rng.int(2)) % 3) as Lane;
  return real;
}

function otherLane(rng: Rng, lane: Lane): Lane {
  const others = ([0, 1, 2] as Lane[]).filter((l) => l !== lane);
  return others[rng.int(2)];
}

function makeWave(rng: Rng, stage: number, type: WaveType, modifier: Modifier, prevReal: Lane | null): Wave {
  const def = STAGES[stage];
  const fast = modifier === 'surge' ? 0.88 : 1;
  const real = pickLane(rng, prevReal);
  const base: Wave = {
    type,
    duration: def.duration * fast,
    realLane: real,
    baitLane: null,
    smokeAt: 0,
    baitFlashAt: -1,
    pingAt: -1,
    buy: [1 + rng.int(2), 1 + rng.int(2), 1 + rng.int(2)],
    noisePhase: [rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28)],
    heat: stage,
    shiftLane: null,
    shiftAt: -1,
    doubleSmoke: false,
    parry: false,
    bossPhase: -1,
    mirrorFlash: false,
  };

  if (type === 'rush') {
    base.duration = RUSH_TIME * fast;
    // a rush has no smoke: one bright flash, and only on some waves a bait
    if (rng.chance(0.3)) base.baitLane = otherLane(rng, real);
  } else if (type === 'boss') {
    base.bossPhase = 0; // set per wave in buildPlan
    base.duration = BOSS_TIMES[0] * fast;
    base.baitLane = otherLane(rng, real);
  } else if (rng.chance(def.bait) || type === 'split') {
    base.baitLane = otherLane(rng, real);
  }

  if (type === 'split') {
    base.doubleSmoke = true;
    if (base.baitLane === null) base.baitLane = otherLane(rng, real);
  }

  if (type === 'flanker') {
    base.shiftLane = otherLane(rng, real);
    base.shiftAt = base.duration * rng.range(0.58, 0.68);
  }

  if (type === 'push' && rng.chance(def.parry)) base.parry = true;
  if (type === 'boss') base.parry = true;

  // smoke timing: the strongest tell, mid wave
  base.smokeAt = base.duration * rng.range(0.42, 0.55);
  if (type === 'rush') base.smokeAt = base.duration * 0.35;
  if (base.baitLane !== null) base.baitFlashAt = base.duration * rng.range(0.28, 0.5);
  base.pingAt = rng.chance(def.ping) ? base.duration - rng.range(1.0, 1.5) : -1;

  // Buy indicator: the real squad is usually heavier, the bait squad usually lighter.
  if (rng.chance(0.75)) base.buy[real] = 3;
  if (base.baitLane !== null && rng.chance(0.7)) base.buy[base.baitLane] = Math.min(base.buy[base.baitLane], 2);
  // a split is decided by the pips, so the real lane is always the heavy one
  if (type === 'split' && base.baitLane !== null) {
    base.buy[real] = 3;
    base.buy[base.baitLane] = 1 + rng.int(2);
  }

  base.mirrorFlash = modifier === 'mirror' && base.baitLane !== null;
  return base;
}

/** Build the full deterministic plan for a run: the same seed always gives the same plan. */
export function buildPlan(seed: number): Plan {
  const rng = new Rng(seed);
  const modifier = modifierFor(seed);
  const boss = bossFor(seed);
  const heats: Wave[][] = [];
  let prev: Lane | null = null;
  for (let s = 0; s < STAGES.length; s++) {
    const def = STAGES[s];
    const waves: Wave[] = [];
    for (let w = 0; w < def.waves; w++) {
      let type = def.mix[w % def.mix.length];
      // Fog hides the pips, and a split can only be read from the pips: never ask for the impossible.
      if (type === 'split' && modifier === 'fog') type = 'push';
      const wave = makeWave(rng, s, type, modifier, prev);
      if (wave.type === 'boss') {
        wave.bossPhase = w;
        wave.duration = BOSS_TIMES[w % BOSS_TIMES.length] * (modifier === 'surge' ? 0.88 : 1);
        wave.smokeAt = wave.duration * (0.42 + w * 0.03);
        const bait = (): Lane => wave.baitLane ?? otherLane(new Rng(seed ^ (s * 977 + w)), wave.realLane);
        if (boss === 'last-stand') {
          // escalate: a fast push, then double smoke, then a sidestep
          if (w === 1) {
            wave.doubleSmoke = true;
            wave.baitLane = bait();
          }
          if (w === 2) {
            wave.shiftLane = otherLane(new Rng(seed ^ (s * 131 + w)), wave.realLane);
            wave.shiftAt = wave.duration * 0.6;
          }
        } else {
          // THE GAUNTLET: a rush with almost no warning, an early sidestep, then armour
          if (w === 0) {
            wave.duration *= 0.8;
            wave.smokeAt = wave.duration * 0.62;
            wave.baitLane = bait();
          }
          if (w === 1) {
            wave.shiftLane = otherLane(new Rng(seed ^ (s * 131 + w)), wave.realLane);
            wave.shiftAt = wave.duration * 0.45;
          }
          if (w === 2) {
            wave.doubleSmoke = true;
            wave.parry = true;
            wave.baitLane = bait();
          }
        }
      }
      // Onboarding: the first wave of a run is always a clean read. No bait, no parry, no sidestep,
      // no double smoke, a longer runway, and the smoke well before it lands. A person who has never
      // seen the game should win the first read instead of meeting a fake in the first two seconds.
      if (s === 0 && w === 0) {
        wave.type = 'push';
        wave.duration = FIRST_WAVE_TIME;
        wave.baitLane = null;
        wave.baitFlashAt = -1;
        wave.doubleSmoke = false;
        wave.shiftLane = null;
        wave.shiftAt = -1;
        wave.parry = false;
        wave.bossPhase = -1;
        wave.mirrorFlash = false;
        wave.smokeAt = FIRST_WAVE_SMOKE;
        wave.pingAt = FIRST_WAVE_TIME - 1.2;
        // A first-timer has to move: a first wave that lands in MID is won by standing still, which
        // teaches nothing about the only verb the game asks for. Deterministic per seed.
        if (wave.realLane === 1) wave.realLane = new Rng(seed ^ 0x1b873593).chance(0.5) ? 0 : 2;
        wave.buy = [1, 1, 1];
        wave.buy[wave.realLane] = 3;
      }
      prev = landLane(wave);
      waves.push(wave);
    }
    heats.push(waves);
  }
  return { seed, modifier, boss, heats };
}

export function flatWaves(plan: Plan): Wave[] {
  return plan.heats.flat();
}

/** Seconds of waves and rests in a run, before loadout screens. */
export function planLength(plan: Plan): number {
  return flatWaves(plan).reduce((t, w) => t + w.duration + REST, 0);
}

/** Full length of an untouched run including the between-stage loadouts. */
export function planLengthWithLoadouts(plan: Plan): number {
  return planLength(plan) + (STAGES.length - 1) * LOADOUT_TIME;
}

/** Footstep ripple intensity (0..1) for a lane at time t in the wave. Real lane quiets and grows late. */
export function noiseAt(wave: Wave, lane: Lane, t: number): number {
  const base = 0.5 + 0.5 * Math.sin(t * 5.1 + wave.noisePhase[lane]);
  let level = 0.15 + 0.45 * base;
  const truth = laneAt(wave, t);
  // Noise is mostly a lure: the bait lane is loud early, the real lane is quiet then loud at the end.
  if (wave.baitLane === lane) level += 0.35 * Math.max(0, 1 - t / (wave.duration * 0.85));
  if (truth === lane) level += 0.4 * Math.max(0, (t - wave.smokeAt) / (wave.duration - wave.smokeAt));
  return Math.max(0, Math.min(1, level));
}

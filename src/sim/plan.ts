import { Rng } from './rng';
import type { Lane, Plan, Wave } from './types';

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
}

export const STAGES: StageDef[] = [
  { name: 'FIRST BLOOD', tagline: 'Straight pushes. Learn the tells.', waves: 3, duration: 7.0, bait: 0.35, ping: 0.9, scoreMult: 1.0 },
  { name: 'BAIT & SWITCH', tagline: 'Fakes now. Trust the smoke, not the noise.', waves: 3, duration: 6.2, bait: 0.8, ping: 0.6, scoreMult: 1.0 },
  { name: 'DARK MAP', tagline: 'Intel pings are gone. Read the pips.', waves: 3, duration: 5.6, bait: 0.95, ping: 0.12, scoreMult: 1.1 },
  { name: 'DOUBLE FEINT', tagline: 'Every wave has a fake. Only the smoke is true.', waves: 3, duration: 5.0, bait: 1.0, ping: 0.0, scoreMult: 1.2 },
  { name: 'FINAL STAND', tagline: 'Fastest pushes of the run. Hold it.', waves: 3, duration: 4.4, bait: 1.0, ping: 0.0, scoreMult: 1.5 },
];

/** Number of stages in a run. Kept as HEATS so older imports still mean "difficulty tiers". */
export const HEATS = STAGES.length;
/** Waves in every stage. */
export const WAVES_PER_HEAT = 3;
/** Seconds between waves. */
export const REST = 1.1;
/** Seconds the between-stage loadout screen waits before continuing on its own. */
export const LOADOUT_TIME = 8;

function makeWave(rng: Rng, stage: number, prevReal: Lane | null): Wave {
  const def = STAGES[stage];
  const duration = def.duration;
  // avoid the same real lane three times in a row feeling scripted: bias away from prev
  let real = rng.int(3) as Lane;
  if (prevReal !== null && real === prevReal && rng.chance(0.55)) real = ((real + 1 + rng.int(2)) % 3) as Lane;
  const hasBait = rng.chance(def.bait);
  let bait: Lane | null = null;
  if (hasBait) {
    const others = ([0, 1, 2] as Lane[]).filter((l) => l !== real);
    bait = others[rng.int(2)];
  }
  const smokeAt = duration * rng.range(0.42, 0.55);
  const baitFlashAt = bait === null ? -1 : duration * rng.range(0.28, 0.5);
  const pingAt = rng.chance(def.ping) ? duration - rng.range(1.0, 1.5) : -1;

  // Buy indicator: the real squad is usually heavier, the bait squad usually lighter.
  const buy: [number, number, number] = [1 + rng.int(2), 1 + rng.int(2), 1 + rng.int(2)];
  if (rng.chance(0.75)) buy[real] = 3;
  if (bait !== null && rng.chance(0.7)) buy[bait] = Math.min(buy[bait], 2);

  const noisePhase: [number, number, number] = [rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28)];
  return { duration, realLane: real, baitLane: bait, smokeAt, baitFlashAt, pingAt, buy, noisePhase, heat: stage };
}

/** Build the full deterministic plan for a run: the same seed always gives the same plan. */
export function buildPlan(seed: number): Plan {
  const rng = new Rng(seed);
  const heats: Wave[][] = [];
  let prev: Lane | null = null;
  for (let s = 0; s < STAGES.length; s++) {
    const waves: Wave[] = [];
    for (let w = 0; w < STAGES[s].waves; w++) {
      const wave = makeWave(rng, s, prev);
      prev = wave.realLane;
      waves.push(wave);
    }
    heats.push(waves);
  }
  return { seed, heats };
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
  // Noise is mostly a lure: the bait lane is loud early, the real lane is quiet then loud at the end.
  if (wave.baitLane === lane) level += 0.35 * Math.max(0, 1 - t / (wave.duration * 0.85));
  if (wave.realLane === lane) level += 0.4 * Math.max(0, (t - wave.smokeAt) / (wave.duration - wave.smokeAt));
  return Math.max(0, Math.min(1, level));
}

import { Rng } from './rng';
import type { Lane, Plan, Wave } from './types';

export const HEATS = 3;
export const WAVES_PER_HEAT = 4;
/** Wave durations per heat, in seconds. The ramp is the whole difficulty curve. */
export const HEAT_DURATION = [7.0, 6.0, 5.0];
export const REST = 1.35;

/** Chance each wave has a bait lane, per heat. */
const BAIT_CHANCE = [0.5, 0.8, 1.0];
/** Chance a wave has an exact intel ping, per heat. */
const PING_CHANCE = [0.85, 0.5, 0.25];

function makeWave(rng: Rng, heat: number, prevReal: Lane | null): Wave {
  const duration = HEAT_DURATION[heat];
  // avoid the same real lane three times in a row feeling scripted: bias away from prev
  let real = rng.int(3) as Lane;
  if (prevReal !== null && real === prevReal && rng.chance(0.55)) real = ((real + 1 + rng.int(2)) % 3) as Lane;
  const hasBait = rng.chance(BAIT_CHANCE[heat]);
  let bait: Lane | null = null;
  if (hasBait) {
    const others = ([0, 1, 2] as Lane[]).filter((l) => l !== real);
    bait = others[rng.int(2)];
  }
  const smokeAt = duration * rng.range(0.42, 0.55);
  const baitFlashAt = bait === null ? -1 : duration * rng.range(0.28, 0.5);
  const pingAt = rng.chance(PING_CHANCE[heat]) ? duration - rng.range(1.0, 1.5) : -1;

  // Buy indicator: the real squad is usually heavier, the bait squad usually lighter.
  const buy: [number, number, number] = [1 + rng.int(2), 1 + rng.int(2), 1 + rng.int(2)];
  if (rng.chance(0.75)) buy[real] = 3;
  if (bait !== null && rng.chance(0.7)) buy[bait] = Math.min(buy[bait], 2);

  const noisePhase: [number, number, number] = [rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28)];
  return { duration, realLane: real, baitLane: bait, smokeAt, baitFlashAt, pingAt, buy, noisePhase, heat };
}

/** Build the full deterministic plan for a run: the same seed always gives the same plan. */
export function buildPlan(seed: number): Plan {
  const rng = new Rng(seed);
  const heats: Wave[][] = [];
  let prev: Lane | null = null;
  for (let h = 0; h < HEATS; h++) {
    const waves: Wave[] = [];
    for (let w = 0; w < WAVES_PER_HEAT; w++) {
      const wave = makeWave(rng, h, prev);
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

/** Total length of a run in seconds, including rests between waves. */
export function planLength(plan: Plan): number {
  return flatWaves(plan).reduce((t, w) => t + w.duration + REST, 0);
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

export type Lane = 0 | 1 | 2;

export const LANE_NAMES = ['LEFT', 'MID', 'RIGHT'] as const;

/** One attacking wave. Everything the player can read is precomputed and deterministic. */
export interface Wave {
  /** Total seconds from wave start until the push lands on the Core. */
  duration: number;
  /** The lane the push really lands in. */
  realLane: Lane;
  /** Bait lane that shows noise and a fake flash (null on easy waves). */
  baitLane: Lane | null;
  /** Time of the smoke puff in the real lane (the strongest tell). */
  smokeAt: number;
  /** Time of the bait flash pop in the bait lane, or -1 if none. */
  baitFlashAt: number;
  /** Time of the exact intel ping, or -1 if this wave has none. */
  pingAt: number;
  /** Squad strength per lane, 1 to 3 pips (a buy indicator). */
  buy: [number, number, number];
  /** Footstep noise intensity per lane over time, 0 to 1 (sampled with noiseAt). */
  noisePhase: [number, number, number];
  /** 0-based heat index (difficulty tier). */
  heat: number;
}

export interface Plan {
  seed: number;
  heats: Wave[][];
}

export interface PlayerState {
  /** Continuous lane position, 0 (left) to 2 (right). */
  pos: number;
  score: number;
  combo: number;
  bestCombo: number;
  hits: number;
  correct: number;
  reads: number;
  clutches: number;
  waves: number;
  alive: boolean;
}

export type WaveOutcome = 'correct' | 'wrong';

export interface WaveResult {
  player: number;
  outcome: WaveOutcome;
  gained: number;
  read: boolean;
  clutch: boolean;
  lane: Lane;
}

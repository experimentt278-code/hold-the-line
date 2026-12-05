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
  /** 0-based stage index (difficulty tier). */
  heat: number;
}

export interface Plan {
  seed: number;
  heats: Wave[][];
}

/** Upgrades are bought between stages with coins earned in play. No real money, ever. */
export type UpgradeId = 'extraHit' | 'comboShield' | 'clutchWindow' | 'readWindow' | 'coinBonus' | 'scoreChip' | 'medKit';

export interface UpgradeState {
  extraHit: number;
  comboShield: number;
  clutchWindow: number;
  readWindow: number;
  coinBonus: number;
  scoreChip: number;
}

/** Per-stage objectives. Rolled deterministically from the run seed. */
export type MissionId = 'reads' | 'clutches' | 'combo' | 'noHits' | 'perfect' | 'firstWave';

export interface Mission {
  id: MissionId;
  text: string;
  target: number;
  coins: number;
  /** True when progress is a yes/no rather than a count. */
  binary: boolean;
}

/** Counters for the current stage, used for missions and the stage summary. */
export interface StageStats {
  hits: number;
  correct: number;
  waves: number;
  reads: number;
  clutches: number;
  bestCombo: number;
  firstWaveCorrect: boolean;
}

export interface MissionView {
  text: string;
  progress: number;
  target: number;
  done: boolean;
  binary: boolean;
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
  /** Coins earned in this run. Spent on upgrades between stages. */
  coins: number;
  /** 0-based index of the stage the player is in. */
  stage: number;
  upgrades: UpgradeState;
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

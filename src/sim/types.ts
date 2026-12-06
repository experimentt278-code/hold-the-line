export type Lane = 0 | 1 | 2;

export const LANE_NAMES = ['LEFT', 'MID', 'RIGHT'] as const;

/**
 * What kind of push a wave is. Every type is readable: none of them is a coin flip.
 * - push: a normal push, sometimes with a bait lane.
 * - split: two smoke puffs, one real and one fake. The buy pips are the only truth.
 * - flanker: the squad shows in one lane, then sidesteps. Strike it before it moves, or follow it.
 * - rush: fast and short, one bright flash and no smoke.
 * - boss: a last-stand move, three phases, worth a lot and hits harder.
 */
export type WaveType = 'push' | 'split' | 'flanker' | 'rush' | 'boss';

/** One attacking wave. Everything the player can read is precomputed and deterministic. */
export interface Wave {
  type: WaveType;
  /** Total seconds from wave start until the push lands on the Core. */
  duration: number;
  /** The lane the push starts in (for a flanker: the lane before it sidesteps). */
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
  /** Flanker: the lane it sidesteps into. */
  shiftLane: Lane | null;
  /** Flanker: seconds into the wave when it sidesteps. -1 when it does not. */
  shiftAt: number;
  /** Split: a second, identical-looking smoke puff in the bait lane. */
  doubleSmoke: boolean;
  /** Armoured: holding the lane is not enough, you can also parry it in the last moment. */
  parry: boolean;
  /** Boss phase 0, 1 or 2, or -1 for an ordinary wave. */
  bossPhase: number;
  /** Mirror modifier: the fake flash also fires in the real lane. */
  mirrorFlash: boolean;
}

/** Run modifiers. One is rolled from the seed, so runs are not all the same shape. */
export type Modifier = 'none' | 'fog' | 'blackout' | 'surge' | 'mirror';

export const MODIFIER_TEXT: Record<Modifier, { name: string; blurb: string }> = {
  none: { name: 'CLEAR SKIES', blurb: 'No modifier. Every tell is honest.' },
  fog: { name: 'FOG', blurb: 'The buy pips are hidden. Trust the smoke.' },
  blackout: { name: 'BLACKOUT', blurb: 'No footsteps. Read the smoke and the pips.' },
  surge: { name: 'SURGE', blurb: 'Every push is 12% faster.' },
  mirror: { name: 'MIRROR', blurb: 'Fake flashes now fire in the real lane too.' },
};

/**
 * The boss's own pattern. One is rolled from the seed, so a second run does not meet the same
 * last stand: LAST STAND escalates push -> double smoke -> sidestep, and THE GAUNTLET opens with a
 * rush, sidesteps early, and closes on an armoured double smoke that wants a parry.
 */
export type BossPattern = 'last-stand' | 'gauntlet';

export interface Plan {
  seed: number;
  modifier: Modifier;
  boss: BossPattern;
  heats: Wave[][];
}

/** Upgrades are bought between stages with coins earned in play. No real money, ever. */
export type UpgradeId =
  | 'extraHit'
  | 'comboShield'
  | 'clutchWindow'
  | 'readWindow'
  | 'coinBonus'
  | 'scoreChip'
  | 'medKit'
  | 'focusCap'
  | 'parryWindow'
  | 'strikePower'
  | 'focusGain';

export interface UpgradeState {
  extraHit: number;
  comboShield: number;
  clutchWindow: number;
  readWindow: number;
  coinBonus: number;
  scoreChip: number;
  focusCap: number;
  parryWindow: number;
  strikePower: number;
  focusGain: number;
}

/** Per-stage objectives. Rolled deterministically from the run seed. */
export type MissionId = 'reads' | 'clutches' | 'combo' | 'noHits' | 'perfect' | 'firstWave' | 'parries' | 'strikes' | 'sRank';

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
  parries: number;
  strikes: number;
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

export type Grade = 'S' | 'A' | 'B' | 'C';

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
  parries: number;
  strikes: number;
  waves: number;
  alive: boolean;
  /** Coins earned in this run. Spent on upgrades between stages. */
  coins: number;
  /** 0-based index of the stage the player is in. */
  stage: number;
  /** Focus charges: one buys one STRIKE, which breaks a push before it lands. */
  focus: number;
  /** Boss phases broken. Three of three is a boss kill. */
  bossHits: number;
  /** Grade earned per completed stage. */
  grades: Grade[];
  upgrades: UpgradeState;
}

export type WaveOutcome = 'correct' | 'wrong';

export interface WaveResult {
  player: number;
  outcome: WaveOutcome;
  gained: number;
  read: boolean;
  clutch: boolean;
  parried: boolean;
  struck: boolean;
  lane: Lane;
}

import type { BossPattern } from './types';

/** The three phases of each boss, in the order they are played, named by what they ask of you. */
const PHASES: Record<BossPattern, [string, string, string]> = {
  'last-stand': ['A PUSH', 'TWO SMOKES', 'A SIDESTEP'],
  gauntlet: ['A RUSH WITH NO WARNING', 'AN EARLY SIDESTEP', 'TWO SMOKES AND ARMOUR'],
};

export interface BossStory {
  /** Which boss the run rolled, in the words the boss bar used during the fight. */
  title: string;
  /** How far the run got. */
  count: string;
  /** The phase that stopped it, and what that phase asked for. Empty when the boss fell. */
  detail: string;
  broken: boolean;
}

/**
 * The boss fight told back to the player on the results screen. A run that never reached the last
 * stage has no boss story and returns null, so the screen stays quiet for an early death.
 *
 * `phasesBroken` is the run's own `bossHits`: three means the boss fell. Fewer means the Core broke
 * on the phase after the last one broken, which is the phase `detail` names.
 */
export function bossStory(boss: BossPattern, phasesBroken: number, stageIndex: number, lastStage: number): BossStory | null {
  if (stageIndex < lastStage) return null;
  const title = boss === 'gauntlet' ? 'BOSS · GAUNTLET' : 'BOSS · LAST STAND';
  const n = Math.max(0, Math.min(3, phasesBroken));
  const phases = PHASES[boss];
  if (n >= 3) return { title, count: 'ALL THREE PHASES BROKEN', detail: '', broken: true };
  if (n === 0) return { title, count: 'NO PHASES BROKEN', detail: `IT OPENED WITH ${phases[0]}`, broken: false };
  return { title, count: `BROKE ${n} OF 3`, detail: `PHASE ${n + 1} WAS ${phases[n]}`, broken: false };
}

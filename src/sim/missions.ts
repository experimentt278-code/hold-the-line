import type { Mission, MissionId, StageStats } from './types';
import type { Rng } from './rng';

/**
 * Stage objectives. Three are rolled per stage from this pool, deterministically from the run seed.
 * Completing one pays coins that can be spent in the next loadout.
 */
export const MISSION_POOL: Mission[] = [
  { id: 'reads', text: 'Land 2 early reads', target: 2, coins: 2, binary: false },
  { id: 'clutches', text: 'Land 2 clutches', target: 2, coins: 2, binary: false },
  { id: 'combo', text: 'Hold 4 in a row', target: 4, coins: 2, binary: false },
  { id: 'noHits', text: 'No Core hits this stage', target: 1, coins: 3, binary: true },
  { id: 'perfect', text: 'Hold every wave', target: 1, coins: 3, binary: true },
  { id: 'firstWave', text: 'Win the first wave', target: 1, coins: 2, binary: true },
];

/** Deterministic three-mission roll for a stage. */
export function rollMissions(rng: Rng, stage: number): Mission[] {
  const pool = MISSION_POOL.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  // stage one never asks for a perfect stage: it is the tutorial stage
  const picked = stage === 0 ? pool.filter((m) => m.id !== 'perfect').slice(0, 3) : pool.slice(0, 3);
  return picked;
}

/** Raw progress toward a mission, from the current stage counters. */
export function missionProgress(id: MissionId, s: StageStats): number {
  switch (id) {
    case 'reads':
      return s.reads;
    case 'clutches':
      return s.clutches;
    case 'combo':
      return s.bestCombo;
    case 'noHits':
      return s.waves > 0 && s.hits === 0 ? 1 : 0;
    case 'perfect':
      return s.waves > 0 && s.correct === s.waves ? 1 : 0;
    case 'firstWave':
      return s.firstWaveCorrect ? 1 : 0;
  }
}

/** Whether a mission is met. Binary missions only count once the stage has been played. */
export function missionDone(id: MissionId, s: StageStats): boolean {
  if (id === 'noHits' || id === 'perfect') return s.waves > 0 && missionProgress(id, s) === 1;
  return missionProgress(id, s) >= MISSION_POOL.find((m) => m.id === id)!.target;
}

/** Coins for all three missions in a stage, plus the clean-sweep bonus. */
export function missionPayout(missions: Mission[], done: boolean[]): number {
  const paid = missions.reduce((sum, m, i) => sum + (done[i] ? m.coins : 0), 0);
  return done.every(Boolean) ? paid + 3 : paid;
}

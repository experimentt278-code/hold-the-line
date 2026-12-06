import { describe, expect, it } from 'vitest';
import { Rng } from './rng';
import { MISSION_POOL, missionDone, missionPayout, missionProgress, rollMissions } from './missions';
import type { StageStats } from './types';

const stats = (over: Partial<StageStats> = {}): StageStats => ({
  hits: 0, correct: 0, waves: 0, reads: 0, clutches: 0, parries: 0, strikes: 0, bestCombo: 0, firstWaveCorrect: false, ...over,
});

describe('missions', () => {
  it('rolls three different missions deterministically', () => {
    const a = rollMissions(new Rng(5), 1);
    const b = rollMissions(new Rng(5), 1);
    expect(a.map((m) => m.id)).toEqual(b.map((m) => m.id));
    expect(a).toHaveLength(3);
    expect(new Set(a.map((m) => m.id)).size).toBe(3);
  });
  it('stage one never asks for a perfect stage', () => {
    for (let s = 0; s < 60; s++) {
      expect(rollMissions(new Rng(s), 0).some((m) => m.id === 'perfect')).toBe(false);
    }
  });
  it('counts reads, clutches and combos', () => {
    expect(missionProgress('reads', stats({ reads: 2 }))).toBe(2);
    expect(missionDone('reads', stats({ reads: 1 }))).toBe(false);
    expect(missionDone('reads', stats({ reads: 2 }))).toBe(true);
    expect(missionDone('combo', stats({ bestCombo: 4 }))).toBe(true);
    expect(missionDone('combo', stats({ bestCombo: 3 }))).toBe(false);
  });
  it('binary missions need a played stage', () => {
    expect(missionDone('noHits', stats())).toBe(false);
    expect(missionDone('noHits', stats({ waves: 3 }))).toBe(true);
    expect(missionDone('noHits', stats({ waves: 3, hits: 1 }))).toBe(false);
    expect(missionDone('perfect', stats({ waves: 3, correct: 3 }))).toBe(true);
    expect(missionDone('perfect', stats({ waves: 3, correct: 2 }))).toBe(false);
  });
  it('pays the sweep bonus only when all three are done', () => {
    const missions = MISSION_POOL.slice(0, 3);
    const one = missionPayout(missions, [true, false, false]);
    expect(one).toBe(missions[0].coins);
    const all = missionPayout(missions, [true, true, true]);
    expect(all).toBe(missions.reduce((s, m) => s + m.coins, 0) + 3);
  });
});

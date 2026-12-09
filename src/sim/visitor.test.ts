import { test, expect, describe } from 'vitest';
import { Game, nextRankFor, rankFor } from './game';
import { buildPlan, flatWaves, STAGES, WAVES_PER_HEAT } from './plan';

/** Play a game to its end with no input, returning the simulated seconds it took. */
function playOut(g: Game): number {
  let elapsed = 0;
  while (g.phase !== 'over' && elapsed < 400) {
    g.step(0.1);
    elapsed += 0.1;
  }
  return elapsed;
}

describe('visitor run', () => {
  test('a visitor run is one stage of three waves and then it ends', () => {
    const g = new Game(4242, 1, {}, { stageCount: 1 });
    expect(g.stageCount).toBe(1);
    expect(g.waves.length).toBe(WAVES_PER_HEAT);
    playOut(g);
    expect(g.phase).toBe('over');
    expect(g.stageIndex).toBe(0);
    expect(g.players[0].grades).toHaveLength(1);
  });

  test('the visitor run is the first stage of the full run on the same seed', () => {
    for (const seed of [1, 7, 99, 12345]) {
      const full = flatWaves(buildPlan(seed));
      const short = new Game(seed, 1, {}, { stageCount: 1 });
      expect(short.waves.map((w) => w.realLane)).toEqual(full.slice(0, WAVES_PER_HEAT).map((w) => w.realLane));
      expect(short.waves.map((w) => w.type)).toEqual(full.slice(0, WAVES_PER_HEAT).map((w) => w.type));
    }
  });

  test('a visitor run is short enough for someone standing at a booth', () => {
    for (const seed of [3, 11, 2027]) {
      const g = new Game(seed, 1, {}, { stageCount: 1 });
      const seconds = playOut(g);
      expect(seconds).toBeLessThan(40);
      expect(seconds).toBeGreaterThan(5);
    }
  });

  test('a full run still plays every stage, and clamps a silly stage count', () => {
    expect(new Game(5).stageCount).toBe(STAGES.length);
    expect(new Game(5, 1, {}, { stageCount: 0 }).stageCount).toBe(1);
    expect(new Game(5, 1, {}, { stageCount: 99 }).stageCount).toBe(STAGES.length);
  });
});

describe('rank ladder', () => {
  test('the next-rank line and the rank agree on every threshold', () => {
    for (const score of [0, 2799, 2800, 5999, 6000, 9499, 9500, 13999, 14000, 99999]) {
      const next = nextRankFor(score);
      const rank = rankFor(score).title;
      if (next === null) {
        expect(rank).toBe('ORACLE');
      } else {
        expect(next.need).toBeGreaterThan(0);
        expect(rankFor(score + next.need).title).toBe(next.title);
        expect(rankFor(score + next.need - 1).title).not.toBe(next.title);
      }
    }
  });

  test('an exact rank boundary asks for nothing and reports the next rank up', () => {
    expect(nextRankFor(2800)).toEqual({ title: 'ANALYST', need: 3200 });
    expect(nextRankFor(0)).toEqual({ title: 'SCOUT', need: 2800 });
    expect(nextRankFor(14000)).toBeNull();
  });
});

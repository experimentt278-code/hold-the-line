import { describe, expect, it } from 'vitest';
import { bossFor, buildPlan, STAGES } from './plan';
import type { Wave } from './types';

const bossWaves = (seed: number): Wave[] => buildPlan(seed).heats[STAGES.length - 1];
const seeds = [...Array(60).keys()].map((i) => i + 1);

describe('boss patterns', () => {
  it('rolls both patterns across seeds, deterministically', () => {
    const seen = new Set<string>();
    for (const seed of seeds) {
      seen.add(bossFor(seed));
      expect(bossFor(seed)).toBe(bossFor(seed));
    }
    expect(seen.has('last-stand')).toBe(true);
    expect(seen.has('gauntlet')).toBe(true);
  });

  it('keeps the plan and the pattern in step', () => {
    for (const seed of seeds.slice(0, 30)) {
      const plan = buildPlan(seed);
      expect(plan.boss).toBe(bossFor(seed));
      expect(plan.heats[STAGES.length - 1].every((w) => w.type === 'boss')).toBe(true);
    }
  });

  it('last stand escalates: double smoke, then a sidestep', () => {
    const seed = seeds.find((s) => bossFor(s) === 'last-stand')!;
    const [p0, p1, p2] = bossWaves(seed);
    expect(p0!.doubleSmoke).toBe(false);
    expect(p1!.doubleSmoke).toBe(true);
    expect(p2!.shiftLane).not.toBeNull();
    expect(p2!.shiftAt).toBeGreaterThan(0);
  });

  it('the gauntlet opens fast, sidesteps early, and closes on armour', () => {
    const seed = seeds.find((s) => bossFor(s) === 'gauntlet')!;
    const [p0, p1, p2] = bossWaves(seed);
    expect(p0!.smokeAt / p0!.duration).toBeGreaterThan(0.55);
    expect(p1!.shiftLane).not.toBeNull();
    expect(p1!.shiftAt / p1!.duration).toBeLessThan(0.5);
    expect(p2!.doubleSmoke).toBe(true);
    expect(p2!.parry).toBe(true);
  });

  it('every boss phase is still readable: a smoke tell inside the wave', () => {
    for (const seed of seeds.slice(0, 30)) {
      for (const w of bossWaves(seed)) {
        expect(w.smokeAt).toBeGreaterThan(0);
        expect(w.smokeAt).toBeLessThan(w.duration);
        expect(w.buy[w.realLane]).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

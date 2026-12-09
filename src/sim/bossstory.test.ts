import { describe, expect, it } from 'vitest';
import { bossStory } from './bossstory';
import { bossFor, buildPlan, STAGES } from './plan';

const LAST = STAGES.length - 1;

describe('the boss story on the results screen', () => {
  it('says nothing about a boss the player never reached', () => {
    expect(bossStory('gauntlet', 0, 3, LAST)).toBeNull();
    expect(bossStory('last-stand', 2, LAST - 1, LAST)).toBeNull();
  });

  it('names the boss the run rolled, in the words the boss bar used', () => {
    expect(bossStory('gauntlet', 1, LAST, LAST)?.title).toBe('BOSS · GAUNTLET');
    expect(bossStory('last-stand', 1, LAST, LAST)?.title).toBe('BOSS · LAST STAND');
  });

  it('says which phase stopped the run, and what that phase asked for', () => {
    expect(bossStory('last-stand', 1, LAST, LAST)?.count).toBe('BROKE 1 OF 3');
    expect(bossStory('last-stand', 1, LAST, LAST)?.detail).toBe('PHASE 2 WAS TWO SMOKES');
    expect(bossStory('gauntlet', 2, LAST, LAST)?.detail).toBe('PHASE 3 WAS TWO SMOKES AND ARMOUR');
    expect(bossStory('gauntlet', 0, LAST, LAST)?.detail).toBe('IT OPENED WITH A RUSH WITH NO WARNING');
  });

  it('marks a broken boss, with no phase left to name', () => {
    const broken = bossStory('gauntlet', 3, LAST, LAST);
    expect(broken?.broken).toBe(true);
    expect(broken?.count).toBe('ALL THREE PHASES BROKEN');
    expect(broken?.detail).toBe('');
  });

  it('clamps a count the run cannot have', () => {
    expect(bossStory('gauntlet', 7, LAST, LAST)?.broken).toBe(true);
    expect(bossStory('gauntlet', -2, LAST, LAST)?.count).toBe('NO PHASES BROKEN');
  });

  it('agrees with the plan about which boss each seed rolls', () => {
    for (const seed of [63, 777, 1234, 90210]) {
      const plan = buildPlan(seed);
      const want = bossFor(seed) === 'gauntlet' ? 'BOSS · GAUNTLET' : 'BOSS · LAST STAND';
      expect(bossStory(plan.boss, 0, LAST, LAST)?.title).toBe(want);
    }
  });
});

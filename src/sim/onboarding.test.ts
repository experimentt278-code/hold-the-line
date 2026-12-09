import { describe, expect, it } from 'vitest';
import { buildPlan, FIRST_WAVE_SMOKE, FIRST_WAVE_TIME, landLane } from './plan';

describe('the first wave of a run', () => {
  it('is always a clean read, on every seed, with a runway a first-timer can use', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const w = buildPlan(seed).heats[0][0];
      expect(w.type).toBe('push');
      expect(w.baitLane).toBeNull();
      expect(w.baitFlashAt).toBe(-1);
      expect(w.doubleSmoke).toBe(false);
      expect(w.shiftLane).toBeNull();
      expect(w.parry).toBe(false);
      expect(w.mirrorFlash).toBe(false);
      expect(w.duration).toBe(FIRST_WAVE_TIME);
      // the smoke has to land early enough to act on it
      expect(w.duration - w.smokeAt).toBeGreaterThanOrEqual(5);
      expect(w.smokeAt).toBe(FIRST_WAVE_SMOKE);
      // the pips agree with the smoke on this wave, so the first lesson is not a contradiction
      expect(w.buy[w.realLane]).toBe(3);
      // and it never lands in MID, because a first-timer starts in MID and would win by standing still
      expect(w.realLane).not.toBe(1);
    }
  });

  it('leaves the rest of stage 1 alone: later waves still bring the fakes', () => {
    let baited = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const waves = buildPlan(seed).heats[0];
      for (const w of waves.slice(1)) if (w.baitLane !== null) baited++;
      expect(landLane(waves[1])).toBeGreaterThanOrEqual(0);
    }
    expect(baited).toBeGreaterThan(30);
  });
});

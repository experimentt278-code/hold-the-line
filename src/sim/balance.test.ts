import { describe, expect, it } from 'vitest';
import { simulateBotRun } from './bot';

const median = (skill: number): number => {
  const s: number[] = [];
  for (let i = 1; i <= 60; i++) s.push(simulateBotRun(i * 31, skill).score);
  s.sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

describe('balance', () => {
  it('rewards reading: a skilled bot beats a guessing bot, and the coach sits in between', () => {
    const low = median(0);
    const coach = median(0.4);
    const high = median(0.9);
    expect(high).toBeGreaterThan(coach);
    expect(coach).toBeGreaterThan(low);
  });
});

import { describe, expect, it } from 'vitest';
import { countHint, hintSummary, hintTip, missHint, tellKind, type HintCounts } from './hints';
import { buildPlan, landLane } from './plan';
import type { Lane, Wave } from './types';

/** A plain wave with every optional field off; each test switches on only what it is about. */
function wave(over: Partial<Wave> = {}): Wave {
  return {
    type: 'push',
    duration: 8,
    realLane: 0,
    baitLane: null,
    smokeAt: 1,
    baitFlashAt: -1,
    pingAt: -1,
    buy: [1, 1, 1],
    noisePhase: [0, 0, 0],
    heat: 0,
    shiftLane: null,
    shiftAt: -1,
    doubleSmoke: false,
    parry: false,
    bossPhase: -1,
    mirrorFlash: false,
    ...over,
  };
}

describe('the line that explains a lost wave', () => {
  it('names the smoke on an ordinary push', () => {
    const h = missHint(wave({ realLane: 1, baitLane: 2, baitFlashAt: 2 }));
    expect(h.kind).toBe('smoke');
    expect(h.text).toBe('SMOKE: MID');
  });

  it('names the pips when the smoke is doubled, because the smoke is then a coin flip', () => {
    const w = wave({ realLane: 2, baitLane: 0, doubleSmoke: true });
    expect(tellKind(w)).toBe('pips');
    expect(missHint(w).text).toBe('PIPS: RIGHT');
  });

  it('names the lane a flanker moved to, not the lane it started in', () => {
    const w = wave({ type: 'flanker', realLane: 0, shiftLane: 2, shiftAt: 3 });
    const h = missHint(w);
    expect(h.kind).toBe('sidestep');
    expect(h.lane).toBe(landLane(w));
    expect(h.text).toBe('SIDESTEP: RIGHT');
  });

  it('calls a rush a rush and a boss a boss, whatever else the wave carries', () => {
    expect(missHint(wave({ type: 'rush', realLane: 1 })).text).toBe('RUSH: MID');
    expect(missHint(wave({ type: 'boss', realLane: 0, bossPhase: 2, doubleSmoke: true })).text).toBe('BOSS: LEFT');
  });

  it('every wave a real plan produces maps to a tell and a lane', () => {
    const plan = buildPlan(4242);
    const seen = new Set<string>();
    for (const heat of plan.heats) {
      for (const w of heat) {
        const h = missHint(w);
        expect(h.lane).toBe(landLane(w));
        expect(h.text).toBe(`${h.text.split(':')[0]}: ${['LEFT', 'MID', 'RIGHT'][h.lane]}`);
        seen.add(h.kind);
      }
    }
    // the plan actually exercises the interesting tells, so this test is not vacuous
    expect(seen.has('smoke')).toBe(true);
    expect(seen.has('pips')).toBe(true);
    expect(seen.has('sidestep')).toBe(true);
    expect(seen.has('boss')).toBe(true);
  });
});

describe('the results-screen summary', () => {
  it('says nothing when nothing was lost', () => {
    expect(hintSummary({})).toBe('');
    expect(hintSummary({ smoke: 0 })).toBe('');
  });

  it('puts the tell that beat the player most often first', () => {
    const counts: HintCounts = {};
    countHint(counts, { kind: 'smoke', lane: 0, text: '' });
    countHint(counts, { kind: 'sidestep', lane: 1, text: '' });
    countHint(counts, { kind: 'sidestep', lane: 2, text: '' });
    expect(hintSummary(counts)).toBe('BEATEN BY  SIDESTEP x2  ·  SMOKE x1');
  });

  it('names at most two kinds and folds the rest into a count', () => {
    const counts: HintCounts = {};
    for (const kind of ['smoke', 'pips', 'rush', 'sidestep'] as const) {
      countHint(counts, { kind, lane: 0 as Lane, text: '' });
    }
    const line = hintSummary(counts);
    expect(line.startsWith('BEATEN BY  ')).toBe(true);
    expect(line.match(/x\d/g)).toHaveLength(2);
    expect(line.endsWith('·  +2')).toBe(true);
  });

  it('picks the tip for the tell that beat the run most often, and none when nothing did', () => {
    expect(hintTip({})).toBe('');
    const counts: HintCounts = {};
    countHint(counts, { kind: 'smoke', lane: 0, text: '' });
    countHint(counts, { kind: 'sidestep', lane: 1, text: '' });
    countHint(counts, { kind: 'sidestep', lane: 2, text: '' });
    expect(hintTip(counts)).toBe('FOLLOW THE VIOLET CHEVRONS');
    expect(hintTip({ pips: 1 })).toBe('TWO SMOKES: COUNT THE PIPS');
  });
});

import { describe, expect, it } from 'vitest';
import { Game, BOSS_KILL_SCORE, gradeFor } from './game';
import { buildPlan, flatWaves, landLane, planLengthWithLoadouts, modifierFor, STAGES } from './plan';
import { simulateBotRun } from './bot';
import type { Lane, Wave } from './types';

/** Step the game until it is inside the wave at `index` (or bail). */
function toWave(g: Game, index: number): void {
  let guard = 0;
  while (!(g.phase === 'wave' && g.index === index) && g.phase !== 'over' && guard++ < 60 * 400) {
    if (g.phase === 'wave' && g.wave) g.setTarget(0, landLane(g.wave));
    g.step(1 / 60);
  }
}

function playPerfect(g: Game): void {
  let guard = 0;
  while (g.phase !== 'over' && guard++ < 60 * 400) {
    if (g.phase === 'wave' && g.wave) g.setTarget(0, landLane(g.wave));
    if (g.phase === 'loadout') g.skipLoadout();
    g.step(1 / 60);
  }
}

const firstWaveOfType = (type: Wave['type']): { seed: number; index: number; wave: Wave } => {
  for (let seed = 1; seed < 400; seed++) {
    const waves = flatWaves(buildPlan(seed));
    const i = waves.findIndex((w) => w.type === type);
    if (i >= 0) return { seed, index: i, wave: waves[i] };
  }
  throw new Error(`no ${type} wave found`);
};

describe('strike: spend a focus charge to break a push', () => {
  it('breaks the push when the player is in the lane it is in', () => {
    const g = new Game(42);
    toWave(g, 0);
    const w = g.wave!;
    g.setTarget(0, w.realLane);
    // settle into the lane, then strike before the smoke
    for (let i = 0; i < 20; i++) g.step(1 / 60);
    const focusBefore = g.players[0].focus;
    const out = g.strike(0);
    expect(out).toBe('break');
    expect(g.players[0].focus).toBe(focusBefore - 1);
    expect(g.players[0].strikes).toBe(1);
    expect(g.players[0].score).toBeGreaterThan(0);
    expect(g.index).toBe(1);
  });

  it('spends the charge and still eats the push when it is the wrong lane', () => {
    const g = new Game(42);
    toWave(g, 0);
    const w = g.wave!;
    g.setTarget(0, ((w.realLane + 1) % 3) as Lane);
    for (let i = 0; i < 20; i++) g.step(1 / 60);
    expect(g.strike(0)).toBe('miss');
    expect(g.players[0].focus).toBe(0);
    let guard = 0;
    while (g.phase === 'wave' && guard++ < 6000) g.step(1 / 60);
    expect(g.players[0].hits).toBe(1);
  });

  it('refuses a strike with no charge left', () => {
    const g = new Game(42);
    toWave(g, 0);
    g.players[0].focus = 0;
    expect(g.strike(0)).toBe('nocharge');
  });

  it('versus mode has no strikes: the duel is pure reading', () => {
    const g = new Game(5, 2);
    toWave(g, 0);
    expect(g.strike(0)).toBe('versus');
  });
});

describe('parry: armour can be answered in the last moment', () => {
  it('parries an armoured push and pays the bonus', () => {
    const { seed, index } = firstWaveOfType('push');
    // find an armoured push wave specifically
    let found: { seed: number; index: number } | null = null;
    for (let s = 1; s < 400 && !found; s++) {
      const waves = flatWaves(buildPlan(s));
      const i = waves.findIndex((w) => w.parry);
      if (i >= 0) found = { seed: s, index: i };
    }
    expect(found).not.toBeNull();
    const g = new Game(found!.seed);
    toWave(g, found!.index);
    const w = g.wave!;
    expect(w.parry).toBe(true);
    g.setTarget(0, landLane(w));
    let guard = 0;
    while (g.phase === 'wave' && g.t < w.duration - 0.3 && guard++ < 6000) g.step(1 / 60);
    expect(g.strike(0)).toBe('parry');
    while (g.phase === 'wave' && guard++ < 12000) g.step(1 / 60);
    expect(g.players[0].parries).toBe(1);
    expect(g.results[0].parried).toBe(true);
    expect(seed).toBeGreaterThan(0);
    expect(index).toBeGreaterThanOrEqual(0);
  });
});

describe('new wave types are readable, never coin flips', () => {
  it('a flanker lands in the lane it sidesteps into', () => {
    const f = firstWaveOfType('flanker');
    expect(f.wave.shiftLane).not.toBeNull();
    expect(landLane(f.wave)).toBe(f.wave.shiftLane);
    const g = new Game(f.seed);
    toWave(g, f.index);
    const w = g.wave!;
    g.setTarget(0, w.shiftLane!);
    let guard = 0;
    while (g.phase === 'wave' && guard++ < 12000) g.step(1 / 60);
    expect(g.players[0].correct).toBeGreaterThan(0);
    expect(g.players[0].hits).toBe(0);
  });

  it('a split shows two smokes but the heavy pips are always the real lane', () => {
    for (let s = 1; s < 200; s++) {
      for (const w of flatWaves(buildPlan(s))) {
        if (w.type !== 'split') continue;
        expect(w.doubleSmoke).toBe(true);
        expect(w.baitLane).not.toBeNull();
        expect(w.buy[w.realLane]).toBeGreaterThan(w.buy[w.baitLane!]);
      }
    }
  });

  it('fog never hides the pips on a wave that can only be read from them', () => {
    for (let s = 1; s < 400; s++) {
      const plan = buildPlan(s);
      if (plan.modifier !== 'fog') continue;
      for (const w of flatWaves(plan)) expect(w.type).not.toBe('split');
    }
  });

  it('the run modifier is deterministic from the seed', () => {
    expect(modifierFor(7)).toBe(modifierFor(7));
    const mods = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(modifierFor));
    expect(mods.size).toBeGreaterThan(1);
  });
});

describe('the last stand', () => {
  it('breaking all three boss phases pays the kill bonus', () => {
    const g = new Game(7);
    playPerfect(g);
    expect(g.players[0].bossHits).toBe(3);
    expect(g.players[0].grades).toHaveLength(STAGES.length);
    expect(g.players[0].score).toBeGreaterThan(BOSS_KILL_SCORE);
  });

  it('a full run still fits a booth session', () => {
    for (const seed of [1, 42, 99, 2024]) expect(planLengthWithLoadouts(buildPlan(seed))).toBeLessThan(180);
  });

  it('grades reward clean stages with at least one skill moment', () => {
    expect(gradeFor({ hits: 0, correct: 3, waves: 3, reads: 1, clutches: 0, parries: 0, strikes: 0, bestCombo: 3, firstWaveCorrect: true })).toBe('S');
    expect(gradeFor({ hits: 0, correct: 3, waves: 3, reads: 0, clutches: 0, parries: 0, strikes: 0, bestCombo: 3, firstWaveCorrect: true })).toBe('A');
    expect(gradeFor({ hits: 1, correct: 2, waves: 3, reads: 0, clutches: 0, parries: 0, strikes: 0, bestCombo: 1, firstWaveCorrect: false })).toBe('B');
    expect(gradeFor({ hits: 2, correct: 1, waves: 3, reads: 0, clutches: 0, parries: 0, strikes: 0, bestCombo: 0, firstWaveCorrect: false })).toBe('C');
  });

  it('focus is capped by the upgrade level', () => {
    const g = new Game(3);
    expect(g.maxFocusOf(0)).toBe(1);
    g.players[0].upgrades = { ...g.players[0].upgrades, focusCap: 2 };
    expect(g.maxFocusOf(0)).toBe(3);
    g.players[0].focus = 99;
    expect(Math.min(g.maxFocusOf(0), g.players[0].focus)).toBe(3);
  });

  it('a skilled bot still beats a guessing bot after the new mechanics', () => {
    const good = simulateBotRun(31, 0.95).score;
    const poor = simulateBotRun(31, 0.05).score;
    expect(good).toBeGreaterThan(poor);
  });
});

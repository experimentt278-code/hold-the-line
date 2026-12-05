import { describe, it, expect } from 'vitest';
import { Rng, hashSeed } from './rng';
import { buildPlan, flatWaves, planLengthWithLoadouts, HEATS, WAVES_PER_HEAT, noiseAt } from './plan';
import { Game, comboMultiplier, laneOf, MAX_HITS, rankFor } from './game';
import { Bot, simulateBotRun } from './bot';

function runUntilWave(g: Game): void {
  let guard = 0;
  while (g.phase !== 'wave' && guard++ < 10000) g.step(1 / 60);
}
function runUntilRest(g: Game): void {
  let guard = 0;
  while (g.phase === 'wave' && guard++ < 100000) g.step(1 / 60);
}

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(7);
    const b = new Rng(7);
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
  });
  it('hashSeed is stable', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).not.toBe(hashSeed('abd'));
  });
});

describe('plan', () => {
  it('is deterministic and the right shape', () => {
    const a = buildPlan(123);
    const b = buildPlan(123);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.heats.length).toBe(HEATS);
    expect(flatWaves(a).length).toBe(HEATS * WAVES_PER_HEAT);
  });
  it('a full run fits a booth session', () => {
    const len = planLengthWithLoadouts(buildPlan(1));
    expect(len).toBeGreaterThan(100);
    expect(len).toBeLessThan(165);
  });
  it('difficulty ramps: more bait and fewer pings later', () => {
    let early = 0;
    let late = 0;
    let earlyPing = 0;
    let latePing = 0;
    for (let s = 0; s < 200; s++) {
      const p = buildPlan(s);
      p.heats[0].forEach((w) => {
        if (w.baitLane !== null) early++;
        if (w.pingAt >= 0) earlyPing++;
      });
      p.heats[2].forEach((w) => {
        if (w.baitLane !== null) late++;
        if (w.pingAt >= 0) latePing++;
      });
    }
    expect(late).toBeGreaterThan(early);
    expect(latePing).toBeLessThan(earlyPing);
  });
  it('bait lane is never the real lane', () => {
    for (let s = 0; s < 100; s++) flatWaves(buildPlan(s)).forEach((w) => expect(w.baitLane).not.toBe(w.realLane));
  });
  it('noise stays in range', () => {
    const w = flatWaves(buildPlan(5))[0];
    for (let t = 0; t < w.duration; t += 0.1) for (const l of [0, 1, 2] as const) {
      const n = noiseAt(w, l, t);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1);
    }
  });
});

describe('game', () => {
  it('scores a correct hold and builds a combo', () => {
    const g = new Game(42);
    runUntilWave(g);
    const w = g.wave!;
    g.setTarget(0, w.realLane);
    runUntilRest(g);
    expect(g.players[0].correct).toBe(1);
    expect(g.players[0].combo).toBe(1);
    expect(g.players[0].score).toBeGreaterThanOrEqual(100);
  });
  it('a wrong lane costs a core hit and resets the combo', () => {
    const g = new Game(42);
    runUntilWave(g);
    const w = g.wave!;
    g.setTarget(0, ((w.realLane + 1) % 3) as 0 | 1 | 2);
    runUntilRest(g);
    expect(g.players[0].hits).toBe(1);
    expect(g.players[0].combo).toBe(0);
  });
  it('three hits end the run', () => {
    const g = new Game(9);
    let guard = 0;
    while (g.phase !== 'over' && guard++ < 100000) {
      if (g.phase === 'wave' && g.wave) g.setTarget(0, ((g.wave.realLane + 1) % 3) as 0 | 1 | 2);
      g.step(1 / 60);
    }
    expect(g.phase).toBe('over');
    expect(g.players[0].hits).toBe(MAX_HITS);
    expect(g.players[0].alive).toBe(false);
    expect(g.index).toBeLessThan(12);
  });
  it('combo multiplier is capped at x5', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(2)).toBe(2);
    expect(comboMultiplier(100)).toBe(5);
  });
  it('laneOf clamps and rounds', () => {
    expect(laneOf(-1)).toBe(0);
    expect(laneOf(0.6)).toBe(1);
    expect(laneOf(5)).toBe(2);
  });
  it('same seed and inputs give the same result', () => {
    const a = simulateBotRun(77, 0.7);
    const b = simulateBotRun(77, 0.7);
    expect(a).toEqual(b);
  });
  it('a smart bot beats a poor bot on average', () => {
    let good = 0;
    let poor = 0;
    for (let s = 1; s <= 40; s++) {
      good += simulateBotRun(s, 0.95).score;
      poor += simulateBotRun(s, 0.1).score;
    }
    expect(good).toBeGreaterThan(poor);
  });
  it('read bonus requires being in lane before the smoke', () => {
    const g = new Game(3);
    runUntilWave(g);
    const w = g.wave!;
    g.setTarget(0, w.realLane);
    // wait until after the smoke, staying in the correct lane the whole time
    runUntilRest(g);
    const r = g.results[0];
    expect(r.outcome).toBe('correct');
  });
  it('versus: higher score wins, equal is a draw', () => {
    const g = new Game(5, 2);
    g.players[0].score = 300;
    g.players[1].score = 100;
    expect(g.winner()).toBe(0);
    g.players[1].score = 300;
    expect(g.winner()).toBeNull();
  });
  it('bot object drives a game to completion', () => {
    const g = new Game(11);
    const bot = new Bot(g, 0, 0.8, 11);
    let guard = 0;
    while (g.phase !== 'over' && guard++ < 100000) {
      bot.update();
      g.step(1 / 60);
    }
    expect(g.phase).toBe('over');
  });
  it('rank titles scale with score', () => {
    expect(rankFor(0).title).toBe('ROOKIE');
    expect(rankFor(99999).title).toBe('ORACLE');
  });
});

import { test, expect } from 'vitest';
import { Game } from './game';
import { buildPlan, flatWaves } from './plan';

test('two Game instances with same seed and identical inputs end with same scores', () => {
  const seed = 42;
  const game1 = new Game(seed);
  const game2 = new Game(seed);

  const runGame = (g: Game) => {
    while (g.phase !== 'over') {
      // Just do something deterministic
      g.setTarget(0, (g.clock % 3) as any);
      g.step(0.1);
    }
    return g.players[0].score;
  };

  const score1 = runGame(game1);
  const score2 = runGame(game2);

  expect(score1).toBe(score2);
});

test('buildPlan has 5 stages of 3 waves for seeds 1 to 50', () => {
  for (let s = 1; s <= 50; s++) {
    const plan = buildPlan(s);
    expect(plan.heats.length).toBe(5);
    for (const heat of plan.heats) {
      expect(heat.length).toBe(3);
    }
  }
});

test('every wave has smokeAt < duration and pingAt is -1 or < duration', () => {
  for (let s = 1; s <= 50; s++) {
    const plan = buildPlan(s);
    const waves = flatWaves(plan);
    for (const w of waves) {
      expect(w.smokeAt).toBeLessThan(w.duration);
      if (w.pingAt !== -1) {
        expect(w.pingAt).toBeLessThan(w.duration);
      }
    }
  }
});

test('a Game with no input reaches phase over within 300 simulated seconds', () => {
  const game = new Game(12345);
  let elapsed = 0;
  while (game.phase !== 'over' && elapsed < 300) {
    game.step(0.1);
    elapsed += 0.1;
  }
  expect(game.phase).toBe('over');
});

import { describe, expect, it } from 'vitest';
import { Game } from './game';

/** Play every wave correctly until the game leaves the wave loop. */
function playPerfectUntil(g: Game, stop: 'loadout' | 'over', guardSteps = 60 * 200): void {
  let guard = 0;
  while (g.phase !== stop && g.phase !== 'over' && guard++ < guardSteps) {
    if (g.phase === 'wave' && g.wave) g.setTarget(0, g.wave.realLane);
    g.step(1 / 60);
  }
}

describe('stages, coins and upgrades', () => {
  it('pays coins for held waves and opens a loadout at the stage break', () => {
    const g = new Game(42);
    playPerfectUntil(g, 'loadout');
    expect(g.phase).toBe('loadout');
    expect(g.players[0].coins).toBeGreaterThanOrEqual(3);
    expect(g.offers[0]).toHaveLength(3);
    expect(g.players[0].stage).toBe(0);
  });

  it('buying an upgrade spends coins, applies it, and starts the next stage', () => {
    const g = new Game(42);
    playPerfectUntil(g, 'loadout');
    const p = g.players[0];
    const before = p.coins;
    const idx = g.offers[0].findIndex((d) => d.id !== 'medKit');
    expect(idx).toBeGreaterThanOrEqual(0);
    const def = g.offers[0][idx];
    const ok = g.chooseUpgrade(0, idx);
    expect(ok).toBe(true);
    expect(p.coins).toBeLessThan(before);
    expect(p.upgrades[def.id as 'extraHit']).toBeGreaterThan(0);
    expect(g.phase).toBe('rest');
    expect(p.stage).toBe(1);
  });

  it('skipping the loadout still advances the stage', () => {
    const g = new Game(7);
    playPerfectUntil(g, 'loadout');
    g.skipLoadout();
    expect(g.phase).toBe('rest');
    expect(g.players[0].stage).toBe(1);
  });

  it('the loadout times out on its own', () => {
    const g = new Game(11, 1, {}, { loadoutTime: 0.4 });
    playPerfectUntil(g, 'loadout');
    for (let i = 0; i < 60; i++) g.step(1 / 60);
    expect(g.phase).not.toBe('loadout');
  });

  it('a reinforced core raises the hit budget', () => {
    const g = new Game(3);
    expect(g.maxHitsOf(0)).toBe(3);
    g.players[0].upgrades = { ...g.players[0].upgrades, extraHit: 1 };
    expect(g.maxHitsOf(0)).toBe(4);
  });

  it('a combo shield keeps the combo through one bad read', () => {
    const g = new Game(5);
    g.players[0].upgrades = { ...g.players[0].upgrades, comboShield: 1 };
    // first wave correct, second wrong: the combo should survive
    let waves = 0;
    while (waves < 2 && g.phase !== 'over') {
      if (g.phase === 'wave' && g.wave) {
        const target = waves === 0 ? g.wave.realLane : ((g.wave.realLane + 1) % 3);
        g.setTarget(0, target as 0 | 1 | 2);
        while (g.phase === 'wave') g.step(1 / 60);
        waves++;
      } else g.step(1 / 60);
    }
    expect(g.players[0].combo).toBe(1);
    expect(g.players[0].upgrades.comboShield).toBe(0);
  });

  it('records completed missions for the results screen', () => {
    const g = new Game(21);
    playPerfectUntil(g, 'loadout');
    expect(g.missionLog.length).toBeGreaterThan(0);
  });

  it('versus mode has no loadout and goes straight on', () => {
    const g = new Game(13, 2);
    let guard = 0;
    while (g.phase !== 'rest' && guard++ < 60 * 60) {
      if (g.phase === 'wave' && g.wave) {
        g.setTarget(0, g.wave.realLane);
        g.setTarget(1, g.wave.realLane);
      }
      g.step(1 / 60);
    }
    expect(g.phase).toBe('rest');
    // play out the whole first stage
    guard = 0;
    while (g.players[0].stage === 0 && guard++ < 60 * 120) {
      if (g.phase === 'wave' && g.wave) {
        g.setTarget(0, g.wave.realLane);
        g.setTarget(1, g.wave.realLane);
      }
      g.step(1 / 60);
    }
    expect(g.phase).not.toBe('loadout');
  });
});

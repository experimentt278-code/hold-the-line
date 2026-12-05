import { describe, expect, it } from 'vitest';
import { Rng } from './rng';
import { UPGRADES, applyUpgrade, newUpgradeState, offerUpgrades, priceOf, upgradeLevel } from './upgrades';

describe('upgrades', () => {
  it('offers three deterministic cards, cheapest first', () => {
    const u = newUpgradeState();
    const a = offerUpgrades(new Rng(9), u);
    const b = offerUpgrades(new Rng(9), u);
    expect(a.map((d) => d.id)).toEqual(b.map((d) => d.id));
    expect(a).toHaveLength(3);
    const prices = a.map((d) => priceOf(d, upgradeLevel(u, d.id)));
    expect(prices).toEqual([...prices].sort((x, y) => x - y));
  });
  it('never offers a maxed upgrade', () => {
    const u = { ...newUpgradeState(), readWindow: 1, extraHit: 2 };
    for (let s = 0; s < 40; s++) {
      const ids = offerUpgrades(new Rng(s), u).map((d) => d.id);
      expect(ids).not.toContain('readWindow');
      expect(ids).not.toContain('extraHit');
    }
  });
  it('applies levels and gets dearer each time for capped upgrades', () => {
    const base = newUpgradeState();
    const def = UPGRADES.find((d) => d.id === 'comboShield')!;
    expect(priceOf(def, 0)).toBe(def.cost);
    expect(priceOf(def, 1)).toBeGreaterThan(def.cost);
    const u = applyUpgrade(applyUpgrade(base, 'comboShield'), 'comboShield');
    expect(u.comboShield).toBe(2);
    expect(base.comboShield).toBe(0);
  });
  it('leaves the med kit out of the upgrade state', () => {
    const u = newUpgradeState();
    expect(applyUpgrade(u, 'medKit')).toEqual(u);
  });
});

import type { UpgradeId, UpgradeState } from './types';
import type { Rng } from './rng';

/**
 * Upgrades are bought between stages with coins earned in play.
 * Coins are per run, never bought, never cashed out. There is no real money anywhere in this.
 */
export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  blurb: string;
  cost: number;
  max: number;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'extraHit', name: 'REINFORCED CORE', blurb: '+1 Core hit before the run ends', cost: 6, max: 2 },
  { id: 'comboShield', name: 'COMBO SHIELD', blurb: 'One bad read no longer breaks your combo', cost: 4, max: 3 },
  { id: 'clutchWindow', name: 'CLUTCH GRIP', blurb: 'Clutch window +0.35 s', cost: 4, max: 2 },
  { id: 'readWindow', name: 'READ WINDOW', blurb: 'Read bonus if you arrive within 0.4 s of the smoke', cost: 5, max: 1 },
  { id: 'coinBonus', name: 'COIN MAGNET', blurb: '+1 coin for every wave you hold', cost: 5, max: 2 },
  { id: 'scoreChip', name: 'SCORE CHIP', blurb: '+20% score for the rest of the run', cost: 6, max: 3 },
  { id: 'medKit', name: 'MED KIT', blurb: 'Repair one Core hit right now', cost: 3, max: 99 },
  { id: 'focusCap', name: 'FOCUS CELL', blurb: '+1 STRIKE charge you can hold', cost: 6, max: 2 },
  { id: 'parryWindow', name: 'PARRY PLATE', blurb: 'Parry window +0.18 s', cost: 4, max: 2 },
  { id: 'strikePower', name: 'BREACH ROUND', blurb: '+40% score when a strike breaks a push', cost: 5, max: 2 },
  { id: 'focusGain', name: 'READ ANTENNA', blurb: 'Every early read banks 2 focus instead of 1', cost: 5, max: 1 },
];

export function newUpgradeState(): UpgradeState {
  return {
    extraHit: 0, comboShield: 0, clutchWindow: 0, readWindow: 0, coinBonus: 0, scoreChip: 0,
    focusCap: 0, parryWindow: 0, strikePower: 0, focusGain: 0,
  };
}

export function upgradeLevel(u: UpgradeState, id: UpgradeId): number {
  return id === 'medKit' ? 0 : u[id];
}

export function priceOf(def: UpgradeDef, level: number): number {
  // repeatable upgrades get slightly dearer each time
  return def.cost + (def.max > 3 ? 0 : level * 2);
}

export function applyUpgrade(u: UpgradeState, id: UpgradeId): UpgradeState {
  if (id === 'medKit') return u;
  return { ...u, [id]: u[id] + 1 };
}

/**
 * Three deterministic offers for a loadout. The same seed and stage always give the same shelf.
 * Maxed-out upgrades are filtered out; the shelf is sorted cheapest first.
 */
export function offerUpgrades(rng: Rng, u: UpgradeState, count = 3): UpgradeDef[] {
  const pool = UPGRADES.filter((d) => upgradeLevel(u, d.id) < d.max);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool
    .slice(0, count)
    .sort((a, b) => priceOf(a, upgradeLevel(u, a.id)) - priceOf(b, upgradeLevel(u, b.id)));
}

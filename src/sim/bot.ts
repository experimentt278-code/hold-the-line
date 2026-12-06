import { Game } from './game';
import { Rng } from './rng';
import { noiseAt, landLane } from './plan';
import { priceOf, upgradeLevel } from './upgrades';
import type { Lane, PlayerState, UpgradeId } from './types';

/** Buying order the bot (and the Ghost Coach) follows when it has coins to spend. */
const SHOP_PRIORITY: UpgradeId[] = [
  'extraHit', 'scoreChip', 'focusCap', 'comboShield', 'strikePower', 'readWindow', 'parryWindow', 'clutchWindow', 'coinBonus', 'medKit',
];

/**
 * A simple reading bot. It is used for the attract-mode demo, the Ghost Coach
 * and the tests. It reads the same tells a person can read, with a skill knob.
 * Skilled bots also spend focus on strikes and parry armoured pushes.
 */
export class Bot {
  private rng: Rng;
  private lastIndex = -1;
  private decidedSmoke = false;
  private decidedPing = false;
  private decidedStrike = false;
  private decidedParry = false;
  private reactionDelay = 0;
  private pendingLane: Lane | null = null;
  private pendingAt = 0;

  constructor(
    private game: Game,
    private player: number,
    private skill: number,
    seed: number,
  ) {
    this.rng = new Rng(seed ^ 0x9e3779b9);
  }

  update(): void {
    const g = this.game;
    if (g.phase === 'loadout') {
      this.shop();
      return;
    }
    if (g.phase !== 'wave' || !g.wave) return;
    const w = g.wave;
    const p = g.players[this.player];
    if (g.index !== this.lastIndex) {
      this.lastIndex = g.index;
      this.decidedSmoke = this.decidedPing = this.decidedStrike = this.decidedParry = false;
      this.reactionDelay = this.rng.range(0.25, 0.55) * (1.3 - this.skill);
      this.pendingLane = null;
      // opening guess: lean toward the heaviest squad, which is right about 3 times in 4
      let best: Lane = 1;
      for (const l of [0, 1, 2] as Lane[]) if (w.buy[l] > w.buy[best]) best = l;
      this.queue(this.rng.chance(0.35 + 0.4 * this.skill) ? best : (this.rng.int(3) as Lane), 0.3);
    }

    // armoured push: parry in the last moment if already standing in the right lane
    if (!this.decidedParry && w.parry && g.t >= w.duration - 0.3 && this.rng.chance(0.35 + 0.6 * this.skill)) {
      this.decidedParry = true;
      if (Math.round(p.pos) === landLane(w)) g.strike(this.player);
    }

    // strike: spend a charge early when the read is confident
    if (!this.decidedStrike && p.focus > 0 && g.t > 0.4 && g.t < w.smokeAt) {
      const guess = this.guessLane(w, g.t);
      const confident = this.rng.chance(0.2 + 0.75 * this.skill);
      if (confident && guess !== null && Math.round(p.pos) === guess) {
        this.decidedStrike = true;
        g.strike(this.player);
      }
    }

    if (!this.decidedPing && w.pingAt >= 0 && g.t >= w.pingAt) {
      this.decidedPing = true;
      this.queue(this.rng.chance(0.55 + 0.45 * this.skill) ? landLane(w) : this.noisiest(w, g.t), this.reactionDelay);
    }
    if (!this.decidedSmoke && g.t >= w.smokeAt) {
      this.decidedSmoke = true;
      // The smoke puff is the strongest tell, but a split shows two of them: the pips decide.
      const tell = w.doubleSmoke ? this.heaviest(w) : landLane(w);
      const pick = this.rng.chance(0.4 + 0.6 * this.skill) ? tell : this.noisiest(w, g.t);
      this.queue(pick, this.reactionDelay);
    }
    // a flanker moves late: catch the sidestep
    if (w.shiftLane !== null && g.t >= w.shiftAt && this.rng.chance(0.4 + 0.6 * this.skill)) {
      this.queue(w.shiftLane, this.reactionDelay * 0.7);
    }
    if (this.pendingLane !== null && g.t >= this.pendingAt) {
      g.setTarget(this.player, this.pendingLane);
      this.pendingLane = null;
    }
  }

  private shop(): void {
    const p = this.game.players[this.player];
    const offers = this.game.offers[this.player] ?? [];
    for (const id of SHOP_PRIORITY) {
      const idx = offers.findIndex((d) => d.id === id);
      if (idx < 0) continue;
      const def = offers[idx];
      if (p.coins >= priceOf(def, upgradeLevel(p.upgrades, def.id)) && this.game.chooseUpgrade(this.player, idx)) return;
    }
    this.game.skipLoadout();
  }

  private queue(lane: Lane, delay: number): void {
    this.pendingLane = lane;
    this.pendingAt = this.game.t + delay;
  }

  private guessLane(w: NonNullable<Game['wave']>, t: number): Lane | null {
    if (w.doubleSmoke) return this.heaviest(w);
    if (t >= w.smokeAt) return landLane(w);
    return this.rng.chance(0.3 + 0.6 * this.skill) ? landLane(w) : null;
  }

  private heaviest(w: NonNullable<Game['wave']>): Lane {
    let best: Lane = 0;
    for (const l of [0, 1, 2] as Lane[]) if (w.buy[l] > w.buy[best]) best = l;
    return best;
  }

  private noisiest(w: NonNullable<Game['wave']>, t: number): Lane {
    let best: Lane = 0;
    for (const l of [0, 1, 2] as Lane[]) if (noiseAt(w, l, t) > noiseAt(w, best, t)) best = l;
    return best;
  }
}

/** Run a whole headless game for one bot and return its final state. Used for the Ghost Coach. */
export function simulateBotRun(seed: number, skill: number): PlayerState {
  const game = new Game(seed, 1);
  const bot = new Bot(game, 0, skill, seed);
  let guard = 0;
  while (game.phase !== 'over' && guard++ < 60 * 300) {
    bot.update();
    game.step(1 / 60);
  }
  return game.players[0];
}

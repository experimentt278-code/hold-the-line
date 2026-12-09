import { landLane } from './plan';
import { LANE_NAMES, type Lane, type Wave } from './types';

/**
 * Which tell carried the truth on a wave. A player who loses a wave is told this in one line, so a
 * single run at a booth teaches the rules instead of only punishing the miss.
 */
export type TellKind = 'smoke' | 'pips' | 'sidestep' | 'rush' | 'boss';

export const TELL_LABEL: Record<TellKind, string> = {
  smoke: 'SMOKE',
  pips: 'PIPS',
  sidestep: 'SIDESTEP',
  rush: 'RUSH',
  boss: 'BOSS',
};

/** Fixed order, used to break ties in the summary so the same run always reads the same. */
export const TELL_ORDER: TellKind[] = ['smoke', 'pips', 'sidestep', 'rush', 'boss'];

export interface MissHint {
  kind: TellKind;
  lane: Lane;
  /** Short line for the HUD, e.g. "SIDESTEP: RIGHT". */
  text: string;
}

/**
 * The tell that would have won the wave. Boss and rush come first: both override the ordinary
 * tells, a boss phase is its own read, and a rush has no smoke at all. A split shows two smokes, so
 * the pips are the only truth there, and a flanker that sidestepped is won by following the move.
 */
export function tellKind(w: Wave): TellKind {
  if (w.type === 'boss') return 'boss';
  if (w.type === 'rush') return 'rush';
  if (w.doubleSmoke) return 'pips';
  if (w.shiftLane !== null) return 'sidestep';
  return 'smoke';
}

export function missHint(w: Wave): MissHint {
  const kind = tellKind(w);
  const lane = landLane(w);
  return { kind, lane, text: `${TELL_LABEL[kind]}: ${LANE_NAMES[lane]}` };
}

/** What to do about each tell, in the game's own words. One line, same words every time. */
export const TELL_TIP: Record<TellKind, string> = {
  smoke: 'WATCH THE SMOKE PUFF, NOT THE FLASH',
  pips: 'TWO SMOKES: COUNT THE PIPS',
  sidestep: 'FOLLOW THE VIOLET CHEVRONS',
  rush: 'RUSH: MOVE ON THE HARD FLASH',
  boss: 'BOSS PHASES CHANGE THE RULE',
};

export type HintCounts = Partial<Record<TellKind, number>>;

export function countHint(counts: HintCounts, h: MissHint): HintCounts {
  counts[h.kind] = (counts[h.kind] ?? 0) + 1;
  return counts;
}

/**
 * The results-screen line: "BEATEN BY  SIDESTEP x2  ·  SMOKE x1". Biggest first, at most `max`
 * kinds named, the rest folded into a count. Empty when nothing was lost.
 */
export function hintSummary(counts: HintCounts, max = 2): string {
  const rows = (Object.entries(counts) as [TellKind, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || TELL_ORDER.indexOf(a[0]) - TELL_ORDER.indexOf(b[0]));
  if (!rows.length) return '';
  const shown = rows.slice(0, max).map(([k, n]) => `${TELL_LABEL[k]} x${n}`).join('  ·  ');
  const rest = rows.slice(max).reduce((n, [, c]) => n + c, 0);
  return `BEATEN BY  ${shown}${rest ? `  ·  +${rest}` : ''}`;
}

/** The single tip worth printing: the tell that beat this run most often. Empty when nothing was lost. */
export function hintTip(counts: HintCounts): string {
  const rows = (Object.entries(counts) as [TellKind, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || TELL_ORDER.indexOf(a[0]) - TELL_ORDER.indexOf(b[0]));
  return rows.length ? TELL_TIP[rows[0][0]] : '';
}

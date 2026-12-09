export interface Entry {
  initials: string;
  score: number;
  rank: string;
  at: number;
}

export const LB_KEY = 'htl.leaderboard.v1';
/** Visitor runs are one stage, so they get their own board instead of mixing with full runs. */
export const QUICK_KEY = 'htl.leaderboard.v1.visitor';
export const LB_SIZE = 10;

export function cleanInitials(raw: string): string {
  const s = raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
  return (s + 'AAA').slice(0, 3);
}

export function insertEntry(list: Entry[], e: Entry): Entry[] {
  const next = [...list, { ...e, initials: cleanInitials(e.initials) }];
  next.sort((a, b) => b.score - a.score || a.at - b.at);
  return next.slice(0, LB_SIZE);
}

export function qualifies(list: Entry[], score: number): boolean {
  return score > 0 && (list.length < LB_SIZE || score > list[list.length - 1].score);
}

/** Storage can throw just by being touched (sandboxed frames, private mode). Fall back to memory. */
const memory: Record<string, string> = {};
function safeStore(): Pick<Storage, 'getItem' | 'setItem'> {
  try {
    const s = window.localStorage;
    s.getItem(LB_KEY);
    return s;
  } catch {
    return { getItem: (k: string) => memory[k] ?? null, setItem: (k: string, v: string) => void (memory[k] = v) };
  }
}

export function loadBoard(store: Pick<Storage, 'getItem'> = safeStore(), key: string = LB_KEY): Entry[] {
  try {
    const raw = store.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Entry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e) => typeof e.score === 'number' && typeof e.initials === 'string')
      .map((e) => ({ initials: cleanInitials(e.initials), score: e.score, rank: String(e.rank ?? ''), at: Number(e.at) || 0 }))
      .slice(0, LB_SIZE);
  } catch {
    return [];
  }
}

export function saveBoard(list: Entry[], store: Pick<Storage, 'setItem'> = safeStore(), key: string = LB_KEY): void {
  try {
    store.setItem(key, JSON.stringify(list));
  } catch {
    /* storage full or blocked: the game still works */
  }
}

/** Tell other tabs (the ?view=leaderboard big screen) that the board changed. */
export function announce(): void {
  try {
    new BroadcastChannel('htl').postMessage('lb');
  } catch {
    /* BroadcastChannel unavailable: the storage event still fires */
  }
}

import { describe, expect, it } from 'vitest';
import { cleanInitials, insertEntry, loadBoard, qualifies, saveBoard, LB_SIZE, LB_KEY, QUICK_KEY, type Entry } from './leaderboard';

const mk = (score: number, at = 0): Entry => ({ initials: 'AAA', score, rank: 'SCOUT', at });

describe('leaderboard', () => {
  it('cleans initials to three letters only', () => {
    expect(cleanInitials('mo1!x9yz')).toBe('MOX');
    expect(cleanInitials('')).toBe('AAA');
    expect(cleanInitials('q')).toBe('QAA');
  });
  it('keeps the top 10 sorted by score', () => {
    let l: Entry[] = [];
    for (let i = 0; i < 15; i++) l = insertEntry(l, mk(i * 100, i));
    expect(l).toHaveLength(LB_SIZE);
    expect(l[0].score).toBe(1400);
    expect(l[9].score).toBe(500);
  });
  it('knows when a score qualifies', () => {
    let l: Entry[] = [];
    for (let i = 1; i <= 10; i++) l = insertEntry(l, mk(i * 100));
    expect(qualifies(l, 50)).toBe(false);
    expect(qualifies(l, 150)).toBe(true);
    expect(qualifies([], 0)).toBe(false);
  });
  it('round-trips through storage and survives junk', () => {
    const mem: Record<string, string> = {};
    const store = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v) };
    saveBoard([mk(300)], store);
    expect(loadBoard(store)[0].score).toBe(300);
    mem['htl.leaderboard.v1'] = '{not json';
    expect(loadBoard(store)).toEqual([]);
  });
  it('keeps visitor runs on their own board', () => {
    const mem: Record<string, string> = {};
    const store = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v) };
    saveBoard([mk(900)], store);
    saveBoard([mk(250)], store, QUICK_KEY);
    expect(loadBoard(store)[0].score).toBe(900);
    expect(loadBoard(store, QUICK_KEY)[0].score).toBe(250);
    expect(LB_KEY).not.toBe(QUICK_KEY);
  });
});

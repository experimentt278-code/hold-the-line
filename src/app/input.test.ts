import { describe, expect, it } from 'vitest';
import { isMuteShortcut } from './input';

describe('the mute shortcut', () => {
  it('toggles sound during play', () => {
    expect(isMuteShortcut('m', false)).toBe(true);
    expect(isMuteShortcut('M', false)).toBe(true);
  });

  it('never eats a letter while a player is typing initials', () => {
    expect(isMuteShortcut('m', true)).toBe(false);
    expect(isMuteShortcut('M', true)).toBe(false);
  });

  it('leaves every other key alone', () => {
    for (const k of ['a', 'z', 'p', 'Enter', 'Backspace', ' ']) {
      expect(isMuteShortcut(k, false)).toBe(false);
      expect(isMuteShortcut(k, true)).toBe(false);
    }
  });
});

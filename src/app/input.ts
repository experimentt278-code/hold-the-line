/**
 * The mute shortcut is global, so it runs before the screen-specific key handling. That is fine
 * everywhere except the one place the game asks a player to type: the initials field on the results
 * screen. A player whose initials contain M used to lose that letter to the mute toggle, and the
 * board recorded the wrong name ("MOE" saved as "OEA"). This rule is separate and tested so the
 * ordering cannot quietly break again.
 */
export function isMuteShortcut(k: string, enteringInitials: boolean): boolean {
  if (enteringInitials) return false;
  return k === 'm' || k === 'M';
}

/**
 * Whether typed words say something: at least `min` letters or digits, so "." or "a" is no
 * answer. Used by every form that takes the visitor's own words (the start screen, the bots' setup).
 */
export function wordy(s: string, min: number): boolean {
  return (s.match(/[\p{L}\p{N}]/gu) ?? []).length >= min;
}

/** The start screen's brief: a few words at least (owner's brief: no empty or one-letter answers). */
export const briefMin = 10;

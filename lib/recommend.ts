import { difficultyFromScore } from './difficulty';
import { difficultyFor } from './jlpt';
import type { JlptLevel, SongStats } from './types';

export interface Recommendations {
  /** Difficulty matches the learner's level. */
  fit: string[];
  /** Easier songs, closest first. */
  easier: string[];
  /** Harder songs, closest first. */
  harder: string[];
}

/** How much knowing a song's words lowers its difficulty for this learner: all words familiar = −1.5. */
export const MASTERY_WEIGHT = 1.5;

/**
 * Sorts songs into the three home-page shelves for a self-assessed level.
 * `known` is the share (0–1) of each song's words the learner marked familiar,
 * so a song gets easier for them as they learn its vocabulary.
 */
export function recommend(stats: SongStats[], level: JlptLevel, known: Record<string, number> = {}): Recommendations {
  const target = difficultyFor(level);
  const personal = (s: SongStats) => Math.max(1, s.score - MASTERY_WEIGHT * (known[s.slug] ?? 0));
  const diff = (s: SongStats) => difficultyFromScore(personal(s));
  const by = (a: SongStats, b: SongStats) => Math.abs(personal(a) - target) - Math.abs(personal(b) - target);
  return {
    fit: stats.filter((s) => diff(s) === target).sort(by).map((s) => s.slug),
    easier: stats.filter((s) => diff(s) < target).sort(by).map((s) => s.slug),
    harder: stats.filter((s) => diff(s) > target).sort(by).map((s) => s.slug),
  };
}

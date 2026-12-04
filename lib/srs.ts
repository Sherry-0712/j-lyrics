import type { Catalog } from './catalog';
import { setFamiliarity, type Familiarity, type ProgressState, type SrsCard } from './progress/state';

/**
 * A small SM-2 style scheduler. Three answers keep the review screen quick on a phone:
 *   again (忘記) → see it again in a few minutes, interval resets
 *   hard  (模糊) → a little longer than before
 *   good  (記得) → interval grows by the ease factor
 * Familiarity follows the schedule: an item remembered at a week or more counts as 熟悉.
 */
export type Grade = 'again' | 'hard' | 'good';
export type ReviewKey = `w:${string}` | `g:${string}`;

const DAY = 86_400_000;
const AGAIN_DELAY = 10 * 60_000;

export function schedule(card: SrsCard | undefined, grade: Grade, now = Date.now()): SrsCard {
  const c = card ?? { due: now, interval: 0, ease: 2.5, reps: 0, lapses: 0 };
  if (grade === 'again') {
    return { due: now + AGAIN_DELAY, interval: 0, ease: Math.max(1.3, c.ease - 0.2), reps: 0, lapses: c.lapses + 1 };
  }
  const interval =
    grade === 'hard'
      ? Math.max(1, Math.round(c.interval * 1.2))
      : c.reps === 0
        ? 1
        : c.reps === 1
          ? 3
          : Math.round(Math.max(1, c.interval) * c.ease);
  const ease = grade === 'hard' ? Math.max(1.3, c.ease - 0.15) : c.ease;
  return { due: now + interval * DAY, interval, ease, reps: c.reps + 1, lapses: c.lapses };
}

/** Days until the item would come back after each answer, for the button labels. */
export function preview(card: SrsCard | undefined, now = Date.now()): Record<Grade, string> {
  const fmt = (c: SrsCard) => (c.interval === 0 ? '10 分鐘' : `${c.interval} 天`);
  return { again: fmt(schedule(card, 'again', now)), hard: fmt(schedule(card, 'hard', now)), good: fmt(schedule(card, 'good', now)) };
}

export function applyReview(s: ProgressState, key: ReviewKey, grade: Grade, now = Date.now()): ProgressState {
  const card = schedule(s.srs[key], grade, now);
  let next: ProgressState = { ...s, srs: { ...s.srs, [key]: card } };
  if (key.startsWith('w:')) {
    const id = key.slice(2);
    const fam: Familiarity = grade === 'again' ? 0 : card.interval >= 7 ? 2 : 1;
    next = setFamiliarity(next, id, fam);
  }
  return next;
}

/** Puts an item at the front of the review queue (used after a wrong quiz answer). */
export function dueNow(s: ProgressState, key: ReviewKey, now = Date.now()): ProgressState {
  const card = s.srs[key];
  return { ...s, srs: { ...s.srs, [key]: card ? { ...card, due: now } : schedule(undefined, 'again', now - AGAIN_DELAY) } };
}

export interface ReviewQueue {
  due: ReviewKey[];
  fresh: ReviewKey[];
}

/**
 * Items to review: those already scheduled and due, oldest first, then new ones —
 * words and grammar the learner opened in a lyric or saved — up to `newLimit`.
 */
export function reviewQueue(s: ProgressState, catalog: Catalog, now = Date.now(), newLimit = 10): ReviewQueue {
  const known = (k: string) => (k.startsWith('w:') ? !!catalog.words[k.slice(2)] : !!catalog.grammar[k.slice(2)]);
  const due = (Object.entries(s.srs) as [ReviewKey, SrsCard][])
    .filter(([k, c]) => c.due <= now && known(k))
    .sort((a, b) => a[1].due - b[1].due)
    .map(([k]) => k);
  const candidates: ReviewKey[] = [
    ...s.favorites.words.map((id) => `w:${id}` as const),
    ...Object.keys(s.seenWords).map((id) => `w:${id}` as const),
    ...s.favorites.grammar.map((id) => `g:${id}` as const),
    ...Object.keys(s.seenGrammar).map((id) => `g:${id}` as const),
  ];
  const fresh = [...new Set(candidates)].filter((k) => !(k in s.srs) && known(k)).slice(0, newLimit);
  return { due, fresh };
}

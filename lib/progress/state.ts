/**
 * A learner's own data: favourites, learned lines, words met and how well they know them.
 * "Seen" (接觸) and "familiar" (熟悉) are kept apart on purpose: opening a word once
 * does not mean the learner knows it.
 */
export type Familiarity = 0 | 1 | 2; // 0 還不熟 · 1 認得 · 2 熟悉
export type FavoriteKind = 'songs' | 'words' | 'grammar';

export interface ProgressState {
  version: 1;
  favorites: Record<FavoriteKind, string[]>;
  /** Keys are `${slug}:${lineIndex}`; values are when the line was marked. */
  learnedLines: Record<string, number>;
  /** Word id → first time the learner opened it from a lyric. */
  seenWords: Record<string, number>;
  familiarity: Record<string, Familiarity>;
  /** Grammar id → first time the learner opened it. */
  seenGrammar: Record<string, number>;
  /** Review schedule, keyed `w:<wordId>` or `g:<grammarId>`. */
  srs: Record<string, SrsCard>;
  lastSongSlug: string | null;
}

/** Spaced-repetition state of one review item. */
export interface SrsCard {
  /** When the item is next due, ms since epoch. */
  due: number;
  /** Current interval in days. */
  interval: number;
  ease: number;
  reps: number;
  lapses: number;
}

export const emptyProgress = (): ProgressState => ({
  version: 1,
  favorites: { songs: [], words: [], grammar: [] },
  learnedLines: {},
  seenWords: {},
  familiarity: {},
  seenGrammar: {},
  srs: {},
  lastSongSlug: null,
});

export const lineKey = (slug: string, index: number) => `${slug}:${index}`;

export const isFavorite = (s: ProgressState, kind: FavoriteKind, id: string) => s.favorites[kind].includes(id);
export const isLearned = (s: ProgressState, slug: string, index: number) => lineKey(slug, index) in s.learnedLines;
export const familiarityOf = (s: ProgressState, wordId: string): Familiarity => s.familiarity[wordId] ?? 0;

/** Lines marked learned in one song. */
export const learnedCount = (s: ProgressState, slug: string, lineCount: number) => {
  let n = 0;
  for (let i = 0; i < lineCount; i++) if (isLearned(s, slug, i)) n++;
  return n;
};

/* Pure updates: each returns a new state and leaves the old one untouched. */

export function toggleFavorite(s: ProgressState, kind: FavoriteKind, id: string): ProgressState {
  const list = s.favorites[kind];
  const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  return { ...s, favorites: { ...s.favorites, [kind]: next } };
}

export function toggleLearned(s: ProgressState, slug: string, index: number, now = Date.now()): ProgressState {
  const key = lineKey(slug, index);
  const learnedLines = { ...s.learnedLines };
  if (key in learnedLines) delete learnedLines[key];
  else learnedLines[key] = now;
  return { ...s, learnedLines };
}

export function markSeen(s: ProgressState, wordId: string, now = Date.now()): ProgressState {
  if (wordId in s.seenWords) return s;
  return { ...s, seenWords: { ...s.seenWords, [wordId]: now } };
}

export function markGrammarSeen(s: ProgressState, grammarId: string, now = Date.now()): ProgressState {
  if (grammarId in s.seenGrammar) return s;
  return { ...s, seenGrammar: { ...s.seenGrammar, [grammarId]: now } };
}

export function setFamiliarity(s: ProgressState, wordId: string, level: Familiarity): ProgressState {
  return { ...s, familiarity: { ...s.familiarity, [wordId]: level } };
}

export function setLastSong(s: ProgressState, slug: string): ProgressState {
  return s.lastSongSlug === slug ? s : { ...s, lastSongSlug: slug };
}

/** Accepts stored data of unknown shape; anything unreadable falls back to empty. */
export function normalizeProgress(raw: unknown): ProgressState {
  const base = emptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ProgressState>;
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const record = <T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> =>
    v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter((e): e is [string, T] => ok(e[1])))
      : {};
  const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const isFam = (x: unknown): x is Familiarity => x === 0 || x === 1 || x === 2;
  const isCard = (x: unknown): x is SrsCard =>
    !!x && typeof x === 'object' && ['due', 'interval', 'ease', 'reps', 'lapses'].every((k) => isNum((x as Record<string, unknown>)[k]));
  return {
    version: 1,
    favorites: {
      songs: strings(r.favorites?.songs),
      words: strings(r.favorites?.words),
      grammar: strings(r.favorites?.grammar),
    },
    learnedLines: record(r.learnedLines, isNum),
    seenWords: record(r.seenWords, isNum),
    familiarity: record(r.familiarity, isFam),
    seenGrammar: record(r.seenGrammar, isNum),
    srs: record(r.srs, isCard),
    lastSongSlug: typeof r.lastSongSlug === 'string' ? r.lastSongSlug : null,
  };
}

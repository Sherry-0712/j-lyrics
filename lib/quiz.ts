import type { Catalog } from './catalog';
import type { JlptLevel } from './types';

export type QuestionKind = 'meaning' | 'reading';

export interface Question {
  wordId: string;
  kind: QuestionKind;
  prompt: string;
  /** Shown under the prompt: the lyric line the word comes from. */
  context?: string;
  options: string[];
  answer: number;
}

export interface QuizOptions {
  songSlug?: string;
  levels?: JlptLevel[];
  kind: QuestionKind | 'mixed';
  count: number;
  seed: number;
}

/** Deterministic random numbers, so a quiz can be rebuilt and tested. */
export function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function shuffle<T>(a: T[], rand: () => number): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Multiple-choice questions about words from the songs: pick the meaning, or pick the reading.
 * Wrong options come from other words, preferring the same JLPT level so they are plausible.
 */
export function buildQuiz(catalog: Catalog, opts: QuizOptions): Question[] {
  const rand = rng(opts.seed);
  const pool = opts.songSlug ? catalog.getStats(opts.songSlug).wordIds : catalog.allWordIds();
  const all = catalog.allWordIds().map((id) => catalog.words[id]).filter(Boolean);
  const picks = shuffle(
    pool.map((id) => catalog.words[id]).filter((w) => w && (!opts.levels?.length || (w.jlpt && opts.levels.includes(w.jlpt)))),
    rand,
  ).slice(0, opts.count);

  return picks.flatMap((w): Question[] => {
    const kind: QuestionKind = opts.kind === 'mixed' ? (rand() < 0.5 ? 'meaning' : 'reading') : opts.kind;
    const field = (x: typeof w) => (kind === 'meaning' ? x.meaning : x.reading);
    const right = field(w);
    const others = shuffle(
      all.filter((x) => x.id !== w.id && field(x) !== right),
      rand,
    ).sort((a, b) => Number(b.jlpt === w.jlpt) - Number(a.jlpt === w.jlpt));
    const wrong = [...new Set(others.map(field))].slice(0, 3);
    if (wrong.length < 2) return [];
    const options = shuffle([right, ...wrong], rand);
    const song = catalog.songsWithWord(w.id)[0];
    const lineIdx = song ? catalog.getStats(song.slug).wordLines[w.id][0] : undefined;
    const context = song && lineIdx !== undefined ? song.lines[lineIdx].zh : undefined;
    return [
      {
        wordId: w.id,
        kind,
        prompt: kind === 'meaning' ? `「${w.lemma}」是什麼意思？` : `「${w.lemma}」怎麼唸？`,
        context,
        options,
        answer: options.indexOf(right),
      },
    ];
  });
}

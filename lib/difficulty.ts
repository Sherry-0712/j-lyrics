import { LEVEL_KEYS, levelKey, levelRank } from './jlpt';
import { isText } from './ruby';
import type { Difficulty, GrammarPoint, LevelKey, Song, SongStats, Word } from './types';

/**
 * Song difficulty, 1.0 to 5.0:
 *   50% vocabulary  — average level of every word token (N5 = 1 … N1 = 5, unlisted = 3)
 *   30% grammar     — average level of every grammar span (classical = 5)
 *   20% expressions — share of lines with 當て字, colloquial contractions or classical grammar,
 *                     scaled from 1 (none) to 5 (one per line or more)
 * Mapped to the five labels 入門 … 高級 by DIFFICULTY_BANDS, so a song is never just "an N3 song".
 */
export const WEIGHTS = { vocabulary: 0.5, grammar: 0.3, expressions: 0.2 } as const;
/** Upper score limit (exclusive) for 入門, 初級, 中級, 中高級; anything above is 高級. */
export const DIFFICULTY_BANDS = [1.6, 2.4, 3.2, 4.0] as const;

export const difficultyFromScore = (score: number): Difficulty => {
  const i = DIFFICULTY_BANDS.findIndex((limit) => score < limit);
  return (i === -1 ? 5 : i + 1) as Difficulty;
};

export function computeSongStats(
  song: Song,
  words: Record<string, Word>,
  grammar: Record<string, GrammarPoint>,
): SongStats {
  const wordLines: Record<string, number[]> = {};
  const wordIds: string[] = [];
  const grammarIds: string[] = [];
  let vocabSum = 0;
  let vocabCount = 0;
  let grammarSum = 0;
  let grammarCount = 0;
  let special = 0;

  song.lines.forEach((line, li) => {
    for (const t of line.tokens) {
      if (!isText(t) || !t.w) continue;
      const w = words[t.w];
      if (!w) continue;
      vocabSum += levelRank(levelKey(w.jlpt));
      vocabCount++;
      if (t.ateji) special++;
      if (!wordLines[t.w]) {
        wordLines[t.w] = [];
        wordIds.push(t.w);
      }
      const lines = wordLines[t.w];
      if (lines[lines.length - 1] !== li) lines.push(li);
    }
    for (const span of line.grammar) {
      const g = grammar[span.id];
      if (!g) continue;
      grammarSum += g.classical ? 5 : levelRank(levelKey(g.jlpt));
      grammarCount++;
      if (g.classical || g.colloquial) special++;
      if (!grammarIds.includes(span.id)) grammarIds.push(span.id);
    }
  });

  const vocab = vocabCount ? vocabSum / vocabCount : 1;
  const gram = grammarCount ? grammarSum / grammarCount : 1;
  const share = song.lines.length ? Math.min(1, special / song.lines.length) : 0;
  const score =
    WEIGHTS.vocabulary * vocab + WEIGHTS.grammar * gram + WEIGHTS.expressions * (1 + 4 * share);

  const distribution = Object.fromEntries(LEVEL_KEYS.map((k) => [k, 0])) as Record<LevelKey, number>;
  for (const id of wordIds) distribution[levelKey(words[id].jlpt)]++;

  return {
    slug: song.slug,
    wordIds,
    wordLines,
    grammarIds,
    distribution,
    score: Math.round(score * 100) / 100,
    difficulty: difficultyFromScore(score),
  };
}

/** JLPT levels from easiest (N5) to hardest (N1). */
export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
/** A JLPT level, or `none` for words and grammar outside the JLPT lists. */
export type LevelKey = JlptLevel | 'none';

export interface Example {
  ja: string;
  zh: string;
}

/** Dictionary entry shared by every song. */
export interface Word {
  id: string;
  /** Dictionary form (原形). */
  lemma: string;
  /** Dictionary reading in kana (字典讀音). */
  reading: string;
  meaning: string;
  /** Part of speech, in Traditional Chinese. */
  pos: string;
  jlpt: JlptLevel | null;
  usage: string;
  examples: Example[];
  /** Extra note, e.g. a lyric-only reading (當て字). */
  note?: string;
}

export interface GrammarPoint {
  id: string;
  name: string;
  jlpt: JlptLevel | null;
  structure: string;
  explanation: string;
  usage: string;
  examples: Example[];
  similar: string;
  /** Classical (文語) grammar: outside JLPT, counts as hardest. */
  classical?: boolean;
  /** Colloquial contraction such as 〜てる or 〜ちゃう. */
  colloquial?: boolean;
}

/**
 * The smallest tappable unit of a lyric line.
 * `r` holds the original text with furigana in authoring syntax:
 * `{帰|かえ}り{道|みち}` → 帰り道 with かえ over 帰 and みち over 道.
 * The original kana, katakana and kanji are never rewritten.
 */
export type Token = SpaceToken | TextToken;
export interface SpaceToken {
  sp: true;
}
export interface TextToken {
  r: string;
  /** Word id in the dictionary; absent for particles and punctuation. */
  w?: string;
  /** The sung reading differs from the dictionary reading (當て字). */
  ateji?: boolean;
}

/** A grammar point covering tokens `from`..`to` (inclusive) of a line. */
export interface GrammarSpan {
  id: string;
  from: number;
  to: number;
}

export interface LyricLine {
  tokens: Token[];
  zh: string;
  grammar: GrammarSpan[];
  /** Starts a new verse; drawn with extra space above. */
  sectionStart?: boolean;
  /** When the line starts in the video, for Phase 2 play-along. */
  startMs: number | null;
}

export type SongSource = 'original' | 'public-domain' | 'licensed' | 'user';

export interface Song {
  slug: string;
  title: string;
  titleReading: string;
  artist: string;
  credit: string;
  year: number | null;
  source: SongSource;
  cover: { from: string; to: string; glyph: string };
  /** YouTube video id for Phase 2 play-along. */
  youtubeId: string | null;
  /** Shift applied to every line's startMs, for intros that differ. */
  offsetMs: number;
  lines: LyricLine[];
}

export type Difficulty = 1 | 2 | 3 | 4 | 5;

/** Derived from a song's tokens; never stored by hand. */
export interface SongStats {
  slug: string;
  /** Word ids in order of first appearance. */
  wordIds: string[];
  /** Line indexes where each word appears. */
  wordLines: Record<string, number[]>;
  grammarIds: string[];
  /** Unique words per level. */
  distribution: Record<LevelKey, number>;
  /** 1.0 (easiest) to 5.0 (hardest). */
  score: number;
  difficulty: Difficulty;
}

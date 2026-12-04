import type { GrammarPoint, Song, Word } from '../types';

/**
 * Phase 2: turns pasted lyrics into an annotated song.
 * Every implementation returns the same shape the hand-annotated JSON uses,
 * so the reader, word book and editor work on its output unchanged.
 */
export interface AnalyzeInput {
  lyrics: string;
  title?: string;
  artist?: string;
}

export interface AnalysisResult {
  song: Song;
  /** Dictionary entries the song needs that the shared dictionary lacks. */
  newWords: Record<string, Word>;
  newGrammar: Record<string, GrammarPoint>;
  /** Lines or tokens the analyzer was unsure about, for the review screen. */
  warnings: string[];
}

export interface LyricsAnalyzer {
  readonly name: string;
  analyze(input: AnalyzeInput): Promise<AnalysisResult>;
}

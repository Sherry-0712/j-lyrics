import { newSongSlug } from './llm';
import { normalizeAnalysis, type Dictionary } from './normalize';
import type { AnalysisResult, AnalyzeInput, LyricsAnalyzer } from './types';

/**
 * Baseline analyzer with no model: one line per lyric line, phrases split on spaces,
 * no readings and no levels. Used when no AI key is configured, so the learner can still
 * save the lyrics and annotate them by hand in the editor.
 */
export class PlainAnalyzer implements LyricsAnalyzer {
  readonly name = 'plain';
  constructor(private readonly dict: Dictionary = { words: {}, grammar: {} }) {}

  async analyze({ lyrics, title, artist }: AnalyzeInput): Promise<AnalysisResult> {
    const result = normalizeAnalysis(
      {},
      lyrics,
      { slug: newSongSlug(), title: title?.trim() || '未命名歌曲', artist: artist?.trim() ?? '' },
      this.dict,
    );
    return { ...result, warnings: result.song.lines.length ? ['尚未自動分析：可以在下方逐句加上假名、單字與翻譯'] : ['沒有讀到任何歌詞'] };
  }
}

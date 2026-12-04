import { computeSongStats } from './difficulty';
import { withTiming, type UserLibrary } from './library';
import type { GrammarPoint, Song, SongStats, Word } from './types';

export interface ContentSource {
  songs: Song[];
  words: Record<string, Word>;
  grammar: Record<string, GrammarPoint>;
}

/**
 * Everything the UI reads: bundled songs plus the learner's own songs, one merged
 * dictionary, and per-song stats. Built once per library change, then read-only.
 */
export interface Catalog {
  songs: Song[];
  words: Record<string, Word>;
  grammar: Record<string, GrammarPoint>;
  getSong(slug: string): Song | undefined;
  getStats(slug: string): SongStats;
  isUserSong(slug: string): boolean;
  songsWithWord(wordId: string): Song[];
  songsWithGrammar(grammarId: string): Song[];
  /** Every word used by at least one song, in song order then lyric order. */
  allWordIds(): string[];
  allGrammarIds(): string[];
}

export function buildCatalog(bundled: ContentSource, lib?: UserLibrary): Catalog {
  const words = { ...bundled.words, ...(lib?.words ?? {}) };
  const grammar = { ...bundled.grammar, ...(lib?.grammar ?? {}) };
  const userSlugs = new Set((lib?.songs ?? []).map((s) => s.slug));
  const songs = [...bundled.songs.filter((s) => !userSlugs.has(s.slug)), ...(lib?.songs ?? [])].map((s) =>
    withTiming(s, lib?.timings[s.slug]),
  );
  const bySlug = new Map(songs.map((s) => [s.slug, s]));
  const stats = new Map(songs.map((s) => [s.slug, computeSongStats(s, words, grammar)]));
  const getStats = (slug: string) => {
    const st = stats.get(slug);
    if (!st) throw new Error(`Unknown song: ${slug}`);
    return st;
  };
  return {
    songs,
    words,
    grammar,
    getSong: (slug) => bySlug.get(slug),
    getStats,
    isUserSong: (slug) => userSlugs.has(slug),
    songsWithWord: (id) => songs.filter((s) => getStats(s.slug).wordLines[id]),
    songsWithGrammar: (id) => songs.filter((s) => getStats(s.slug).grammarIds.includes(id)),
    allWordIds: () => [...new Set(songs.flatMap((s) => getStats(s.slug).wordIds))],
    allGrammarIds: () => [...new Set(songs.flatMap((s) => getStats(s.slug).grammarIds))],
  };
}

export type SongView = 'lyrics' | 'study' | 'vocab' | 'sync';

/**
 * Where a song view lives. Bundled songs have static pages (/songs/haru/study);
 * the learner's own songs live in the browser, so they use one client page with query params.
 */
export function songHref(song: Pick<Song, 'slug' | 'source'>, view: SongView = 'lyrics', line?: number): string {
  if (song.source === 'user') {
    const q = new URLSearchParams({ id: song.slug });
    if (view !== 'lyrics') q.set('view', view);
    if (line !== undefined && view === 'study') q.set('line', String(line + 1));
    return `/my/song?${q}${line !== undefined && view === 'lyrics' ? `#line-${line + 1}` : ''}`;
  }
  const base = `/songs/${song.slug}${view === 'lyrics' ? '' : `/${view}`}`;
  if (line === undefined) return base;
  return view === 'study' ? `${base}?line=${line + 1}` : `${base}#line-${line + 1}`;
}

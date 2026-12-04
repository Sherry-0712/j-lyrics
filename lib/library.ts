import type { GrammarPoint, Song, Word } from './types';

/**
 * The learner's own content, kept beside the bundled songs:
 * songs they pasted and analysed, the dictionary entries those songs added,
 * and YouTube links + line timings they synced (for any song, bundled ones included).
 */
export interface SongTiming {
  youtubeId: string | null;
  offsetMs: number;
  /** Start of each line in ms, by line index; null = not synced yet. */
  starts: (number | null)[];
}

export interface UserLibrary {
  version: 1;
  songs: Song[];
  words: Record<string, Word>;
  grammar: Record<string, GrammarPoint>;
  timings: Record<string, SongTiming>;
}

export const emptyLibrary = (): UserLibrary => ({ version: 1, songs: [], words: {}, grammar: {}, timings: {} });

export function saveUserSong(
  lib: UserLibrary,
  song: Song,
  words: Record<string, Word> = {},
  grammar: Record<string, GrammarPoint> = {},
): UserLibrary {
  const userSong: Song = { ...song, source: 'user' };
  const exists = lib.songs.some((s) => s.slug === song.slug);
  return {
    ...lib,
    songs: exists ? lib.songs.map((s) => (s.slug === song.slug ? userSong : s)) : [userSong, ...lib.songs],
    words: { ...lib.words, ...words },
    grammar: { ...lib.grammar, ...grammar },
  };
}

/** Removes a song, its timings, and dictionary entries no remaining user song uses. */
export function deleteUserSong(lib: UserLibrary, slug: string): UserLibrary {
  const songs = lib.songs.filter((s) => s.slug !== slug);
  const usedWords = new Set<string>();
  const usedGrammar = new Set<string>();
  for (const s of songs)
    for (const l of s.lines) {
      for (const t of l.tokens) if ('w' in t && t.w) usedWords.add(t.w);
      for (const g of l.grammar) usedGrammar.add(g.id);
    }
  const timings = { ...lib.timings };
  delete timings[slug];
  return {
    ...lib,
    songs,
    words: Object.fromEntries(Object.entries(lib.words).filter(([id]) => usedWords.has(id))),
    grammar: Object.fromEntries(Object.entries(lib.grammar).filter(([id]) => usedGrammar.has(id))),
    timings,
  };
}

export function setTiming(lib: UserLibrary, slug: string, timing: SongTiming): UserLibrary {
  return { ...lib, timings: { ...lib.timings, [slug]: timing } };
}

/** A song with the learner's synced YouTube link and timings applied. */
export function withTiming(song: Song, timing: SongTiming | undefined): Song {
  if (!timing) return song;
  return {
    ...song,
    youtubeId: timing.youtubeId,
    offsetMs: timing.offsetMs,
    lines: song.lines.map((l, i) => ({ ...l, startMs: timing.starts[i] ?? null })),
  };
}

export function timingOf(song: Song): SongTiming {
  return { youtubeId: song.youtubeId, offsetMs: song.offsetMs, starts: song.lines.map((l) => l.startMs) };
}

/** Accepts stored data of unknown shape; anything that is not usable is dropped. */
export function normalizeLibrary(raw: unknown): UserLibrary {
  const base = emptyLibrary();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<UserLibrary>;
  const songs = Array.isArray(r.songs)
    ? r.songs.filter((s): s is Song => !!s && typeof s.slug === 'string' && Array.isArray(s.lines))
    : [];
  const obj = <T>(v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, T>) : {});
  return { version: 1, songs, words: obj<Word>(r.words), grammar: obj<GrammarPoint>(r.grammar), timings: obj<SongTiming>(r.timings) };
}

const KEY = 'jlyrics:library:v1';

/** Browser storage for the learner's own songs and timings. Swappable for a cloud store later. */
export interface LibraryRepository {
  load(): Promise<UserLibrary>;
  save(lib: UserLibrary): Promise<void>;
}

export class LocalLibraryRepository implements LibraryRepository {
  async load(): Promise<UserLibrary> {
    try {
      const raw = window.localStorage.getItem(KEY);
      return raw ? normalizeLibrary(JSON.parse(raw)) : emptyLibrary();
    } catch {
      return emptyLibrary();
    }
  }
  async save(lib: UserLibrary): Promise<void> {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(lib));
    } catch {
      /* storage full or blocked */
    }
  }
}

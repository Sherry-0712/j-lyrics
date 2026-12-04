'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { buildCatalog, type Catalog } from '@/lib/catalog';
import { bundled, bundledCatalog } from '@/lib/content';
import {
  LocalLibraryRepository,
  deleteUserSong,
  emptyLibrary,
  saveUserSong,
  setTiming,
  type LibraryRepository,
  type SongTiming,
  type UserLibrary,
} from '@/lib/library';
import type { GrammarPoint, Song, Word } from '@/lib/types';

interface ContentState {
  /** Bundled songs plus the learner's own, with their synced timings applied. */
  catalog: Catalog;
  library: UserLibrary;
  /** False until the learner's songs have been read from the browser. */
  ready: boolean;
  saveSong: (song: Song, words?: Record<string, Word>, grammar?: Record<string, GrammarPoint>) => void;
  deleteSong: (slug: string) => void;
  saveTiming: (slug: string, timing: SongTiming) => void;
}

const Ctx = createContext<ContentState | null>(null);

export function ContentProvider({ children, repository }: { children: ReactNode; repository?: LibraryRepository }) {
  const [repo] = useState<LibraryRepository>(() => repository ?? new LocalLibraryRepository());
  const [library, setLibrary] = useState<UserLibrary>(emptyLibrary);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    repo.load().then((lib) => {
      if (!alive) return;
      setLibrary(lib);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [repo]);

  useEffect(() => {
    if (ready) void repo.save(library);
  }, [ready, library, repo]);

  const catalog = useMemo(() => (ready ? buildCatalog(bundled, library) : bundledCatalog), [ready, library]);
  const saveSong = useCallback(
    (song: Song, words?: Record<string, Word>, grammar?: Record<string, GrammarPoint>) =>
      setLibrary((l) => saveUserSong(l, song, words, grammar)),
    [],
  );
  const deleteSong = useCallback((slug: string) => setLibrary((l) => deleteUserSong(l, slug)), []);
  const saveTiming = useCallback((slug: string, t: SongTiming) => setLibrary((l) => setTiming(l, slug, t)), []);

  const value = useMemo(
    () => ({ catalog, library, ready, saveSong, deleteSong, saveTiming }),
    [catalog, library, ready, saveSong, deleteSong, saveTiming],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useContent(): ContentState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useContent must be used inside ContentProvider');
  return v;
}

export const useCatalog = (): Catalog => useContent().catalog;

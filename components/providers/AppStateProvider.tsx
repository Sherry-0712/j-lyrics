'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LocalProgressRepository, type ProgressRepository } from '@/lib/progress/repository';
import { emptyProgress, type ProgressState } from '@/lib/progress/state';
import { defaultSettings, loadSettings, saveSettings, type ReaderSettings } from '@/lib/settings';

interface AppState {
  /** False until browser storage has been read; avoids flashing empty progress as real. */
  ready: boolean;
  settings: ReaderSettings;
  updateSettings: (patch: Partial<ReaderSettings>) => void;
  progress: ProgressState;
  /** Applies a pure update from lib/progress/state and saves it. */
  updateProgress: (fn: (s: ProgressState) => ProgressState) => void;
  toast: (message: string) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({
  children,
  repository,
}: {
  children: ReactNode;
  repository?: ProgressRepository;
}) {
  const [repo] = useState<ProgressRepository>(() => repository ?? new LocalProgressRepository());
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<ReaderSettings>(defaultSettings);
  const [progress, setProgress] = useState<ProgressState>(emptyProgress);
  const [message, setMessage] = useState<{ text: string; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    setSettings(loadSettings());
    repo.load().then((p) => {
      if (!alive) return;
      setProgress(p);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [repo]);

  useEffect(() => {
    if (ready) void repo.save(progress);
  }, [ready, progress, repo]);

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const updateProgress = useCallback((fn: (s: ProgressState) => ProgressState) => setProgress(fn), []);

  const toast = useCallback((text: string) => {
    setMessage({ text, id: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 1600);
  }, []);

  const value = useMemo(
    () => ({ ready, settings, updateSettings, progress, updateProgress, toast }),
    [ready, settings, updateSettings, progress, updateProgress, toast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className={`toast${message ? ' on' : ''}`} role="status" aria-live="polite">
        {message?.text}
      </div>
    </Ctx.Provider>
  );
}

export function useAppState(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppState must be used inside AppStateProvider');
  return v;
}

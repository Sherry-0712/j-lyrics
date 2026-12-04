'use client';

import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { markGrammarSeen, markSeen } from '@/lib/progress/state';
import { useAppState } from './AppStateProvider';

/** What the detail panel shows: a word or a grammar point, optionally in the context of one lyric line. */
export type PanelTarget =
  | { kind: 'word'; wordId: string; slug?: string; line?: number; token?: number }
  | { kind: 'grammar'; grammarId: string; slug?: string; line?: number };

interface PanelState {
  target: PanelTarget | null;
  /** Opens the panel. `anchor` is the lyric line, kept in view above the phone bottom sheet. */
  open: (target: PanelTarget, anchor?: HTMLElement | null) => void;
  close: () => void;
  anchor: RefObject<HTMLElement | null>;
  /** True while a docked panel (desktop lyrics page) is on screen, so the overlay stays hidden. */
  docked: boolean;
  setDocked: (on: boolean) => void;
  /**
   * Link for "line N" chips in a word's panel. The page on screen sets it
   * (study mode jumps to that line's card; the lyrics page scrolls to the line).
   */
  lineLink: ((slug: string, line: number) => string) | null;
  setLineLink: (fn: ((slug: string, line: number) => string) | null) => void;
}

const Ctx = createContext<PanelState | null>(null);

export function PanelProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<PanelTarget | null>(null);
  const [docked, setDocked] = useState(false);
  const [lineLink, setLineLinkState] = useState<PanelState['lineLink']>(null);
  const setLineLink = useCallback((fn: PanelState['lineLink']) => setLineLinkState(() => fn), []);
  const anchor = useRef<HTMLElement | null>(null);
  const { updateProgress } = useAppState();
  const pathname = usePathname();

  // A new page starts with the panel closed.
  useEffect(() => {
    setTarget(null);
  }, [pathname]);

  const open = useCallback(
    (t: PanelTarget, el?: HTMLElement | null) => {
      anchor.current = el ?? null;
      setTarget(t);
      // Opening a word counts as "seen" (接觸), never as "familiar" (熟悉).
      if (t.kind === 'word') updateProgress((s) => markSeen(s, t.wordId));
      else updateProgress((s) => markGrammarSeen(s, t.grammarId));
    },
    [updateProgress],
  );
  const close = useCallback(() => setTarget(null), []);

  const value = useMemo(
    () => ({ target, open, close, anchor, docked, setDocked, lineLink, setLineLink }),
    [target, open, close, docked, lineLink, setLineLink],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePanel(): PanelState {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePanel must be used inside PanelProvider');
  return v;
}

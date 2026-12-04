'use client';

import { useEffect, useRef, useState } from 'react';
import { DESKTOP, PHONE, useMediaQuery } from '../hooks/useMediaQuery';
import { usePanel } from '../providers/PanelProvider';
import { Legend } from '../ui';
import { GrammarDetail } from './GrammarDetail';
import { WordDetail } from './WordDetail';

/**
 * The word / grammar explanation, in the form each device suits:
 * - desktop lyrics page (`dock`): a column beside the lyrics, always visible
 * - tablet and desktop elsewhere: a panel sliding in from the right
 * - phone: a bottom sheet; drag the handle down to close, up (or tap) to expand
 */
export function DetailPanel({ dock = false }: { dock?: boolean }) {
  const { target, close, anchor, docked, setDocked } = usePanel();
  const isDesktop = useMediaQuery(DESKTOP);
  const isPhone = useMediaQuery(PHONE);
  const [full, setFull] = useState(false);
  const [drag, setDrag] = useState(0);
  const dragFrom = useRef<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);

  const isDock = dock && isDesktop;
  const isOverlay = !dock && !docked;
  const open = !!target;

  useEffect(() => {
    if (!isDock) return;
    setDocked(true);
    return () => setDocked(false);
  }, [isDock, setDocked]);

  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
    if (!open) setFull(false);
  }, [target, open]);

  // Overlay: focus, Escape, and keep the tapped line visible above the phone sheet.
  useEffect(() => {
    if (!isOverlay || !open) return;
    closeBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    if (isPhone) {
      document.body.classList.add('sheet-open');
      const el = anchor.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const visibleBottom = window.innerHeight * 0.36;
        if (r.bottom > visibleBottom || r.top < 60) window.scrollBy({ top: r.top - 80, behavior: 'smooth' });
      }
    }
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
    };
  }, [isOverlay, open, isPhone, close, anchor, target]);

  if (dock && !isDesktop) return null;
  if (!dock && docked) return null;

  const closer = isDock ? undefined : { onClose: close, ref: closeBtn };
  const content = target ? (
    target.kind === 'word' ? (
      <WordDetail {...target} closer={closer} />
    ) : (
      <GrammarDetail {...target} closer={closer} />
    )
  ) : (
    <div className="pempty">
      <h3>點擊歌詞查看解說</h3>
      <p>點畫線的單字，看讀音、意思和例句；點歌詞下方的文法標籤，看文法說明。</p>
      <div style={{ marginTop: 14 }}>
        <Legend />
      </div>
    </div>
  );

  if (isDock) {
    return (
      <aside className="panel panel--docked" aria-label="解說">
        <div className="pbody" ref={body}>
          {content}
        </div>
      </aside>
    );
  }

  const variant = isPhone ? 'sheet' : 'side';
  const cls = ['panel', `panel--${variant}`, open && 'is-open', full && isPhone && 'is-full'].filter(Boolean).join(' ');
  return (
    <>
      <div className={`scrim${open ? ' on' : ''}`} onClick={close} aria-hidden="true" />
      <aside
        className={cls}
        aria-label="解說"
        aria-hidden={!open}
        inert={!open}
        style={drag > 0 ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}
      >
        {isPhone && (
          <button
            type="button"
            className="grab"
            aria-label={full ? '縮小解說' : '展開解說'}
            onPointerDown={(e) => {
              dragFrom.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => dragFrom.current !== null && setDrag(Math.max(0, e.clientY - dragFrom.current))}
            onPointerUp={(e) => {
              if (dragFrom.current === null) return;
              const dy = e.clientY - dragFrom.current;
              dragFrom.current = null;
              setDrag(0);
              if (dy > 80) close();
              else if (dy < -30) setFull(true);
              else if (Math.abs(dy) < 6) setFull((f) => !f);
            }}
            onPointerCancel={() => {
              dragFrom.current = null;
              setDrag(0);
            }}
          />
        )}
        <div className="pbody" ref={body}>
          {target && content}
        </div>
      </aside>
    </>
  );
}

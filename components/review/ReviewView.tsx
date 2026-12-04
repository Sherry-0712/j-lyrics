'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { songHref } from '@/lib/catalog';
import { levelKey, levelLabel } from '@/lib/jlpt';
import { lineSurface } from '@/lib/ruby';
import { applyReview, preview, reviewQueue, type Grade, type ReviewKey } from '@/lib/srs';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { LevelBadge } from '../ui';

/**
 * Flash-card review of words and grammar the learner met in songs.
 * Front: the word (or grammar) and the lyric it came from. Back: reading, meaning, example.
 * The answer schedules the next review and updates familiarity.
 */
export function ReviewView() {
  const { progress, updateProgress, ready } = useAppState();
  const catalog = useCatalog();
  const [queue, setQueue] = useState<ReviewKey[] | null>(null);
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [tally, setTally] = useState<Record<Grade, number>>({ again: 0, hard: 0, good: 0 });

  // Build the session once progress has loaded; answers then work through it in order.
  useEffect(() => {
    if (!ready || queue) return;
    const q = reviewQueue(progress, catalog);
    setQueue([...q.due, ...q.fresh]);
  }, [ready, queue, progress, catalog]);

  const key = queue?.[pos];
  const answer = (g: Grade) => {
    if (!key) return;
    updateProgress((s) => applyReview(s, key, g));
    setTally((t) => ({ ...t, [g]: t[g] + 1 }));
    // A forgotten item comes back at the end of this session.
    if (g === 'again') setQueue((q) => (q ? [...q, key] : q));
    setPos((p) => p + 1);
    setFlipped(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!key) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped(true);
      }
      if (flipped && e.key === '1') answer('again');
      if (flipped && e.key === '2') answer('hard');
      if (flipped && e.key === '3') answer('good');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <section className="band">
      <div className="wrap review">
        <PracticeTabs current="review" />
        {!queue ? (
          <div className="empty">載入中…</div>
        ) : !key ? (
          <div className="done-box">
            <h2>{queue.length ? '這一輪複習完成！' : '目前沒有要複習的項目'}</h2>
            {queue.length ? (
              <p>
                記得 {tally.good} · 模糊 {tally.hard} · 忘記 {tally.again}
              </p>
            ) : (
              <p>在歌詞裡點開單字或文法，它們就會加入複習。</p>
            )}
            <div className="row">
              <Link className="btn pri" href="/songs">
                去讀歌詞
              </Link>
              <Link className="btn" href="/quiz">
                做個測驗
              </Link>
            </div>
          </div>
        ) : (
          <Card k={key} flipped={flipped} onFlip={() => setFlipped(true)} onAnswer={answer} left={queue.length - pos} card={progress.srs[key]} catalog={catalog} />
        )}
      </div>
    </section>
  );
}

function Card({
  k,
  flipped,
  onFlip,
  onAnswer,
  left,
  card,
  catalog,
}: {
  k: ReviewKey;
  flipped: boolean;
  onFlip: () => void;
  onAnswer: (g: Grade) => void;
  left: number;
  card: Parameters<typeof preview>[0];
  catalog: ReturnType<typeof useCatalog>;
}) {
  const isWord = k.startsWith('w:');
  const id = k.slice(2);
  const w = isWord ? catalog.words[id] : undefined;
  const g = !isWord ? catalog.grammar[id] : undefined;
  const song = isWord ? catalog.songsWithWord(id)[0] : catalog.songsWithGrammar(id)[0];
  const lineIdx = song ? (isWord ? catalog.getStats(song.slug).wordLines[id]?.[0] : song.lines.findIndex((l) => l.grammar.some((s) => s.id === id))) : undefined;
  const line = song && lineIdx !== undefined && lineIdx >= 0 ? song.lines[lineIdx] : undefined;
  const p = preview(card);
  const level = levelKey((w ?? g)?.jlpt ?? null);

  return (
    <div className="rcard-wrap">
      <p className="note">
        剩 {left} 張 · {isWord ? '單字' : '文法'} {card ? '' : '· 新'}
      </p>
      <div className="rcard">
        <LevelBadge level={level} label={g?.classical ? '文語' : levelLabel(level)} />
        <p className="rfront" lang="ja">
          {w ? w.lemma : g?.name}
        </p>
        {line && (
          <p className="rctx" lang="ja">
            {lineSurface(line.tokens)}
          </p>
        )}
        {flipped ? (
          <div className="rback">
            {w && (
              <>
                <p className="rread" lang="ja">
                  {w.reading}
                </p>
                <p className="pm">{w.meaning}</p>
                <p className="mute">{w.pos}</p>
                {w.examples[0] && (
                  <div className="ex">
                    <p lang="ja">{w.examples[0].ja}</p>
                    <p className="mute">{w.examples[0].zh}</p>
                  </div>
                )}
              </>
            )}
            {g && (
              <>
                <p lang="ja" className="mute">
                  {g.structure}
                </p>
                <p className="pm">{g.explanation}</p>
              </>
            )}
            {line && <p className="mute">{line.zh}</p>}
            {song && lineIdx !== undefined && lineIdx >= 0 && (
              <Link className="note" href={songHref(song, 'lyrics', lineIdx)}>
                在《{song.title}》第 {lineIdx + 1} 句
              </Link>
            )}
          </div>
        ) : (
          <button type="button" className="btn pri flip" onClick={onFlip}>
            顯示答案（空白鍵）
          </button>
        )}
      </div>
      {flipped && (
        <div className="grades">
          <button type="button" className="btn g-again" onClick={() => onAnswer('again')}>
            忘記<small>{p.again}</small>
          </button>
          <button type="button" className="btn g-hard" onClick={() => onAnswer('hard')}>
            模糊<small>{p.hard}</small>
          </button>
          <button type="button" className="btn g-good" onClick={() => onAnswer('good')}>
            記得<small>{p.good}</small>
          </button>
        </div>
      )}
    </div>
  );
}

export function PracticeTabs({ current }: { current: 'review' | 'quiz' }) {
  return (
    <nav className="tabs" aria-label="練習" style={{ marginBottom: 20 }}>
      <Link href="/review" aria-current={current === 'review' ? 'page' : undefined}>
        複習卡片
      </Link>
      <Link href="/quiz" aria-current={current === 'quiz' ? 'page' : undefined}>
        單字測驗
      </Link>
    </nav>
  );
}

'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { songHref } from '@/lib/catalog';
import { isLearned, setLastSong, toggleLearned } from '@/lib/progress/state';
import type { Song } from '@/lib/types';
import { lineEnd } from '@/lib/youtube';
import { GrammarChips, LyricText } from '../lyrics/LyricText';
import { useYouTubePlayer } from '../player/useYouTubePlayer';
import { VideoFrame } from '../player/VideoFrame';
import { useAppState } from '../providers/AppStateProvider';
import { usePanel } from '../providers/PanelProvider';

const STEPS = ['讀原文', '自己理解', '看假名', '看翻譯', '點不懂的字', '標記已學習'];

/**
 * One line at a time: read the original, try to understand it, then reveal the furigana,
 * then the translation, look up what is unclear, and mark it learned.
 * The current line lives in the URL (?line=3) so it survives reloads and can be shared.
 * With a synced YouTube video, the line can be played once or on repeat for singing along.
 */
export function StudyMode({ song }: { song: Song }) {
  const slug = song.slug;
  const total = song.lines.length;
  const router = useRouter();
  const params = useSearchParams();
  const index = clamp(Number(params.get('line') ?? '1') - 1, 0, total - 1);
  const line = song.lines[index];
  const { progress, updateProgress, toast } = useAppState();
  const { close, setLineLink } = usePanel();
  const [kana, setKana] = useState(false);
  const [zh, setZh] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const done = isLearned(progress, slug, index);

  useEffect(() => {
    updateProgress((s) => setLastSong(s, slug));
  }, [slug, updateProgress]);

  useEffect(() => {
    setLineLink((s: string, i: number) => songHref({ slug: s, source: song.source }, 'study', i));
    return () => setLineLink(null);
  }, [setLineLink, song.source]);

  // Each new line starts hidden again, so the learner tries it first.
  useEffect(() => {
    setKana(false);
    setZh(false);
    close();
  }, [index, close]);

  const go = useCallback(
    (i: number) => {
      const next = clamp(i, 0, total - 1);
      if (next !== index) router.replace(songHref(song, 'study', next), { scroll: false });
    },
    [index, total, router, song],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, index]);

  const markLearned = () => {
    updateProgress((s) => toggleLearned(s, slug, index));
    if (!done && index < total - 1) {
      toast('已學習！下一句');
      go(index + 1);
    } else if (!done) {
      toast('整首歌學完了！');
    }
  };

  const step = done ? 6 : zh ? 5 : kana ? 4 : 2;

  return (
    <section className="band" style={{ paddingTop: 12 }}>
      <div className="study">
        <div className="sbar">
          <nav className="dots" aria-label="句子">
            {song.lines.map((_, j) => (
              <Link
                key={j}
                href={songHref(song, 'study', j)}
                replace
                scroll={false}
                aria-label={`第 ${j + 1} 句`}
                aria-current={j === index ? 'step' : undefined}
                className={isLearned(progress, slug, j) ? 'done' : undefined}
              />
            ))}
          </nav>
          <span className="mute">
            {index + 1} / {total}
          </span>
        </div>

        <div
          className="scard"
          data-line={index}
          onPointerDown={(e) => {
            swipe.current = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            const s = swipe.current;
            swipe.current = null;
            if (!s) return;
            const dx = e.clientX - s.x;
            const dy = e.clientY - s.y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(index + (dx < 0 ? 1 : -1));
          }}
        >
          <LyricText line={line} lineIndex={index} slug={slug} className={kana ? '' : 'fm-hidden'} />
          {zh ? <p className="zh">{line.zh}</p> : <p className="hidezh">先試著自己理解這句的意思</p>}
          <GrammarChips line={line} lineIndex={index} slug={slug} />
        </div>

        {song.youtubeId && <LinePlayer song={song} index={index} />}

        <ol className="steps" aria-label="學習步驟">
          {STEPS.map((s, j) => (
            <li key={s} className={j + 1 < step ? 'ok' : j + 1 === step ? 'on' : undefined}>
              {j + 1} {s}
            </li>
          ))}
        </ol>

        <div className="sctl">
          <button type="button" className="btn round" aria-label="上一句" disabled={index === 0} onClick={() => go(index - 1)}>
            ‹
          </button>
          <button type="button" className={`btn${kana ? ' pri' : ''}`} aria-pressed={kana} onClick={() => setKana((v) => !v)}>
            {kana ? '隱藏' : '顯示'}假名
          </button>
          <button type="button" className={`btn${zh ? ' pri' : ''}`} aria-pressed={zh} onClick={() => setZh((v) => !v)}>
            {zh ? '隱藏' : '顯示'}翻譯
          </button>
          <button type="button" className={`btn${done ? ' ok' : ''}`} aria-pressed={done} onClick={markLearned}>
            {done ? '已學習 ✓' : '學會了'}
          </button>
          <button
            type="button"
            className="btn round"
            aria-label="下一句"
            disabled={index === total - 1}
            onClick={() => go(index + 1)}
          >
            ›
          </button>
        </div>
        <p className="note" style={{ textAlign: 'center', marginTop: 12 }}>
          鍵盤 ← → 換句；手機可左右滑動卡片。
        </p>
      </div>
    </section>
  );
}

/** Plays just this line, once or on repeat, so the learner can listen and sing along. */
function LinePlayer({ song, index }: { song: Song; index: number }) {
  const { mount, controls } = useYouTubePlayer(song.youtubeId);
  const [loop, setLoop] = useState(false);
  const starts = song.lines.map((l) => l.startMs);
  const start = starts[index];
  const end = lineEnd(starts, index);
  const from = start === null ? null : start + song.offsetMs;
  const to = end === undefined ? undefined : end + song.offsetMs;
  const { seek, pause, playing, timeMs } = controls;

  // Stop (or go round again) at the end of the line.
  useEffect(() => {
    if (!playing || from === null || to === undefined) return;
    if (timeMs >= to - 100) {
      if (loop) seek(from);
      else pause();
    }
  }, [timeMs, playing, from, to, loop, seek, pause]);

  // Leaving a line stops the loop.
  useEffect(() => {
    setLoop(false);
    pause();
  }, [index, pause]);

  return (
    <div className="line-player">
      <VideoFrame mount={mount} controls={controls} videoId={song.youtubeId!} className="small" />
      <div className="lp-ctl">
        {from === null ? (
          <p className="note">
            這句還沒對時。<Link href={songHref(song, 'sync')}>去對時</Link>
          </p>
        ) : (
          <>
            <button type="button" className="btn" disabled={controls.status !== 'ready'} onClick={() => seek(from)}>
              ▶ 播放這句
            </button>
            <button
              type="button"
              className={`btn${loop ? ' pri' : ''}`}
              aria-pressed={loop}
              disabled={controls.status !== 'ready'}
              onClick={() => {
                const next = !loop;
                setLoop(next);
                if (next) seek(from);
                else pause();
              }}
            >
              ⟳ 重複這句
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function clamp(n: number, lo: number, hi: number) {
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { timingOf } from '@/lib/library';
import { lineSurface } from '@/lib/ruby';
import type { Song } from '@/lib/types';
import { formatTime, parseYouTubeId } from '@/lib/youtube';
import { useYouTubePlayer } from '../player/useYouTubePlayer';
import { VideoFrame } from '../player/VideoFrame';
import { useAppState } from '../providers/AppStateProvider';
import { useContent } from '../providers/ContentProvider';

/** People press a little after they hear a line start; stamps are moved this much earlier. */
const REACTION_MS = 150;
const NUDGE_MS = 100;

/**
 * Manual line timing: play the video and tap (or press Space) as each line begins.
 * Every change is saved in this browser at once. For bundled songs, "copy JSON"
 * gives the values to paste into the song file so every visitor gets them.
 */
export function SyncTool({ song }: { song: Song }) {
  const { saveTiming } = useContent();
  const { toast } = useAppState();
  const initial = timingOf(song);
  const [url, setUrl] = useState(initial.youtubeId ? `https://youtu.be/${initial.youtubeId}` : '');
  const [videoId, setVideoId] = useState<string | null>(initial.youtubeId);
  const [starts, setStarts] = useState<(number | null)[]>(initial.starts);
  const [offset, setOffset] = useState(initial.offsetMs);
  const [cursor, setCursor] = useState(() => {
    const i = initial.starts.findIndex((s) => s === null);
    return i === -1 ? initial.starts.length : i;
  });
  const { mount, controls } = useYouTubePlayer(videoId);
  const urlError = url.trim() && !parseYouTubeId(url) ? '看不出這是 YouTube 影片連結' : null;

  const persist = useCallback(
    (next: { youtubeId?: string | null; starts?: (number | null)[]; offsetMs?: number }) => {
      saveTiming(song.slug, {
        youtubeId: next.youtubeId !== undefined ? next.youtubeId : videoId,
        starts: next.starts ?? starts,
        offsetMs: next.offsetMs ?? offset,
      });
    },
    [saveTiming, song.slug, videoId, starts, offset],
  );

  const update = (next: (number | null)[]) => {
    setStarts(next);
    persist({ starts: next });
  };

  const stamp = useCallback(() => {
    if (controls.status !== 'ready' || cursor >= starts.length) return;
    const t = Math.max(0, controls.now() - REACTION_MS - offset);
    const next = [...starts];
    next[cursor] = t;
    setStarts(next);
    persist({ starts: next });
    setCursor(cursor + 1);
    document.getElementById(`sync-${cursor + 1}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [controls, cursor, starts, offset, persist]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      // Space always stamps, even with a button focused (it would otherwise press that button).
      if (e.code === 'Space') {
        e.preventDefault();
        stamp();
      }
      if (e.key === 'Backspace' && cursor > 0) {
        e.preventDefault();
        setCursor(cursor - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stamp, cursor]);

  const applyUrl = () => {
    const id = parseYouTubeId(url);
    if (!id) return;
    setVideoId(id);
    persist({ youtubeId: id });
    toast('已設定影片');
  };

  const done = starts.filter((s) => s !== null).length;
  const json = JSON.stringify({ youtubeId: videoId, offsetMs: offset, startMs: starts });

  return (
    <section className="band" style={{ paddingTop: 12 }}>
      <div className="wrap sync">
        <div className="sync-side">
          <form
            className="sync-url"
            onSubmit={(e) => {
              e.preventDefault();
              applyUrl();
            }}
          >
            <label htmlFor="yt-url">YouTube 影片連結</label>
            <div className="row">
              <input
                id="yt-url"
                className="search"
                inputMode="url"
                placeholder="https://www.youtube.com/watch?v=…"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              <button type="submit" className="btn pri" disabled={!parseYouTubeId(url)}>
                設定
              </button>
            </div>
            {urlError && <p className="err">{urlError}</p>}
            <p className="note">請使用官方 MV 或有授權的影片。影片透過 YouTube 官方播放器嵌入，不會下載。</p>
          </form>

          {videoId && <VideoFrame mount={mount} controls={controls} videoId={videoId} />}

          {videoId && (
            <div className="sync-ctl">
              <button type="button" className="btn pri big" onClick={stamp} disabled={controls.status !== 'ready' || cursor >= starts.length}>
                {cursor < starts.length ? `第 ${cursor + 1} 句開始（空白鍵）` : '全部對完了'}
              </button>
              <div className="row">
                <button type="button" className="btn" onClick={() => (controls.playing ? controls.pause() : controls.play())} disabled={controls.status !== 'ready'}>
                  {controls.playing ? '❚❚ 暫停' : '▶ 播放'}
                </button>
                <button type="button" className="btn" disabled={cursor === 0} onClick={() => setCursor(cursor - 1)}>
                  ↶ 退一句
                </button>
                <span className="ptime">{formatTime(controls.timeMs)}</span>
              </div>
              <label className="offset">
                整體偏移（毫秒）
                <input
                  type="number"
                  step={50}
                  value={offset}
                  onChange={(e) => {
                    const v = Number(e.target.value) || 0;
                    setOffset(v);
                    persist({ offsetMs: v });
                  }}
                />
              </label>
              <p className="note">
                已對時 {done}/{starts.length} 句，變更會自動儲存在這個瀏覽器。播放時在每句開頭按一下；按太晚可以用 ±0.1 秒微調。
              </p>
              <details>
                <summary>給網站管理者：把時間寫進歌曲檔</summary>
                <p className="note">複製後貼到 data/songs/{song.slug}.json 的 youtubeId、offsetMs 和各句的 startMs，所有訪客就都能跟唱。</p>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    navigator.clipboard.writeText(json).then(
                      () => toast('已複製'),
                      () => toast('無法複製，請手動選取'),
                    )
                  }
                >
                  複製 JSON
                </button>
                <pre className="code">{json}</pre>
              </details>
            </div>
          )}
        </div>

        <ol className="sync-lines">
          {song.lines.map((l, i) => (
            <li key={i} id={`sync-${i}`} className={i === cursor ? 'next' : undefined}>
              <span className="n">{i + 1}</span>
              <span className="t" lang="ja">
                {lineSurface(l.tokens)}
              </span>
              <span className="tm">{formatTime(starts[i] === null ? null : starts[i]! + offset)}</span>
              <span className="adj">
                <button
                  type="button"
                  disabled={starts[i] === null}
                  aria-label="提早 0.1 秒"
                  onClick={() => update(starts.map((s, j) => (j === i && s !== null ? Math.max(0, s - NUDGE_MS) : s)))}
                >
                  −0.1
                </button>
                <button
                  type="button"
                  disabled={starts[i] === null}
                  aria-label="延後 0.1 秒"
                  onClick={() => update(starts.map((s, j) => (j === i && s !== null ? s + NUDGE_MS : s)))}
                >
                  +0.1
                </button>
                <button
                  type="button"
                  disabled={starts[i] === null || controls.status !== 'ready'}
                  aria-label="從這句播放"
                  onClick={() => controls.seek(Math.max(0, (starts[i] ?? 0) + offset - 1000))}
                >
                  ▶
                </button>
                <button type="button" aria-label="從這句重新對時" onClick={() => setCursor(i)}>
                  重對
                </button>
              </span>
            </li>
          ))}
        </ol>
        {done > 0 && (
          <button
            type="button"
            className="chip"
            onClick={() => {
              update(starts.map(() => null));
              setCursor(0);
            }}
          >
            清除全部時間
          </button>
        )}
      </div>
    </section>
  );
}

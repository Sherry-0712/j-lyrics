'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type CSSProperties, type RefObject } from 'react';
import { songHref } from '@/lib/catalog';
import { isLearned, setLastSong, toggleLearned } from '@/lib/progress/state';
import { FURIGANA_HINTS, FURIGANA_LABELS, nextFurigana, type FuriganaMode, type HighlightMode } from '@/lib/settings';
import type { Song } from '@/lib/types';
import { currentLine, formatTime } from '@/lib/youtube';
import { DetailPanel } from '../panel/DetailPanel';
import { useYouTubePlayer, type PlayerControls } from '../player/useYouTubePlayer';
import { VideoFrame } from '../player/VideoFrame';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { usePanel } from '../providers/PanelProvider';
import { Legend, Segmented } from '../ui';
import { GrammarChips, LyricText } from './LyricText';

/**
 * The full-lyrics page: reading settings, every line, the docked detail panel on desktop,
 * and — when the song has a YouTube link — play-along: the sung line lights up, scrolls
 * to the middle and tints the page; tapping a line's time jumps the video there.
 */
export function LyricsReader({ song }: { song: Song }) {
  const slug = song.slug;
  const stats = useCatalog().getStats(slug);
  const { settings, updateSettings, progress, updateProgress, toast } = useAppState();
  const { setLineLink } = usePanel();
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const [follow, setFollow] = useState(true);
  const { mount, controls } = useYouTubePlayer(song.youtubeId);

  const starts = useMemo(() => song.lines.map((l) => l.startMs), [song.lines]);
  const synced = starts.some((s) => s !== null);
  const now = song.youtubeId && synced && (controls.playing || controls.timeMs > 0) ? currentLine(starts, song.offsetMs, controls.timeMs) : -1;

  useEffect(() => {
    updateProgress((s) => setLastSong(s, slug));
  }, [slug, updateProgress]);

  useEffect(() => {
    setLineLink((s: string, i: number) => songHref({ slug: s, source: song.source }, 'lyrics', i));
    return () => setLineLink(null);
  }, [setLineLink, song.source]);

  useEffect(() => {
    if (now < 0 || !follow || !controls.playing) return;
    document.getElementById(`line-${now + 1}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [now, follow, controls.playing]);

  const setMode = (m: FuriganaMode) => {
    updateSettings({ furigana: m });
    setRevealed(new Set());
    toast(`假名：${FURIGANA_HINTS[m]}`);
  };
  const reveal = (key: string) =>
    settings.furigana === 'interactive' && setRevealed((r) => (r.has(key) ? r : new Set(r).add(key)));

  const lyricsClass = [
    'lyrics',
    `fm-${settings.furigana}`,
    !settings.showTranslation && 'no-zh',
    settings.highlight === 'above-level' && 'hl-above',
    now >= 0 && 'playing',
  ]
    .filter(Boolean)
    .join(' ');
  const stage =
    now >= 0
      ? ({
          '--stage': `color-mix(in oklab, ${song.cover.from} ${Math.round(100 - (now / Math.max(1, song.lines.length - 1)) * 100)}%, ${song.cover.to})`,
        } as CSSProperties)
      : undefined;

  return (
    <section className="band" style={{ paddingTop: 0 }}>
      {now >= 0 && <div className="stage-bg" style={stage} aria-hidden="true" />}
      <div className="wrap">
        <div className="tools">
          <Segmented<FuriganaMode>
            label="假名"
            value={settings.furigana}
            onChange={setMode}
            options={(['full', 'interactive', 'hidden'] as const).map((m) => ({ value: m, label: FURIGANA_LABELS[m] }))}
          />
          <Segmented
            label="翻譯"
            value={settings.showTranslation ? 'on' : 'off'}
            onChange={(v) => updateSettings({ showTranslation: v === 'on' })}
            options={[
              { value: 'on', label: '顯示' },
              { value: 'off', label: '隱藏' },
            ]}
          />
          <Segmented<HighlightMode>
            label="標色"
            value={settings.highlight}
            onChange={(v) => updateSettings({ highlight: v })}
            options={[
              { value: 'all', label: '全部' },
              { value: 'above-level', label: `只標高於 ${settings.level}` },
            ]}
          />
          <Legend />
        </div>

        {!song.youtubeId && (
          <p className="sync-hint">
            想邊聽邊學？<Link href={songHref(song, 'sync')}>貼上 YouTube 連結並對時</Link>，唱到哪句就會亮到哪句。
          </p>
        )}
        {song.youtubeId && !synced && (
          <p className="sync-hint">
            影片已設定，但歌詞還沒對時。<Link href={songHref(song, 'sync')}>開始對時</Link>
          </p>
        )}

        <div className="reader">
          <div className={lyricsClass} style={stage}>
            {song.lines.map((line, i) => {
              const done = isLearned(progress, slug, i);
              const start = line.startMs;
              return (
                <div
                  key={i}
                  id={`line-${i + 1}`}
                  data-line={i}
                  className={`line${line.sectionStart ? ' section' : ''}${i === now ? ' now' : ''}`}
                  aria-current={i === now ? 'true' : undefined}
                >
                  <button
                    type="button"
                    className="chk"
                    aria-pressed={done}
                    aria-label={`標記第 ${i + 1} 句已學習`}
                    onClick={() => updateProgress((s) => toggleLearned(s, slug, i))}
                  />
                  <div>
                    <LyricText
                      line={line}
                      lineIndex={i}
                      slug={slug}
                      dimAtOrBelow={settings.highlight === 'above-level' ? settings.level : null}
                      revealed={revealed}
                      onReveal={reveal}
                    />
                    <p className="zh">{line.zh}</p>
                    <div className="line-foot">
                      <GrammarChips line={line} lineIndex={i} slug={slug} />
                      {song.youtubeId && start !== null && (
                        <button
                          type="button"
                          className="seek"
                          onClick={() => controls.seek(start + song.offsetMs)}
                          aria-label={`從第 ${i + 1} 句播放`}
                        >
                          ▶ {formatTime(start + song.offsetMs)}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="dockslot">
            {song.youtubeId && (
              <PlayerCard song={song} mount={mount} controls={controls} follow={follow} setFollow={setFollow} now={now} />
            )}
            <DetailPanel dock />
          </div>
        </div>
      </div>

      <nav className="rtool" aria-label="閱讀工具">
        <button type="button" onClick={() => setMode(nextFurigana(settings.furigana))}>
          <b>{FURIGANA_LABELS[settings.furigana]}</b>假名模式
        </button>
        <button type="button" onClick={() => updateSettings({ showTranslation: !settings.showTranslation })}>
          <b>{settings.showTranslation ? '顯示' : '隱藏'}</b>翻譯
        </button>
        <Link href={songHref(song, 'study')}>
          <b>逐句</b>學習模式
        </Link>
        <Link href={songHref(song, 'vocab')}>
          <b>{stats.wordIds.length}</b>單字本
        </Link>
      </nav>
    </section>
  );
}

/**
 * The video and its controls. Docked above the explanation panel on desktop;
 * a floating mini player on tablets and phones that can be enlarged.
 */
function PlayerCard({
  song,
  mount,
  controls,
  follow,
  setFollow,
  now,
}: {
  song: Song;
  mount: RefObject<HTMLDivElement | null>;
  controls: PlayerControls;
  follow: boolean;
  setFollow: (v: boolean) => void;
  now: number;
}) {
  const [big, setBig] = useState(false);
  return (
    <div className={`player${big ? ' big' : ''}`}>
      <VideoFrame mount={mount} controls={controls} videoId={song.youtubeId!} />
      <div className="player-bar">
        <button
          type="button"
          className="pbtn"
          onClick={() => (controls.playing ? controls.pause() : controls.play())}
          disabled={controls.status !== 'ready'}
          aria-label={controls.playing ? '暫停' : '播放'}
        >
          {controls.playing ? '❚❚' : '▶'}
        </button>
        <span className="ptime">{now >= 0 ? `第 ${now + 1} 句` : formatTime(controls.timeMs)}</span>
        <label className="pfollow">
          <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
          自動捲動
        </label>
        <button type="button" className="pbtn psize" onClick={() => setBig(!big)} aria-label={big ? '縮小影片' : '放大影片'}>
          {big ? '縮小' : '放大'}
        </button>
        <Link className="psync" href={songHref(song, 'sync')}>
          對時
        </Link>
      </div>
    </div>
  );
}

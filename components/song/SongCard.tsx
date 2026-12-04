'use client';

import Link from 'next/link';
import { songHref } from '@/lib/catalog';
import { isFavorite, learnedCount, toggleFavorite } from '@/lib/progress/state';
import type { Song } from '@/lib/types';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { DifficultyBadge, DistributionBar, FavIcon, SongCover } from '../ui';

export function FavSongButton({ slug, withLabel = false }: { slug: string; withLabel?: boolean }) {
  const { progress, updateProgress, toast } = useAppState();
  const on = isFavorite(progress, 'songs', slug);
  return (
    <button
      type="button"
      className={withLabel ? 'chip fav-chip' : 'icon-btn fav'}
      aria-pressed={on}
      aria-label={on ? '取消收藏歌曲' : '收藏歌曲'}
      onClick={() => {
        updateProgress((s) => toggleFavorite(s, 'songs', slug));
        toast(on ? '已取消收藏' : '已收藏歌曲');
      }}
    >
      <FavIcon shape="heart" />
      {withLabel && (on ? '已收藏' : '收藏歌曲')}
    </button>
  );
}

export function SongCard({ song }: { song: Song }) {
  const stats = useCatalog().getStats(song.slug);
  const { progress } = useAppState();
  const done = learnedCount(progress, song.slug, song.lines.length);
  return (
    <article className="card">
      <Link href={songHref(song)}>
        <SongCover song={song} />
        <div className="ci">
          <b lang="ja">{song.title}</b>
          <span className="ar" lang="ja">
            {song.artist || '　'}
          </span>
          <div className="meta">
            <DifficultyBadge value={stats.difficulty} />
            <span className="mute">{stats.wordIds.length} 個單字</span>
            {song.source === 'user' && <span className="tag">我的</span>}
            {song.youtubeId && <span className="tag">跟唱</span>}
          </div>
          <DistributionBar stats={stats} />
          <span className="note">
            進度 {done}/{song.lines.length} 句
          </span>
        </div>
      </Link>
      <FavSongButton slug={song.slug} />
    </article>
  );
}

'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { songHref, type SongView } from '@/lib/catalog';
import { learnedCount } from '@/lib/progress/state';
import type { Song } from '@/lib/types';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog, useContent } from '../providers/ContentProvider';
import { DifficultyBadge, DistributionBar, DistributionLabels, SongCover } from '../ui';
import { FavSongButton } from './SongCard';

export type SongTab = SongView | 'edit';

/** Song info, word-level distribution, progress and the tabs of a song. */
export function SongHeader({ song, tab }: { song: Song; tab: SongTab }) {
  const stats = useCatalog().getStats(song.slug);
  const { progress } = useAppState();
  const done = learnedCount(progress, song.slug, song.lines.length);
  const mine = song.source === 'user';
  const tabs: { id: SongTab; href: string; label: string }[] = [
    { id: 'lyrics', href: songHref(song), label: '完整歌詞' },
    { id: 'study', href: songHref(song, 'study'), label: '逐句學習' },
    { id: 'vocab', href: songHref(song, 'vocab'), label: `單字本（${stats.wordIds.length}）` },
    { id: 'sync', href: songHref(song, 'sync'), label: 'YouTube 對時' },
    ...(mine ? [{ id: 'edit' as const, href: `/my/song?id=${encodeURIComponent(song.slug)}&view=edit`, label: '編輯' }] : []),
  ];
  return (
    <section className="band" style={{ paddingBottom: 0 }}>
      <div className="wrap">
        <Link className="back" href={mine ? '/library?tab=mine' : '/songs'}>
          ← {mine ? '我的歌曲' : '歌曲列表'}
        </Link>
        <div className={`shead${tab === 'lyrics' ? '' : ' compact'}`}>
          <SongCover song={song} />
          <div>
            <h1 lang="ja">{song.title}</h1>
            <div className="ar" lang="ja">
              {song.artist}
            </div>
            <div className="credit">
              {song.credit}
              {song.year ? ` · ${song.year}` : ''}
              {song.source === 'public-domain' ? ' · 公有領域' : ''}
            </div>
            <div className="dstat">
              <div className="meta">
                <DifficultyBadge value={stats.difficulty} />
                <span className="mute">
                  難度分數 {stats.score.toFixed(1)} / 5 · {stats.wordIds.length} 個單字 · {stats.grammarIds.length} 個文法
                </span>
              </div>
              <DistributionBar stats={stats} />
              <DistributionLabels stats={stats} />
              <div className="note">
                已學習 {done}/{song.lines.length} 句
                <div className="bar" style={{ color: 'var(--n5)' }}>
                  <i style={{ width: `${(done / song.lines.length) * 100}%` }} />
                </div>
              </div>
            </div>
            <div className="acts">
              <FavSongButton slug={song.slug} withLabel />
              {mine && <DeleteSong slug={song.slug} />}
            </div>
          </div>
        </div>
        <nav className="tabs" aria-label="歌曲內容">
          {tabs.map((t) => (
            <Link key={t.id} href={t.href} aria-current={tab === t.id ? 'page' : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}

/** Two-step delete, so one stray tap never loses a song the learner annotated. */
function DeleteSong({ slug }: { slug: string }) {
  const [armed, setArmed] = useState(false);
  const { deleteSong } = useContent();
  const { toast } = useAppState();
  const router = useRouter();
  return armed ? (
    <>
      <button
        type="button"
        className="chip danger"
        onClick={() => {
          deleteSong(slug);
          toast('已刪除歌曲');
          router.push('/library?tab=mine');
        }}
      >
        確定刪除
      </button>
      <button type="button" className="chip" onClick={() => setArmed(false)}>
        取消
      </button>
    </>
  ) : (
    <button type="button" className="chip" onClick={() => setArmed(true)}>
      刪除這首歌
    </button>
  );
}

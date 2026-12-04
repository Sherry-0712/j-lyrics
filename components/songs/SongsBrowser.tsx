'use client';

import { useState } from 'react';
import Link from 'next/link';
import { DIFFICULTY_LABELS, JLPT_LEVELS, levelClass } from '@/lib/jlpt';
import { isFavorite } from '@/lib/progress/state';
import type { Difficulty, JlptLevel } from '@/lib/types';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { SongCard } from '../song/SongCard';

const DIFFICULTIES = [1, 2, 3, 4, 5] as Difficulty[];

/** Song list with search (title or artist), difficulty, JLPT and favourites filters. */
export function SongsBrowser() {
  const { progress } = useAppState();
  const { songs, getStats } = useCatalog();
  const [mineOnly, setMineOnly] = useState(false);
  const [q, setQ] = useState('');
  const [diffs, setDiffs] = useState<Difficulty[]>([]);
  const [level, setLevel] = useState<JlptLevel | null>(null);
  const [favOnly, setFavOnly] = useState(false);

  const query = q.trim().toLowerCase();
  let list = songs.filter(
    (s) =>
      (!query || `${s.title} ${s.titleReading} ${s.artist}`.toLowerCase().includes(query)) &&
      (!diffs.length || diffs.includes(getStats(s.slug).difficulty)) &&
      (!favOnly || isFavorite(progress, 'songs', s.slug)) &&
      (!mineOnly || s.source === 'user'),
  );
  if (level) {
    // "Contains words of this level", most first.
    const share = (slug: string) => {
      const st = getStats(slug);
      return st.distribution[level] / (st.wordIds.length || 1);
    };
    list = list.filter((s) => getStats(s.slug).distribution[level] > 0).sort((a, b) => share(b.slug) - share(a.slug));
  }
  const filtered = !!(query || diffs.length || level || favOnly || mineOnly);

  return (
    <section className="band">
      <div className="wrap">
        <div className="title-row">
          <h1 className="page-title">歌曲</h1>
          <Link className="chip" href="/upload">
            ＋ 上傳歌詞
          </Link>
        </div>
        <div className="songs">
          <div className="filters">
            <input
              id="song-search"
              className="search"
              type="search"
              placeholder="搜尋歌名或歌手"
              aria-label="搜尋歌名或歌手"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <div className="fgrp">
              <h3>歌曲難度</h3>
              <div className="fl">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="chip"
                    aria-pressed={diffs.includes(d)}
                    onClick={() => setDiffs((v) => (v.includes(d) ? v.filter((x) => x !== d) : [...v, d]))}
                  >
                    {DIFFICULTY_LABELS[d]}
                  </button>
                ))}
              </div>
            </div>
            <div className="fgrp">
              <h3>含有該等級單字</h3>
              <div className="fl">
                {JLPT_LEVELS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={`chip ${levelClass(l)}`}
                    aria-pressed={level === l}
                    onClick={() => setLevel((v) => (v === l ? null : l))}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="fgrp">
              <h3>其他</h3>
              <div className="fl">
                <button type="button" className="chip" aria-pressed={favOnly} onClick={() => setFavOnly((v) => !v)}>
                  只看收藏
                </button>
                <button type="button" className="chip" aria-pressed={mineOnly} onClick={() => setMineOnly((v) => !v)}>
                  我上傳的
                </button>
                {filtered && (
                  <button
                    type="button"
                    className="chip"
                    onClick={() => {
                      setQ('');
                      setDiffs([]);
                      setLevel(null);
                      setFavOnly(false);
                      setMineOnly(false);
                    }}
                  >
                    清除
                  </button>
                )}
              </div>
            </div>
          </div>
          <div>
            <p className="count" aria-live="polite">
              {list.length} 首歌{level ? `，依 ${level} 單字比例排序` : ''}
            </p>
            {list.length ? (
              <div className="grid">
                {list.map((s) => (
                  <SongCard key={s.slug} song={s} />
                ))}
              </div>
            ) : (
              <div className="empty">沒有符合的歌曲，試試清除篩選。</div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

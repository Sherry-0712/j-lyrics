'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LEVEL_KEYS, levelClass, levelKey, levelLabel } from '@/lib/jlpt';
import { toggleFavorite, type FavoriteKind } from '@/lib/progress/state';
import type { Song } from '@/lib/types';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { usePanel } from '../providers/PanelProvider';
import { SongCard } from '../song/SongCard';
import { FavIcon, LevelBadge } from '../ui';
import { WordList } from '../vocab/WordList';

type Tab = FavoriteKind | 'mine';
const TABS: { id: Tab; label: string }[] = [
  { id: 'songs', label: '收藏歌曲' },
  { id: 'words', label: '單字' },
  { id: 'grammar', label: '文法' },
  { id: 'mine', label: '我上傳的歌' },
];

/** Favourite songs, words and grammar (grouped by JLPT level, with source songs), and the learner's own songs. */
export function LibraryView() {
  const [tab, setTab] = useState<Tab>('songs');
  const { progress } = useAppState();
  const catalog = useCatalog();
  const fav = progress.favorites;
  const mine = catalog.songs.filter((s) => s.source === 'user');
  const count: Record<Tab, number> = { songs: fav.songs.length, words: fav.words.length, grammar: fav.grammar.length, mine: mine.length };

  // /library?tab=mine opens a tab directly (read once; no Suspense needed for a static page).
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t && TABS.some((x) => x.id === t)) setTab(t as Tab);
  }, []);

  return (
    <section className="band">
      <div className="wrap">
        <h1 className="page-title">我的收藏</h1>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}（{count[t.id]}）
            </button>
          ))}
        </div>
        <div style={{ marginTop: 18 }} role="tabpanel">
          {tab === 'songs' && <SongGrid songs={fav.songs.map(catalog.getSong).filter((s): s is Song => !!s)} empty="還沒有收藏歌曲。在歌曲卡片點愛心即可收藏。" />}
          {tab === 'words' &&
            (fav.words.length ? (
              <WordList ids={fav.words} sort="level" filter="all" />
            ) : (
              <div className="empty">還沒有收藏單字。在解說面板或單字本點星號即可收藏。</div>
            ))}
          {tab === 'grammar' &&
            (fav.grammar.length ? (
              <GrammarFavorites ids={fav.grammar.filter((id) => catalog.grammar[id])} />
            ) : (
              <div className="empty">還沒有收藏文法。點歌詞下方的文法標籤，就能在解說面板收藏。</div>
            ))}
          {tab === 'mine' && (
            <>
              <p className="note" style={{ marginBottom: 12 }}>
                上傳的歌只存在這個瀏覽器。<Link href="/upload">＋ 上傳歌詞</Link>
              </p>
              <SongGrid songs={mine} empty="還沒有上傳歌曲。" />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function SongGrid({ songs, empty }: { songs: Song[]; empty: string }) {
  if (!songs.length) return <div className="empty">{empty}</div>;
  return (
    <div className="grid">
      {songs.map((s) => (
        <SongCard key={s.slug} song={s} />
      ))}
    </div>
  );
}

function GrammarFavorites({ ids }: { ids: string[] }) {
  const { updateProgress, toast } = useAppState();
  const { grammar, songsWithGrammar } = useCatalog();
  const { open } = usePanel();
  return (
    <>
      {LEVEL_KEYS.map((k) => {
        const group = ids.filter((id) => levelKey(grammar[id].jlpt) === k);
        if (!group.length) return null;
        return (
          <div key={k} className={`wgrp ${levelClass(k)}`}>
            <h3>
              <span className="badge">{levelLabel(k)}</span>
              {group.length} 個
            </h3>
            <div className="wlist">
              {group.map((id) => {
                const g = grammar[id];
                return (
                  <div
                    key={id}
                    className="wrow"
                    role="button"
                    tabIndex={0}
                    onClick={() => open({ kind: 'grammar', grammarId: id })}
                    onKeyDown={(e) => e.target === e.currentTarget && e.key === 'Enter' && open({ kind: 'grammar', grammarId: id })}
                  >
                    <LevelBadge level={k} label={g.classical ? '文語' : levelLabel(k)} />
                    <span className="wj" lang="ja">
                      <b>{g.name}</b>
                    </span>
                    <span className="wm">{g.explanation}</span>
                    <span className="wpos" lang="ja">
                      {songsWithGrammar(id).map((s) => s.title).join('、')}
                    </span>
                    <span />
                    <button
                      type="button"
                      className="icon-btn"
                      aria-pressed
                      aria-label="取消收藏文法"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateProgress((s) => toggleFavorite(s, 'grammar', id));
                        toast('已取消收藏');
                      }}
                    >
                      <FavIcon shape="star" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}

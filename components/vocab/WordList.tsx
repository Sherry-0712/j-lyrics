'use client';

import { useState } from 'react';
import { LEVEL_KEYS, levelClass, levelKey, levelLabel } from '@/lib/jlpt';
import { familiarityOf, isFavorite, toggleFavorite, type ProgressState } from '@/lib/progress/state';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { usePanel } from '../providers/PanelProvider';
import { FavIcon, LevelBadge, Segmented } from '../ui';

export type WordSort = 'level' | 'lyrics' | 'favorite';
export type WordFilter = 'all' | 'unfamiliar' | 'favorite';

/** Sort and filter controls shared by the song word book and the overall word book. */
export function useWordListControls(initialSort: WordSort = 'level') {
  const [sort, setSort] = useState<WordSort>(initialSort);
  const [filter, setFilter] = useState<WordFilter>('all');
  return { sort, setSort, filter, setFilter };
}

export function WordListControls({
  sort,
  setSort,
  filter,
  setFilter,
  withLyricOrder,
}: ReturnType<typeof useWordListControls> & { withLyricOrder: boolean }) {
  return (
    <div className="wtools">
      <Segmented<WordSort>
        label="排序"
        value={sort}
        onChange={setSort}
        options={[
          { value: 'level', label: 'JLPT 等級' },
          ...(withLyricOrder ? [{ value: 'lyrics' as const, label: '歌詞順序' }] : []),
          { value: 'favorite', label: '收藏優先' },
        ]}
      />
      <Segmented<WordFilter>
        label="篩選"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: '全部' },
          { value: 'unfamiliar', label: '還不熟的' },
          { value: 'favorite', label: '已收藏' },
        ]}
      />
    </div>
  );
}

const keep = (p: ProgressState, filter: WordFilter) => (id: string) =>
  filter === 'unfamiliar' ? familiarityOf(p, id) < 2 : filter === 'favorite' ? isFavorite(p, 'words', id) : true;

/**
 * Words grouped by JLPT level, or as one list in lyric order / favourites first.
 * With `slug`, rows show the lines a word appears on; without, the songs it appears in.
 */
export function WordList({ ids, slug, sort, filter }: { ids: string[]; slug?: string; sort: WordSort; filter: WordFilter }) {
  const { progress } = useAppState();
  const { words } = useCatalog();
  const shown = ids.filter((id) => words[id]).filter(keep(progress, filter));
  if (!shown.length) return <div className="empty">沒有符合的單字</div>;

  if (sort === 'level') {
    return (
      <>
        {LEVEL_KEYS.map((k) => {
          const group = shown.filter((id) => levelKey(words[id].jlpt) === k);
          if (!group.length) return null;
          return (
            <div key={k} className={`wgrp ${levelClass(k)}`}>
              <h3>
                <span className="badge">{levelLabel(k)}</span>
                {group.length} 個
              </h3>
              <div className="wlist">
                {group.map((id) => (
                  <WordRow key={id} id={id} slug={slug} />
                ))}
              </div>
            </div>
          );
        })}
      </>
    );
  }
  const list = sort === 'favorite'
    ? [...shown].sort((a, b) => Number(isFavorite(progress, 'words', b)) - Number(isFavorite(progress, 'words', a)))
    : shown;
  return (
    <div className="wlist" style={{ marginTop: 12 }}>
      {list.map((id) => (
        <WordRow key={id} id={id} slug={slug} />
      ))}
    </div>
  );
}

function WordRow({ id, slug }: { id: string; slug?: string }) {
  const { words, getStats, songsWithWord } = useCatalog();
  const w = words[id];
  const { progress, updateProgress, toast } = useAppState();
  const { open } = usePanel();
  const fam = familiarityOf(progress, id);
  const fav = isFavorite(progress, 'words', id);
  const lines = slug ? getStats(slug).wordLines[id] : undefined;
  const where = lines ? `第 ${lines.map((l) => l + 1).join('、')} 句` : songsWithWord(id).map((s) => s.title).join('、');
  const status =
    fam === 2 ? (
      <span className="st s2">已熟悉</span>
    ) : fam === 1 ? (
      <span className="st s1">認得</span>
    ) : id in progress.seenWords ? (
      <span className="st">已接觸</span>
    ) : (
      <span className="st">未接觸</span>
    );
  const show = () => open({ kind: 'word', wordId: id, slug, line: lines?.[0] });

  return (
    <div
      className="wrow"
      role="button"
      tabIndex={0}
      onClick={show}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          show();
        }
      }}
    >
      <LevelBadge level={levelKey(w.jlpt)} />
      <span className="wj" lang="ja">
        <b>{w.lemma}</b>
        <small>{w.reading}</small>
      </span>
      <span className="wm">
        {w.meaning} <small>· {w.pos}</small>
      </span>
      <span className="wpos" lang="ja">
        {where}
      </span>
      {status}
      <button
        type="button"
        className="icon-btn"
        aria-pressed={fav}
        aria-label={fav ? '取消收藏單字' : '收藏單字'}
        onClick={(e) => {
          e.stopPropagation();
          updateProgress((s) => toggleFavorite(s, 'words', id));
          toast(fav ? '已取消收藏' : '已收藏單字');
        }}
      >
        <FavIcon shape="star" />
      </button>
    </div>
  );
}

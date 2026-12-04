'use client';

import Link from 'next/link';
import { songHref } from '@/lib/catalog';
import { levelClass, levelKey, levelLabel } from '@/lib/jlpt';
import { isFavorite, toggleFavorite } from '@/lib/progress/state';
import { isText, surface } from '@/lib/ruby';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { LevelBadge } from '../ui';
import { PanelHeader, type Closer } from './PanelHeader';

export function GrammarDetail({
  grammarId,
  slug,
  line,
  closer,
}: {
  grammarId: string;
  slug?: string;
  line?: number;
  closer?: Closer;
}) {
  const { grammar, getSong, songsWithGrammar } = useCatalog();
  const g = grammar[grammarId];
  const { progress, updateProgress, toast } = useAppState();
  if (!g) return null;

  const key = levelKey(g.jlpt);
  const lyric = slug && line !== undefined ? getSong(slug)?.lines[line] : undefined;
  const span = lyric?.grammar.find((s) => s.id === grammarId);
  const fav = isFavorite(progress, 'grammar', grammarId);
  const used = songsWithGrammar(grammarId);

  return (
    <>
      <PanelHeader closer={closer}>
        <LevelBadge level={key} label={g.classical ? '文語' : levelLabel(key)} />
        <span className="mute" style={{ fontSize: 14 }}>
          文法
        </span>
      </PanelHeader>

      <p className="pw gram" lang="ja">
        {g.name}
      </p>
      <dl className="pd">
        <dt>結構</dt>
        <dd lang="ja">{g.structure}</dd>
        <dt>等級</dt>
        <dd>{g.classical ? '文語文法（不在 JLPT 範圍內）' : levelLabel(key)}</dd>
      </dl>
      <h4>中文解釋</h4>
      <p>{g.explanation}</p>
      <h4>使用情境</h4>
      <p>{g.usage}</p>

      {lyric && (
        <>
          <h4>歌詞中的原句</h4>
          <p className={`qt ${levelClass(key)}`} lang="ja">
            {lyric.tokens.map((t, j) =>
              !isText(t) ? '　' : span && j >= span.from && j <= span.to ? <mark key={j}>{surface(t.r)}</mark> : surface(t.r),
            )}
          </p>
          <p className="mute" style={{ marginTop: 6 }}>
            {lyric.zh}
          </p>
        </>
      )}

      <h4>其他例句</h4>
      {g.examples.map((ex, i) => (
        <div className="ex" key={i}>
          <p lang="ja">{ex.ja}</p>
          <p className="mute">{ex.zh}</p>
        </div>
      ))}
      <h4>相似文法比較</h4>
      <p lang="ja">{g.similar}</p>

      {used.length > 0 && (
        <>
          <h4>出現在</h4>
          <div className="pchips">
            {used.map((s) => (
              <Link key={s.slug} className="chip" href={songHref(s)} lang="ja">
                {s.title}
              </Link>
            ))}
          </div>
        </>
      )}

      <div className="pact">
        <button
          type="button"
          className={`btn${fav ? ' pri' : ''}`}
          aria-pressed={fav}
          onClick={() => {
            updateProgress((s) => toggleFavorite(s, 'grammar', grammarId));
            toast(fav ? '已取消收藏' : '已收藏文法');
          }}
        >
          {fav ? '★ 已收藏' : '☆ 收藏文法'}
        </button>
      </div>
    </>
  );
}

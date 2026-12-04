'use client';

import Link from 'next/link';
import { songHref } from '@/lib/catalog';
import { levelClass, levelKey } from '@/lib/jlpt';
import { familiarityOf, isFavorite, setFamiliarity, toggleFavorite, type Familiarity } from '@/lib/progress/state';
import { isText, sungReading, surface } from '@/lib/ruby';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { usePanel } from '../providers/PanelProvider';
import { LevelBadge, Segmented } from '../ui';
import { PanelHeader, type Closer } from './PanelHeader';

const FAMILIARITY: { value: `${Familiarity}`; label: string }[] = [
  { value: '0', label: '還不熟' },
  { value: '1', label: '認得' },
  { value: '2', label: '熟悉' },
];

export function WordDetail({
  wordId,
  slug,
  line,
  token,
  closer,
}: {
  wordId: string;
  slug?: string;
  line?: number;
  token?: number;
  closer?: Closer;
}) {
  const { words, getSong, getStats, songsWithWord } = useCatalog();
  const word = words[wordId];
  const { progress, updateProgress, toast } = useAppState();
  const { close, lineLink } = usePanel();
  if (!word) return null;

  const song = slug ? getSong(slug) : undefined;
  const lyric = song && line !== undefined ? song.lines[line] : undefined;
  const tok = lyric && token !== undefined ? lyric.tokens[token] : undefined;
  const written = tok && isText(tok) ? tok : undefined;
  const key = levelKey(word.jlpt);
  const fav = isFavorite(progress, 'words', wordId);
  const lineHref = (i: number) => (lineLink && song ? lineLink(song.slug, i) : song ? songHref(song, 'lyrics', i) : '#');
  const others = songsWithWord(wordId).filter((s) => s.slug !== slug);

  return (
    <>
      <PanelHeader closer={closer}>
        <LevelBadge level={key} />
        <span className="mute" style={{ fontSize: 14 }}>
          {word.pos}
        </span>
      </PanelHeader>

      <p className="pw" lang="ja">
        <ruby>
          {word.lemma}
          <rt>{word.reading}</rt>
        </ruby>
      </p>
      <p className="pm">{word.meaning || <span className="mute">（還沒填意思，可以在這首歌的「編輯」頁補上）</span>}</p>
      <dl className="pd">
        <dt>原形</dt>
        <dd lang="ja">
          {word.lemma}（{word.reading}）
        </dd>
        {written && (
          <>
            <dt>歌詞寫法</dt>
            <dd lang="ja">
              {surface(written.r)}（{sungReading(written.r)}）
            </dd>
          </>
        )}
        <dt>詞性</dt>
        <dd>{word.pos}</dd>
      </dl>
      {word.note && (!written || written.ateji) && <p className="alert">{word.note}</p>}

      {lyric && written && (
        <>
          <h4>在這句歌詞中</h4>
          <p className={`qt ${levelClass(key)}`} lang="ja">
            {lyric.tokens.map((t, j) =>
              !isText(t) ? '　' : j === token ? <mark key={j}>{surface(t.r)}</mark> : surface(t.r),
            )}
          </p>
          <p className="mute" style={{ marginTop: 6 }}>
            {lyric.zh}
          </p>
        </>
      )}

      {word.usage && (
        <>
          <h4>常見用法</h4>
          <p lang="ja">{word.usage}</p>
        </>
      )}
      {word.examples.length > 0 && <h4>例句</h4>}
      {word.examples.map((ex, i) => (
        <div className="ex" key={i}>
          <p lang="ja">{ex.ja}</p>
          <p className="mute">{ex.zh}</p>
        </div>
      ))}

      {song && getStats(song.slug).wordLines[wordId] && (
        <>
          <h4>在這首歌出現</h4>
          <div className="pchips">
            {getStats(song.slug).wordLines[wordId].map((i) => (
              <Link key={i} className="chip" href={lineHref(i)} scroll={lineHref(i).includes("#")} onClick={() => closer && close()}>
                第 {i + 1} 句
              </Link>
            ))}
          </div>
        </>
      )}
      {others.length > 0 && (
        <>
          <h4>也出現在</h4>
          <div className="pchips">
            {others.map((s) => (
              <Link key={s.slug} className="chip" href={songHref(s)} lang="ja">
                {s.title}
              </Link>
            ))}
          </div>
        </>
      )}

      <h4>熟悉度</h4>
      <Segmented
        value={`${familiarityOf(progress, wordId)}`}
        options={FAMILIARITY}
        onChange={(v) => updateProgress((s) => setFamiliarity(s, wordId, Number(v) as Familiarity))}
      />
      <div className="pact">
        <button
          type="button"
          className={`btn${fav ? ' pri' : ''}`}
          aria-pressed={fav}
          onClick={() => {
            updateProgress((s) => toggleFavorite(s, 'words', wordId));
            toast(fav ? '已取消收藏' : '已收藏單字');
          }}
        >
          {fav ? '★ 已收藏' : '☆ 收藏單字'}
        </button>
      </div>
    </>
  );
}

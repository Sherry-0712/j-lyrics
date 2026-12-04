'use client';

import Link from 'next/link';
import { songHref } from '@/lib/catalog';
import { JLPT_LEVELS, levelClass } from '@/lib/jlpt';
import { familiarityOf, learnedCount } from '@/lib/progress/state';
import { reviewQueue } from '@/lib/srs';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { SongCover } from '../ui';

/**
 * The learner's dashboard. "Seen" (opened in a lyric) and "familiar" (marked, or remembered
 * in review for a week or more) are always shown apart: meeting a word is not knowing it.
 */
export function MeView() {
  const { progress, settings, ready } = useAppState();
  const catalog = useCatalog();
  const words = catalog.allWordIds();
  const grammar = catalog.allGrammarIds();
  const seen = words.filter((id) => id in progress.seenWords);
  const familiar = words.filter((id) => familiarityOf(progress, id) === 2);
  const grammarSeen = grammar.filter((id) => id in progress.seenGrammar);
  const songs = catalog.songs.map((s) => ({ song: s, done: learnedCount(progress, s.slug, s.lines.length) }));
  const finished = songs.filter((x) => x.done === x.song.lines.length).length;
  const lines = songs.reduce((a, x) => a + x.done, 0);
  const q = reviewQueue(progress, catalog);

  const tiles = [
    { n: finished, label: '學完的歌', sub: `共 ${catalog.songs.length} 首` },
    { n: lines, label: '學過的句子', sub: '標記為已學習' },
    { n: seen.length, label: '接觸過的單字', sub: `共 ${words.length} 個` },
    { n: familiar.length, label: '熟悉的單字', sub: '標記或複習達一週以上' },
    { n: grammarSeen.length, label: '接觸過的文法', sub: `共 ${grammar.length} 個` },
  ];

  return (
    <section className="band">
      <div className="wrap me">
        <div className="title-row">
          <h1 className="page-title">我的學習</h1>
          <span className="chip">自評程度 {settings.level}</span>
        </div>
        {!ready ? (
          <div className="empty">載入中…</div>
        ) : (
          <>
            <div className="tiles">
              {tiles.map((t) => (
                <div key={t.label} className="tile">
                  <b>{t.n}</b>
                  <span>{t.label}</span>
                  <small>{t.sub}</small>
                </div>
              ))}
            </div>

            <div className="me-grid">
              <div className="panel-box">
                <h2>JLPT 各級單字：接觸 vs 熟悉</h2>
                <p className="note">淺色是接觸過的比例，深色是熟悉的比例（以目前歌曲中出現的單字計算）。</p>
                <div className="lvchart" role="table" aria-label="各級單字接觸與熟悉比例">
                  {JLPT_LEVELS.map((lv) => {
                    const ids = words.filter((id) => catalog.words[id].jlpt === lv);
                    const s = ids.filter((id) => id in progress.seenWords).length;
                    const f = ids.filter((id) => familiarityOf(progress, id) === 2).length;
                    const pct = (n: number) => (ids.length ? Math.round((n / ids.length) * 100) : 0);
                    return (
                      <div key={lv} className={`lvrow ${levelClass(lv)}`} role="row">
                        <span className="badge" role="rowheader">
                          {lv}
                        </span>
                        <div className="track" role="cell">
                          <i className="seen" style={{ width: `${pct(s)}%` }} />
                          <i className="known" style={{ width: `${pct(f)}%` }} />
                        </div>
                        <span className="nums" role="cell">
                          接觸 {pct(s)}% · 熟悉 {pct(f)}%
                          <small>
                            {s}/{f}/{ids.length}
                          </small>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="panel-box">
                <h2>複習與測驗</h2>
                <p>
                  {q.due.length > 0 ? `${q.due.length} 個項目到期，` : '目前沒有到期的項目，'}
                  {q.fresh.length > 0 ? `另有 ${q.fresh.length} 個新項目可以開始複習。` : '新接觸的單字會自動加入。'}
                </p>
                <div className="row">
                  <Link className="btn pri" href="/review">
                    開始複習
                  </Link>
                  <Link className="btn" href="/quiz">
                    單字測驗
                  </Link>
                </div>
                <h2 style={{ marginTop: 22 }}>更多</h2>
                <div className="row">
                  <Link className="chip" href="/vocab">
                    全部單字本
                  </Link>
                  <Link className="chip" href="/library">
                    我的收藏
                  </Link>
                  <Link className="chip" href="/upload">
                    ＋ 上傳歌詞
                  </Link>
                </div>
              </div>
            </div>

            <h2 className="ed-h">各歌曲完成度</h2>
            <div className="song-progress">
              {songs.map(({ song, done }) => (
                <Link key={song.slug} href={songHref(song)} className="sp-row">
                  <SongCover song={song} small />
                  <span className="sp-t" lang="ja">
                    {song.title}
                  </span>
                  <div className="bar" style={{ color: 'var(--n5)' }}>
                    <i style={{ width: `${(done / song.lines.length) * 100}%` }} />
                  </div>
                  <span className="nums">
                    {done}/{song.lines.length}
                  </span>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

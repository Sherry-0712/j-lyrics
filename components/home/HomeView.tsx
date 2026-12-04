'use client';

import Link from 'next/link';
import { songHref } from '@/lib/catalog';
import { JLPT_LEVELS } from '@/lib/jlpt';
import { familiarityOf, learnedCount } from '@/lib/progress/state';
import { recommend } from '@/lib/recommend';
import { reviewQueue } from '@/lib/srs';
import type { Song } from '@/lib/types';
import { GrammarChips, LyricText } from '../lyrics/LyricText';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { SongCard } from '../song/SongCard';
import { Legend, SongCover } from '../ui';

/** Sample song shown live in the hero, so the first thing a visitor can do is tap a word. */
const SAMPLE = { slug: 'kaerimichi', lines: [0, 4] };

export function HomeView() {
  const { settings, updateSettings, progress, ready } = useAppState();
  const catalog = useCatalog();
  // Share of each song's words the learner marked familiar: songs get easier as they learn.
  const known = Object.fromEntries(
    catalog.songs.map((s) => {
      const ids = catalog.getStats(s.slug).wordIds;
      return [s.slug, ids.length ? ids.filter((id) => familiarityOf(progress, id) === 2).length / ids.length : 0];
    }),
  );
  const rec = recommend(
    catalog.songs.map((s) => catalog.getStats(s.slug)),
    settings.level,
    known,
  );
  const sample = catalog.getSong(SAMPLE.slug) ?? catalog.songs[0];
  const last = (progress.lastSongSlug && catalog.getSong(progress.lastSongSlug)) || null;
  const queue = reviewQueue(progress, catalog);
  const toReview = queue.due.length + queue.fresh.length;

  return (
    <>
      <section className="band">
        <div className="wrap hero">
          <div>
            <h1>用喜歡的日文歌，一句一句讀懂日文</h1>
            <p className="lead">歌詞裡的每個單字和文法都依 JLPT N5～N1 標上顏色，點一下就看得到讀音、意思和用法。</p>
            <div className="lvpick" role="group" aria-label="我的程度">
              <span>我的程度</span>
              {JLPT_LEVELS.map((l) => (
                <button key={l} type="button" className="chip" aria-pressed={settings.level === l} onClick={() => updateSettings({ level: l })}>
                  {l}
                </button>
              ))}
            </div>
            <p className="note" style={{ marginTop: 12 }}>
              推薦歌曲和「只標高於我程度的字」會依照這個程度調整；你熟悉的單字越多，歌曲對你就越簡單。
            </p>
          </div>
          {sample && (
            <div className="booklet">
              <div>
                {SAMPLE.lines.map((i) =>
                  sample.lines[i] ? <LyricText key={i} line={sample.lines[i]} lineIndex={i} slug={sample.slug} /> : null,
                )}
                {sample.lines[SAMPLE.lines[1]] && (
                  <GrammarChips line={sample.lines[SAMPLE.lines[1]]} lineIndex={SAMPLE.lines[1]} slug={sample.slug} />
                )}
                <p className="note" style={{ marginTop: 10 }}>
                  試試看：點任何一個畫線的字。
                </p>
              </div>
              <div className="vt" lang="ja">
                {sample.title}
                <small>{sample.artist}</small>
              </div>
            </div>
          )}
        </div>
      </section>

      {ready && (last || toReview > 0) && (
        <section className="band" style={{ paddingTop: 0 }}>
          <div className="wrap today">
            {last && <ContinueCard song={last} done={learnedCount(progress, last.slug, last.lines.length)} />}
            {toReview > 0 && (
              <Link className="review-card" href="/review">
                <b>{toReview}</b>
                <span>個單字與文法等你複習</span>
                <span className="go">開始複習</span>
              </Link>
            )}
          </div>
        </section>
      )}

      <section className="band">
        <div className="wrap recs">
          <Shelf title="適合你目前的程度" note={`以 ${settings.level} 程度來說，這些歌的單字和文法大多讀得懂。`} slugs={rec.fit} />
          <Shelf title="稍微簡單一點" note="熟悉的單字多，適合建立信心或複習。" slugs={rec.easier} />
          <Shelf title="挑戰更高難度" note="會遇到較多新單字、口語或文語表達。" slugs={rec.harder} />
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2 style={{ fontSize: 22, marginBottom: 10 }}>顏色怎麼看</h2>
          <Legend />
          <p className="note" style={{ marginTop: 10 }}>
            實線是單字的 JLPT 等級，點線是文法範圍。歌曲難度綜合單字、文法和特殊表達（口語縮約、文語、當て字）計算，不等於單一 JLPT 等級。
          </p>
        </div>
      </section>
    </>
  );
}

function ContinueCard({ song, done }: { song: Song; done: number }) {
  return (
    <Link className="cont" href={songHref(song)}>
      <SongCover song={song} small />
      <div>
        <small>繼續學習</small>
        <div lang="ja" style={{ font: '700 19px/1.3 var(--font-lyric)' }}>
          {song.title}
        </div>
        <small>
          {done}/{song.lines.length} 句已學習
        </small>
        <div className="bar">
          <i style={{ width: `${(done / song.lines.length) * 100}%` }} />
        </div>
      </div>
      <span className="go">繼續</span>
    </Link>
  );
}

function Shelf({ title, note, slugs }: { title: string; note: string; slugs: string[] }) {
  const { getSong } = useCatalog();
  const list = slugs.map(getSong).filter((s): s is Song => !!s);
  return (
    <div className="rec">
      <h2>{title}</h2>
      <p>{note}</p>
      {list.length ? (
        <div className="shelf">
          {list.map((s) => (
            <SongCard key={s.slug} song={s} />
          ))}
        </div>
      ) : (
        <div className="empty">這個程度目前還沒有歌曲</div>
      )}
    </div>
  );
}

'use client';

import { JLPT_LEVELS, levelClass } from '@/lib/jlpt';
import { familiarityOf } from '@/lib/progress/state';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { WordList, WordListControls, useWordListControls } from './WordList';

/** One song's word book: each word once, with every line it appears on. */
export function SongVocab({ slug }: { slug: string }) {
  const controls = useWordListControls();
  const { getStats } = useCatalog();
  return (
    <section className="band" style={{ paddingTop: 0 }}>
      <div className="wrap">
        <WordListControls {...controls} withLyricOrder />
        <p className="note">同一個單字在歌中出現多次只列一筆，右側標出所有出現的句子。</p>
        <WordList ids={getStats(slug).wordIds} slug={slug} sort={controls.sort} filter={controls.filter} />
      </div>
    </section>
  );
}

/** Every word across the songs, with "seen" and "familiar" counted separately per level. */
export function VocabOverview() {
  const controls = useWordListControls();
  const { progress } = useAppState();
  const { words, allWordIds } = useCatalog();
  const ids = allWordIds();
  return (
    <section className="band">
      <div className="wrap">
        <h1 className="page-title">單字本</h1>
        <p className="mute" style={{ margin: '0 0 16px' }}>
          歌曲中出現的全部 {ids.length} 個單字。「接觸」是在歌詞中點開過；「熟悉」要自己在解說面板標記，兩者分開計算。
        </p>
        <div className="stats">
          {JLPT_LEVELS.map((lv) => {
            const group = ids.filter((id) => words[id].jlpt === lv);
            const seen = group.filter((id) => id in progress.seenWords).length;
            const known = group.filter((id) => familiarityOf(progress, id) === 2).length;
            const pct = (n: number) => (group.length ? `${(n / group.length) * 100}%` : '0%');
            return (
              <div key={lv} className={`stat ${levelClass(lv)}`}>
                <span className="badge">{lv}</span>
                <div className="meter" role="img" aria-label={`${lv}：已接觸 ${seen}、已熟悉 ${known}，共 ${group.length}`}>
                  <i className="seen" style={{ width: pct(seen) }} />
                  <i className="known" style={{ width: pct(known) }} />
                </div>
                <small>
                  已接觸 {seen}/{group.length} · 已熟悉 {known}
                </small>
              </div>
            );
          })}
        </div>
        <WordListControls {...controls} withLyricOrder={false} />
        <WordList ids={ids} sort={controls.sort === 'lyrics' ? 'level' : controls.sort} filter={controls.filter} />
      </div>
    </section>
  );
}

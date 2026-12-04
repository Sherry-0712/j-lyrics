'use client';

import { LyricsReader } from '../lyrics/LyricsReader';
import { useContent } from '../providers/ContentProvider';
import { StudyMode } from '../study/StudyMode';
import { SyncTool } from '../sync/SyncTool';
import { SongEditor } from '../upload/SongEditor';
import { SongVocab } from '../vocab/VocabViews';
import { SongHeader, type SongTab } from './SongHeader';

/**
 * One song in one view. Resolves the song from the catalog so the learner's synced
 * timings (and their own songs, which exist only in this browser) are included.
 */
export function SongScreen({ slug, view }: { slug: string; view: SongTab }) {
  const { catalog, ready } = useContent();
  const song = catalog.getSong(slug);
  if (!song) {
    return (
      <section className="band">
        <div className="wrap empty">{ready ? '找不到這首歌。它可能只存在另一個瀏覽器，或已被刪除。' : '載入中…'}</div>
      </section>
    );
  }
  return (
    <>
      <SongHeader song={song} tab={view} />
      {view === 'lyrics' && <LyricsReader song={song} />}
      {view === 'study' && <StudyMode song={song} />}
      {view === 'vocab' && <SongVocab slug={song.slug} />}
      {view === 'sync' && <SyncTool song={song} />}
      {view === 'edit' && song.source === 'user' && <SongEditor initial={song} />}
    </>
  );
}

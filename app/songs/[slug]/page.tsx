import { Suspense } from 'react';
import { SongScreen } from '@/components/song/SongScreen';
import { requireSong, songMetadata, songStaticParams, type SongParams } from './song-page';

export const dynamicParams = false;
export const generateStaticParams = songStaticParams;
export const generateMetadata = (props: SongParams) => songMetadata(props, '歌詞學習');

export default async function Page(props: SongParams) {
  const song = await requireSong(props);
  // Suspense: study mode reads ?line= from the URL, which static pages render on the client.
  return (
    <Suspense>
      <SongScreen slug={song.slug} view="lyrics" />
    </Suspense>
  );
}

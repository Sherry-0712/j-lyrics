import type { Metadata } from 'next';
import { SongsBrowser } from '@/components/songs/SongsBrowser';

export const metadata: Metadata = { title: '歌曲' };

export default function SongsPage() {
  return <SongsBrowser />;
}

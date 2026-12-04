import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { bundled, getBundledSong as getSong } from '@/lib/content';
import { lineSurface } from '@/lib/ruby';

/** Shared by the three song routes: static paths, the song or 404, and page metadata. */
export type SongParams = { params: Promise<{ slug: string }> };

export const songStaticParams = () => bundled.songs.map((s) => ({ slug: s.slug }));

export async function requireSong({ params }: SongParams) {
  const { slug } = await params;
  const song = getSong(slug);
  if (!song) notFound();
  return song;
}

export async function songMetadata(props: SongParams, suffix: string): Promise<Metadata> {
  const { slug } = await props.params;
  const song = getSong(slug);
  if (!song) return {};
  return {
    title: `${song.title}（${song.artist}）${suffix}`,
    description: `${song.title} 歌詞學日文：${lineSurface(song.lines[0].tokens)}… 附假名、繁體中文翻譯、JLPT 單字與文法解說。`,
  };
}

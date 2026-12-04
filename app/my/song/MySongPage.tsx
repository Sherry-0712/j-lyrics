'use client';

import { useSearchParams } from 'next/navigation';
import { SongScreen } from '@/components/song/SongScreen';
import type { SongTab } from '@/components/song/SongHeader';

const VIEWS: SongTab[] = ['lyrics', 'study', 'vocab', 'sync', 'edit'];

export function MySongPage() {
  const params = useSearchParams();
  const id = params.get('id') ?? '';
  const v = params.get('view') as SongTab | null;
  return <SongScreen slug={id} view={v && VIEWS.includes(v) ? v : 'lyrics'} />;
}

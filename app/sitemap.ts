import type { MetadataRoute } from 'next';
import { bundled } from '@/lib/content';

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE}/` },
    { url: `${BASE}/songs` },
    ...bundled.songs.map((s) => ({ url: `${BASE}/songs/${s.slug}` })),
  ];
}

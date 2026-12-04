import type { MetadataRoute } from 'next';

/** The site is not public yet: keep search engines out until lyric licensing is settled. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } };
}

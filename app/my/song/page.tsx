import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MySongPage } from './MySongPage';

export const metadata: Metadata = { title: '我的歌曲', robots: { index: false } };

/** The learner's own songs live only in their browser, so this page is resolved on the client. */
export default function Page() {
  return (
    <Suspense>
      <MySongPage />
    </Suspense>
  );
}

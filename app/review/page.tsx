import type { Metadata } from 'next';
import { ReviewView } from '@/components/review/ReviewView';

export const metadata: Metadata = { title: '複習' };

export default function Page() {
  return <ReviewView />;
}

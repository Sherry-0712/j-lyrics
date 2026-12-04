import type { Metadata } from 'next';
import { VocabOverview } from '@/components/vocab/VocabViews';

export const metadata: Metadata = { title: '單字本' };

export default function VocabPage() {
  return <VocabOverview />;
}

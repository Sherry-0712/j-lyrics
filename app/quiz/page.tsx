import type { Metadata } from 'next';
import { QuizView } from '@/components/review/QuizView';

export const metadata: Metadata = { title: '單字測驗' };

export default function Page() {
  return <QuizView />;
}

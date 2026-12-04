import type { Metadata } from 'next';
import { MeView } from '@/components/me/MeView';

export const metadata: Metadata = { title: '我的學習' };

export default function Page() {
  return <MeView />;
}

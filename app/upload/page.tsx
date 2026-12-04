import type { Metadata } from 'next';
import { UploadView } from '@/components/upload/UploadView';

export const metadata: Metadata = { title: '上傳歌詞' };

export default function Page() {
  return <UploadView />;
}

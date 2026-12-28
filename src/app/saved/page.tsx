import SavedCulturesView from '@/components/Saved/SavedCulturesView';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '찜한 행사',
  description: '이 브라우저에 찜해 둔 문화행사를 가까운 일정부터 확인하세요.',
  alternates: { canonical: '/saved' },
  // The page only shows what is stored on the visitor's own device.
  robots: { index: false, follow: true },
};

const SavedPage = () => <SavedCulturesView />;

export default SavedPage;

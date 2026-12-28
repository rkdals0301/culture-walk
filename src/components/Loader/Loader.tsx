'use client';

import { useI18n } from '@/i18n/useI18n';

interface LoaderProps {
  color?: string;
  size?: number;
  isFullscreen?: boolean; // 전체화면 여부
}

const Loader = ({ color = 'var(--color-brand-primary)', size = 42, isFullscreen = false }: LoaderProps) => {
  const { t } = useI18n();
  return (
    <div
      className={`flex size-full items-center justify-center ${
        isFullscreen ? 'fixed inset-0 z-50 bg-[var(--color-overlay)]' : ''
      }`}
    >
      <span
        role='status'
        aria-label={t('불러오는 중', 'Loading')}
        className='inline-block animate-spin rounded-full border-[3px]'
        style={{
          width: size,
          height: size,
          borderColor: color,
          borderRightColor: 'transparent',
        }}
      />
    </div>
  );
};

export default Loader;

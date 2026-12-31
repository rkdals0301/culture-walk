'use client';

import { useI18n } from '@/i18n/useI18n';

import { createPortal } from 'react-dom';

import { useLinkStatus } from 'next/link';

/**
 * Stands in for the event page while the server prepares it. Render inside the `<Link>`.
 * A route `loading.tsx` would do the same but answer 200 for events that do not exist.
 */
const DetailNavigationSkeleton = () => {
  const { pending } = useLinkStatus();
  const { t } = useI18n();
  if (!pending) return null;

  return createPortal(
    <div
      role='status'
      className='walk-page-skeleton'
      // Portal events bubble to the link that rendered this.
      onClick={event => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <span className='sr-only'>{t('행사 상세를 불러오는 중입니다.', 'Loading the event.')}</span>
      <div aria-hidden='true' className='mx-auto max-w-[480px]'>
        <div className='h-14' />
        <div className='walk-skeleton h-[clamp(13rem,92vw,24rem)]' />
        <div className='space-y-3 p-4'>
          <div className='walk-skeleton walk-bone h-6 w-24' />
          <div className='walk-skeleton walk-bone h-8 w-3/4' />
          <div className='walk-skeleton h-48 rounded-[var(--radius-panel)]' />
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DetailNavigationSkeleton;

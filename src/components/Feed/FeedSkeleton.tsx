'use client';

import { useI18n } from '@/i18n/useI18n';

import React from 'react';

interface FeedSkeletonProps {
  count?: number;
}

const FeedSkeleton = ({ count = 10 }: FeedSkeletonProps) => {
  const { t } = useI18n();
  return (
    <div className='poster-wall' aria-label={t('행사 정보를 불러오는 중입니다', 'Loading events')} aria-busy='true'>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index}>
          <div className='walk-skeleton aspect-[1/1.41] w-full rounded-[var(--radius-panel)]' />
          <div className='walk-skeleton walk-bone mt-2 h-[1.375rem] w-2/5' />
          <div className='walk-skeleton walk-bone mt-2 h-4 w-4/5' />
          <div className='walk-skeleton walk-bone mt-2 h-3 w-3/5' />
        </div>
      ))}
    </div>
  );
};

export default React.memo(FeedSkeleton);

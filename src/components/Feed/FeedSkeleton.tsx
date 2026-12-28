import React from 'react';

interface FeedSkeletonProps {
  count?: number;
}

const FeedSkeleton = ({ count = 10 }: FeedSkeletonProps) => (
  <div className='poster-wall' aria-label='행사 정보를 불러오는 중입니다' aria-busy='true'>
    {Array.from({ length: count }).map((_, index) => (
      <div key={index} className='relative animate-pulse'>
        <div className='aspect-[1/1.41] w-full bg-[var(--color-surface-chip)]' />
        <div className='mt-3 h-4 w-4/5 bg-[var(--color-surface-chip)]' />
        <div className='mt-2 h-3 w-3/5 bg-[var(--color-surface-chip)]' />
      </div>
    ))}
  </div>
);

export default React.memo(FeedSkeleton);

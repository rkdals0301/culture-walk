'use client';

import { useI18n } from '@/i18n/useI18n';

import clsx from 'clsx';
import { RotateCcw } from 'lucide-react';

export interface MapResultSummaryProps {
  visibleCount: number;
  totalCount: number;
  isClustered?: boolean;
  activeFilterLabels: string[];
  hasActiveFilters: boolean;
  isLoading: boolean;
  onReset: () => void;
  compact?: boolean;
}

const MapResultSummary = ({
  visibleCount,
  totalCount,
  isClustered = false,
  activeFilterLabels,
  hasActiveFilters,
  isLoading,
  onReset,
  compact = false,
}: MapResultSummaryProps) => {
  const { t } = useI18n();
  const contextLabel = activeFilterLabels.length > 0 ? activeFilterLabels.join(' · ') : t('전국 전체', 'All of Korea');

  return (
    <div className={clsx('explore-summary', compact ? 'mt-2' : 'mt-3.5')}>
      <div className='flex items-center justify-between gap-3'>
        <div className='min-w-0'>
          <strong
            aria-live='polite'
            aria-atomic='true'
            className='text-lg font-bold tracking-tight text-[var(--color-text-primary)]'
          >
            {isLoading
              ? t('지도 영역 확인 중...', 'Checking the map area...')
              : isClustered
                ? t(
                    `현재 영역 약 ${visibleCount.toLocaleString()}개`,
                    `About ${visibleCount.toLocaleString()} in this area`
                  )
                : t(`현재 영역 ${visibleCount.toLocaleString()}개`, `${visibleCount.toLocaleString()} in this area`)}
          </strong>
        </div>
        <span className='shrink-0 rounded-[var(--radius-control)] bg-[var(--color-surface-chip)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-secondary)]'>
          {isLoading
            ? t('확인 중', 'Checking')
            : t(`전체 조건 ${totalCount.toLocaleString()}개`, `${totalCount.toLocaleString()} in total`)}
        </span>
      </div>

      <div className='mt-2 flex min-h-8 items-center justify-between gap-2 border-t border-[var(--color-border-primary)] pt-2'>
        <p
          className='flex min-w-0 items-center gap-1.5 truncate text-xs font-medium text-[var(--color-text-secondary)]'
          aria-live='polite'
          aria-atomic='true'
        >
          <span className='size-1.5 shrink-0 bg-[var(--color-brand-primary)]' aria-hidden='true' />
          <span className='truncate'>
            {isLoading
              ? t('행사 정보를 확인하고 있습니다.', 'Checking events.')
              : isClustered
                ? t('전체 지역 목록을 보는 중입니다.', 'Listing events from every area.')
                : contextLabel}
          </span>
        </p>
        {hasActiveFilters && !isLoading && (
          <button
            type='button'
            onClick={onReset}
            className='inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 px-1.5 text-sm font-bold text-[var(--color-brand-primary)] transition-colors hover:bg-[var(--color-brand-subtle)] active:opacity-75'
          >
            <RotateCcw aria-hidden='true' className='size-3' strokeWidth={2} />
            {t('초기화', 'Reset')}
          </button>
        )}
      </div>
    </div>
  );
};

export default MapResultSummary;

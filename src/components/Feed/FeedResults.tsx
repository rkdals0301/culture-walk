'use client';

import { POSTER_NOTICE_ACTION, PosterNotice, PosterNoticeActions } from '@/components/Common/PosterNotice';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureListItem } from '@/types/culture';
import type { GeoPoint } from '@/utils/geo';

import type { RefObject } from 'react';

import FeedCultureCard from './FeedCultureCard';
import FeedSkeleton from './FeedSkeleton';

interface FeedResultsProps {
  totalCount: number;
  cultures: FormattedCultureListItem[];
  currentLocation?: GeoPoint | null;
  isInitialLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  error: unknown;
  isFiltered: boolean;
  hasNonSearchFilters: boolean;
  searchQuery: string;
  loadMoreSentinelRef: RefObject<HTMLDivElement | null>;
  onOpenCulture: (culture: FormattedCultureListItem) => void;
  onClearSearch: () => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onRetryLoadMore: () => Promise<unknown> | unknown;
}

const FeedResults = ({
  totalCount,
  cultures,
  currentLocation,
  isInitialLoading,
  isLoadingMore,
  hasMore,
  error,
  isFiltered,
  hasNonSearchFilters,
  searchQuery,
  loadMoreSentinelRef,
  onOpenCulture,
  onClearSearch,
  onResetFilters,
  onRetry,
  onRetryLoadMore,
}: FeedResultsProps) => {
  const { t } = useI18n();
  // Promote a real poster once, without changing the ordering of filtered results.
  const featured = !isFiltered && !isInitialLoading && cultures.length >= 4 &&
    cultures[0].mainImage && !cultures[0].mainImage.includes('/assets/images/logo') ? cultures[0] : null;
  return (
    <section
      className='explore-frame pb-10 pt-2 sm:pt-4 lg:pt-5'
      aria-labelledby='feed-results-title'
    >
      {featured && (
        <FeedCultureCard culture={featured} onOpenCulture={onOpenCulture} isAboveFold isLcpCandidate featured />
      )}
      <h2 id='feed-results-title' className='walk-section-title'>
        {isFiltered ? t('검색 결과', 'Results') : t('문화행사 둘러보기', 'Explore events')}
        <span aria-live='polite' aria-atomic='true'>{!isInitialLoading && !Boolean(error) && totalCount.toLocaleString()}</span>
      </h2>

      {isInitialLoading && <FeedSkeleton count={20} />}

      {!isInitialLoading && Boolean(error) && cultures.length === 0 && (
        <div role='alert'>
          <PosterNotice
            title={t('행사 정보를 불러오지 못했습니다', 'We could not load the events')}
          >
            <p>{t('네트워크 상태를 확인하고 다시 시도해 주세요.', 'Check your connection and try again.')}</p>
            <PosterNoticeActions>
              <button type='button' onClick={onRetry} className={POSTER_NOTICE_ACTION}>
                {t('다시 시도', 'Try again')}
              </button>
            </PosterNoticeActions>
          </PosterNotice>
        </div>
      )}

      {!isInitialLoading && !Boolean(error) && cultures.length === 0 && (
        <PosterNotice
          title={
            searchQuery
              ? t(`“${searchQuery}” 검색 결과가 없습니다`, `No results for “${searchQuery}”`)
              : t('조건에 맞는 행사가 없습니다', 'No events match')
          }
        >
          <p>
            {searchQuery
              ? t(
                  '검색어를 줄이거나 날짜, 지역, 종류를 넓혀 다시 찾아보세요.',
                  'Try fewer words, or widen the date, area or type.'
                )
              : t(
                  '날짜, 지역, 종류 가운데 하나를 넓히면 행사가 나타날 수 있어요.',
                  'Widen the date, area or type to see more events.'
                )}
          </p>
          {isFiltered && (
            <PosterNoticeActions>
              {searchQuery && (
                <button type='button' onClick={onClearSearch} className={POSTER_NOTICE_ACTION}>
                  {t('검색어만 지우기', 'Clear search')}
                </button>
              )}
              {(!searchQuery || hasNonSearchFilters) && (
                <button type='button' onClick={onResetFilters} className={POSTER_NOTICE_ACTION}>
                  {t('모든 필터 초기화', 'Reset all filters')}
                </button>
              )}
            </PosterNoticeActions>
          )}
        </PosterNotice>
      )}

      {!isInitialLoading && cultures.length > 0 && (
        <div className='feed-results-enter poster-wall'>
          {cultures.map((culture, index) => featured && index === 0 ? null : (
            <FeedCultureCard
              key={culture.id}
              culture={culture}
              currentLocation={currentLocation}
              onOpenCulture={onOpenCulture}
              isAboveFold={index < 2}
              isLcpCandidate={index === 0}
            />
          ))}
        </div>
      )}

      {cultures.length > 0 && Boolean(error) && (
        <div className='mt-8 flex flex-col items-center gap-2 text-center' role='alert'>
          <p className='text-sm font-semibold text-[var(--color-text-secondary)]'>
            {t('더 많은 행사를 불러오지 못했습니다.', 'We could not load more events.')}
          </p>
          <button
            type='button'
            onClick={() => void onRetryLoadMore()}
            className='inline-flex min-h-11 items-center border-2 border-current px-4 text-sm font-bold hover:bg-[var(--color-surface-chip)]'
          >
            {t('다시 불러오기', 'Reload')}
          </button>
        </div>
      )}

      {cultures.length > 0 && hasMore && !Boolean(error) && (
        <div ref={loadMoreSentinelRef} className='mt-8 min-h-10' aria-hidden='true'>
          {isLoadingMore && <FeedSkeleton count={20} />}
        </div>
      )}
    </section>
  );
};

export default FeedResults;

import { POSTER_NOTICE_ACTION, PosterNotice, PosterNoticeActions } from '@/components/Common/PosterNotice';
import type { FormattedCultureListItem } from '@/types/culture';
import type { GeoPoint } from '@/utils/geo';

import type { RefObject } from 'react';

import FeedCultureCard from './FeedCultureCard';
import FeedSkeleton from './FeedSkeleton';

interface FeedResultsProps {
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
}: FeedResultsProps) => (
  <section
    className='mx-auto max-w-[90rem] px-4 pb-10 pt-3 sm:px-6 lg:px-8 lg:pt-5'
    aria-labelledby='feed-results-title'
  >
    <h2 id='feed-results-title' className='sr-only'>
      행사 목록
    </h2>

    {isInitialLoading && <FeedSkeleton count={20} />}

    {!isInitialLoading && Boolean(error) && cultures.length === 0 && (
      <div role='alert'>
        <PosterNotice lettering={'잠시\n끊김'} title='행사 정보를 불러오지 못했습니다'>
          <p>네트워크 상태를 확인하고 다시 시도해 주세요.</p>
          <PosterNoticeActions>
            <button type='button' onClick={onRetry} className={POSTER_NOTICE_ACTION}>
              다시 시도
            </button>
          </PosterNoticeActions>
        </PosterNotice>
      </div>
    )}

    {!isInitialLoading && !Boolean(error) && cultures.length === 0 && (
      <PosterNotice
        lettering={'여긴\n빈 벽'}
        title={searchQuery ? '“' + searchQuery + '” 검색 결과가 없습니다' : '조건에 맞는 행사가 없습니다'}
      >
        <p>
          {searchQuery
            ? '검색어를 줄이거나 날짜, 지역, 종류를 넓혀 다시 찾아보세요.'
            : '날짜, 지역, 종류 가운데 하나를 넓히면 행사가 나타날 수 있어요.'}
        </p>
        {isFiltered && (
          <PosterNoticeActions>
            {searchQuery && (
              <button type='button' onClick={onClearSearch} className={POSTER_NOTICE_ACTION}>
                검색어만 지우기
              </button>
            )}
            {(!searchQuery || hasNonSearchFilters) && (
              <button type='button' onClick={onResetFilters} className={POSTER_NOTICE_ACTION}>
                모든 필터 초기화
              </button>
            )}
          </PosterNoticeActions>
        )}
      </PosterNotice>
    )}

    {!isInitialLoading && cultures.length > 0 && (
      <div className='feed-results-enter poster-wall'>
        {cultures.map((culture, index) => (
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
        <p className='text-sm font-semibold text-[var(--color-text-secondary)]'>더 많은 행사를 불러오지 못했습니다.</p>
        <button
          type='button'
          onClick={() => void onRetryLoadMore()}
          className='inline-flex min-h-11 items-center border-2 border-current px-4 text-sm font-bold hover:bg-[var(--color-surface-chip)]'
        >
          다시 불러오기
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

export default FeedResults;

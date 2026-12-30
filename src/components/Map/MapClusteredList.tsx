'use client';

import CultureList from '@/components/Header/CultureList';
import CultureListLoading from '@/components/Header/CultureListLoading';
import { useExploreContext } from '@/context/ExploreContext';
import { useCultureFeed } from '@/hooks/useCultureFeed';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureListItem } from '@/types/culture';
import { getEffectiveMapSortMode } from '@/utils/exploreState';

interface MapClusteredListProps {
  onItemClick: (culture: FormattedCultureListItem) => void;
}

/**
 * A zoomed-out map only has counts per area. The list still has to work there,
 * so it shows every event that matches the conditions, page by page.
 */
const MapClusteredList = ({ onItemClick }: MapClusteredListProps) => {
  const { t } = useI18n();
  const { searchQuery, mapCategory, mapRegion, mapFreeOnly, mapPeriod, mapSortMode, currentLocation } =
    useExploreContext();
  const { cultures, isInitialLoading, error, loadMore, retry, retryLoadMore } = useCultureFeed({
    searchQuery,
    category: mapCategory,
    region: mapRegion,
    freeOnly: mapFreeOnly,
    period: mapPeriod,
    sortMode: getEffectiveMapSortMode(mapSortMode, Boolean(currentLocation)),
    currentLocation,
  });

  if (isInitialLoading) return <CultureListLoading />;

  const retryButton = (onClick: () => void) => (
    <button
      type='button'
      onClick={onClick}
      className='inline-flex min-h-11 items-center bg-[var(--color-brand-primary)] px-4 text-sm font-semibold text-[var(--color-brand-on-primary)]'
    >
      {t('다시 불러오기', 'Reload')}
    </button>
  );

  if (cultures.length === 0) {
    return (
      <div className='flex h-full flex-col items-center justify-center gap-3 px-6 text-center'>
        <p className='text-base font-semibold'>
          {error
            ? t('행사 데이터를 불러오지 못했습니다.', 'We could not load the events.')
            : t('조건에 맞는 행사가 없습니다.', 'No events match.')}
        </p>
        {error && retryButton(retry)}
      </div>
    );
  }

  return (
    <div className='flex h-full min-h-0 flex-col'>
      <p className='shrink-0 px-3 py-2 text-xs font-medium text-[var(--color-text-secondary)]'>
        {t(
          '전체 지역의 행사입니다. 지도를 확대하면 그 지역만 모아 봅니다.',
          'Events from every area. Zoom in on the map to see one area only.'
        )}
      </p>
      <div className='min-h-0 flex-1'>
        <CultureList
          cultures={cultures}
          currentLocation={currentLocation}
          onItemClick={onItemClick}
          onEndReached={() => void loadMore()}
        />
      </div>
      {error && (
        <div role='alert' className='flex shrink-0 justify-center p-2'>
          {retryButton(() => void retryLoadMore())}
        </div>
      )}
    </div>
  );
};

export default MapClusteredList;

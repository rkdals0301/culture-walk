'use client';

import { SortControl } from '@/components/Common/FilterControls';
import BottomTabs from '@/components/Navigation/BottomTabs';
import { useExploreContext } from '@/context/ExploreContext';
import { useCultureFeed } from '@/hooks/useCultureFeed';
import { useExploreLocationControls } from '@/hooks/useExploreLocationControls';
import { useFeedViewportBehavior } from '@/hooks/useFeedViewportBehavior';
import { formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import type { CultureFeedPage, FormattedCultureListItem } from '@/types/culture';
import { CultureCategoryKey } from '@/utils/cultureCategory';
import type { CulturePeriodKey } from '@/utils/culturePeriod';
import { pickFeaturedCulture } from '@/utils/featuredCulture';

import React, { useCallback, useMemo, useTransition } from 'react';

import FeedFilterRail from './FeedFilterRail';
import FeedHeader from './FeedHeader';
import FeedResults from './FeedResults';
import ScrollToTopButton from './ScrollToTopButton';

interface FeedViewProps {
  initialData?: CultureFeedPage;
  initialDataFilterKey?: string;
}

const FeedView = ({ initialData, initialDataFilterKey }: FeedViewProps) => {
  const {
    searchQuery,
    setSearchQuery,
    mapCategory,
    setMapCategory,
    mapRegion,
    setMapRegion,
    mapFreeOnly,
    setMapFreeOnly,
    mapPeriod,
    setMapPeriod,
    mapSortMode,
    currentLocation,
    resetMapFilters,
  } = useExploreContext();
  const { changeSortMode, isLocating, toggleLocation } = useExploreLocationControls();
  const {
    cultures,
    totalCount,
    regionOptions,
    hasMore,
    isInitialLoading,
    isLoadingMore,
    error,
    loadMore,
    retry,
    retryLoadMore,
  } = useCultureFeed({
    searchQuery,
    category: mapCategory,
    region: mapRegion,
    freeOnly: mapFreeOnly,
    period: mapPeriod,
    sortMode: mapSortMode,
    currentLocation,
    initialData,
    initialDataFilterKey,
  });
  const [, startTransition] = useTransition();
  const {
    feedContentRef,
    loadMoreSentinelRef,
    showScrollTop,
    handleScroll,
    handleScrollToTop,
    rememberScrollPosition,
  } = useFeedViewportBehavior({
    cultureCount: cultures.length,
    hasMore,
    isInitialLoading,
    error,
    loadMore,
  });

  const handleSelectCategory = useCallback(
    (category: CultureCategoryKey) => {
      startTransition(() => {
        setMapCategory(category);
      });
    },
    [setMapCategory]
  );

  const handleSelectRegion = useCallback(
    (region: string) => {
      startTransition(() => {
        setMapRegion(region);
      });
    },
    [setMapRegion]
  );

  const handleSelectPeriod = useCallback(
    (period: CulturePeriodKey) => {
      startTransition(() => {
        setMapPeriod(period);
      });
    },
    [setMapPeriod]
  );

  const handleToggleFreeOnly = useCallback(() => {
    startTransition(() => {
      setMapFreeOnly(!mapFreeOnly);
    });
  }, [mapFreeOnly, setMapFreeOnly]);

  const handleOpenCulture = useCallback(
    (_culture: FormattedCultureListItem) => rememberScrollPosition(),
    [rememberScrollPosition]
  );

  const isFiltered =
    mapCategory !== 'all' ||
    mapRegion !== 'all' ||
    mapFreeOnly ||
    mapPeriod !== 'all' ||
    mapSortMode !== 'date' ||
    Boolean(searchQuery) ||
    Boolean(currentLocation);
  const hasNonSearchFilters =
    mapCategory !== 'all' ||
    mapRegion !== 'all' ||
    mapFreeOnly ||
    mapPeriod !== 'all' ||
    mapSortMode !== 'date' ||
    Boolean(currentLocation);
  const handleClearSearch = useCallback(() => setSearchQuery(''), [setSearchQuery]);

  const handleShowAll = useCallback(() => {
    startTransition(() => {
      setMapCategory('all');
      setMapPeriod('all');
      setMapFreeOnly(false);
    });
  }, [setMapCategory, setMapFreeOnly, setMapPeriod]);

  // Only the unfiltered, date-ordered list gets a pick, so it never competes with what was asked for.
  const showsPick =
    mapCategory === 'all' &&
    mapRegion === 'all' &&
    !mapFreeOnly &&
    mapPeriod === 'all' &&
    mapSortMode === 'date' &&
    !searchQuery;
  const featured = useMemo(
    () => (showsPick ? pickFeaturedCulture(cultures.slice(0, 20), currentLocation) : null),
    [cultures, currentLocation, showsPick]
  );

  const { locale, t } = useI18n();
  // Conditions set inside a picker get a one-tap way out. The chips already show the rest.
  const appliedFilters = [
    mapRegion !== 'all' && {
      key: 'region',
      label: formatRegionName(mapRegion, locale),
      onRemove: () => handleSelectRegion('all'),
    },
    mapPeriod === 'month' && {
      key: 'period',
      label: t('이번 달', 'This month'),
      onRemove: () => handleSelectPeriod('all'),
    },
  ].filter(filter => !!filter);

  return (
    <div className='relative flex h-full min-h-0 flex-col bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]'>
      <div ref={feedContentRef} id='feed-content' onScroll={handleScroll} className='min-h-0 flex-1 overflow-y-auto'>
        <FeedHeader
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onClearSearch={handleClearSearch}
          selectedCategory={mapCategory}
          onSelectCategory={handleSelectCategory}
          selectedRegion={mapRegion}
          onSelectRegion={handleSelectRegion}
          regionOptions={regionOptions}
          period={mapPeriod}
          onSelectPeriod={handleSelectPeriod}
        />

        <FeedFilterRail
          category={mapCategory}
          onSelectCategory={handleSelectCategory}
          onShowAll={handleShowAll}
          isFreeOnly={mapFreeOnly}
          onToggleFreeOnly={handleToggleFreeOnly}
          currentLocation={currentLocation}
          onToggleLocation={toggleLocation}
          isLocating={isLocating}
          onResetFilters={resetMapFilters}
          isFiltered={isFiltered}
          period={mapPeriod}
          onSelectPeriod={handleSelectPeriod}
        />

        <FeedResults
          appliedFilters={appliedFilters}
          sortControl={
            <SortControl
              mode={mapSortMode}
              hasLocation={Boolean(currentLocation)}
              isLocating={isLocating}
              onChange={changeSortMode}
            />
          }
          totalCount={totalCount}
          cultures={cultures}
          featured={featured}
          currentLocation={currentLocation}
          isInitialLoading={isInitialLoading}
          isLoadingMore={isLoadingMore}
          hasMore={hasMore}
          error={error}
          isFiltered={isFiltered}
          hasNonSearchFilters={hasNonSearchFilters}
          searchQuery={searchQuery}
          loadMoreSentinelRef={loadMoreSentinelRef}
          onOpenCulture={handleOpenCulture}
          onClearSearch={handleClearSearch}
          onResetFilters={resetMapFilters}
          onRetry={retry}
          onRetryLoadMore={retryLoadMore}
        />
      </div>

      <div className='pointer-events-none absolute inset-x-0 bottom-0 z-40'>
        <ScrollToTopButton
          visible={showScrollTop}
          onClick={handleScrollToTop}
          className='absolute bottom-full right-4 mb-1 rounded-full sm:right-6 lg:bottom-6 lg:mb-0'
        />
        <BottomTabs active='feed' />
      </div>
    </div>
  );
};

export default FeedView;

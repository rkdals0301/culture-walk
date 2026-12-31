'use client';

import MapMobileDashboard from '@/components/Map/MapMobileDashboard';
import type { MapDashboardViewModel } from '@/components/Map/mapDashboardModel';
import { useMapDashboardController } from '@/hooks/useMapDashboardController';
import { useI18n } from '@/i18n/useI18n';
import { FormattedCultureListItem } from '@/types/culture';

import { useSyncExternalStore } from 'react';

import dynamic from 'next/dynamic';

const MapDesktopDashboard = dynamic(() => import('@/components/Map/MapDesktopDashboard'));
const DESKTOP_MAP_QUERY = '(min-width: 768px)';
const getIsDesktopMap = () => window.matchMedia(DESKTOP_MAP_QUERY).matches;
const getServerIsDesktopMap = () => false;
const subscribeToDesktopMap = (onChange: () => void) => {
  const media = window.matchMedia(DESKTOP_MAP_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

interface MapDashboardProps {
  listRequest?: number;
  visibleCultures: FormattedCultureListItem[];
  isClustered: boolean;
  totalCount: number;
  viewportCount: number;
  regionOptions: string[];
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  mapUnavailable: boolean;
  focusedId: number | null;
}

const MapDashboard = ({
  listRequest = 0,
  visibleCultures: viewportCultures,
  isClustered,
  totalCount,
  viewportCount,
  regionOptions,
  isLoading,
  error,
  onRetry,
  mapUnavailable,
  focusedId,
}: MapDashboardProps) => {
  const { t } = useI18n();
  const isDesktopMap = useSyncExternalStore(subscribeToDesktopMap, getIsDesktopMap, getServerIsDesktopMap);
  const {
    activeFilterLabels,
    currentLocation,
    filterMotionKey,
    handleCategoryChange,
    handleFreeOnlyChange,
    handleLocationToggle,
    handleOpenCulture,
    handleFocusCultureHandled,
    handlePeriodChange,
    handleRegionChange,
    handleSortChange,
    hasActiveFilters,
    focusCultureId,
    isDesktopPanelCollapsed,
    isDetailRoute,
    isFilterPending,
    isLocating,
    isMobileFiltersOpen,
    isMobileSheetVisible,
    searchQuery,
    mapCategory,
    mapRegion,
    mapFreeOnly,
    mapPeriod,
    mapSortMode,
    mapListScrollTop,
    setSearchQuery,
    resetMapFilters,
    setMapListScrollTop,
    selectedCultureId,
    setIsDesktopPanelCollapsed,
    setIsMobileFiltersOpen,
    setIsMobileSheetVisible,
    visibleCultures,
  } = useMapDashboardController({ listRequest, viewportCultures, isClustered });

  const model: MapDashboardViewModel = {
    filters: {
      activeFilterLabels,
      category: mapCategory,
      currentLocation,
      filterMotionKey,
      freeOnly: mapFreeOnly,
      hasActiveFilters,
      isFilterPending,
      isLocating,
      period: mapPeriod,
      region: mapRegion,
      regionOptions,
      searchQuery,
      sortMode: mapSortMode,
    },
    list: {
      cultures: visibleCultures,
      error,
      focusCultureId,
      isClustered,
      isLoading,
      scrollTop: mapListScrollTop,
      selectedCultureId,
      totalCount,
      viewportCount,
    },
    actions: {
      onCategoryChange: handleCategoryChange,
      onFocusCultureHandled: handleFocusCultureHandled,
      onFreeOnlyChange: handleFreeOnlyChange,
      onLocationToggle: handleLocationToggle,
      onOpenCulture: handleOpenCulture,
      onPeriodChange: handlePeriodChange,
      onRegionChange: handleRegionChange,
      onResetFilters: resetMapFilters,
      onRetry,
      onScrollPositionChange: setMapListScrollTop,
      onSearchChange: setSearchQuery,
      onSortChange: handleSortChange,
    },
  };

  return (
    <div
      id='culture-list'
      role='region'
      aria-label={t('문화행사 목록', 'Event list')}
      tabIndex={-1}
      className='pointer-events-none absolute inset-0 scroll-mt-24 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'
    >
      {!isDetailRoute && <h1 className='sr-only'>{t('전국 문화행사 지도', 'Map of events in Korea')}</h1>}

      {!isDetailRoute && isDesktopMap && (
        <MapDesktopDashboard
          model={model}
          isDesktopPanelCollapsed={isDesktopPanelCollapsed}
          setIsDesktopPanelCollapsed={setIsDesktopPanelCollapsed}
        />
      )}
      {!isDetailRoute && !isDesktopMap && (
        <MapMobileDashboard
          model={model}
          isMobileFiltersOpen={isMobileFiltersOpen}
          isMobileSheetVisible={isMobileSheetVisible}
          setIsMobileFiltersOpen={setIsMobileFiltersOpen}
          setIsMobileSheetVisible={setIsMobileSheetVisible}
          mapUnavailable={mapUnavailable}
          focusedId={focusedId}
        />
      )}
    </div>
  );
};

export default MapDashboard;

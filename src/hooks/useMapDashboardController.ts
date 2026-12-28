import { useExploreContext } from '@/context/ExploreContext';
import { useExploreLocationControls } from '@/hooks/useExploreLocationControls';
import type { FormattedCultureListItem } from '@/types/culture';
import { CULTURE_CATEGORY_OPTIONS, type CultureCategoryKey } from '@/utils/cultureCategory';
import { CULTURE_PERIOD_OPTIONS, type CulturePeriodKey } from '@/utils/culturePeriod';
import { getEffectiveMapSortMode } from '@/utils/exploreState';
import {
  getMapCamera,
  getMapListScrollTop,
  setMapCamera,
  setMapListScrollTop,
  shouldHideMapCameraInUrl,
} from '@/utils/exploreNavigationMemory';
import { sortCulturesByDistance } from '@/utils/cultureSort';
import { createMapExploreUrl, getMapDetailId } from '@/utils/mapRoute';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';

import { usePathname, useRouter } from 'next/navigation';

import { useMapExploreUrlSync } from './useMapExploreUrlSync';
import { useMapPanelLayout } from './useMapPanelLayout';

interface UseMapDashboardControllerOptions {
  listRequest: number;
  viewportCultures: FormattedCultureListItem[];
}

export const useMapDashboardController = ({
  listRequest,
  viewportCultures,
}: UseMapDashboardControllerOptions) => {
  const router = useRouter();
  const pathname = usePathname();
  const {
    searchQuery,
    mapCategory,
    mapRegion,
    mapFreeOnly,
    mapPeriod,
    mapSortMode,
    setSearchQuery,
    setMapCategory,
    setMapRegion,
    setMapFreeOnly,
    setMapPeriod,
    resetMapFilters,
    currentLocation,
    setMapSortMode,
  } = useExploreContext();
  const { changeSortMode: handleSortChange, isLocating, toggleLocation: handleLocationToggle } = useExploreLocationControls();
  const [isDesktopPanelCollapsed, setIsDesktopPanelCollapsed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('list') === 'open') {
      setIsDesktopPanelCollapsed(false);
    }
  }, []);
  const [isMobileSheetVisible, setIsMobileSheetVisible] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [focusCultureId, setFocusCultureId] = useState<number | null>(null);
  const [restoredSelectedCultureId, setRestoredSelectedCultureId] = useState<number | null>(null);
  const [isFilterPending, startFilterTransition] = useTransition();
  const routeCultureId = getMapDetailId(pathname);
  const isDetailRoute = routeCultureId !== null;
  const selectedCultureId = routeCultureId ?? restoredSelectedCultureId;

  const visibleCultures = useMemo(() => {
    if (mapSortMode !== 'distance' || !currentLocation) {
      return viewportCultures;
    }

    return sortCulturesByDistance(viewportCultures, currentLocation);
  }, [currentLocation, mapSortMode, viewportCultures]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    mapCategory !== 'all' ||
    mapRegion !== 'all' ||
    mapFreeOnly ||
    mapPeriod !== 'all';
  const activeFilterLabels = useMemo(() => {
    const labels: string[] = [];
    const normalizedSearchQuery = searchQuery.trim();
    const categoryLabel = CULTURE_CATEGORY_OPTIONS.find(option => option.key === mapCategory)?.label;

    if (normalizedSearchQuery) labels.push(`“${normalizedSearchQuery}”`);
    if (categoryLabel && mapCategory !== 'all') labels.push(categoryLabel);
    if (mapRegion !== 'all') labels.push(mapRegion);
    if (mapPeriod !== 'all') {
      labels.push(CULTURE_PERIOD_OPTIONS.find(option => option.key === mapPeriod)?.label ?? mapPeriod);
    }
    if (mapFreeOnly) labels.push('무료');
    return labels;
  }, [mapCategory, mapFreeOnly, mapPeriod, mapRegion, searchQuery]);

  const filterMotionKey = useMapExploreUrlSync({
    currentLocation,
    focusCultureId,
    isMobileSheetVisible,
    mapCategory,
    mapFreeOnly,
    mapPeriod,
    mapRegion,
    mapSortMode,
    restoredSelectedCultureId,
    searchQuery,
    setFocusCultureId,
    setIsMobileSheetVisible,
    setMapCategory,
    setMapFreeOnly,
    setMapPeriod,
    setMapRegion,
    setMapSortMode,
    setRestoredSelectedCultureId,
    setSearchQuery,
  });

  useMapPanelLayout(isDesktopPanelCollapsed, isDetailRoute);

  const handleCategoryChange = (nextCategory: CultureCategoryKey) => {
    startFilterTransition(() => setMapCategory(nextCategory));
  };

  const handleFreeOnlyChange = (nextFreeOnly: boolean) => {
    startFilterTransition(() => setMapFreeOnly(nextFreeOnly));
  };

  const handlePeriodChange = (nextPeriod: CulturePeriodKey) => {
    startFilterTransition(() => setMapPeriod(nextPeriod));
  };

  const handleRegionChange = (nextRegion: string) => {
    startFilterTransition(() => setMapRegion(nextRegion));
  };

  const handleOpenCulture = (culture: FormattedCultureListItem) => {
    const detailUrl = createMapExploreUrl(`/map/${culture.id}`, {
      searchQuery,
      mapCategory,
      mapRegion,
      mapFreeOnly,
      mapPeriod,
      sortMode: getEffectiveMapSortMode(mapSortMode, Boolean(currentLocation)),
      mapListScrollTop: getMapListScrollTop(),
      listOpen: false,
      mapCamera: currentLocation || shouldHideMapCameraInUrl() ? null : getMapCamera(),
    });

    if (isDetailRoute) {
      router.replace(detailUrl);
      return;
    }
    router.push(detailUrl);
  };

  useEffect(() => {
    if (isDetailRoute || pathname !== '/map' || focusCultureId === null) return;
    setIsMobileSheetVisible(true);
  }, [focusCultureId, isDetailRoute, pathname]);

  const handleFocusCultureHandled = useCallback(() => {
    setFocusCultureId(null);
  }, []);

  useEffect(() => {
    if (isDetailRoute) setIsMobileSheetVisible(false);
  }, [isDetailRoute]);

  useEffect(() => {
    if (!isMobileSheetVisible || isDetailRoute) setIsMobileFiltersOpen(false);
  }, [isDetailRoute, isMobileSheetVisible]);

  useEffect(() => {
    if (listRequest === 0) return;
    setIsDesktopPanelCollapsed(false);
    setIsMobileSheetVisible(true);
    document.getElementById('culture-list')?.focus();
  }, [listRequest]);

  return {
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
    mapCategory,
    mapFreeOnly,
    mapPeriod,
    mapListScrollTop: getMapListScrollTop(),
    mapRegion,
    mapSortMode,
    resetMapFilters,
    searchQuery,
    selectedCultureId,
    setIsDesktopPanelCollapsed,
    setIsMobileFiltersOpen,
    setIsMobileSheetVisible,
    setMapListScrollTop,
    setSearchQuery,
    visibleCultures,
  };
};

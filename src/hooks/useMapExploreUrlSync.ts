import { stripLocale } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';
import type { CultureCategoryKey } from '@/utils/cultureCategory';
import type { CulturePeriodKey } from '@/utils/culturePeriod';
import {
  type MapSortMode,
  getEffectiveMapSortMode,
  getMapFilterSignature,
  parseMapExploreStateFromSearch,
  serializeMapExploreStateToSearch,
} from '@/utils/exploreState';
import {
  getMapCamera,
  getMapListScrollTop,
  setMapCamera,
  setMapListScrollTop,
  shouldHideMapCameraInUrl,
} from '@/utils/exploreNavigationMemory';

import { useEffect, useRef } from 'react';

import { usePathname, useRouter } from 'next/navigation';

interface UseMapExploreUrlSyncOptions {
  currentLocation: { lat: number; lng: number } | null;
  focusCultureId: number | null;
  isMobileSheetVisible: boolean;
  mapCategory: CultureCategoryKey;
  mapFreeOnly: boolean;
  mapPeriod: CulturePeriodKey;
  mapRegion: string;
  mapSortMode: MapSortMode;
  restoredSelectedCultureId: number | null;
  searchQuery: string;
  setFocusCultureId: (id: number | null) => void;
  setIsMobileSheetVisible: (isVisible: boolean) => void;
  setMapCategory: (category: CultureCategoryKey) => void;
  setMapFreeOnly: (freeOnly: boolean) => void;
  setMapPeriod: (period: CulturePeriodKey) => void;
  setMapRegion: (region: string) => void;
  setMapSortMode: (mode: MapSortMode) => void;
  setRestoredSelectedCultureId: (id: number | null) => void;
  setSearchQuery: (query: string) => void;
}

export const useMapExploreUrlSync = ({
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
}: UseMapExploreUrlSyncOptions) => {
  const { href } = useI18n();
  const pathname = stripLocale(usePathname());
  const router = useRouter();
  const routeRestorePendingRef = useRef(false);
  const previousFilterSignatureRef = useRef('');
  const mapFilterSignature = getMapFilterSignature({
    searchQuery,
    mapCategory,
    mapRegion,
    mapFreeOnly,
    mapPeriod,
    sortMode: mapSortMode,
  });

  useEffect(() => {
    if (pathname !== '/map' || typeof window === 'undefined') return;

    const restoredState = parseMapExploreStateFromSearch(window.location.search);
    routeRestorePendingRef.current = true;

    setSearchQuery(restoredState?.searchQuery ?? '');
    setMapCategory(restoredState?.mapCategory ?? 'all');
    setMapRegion(restoredState?.mapRegion ?? 'all');
    setMapFreeOnly(restoredState?.mapFreeOnly ?? false);
    setMapPeriod(restoredState?.mapPeriod ?? 'all');
    setMapSortMode(restoredState?.sortMode ?? 'date');
    setMapListScrollTop(restoredState?.mapListScrollTop ?? 0);
    setIsMobileSheetVisible(restoredState?.listOpen ?? false);
    setMapCamera(restoredState?.mapCamera ?? null);
    setFocusCultureId(restoredState?.focusCultureId ?? null);
    setRestoredSelectedCultureId(restoredState?.selectedCultureId ?? null);
  }, [
    pathname,
    setFocusCultureId,
    setIsMobileSheetVisible,
    setMapCategory,
    setMapFreeOnly,
    setMapPeriod,
    setMapRegion,
    setMapSortMode,
    setRestoredSelectedCultureId,
    setSearchQuery,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined' || !pathname?.startsWith('/map/') || !shouldHideMapCameraInUrl()) return;

    const params = new URLSearchParams(window.location.search);
    const hasCamera = ['lat', 'lng', 'level'].some(key => params.has(key));
    if (!hasCamera) return;

    params.delete('lat');
    params.delete('lng');
    params.delete('level');
    const query = params.toString();
    router.replace(href(`${pathname}${query ? `?${query}` : ''}`), { scroll: false });
  }, [currentLocation, href, pathname, router]);

  useEffect(() => {
    if (pathname !== '/map' || typeof window === 'undefined') return;

    if (routeRestorePendingRef.current) {
      routeRestorePendingRef.current = false;
      return;
    }

    const serializedSearch = serializeMapExploreStateToSearch({
      searchQuery,
      mapCategory,
      mapRegion,
      mapFreeOnly,
      mapPeriod,
      sortMode: getEffectiveMapSortMode(mapSortMode, Boolean(currentLocation)),
      mapListScrollTop: getMapListScrollTop(),
      listOpen: isMobileSheetVisible,
      mapCamera: currentLocation || shouldHideMapCameraInUrl() ? null : getMapCamera(),
      focusCultureId,
      selectedCultureId: restoredSelectedCultureId,
    });
    const nextSearch = serializedSearch ? `?${serializedSearch}` : '';
    if (window.location.search !== nextSearch) {
      router.replace(href(`/map${nextSearch}`), { scroll: false });
    }
  }, [
    currentLocation,
    focusCultureId,
    href,
    isMobileSheetVisible,
    mapCategory,
    mapFreeOnly,
    mapPeriod,
    mapRegion,
    mapSortMode,
    pathname,
    restoredSelectedCultureId,
    router,
    searchQuery,
  ]);

  useEffect(() => {
    if (previousFilterSignatureRef.current === '') {
      previousFilterSignatureRef.current = mapFilterSignature;
      return;
    }

    if (previousFilterSignatureRef.current !== mapFilterSignature) {
      setMapListScrollTop(0);
      previousFilterSignatureRef.current = mapFilterSignature;
    }
  }, [mapFilterSignature]);

  return mapFilterSignature;
};

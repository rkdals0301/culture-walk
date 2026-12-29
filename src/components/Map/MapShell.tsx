'use client';

import MapDashboard from '@/components/Map/MapDashboard';
import MapViewClientOnly from '@/components/Map/MapViewClientOnly';
import BottomTabs from '@/components/Navigation/BottomTabs';
import { useExploreContext } from '@/context/ExploreContext';
import { useCultureMapData } from '@/hooks/useCultureMapData';
import { stripLocale } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';
import type { CultureMapBounds, CultureMapViewport } from '@/types/culture';
import { MAP_LIST_FALLBACK_VIEWPORT } from '@/utils/mapViewport';

import { useCallback, useState } from 'react';

import { usePathname, useRouter } from 'next/navigation';

interface MapShellProps {
  children?: React.ReactNode;
  kakaoMapAppKey?: string | null;
}

const MapShell = ({ children, kakaoMapAppKey }: MapShellProps) => {
  const { href } = useI18n();
  const { searchQuery, mapCategory, mapRegion, mapFreeOnly, mapPeriod } = useExploreContext();
  const pathname = stripLocale(usePathname());
  const router = useRouter();
  const [listRequest, setListRequest] = useState(0);
  const [mapSdkFailed, setMapSdkFailed] = useState(false);
  // Wait for Kakao Maps' first idle event so the initial request includes the
  // actual viewport and its zoom level.
  const [mapViewport, setMapViewport] = useState<CultureMapViewport | null>(null);
  const mapData = useCultureMapData({
    viewport: mapViewport,
    searchQuery,
    category: mapCategory,
    region: mapRegion,
    freeOnly: mapFreeOnly,
    period: mapPeriod,
  });
  const handleViewportChange = useCallback((nextViewport: CultureMapViewport) => {
    setMapSdkFailed(false);
    const normalizeCoordinate = (value: number) => Math.round(value * 10_000) / 10_000;
    const normalizedBounds: CultureMapBounds = {
      swLat: normalizeCoordinate(nextViewport.bounds.swLat),
      swLng: normalizeCoordinate(nextViewport.bounds.swLng),
      neLat: normalizeCoordinate(nextViewport.bounds.neLat),
      neLng: normalizeCoordinate(nextViewport.bounds.neLng),
    };

    setMapViewport(currentViewport => {
      const isSameBounds =
        currentViewport !== null &&
        Object.keys(normalizedBounds).every(
          key =>
            normalizedBounds[key as keyof CultureMapBounds] === currentViewport.bounds[key as keyof CultureMapBounds]
        );
      const isSameLevel = currentViewport?.level === nextViewport.level;
      return isSameBounds && isSameLevel ? currentViewport : { bounds: normalizedBounds, level: nextViewport.level };
    });
  }, []);
  const handleContinueWithList = useCallback(() => {
    if (pathname !== '/map') {
      const params = new URLSearchParams(window.location.search);
      params.set('list', 'open');
      router.replace(href(`/map?${params.toString()}`), { scroll: false });
      return;
    }

    setMapViewport(MAP_LIST_FALLBACK_VIEWPORT);
    setListRequest(request => request + 1);
  }, [href, pathname, router]);
  const handleMapSdkError = useCallback(() => {
    setMapSdkFailed(true);
    if (pathname !== '/map' || new URLSearchParams(window.location.search).get('list') !== 'open') return;

    setMapViewport(MAP_LIST_FALLBACK_VIEWPORT);
    setListRequest(request => request + 1);
  }, [pathname]);

  return (
    <div className='flex h-full flex-col'>
      <div className='relative min-h-0 flex-1 overflow-hidden'>
        <div className='map-viewport absolute z-0' data-keeps-detail-open>
          <MapViewClientOnly
            kakaoMapAppKey={kakaoMapAppKey}
            visibleClusters={mapData.clusters}
            isClustered={mapData.isClustered}
            visibleCultures={mapData.cultures}
            isLoading={mapData.isLoading}
            error={mapData.error}
            onViewportChange={handleViewportChange}
            onMapSdkError={handleMapSdkError}
            onContinueWithList={handleContinueWithList}
          />
        </div>
        <div className='map-top-scrim pointer-events-none absolute z-10 h-28 sm:h-32 lg:h-16' />
        <div className='pointer-events-none relative z-20 h-full'>
          <MapDashboard
            listRequest={listRequest}
            visibleCultures={mapData.cultures}
            isClustered={mapData.isClustered}
            totalCount={mapData.totalCount}
            viewportCount={mapData.viewportCount}
            regionOptions={mapData.regionOptions}
            isLoading={mapData.isLoading || (!mapViewport && !mapSdkFailed)}
            error={mapData.error}
            onRetry={mapData.retry}
            onOpenList={mapSdkFailed ? handleContinueWithList : undefined}
          />
          {children}
        </div>
      </div>
      <BottomTabs active='map' />
    </div>
  );
};

export default MapShell;

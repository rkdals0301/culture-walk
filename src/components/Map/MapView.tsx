'use client';

import Loader from '@/components/Loader/Loader';
import MapDuplicateLocationSheet from '@/components/Map/MapDuplicateLocationSheet';
import MapFindMyLocationControl from '@/components/Map/MapFindMyLocationControl';
import MapStatus from '@/components/Map/MapStatus';
import MapZoomControls from '@/components/Map/MapZoomControls';
import { useBottomSheet } from '@/context/BottomSheetContext';
import { useExploreContext } from '@/context/ExploreContext';
import { useMapLibreInstance } from '@/hooks/useMapLibreInstance';
import { useMapLibreMarkers } from '@/hooks/useMapLibreMarkers';
import { useMapLibreViewport } from '@/hooks/useMapLibreViewport';
import { stripLocale } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';
import type { CultureMapCluster, CultureMapViewport, FormattedCultureListItem } from '@/types/culture';
import {
  getMapCamera,
  getMapListScrollTop,
  setMapCamera,
  shouldHideMapCameraInUrl,
} from '@/utils/exploreNavigationMemory';
import { getEffectiveMapSortMode, normalizeMapCameraState, parseMapExploreStateFromSearch } from '@/utils/exploreState';
import { kakaoLevelToMapLibreZoom, mapLibreZoomToKakaoLevel } from '@/utils/mapLibreSdk';
import { type CoordinateGroup, groupItemsByCoordinate } from '@/utils/mapMarkers';
import { createMapExploreUrl, getMapDetailId } from '@/utils/mapRoute';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { AlertCircle } from 'lucide-react';

type MarkerGroup = CoordinateGroup<FormattedCultureListItem>;

interface MapViewProps {
  visibleClusters: CultureMapCluster[];
  isClustered: boolean;
  visibleCultures: FormattedCultureListItem[];
  isLoading: boolean;
  error: Error | null;
  onViewportChange: (viewport: CultureMapViewport) => void;
  onMapSdkError?: () => void;
  onContinueWithList?: () => void;
  focusedId: number | null;
  onFocusCulture: (id: number) => void;
}

const MapView = ({
  visibleClusters,
  isClustered,
  visibleCultures,
  isLoading,
  error,
  onViewportChange,
  onMapSdkError,
  onContinueWithList,
  focusedId,
  onFocusCulture,
}: MapViewProps) => {
  const { locale, t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const mapSearch = searchParams.toString();
  const { openBottomSheet } = useBottomSheet();

  const { mapRegion, currentLocation, searchQuery, mapCategory, mapFreeOnly, mapPeriod, mapSortMode } =
    useExploreContext();
  const [activeMarkerId, setActiveMarkerId] = useState<number | null>(null);
  const [pendingDetailId, setPendingDetailId] = useState<number | null>(null);
  const [initialCamera] = useState(() =>
    typeof window === 'undefined' ? null : (parseMapExploreStateFromSearch(window.location.search)?.mapCamera ?? null)
  );
  const { mapContainerRef, mapInstance, sdkError, isMapReady, retry } = useMapLibreInstance({
    initialCamera,
    locale,
  });

  useEffect(() => {
    if (sdkError) onMapSdkError?.();
  }, [onMapSdkError, sdkError]);

  useEffect(() => {
    const mapCamera = parseMapExploreStateFromSearch(mapSearch)?.mapCamera;
    if (!mapCamera || !mapInstance) return;

    const center = mapInstance.getCenter();
    const currentLevel = mapLibreZoomToKakaoLevel(mapInstance.getZoom());
    const cameraAlreadyMatches =
      currentLevel === mapCamera.level &&
      Math.abs(center.lat - mapCamera.lat) < 0.000001 &&
      Math.abs(center.lng - mapCamera.lng) < 0.000001;
    if (cameraAlreadyMatches) return;

    mapInstance.setZoom(kakaoLevelToMapLibreZoom(mapCamera.level));
    mapInstance.setCenter([mapCamera.lng, mapCamera.lat]);
  }, [mapInstance, mapSearch]);

  const selectedCultureId = useMemo(() => {
    return getMapDetailId(pathname);
  }, [pathname]);

  const markerGroups = useMemo(() => groupItemsByCoordinate(visibleCultures), [visibleCultures]);
  const selectedCulture = useMemo(
    () => visibleCultures.find(culture => culture.id === selectedCultureId) ?? null,
    [selectedCultureId, visibleCultures]
  );
  const { panTo } = useMapLibreViewport({
    mapInstance,
    selectedCultureId,
    selectedCulture,
    currentLocation,
    onViewportChange,
    onCameraChange: setMapCamera,
  });

  const getCurrentMapCamera = useCallback(() => {
    if (!mapInstance) return getMapCamera();
    const center = mapInstance.getCenter();
    return normalizeMapCameraState({
      lat: center.lat,
      lng: center.lng,
      level: mapLibreZoomToKakaoLevel(mapInstance.getZoom()),
    });
  }, [mapInstance]);

  const goToMapDetail = useCallback(
    (id: number) => {
      setPendingDetailId(id);
      setActiveMarkerId(id);
      const detailUrl = createMapExploreUrl(
        `/map/${id}`,
        {
          searchQuery,
          mapCategory,
          mapRegion,
          mapFreeOnly,
          mapPeriod,
          sortMode: getEffectiveMapSortMode(mapSortMode, Boolean(currentLocation)),
          mapListScrollTop: getMapListScrollTop(),
          listOpen: false,
          mapCamera: currentLocation || shouldHideMapCameraInUrl() ? null : getCurrentMapCamera(),
        },
        locale
      );
      if (selectedCultureId !== null) {
        router.replace(detailUrl);
        return;
      }

      router.push(detailUrl);
    },
    [
      currentLocation,
      getCurrentMapCamera,
      locale,
      mapCategory,
      mapFreeOnly,
      mapPeriod,
      mapRegion,
      mapSortMode,
      router,
      searchQuery,
      selectedCultureId,
    ]
  );

  const handleServerClusterClick = useCallback(
    (cluster: CultureMapCluster, merged: boolean) => {
      if (!mapInstance) {
        return;
      }

      const currentLevel = mapLibreZoomToKakaoLevel(mapInstance.getZoom());
      const nextLevel = Math.max(5, currentLevel - (merged ? 1 : 4));
      mapInstance.easeTo({
        center: [cluster.lng, cluster.lat],
        zoom: kakaoLevelToMapLibreZoom(nextLevel),
        duration: 280,
      });
    },
    [mapInstance]
  );

  const handleMarkerGroupClick = useCallback(
    (group: MarkerGroup) => {
      if (group.duplicateItems.length === 1) {
        const id = group.primaryItem.id;
        // Phones show the card first; a second tap on the pin or a tap on the card opens the sheet.
        if (selectedCultureId === null && focusedId !== id && window.matchMedia('(max-width: 767px)').matches) {
          onFocusCulture(id);
          return;
        }
        goToMapDetail(id);
        return;
      }

      setActiveMarkerId(group.primaryItem.id);
      panTo({ lat: group.lat, lng: group.lng });

      openBottomSheet({
        content: <MapDuplicateLocationSheet group={group} onSelectCulture={goToMapDetail} />,
        onClose: () => {
          setPendingDetailId(null);
          if (selectedCultureId === null) {
            setActiveMarkerId(null);
          }
        },
      });
    },
    [focusedId, goToMapDetail, onFocusCulture, openBottomSheet, panTo, selectedCultureId]
  );

  useEffect(() => {
    setActiveMarkerId(selectedCultureId);
  }, [selectedCultureId]);

  useEffect(() => {
    if (stripLocale(pathname) === '/map') {
      setPendingDetailId(null);
      return;
    }

    if (selectedCultureId && pendingDetailId === selectedCultureId) {
      setPendingDetailId(null);
    }
  }, [pathname, pendingDetailId, selectedCultureId]);

  useMapLibreMarkers({
    mapInstance,
    markerGroups,
    visibleClusters,
    isClustered,
    selectedCultureId,
    focusedMarkerId: pendingDetailId ?? activeMarkerId ?? focusedId,
    currentLocation,
    onClusterClick: handleServerClusterClick,
    onMarkerGroupClick: handleMarkerGroupClick,
  });

  if (sdkError) {
    return <MapStatus kind='map-error' code={sdkError.code} onRetry={retry} onContinueWithList={onContinueWithList} />;
  }

  return (
    <div className='relative size-full'>
      <p id='culture-map-description' className='sr-only'>
        {t(
          '전국 문화행사 위치를 보여주는 지도입니다. 지도 대신 행사 목록에서 같은 정보를 확인할 수 있습니다.',
          'A map of event locations in Korea. The event list has the same information.'
        )}
      </p>
      <div
        ref={mapContainerRef}
        className='map-canvas size-full'
        role='region'
        aria-label={t('전국 문화행사 지도', 'Map of events in Korea')}
        aria-describedby='culture-map-description'
        style={{ pointerEvents: 'auto', touchAction: 'auto' }}
      />
      <div className='map-controls-safe absolute z-20 flex flex-col items-end gap-2'>
        <MapZoomControls map={mapInstance} />
        <MapFindMyLocationControl />
      </div>

      {!isMapReady && (
        <div className='pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--color-map-loading-overlay)] backdrop-blur-[1px]'>
          <Loader />
        </div>
      )}

      {isMapReady && isLoading && (
        <div className='pointer-events-none map-inline-status absolute z-20 max-w-xs'>
          <div className='surface-panel px-3 py-2 text-xs font-medium text-[var(--color-text-secondary)]'>
            {t('행사 데이터를 불러오는 중입니다.', 'Loading events.')}
          </div>
        </div>
      )}

      {error && (
        <div
          className='status-callout status-callout-compact map-inline-status absolute z-20 text-sm'
          data-status='api-error'
          role='alert'
        >
          <span className='status-callout-icon' aria-hidden='true'>
            <AlertCircle className='size-4' strokeWidth={2} />
          </span>
          <div className='min-w-0'>
            <p className='font-semibold'>{t('행사 데이터를 불러오지 못했습니다.', 'We could not load the events.')}</p>
            <p className='mt-1 text-xs leading-5 text-[var(--color-text-secondary)]'>
              {t('잠시 후 다시 시도해 주세요.', 'Please try again shortly.')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(MapView);

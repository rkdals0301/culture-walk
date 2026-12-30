import type { CultureMapViewport, FormattedCultureListItem } from '@/types/culture';
import type { MapLibreMapInstance } from '@/types/maplibre';
import type { MapCameraState } from '@/utils/exploreState';
import type { GeoPoint } from '@/utils/geo';
import { kakaoLevelToMapLibreZoom, mapLibreZoomToKakaoLevel } from '@/utils/mapLibreSdk';
import { getMapInteractionDelayMs } from '@/utils/mapPerformance';

import { useCallback, useEffect, useRef } from 'react';

interface UseMapLibreViewportOptions {
  mapInstance: MapLibreMapInstance | null;
  selectedCultureId: number | null;
  selectedCulture: FormattedCultureListItem | null;
  currentLocation: GeoPoint | null;
  onViewportChange: (viewport: CultureMapViewport) => void;
  onCameraChange?: (camera: MapCameraState) => void;
}

export const useMapLibreViewport = ({
  mapInstance,
  selectedCultureId,
  selectedCulture,
  currentLocation,
  onViewportChange,
  onCameraChange,
}: UseMapLibreViewportOptions) => {
  const selectedCultureIdRef = useRef<number | null>(selectedCultureId);

  useEffect(() => {
    selectedCultureIdRef.current = selectedCultureId;
  }, [selectedCultureId]);

  const panTo = useCallback(
    (location: GeoPoint) => {
      if (!mapInstance) return;
      mapInstance.easeTo({ center: [location.lng, location.lat], duration: 240 });
    },
    [mapInstance]
  );

  useEffect(() => {
    if (!selectedCulture || !mapInstance) return;

    const targetZoom = Math.max(mapInstance.getZoom(), kakaoLevelToMapLibreZoom(4));
    mapInstance.easeTo({
      center: [selectedCulture.lng, selectedCulture.lat],
      zoom: targetZoom,
      duration: 240,
    });
  }, [mapInstance, selectedCulture]);

  useEffect(() => {
    if (!currentLocation || selectedCultureIdRef.current || !mapInstance) return;

    const targetZoom = Math.max(mapInstance.getZoom(), kakaoLevelToMapLibreZoom(4));
    mapInstance.easeTo({
      center: [currentLocation.lng, currentLocation.lat],
      zoom: targetZoom,
      duration: 240,
    });
  }, [currentLocation, mapInstance]);

  useEffect(() => {
    if (!mapInstance) return;

    let publishTimer: number | null = null;
    let hasPublishedInitialBounds = false;

    const publishCamera = () => {
      const center = mapInstance.getCenter();
      const camera = {
        lat: center.lat,
        lng: center.lng,
        level: mapLibreZoomToKakaoLevel(mapInstance.getZoom()),
      };
      if (Number.isFinite(camera.lat) && Number.isFinite(camera.lng)) {
        onCameraChange?.(camera);
      }
    };

    const publishBounds = () => {
      const bounds = mapInstance.getBounds();
      const southWest = bounds.getSouthWest();
      const northEast = bounds.getNorthEast();
      const nextViewport: CultureMapViewport = {
        bounds: {
          swLat: southWest.lat,
          swLng: southWest.lng,
          neLat: northEast.lat,
          neLng: northEast.lng,
        },
        level: mapLibreZoomToKakaoLevel(mapInstance.getZoom()),
      };

      if (Object.values(nextViewport.bounds).every(value => Number.isFinite(value))) {
        onViewportChange(nextViewport);
      }
    };

    const handleMoveEnd = () => {
      publishCamera();
      if (publishTimer !== null) window.clearTimeout(publishTimer);
      const delayMs = getMapInteractionDelayMs(hasPublishedInitialBounds);
      hasPublishedInitialBounds = true;
      if (delayMs === 0) {
        publishBounds();
        return;
      }
      publishTimer = window.setTimeout(publishBounds, delayMs);
    };

    mapInstance.on('moveend', handleMoveEnd);
    handleMoveEnd();

    return () => {
      if (publishTimer !== null) window.clearTimeout(publishTimer);
      mapInstance.off('moveend', handleMoveEnd);
    };
  }, [mapInstance, onCameraChange, onViewportChange]);

  return { panTo };
};

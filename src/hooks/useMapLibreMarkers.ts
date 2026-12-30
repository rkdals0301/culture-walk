import { useI18n } from '@/i18n/useI18n';
import type { CultureMapCluster, FormattedCultureListItem } from '@/types/culture';
import type { MapLibreMapInstance, MapLibreMarkerInstance } from '@/types/maplibre';
import type { GeoPoint } from '@/utils/geo';
import { clusterPointsByPixelGrid, mapLibreZoomToKakaoLevel } from '@/utils/mapLibreSdk';
import { groupClusterButtons, type CoordinateGroup } from '@/utils/mapMarkers';

import { useEffect, useRef, useState } from 'react';

const DEFAULT_MARKER_PIXEL_SIZE = 32;
const EMPHASIZED_MARKER_PIXEL_SIZE = 40;

interface UseMapLibreMarkersOptions {
  mapInstance: MapLibreMapInstance | null;
  markerGroups: CoordinateGroup<FormattedCultureListItem>[];
  visibleClusters: CultureMapCluster[];
  isClustered: boolean;
  selectedCultureId: number | null;
  focusedMarkerId: number | null;
  currentLocation: GeoPoint | null;
  onClusterClick: (cluster: CultureMapCluster, merged: boolean) => void;
  onMarkerGroupClick: (group: CoordinateGroup<FormattedCultureListItem>) => void;
}

const createClientClusterButton = (count: number, ariaLabel: string, title: string) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = count.toLocaleString();
  button.setAttribute('aria-label', ariaLabel);
  button.title = title;

  const isLarge = count >= 30;
  const isMedium = count >= 10 && count < 30;
  const size = isLarge ? '56px' : isMedium ? '48px' : '40px';
  const fontSize = isLarge ? '14px' : isMedium ? '13px' : '12px';
  const fontWeight = isLarge ? '800' : '700';
  const background = isLarge ? 'var(--color-map-cluster-strong)' : 'var(--color-map-cluster)';

  button.style.cssText = [
    `width:${size}`,
    `height:${size}`,
    `line-height:${size}`,
    `background:${background}`,
    'border:2px solid var(--color-map-cluster-border)',
    'border-radius:999px',
    'color:var(--color-map-cluster-text)',
    'text-align:center',
    `font-weight:${fontWeight}`,
    `font-size:${fontSize}`,
    'box-shadow:var(--color-map-cluster-shadow)',
    'cursor:pointer',
    'padding:0',
  ].join(';');

  return button;
};

const createMarkerButton = (title: string, iconUrl: string, pixelSize: number, isSelected: boolean) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cw-map-marker';
  button.dataset.title = title;
  button.title = title;
  button.setAttribute('aria-label', title);
  button.style.cssText = `position:relative;display:flex;align-items:center;justify-content:center;width:${pixelSize}px;height:${pixelSize}px;padding:0;border:0;background:transparent;cursor:pointer;`;

  if (isSelected) {
    const pulse = document.createElement('span');
    pulse.className = 'map-marker-selection-pulse';
    pulse.setAttribute('aria-hidden', 'true');
    button.appendChild(pulse);
  }

  const img = document.createElement('img');
  img.src = iconUrl;
  img.alt = '';
  img.width = pixelSize;
  img.height = pixelSize;
  img.style.cssText = `position:relative;width:${pixelSize}px;height:${pixelSize}px;display:block;pointer-events:none;`;
  button.appendChild(img);

  return button;
};

export const useMapLibreMarkers = ({
  mapInstance,
  markerGroups,
  visibleClusters,
  isClustered,
  selectedCultureId,
  focusedMarkerId,
  currentLocation,
  onClusterClick,
  onMarkerGroupClick,
}: UseMapLibreMarkersOptions) => {
  const { t } = useI18n();
  const markersRef = useRef<MapLibreMarkerInstance[]>([]);
  const currentLocationMarkerRef = useRef<MapLibreMarkerInstance | null>(null);
  const [zoomRevision, setZoomRevision] = useState(0);

  useEffect(() => {
    if (!mapInstance) return;

    const handleZoomEnd = () => {
      setZoomRevision(value => value + 1);
    };

    mapInstance.on('zoomend', handleZoomEnd);
    return () => {
      mapInstance.off('zoomend', handleZoomEnd);
    };
  }, [mapInstance]);

  useEffect(() => {
    if (!mapInstance || !window.maplibregl) return;

    const maplibregl = window.maplibregl;
    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];

    const addMarker = (marker: MapLibreMarkerInstance, zIndex: number) => {
      marker.getElement().style.zIndex = String(zIndex);
      marker.addTo(mapInstance);
      markersRef.current.push(marker);
    };

    if (isClustered) {
      const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const groups = groupClusterButtons(
        visibleClusters,
        cluster => mapInstance.project([cluster.lng, cluster.lat]),
        3.75 * rootFontSize
      );

      groups.forEach(({ cluster, merged }, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'map-server-cluster';
        button.textContent = cluster.count.toLocaleString();
        button.setAttribute(
          'aria-label',
          t(
            `이 영역의 행사 ${cluster.count.toLocaleString()}개, 확대해서 보기`,
            `${cluster.count.toLocaleString()} events in this area, zoom in`
          )
        );
        button.title = t('확대해서 행사 보기', 'Zoom in to see events');
        button.addEventListener('click', event => {
          event.stopPropagation();
          onClusterClick(cluster, merged);
        });

        const marker = new maplibregl.Marker({ element: button, anchor: 'center' }).setLngLat([
          cluster.lng,
          cluster.lat,
        ]);
        addMarker(marker, visibleClusters.length - index);
      });

      return () => {
        markersRef.current.forEach(marker => marker.remove());
        markersRef.current = [];
      };
    }

    const renderGroupMarker = (group: CoordinateGroup<FormattedCultureListItem>, index: number) => {
      const isSelected =
        focusedMarkerId !== null && group.duplicateItems.some(culture => culture.id === focusedMarkerId);
      const iconUrl = isSelected
        ? '/assets/images/map-marker-active-icon.svg'
        : '/assets/images/map-marker-default-icon.svg';
      const markerPixelSize = isSelected ? EMPHASIZED_MARKER_PIXEL_SIZE : DEFAULT_MARKER_PIXEL_SIZE;
      const button = createMarkerButton(group.primaryItem.title, iconUrl, markerPixelSize, isSelected);
      button.addEventListener('click', event => {
        event.stopPropagation();
        onMarkerGroupClick(group);
      });

      const zIndex = isSelected ? markerGroups.length + 10 : markerGroups.length - index;
      const marker = new maplibregl.Marker({ element: button, anchor: 'center' }).setLngLat([group.lng, group.lat]);
      addMarker(marker, zIndex);
    };

    const legacyLevel = mapLibreZoomToKakaoLevel(mapInstance.getZoom());
    const shouldClientCluster = !isClustered && selectedCultureId === null && legacyLevel >= 5 && markerGroups.length > 1;

    if (shouldClientCluster) {
      const buckets = clusterPointsByPixelGrid(markerGroups, lngLat => mapInstance.project(lngLat), 64);

      buckets.forEach((bucket, index) => {
        if (bucket.items.length === 1) {
          renderGroupMarker(bucket.items[0], index);
          return;
        }

        const totalEvents = bucket.items.reduce((sum, group) => sum + group.duplicateItems.length, 0);
        const button = createClientClusterButton(
          totalEvents,
          t(
            `이 영역의 행사 ${totalEvents.toLocaleString()}개, 확대해서 보기`,
            `${totalEvents.toLocaleString()} events in this area, zoom in`
          ),
          t('확대해서 행사 보기', 'Zoom in to see events')
        );
        button.addEventListener('click', event => {
          event.stopPropagation();
          mapInstance.easeTo({
            center: [bucket.lng, bucket.lat],
            zoom: Math.min(18, mapInstance.getZoom() + 2),
            duration: 260,
          });
        });

        const marker = new maplibregl.Marker({ element: button, anchor: 'center' }).setLngLat([
          bucket.lng,
          bucket.lat,
        ]);
        addMarker(marker, markerGroups.length + 2);
      });
    } else {
      markerGroups.forEach((group, index) => {
        renderGroupMarker(group, index);
      });
    }

    return () => {
      markersRef.current.forEach(marker => marker.remove());
      markersRef.current = [];
    };
  }, [
    focusedMarkerId,
    isClustered,
    mapInstance,
    markerGroups,
    onClusterClick,
    onMarkerGroupClick,
    selectedCultureId,
    t,
    visibleClusters,
    zoomRevision,
  ]);

  useEffect(() => {
    if (!mapInstance || !window.maplibregl) return;

    currentLocationMarkerRef.current?.remove();
    currentLocationMarkerRef.current = null;
    if (!currentLocation) return;

    const maplibregl = window.maplibregl;
    const label = t('현재 위치', 'My location');
    const el = createMarkerButton(
      label,
      '/assets/images/map-marker-current-location-icon.svg',
      EMPHASIZED_MARKER_PIXEL_SIZE,
      false
    );
    el.style.cursor = 'default';

    const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([
      currentLocation.lng,
      currentLocation.lat,
    ]);
    marker.getElement().style.zIndex = String(markerGroups.length + 20);
    marker.addTo(mapInstance);
    currentLocationMarkerRef.current = marker;

    return () => {
      marker.remove();
      if (currentLocationMarkerRef.current === marker) {
        currentLocationMarkerRef.current = null;
      }
    };
  }, [currentLocation, mapInstance, markerGroups.length, t]);
};

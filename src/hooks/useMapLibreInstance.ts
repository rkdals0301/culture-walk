import type { Locale } from '@/i18n/locale';
import type { MapLibreMapInstance } from '@/types/maplibre';
import { type MapCameraState, normalizeMapCameraState } from '@/utils/exploreState';
import {
  MapLibreSdkError,
  applyMapLanguage,
  getOpenFreeMapStyleUrl,
  kakaoLevelToMapLibreZoom,
  loadMapLibreSdk,
  resetMapLibreSdk,
} from '@/utils/mapLibreSdk';

import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_MAP_CENTER = { lat: 36.35, lng: 127.8 };
const DEFAULT_MAP_LEVEL = 13;

const readIsDarkMode = () =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

interface UseMapLibreInstanceOptions {
  initialCamera?: MapCameraState | null;
  locale: Locale;
}

export const useMapLibreInstance = ({ initialCamera = null, locale }: UseMapLibreInstanceOptions) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const initialCameraRef = useRef(normalizeMapCameraState(initialCamera));
  const localeRef = useRef<Locale>(locale);
  const appliedDarkModeRef = useRef<boolean | null>(null);
  const [mapInstance, setMapInstance] = useState<MapLibreMapInstance | null>(null);
  const [sdkError, setSdkError] = useState<MapLibreSdkError | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      setIsDarkMode(root.classList.contains('dark'));
    };

    sync();

    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    let canceled = false;
    let map: MapLibreMapInstance | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const initializeMap = async () => {
      try {
        const maplibregl = await loadMapLibreSdk();

        if (canceled || !mapContainerRef.current) {
          return;
        }

        const camera = initialCameraRef.current;
        const dark = readIsDarkMode();
        appliedDarkModeRef.current = dark;

        map = new maplibregl.Map({
          container: mapContainerRef.current,
          style: getOpenFreeMapStyleUrl(dark),
          center: [camera?.lng ?? DEFAULT_MAP_CENTER.lng, camera?.lat ?? DEFAULT_MAP_CENTER.lat],
          zoom: kakaoLevelToMapLibreZoom(camera?.level ?? DEFAULT_MAP_LEVEL),
          minZoom: 5,
          maxZoom: 18,
          attributionControl: { compact: true },
        });

        map.on('style.load', () => {
          if (map) {
            applyMapLanguage(map, localeRef.current);
          }
        });

        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => map?.resize());
          resizeObserver.observe(mapContainerRef.current);
        }

        setMapInstance(map);
        setIsMapReady(true);
        setSdkError(null);
      } catch (error) {
        if (!canceled) {
          setSdkError(error instanceof MapLibreSdkError ? error : new MapLibreSdkError('sdk-error', error));
        }
      }
    };

    void initializeMap();

    return () => {
      canceled = true;
      resizeObserver?.disconnect();
      map?.remove();
      appliedDarkModeRef.current = null;
      setMapInstance(null);
      setIsMapReady(false);
    };
  }, [retryNonce]);

  useEffect(() => {
    if (!mapInstance) return;
    if (appliedDarkModeRef.current === isDarkMode) return;

    appliedDarkModeRef.current = isDarkMode;
    mapInstance.setStyle(getOpenFreeMapStyleUrl(isDarkMode));
  }, [isDarkMode, mapInstance]);

  useEffect(() => {
    if (!mapInstance) return;
    applyMapLanguage(mapInstance, locale);
  }, [locale, mapInstance]);

  useEffect(() => {
    if (!mapInstance) return;

    const handleResize = () => mapInstance.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [mapInstance]);

  const retry = useCallback(() => {
    resetMapLibreSdk();
    setSdkError(null);
    setIsMapReady(false);
    setRetryNonce(value => value + 1);
  }, []);

  return {
    mapContainerRef,
    mapInstance,
    sdkError,
    isMapReady,
    retry,
  };
};

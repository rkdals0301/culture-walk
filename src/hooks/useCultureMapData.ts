import { useI18n } from '@/i18n/useI18n';
import { useCulturePeriodRange } from '@/hooks/useCulturePeriodRange';
import type { CultureMapBounds, CultureMapResponse, CultureMapViewport, FormattedCultureListItem } from '@/types/culture';
import { getJson, isRequestAbortError } from '@/utils/apiClient';
import {
  cultureMapClientCache,
  normalizeCultureMapResponse,
  selectCultureMapViewport,
} from '@/utils/cultureMapClientCache';
import { CultureCategoryKey } from '@/utils/cultureCategory';
import type { CulturePeriodKey } from '@/utils/culturePeriod';
import {
  MAP_ITEM_REQUEST_GRID_SIZE,
  expandMapBounds,
  getMapClusterGridSize,
  getMapDataMode,
  snapMapBoundsOutward,
} from '@/utils/mapViewport';
import { getMapInteractionDelayMs } from '@/utils/mapPerformance';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const EMPTY_MAP_RESPONSE: CultureMapResponse = {
  items: [],
  clusters: [],
  isClustered: false,
  totalCount: 0,
  viewportCount: 0,
  regionOptions: [],
};

interface UseCultureMapDataOptions {
  viewport: CultureMapViewport | null;
  searchQuery: string;
  category: CultureCategoryKey;
  region: string;
  freeOnly: boolean;
  period?: CulturePeriodKey;
}

const toError = (error: unknown) =>
  error instanceof Error ? error : new Error('현재 지도 영역 데이터를 불러오지 못했습니다.');

export const useCultureMapData = ({
  viewport,
  searchQuery,
  category,
  region,
  freeOnly,
  period = 'all',
}: UseCultureMapDataOptions) => {
  const { locale } = useI18n();
  const [data, setData] = useState<CultureMapResponse>(EMPTY_MAP_RESPONSE);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const requestVersionRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const hasIssuedInitialRequestRef = useRef(false);

  const normalizedSearchQuery = searchQuery.trim();
  const normalizedRegion = region.trim();
  const { dateFrom, dateTo } = useCulturePeriodRange(period);
  const viewportBounds = viewport?.bounds;
  const level = viewport?.level ?? 0;
  const mode = getMapDataMode(level);
  const clusterGridSize = getMapClusterGridSize(level);
  const swLat = viewportBounds?.swLat;
  const swLng = viewportBounds?.swLng;
  const neLat = viewportBounds?.neLat;
  const neLng = viewportBounds?.neLng;
  const hasBounds = Boolean(viewportBounds) && [swLat, swLng, neLat, neLng].every(value => Number.isFinite(value));
  const bounds = useMemo<CultureMapBounds | null>(
    () =>
      hasBounds
        ? {
            swLat: swLat as number,
            swLng: swLng as number,
            neLat: neLat as number,
            neLng: neLng as number,
          }
        : null,
    [hasBounds, neLat, neLng, swLat, swLng]
  );
  const fetchBounds = useMemo(() => {
    if (!bounds) return null;
    const expanded = expandMapBounds(bounds);
    const requestGridSize = mode === 'clusters' ? clusterGridSize : MAP_ITEM_REQUEST_GRID_SIZE;
    return snapMapBoundsOutward(expanded, requestGridSize);
  }, [bounds, clusterGridSize, mode]);
  const boundsKey = hasBounds ? `${swLat},${swLng},${neLat},${neLng}` : '';
  const fetchBoundsKey = fetchBounds
    ? `${fetchBounds.swLat},${fetchBounds.swLng},${fetchBounds.neLat},${fetchBounds.neLng}`
    : '';
  const filterKey = JSON.stringify([normalizedSearchQuery, category, normalizedRegion, freeOnly, dateFrom, dateTo, mode, clusterGridSize]);

  useEffect(() => {
    const version = requestVersionRef.current + 1;
    requestVersionRef.current = version;
    abortControllerRef.current?.abort();

    if (!hasBounds || !bounds || !fetchBounds) {
      setError(null);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsLoading(true);
    setError(null);

    const cachedResponse = cultureMapClientCache.read(filterKey, bounds, mode);
    if (cachedResponse) {
      setData(selectCultureMapViewport(cachedResponse, bounds, locale));
      setIsLoading(false);
      return;
    }

    const requestDelayMs = getMapInteractionDelayMs(hasIssuedInitialRequestRef.current);
    hasIssuedInitialRequestRef.current = true;
    const timeoutId = window.setTimeout(() => {
      const params: Record<string, string | number> = {
        swLat: fetchBounds.swLat,
        swLng: fetchBounds.swLng,
        neLat: fetchBounds.neLat,
        neLng: fetchBounds.neLng,
        level,
        category,
        region: normalizedRegion,
        free: freeOnly ? '1' : '0',
      };
      if (dateFrom) params.from = dateFrom;
      if (dateTo) params.to = dateTo;
      if (normalizedSearchQuery) params.q = normalizedSearchQuery;

      void getJson<Partial<CultureMapResponse>>('/api/cultures/viewport', {
          params,
          signal: controller.signal,
        })
        .then(responseData => {
          if (version !== requestVersionRef.current) return;

          const normalizedResponse = normalizeCultureMapResponse(responseData);
          cultureMapClientCache.write(filterKey, mode, fetchBounds, normalizedResponse);
          setData(selectCultureMapViewport(normalizedResponse, bounds, locale));
        })
        .catch(caughtError => {
          if (version !== requestVersionRef.current || isRequestAbortError(caughtError)) return;
          setError(toError(caughtError));
        })
        .finally(() => {
          if (version !== requestVersionRef.current) return;
          setIsLoading(false);
        });
    }, requestDelayMs);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [
    bounds,
    boundsKey,
    category,
    dateFrom,
    dateTo,
    fetchBounds,
    fetchBoundsKey,
    filterKey,
    freeOnly,
    hasBounds,
    level,
    locale,
    mode,
    neLat,
    neLng,
    normalizedRegion,
    normalizedSearchQuery,
    retryNonce,
    swLat,
    swLng,
  ]);

  const retry = useCallback(() => {
    cultureMapClientCache.invalidate(filterKey, mode);
    setRetryNonce(value => value + 1);
  }, [filterKey, mode]);

  return {
    cultures: data.items as FormattedCultureListItem[],
    clusters: data.clusters,
    isClustered: data.isClustered,
    totalCount: data.totalCount,
    viewportCount: data.viewportCount,
    regionOptions: data.regionOptions,
    isLoading,
    error,
    retry,
  };
};

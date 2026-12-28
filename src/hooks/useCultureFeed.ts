import { useI18n } from '@/i18n/useI18n';
import { useCulturePeriodRange } from '@/hooks/useCulturePeriodRange';
import type { CultureFeedFilters } from '@/services/cultureFeed';
import type { CultureFeedPage, FormattedCultureListItem } from '@/types/culture';
import { ApiRequestError, getJson, isRequestAbortError } from '@/utils/apiClient';
import { CultureCategoryKey } from '@/utils/cultureCategory';
import { formatCultureData } from '@/utils/cultureUtils';
import type { CulturePeriodKey } from '@/utils/culturePeriod';
import type { MapSortMode } from '@/utils/exploreState';
import type { GeoPoint } from '@/utils/geo';
import { cultureFeedClientCache } from '@/utils/cultureFeedClientCache';
import {
  createCultureFeedClientCacheKey,
  createCultureFeedClientFilters,
  createCultureFeedRequestParams,
  mergeCultureFeedItems,
} from '@/utils/cultureFeedClientRequest';
import { startCultureFeedRequestSession } from '@/utils/cultureFeedRequestLifecycle';

import { useCallback, useEffect, useMemo, useRef, useState, startTransition } from 'react';

const SEARCH_DEBOUNCE_MS = 250;

interface UseCultureFeedOptions {
  searchQuery: string;
  category: CultureCategoryKey;
  region: string;
  freeOnly: boolean;
  period?: CulturePeriodKey;
  sortMode?: MapSortMode;
  currentLocation?: GeoPoint | null;
  initialData?: CultureFeedPage;
  initialDataFilterKey?: string;
}

const toError = (error: unknown) => (error instanceof Error ? error : new Error('문화 목록 조회에 실패했습니다.'));

export const useCultureFeed = ({
  searchQuery,
  category,
  region,
  freeOnly,
  period = 'all',
  sortMode = 'date',
  currentLocation = null,
  initialData,
  initialDataFilterKey,
}: UseCultureFeedOptions) => {
  const { locale } = useI18n();
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(() => searchQuery.trim());

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearchQuery(searchQuery.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
  }, [searchQuery]);

  const { dateFrom, dateTo } = useCulturePeriodRange(period);

  const filters = useMemo<CultureFeedFilters>(
    () =>
      createCultureFeedClientFilters({
        searchQuery: debouncedSearchQuery,
        category,
        region,
        freeOnly,
        dateFrom,
        dateTo,
        sortMode,
        currentLocation,
      }),
    [category, currentLocation, dateFrom, dateTo, debouncedSearchQuery, freeOnly, region, sortMode]
  );

  const filterKey = useMemo(() => createCultureFeedClientCacheKey(filters), [filters]);

  const initialDataRef = useRef(initialData);
  const initialDataFilterKeyRef = useRef(initialDataFilterKey);
  const initialDataConsumedRef = useRef(false);
  const [cultures, setCultures] = useState<FormattedCultureListItem[]>(() =>
    initialData ? formatCultureData(initialData.items ?? [], locale) : []
  );
  const [totalCount, setTotalCount] = useState(() => initialData?.totalCount ?? 0);
  const [freeCount, setFreeCount] = useState(() => initialData?.freeCount ?? 0);
  const [regionOptions, setRegionOptions] = useState<string[]>(() => initialData?.regionOptions ?? []);
  const [hasMore, setHasMore] = useState(() => initialData?.hasMore ?? true);
  const [isInitialLoading, setIsInitialLoading] = useState(() => !initialData);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const requestVersionRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef<Promise<void> | null>(null);
  const nextCursorRef = useRef<string | null>(null);
  const hasMoreRef = useRef(true);

  const fetchPage = useCallback(
    async (cursor: string | null, append: boolean, version: number, controller: AbortController) => {
      let page: CultureFeedPage;
      let shouldAppend = append;
      try {
        page = await getJson<CultureFeedPage>('/api/cultures/feed', {
          params: createCultureFeedRequestParams(filters, cursor),
          signal: controller.signal,
        });
      } catch (error) {
        if (!append || !(error instanceof ApiRequestError) || error.status !== 409) throw error;

        page = await getJson<CultureFeedPage>('/api/cultures/feed', {
          params: createCultureFeedRequestParams(filters, null),
          signal: controller.signal,
        });
        shouldAppend = false;
      }

      if (version !== requestVersionRef.current) return;

      const nextItems = formatCultureData(page.items ?? [], locale);

      setCultures(current => {
        if (version !== requestVersionRef.current) return current;

        const resolvedCultures = mergeCultureFeedItems(current, nextItems, shouldAppend);

        cultureFeedClientCache.write(filterKey, {
          cultures: resolvedCultures,
          totalCount: page.totalCount,
          freeCount: page.freeCount,
          regionOptions: page.regionOptions ?? [],
          nextCursor: page.nextCursor,
          hasMore: page.hasMore,
        });

        return resolvedCultures;
      });

      setTotalCount(page.totalCount);
      setFreeCount(page.freeCount);
      setRegionOptions(current => {
        const nextRegions = page.regionOptions ?? [];
        if (current.length === nextRegions.length && current.every((region, index) => region === nextRegions[index])) {
          return current;
        }
        return nextRegions;
      });
      nextCursorRef.current = page.nextCursor;
      setHasMore(page.hasMore);
      hasMoreRef.current = page.hasMore;
      setError(null);
    },
    [filterKey, filters, locale]
  );

  useEffect(() => {
    const { version, controller } = startCultureFeedRequestSession(
      requestVersionRef.current,
      abortControllerRef.current
    );
    requestVersionRef.current = version;
    abortControllerRef.current = controller;
    inFlightRef.current = null;

    const cachedEntry = cultureFeedClientCache.read(filterKey);

    if (cachedEntry) {
      setCultures(cachedEntry.cultures);
      setTotalCount(cachedEntry.totalCount);
      setFreeCount(cachedEntry.freeCount);
      setRegionOptions(cachedEntry.regionOptions);
      setHasMore(cachedEntry.hasMore);
      nextCursorRef.current = cachedEntry.nextCursor;
      hasMoreRef.current = cachedEntry.hasMore;
      setIsInitialLoading(false);
      setIsLoadingMore(false);
      setError(null);
      initialDataConsumedRef.current = true;
      return () => {
        controller.abort();
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      };
    }

    const serverData = initialDataRef.current;
    const canUseServerData =
      !initialDataConsumedRef.current &&
      serverData &&
      (!initialDataFilterKeyRef.current || initialDataFilterKeyRef.current === filterKey);

    if (canUseServerData) {
      const serverCultures = formatCultureData(serverData.items ?? [], locale);
      cultureFeedClientCache.write(filterKey, {
        cultures: serverCultures,
        totalCount: serverData.totalCount,
        freeCount: serverData.freeCount,
        regionOptions: serverData.regionOptions ?? [],
        nextCursor: serverData.nextCursor,
        hasMore: serverData.hasMore,
      });
      setCultures(serverCultures);
      setTotalCount(serverData.totalCount);
      setFreeCount(serverData.freeCount);
      setRegionOptions(serverData.regionOptions ?? []);
      nextCursorRef.current = serverData.nextCursor;
      hasMoreRef.current = serverData.hasMore;
      setHasMore(serverData.hasMore);
      setIsInitialLoading(false);
      setIsLoadingMore(false);
      setError(null);
      initialDataConsumedRef.current = true;
      return () => {
        controller.abort();
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      };
    }

    initialDataConsumedRef.current = true;

    nextCursorRef.current = null;
    hasMoreRef.current = true;
    setCultures([]);
    setTotalCount(0);
    setFreeCount(0);
    setHasMore(true);
    setError(null);
    setIsInitialLoading(true);
    setIsLoadingMore(false);

    const request = fetchPage(null, false, version, controller)
      .catch(caughtError => {
        if (version !== requestVersionRef.current || isRequestAbortError(caughtError)) return;
        setError(toError(caughtError));
      })
      .finally(() => {
        if (version !== requestVersionRef.current) return;
        setIsInitialLoading(false);
        inFlightRef.current = null;
      });

    inFlightRef.current = request;

    return () => {
      controller.abort();
      if (inFlightRef.current === request) {
        inFlightRef.current = null;
      }
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    };
  }, [fetchPage, filterKey, locale, retryNonce]);

  const loadMore = useCallback(async (options?: { retry?: boolean }) => {
    const cursor = nextCursorRef.current;
    if (!cursor || !hasMoreRef.current || inFlightRef.current || (error && !options?.retry)) return;

    const version = requestVersionRef.current;
    const controller = abortControllerRef.current;
    if (!controller) return;

    setIsLoadingMore(true);
    setError(null);
    const request = fetchPage(cursor, true, version, controller)
      .catch(caughtError => {
        if (version !== requestVersionRef.current || isRequestAbortError(caughtError)) return;
        setError(toError(caughtError));
      })
      .finally(() => {
        if (version !== requestVersionRef.current) return;
        setIsLoadingMore(false);
        inFlightRef.current = null;
      });

    inFlightRef.current = request;
    await request;
  }, [error, fetchPage]);

  const retry = useCallback(() => {
    cultureFeedClientCache.invalidate(filterKey);
    setRetryNonce(value => value + 1);
  }, [filterKey]);
  const retryLoadMore = useCallback(() => loadMore({ retry: true }), [loadMore]);

  return {
    cultures,
    totalCount,
    freeCount,
    regionOptions,
    hasMore,
    isInitialLoading,
    isLoadingMore,
    error,
    loadMore,
    retry,
    retryLoadMore,
  };
};

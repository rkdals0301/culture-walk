import {
  buildCultureFeedResult,
  createCultureFeedCursor,
  createCultureFeedFilterKey,
  createCultureFeedSnapshotRevision,
  type CultureFeedFilters,
  normalizeCultureFeedFilters,
} from '@/services/cultureFeed';
import {
  CULTURE_EDGE_CACHE_TAGS,
  createPublicEdgeCacheHeaders,
  NO_STORE_CACHE_HEADERS,
} from '@/server/httpCache';
import { CULTURE_CACHE_POLICY } from '@/server/cultureCachePolicy';
import { getRuntimeDeps } from '@/server/cloudflare';
import {
  logPublicRequestObservation,
  resolveRequestCorrelation,
} from '@/server/requestTrace';
import { withServerTiming } from '@/server/serverTiming';
import { getCulturePublicListSnapshot } from '@/services/cultureList';
import { toCultureListItemDtos } from '@/services/culturePublicDto';
import { CultureFeedPage, type CultureListItem } from '@/types/culture';
import { CultureCategoryKey } from '@/utils/cultureCategory';
import type { MapSortMode } from '@/utils/exploreState';

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 20;
const VALID_CATEGORIES: CultureCategoryKey[] = ['all', 'education', 'exhibition', 'performance', 'festival'];

interface CultureFeedCursor {
  offset: number;
  filters: string;
  snapshot: string;
}

const parsePositiveInteger = (value: string | null, fallback: number, maximum: number) => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, maximum);
};

const parseBoolean = (value: string | null) => value === '1' || value === 'true';

const decodeCursor = (value: string | null): CultureFeedCursor | null => {
  if (!value) return null;

  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as Partial<CultureFeedCursor>;
    const offset = parsed.offset;
    if (!Number.isInteger(offset) || (offset ?? -1) < 0 || typeof parsed.filters !== 'string') {
      return null;
    }

    return {
      offset: offset as number,
      filters: parsed.filters,
      snapshot: typeof parsed.snapshot === 'string' ? parsed.snapshot : '',
    };
  } catch {
    return null;
  }
};

const responseHeaders = (source?: string) =>
  createPublicEdgeCacheHeaders({
    ...CULTURE_CACHE_POLICY.feed,
    source,
    tags: [CULTURE_EDGE_CACHE_TAGS.all, CULTURE_EDGE_CACHE_TAGS.list],
  });

const buildPageFromSnapshot = (
  snapshotItems: readonly CultureListItem[],
  filters: CultureFeedFilters,
  cursor: CultureFeedCursor | null,
  limit: number,
  snapshotRevision: string
): CultureFeedPage => {
  const result = buildCultureFeedResult(snapshotItems, filters);
  const offset = cursor?.offset ?? 0;
  const items = result.items.slice(offset, offset + limit);
  const nextOffset = offset + items.length;
  const hasMore = nextOffset < result.items.length;

  return {
    items: toCultureListItemDtos(items),
    nextCursor: hasMore ? createCultureFeedCursor(nextOffset, filters, snapshotRevision) : null,
    hasMore,
    totalCount: result.items.length,
    freeCount: result.freeCount,
    regionOptions: result.regionOptions,
  };
};

export async function GET(request: Request) {
  const requestStartedAt = performance.now();
  const correlation = resolveRequestCorrelation(request);
  const url = new URL(request.url);
  const searchParams = url.searchParams;
  const categoryValue = searchParams.get('category') ?? 'all';
  const category = VALID_CATEGORIES.includes(categoryValue as CultureCategoryKey)
    ? (categoryValue as CultureCategoryKey)
    : 'all';
  const sortValue = searchParams.get('sort');
  const sortMode: MapSortMode = sortValue === 'distance' ? 'distance' : 'date';
  const latParam = searchParams.get('lat');
  const lngParam = searchParams.get('lng');
  const userLat = latParam ? Number(latParam) : null;
  const userLng = lngParam ? Number(lngParam) : null;

  const filters = normalizeCultureFeedFilters({
    searchQuery: searchParams.get('q') ?? '',
    category,
    region: searchParams.get('region') ?? 'all',
    freeOnly: parseBoolean(searchParams.get('free')),
    dateFrom: searchParams.get('from'),
    dateTo: searchParams.get('to'),
    sortMode,
    userLat: typeof userLat === 'number' && Number.isFinite(userLat) ? userLat : null,
    userLng: typeof userLng === 'number' && Number.isFinite(userLng) ? userLng : null,
  });
  const filterKey = createCultureFeedFilterKey(filters);
  const limit = parsePositiveInteger(searchParams.get('limit'), DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  const cursor = decodeCursor(searchParams.get('cursor'));

  if (searchParams.has('cursor') && !cursor) {
    return NextResponse.json(
      { error: '유효하지 않은 문화 목록 커서입니다.' },
      { status: 400, headers: NO_STORE_CACHE_HEADERS }
    );
  }

  if (cursor && cursor.filters !== filterKey) {
    return NextResponse.json(
      { error: '문화 목록 필터가 변경되었습니다. 처음부터 다시 불러와주세요.' },
      { status: 409, headers: NO_STORE_CACHE_HEADERS }
    );
  }

  const readStartedAt = performance.now();
  const readModel = await getCulturePublicListSnapshot(await getRuntimeDeps(), {
    withSearchText: Boolean(filters.searchQuery),
  });
  const readDurationMs = performance.now() - readStartedAt;
  if (readModel) {
    const snapshotRevision = createCultureFeedSnapshotRevision(readModel.cachedAt, readModel.items);
    if (cursor && cursor.snapshot !== snapshotRevision) {
      return NextResponse.json(
        { error: '문화 목록이 업데이트되어 처음부터 다시 불러옵니다.' },
        { status: 409, headers: NO_STORE_CACHE_HEADERS }
      );
    }

    const computeStartedAt = performance.now();
    const page = buildPageFromSnapshot(readModel.items, filters, cursor, limit, snapshotRevision);
    const computeDurationMs = performance.now() - computeStartedAt;
    const cacheHeaders =
      filters.sortMode === 'distance' ? NO_STORE_CACHE_HEADERS : responseHeaders(readModel.source);
    const headers = withServerTiming(cacheHeaders, [
      { name: 'read-model', durationMs: readDurationMs, description: readModel.source },
      { name: 'feed-compute', durationMs: computeDurationMs },
      { name: 'total', durationMs: performance.now() - requestStartedAt },
    ]);
    const durationMs = performance.now() - requestStartedAt;
    logPublicRequestObservation({
      correlation,
      route: 'GET /api/cultures/feed',
      status: 200,
      durationMs,
      dataSource: readModel.source,
    });
    return NextResponse.json(page, { headers });
  }

  logPublicRequestObservation({
    correlation,
    route: 'GET /api/cultures/feed',
    status: 503,
    durationMs: performance.now() - requestStartedAt,
    dataSource: 'kv-read-model-missing',
  });
  return NextResponse.json(
    { error: '문화 목록 read model이 아직 준비되지 않았습니다. 잠시 후 다시 시도해주세요.' },
    {
      status: 503,
      headers: { ...NO_STORE_CACHE_HEADERS, 'X-Culture-Data-Source': 'kv-read-model-missing' },
    }
  );
}

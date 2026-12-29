import { normalizeCultureFeedFilters } from '@/services/cultureFeed';
import { getCulturePublicListSnapshot } from '@/services/cultureList';
import { buildCultureMapResponseFromSnapshot } from '@/services/cultureMap';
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
import type { CultureMapBounds } from '@/types/culture';
import { CultureCategoryKey } from '@/utils/cultureCategory';

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES: CultureCategoryKey[] = ['all', 'education', 'exhibition', 'performance', 'festival'];

const parseFiniteNumber = (value: string | null) => {
  if (value === null || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseBounds = (searchParams: URLSearchParams): CultureMapBounds | null => {
  const swLat = parseFiniteNumber(searchParams.get('swLat'));
  const swLng = parseFiniteNumber(searchParams.get('swLng'));
  const neLat = parseFiniteNumber(searchParams.get('neLat'));
  const neLng = parseFiniteNumber(searchParams.get('neLng'));

  if (swLat === null || swLng === null || neLat === null || neLng === null) return null;
  if (swLat < -90 || neLat > 90 || swLng < -180 || neLng > 180) return null;
  if (swLat > neLat || swLng > neLng) return null;

  return { swLat, swLng, neLat, neLng };
};

const parseBoolean = (value: string | null) => value === '1' || value === 'true';

const parseMapLevel = (value: string | null) => {
  const parsed = parseFiniteNumber(value);
  if (parsed === null) return undefined;
  return Math.min(14, Math.max(1, Math.round(parsed)));
};

const responseHeaders = (source = 'kv-read-model') =>
  createPublicEdgeCacheHeaders({
    ...CULTURE_CACHE_POLICY.viewport,
    source,
    tags: [CULTURE_EDGE_CACHE_TAGS.all, CULTURE_EDGE_CACHE_TAGS.list],
  });

export async function GET(request: Request) {
  const requestStartedAt = performance.now();
  const correlation = resolveRequestCorrelation(request);
  const url = new URL(request.url);
  const bounds = parseBounds(url.searchParams);

  if (!bounds) {
    return NextResponse.json(
      { error: '현재 지도 영역 좌표가 올바르지 않습니다.' },
      { status: 400, headers: NO_STORE_CACHE_HEADERS }
    );
  }

  const categoryValue = url.searchParams.get('category') ?? 'all';
  const category = VALID_CATEGORIES.includes(categoryValue as CultureCategoryKey)
    ? (categoryValue as CultureCategoryKey)
    : 'all';
  const filters = normalizeCultureFeedFilters({
    searchQuery: url.searchParams.get('q') ?? '',
    category,
    region: url.searchParams.get('region') ?? 'all',
    freeOnly: parseBoolean(url.searchParams.get('free')),
    dateFrom: url.searchParams.get('from'),
    dateTo: url.searchParams.get('to'),
  });
  const level = parseMapLevel(url.searchParams.get('level'));

  const readStartedAt = performance.now();
  const readModel = await getCulturePublicListSnapshot(await getRuntimeDeps(), {
    withSearchText: Boolean(filters.searchQuery),
  });
  const readDurationMs = performance.now() - readStartedAt;
  if (readModel) {
    const computeStartedAt = performance.now();
    const result = buildCultureMapResponseFromSnapshot(readModel.items, { filters, bounds, level });
    const computeDurationMs = performance.now() - computeStartedAt;
    const durationMs = performance.now() - requestStartedAt;
    logPublicRequestObservation({
      correlation,
      route: 'GET /api/cultures/viewport',
      status: 200,
      durationMs,
      dataSource: readModel.source,
    });
    return NextResponse.json(result, {
      headers: withServerTiming(responseHeaders(readModel.source), [
        { name: 'read-model', durationMs: readDurationMs, description: readModel.source },
        { name: 'viewport-compute', durationMs: computeDurationMs },
        { name: 'total', durationMs: performance.now() - requestStartedAt },
      ]),
    });
  }

  logPublicRequestObservation({
    correlation,
    route: 'GET /api/cultures/viewport',
    status: 503,
    durationMs: performance.now() - requestStartedAt,
    dataSource: 'kv-read-model-missing',
  });
  return NextResponse.json(
    { error: '지도 read model이 아직 준비되지 않았습니다. 잠시 후 다시 시도해주세요.' },
    {
      status: 503,
      headers: { ...NO_STORE_CACHE_HEADERS, 'X-Culture-Data-Source': 'kv-read-model-missing' },
    }
  );
}

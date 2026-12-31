import type { RuntimeDeps } from '@/server/runtimeTypes';
import { logEvent } from '@/server/structuredLog';
import {
  readLatestCultureSyncRun,
  readLatestSuccessfulCultureSyncRun,
} from '@/services/cultureSyncRunRepository';
import {
  type D1Binding,
  KOREA_LAT_MAX,
  KOREA_LAT_MIN,
  KOREA_LNG_MAX,
  KOREA_LNG_MIN,
  toCount,
} from '@/services/cultureSyncTypes';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

export const MAX_SYNC_AGE_HOURS = 36;

export interface PublicSourceSummary {
  source: string;
  /** Null when the source needs no key of its own. */
  keyConfigured: boolean | null;
  activeCount: number;
}

export interface PublicAccessibilitySummary {
  checkedAt: string | null;
  matchedEvents: number;
  matchedVenues: number;
}

const getAgeHours = (value: string | null, now: Date) => {
  if (!value) return null;
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return null;
  return Math.max(0, (now.getTime() - timestamp) / (60 * 60 * 1000));
};

const readActiveCatalogCounts = async (d1: D1Binding, now: Date) => {
  const result = await d1
    .prepare(
      `SELECT
         COUNT(*) AS totalCount,
         SUM(CASE WHEN source_key LIKE 'seoul:%' THEN 1 ELSE 0 END) AS seoulCount,
         SUM(CASE WHEN source_key LIKE 'kopis:%' THEN 1 ELSE 0 END) AS kopisCount,
         SUM(CASE WHEN source_key LIKE 'daegu:%' THEN 1 ELSE 0 END) AS daeguCount
       FROM cultures
       WHERE is_active = 1
         AND lat IS NOT NULL
         AND lng IS NOT NULL
         AND start_date IS NOT NULL
         AND end_date IS NOT NULL
         AND (
           (lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?)
           OR (lng BETWEEN ? AND ? AND lat BETWEEN ? AND ?)
         )
         AND end_date >= ?`
    )
    .bind(
      KOREA_LAT_MIN,
      KOREA_LAT_MAX,
      KOREA_LNG_MIN,
      KOREA_LNG_MAX,
      KOREA_LAT_MIN,
      KOREA_LAT_MAX,
      KOREA_LNG_MIN,
      KOREA_LNG_MAX,
      getKoreaDateStartIso(now)
    )
    .all();

  const row = result.results?.[0];
  return {
    totalCount: toCount(row?.totalCount),
    seoulCount: toCount(row?.seoulCount),
    kopisCount: toCount(row?.kopisCount),
    daeguCount: toCount(row?.daeguCount),
  };
};

const readAccessibilitySummary = async (d1: D1Binding): Promise<PublicAccessibilitySummary | null> => {
  const [dayResult, countsResult] = await Promise.all([
    d1
      .prepare('SELECT synced_at AS syncedAt FROM culture_accessibility_days ORDER BY day DESC LIMIT 1')
      .all(),
    d1
      .prepare(
        `SELECT
           SUM(CASE WHEN basis = 'event' THEN 1 ELSE 0 END) AS matchedEvents,
           SUM(CASE WHEN basis = 'venue' THEN 1 ELSE 0 END) AS matchedVenues
         FROM culture_accessibility
         WHERE fields_json <> '{}'`
      )
      .all(),
  ]);

  const syncedAt = dayResult.results?.[0]?.syncedAt;
  const checkedAt = typeof syncedAt === 'string' && syncedAt ? syncedAt : null;
  const countsRow = countsResult.results?.[0];
  const matchedEvents = toCount(countsRow?.matchedEvents);
  const matchedVenues = toCount(countsRow?.matchedVenues);

  if (!checkedAt && matchedEvents === 0 && matchedVenues === 0) return null;
  return { checkedAt, matchedEvents, matchedVenues };
};

const buildSources = (
  sourceKeys: RuntimeDeps['sourceKeys'],
  counts = { seoulCount: 0, kopisCount: 0, daeguCount: 0 }
): PublicSourceSummary[] => [
  { source: 'seoul', keyConfigured: sourceKeys?.seoul ?? false, activeCount: counts.seoulCount },
  { source: 'kopis', keyConfigured: sourceKeys?.kopis ?? false, activeCount: counts.kopisCount },
  { source: 'daegu', keyConfigured: null, activeCount: counts.daeguCount },
];

export const getPublicHealthReport = async (deps: RuntimeDeps, now: Date = new Date()) => {
  const queryStartedAt = performance.now();
  const checkedAt = now.toISOString();

  if (!deps.d1) {
    return {
      httpStatus: 503 as const,
      dataSource: 'd1-unavailable' as const,
      queryDurationMs: performance.now() - queryStartedAt,
      body: {
        ok: false as const,
        status: 'unavailable' as const,
        checkedAt,
        servingSource: 'd1' as const,
        databaseStatus: 'unavailable' as const,
        reason: 'd1-binding-missing' as const,
        message: 'D1 데이터베이스 바인딩을 사용할 수 없습니다.',
        itemCount: 0,
        lastSyncedAt: null,
        latestSync: null,
        accessibilitySync: null,
        sources: buildSources(deps.sourceKeys),
      },
    };
  }

  let counts: Awaited<ReturnType<typeof readActiveCatalogCounts>>;
  let latestRun: Awaited<ReturnType<typeof readLatestCultureSyncRun>>;
  let latestSuccess: Awaited<ReturnType<typeof readLatestSuccessfulCultureSyncRun>>;
  let accessibilitySync: PublicAccessibilitySummary | null;

  try {
    [counts, latestRun, latestSuccess, accessibilitySync] = await Promise.all([
      readActiveCatalogCounts(deps.d1, now),
      readLatestCultureSyncRun(deps.d1),
      readLatestSuccessfulCultureSyncRun(deps.d1),
      readAccessibilitySummary(deps.d1),
    ]);
  } catch (error) {
    logEvent('error', 'culture.health.query_failed', {}, error);
    return {
      httpStatus: 503 as const,
      dataSource: 'd1-unavailable' as const,
      queryDurationMs: performance.now() - queryStartedAt,
      body: {
        ok: false as const,
        status: 'unavailable' as const,
        checkedAt,
        servingSource: 'd1' as const,
        databaseStatus: 'error' as const,
        reason: 'd1-query-failed' as const,
        message: 'D1 데이터베이스 상태를 확인할 수 없습니다.',
        itemCount: 0,
        lastSyncedAt: null,
        latestSync: null,
        accessibilitySync: null,
        sources: buildSources(deps.sourceKeys),
      },
    };
  }

  const queryDurationMs = performance.now() - queryStartedAt;
  const sources = buildSources(deps.sourceKeys, counts);
  const itemCount = counts.totalCount;

  const effectiveRun =
    latestRun?.status === 'running' && latestSuccess ? latestSuccess : (latestRun ?? latestSuccess);
  const syncCompletedAt = latestSuccess?.completedAt ?? effectiveRun?.completedAt ?? null;
  const syncAgeHours = getAgeHours(syncCompletedAt, now);
  const latestSync = effectiveRun
    ? {
        status: effectiveRun.status,
        completedAt: syncCompletedAt,
        ageHours: syncAgeHours,
      }
    : null;

  if (itemCount === 0) {
    return {
      httpStatus: 503 as const,
      dataSource: 'd1' as const,
      queryDurationMs,
      body: {
        ok: false as const,
        status: 'unavailable' as const,
        checkedAt,
        servingSource: 'd1' as const,
        databaseStatus: 'connected' as const,
        reason: 'catalog-empty' as const,
        message: '공개 가능한 문화행사 데이터가 없습니다.',
        itemCount: 0,
        lastSyncedAt: syncCompletedAt,
        latestSync,
        accessibilitySync,
        sources,
      },
    };
  }

  const syncFailed = effectiveRun?.status === 'failed';
  const syncFresh = !syncFailed && syncAgeHours !== null && syncAgeHours <= MAX_SYNC_AGE_HOURS;
  const reason = syncFailed
    ? ('sync-failed' as const)
    : syncAgeHours === null
      ? ('sync-age-unknown' as const)
      : !syncFresh
        ? ('sync-stale' as const)
        : null;

  return {
    httpStatus: 200 as const,
    dataSource: 'd1' as const,
    queryDurationMs,
    body: {
      ok: true as const,
      status: syncFresh ? ('healthy' as const) : ('degraded' as const),
      checkedAt,
      servingSource: 'd1' as const,
      databaseStatus: 'connected' as const,
      reason,
      message: syncFresh
        ? 'D1 데이터베이스와 TourAPI 동기화가 최신 상태입니다.'
        : syncFailed
          ? 'D1 데이터는 제공 중이나 최근 TourAPI 동기화가 실패했습니다.'
          : syncAgeHours === null
            ? 'D1 데이터는 제공 중이나 TourAPI 동기화 시각을 확인할 수 없습니다.'
            : 'D1 데이터는 제공 중이나 TourAPI 동기화가 오래되었습니다.',
      itemCount,
      lastSyncedAt: syncCompletedAt,
      latestSync,
      accessibilitySync,
      sources,
    },
  };
};

export type PublicHealthReport = Awaited<ReturnType<typeof getPublicHealthReport>>;

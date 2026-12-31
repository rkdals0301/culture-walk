import { refreshCultureListSnapshotCache } from '@/services/cultureList';
import { mapTourApiFestivalToCulture } from '@/services/cultureService';
import {
  type CultureSourceSyncStatus,
  writeCultureSourceSyncStatusCache,
  writeCultureSyncHealthMetadataCache,
} from '@/cache/kv';
import type { RuntimeDeps } from '@/server/runtimeTypes';
import { logEvent } from '@/server/structuredLog';

import { buildCultureSnapshotQualityReport } from './cultureDataQuality';
import { refreshStaleCachedTourApiDetails } from './cultureSyncDetails';
import {
  type AdditionalCultureSource,
  type AdditionalSourceSyncStats,
  syncAdditionalCultureSource,
} from './cultureAdditionalSourceSync';
import { deduplicateCultureRows, normalizeAndValidateCultureRows } from './cultureSyncNormalize';
import { reconcileCultureSnapshot } from './cultureSyncRepository';
import { completeCultureSyncRun, createCultureSyncRun, failCultureSyncRun } from './cultureSyncRunRepository';
import { fetchCulturesFromTourApi } from './cultureSyncSource';
import {
  D1Binding,
  INITIALIZE_LOCK_LEASE_LOST_MESSAGE,
  SyncResult,
  TourApiConfig,
  TourApiRequestOptions,
} from './cultureSyncTypes';

type SyncCulturesOptions = Pick<RuntimeDeps, 'cache'> & {
  trigger?: string;
  beforeEach?: () => Promise<boolean>;
  beforeApply?: () => Promise<void>;
  requestOptions?: TourApiRequestOptions;
  /** TourAPI 다음에 차례로 동기화할 출처. 앞선 출처에 있는 행사는 중복으로 제외합니다. */
  additionalSources?: readonly AdditionalCultureSource[];
};

export const syncCultures = async (
  config: TourApiConfig,
  d1: D1Binding,
  options: SyncCulturesOptions = {}
): Promise<SyncResult> => {
  const trigger = options.trigger?.trim().slice(0, 32) || 'manual';
  let runId: number | null = null;

  try {
    runId = await createCultureSyncRun(d1, trigger);
  } catch (error) {
    console.error('동기화 실행 이력 생성을 실패했습니다.', error);
  }

  try {
    const externalRows = await fetchCulturesFromTourApi(config, undefined, options.requestOptions);
    if (externalRows.length === 0) {
      throw new Error('외부 API에서 가져온 데이터가 없습니다.');
    }

    const mappedRows = externalRows.map(mapTourApiFestivalToCulture);
    const normalization = normalizeAndValidateCultureRows(mappedRows);
    const deduplicatedRows = deduplicateCultureRows(normalization.rows);
    const qualityReport = buildCultureSnapshotQualityReport({
      fetchedCount: externalRows.length,
      normalizedRows: normalization.rows,
      deduplicatedRows,
      invalidCoordinateCount: normalization.invalidCoordinateCount,
      invalidDateCount: normalization.invalidDateCount,
      missingRequiredFieldCount: normalization.missingRequiredFieldCount,
    });
    logEvent(
      qualityReport.warnings.length > 0 ? 'warn' : 'info',
      'culture.snapshot.quality',
      { ...qualityReport }
    );

    if (deduplicatedRows.length === 0) {
      throw new Error('검증과 중복 제거 이후 남은 문화 데이터가 없습니다.');
    }

    const snapshotStats = await reconcileCultureSnapshot(d1, deduplicatedRows, {
      beforeApply: options.beforeApply,
    });

    const preferredRows = [...deduplicatedRows];
    const additionalStats: AdditionalSourceSyncStats[] = [];
    const sourceStatuses: CultureSourceSyncStatus[] = [];
    for (const source of options.additionalSources ?? []) {
      const synced = await syncAdditionalCultureSource(
        source,
        d1,
        preferredRows,
        options
      );
      sourceStatuses.push(synced.status);
      if (!synced.stats) continue;
      preferredRows.push(...synced.rows);
      additionalStats.push(synced.stats);
    }

    // For the status page only, and a failed KV write does not throw.
    await writeCultureSourceSyncStatusCache(sourceStatuses, options.cache);

    // The D1 snapshot is already authoritative at this point. Cache warming is
    // best-effort so a temporary quota/network problem must not roll back a
    // successful synchronization.
    const publishList = async () => {
      try {
        await refreshCultureListSnapshotCache({ d1, cache: options.cache });
      } catch (error) {
        console.warn('문화 목록 KV snapshot 게시를 건너뜁니다.', error);
      }
    };
    await publishList();

    let refreshedDetailCount = 0;
    try {
      const detailRefresh = await refreshStaleCachedTourApiDetails(config, d1, {
        beforeEach: options.beforeEach,
        additionalSources: options.additionalSources,
      });
      refreshedDetailCount = detailRefresh.refreshed;
    } catch (error) {
      if (error instanceof Error && error.message === INITIALIZE_LOCK_LEASE_LOST_MESSAGE) {
        throw error;
      }
      console.warn('TourAPI 상세 캐시 보강을 건너뜁니다.', error);
    }

    if (refreshedDetailCount > 0) await publishList();

    if (options.beforeEach && !(await options.beforeEach())) {
      throw new Error(INITIALIZE_LOCK_LEASE_LOST_MESSAGE);
    }

    const result: SyncResult = {
      runId,
      fetched: externalRows.length,
      inserted: snapshotStats.inserted,
      updated: snapshotStats.updated,
      reactivated: snapshotStats.reactivated,
      deactivated: snapshotStats.deactivated,
      skipped: normalization.invalidDateCount + normalization.missingRequiredFieldCount,
      normalized: normalization.rows.length,
      deduplicated: deduplicatedRows.length,
      invalidCoordinates: normalization.invalidCoordinateCount,
      invalidDates: normalization.invalidDateCount,
      missingRequiredFields: normalization.missingRequiredFieldCount,
    };

    for (const stats of additionalStats) {
      for (const [key, value] of Object.entries(stats)) {
        result[key as keyof AdditionalSourceSyncStats] += value;
      }
    }

    if (runId !== null) {
      try {
        await completeCultureSyncRun(d1, runId, result);
      } catch (error) {
        console.error('동기화 성공 이력 저장에 실패했습니다.', error);
      }
    }

    const syncCompletedAt = new Date().toISOString();
    const syncHealthPublished = await writeCultureSyncHealthMetadataCache(
      { completedAt: syncCompletedAt },
      options.cache
    );
    if (!syncHealthPublished) {
      logEvent('warn', 'culture.sync_health.publish_failed', { runId, completedAt: syncCompletedAt });
    }

    return result;
  } catch (error) {
    if (runId !== null) {
      try {
        await failCultureSyncRun(d1, runId, error);
      } catch (logError) {
        console.error('동기화 실패 이력 저장에 실패했습니다.', logError);
      }
    }
    throw error;
  }
};

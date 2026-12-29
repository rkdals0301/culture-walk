import { logEvent } from '@/server/structuredLog';

import type { AdditionalCultureDetails, AdditionalCultureSource } from './cultureAdditionalSourceSync';
import { type CultureSourceKeyPrefix, TOUR_API_SOURCE_KEY_PREFIX, getTourApiContentId } from './cultureIdentity';
import {
  type StaleDetailRow,
  hasStaleCachedTourApiDetails,
  persistCultureDetailRefreshFailure,
  persistCultureDetailRefreshSuccess,
  readStaleCultureDetailRows,
} from './cultureSyncDetailRepository';
import {
  TourApiDeadlineExceededError,
  fetchTourApiFestivalDetails,
  isTourApiDeadlineExceededError,
} from './cultureSyncSource';
import {
  type D1Binding,
  INITIALIZE_LOCK_LEASE_LOST_MESSAGE,
  SOURCE_DETAIL_REFRESH_DEADLINE_MS,
  type TourApiConfig,
  type TourApiRequestOptions,
} from './cultureSyncTypes';

export { hasStaleCachedTourApiDetails };

const retryDelayMinutes = (failCount: number, sourceKey: string) => {
  const base = failCount <= 1 ? 10 : failCount === 2 ? 30 : Math.min(120 * 2 ** (failCount - 3), 24 * 60);
  let hash = 0;
  for (let index = 0; index < sourceKey.length; index += 1) hash = (hash * 31 + sourceKey.charCodeAt(index)) | 0;
  return Math.min(24 * 60, Math.max(1, Math.round(base * (0.9 + (Math.abs(hash) % 21) / 100))));
};

type DetailSource = {
  prefix: CultureSourceKeyPrefix;
  limit?: number;
  concurrency: number;
  fetchDetails: (sourceKey: string, options: TourApiRequestOptions) => Promise<AdditionalCultureDetails | null>;
};

// Seoul and Daegu answer details from the list they already hold, so only D1 writes are spread out.
const ADDITIONAL_DETAIL_REFRESH_LIMIT = 200;
const ADDITIONAL_DETAIL_CONCURRENCY = 4;
// The source is down. The next hourly run tries again.
const MAX_FAILED_BATCHES = 3;

const createTourApiDetailSource = (config: TourApiConfig): DetailSource => ({
  prefix: TOUR_API_SOURCE_KEY_PREFIX,
  // Each event already takes four requests at once.
  concurrency: 1,
  fetchDetails: async (sourceKey, options) => {
    const contentId = getTourApiContentId(sourceKey);
    return contentId ? { details: await fetchTourApiFestivalDetails(config, contentId, '15', options) } : null;
  },
});

const refreshCachedDetail = async (
  source: DetailSource,
  d1: D1Binding,
  row: StaleDetailRow,
  requestOptions: TourApiRequestOptions = {}
) => {
  const cultureId = Number(row.id);
  const sourceKey = row.sourceKey;

  if (!Number.isInteger(cultureId) || !sourceKey) return false;

  const result = await source.fetchDetails(sourceKey, requestOptions);
  // Retried later with a growing delay, so vanished events cannot fill every run.
  if (!result) throw new Error(`출처에 행사 상세가 없습니다. sourceKey=${sourceKey}`);
  const { details, location } = result;
  if (requestOptions.deadlineAt !== undefined && Date.now() >= requestOptions.deadlineAt) {
    throw new TourApiDeadlineExceededError('detail refresh');
  }
  if (!details.complete) {
    throw new Error(`행사 상세정보 일부 조회로 저장하지 않습니다. sourceKey=${sourceKey}`);
  }

  const syncedAt = new Date().toISOString();
  await persistCultureDetailRefreshSuccess(d1, row, details, syncedAt, location);

  return true;
};

export const refreshStaleCachedTourApiDetails = async (
  config: TourApiConfig,
  d1: D1Binding,
  options: {
    beforeEach?: () => Promise<boolean>;
    deadlineAt?: number;
    requestTimeoutMs?: number;
    additionalSources?: readonly AdditionalCultureSource[];
  } = {}
) => {
  if (options.deadlineAt !== undefined && Date.now() >= options.deadlineAt) {
    return { refreshed: 0, refreshedCultureIds: [] };
  }

  const ensureLease = async () => {
    if (options.beforeEach && !(await options.beforeEach())) throw new Error(INITIALIZE_LOCK_LEASE_LOST_MESSAGE);
  };
  const sources: DetailSource[] = [
    createTourApiDetailSource(config),
    ...(options.additionalSources ?? []).map(({ prefix, fetchDetails, detailLimit, detailConcurrency }) => ({
      prefix,
      fetchDetails,
      limit: detailLimit ?? ADDITIONAL_DETAIL_REFRESH_LIMIT,
      concurrency: detailConcurrency ?? ADDITIONAL_DETAIL_CONCURRENCY,
    })),
  ];
  const refreshedCultureIds: number[] = [];

  const refreshRow = async (source: DetailSource, row: StaleDetailRow, requestOptions: TourApiRequestOptions) => {
    try {
      const refreshed = await refreshCachedDetail(source, d1, row, requestOptions);
      if (refreshed) refreshedCultureIds.push(Number(row.id));
      return refreshed;
    } catch (error) {
      if (isTourApiDeadlineExceededError(error)) return false;

      const sourceKey = String(row.sourceKey ?? '');
      const failCount = Number(row.detailSyncFailCount ?? 0) + 1;
      const retryAt = new Date(Date.now() + retryDelayMinutes(failCount, sourceKey) * 60 * 1000).toISOString();
      const message = error instanceof Error ? error.message : '상세 API 요청 실패';
      await persistCultureDetailRefreshFailure(d1, sourceKey, failCount, retryAt, message);
      logEvent('warn', 'culture.detail_refresh.retry_scheduled', { sourceKey, failCount, retryAt }, error);
      return false;
    }
  };

  for (const source of sources) {
    // Each source has its own time, so a slow one does not hold back the others.
    const deadlineAt = options.deadlineAt ?? Date.now() + SOURCE_DETAIL_REFRESH_DEADLINE_MS;
    const requestOptions: TourApiRequestOptions = { deadlineAt, requestTimeoutMs: options.requestTimeoutMs };
    const rows = await readStaleCultureDetailRows(d1, source.prefix, source.limit);
    let failedBatches = 0;
    for (let index = 0; index < rows.length && Date.now() < deadlineAt; index += source.concurrency) {
      await ensureLease();
      const results = await Promise.all(
        rows.slice(index, index + source.concurrency).map(row => refreshRow(source, row, requestOptions))
      );
      failedBatches = results.includes(true) ? 0 : failedBatches + 1;
      if (failedBatches >= MAX_FAILED_BATCHES) break;
    }
  }

  return { refreshed: refreshedCultureIds.length, refreshedCultureIds };
};

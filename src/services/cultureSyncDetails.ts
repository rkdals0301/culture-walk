import type { CultureCacheBinding } from '@/server/runtimeTypes';
import { logEvent } from '@/server/structuredLog';
import { refreshCultureListSnapshotCache } from '@/services/cultureList';

import type { AdditionalCultureDetails, AdditionalCultureSource } from './cultureAdditionalSourceSync';
import { publishCurrentCultureDetailReadModels } from './cultureDetailReadModelPublisher';
import { type CultureSourceKeyPrefix, TOUR_API_SOURCE_KEY_PREFIX, getTourApiContentId } from './cultureIdentity';
import {
  type StaleDetailRow,
  hasStaleCachedTourApiDetails,
  persistCultureDetailRefreshFailure,
  persistCultureDetailRefreshSuccess,
  readStaleCultureDetailRows,
  requestCultureDetailRefresh,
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

export { hasStaleCachedTourApiDetails, publishCurrentCultureDetailReadModels, requestCultureDetailRefresh };

export const refreshCulturePublicReadModelsAfterDetailRefresh = async (
  d1: D1Binding,
  cache?: CultureCacheBinding,
  refreshedCultureIds: readonly number[] = []
) => {
  const listPublication = await refreshCultureListSnapshotCache({ d1, cache });
  if (!listPublication.published) return { ...listPublication, detailReadModel: null };

  const detailReadModel = await publishCurrentCultureDetailReadModels(
    d1,
    cache,
    listPublication.revisions,
    refreshedCultureIds
  );
  return { ...listPublication, detailReadModel };
};

const retryDelayMinutes = (failCount: number, sourceKey: string) => {
  const base = failCount <= 1 ? 10 : failCount === 2 ? 30 : Math.min(120 * 2 ** (failCount - 3), 24 * 60);
  let hash = 0;
  for (let index = 0; index < sourceKey.length; index += 1) hash = (hash * 31 + sourceKey.charCodeAt(index)) | 0;
  return Math.min(24 * 60, Math.max(1, Math.round(base * (0.9 + (Math.abs(hash) % 21) / 100))));
};

type DetailSource = {
  prefix: CultureSourceKeyPrefix;
  limit?: number;
  fetchDetails: (sourceKey: string, options: TourApiRequestOptions) => Promise<AdditionalCultureDetails | null>;
};

// Hourly, to spread out D1 and KV writes: a first import of several hundred
// events is filled in within a day.
const ADDITIONAL_DETAIL_REFRESH_LIMIT = 30;

const createTourApiDetailSource = (config: TourApiConfig): DetailSource => ({
  prefix: TOUR_API_SOURCE_KEY_PREFIX,
  fetchDetails: async (sourceKey, options) => {
    const contentId = getTourApiContentId(sourceKey);
    return contentId ? { details: await fetchTourApiFestivalDetails(config, contentId, '15', options) } : null;
  },
});

const refreshCachedDetail = async (
  source: DetailSource,
  d1: D1Binding,
  row: StaleDetailRow,
  beforeWrite?: () => Promise<boolean>,
  requestOptions: TourApiRequestOptions = {}
) => {
  const cultureId = Number(row.id);
  const sourceKey = row.sourceKey;

  if (!Number.isInteger(cultureId) || !sourceKey) return false;

  const result = await source.fetchDetails(sourceKey, requestOptions);
  if (!result) return false;
  const { details, location } = result;
  if (requestOptions.deadlineAt !== undefined && Date.now() >= requestOptions.deadlineAt) {
    throw new TourApiDeadlineExceededError('detail refresh');
  }
  if (!details.complete) {
    throw new Error(`행사 상세정보 일부 조회로 저장하지 않습니다. sourceKey=${sourceKey}`);
  }

  if (beforeWrite && !(await beforeWrite())) {
    throw new Error(INITIALIZE_LOCK_LEASE_LOST_MESSAGE);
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
  const deadlineAt = Number.isFinite(options.deadlineAt)
    ? Number(options.deadlineAt)
    : Date.now() + SOURCE_DETAIL_REFRESH_DEADLINE_MS;
  const requestOptions: TourApiRequestOptions = { deadlineAt, requestTimeoutMs: options.requestTimeoutMs };
  if (Date.now() >= deadlineAt) {
    return { refreshed: 0, refreshedCultureIds: [] };
  }

  const sources: DetailSource[] = [
    createTourApiDetailSource(config),
    ...(options.additionalSources ?? []).map(({ prefix, fetchDetails, detailLimit }) => ({
      prefix,
      fetchDetails,
      limit: detailLimit ?? ADDITIONAL_DETAIL_REFRESH_LIMIT,
    })),
  ];
  const pending: Array<{ source: DetailSource; row: StaleDetailRow }> = [];
  for (const source of sources) {
    const rows = await readStaleCultureDetailRows(d1, source.prefix, source.limit);
    pending.push(...rows.map(row => ({ source, row })));
  }
  let refreshed = 0;
  const refreshedCultureIds: number[] = [];

  for (const { source, row } of pending) {
    if (Date.now() >= deadlineAt) break;
    if (options.beforeEach && !(await options.beforeEach())) {
      throw new Error(INITIALIZE_LOCK_LEASE_LOST_MESSAGE);
    }
    try {
      const cultureId = Number(row.id);
      const didRefresh = await refreshCachedDetail(source, d1, row, options.beforeEach, requestOptions);
      if (didRefresh) {
        refreshed += 1;
        if (Number.isInteger(cultureId) && cultureId > 0) refreshedCultureIds.push(cultureId);
      }
    } catch (error) {
      if (error instanceof Error && error.message === INITIALIZE_LOCK_LEASE_LOST_MESSAGE) throw error;
      if (isTourApiDeadlineExceededError(error)) break;

      if (options.beforeEach && !(await options.beforeEach())) {
        throw new Error(INITIALIZE_LOCK_LEASE_LOST_MESSAGE);
      }

      const sourceKey = String(row.sourceKey ?? '');
      const failCount = Number(row.detailSyncFailCount ?? 0) + 1;
      const retryAt = new Date(Date.now() + retryDelayMinutes(failCount, sourceKey) * 60 * 1000).toISOString();
      const message = error instanceof Error ? error.message : '상세 API 요청 실패';
      await persistCultureDetailRefreshFailure(d1, sourceKey, failCount, retryAt, message);
      logEvent('warn', 'culture.detail_refresh.retry_scheduled', { sourceKey, failCount, retryAt }, error);
    }
  }

  return { refreshed, refreshedCultureIds };
};

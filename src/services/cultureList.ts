import {
  type CultureCacheBinding,
  type CultureSearchIndex,
  readCultureReadModelCache,
  readCultureSearchIndexCache,
  writeCultureReadModelCache,
} from '@/cache/kv';
import { assessCultureReadModelBudget } from '@/server/readModelBudget';
import type { RuntimeDeps } from '@/server/runtimeTypes';
import { logEvent } from '@/server/structuredLog';
import { queryCultureListFromD1 } from '@/services/cultureListRepository';
import type { D1Binding } from '@/services/cultureSyncTypes';
import type { CultureListItem, CultureSearchableListItem } from '@/types/culture';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

export type CultureListSnapshotSource = 'kv-read-model' | 'd1-read-through';

export interface CultureListSnapshot {
  items: CultureSearchableListItem[];
  source: CultureListSnapshotSource;
  cachedAt: string | null;
}

export const filterCurrentCultureListItems = (items: readonly CultureListItem[], referenceDate: Date = new Date()) => {
  const koreaToday = new Date(getKoreaDateStartIso(referenceDate)).getTime();

  return items.filter(item => {
    const endDate = new Date(item.endDate).getTime();
    return Number.isFinite(endDate) && endDate >= koreaToday;
  });
};

export const readCultureReadModelSnapshot = async (
  cache: CultureCacheBinding | undefined
): Promise<CultureListSnapshot | null> => {
  const readModel = await readCultureReadModelCache(cache);
  if (!readModel) return null;

  return {
    items: filterCurrentCultureListItems(readModel.items),
    source: 'kv-read-model',
    cachedAt: readModel.cachedAt,
  };
};

export const refreshCultureListSnapshotCache = async (options: { cache?: CultureCacheBinding; d1: D1Binding }) => {
  const startedAt = Date.now();
  const { items, searchIndex } = await queryCultureListFromD1(options.d1);
  const queryDurationMs = Date.now() - startedAt;

  const publishStartedAt = Date.now();
  const readModel = await writeCultureReadModelCache(items, searchIndex, options.cache);
  const publishDurationMs = Date.now() - publishStartedAt;
  const budget = assessCultureReadModelBudget(readModel.serializedBytes, items.length);
  const level = !readModel.published || budget.status === 'watch' || budget.status === 'exceeded' ? 'warn' : 'info';
  logEvent(level, 'culture.read_model.publish', {
    published: readModel.published,
    metadataPublished: readModel.metadataPublished,
    itemCount: items.length,
    serializedBytes: readModel.serializedBytes,
    searchBytes: readModel.searchBytes,
    bytesPerItem: items.length > 0 ? Math.round(readModel.serializedBytes / items.length) : 0,
    budgetStatus: budget.status,
    budgetUtilizationPercent: budget.utilizationPercent,
    budgetMaxBytes: budget.maxBytes,
    estimatedItemsAtBudget: budget.estimatedItemsAtBudget,
    cachedAt: readModel.cachedAt,
    queryDurationMs,
    publishDurationMs,
    durationMs: Date.now() - startedAt,
  });
  return {
    items,
    searchIndex,
    cachedAt: readModel.cachedAt,
    published: readModel.published,
  };
};

type CultureListWithSearchIndex = CultureListSnapshot & { searchIndex: CultureSearchIndex };

let cultureListReadThroughPromise: Promise<CultureListWithSearchIndex | null> | null = null;

const readCultureListFromD1AndWarmCache = async (
  d1: D1Binding,
  cache?: CultureCacheBinding
): Promise<CultureListWithSearchIndex | null> => {
  try {
    const publication = await refreshCultureListSnapshotCache({ d1, cache });
    if (!publication.items.length) return null;

    return {
      items: filterCurrentCultureListItems(publication.items),
      source: 'd1-read-through',
      cachedAt: publication.published ? publication.cachedAt : null,
      searchIndex: publication.searchIndex,
    };
  } catch (error) {
    logEvent('error', 'culture.read_model.read_through_failed', {}, error);
    return null;
  }
};

const withSearchText = (
  snapshot: CultureListSnapshot,
  searchIndex: CultureSearchIndex | null
): CultureListSnapshot => ({
  ...snapshot,
  items: snapshot.items.map(item => ({ ...item, searchText: searchIndex?.get(item.id) })),
});

/**
 * Public list reads stay KV-first. On a KV miss, Paid D1 acts as a read-through
 * recovery source and the successful result is published back to KV. Runtime
 * misses share one in-flight rebuild so a cold cache does not stampede D1.
 * Ask for the search text only when answering a search: it is the larger part.
 */
export const getCulturePublicListSnapshot = async (
  { cache, d1 }: RuntimeDeps,
  options: { withSearchText?: boolean } = {}
): Promise<CultureListSnapshot | null> => {
  const [cached, searchIndex] = await Promise.all([
    readCultureReadModelSnapshot(cache),
    options.withSearchText ? readCultureSearchIndexCache(cache) : null,
  ]);
  if (cached) return options.withSearchText ? withSearchText(cached, searchIndex) : cached;

  if (!d1) return null;

  if (!cultureListReadThroughPromise) {
    cultureListReadThroughPromise = readCultureListFromD1AndWarmCache(d1, cache).finally(() => {
      cultureListReadThroughPromise = null;
    });
  }

  const rebuilt = await cultureListReadThroughPromise;
  if (!rebuilt) return null;
  const { searchIndex: rebuiltIndex, ...snapshot } = rebuilt;
  return options.withSearchText ? withSearchText(snapshot, rebuiltIndex) : snapshot;
};

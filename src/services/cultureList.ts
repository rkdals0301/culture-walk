import type { RuntimeDeps } from '@/server/runtimeTypes';
import { logEvent } from '@/server/structuredLog';
import { queryCultureListFromD1 } from '@/services/cultureListRepository';
import type { D1Binding } from '@/services/cultureSyncTypes';
import type { CultureListItem, CultureSearchableListItem } from '@/types/culture';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

export type CultureListSnapshotSource = 'd1';

export type CultureSearchIndex = ReadonlyMap<number, string>;

export interface CultureListSnapshot {
  items: CultureSearchableListItem[];
  source: CultureListSnapshotSource;
  cachedAt: string | null;
}

const CULTURE_LIST_MEMORY_TTL_MS = 60 * 1000;

interface CachedCultureList {
  items: CultureListItem[];
  searchIndex: CultureSearchIndex;
  expiresAt: number;
}

const memoryEntries = new WeakMap<D1Binding, CachedCultureList>();
const pendingReads = new WeakMap<D1Binding, Promise<CachedCultureList | null>>();
const invalidationVersions = new WeakMap<D1Binding, number>();

export const filterCurrentCultureListItems = (items: readonly CultureListItem[], referenceDate: Date = new Date()) => {
  const koreaToday = new Date(getKoreaDateStartIso(referenceDate)).getTime();

  return items.filter(item => {
    const endDate = new Date(item.endDate).getTime();
    return Number.isFinite(endDate) && endDate >= koreaToday;
  });
};

export const invalidateCultureListMemoryCache = (d1?: D1Binding) => {
  if (!d1) return;
  invalidationVersions.set(d1, (invalidationVersions.get(d1) ?? 0) + 1);
  memoryEntries.delete(d1);
};

const loadCultureListFromD1 = async (d1: D1Binding): Promise<CachedCultureList | null> => {
  const cached = memoryEntries.get(d1);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const pending = pendingReads.get(d1);
  if (pending) return pending;

  const startedVersion = invalidationVersions.get(d1) ?? 0;
  const startedAt = Date.now();
  const read = queryCultureListFromD1(d1)
    .then(({ items, searchIndex }) => {
      const currentItems = filterCurrentCultureListItems(items);
      logEvent('info', 'culture.list.query', {
        itemCount: currentItems.length,
        queryDurationMs: Date.now() - startedAt,
      });
      if (currentItems.length === 0) return null;

      const entry: CachedCultureList = {
        items: currentItems,
        searchIndex,
        expiresAt: Date.now() + CULTURE_LIST_MEMORY_TTL_MS,
      };
      if ((invalidationVersions.get(d1) ?? 0) === startedVersion) {
        memoryEntries.set(d1, entry);
      }
      return entry;
    })
    .catch(error => {
      logEvent('error', 'culture.list.query_failed', { durationMs: Date.now() - startedAt }, error);
      return null;
    })
    .finally(() => {
      pendingReads.delete(d1);
    });

  pendingReads.set(d1, read);
  return read;
};

/**
 * Public list reads query D1 directly and coalesce concurrent cold requests
 * inside the isolate for 60 seconds, while Cloudflare Edge Cache serves repeat
 * traffic across the edge.
 */
export const getCulturePublicListSnapshot = async (
  { d1 }: RuntimeDeps,
  options: { withSearchText?: boolean } = {}
): Promise<CultureListSnapshot | null> => {
  if (!d1) return null;

  const entry = await loadCultureListFromD1(d1);
  if (!entry) return null;

  const items = filterCurrentCultureListItems(entry.items);
  if (items.length === 0) return null;

  return {
    items: options.withSearchText
      ? items.map(item => ({ ...item, searchText: entry.searchIndex.get(item.id) }))
      : items,
    source: 'd1',
    cachedAt: null,
  };
};

import type { CultureCacheBinding } from '@/server/runtimeTypes';
import type { CultureEnglishSummary, CultureListItem } from '@/types/culture';

export type { CultureCacheBinding };

const CULTURE_READ_MODEL_CACHE_KEY = 'cultures:list:v2';
const CULTURE_SEARCH_INDEX_CACHE_KEY = 'cultures:search:v2';
const CULTURE_READ_MODEL_METADATA_KEY = 'cultures:read-model-meta:v1';
const CULTURE_SYNC_HEALTH_KEY = 'cultures:sync-health:v1';
const CULTURE_ACCESSIBILITY_SYNC_STATUS_KEY = 'cultures:accessibility-sync:v1';
const CULTURE_SOURCE_SYNC_STATUS_KEY = 'cultures:source-sync:v1';
const CULTURE_READ_MODEL_TTL_SECONDS = 60 * 60 * 24 * 14;
const CULTURE_READ_MODEL_MEMORY_TTL_MS = 10 * 60 * 1000;
const UTF8_ENCODER = new TextEncoder();
export interface CultureReadModel {
  cachedAt: string;
  items: CultureListItem[];
}
/** Normalized search text by event ID. Only searches need it, and it is several times larger than the list. */
export type CultureSearchIndex = ReadonlyMap<number, string>;
export interface CultureReadModelMetadata {
  cachedAt: string;
  itemCount: number;
  serializedBytes: number | null;
}
export interface CultureSyncHealthMetadata {
  completedAt: string;
}

export interface CultureAccessibilitySyncStatus {
  checkedAt: string;
  outcome: 'completed' | 'incomplete' | 'failed';
  /** Why it failed, without internal details. */
  reason: string | null;
  places: number;
  matchedEvents: number;
  matchedVenues: number;
}

/** The last collection of one source next to TourAPI, such as 서울시 문화행사 정보. */
export interface CultureSourceSyncStatus {
  source: string;
  checkedAt: string;
  outcome: 'completed' | 'failed';
  /** Why it failed, without internal details. */
  reason: string | null;
  /** Events the source returned. */
  fetched: number;
  /** Events kept after validation and removal of duplicates. */
  stored: number;
  /** Kept events with a position. Only these are public. */
  located: number;
}

/**
 * One event as an array: repeating the field names would double the size of the
 * list, which every Worker instance downloads and parses.
 */
type StoredCultureListRow = [
  id: number,
  classification: string,
  guName: string,
  isFree: string,
  lat: number,
  lng: number,
  mainImage: string,
  place: string,
  title: string,
  useFee: string,
  startDate: string,
  endDate: string,
  english: [source: CultureEnglishSummary['source'], title: string, place: string] | null,
];

type MemoryCache<T> = {
  entries: WeakMap<object, { value: T; expiresAt: number }>;
  pendingReads: WeakMap<object, Promise<T | null>>;
};

const createMemoryCache = <T>(): MemoryCache<T> => ({ entries: new WeakMap(), pendingReads: new WeakMap() });
const readModelMemory = createMemoryCache<CultureReadModel>();
const searchIndexMemory = createMemoryCache<CultureSearchIndex>();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const parseStoredDate = (value: unknown): Date | null => {
  const date = value instanceof Date ? new Date(value.getTime()) : typeof value === 'string' ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
};

const isPositiveSafeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

const isNonNegativeSafeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const toStoredCultureListRow = (item: CultureListItem): StoredCultureListRow => [
  item.id,
  item.classification,
  item.guName,
  item.isFree,
  item.lat,
  item.lng,
  item.mainImage,
  item.place,
  item.title,
  item.useFee,
  item.startDate.toISOString(),
  item.endDate.toISOString(),
  item.en ? [item.en.source, item.en.title, item.en.place] : null,
];

const parseStoredCultureListRow = (value: unknown): CultureListItem | null => {
  if (!Array.isArray(value)) return null;
  const [id, classification, guName, isFree, lat, lng, mainImage, place, title, useFee, start, end, english] =
    value as StoredCultureListRow;
  const texts = [classification, guName, isFree, mainImage, place, title, useFee];
  const startDate = parseStoredDate(start);
  const endDate = parseStoredDate(end);
  if (
    !isPositiveSafeInteger(id) ||
    !texts.every(text => typeof text === 'string') ||
    !isFiniteNumber(lat) ||
    !isFiniteNumber(lng) ||
    !startDate ||
    !endDate
  ) {
    return null;
  }
  const item = { id, classification, guName, isFree, lat, lng, mainImage, place, title, useFee, startDate, endDate };
  return english ? { ...item, en: { source: english[0], title: english[1], place: english[2] } } : item;
};

const parseCultureReadModel = (value: unknown): CultureReadModel | null => {
  if (!isRecord(value) || typeof value.cachedAt !== 'string' || !parseStoredDate(value.cachedAt)) return null;
  if (!Array.isArray(value.rows)) return null;
  const items: CultureListItem[] = [];
  for (const row of value.rows) {
    const item = parseStoredCultureListRow(row);
    if (!item) return null;
    items.push(item);
  }
  return { cachedAt: value.cachedAt, items };
};

const parseCultureSearchIndex = (value: unknown): CultureSearchIndex | null =>
  isRecord(value) && Array.isArray(value.texts) ? new Map(value.texts as Array<[number, string]>) : null;

export const serializeCultureReadModel = (cachedAt: string, items: readonly CultureListItem[]) =>
  JSON.stringify({ cachedAt, rows: items.map(toStoredCultureListRow) });

const parseCultureReadModelMetadata = (value: unknown): CultureReadModelMetadata | null =>
  isRecord(value) &&
  typeof value.cachedAt === 'string' &&
  parseStoredDate(value.cachedAt) !== null &&
  isNonNegativeSafeInteger(value.itemCount) &&
  (value.serializedBytes === null ||
    isNonNegativeSafeInteger(value.serializedBytes))
    ? {
        cachedAt: value.cachedAt,
        itemCount: value.itemCount,
        serializedBytes: value.serializedBytes,
      }
    : null;

const parseCultureSyncHealthMetadata = (value: unknown): CultureSyncHealthMetadata | null =>
  isRecord(value) && typeof value.completedAt === 'string' && parseStoredDate(value.completedAt) !== null
    ? { completedAt: value.completedAt }
    : null;

const parseCultureAccessibilitySyncStatus = (value: unknown): CultureAccessibilitySyncStatus | null =>
  isRecord(value) &&
  typeof value.checkedAt === 'string' &&
  parseStoredDate(value.checkedAt) !== null &&
  (value.outcome === 'completed' || value.outcome === 'incomplete' || value.outcome === 'failed') &&
  (value.reason === null || typeof value.reason === 'string') &&
  isNonNegativeSafeInteger(value.places) &&
  isNonNegativeSafeInteger(value.matchedEvents) &&
  isNonNegativeSafeInteger(value.matchedVenues)
    ? {
        checkedAt: value.checkedAt,
        outcome: value.outcome,
        reason: value.reason,
        places: value.places,
        matchedEvents: value.matchedEvents,
        matchedVenues: value.matchedVenues,
      }
    : null;

const parseCultureSourceSyncStatuses = (value: unknown): CultureSourceSyncStatus[] | null =>
  Array.isArray(value) &&
  value.every(
    status =>
      isRecord(status) &&
      typeof status.source === 'string' &&
      typeof status.checkedAt === 'string' &&
      parseStoredDate(status.checkedAt) !== null &&
      (status.outcome === 'completed' || status.outcome === 'failed') &&
      (status.reason === null || typeof status.reason === 'string') &&
      isNonNegativeSafeInteger(status.fetched) &&
      isNonNegativeSafeInteger(status.stored) &&
      isNonNegativeSafeInteger(status.located)
  )
    ? value
    : null;

const parseCacheValue = <T>(key: string, value: unknown | null, parse: (value: unknown) => T | null): T | null => {
  if (value === null) return null;
  const parsed = parse(value);
  if (parsed === null) console.error('[kv] invalid cached data', key);
  return parsed;
};

export const getUtf8ByteLength = (value: string) => UTF8_ENCODER.encode(value).byteLength;

export const readKvCache = async (key: string, cacheOverride?: CultureCacheBinding): Promise<unknown | null> => {
  const cache = cacheOverride;
  if (!cache) return null;

  try {
    return (await cache.get(key, 'json')) ?? null;
  } catch (error) {
    console.error('[kv] read failed', key, error);
    return null;
  }
};

const writeKvPayload = async (
  key: string,
  serialize: () => string,
  ttlSeconds: number,
  cacheOverride?: CultureCacheBinding
) => {
  const cache = cacheOverride;
  if (!cache) return false;

  try {
    await cache.put(key, serialize(), { expirationTtl: ttlSeconds });
    return true;
  } catch (error) {
    console.error('[kv] write failed', key, error);
    return false;
  }
};

export const writeKvCache = <T>(
  key: string, value: T, ttlSeconds: number, cacheOverride?: CultureCacheBinding
) => writeKvPayload(key, () => JSON.stringify(value), ttlSeconds, cacheOverride);

/** Keeps the parsed value for a minute per Worker instance, and shares one read between simultaneous requests. */
const readThroughMemory = async <T>(
  memory: MemoryCache<T>,
  key: string,
  parse: (value: unknown) => T | null,
  cache?: CultureCacheBinding
): Promise<T | null> => {
  if (!cache) return null;
  const memoryEntry = memory.entries.get(cache);
  if (memoryEntry && memoryEntry.expiresAt > Date.now()) return memoryEntry.value;
  const pending = memory.pendingReads.get(cache);
  if (pending) return pending;

  const read = readKvCache(key, cache)
    .then(stored => {
      const value = parseCacheValue(key, stored, parse);
      // A sync may publish while the old KV read is in flight. Its newer local
      // snapshot must win even when the remote read finishes last.
      const latest = memory.entries.get(cache);
      if (latest && latest !== memoryEntry) return latest.value;
      if (value) memory.entries.set(cache, { value, expiresAt: Date.now() + CULTURE_READ_MODEL_MEMORY_TTL_MS });
      return value;
    })
    .finally(() => {
      memory.pendingReads.delete(cache);
    });
  memory.pendingReads.set(cache, read);
  return read;
};

export const readCultureReadModelCache = (cache?: CultureCacheBinding) =>
  readThroughMemory(readModelMemory, CULTURE_READ_MODEL_CACHE_KEY, parseCultureReadModel, cache);

export const readCultureSearchIndexCache = (cache?: CultureCacheBinding) =>
  readThroughMemory(searchIndexMemory, CULTURE_SEARCH_INDEX_CACHE_KEY, parseCultureSearchIndex, cache);

export const readCultureReadModelMetadataCache = async (cacheOverride?: CultureCacheBinding) => {
  const value = await readKvCache(CULTURE_READ_MODEL_METADATA_KEY, cacheOverride);
  return parseCacheValue(CULTURE_READ_MODEL_METADATA_KEY, value, parseCultureReadModelMetadata);
};

export const writeCultureReadModelMetadataCache = async (
  metadata: CultureReadModelMetadata,
  cacheOverride?: CultureCacheBinding
) =>
  writeKvCache(
    CULTURE_READ_MODEL_METADATA_KEY,
    metadata,
    CULTURE_READ_MODEL_TTL_SECONDS,
    cacheOverride
  );

export const readCultureSyncHealthMetadataCache = async (cacheOverride?: CultureCacheBinding) => {
  const value = await readKvCache(CULTURE_SYNC_HEALTH_KEY, cacheOverride);
  return parseCacheValue(CULTURE_SYNC_HEALTH_KEY, value, parseCultureSyncHealthMetadata);
};

export const writeCultureSyncHealthMetadataCache = async (
  metadata: CultureSyncHealthMetadata,
  cacheOverride?: CultureCacheBinding
) => writeKvCache(CULTURE_SYNC_HEALTH_KEY, metadata, CULTURE_READ_MODEL_TTL_SECONDS, cacheOverride);

export const readCultureAccessibilitySyncStatusCache = async (cacheOverride?: CultureCacheBinding) => {
  const value = await readKvCache(CULTURE_ACCESSIBILITY_SYNC_STATUS_KEY, cacheOverride);
  return parseCacheValue(CULTURE_ACCESSIBILITY_SYNC_STATUS_KEY, value, parseCultureAccessibilitySyncStatus);
};

export const writeCultureAccessibilitySyncStatusCache = async (
  status: CultureAccessibilitySyncStatus,
  cacheOverride?: CultureCacheBinding
) => writeKvCache(CULTURE_ACCESSIBILITY_SYNC_STATUS_KEY, status, CULTURE_READ_MODEL_TTL_SECONDS, cacheOverride);

export const readCultureSourceSyncStatusCache = async (cacheOverride?: CultureCacheBinding) => {
  const value = await readKvCache(CULTURE_SOURCE_SYNC_STATUS_KEY, cacheOverride);
  return parseCacheValue(CULTURE_SOURCE_SYNC_STATUS_KEY, value, parseCultureSourceSyncStatuses);
};

export const writeCultureSourceSyncStatusCache = async (
  statuses: readonly CultureSourceSyncStatus[],
  cacheOverride?: CultureCacheBinding
) => writeKvCache(CULTURE_SOURCE_SYNC_STATUS_KEY, statuses, CULTURE_READ_MODEL_TTL_SECONDS, cacheOverride);

/**
 * The search index is written first: a list without it would answer searches from
 * titles and venues only, while an index ahead of its list does no harm.
 */
export const writeCultureReadModelCache = async (
  items: CultureListItem[],
  searchIndex: CultureSearchIndex,
  cache?: CultureCacheBinding
) => {
  const cachedAt = new Date().toISOString();
  const serialized = serializeCultureReadModel(cachedAt, items);
  const serializedBytes = getUtf8ByteLength(serialized);
  const readModel = { cachedAt, items } satisfies CultureReadModel;
  if (!cache) return { ...readModel, published: false, metadataPublished: false, serializedBytes, searchBytes: 0 };

  const expiresAt = Date.now() + CULTURE_READ_MODEL_MEMORY_TTL_MS;
  const searchSerialized = JSON.stringify({ cachedAt, texts: Array.from(searchIndex) });
  const searchPublished = await writeKvPayload(
    CULTURE_SEARCH_INDEX_CACHE_KEY,
    () => searchSerialized,
    CULTURE_READ_MODEL_TTL_SECONDS,
    cache
  );
  const published =
    searchPublished &&
    (await writeKvPayload(CULTURE_READ_MODEL_CACHE_KEY, () => serialized, CULTURE_READ_MODEL_TTL_SECONDS, cache));
  if (published) {
    readModelMemory.entries.set(cache, { value: readModel, expiresAt });
    searchIndexMemory.entries.set(cache, { value: searchIndex, expiresAt });
  }
  const metadataPublished = published
    ? await writeCultureReadModelMetadataCache({ cachedAt, itemCount: items.length, serializedBytes }, cache)
    : false;
  return {
    ...readModel,
    published,
    metadataPublished,
    serializedBytes,
    searchBytes: getUtf8ByteLength(searchSerialized),
  };
};

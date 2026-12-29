import { type CultureCacheBinding, serializeCultureReadModel } from '@/cache/kv';
import type { CultureListItem } from '@/types/culture';

export const LIST_KEY = 'cultures:list:v2';
export const SEARCH_KEY = 'cultures:search:v2';

export const createListItem = (overrides: Partial<CultureListItem> = {}): CultureListItem => ({
  id: 101,
  classification: '축제',
  guName: '서울 중구',
  isFree: '무료',
  lat: 37.56,
  lng: 126.98,
  mainImage: 'https://example.com/event.jpg',
  place: '서울광장',
  startDate: new Date('2099-09-10T00:00:00.000Z'),
  endDate: new Date('2099-09-12T00:00:00.000Z'),
  title: '테스트 축제',
  useFee: '무료',
  ...overrides,
});

/** The list as the KV binding returns it. */
export const createStoredList = (items: CultureListItem[], cachedAt = '2099-09-10T00:10:00.000Z'): unknown =>
  JSON.parse(serializeCultureReadModel(cachedAt, items));

export const createMemoryCache = (seed: Record<string, unknown> = {}) => {
  const store = new Map<string, unknown>(Object.entries(seed));
  const reads: string[] = [];
  const writes: string[] = [];
  const cache: CultureCacheBinding = {
    get: async key => {
      reads.push(key);
      return store.get(key) ?? null;
    },
    put: async (key, value) => {
      writes.push(key);
      store.set(key, JSON.parse(value));
    },
  };
  return { cache, store, reads, writes };
};

import {
  getUtf8ByteLength,
  readCultureReadModelCache,
  readCultureReadModelMetadataCache,
  type CultureCacheBinding,
  writeCultureReadModelCache,
} from '@/cache/kv';
import { refreshStaleCachedTourApiDetails } from '@/services/cultureSyncDetails';
import type { D1Binding, D1Statement } from '@/services/cultureSyncTypes';

import { createListItem, createStoredList, LIST_KEY } from './helpers/readModel';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('read model byte telemetry measures UTF-8 payload size', () => {
  const value = { title: '문화산책', items: [1, 2, 3] };

  assert.equal(getUtf8ByteLength(JSON.stringify(value)), Buffer.byteLength(JSON.stringify(value), 'utf8'));
});

test('read model rejects malformed rows instead of serving or caching them', async () => {
  const requestedKeys: string[] = [];
  const cache: CultureCacheBinding = {
    get: async key => {
      requestedKeys.push(key);
      if (key === LIST_KEY) {
        return {
          cachedAt: '2099-09-10T00:10:00.000Z',
          rows: [null],
        };
      }
      return null;
    },
    put: async () => undefined,
  };

  const readModel = await readCultureReadModelCache(cache);

  assert.equal(readModel, null);
  assert.deepEqual(requestedKeys, [LIST_KEY]);
});

const makeListItem = (title: string) => createListItem({ title });

test('KV JSON read model converts serialized date strings into validated dates', async () => {
  const cache: CultureCacheBinding = {
    get: async () => createStoredList([makeListItem('직렬화된 행사')]),
    put: async () => undefined,
  };

  const readModel = await readCultureReadModelCache(cache);

  assert.ok(readModel);
  assert.ok(readModel.items[0].startDate instanceof Date);
  assert.ok(readModel.items[0].endDate instanceof Date);
});

test('read model reuses the same KV binding from isolate memory for 60 seconds', async () => {
  let reads = 0;
  const cache: CultureCacheBinding = {
    get: async key => {
      reads += 1;
      return key === LIST_KEY
        ? createStoredList([makeListItem('메모리 캐시 행사')])
        : null;
    },
    put: async () => undefined,
  };

  const first = await readCultureReadModelCache(cache);
  const second = await readCultureReadModelCache(cache);

  assert.equal(first?.items[0].title, '메모리 캐시 행사');
  assert.equal(second?.items[0].title, '메모리 캐시 행사');
  assert.equal(reads, 1);
});

test('publishing a new read model immediately replaces isolate memory for that binding', async () => {
  let reads = 0;
  const cache: CultureCacheBinding = {
    get: async key => {
      reads += 1;
      return key === LIST_KEY
        ? createStoredList([makeListItem('이전 행사')])
        : null;
    },
    put: async () => undefined,
  };

  const before = await readCultureReadModelCache(cache);
  const publication = await writeCultureReadModelCache(
    [makeListItem('새 행사')],
    new Map(),
    cache
  );
  const after = await readCultureReadModelCache(cache);

  assert.equal(before?.items[0].title, '이전 행사');
  assert.equal(publication.published, true);
  assert.ok(publication.serializedBytes > 0);
  assert.equal(after?.items[0].title, '새 행사');
  assert.equal(reads, 1);
});

test('publishing a read model stores a lightweight health metadata envelope', async () => {
  const stored = new Map<string, unknown>();
  const cache: CultureCacheBinding = {
    get: async key => stored.get(key) ?? null,
    put: async (key, value) => {
      stored.set(key, JSON.parse(value));
    },
  };

  const publication = await writeCultureReadModelCache(
    [makeListItem('상태 확인 행사')],
    new Map(),
    cache
  );
  const metadata = await readCultureReadModelMetadataCache(cache);

  assert.equal(publication.published, true);
  assert.equal(publication.metadataPublished, true);
  assert.equal(metadata?.itemCount, 1);
  assert.equal(metadata?.cachedAt, publication.cachedAt);
  assert.equal(metadata?.serializedBytes, publication.serializedBytes);
});

test('detail refresh reports only successfully refreshed culture ids for precise edge purge', async () => {
  const originalFetch = globalThis.fetch;
  const staleRow = {
    id: 42,
    sourceKey: 'tourapi:123',
    registrationDate: '2026-07-01T00:00:00.000Z',
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-07-01T00:00:00.000Z',
    detailSyncFailCount: 0,
  };

  const createStatement = (query: string, values: unknown[] = []): D1Statement => ({
    bind: (...nextValues) => createStatement(query, nextValues),
    run: async () => ({}),
    all: async () => ({ results: query.includes('detailSyncFailCount') ? [staleRow] : [] }),
  });
  const d1: D1Binding = {
    prepare: query => createStatement(query),
    batch: async statements => statements.map(() => ({})),
  };

  globalThis.fetch = (async () =>
    Response.json({
      response: {
        header: { resultCode: '0000', resultMsg: 'OK' },
        body: { items: { item: [{}] }, totalCount: 1 },
      },
    })) as typeof fetch;

  try {
    const result = await refreshStaleCachedTourApiDetails(
      { baseUrl: 'https://apis.data.go.kr/B551011/KorService2', serviceKey: 'key' },
      d1
    );

    assert.equal(result.refreshed, 1);
    assert.deepEqual(result.refreshedCultureIds, [42]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('detail cron republishes the shared list and purges changed detail cache tags without wiping list', async () => {
  const scheduledJobs = await readFile(
    fileURLToPath(new URL('../src/server/cultureScheduledJobs.ts', import.meta.url)),
    'utf8'
  );

  assert.match(scheduledJobs, /refreshedCultureIds/);
  assert.match(scheduledJobs, /refreshCultureListSnapshotCache/);
  assert.match(scheduledJobs, /CULTURE_EDGE_CACHE_TAGS\.detail/);
  assert.match(scheduledJobs, /getCultureDetailEdgeCacheTag/);
});

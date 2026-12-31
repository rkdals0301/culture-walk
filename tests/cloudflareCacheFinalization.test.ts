import { refreshStaleCachedTourApiDetails } from '@/services/cultureSyncDetails';
import type { D1Binding, D1Statement } from '@/services/cultureSyncTypes';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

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

test('detail cron invalidates isolate memory and purges changed detail cache tags without wiping list', async () => {
  const scheduledJobs = await readFile(
    fileURLToPath(new URL('../src/server/cultureScheduledJobs.ts', import.meta.url)),
    'utf8'
  );

  assert.match(scheduledJobs, /refreshedCultureIds/);
  assert.match(scheduledJobs, /invalidateCultureListMemoryCache/);
  assert.match(scheduledJobs, /CULTURE_EDGE_CACHE_TAGS\.detail/);
  assert.match(scheduledJobs, /getCultureDetailEdgeCacheTag/);
});

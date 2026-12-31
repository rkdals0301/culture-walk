import { getCulturePublicListSnapshot, invalidateCultureListMemoryCache } from '@/services/cultureList';
import { getCulturePublicRead } from '@/services/cultureReadModel';
import type { D1Binding, D1Statement } from '@/services/cultureSyncTypes';

import assert from 'node:assert/strict';
import test from 'node:test';

const createD1 = (resolveRows: (query: string) => Array<Record<string, unknown>> | Promise<Array<Record<string, unknown>>>) => {
  let reads = 0;
  const createStatement = (query: string): D1Statement => ({
    bind: () => createStatement(query),
    run: async () => ({}),
    all: async () => {
      reads += 1;
      return { results: await resolveRows(query) };
    },
  });
  const d1: D1Binding = {
    prepare: query => createStatement(query),
    batch: async statements => statements.map(() => ({})),
  };
  return { d1, getReads: () => reads };
};

const listRow = {
  id: 101,
  classification: '축제',
  guName: '서울 중구',
  isFree: '무료',
  lat: 37.56,
  lng: 126.98,
  mainImage: 'https://example.com/event.jpg',
  place: '서울광장',
  title: '테스트 축제',
  useFee: '무료',
  startDate: '2099-09-10T00:00:00.000Z',
  endDate: '2099-09-12T00:00:00.000Z',
  programIntroduction: '전통 체험 프로그램',
  useTarget: '가족 관람객',
  organizationName: '문화재단 ＡＢＣ',
  overview: '서울광장 대표 축제 소개',
};

const detailRow = {
  ...listRow,
  sourceKey: 'tourapi:101',
  registrationDate: '2099-09-01T00:00:00.000Z',
  createdAt: '2099-08-01T00:00:00.000Z',
  updatedAt: '2099-09-01T00:00:00.000Z',
  detailSourceKey: 'tourapi:101',
  detailSourceModifiedAt: '2099-09-01T00:00:00.000Z',
  detailCommonJson: JSON.stringify({ overview: '풍부한 행사 소개' }),
  detailIntroJson: JSON.stringify({ eventplace: '서울광장', usetimefestival: '무료' }),
  detailInfoJson: '[]',
  detailImagesJson: '[]',
  detailIsComplete: 1,
  detailSyncedAt: '2099-09-01T01:00:00.000Z',
};

test('public list queries D1 directly, attaches search text on demand, and coalesces concurrent reads', async () => {
  const { d1, getReads } = createD1(query => (query.includes('FROM cultures') ? [listRow] : []));

  const [first, second, search] = await Promise.all([
    getCulturePublicListSnapshot({ d1 }),
    getCulturePublicListSnapshot({ d1 }),
    getCulturePublicListSnapshot({ d1 }, { withSearchText: true }),
  ]);

  assert.equal(getReads(), 1);
  assert.equal(first?.source, 'd1');
  assert.equal(first?.cachedAt, null);
  assert.equal(first?.items[0].title, '테스트 축제');
  assert.equal(first?.items[0].searchText, undefined);
  assert.equal(second?.items[0].title, '테스트 축제');
  assert.match(search?.items[0].searchText ?? '', /대표 축제 소개/);
  assert.match(search?.items[0].searchText ?? '', /가족 관람객/);
  assert.match(search?.items[0].searchText ?? '', /문화재단 abc/);
});

test('invalidation drops isolate memory so the next list request re-queries D1', async () => {
  let title = '이전 행사';
  const { d1, getReads } = createD1(() => [{ ...listRow, title }]);

  assert.equal((await getCulturePublicListSnapshot({ d1 }))?.items[0].title, '이전 행사');
  assert.equal(getReads(), 1);

  title = '새 행사';
  assert.equal((await getCulturePublicListSnapshot({ d1 }))?.items[0].title, '이전 행사');
  assert.equal(getReads(), 1);

  invalidateCultureListMemoryCache(d1);
  assert.equal((await getCulturePublicListSnapshot({ d1 }))?.items[0].title, '새 행사');
  assert.equal(getReads(), 2);
});

test('empty or failing D1 list reads are not cached in isolate memory', async () => {
  let ready = false;
  const { d1, getReads } = createD1(() => (ready ? [listRow] : []));

  assert.equal(await getCulturePublicListSnapshot({ d1 }), null);
  ready = true;
  assert.equal((await getCulturePublicListSnapshot({ d1 }))?.items[0].title, '테스트 축제');
  assert.equal(getReads(), 2);
});

test('a detail is read directly from D1 by primary key without scanning the list', async () => {
  const { d1, getReads } = createD1(query => (query.includes('detailSourceKey') ? [detailRow] : []));

  const result = await getCulturePublicRead(101, { d1 });

  assert.equal(result.source, 'd1');
  assert.equal(result.available, true);
  assert.equal(result.culture?.overview, '풍부한 행사 소개');
  assert.equal(getReads(), 1);
});

test('a missing detail ID returns available=true and culture=null, while D1 failure returns available=false', async () => {
  const empty = createD1(() => []);
  const missingResult = await getCulturePublicRead(999, { d1: empty.d1 });
  assert.equal(missingResult.culture, null);
  assert.equal(missingResult.available, true);

  const failing = createD1(() => {
    throw new Error('D1 unavailable');
  });
  const failedResult = await getCulturePublicRead(101, { d1: failing.d1 });
  assert.equal(failedResult.culture, null);
  assert.equal(failedResult.available, false);
});

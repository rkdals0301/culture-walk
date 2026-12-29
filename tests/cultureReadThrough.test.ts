import { getCulturePublicListSnapshot } from '@/services/cultureList';
import { getCulturePublicRead } from '@/services/cultureReadModel';
import type { D1Binding, D1Statement } from '@/services/cultureSyncTypes';

import assert from 'node:assert/strict';
import test from 'node:test';

import { LIST_KEY, SEARCH_KEY, createListItem, createMemoryCache, createStoredList } from './helpers/readModel';

const createD1 = (resolveRows: (query: string) => Array<Record<string, unknown>>) => {
  let reads = 0;
  const createStatement = (query: string): D1Statement => ({
    bind: () => createStatement(query),
    run: async () => ({}),
    all: async () => {
      reads += 1;
      return { results: resolveRows(query) };
    },
  });
  const d1: D1Binding = {
    prepare: query => createStatement(query),
    batch: async statements => statements.map(() => ({})),
  };
  return { d1, getReads: () => reads };
};

const listRow = {
  ...createListItem(),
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

test('a missing list is rebuilt from D1 and published with its search index', async () => {
  const { cache, store } = createMemoryCache();
  const { d1 } = createD1(query => (query.includes('FROM cultures') ? [listRow] : []));

  const snapshot = await getCulturePublicListSnapshot({ cache, d1 }, { withSearchText: true });

  assert.equal(snapshot?.source, 'd1-read-through');
  assert.equal(snapshot?.items[0].title, '테스트 축제');
  assert.match(snapshot?.items[0].searchText ?? '', /대표 축제 소개/);
  assert.match(snapshot?.items[0].searchText ?? '', /가족 관람객/);
  // Stored in the form queries are compared in, so a search does not normalize every event again.
  assert.match(snapshot?.items[0].searchText ?? '', /문화재단 abc/);
  assert.equal((store.get(LIST_KEY) as { rows: unknown[] }).rows.length, 1);
  assert.equal((store.get(SEARCH_KEY) as { texts: unknown[] }).texts.length, 1);
});

test('the list comes from KV without D1, and the search index is read only for a search', async () => {
  const { cache, reads } = createMemoryCache({
    [LIST_KEY]: createStoredList([createListItem()]),
    [SEARCH_KEY]: { cachedAt: '2099-09-10T00:10:00.000Z', texts: [[101, '테스트 축제\n불꽃놀이']] },
  });
  const { d1, getReads } = createD1(() => []);

  const list = await getCulturePublicListSnapshot({ cache, d1 });
  assert.equal(list?.source, 'kv-read-model');
  assert.equal(list?.items[0].searchText, undefined);
  assert.deepEqual(reads, [LIST_KEY]);

  const search = await getCulturePublicListSnapshot({ cache, d1 }, { withSearchText: true });
  assert.equal(search?.items[0].searchText, '테스트 축제\n불꽃놀이');
  assert.deepEqual(reads, [LIST_KEY, SEARCH_KEY]);
  assert.equal(getReads(), 0);
});

test('a detail is read from D1 without writing a copy to KV', async () => {
  const { cache, writes } = createMemoryCache({ [LIST_KEY]: createStoredList([createListItem()]) });
  const { d1, getReads } = createD1(query => (query.includes('detailSourceKey') ? [detailRow] : []));

  const result = await getCulturePublicRead(101, { cache, d1 });

  assert.equal(result.source, 'd1');
  assert.equal(result.culture?.overview, '풍부한 행사 소개');
  assert.equal(getReads(), 1);
  assert.deepEqual(writes, []);
});

test('D1이 실패하면 목록의 요약 정보로 상세를 보여준다', async () => {
  const { cache } = createMemoryCache({ [LIST_KEY]: createStoredList([createListItem()]) });
  const { d1 } = createD1(() => {
    throw new Error('D1 unavailable');
  });

  const result = await getCulturePublicRead(101, { cache, d1 });

  assert.equal(result.source, 'kv-read-model');
  assert.equal(result.culture?.title, '테스트 축제');
});

test('공개 목록에 없는 상세 ID는 목록이 비어 있어도 D1을 읽지 않는다', async () => {
  for (const items of [[createListItem()], []]) {
    const { cache } = createMemoryCache({ [LIST_KEY]: createStoredList(items) });
    const { d1, getReads } = createD1(() => [detailRow]);

    const result = await getCulturePublicRead(999, { cache, d1 });

    assert.equal(result.culture, null);
    assert.equal(result.readModelAvailable, true);
    assert.equal(getReads(), 0);
  }
});

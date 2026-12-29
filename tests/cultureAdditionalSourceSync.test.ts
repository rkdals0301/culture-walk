import type { CultureCacheBinding } from '@/cache/kv';
import { queryCultureListFromD1 } from '@/services/cultureListRepository';
import { createAdditionalCultureSources } from '@/services/cultureAdditionalSources';
import { syncCultures } from '@/services/cultureSyncService';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import { createSeoulItem, FUTURE_DATE, seoulErrorResponse, seoulResponse, withFetch } from './helpers/seoulCulture';
import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

import assert from 'node:assert/strict';
import test from 'node:test';

const tourApi = { baseUrl: 'https://apis.data.go.kr/B551011/KorService2', serviceKey: 'key' };
const run = (d1: Parameters<typeof syncCultures>[1], cache?: CultureCacheBinding) =>
  syncCultures(tourApi, d1, { cache, additionalSources: createAdditionalCultureSources({ SEOUL_OPEN_API_KEY: 'key' }) });

const tourApiResponse = (url: URL) => {
  const date = getKoreaDateStartIso().slice(0, 10).replaceAll('-', '');
  const items = url.pathname.endsWith('/searchFestival2')
    ? Array.from({ length: 5 }, (_, index) => ({
        contentid: String(index + 1),
        title: index === 0 ? '서울 빛초롱축제' : `지역 축제 ${index}`,
        eventstartdate: date,
        eventenddate: FUTURE_DATE.replaceAll('-', ''),
        mapx: '126.9757',
        mapy: '37.5725',
      }))
    : [{ contentid: url.searchParams.get('contentId') }];
  return Response.json({
    response: { header: { resultCode: '0000' }, body: { items: { item: items }, totalCount: items.length } },
  });
};

/** Every date term gets the same list, as overlapping terms do for long-running events. */
const createHandler = (list: () => Response) => (url: URL) =>
  url.hostname === 'openapi.seoul.go.kr' ? list() : tourApiResponse(url);

const concerts = (count: number) =>
  Array.from({ length: count }, (_, index) => createSeoulItem(String(index + 1), { TITLE: `음악회 ${index}번` }));

test('서울 문화행사가 TourAPI와 함께 공개되고 중복·좌표 없는 행사는 빠진다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
  const values = new Map<string, unknown>();
  const cache: CultureCacheBinding = {
    get: async key => values.get(key) ?? null,
    put: async (key, value) => void values.set(key, JSON.parse(value)),
  };
  const list = [
    ...concerts(6),
    createSeoulItem('90', { TITLE: '2026 서울빛초롱축제' }),
    createSeoulItem('91', { TITLE: '온라인 전시', LOT: '', LAT: '' }),
  ];

  await withFetch(createHandler(() => seoulResponse(list)), async () => {
    const result = await run(d1, cache);
    assert.equal(result.fetched, 13);
    assert.equal(result.inserted, 11);
  });

  const { items } = await queryCultureListFromD1(d1);
  const published = items.filter(item => item.classification === '공연');
  assert.equal(items.length, 11);
  assert.equal(published.length, 6);
  assert.ok(published.every(item => item.isFree === '무료'));
  // Details stay in D1. KV holds one list and one search index however many events there are.
  assert.ok(published.every(item => item.useFee && item.useFee !== '요금 정보 확인 필요'));
  assert.deepEqual(Array.from(values.keys()).sort(), [
    'cultures:list:v2',
    'cultures:read-model-meta:v1',
    'cultures:search:v2',
    'cultures:source-sync:v1',
    'cultures:sync-health:v1',
  ]);
  database.close();
});

test('서울 문화행사가 실패하거나 급감해도 기존 행사와 TourAPI 동기화는 유지된다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
  const activeCount = () =>
    database
      .prepare("SELECT COUNT(*) AS count FROM cultures WHERE is_active = 1 AND missing_snapshot_count = 0 AND source_key LIKE 'seoul:%'")
      .get()?.count;
  let list = () => seoulResponse(concerts(10));

  await withFetch(createHandler(() => list()), async () => {
    await run(d1);
    assert.equal(activeCount(), 10);

    list = () => seoulErrorResponse('INFO-100');
    assert.equal((await run(d1)).fetched, 5);
    assert.equal(activeCount(), 10);

    list = () => seoulResponse(concerts(5));
    await run(d1);
    assert.equal(activeCount(), 10);

    // A normal change retires only the source's own missing rows, after two misses.
    list = () => seoulResponse(concerts(9));
    await run(d1);
    await run(d1);
    assert.equal(activeCount(), 9);
  });

  assert.equal(
    database.prepare("SELECT COUNT(*) AS count FROM cultures WHERE is_active = 1 AND source_key LIKE 'tourapi:%'").get()?.count,
    5
  );
  database.close();
});

test('접수일이 같아도 서울 행사의 요금이 바뀌면 상세를 다시 저장한다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
  const read = () => database.prepare("SELECT use_fee AS fee FROM cultures WHERE source_key = 'seoul:1'").get()?.fee;
  let list = concerts(6);

  await withFetch(createHandler(() => seoulResponse(list)), async () => {
    await run(d1);
    assert.equal(read(), '무료');
    list = [createSeoulItem('1', { TITLE: '음악회 0번', IS_FREE: '유료', USE_FEE: '15,000원' }), ...concerts(6).slice(1)];
    await run(d1);
    assert.equal(read(), '15,000원');
  });
  database.close();
});

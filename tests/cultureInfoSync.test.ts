import type { CultureCacheBinding } from '@/cache/kv';
import { queryCultureListFromD1 } from '@/services/cultureListRepository';
import { syncCultures } from '@/services/cultureSyncService';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import { createCultureInfoItemXml, createCultureInfoXml, FUTURE_API_DATE, withFetch } from './helpers/cultureInfo';
import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

import assert from 'node:assert/strict';
import test from 'node:test';

const tourApi = { baseUrl: 'https://apis.data.go.kr/B551011/KorService2', serviceKey: 'key' };
const cultureInfo = { baseUrl: 'https://apis.data.go.kr/B553457/cultureinfo', serviceKey: 'key' };

const tourApiResponse = (url: URL) => {
  const date = getKoreaDateStartIso().slice(0, 10).replaceAll('-', '');
  const items = url.pathname.endsWith('/searchFestival2')
    ? Array.from({ length: 5 }, (_, index) => ({
        contentid: String(index + 1),
        title: index === 0 ? '서울 빛초롱축제' : `지역 축제 ${index}`,
        eventstartdate: date,
        eventenddate: FUTURE_API_DATE,
        mapx: '126.9757',
        mapy: '37.5725',
      }))
    : [{ contentid: url.searchParams.get('contentId') }];
  return Response.json({
    response: { header: { resultCode: '0000' }, body: { items: { item: items }, totalCount: items.length } },
  });
};

const createHandler = (list: () => string) => (url: URL) => {
  if (!url.pathname.includes('/cultureinfo/')) return tourApiResponse(url);
  if (url.pathname.endsWith('/detail2')) {
    return new Response(
      createCultureInfoXml([createCultureInfoItemXml(String(url.searchParams.get('seq')), { price: '무료' })])
    );
  }
  return new Response(url.searchParams.get('serviceTp') === 'A' ? list() : createCultureInfoXml([]));
};

const concerts = (count: number) =>
  Array.from({ length: count }, (_, index) => createCultureInfoItemXml(String(index + 1), { title: `음악회 ${index}번` }));

test('문화포털 행사가 TourAPI와 함께 공개되고 중복·좌표 없는 행사는 빠진다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
  const values = new Map<string, unknown>();
  const cache: CultureCacheBinding = {
    get: async key => values.get(key) ?? null,
    put: async (key, value) => void values.set(key, JSON.parse(value)),
  };
  const list = createCultureInfoXml([
    ...concerts(6),
    createCultureInfoItemXml('90', { title: '2026 서울빛초롱축제' }),
    createCultureInfoItemXml('91', { title: '온라인 전시', gpsX: '', gpsY: '' }),
  ]);

  await withFetch(createHandler(() => list), async () => {
    const result = await syncCultures(tourApi, d1, { cache, cultureInfo });
    assert.equal(result.fetched, 13);
    assert.equal(result.inserted, 11);
  });

  const { items } = await queryCultureListFromD1(d1);
  const published = items.filter(item => item.classification === '공연');
  assert.equal(items.length, 11);
  assert.equal(published.length, 6);
  assert.ok(published.every(item => item.isFree === '무료'));
  // The refreshed details of both sources reach the public detail cache.
  assert.equal(Array.from(values.keys()).filter(key => key.startsWith('cultures:detail:')).length, 11);
  database.close();
});

test('문화포털이 실패하거나 급감해도 기존 행사와 TourAPI 동기화는 유지된다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
  const activeCount = () =>
    database
      .prepare("SELECT COUNT(*) AS count FROM cultures WHERE is_active = 1 AND missing_snapshot_count = 0 AND source_key LIKE 'cultureinfo:%'")
      .get()?.count;
  let list = createCultureInfoXml(concerts(10));

  await withFetch(createHandler(() => list), async () => {
    await syncCultures(tourApi, d1, { cultureInfo });
    assert.equal(activeCount(), 10);

    list = '<OpenAPI_ServiceResponse><returnReasonCode>30</returnReasonCode></OpenAPI_ServiceResponse>';
    assert.equal((await syncCultures(tourApi, d1, { cultureInfo })).fetched, 5);
    assert.equal(activeCount(), 10);

    list = createCultureInfoXml(concerts(5));
    await syncCultures(tourApi, d1, { cultureInfo });
    assert.equal(activeCount(), 10);

    // A normal change retires only the source's own missing rows, after two misses.
    list = createCultureInfoXml(concerts(9));
    await syncCultures(tourApi, d1, { cultureInfo });
    await syncCultures(tourApi, d1, { cultureInfo });
    assert.equal(activeCount(), 9);
  });

  assert.equal(
    database.prepare("SELECT COUNT(*) AS count FROM cultures WHERE is_active = 1 AND source_key LIKE 'tourapi:%'").get()?.count,
    5
  );
  database.close();
});

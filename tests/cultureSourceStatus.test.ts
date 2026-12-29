import type { CultureCacheBinding } from '@/cache/kv';
import { getPublicHealthReport } from '@/server/publicHealth';
import { describeSourceSyncError } from '@/services/cultureAdditionalSourceSync';
import { createAdditionalCultureSources } from '@/services/cultureAdditionalSources';
import { syncCultures } from '@/services/cultureSyncService';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import assert from 'node:assert/strict';
import test from 'node:test';

import { FUTURE_DATE, createSeoulItem, seoulResponse, withFetch } from './helpers/seoulCulture';
import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

const createCache = () => {
  const store = new Map<string, string>();
  const cache = {
    get: async (key: string) => (store.has(key) ? JSON.parse(store.get(key) as string) : null),
    put: async (key: string, value: string) => void store.set(key, value),
  } as unknown as CultureCacheBinding;
  return { cache, store };
};

test('출처별 키 유무와 마지막 수집 결과를 키 값 없이 보여준다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
  const { cache, store } = createCache();
  const date = getKoreaDateStartIso().slice(0, 10).replaceAll('-', '');
  const handler = (url: URL) => {
    if (url.hostname === 'openapi.seoul.go.kr') {
      return seoulResponse(
        Array.from({ length: 6 }, (_, index) => createSeoulItem(String(index), { TITLE: `음악회 ${index}` }))
      );
    }
    if (url.hostname === 'kopis.or.kr') {
      return new Response(
        '<dbs><db><returncode>02</returncode><errmsg>KEY kopis-secret IS NOT REGISTERED</errmsg></db></dbs>'
      );
    }
    const items = url.pathname.endsWith('/searchFestival2')
      ? Array.from({ length: 5 }, (_, index) => ({
          contentid: String(index + 1),
          title: `지역 축제 ${index}`,
          eventstartdate: date,
          eventenddate: FUTURE_DATE.replaceAll('-', ''),
          mapx: '129.1',
          mapy: '35.1',
        }))
      : [{ contentid: url.searchParams.get('contentId') }];
    return Response.json({
      response: { header: { resultCode: '0000' }, body: { items: { item: items }, totalCount: items.length } },
    });
  };

  await withFetch(handler, () =>
    syncCultures({ baseUrl: 'https://apis.data.go.kr/B551011/KorService2', serviceKey: 'tour-secret' }, d1, {
      cache,
      additionalSources: createAdditionalCultureSources({
        SEOUL_OPEN_API_KEY: 'seoul-secret',
        KOPIS_API_KEY: 'kopis-secret',
      }),
    })
  );
  database.close();

  const { body } = await getPublicHealthReport({ cache, sourceKeys: { seoul: true, kopis: true } });
  const [seoul, kopis, daegu] = body.sources;
  assert.equal(seoul.keyConfigured, true);
  assert.deepEqual(
    [seoul.lastSync?.outcome, seoul.lastSync?.fetched, seoul.lastSync?.stored, seoul.lastSync?.located],
    ['completed', 6, 6, 6]
  );
  assert.equal(kopis.lastSync?.outcome, 'failed');
  assert.equal(kopis.lastSync?.reason, 'KOPIS API 응답 오류 02');
  assert.deepEqual(daegu, { source: 'daegu', keyConfigured: null, lastSync: null });
  assert.doesNotMatch(JSON.stringify(body) + Array.from(store.values()).join(), /secret/);
});

test('수집 기록과 키가 없어도 health는 응답하고, 내부 오류 문구는 싣지 않는다', async () => {
  const { cache } = createCache();
  const { body } = await getPublicHealthReport({ cache });
  assert.deepEqual(body.sources[0], { source: 'seoul', keyConfigured: false, lastSync: null });
  assert.equal(describeSourceSyncError(new TypeError('fetch failed: http://host/secret')), 'TypeError');
});

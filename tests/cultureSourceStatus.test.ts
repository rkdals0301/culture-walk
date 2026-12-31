import { getPublicHealthReport } from '@/server/publicHealth';
import { describeSourceSyncError } from '@/services/cultureAdditionalSourceSync';
import { createAdditionalCultureSources } from '@/services/cultureAdditionalSources';
import { syncCultures } from '@/services/cultureSyncService';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import assert from 'node:assert/strict';
import test from 'node:test';

import { FUTURE_DATE, createSeoulItem, seoulResponse, withFetch } from './helpers/seoulCulture';
import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

test('출처별 키 유무와 D1 공개 행사 수를 키 값 없이 보여준다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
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
      additionalSources: createAdditionalCultureSources({
        SEOUL_OPEN_API_KEY: 'seoul-secret',
        KOPIS_API_KEY: 'kopis-secret',
      }),
    })
  );

  const { body } = await getPublicHealthReport({ d1, sourceKeys: { seoul: true, kopis: true } });
  database.close();

  const [seoul, kopis, daegu] = body.sources;
  assert.equal(body.itemCount, 11);
  assert.deepEqual(seoul, { source: 'seoul', keyConfigured: true, activeCount: 6 });
  assert.deepEqual(kopis, { source: 'kopis', keyConfigured: true, activeCount: 0 });
  assert.deepEqual(daegu, { source: 'daegu', keyConfigured: null, activeCount: 0 });
  assert.doesNotMatch(JSON.stringify(body), /secret/);
});

test('D1과 키가 없어도 health는 응답하고, 내부 오류 문구는 싣지 않는다', async () => {
  const { body } = await getPublicHealthReport({});
  assert.deepEqual(body.sources[0], { source: 'seoul', keyConfigured: false, activeCount: 0 });
  assert.equal(describeSourceSyncError(new TypeError('fetch failed: http://host/secret')), 'TypeError');
});

import { createAdditionalCultureSources } from '@/services/cultureAdditionalSources';
import { excludeDuplicateCultures } from '@/services/cultureDuplicates';
import { queryCultureListFromD1 } from '@/services/cultureListRepository';
import { syncCultures } from '@/services/cultureSyncService';
import { fetchKopisPerformances, mapKopisDetail, mapKopisPerformance } from '@/services/kopisCultureSource';
import { createTourApiDetailSummary, normalizeTourApiDetails } from '@/services/tourApiDetails';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import assert from 'node:assert/strict';
import test from 'node:test';

import { FUTURE_DATE, withFetch } from './helpers/seoulCulture';
import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

const xml = (entries: string[]) => new Response(`<?xml version="1.0"?><dbs>${entries.join('')}</dbs>`);
const TODAY = getKoreaDateStartIso().slice(0, 10).replaceAll('-', '.');

const listEntry = (id: number, place = '꿈꾸는 씨어터 (구. 소극장)') =>
  `<db><mt20id>PF${id}</mt20id><prfnm>연극 ${id}번 &amp; 친구들 [대구]</prfnm><prfpdfrom>${TODAY}</prfpdfrom><prfpdto>${FUTURE_DATE.replaceAll('-', '.')}</prfpdto><fcltynm>${place}</fcltynm><poster>http://www.kopis.or.kr/upload/pfmPoster/PF${id}.gif</poster><area>대구광역시</area><genrenm>연극</genrenm><prfstate>공연중</prfstate></db>`;

// Tag names and order follow the KOPIS developer guide 5.1.
const detailEntry = (id: number, fee = '전석 30,000원') =>
  `<db><mt20id>PF${id}</mt20id><prfnm>연극</prfnm><fcltynm>꿈꾸는 씨어터</fcltynm><prfcast>김세연, 신성진</prfcast><prfruntime>1시간 30분</prfruntime><prfage>만 12세 이상</prfage><entrpsnm>극단 피에로</entrpsnm><entrpsnmP>극단 피에로</entrpsnmP><entrpsnmH> </entrpsnmH><pcseguidance>${fee}</pcseguidance><sty>줄거리</sty><mt10id>FC1</mt10id><dtguidance>토요일(16:00,19:00)</dtguidance><styurls><styurl>http://www.kopis.or.kr/upload/pfmIntroImage/a.jpg</styurl></styurls><relates><relate><relatenm>NHN티켓링크</relatenm><relateurl>http://www.ticketlink.co.kr/product/1</relateurl></relate></relates></db>`;

const venueEntry =
  '<db><fcltynm>꿈꾸는 씨어터</fcltynm><mt10id>FC1</mt10id><adres>대구광역시 남구 대명로 1</adres><la>35.8463</la><lo>128.5936</lo></db>';

test('KOPIS 상세를 기존 상세 구조와 공연장 위치로 바꾼다', () => {
  const { details, location } = mapKopisDetail(detailEntry(1), venueEntry);
  const normalized = normalizeTourApiDetails(details);
  assert.deepEqual(location, { lat: 35.8463, lng: 128.5936, guName: '대구 남구' });
  assert.equal(details.complete, true);
  assert.equal(normalized.organizationName, '극단 피에로');
  assert.equal(normalized.program, '출연: 김세연, 신성진');
  assert.equal(normalized.bookingUrl, 'http://www.ticketlink.co.kr/product/1');
  assert.equal(normalized.additionalImages[0].url, 'https://kopis.or.kr/upload/pfmIntroImage/a.jpg');
  assert.equal(createTourApiDetailSummary(details).isFree, '유료');
  assert.equal(mapKopisDetail(detailEntry(1)).location, undefined);
  // Older addresses keep the previous province name, which would split the region filter in two.
  const guNameOf = (address: string) =>
    mapKopisDetail(detailEntry(1), venueEntry.replace('대구광역시 남구', address)).location?.guName;
  assert.equal(guNameOf('강원도 강릉시'), '강원 강릉시');
  assert.equal(guNameOf('전라북도 전주시'), '전북 전주시');
  assert.equal(
    mapKopisPerformance({
      mt20id: 'PF1',
      prfnm: '연극',
      prfpdfrom: '2026.12.01',
      prfpdto: '2026.12.31',
      fcltynm: '극장',
      poster: 'https://kopis.or.kr/other/PF1.jpg',
      area: '서울특별시',
      genrenm: '연극',
    }).mainImage,
    null
  );
});

test('31일씩 세 구간을 끝 페이지까지 모으고, 거부된 키는 재시도하지 않는다', async () => {
  const queries: string[] = [];
  await withFetch(
    url => {
      const read = (name: string) => url.searchParams.get(name);
      queries.push(`${read('stdate')}-${read('eddate')}:${read('cpage')}`);
      const full = read('stdate') === '20261229' && read('cpage') === '1';
      return xml(full ? Array.from({ length: 100 }, (_, index) => listEntry(index + 1)) : [listEntry(500)]);
    },
    async () => {
      const performances = await fetchKopisPerformances('secret', new Date('2026-12-28T16:00:00.000Z'));
      assert.equal(performances.size, 101);
      assert.equal(performances.get('PF1')?.prfnm, '연극 1번 & 친구들 [대구]');
    }
  );
  assert.deepEqual(queries, [
    '20261229-20270128:1',
    '20261229-20270128:2',
    '20270129-20270228:1',
    '20270301-20270331:1',
  ]);

  let calls = 0;
  await withFetch(
    () => {
      calls += 1;
      return new Response(
        '<dbs><db><returncode>02</returncode><errmsg>SERVICE KEY IS NOT REGISTERED ERROR</errmsg></db></dbs>'
      );
    },
    async () =>
      assert.rejects(fetchKopisPerformances('secret', new Date()), (error: Error) => {
        assert.match(error.message, /NOT REGISTERED/);
        assert.doesNotMatch(error.message, /secret/);
        return true;
      })
  );
  assert.equal(calls, 1);
});

test('위치를 모르는 공연은 공연장 이름으로 중복을 찾는다', () => {
  const base = { title: '송년음악회', startDate: '2026-12-29', endDate: '2026-12-29' };
  const seoul = { ...base, sourceKey: 'seoul:1', place: '강동아트센터 대극장 한강', lat: 37.55, lng: 127.15 };
  const kopis = { ...base, lat: null, lng: null };
  const rows = [
    { ...kopis, sourceKey: 'kopis:PF1', place: '강동아트센터 (대극장 한강)' },
    { ...kopis, sourceKey: 'kopis:PF2', place: '수성아트피아 (대극장)' },
  ];
  assert.deepEqual(
    excludeDuplicateCultures(rows, [seoul]).map(row => row.sourceKey),
    ['kopis:PF2']
  );
});

test(
  'KOPIS 공연은 상세에서 위치를 찾은 뒤 공개되고, 다음 동기화에도 위치와 수정 내용이 유지된다',
  sqliteTestOptions,
  async () => {
    const { d1, database } = await createSqliteD1();
    let venueCalls = 0;
    let modified: string[] = [];
    let fee = '전석 30,000원';
    let extra: string[] = [];
    const handler = (url: URL) => {
      if (url.hostname === 'kopis.or.kr') {
        if (url.pathname.includes('/prfplc/')) {
          venueCalls += 1;
          return xml([venueEntry]);
        }
        const id = url.pathname.match(/PF(\d+)$/)?.[1];
        if (id) return xml([detailEntry(Number(id), fee)]);
        if (url.searchParams.has('afterdate')) return xml(modified);
        return xml([...Array.from({ length: 6 }, (_, index) => listEntry(index + 1)), ...extra]);
      }
      const date = getKoreaDateStartIso().slice(0, 10).replaceAll('-', '');
      const items = url.pathname.endsWith('/searchFestival2')
        ? Array.from({ length: 5 }, (_, index) => ({
            contentid: String(index + 1),
            title: `지역 축제 ${index}`,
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
    const run = () =>
      syncCultures({ baseUrl: 'https://apis.data.go.kr/B551011/KorService2', serviceKey: 'key' }, d1, {
        additionalSources: createAdditionalCultureSources({ KOPIS_API_KEY: 'key' }),
      });
    const read = (id: number) =>
      database
        .prepare('SELECT lat, gu_name AS gu, use_fee AS fee FROM cultures WHERE source_key = ?')
        .get(`kopis:PF${id}`);

    await withFetch(handler, async () => {
      await run();
      assert.equal((await queryCultureListFromD1(d1)).items.length, 11);
      assert.deepEqual({ ...read(1) }, { lat: 35.8463, gu: '대구 남구', fee: '전석 30,000원' });
      assert.equal(venueCalls, 1);

      // An edited performance is refreshed; a new one at a known venue is located at once.
      fee = '전석 무료';
      database
        .prepare("UPDATE cultures SET registration_date = '2026-01-01T00:00:00.000Z' WHERE source_key LIKE 'kopis:%'")
        .run();
      database
        .prepare(
          "UPDATE culture_tour_api_details SET source_modified_at = '2026-01-01T00:00:00.000Z' WHERE source_key LIKE 'kopis:%'"
        )
        .run();
      database.prepare("UPDATE cultures SET gu_name = '강원도 강릉시' WHERE source_key = 'kopis:PF2'").run();
      modified = [listEntry(1)];
      extra = [listEntry(7)];
      const result = await run();
      assert.equal(result.inserted, 1);
      assert.equal(read(1)?.fee, '전석 무료');
      assert.equal(read(2)?.fee, '전석 30,000원');
      assert.equal(read(2)?.lat, 35.8463);
      assert.equal(read(2)?.gu, '강원 강릉시');
      assert.equal(read(7)?.lat, 35.8463);
    });
    database.close();
  }
);

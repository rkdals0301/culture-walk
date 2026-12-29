import { createAdditionalCultureSources } from '@/services/cultureAdditionalSources';
import { syncCultures } from '@/services/cultureSyncService';
import { createVenueLocator } from '@/services/cultureVenueDirectory';
import { type DaeguCultureItem, mapDaeguCultureDetail, mapDaeguCultureItem } from '@/services/daeguCultureSource';
import { getKoreaDateStartIso } from '@/utils/dateUtils';

import assert from 'node:assert/strict';
import test from 'node:test';

import { FUTURE_DATE, withFetch } from './helpers/seoulCulture';
import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

const TODAY = getKoreaDateStartIso().slice(0, 10);

const createItem = (event_seq: string, fields: DaeguCultureItem = {}): DaeguCultureItem => ({
  event_seq,
  event_gubun: '전시',
  subject: `전시 ${event_seq}`,
  start_date: '2026-12-01',
  end_date: FUTURE_DATE,
  place: '대구미술관 4·5 전시실',
  host: '',
  contact: '053-430-5654',
  pay_gubun: '',
  pay: '무료',
  homepage: 'https://daeguartmuseum.or.kr',
  content: '소개<br>둘째 줄',
  poster_url: `https://dgfca.or.kr/files/event/${event_seq}/a.jpg`,
  ...fields,
});

test('장소 이름이 달라도 같은 지역의 한 곳으로 좁혀질 때만 위치를 찾는다', () => {
  const locate = createVenueLocator(
    [
      { title: '대구미술관', guName: '대구 수성구', lat: 35.827, lng: 128.673 },
      { title: '대구서구문화회관', guName: '대구 서구', lat: 35.87, lng: 128.55 },
      { title: '꿈꾸는 씨어터 (구. 소극장)', guName: '대구 남구', lat: 35.846, lng: 128.593 },
      { title: '문화예술회관', guName: '부산 남구', lat: 35.12, lng: 129.09 },
      { title: '작은미술관', guName: '대구 중구', lat: 35.86, lng: 128.6 },
      { title: '작은미술관', guName: '대구 군위군', lat: 36.2, lng: 128.57 },
    ],
    '대구'
  );
  assert.equal(locate('대구미술관 4·5 전시실')?.guName, '대구 수성구');
  assert.equal(locate('서구문화회관 공연장')?.guName, '대구 서구');
  assert.equal(locate('꿈꾸는 씨어터')?.guName, '대구 남구');
  assert.equal(locate('문화예술회관'), null);
  assert.equal(locate('작은미술관'), null);
});

test('대구 요금과 연락처를 정리하고 개인 휴대전화 번호는 싣지 않는다', () => {
  const read = (fields: DaeguCultureItem) => mapDaeguCultureDetail(createItem('1', fields)).intro ?? {};
  assert.equal(read({ pay_gubun: '무료', pay: '0' }).usetimefestival, '무료');
  assert.equal(read({ pay_gubun: '', pay: '1000' }).usetimefestival, '1000원');
  assert.equal(read({ pay_gubun: '유료', pay: '' }).usetimefestival, '유료');
  assert.equal(read({ contact: '010-0000-0000' }).sponsor1tel, '');
  assert.equal(read({ contact: '010-00000000, 01000000000' }).sponsor1tel, '');
  assert.equal(read({ contact: '010-0000-0000(053-430-5654)' }).sponsor1tel, '053-430-5654');
  assert.equal(read({ contact: '053-430-5654, 010-0000-0000' }).sponsor1tel, '053-430-5654');
  assert.equal(read({}).sponsor1tel, '053-430-5654');

  const venue = { title: '대구미술관', guName: '대구 수성구', lat: 35.827, lng: 128.673 };
  assert.equal(
    mapDaeguCultureItem('1', createItem('1', { poster_url: 'https://dgfca.or.kr/images/a.jpg' }), venue, '2026-12-01T00:00:00.000Z').mainImage,
    null
  );
});

test('대구 행사는 위치를 찾은 것만 저장하고 내용이 바뀌면 상세를 갱신한다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
  let events = [
    createItem('1'),
    createItem('2', { place: '알 수 없는 갤러리' }),
    createItem('3', { end_date: '2026-12-02' }),
  ];
  const handler = (url: URL) => {
    if (url.hostname === 'dgfca.or.kr') return Response.json(events);
    const date = TODAY.replaceAll('-', '');
    const items = url.pathname.endsWith('/searchFestival2')
      ? Array.from({ length: 5 }, (_, index) => ({
          contentid: String(index + 1),
          title: `지역 축제 ${index}`,
          eventstartdate: date,
          eventenddate: FUTURE_DATE.replaceAll('-', ''),
          mapx: '126.9757',
          mapy: '37.5725',
        }))
      : url.pathname.endsWith('/areaBasedList2')
        ? [{ title: '대구미술관', addr1: '대구광역시 수성구 미술관로 40', mapx: '128.673', mapy: '35.827' }]
        : [{ contentid: url.searchParams.get('contentId') }];
    return Response.json({
      response: { header: { resultCode: '0000' }, body: { items: { item: items }, totalCount: items.length } },
    });
  };
  const run = () =>
    syncCultures({ baseUrl: 'https://apis.data.go.kr/B551011/KorService2', serviceKey: 'key' }, d1, {
      additionalSources: createAdditionalCultureSources({ TOUR_API_KEY: 'key' }),
    });
  const read = () =>
    database
      .prepare(
        "SELECT source_key AS k, classification AS c, gu_name AS gu, use_fee AS fee, main_image AS img, registration_date AS d FROM cultures WHERE source_key LIKE 'daegu:%'"
      )
      .all()
      .map(row => ({ ...row }));

  await withFetch(handler, async () => {
    await run();
    const [first, ...others] = read();
    assert.equal(others.length, 0);
    assert.deepEqual([first.k, first.c, first.gu, first.fee], ['daegu:1', '전시', '대구 수성구', '무료']);
    assert.equal(first.img, 'https://dgfca.or.kr/files/event/1/a.jpg');

    await run();
    assert.equal(read()[0].d, first.d);

    events = [createItem('1', { pay_gubun: '유료', pay: '5,000원' })];
    await run();
    assert.equal(read()[0].fee, '5,000원');
  });
  database.close();
});

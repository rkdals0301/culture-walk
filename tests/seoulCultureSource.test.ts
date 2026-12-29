import {
  createDateTerms,
  createSeoulCultureSource,
  fetchSeoulCultureItems,
  mapSeoulCultureDetail,
  mapSeoulCultureItem,
  resolveSeoulClassification,
} from '@/services/seoulCultureSource';
import { normalizeTourApiDetails } from '@/services/tourApiDetails';

import assert from 'node:assert/strict';
import test from 'node:test';

import { createSeoulItem, seoulErrorResponse, seoulResponse, withFetch } from './helpers/seoulCulture';
import { createSqliteD1 } from './helpers/sqliteD1';

const now = new Date('2026-12-28T16:00:00.000Z');

test('서울 문화행사 항목을 행사로 변환한다', () => {
  const row = mapSeoulCultureItem(
    '101',
    createSeoulItem('101', { CODENAME: '전시/미술', TITLE: ' <봄날> 특별전 &amp; 강연 ' })
  );

  assert.equal(row.sourceKey, 'seoul:101');
  assert.equal(row.title, '<봄날> 특별전 & 강연');
  assert.equal(row.classification, '전시');
  assert.equal(row.guName, '서울 종로구');
  assert.equal(row.place, '세종문화회관');
  // LOT is the longitude and LAT the latitude.
  assert.equal(row.lat, 37.5725);
  assert.equal(row.lng, 126.9757);
  assert.equal(row.mainImage, 'https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=101&thumb=Y');
  assert.equal(row.startDate, '2026-12-01T00:00:00.000Z');
  assert.equal(row.isFree, '무료');
  assert.equal(row.organizationName, null);
  assert.equal(row.homepageAddress, 'https://tickets.example.com/101?a=1&b=2');

  const outside = mapSeoulCultureItem('1', createSeoulItem('1', { GUNAME: '', MAIN_IMG: 'https://example.com/a.jpg' }));
  assert.equal(outside.guName, null);
  assert.equal(outside.mainImage, null);
});

test('분류 코드를 사이트 분류로 바꾼다', () => {
  assert.equal(resolveSeoulClassification('뮤지컬/오페라'), '공연');
  assert.equal(resolveSeoulClassification('독주/독창회'), '공연');
  assert.equal(resolveSeoulClassification('교육/체험'), '교육·체험');
  assert.equal(resolveSeoulClassification('축제-문화/예술'), '축제');
  assert.equal(resolveSeoulClassification('영화'), '기타');
});

test('요금 글과 유·무료 표시를 함께 읽는다', () => {
  const read = (IS_FREE: string, USE_FEE: string) => {
    const row = mapSeoulCultureItem('1', createSeoulItem('1', { IS_FREE, USE_FEE }));
    return [row.isFree, row.useFee];
  };
  assert.deepEqual(read('무료', ''), ['무료', '무료']);
  assert.deepEqual(read('무료', '없음'), ['무료', '무료']);
  assert.deepEqual(read('유료', 'R석 8만원, S석 6만원'), ['유료', '유료 · R석 8만원, S석 6만원']);
  assert.deepEqual(read('유료', '입장료 별도'), ['유료', '유료 · 입장료 별도']);
  assert.deepEqual(read('유료', '15,000원'), ['유료', '15,000원']);
  assert.deepEqual(read('무료', '재료비 5,000원'), ['부분 무료', '무료 · 재료비 5,000원']);
});

test('상세 정보를 기존 상세 구조로 저장한다', () => {
  const normalized = normalizeTourApiDetails(
    mapSeoulCultureDetail(createSeoulItem('1', { ORG_NAME: '강동문화재단', PLAYER: '신명준', ORG_LINK: '' }))
  );
  assert.equal(normalized.contact, '강동문화재단 02-000-0000');
  assert.equal(normalized.eventTime, '19:30');
  assert.equal(normalized.program, '출연·작가: 신명준');
  assert.match(normalized.eventHomepage, /cultcode=1&/);
});

test('올해 남은 달과 이후 연도를 조회 조건으로 만든다', () => {
  assert.deepEqual(createDateTerms('2026-11-03'), ['2026-11', '2026-12', '2027', '2028', '2029', '2030', '2031']);
  assert.equal(createDateTerms('2027-01-01').length, 17);
});

test('끝 페이지까지 모으고 끝난 행사와 겹친 행사를 뺀다', async () => {
  const paths: string[] = [];
  const pageOne = Array.from({ length: 1_000 }, (_, index) => createSeoulItem(String(index + 1)));
  await withFetch(
    url => {
      paths.push(url.pathname);
      if (url.pathname.endsWith('/2026-12')) {
        return url.pathname.includes('/1/1000/')
          ? seoulResponse(pageOne, 1_002)
          : seoulResponse(
              [createSeoulItem('1001'), createSeoulItem('1002', { END_DATE: '2026-12-28 00:00:00.0' })],
              1_002
            );
      }
      return seoulResponse(url.pathname.endsWith('/2027') ? [createSeoulItem('1')] : []);
    },
    async () => assert.equal((await fetchSeoulCultureItems('secret', now)).size, 1_001)
  );
  assert.equal(paths[0], '/secret/json/culturalEventInfo/1/1000/%20/%20/2026-12');
  assert.equal(paths.length, 7);
});

test('일부만 받았거나 한도를 넘는 목록은 반영하지 않는다', async () => {
  for (const [total, message] of [
    [100, /수집 건수가 다릅니다/],
    [10_001, /수집 한도/],
  ] as const) {
    await withFetch(
      () => seoulResponse([createSeoulItem('1')], total),
      async () => assert.rejects(fetchSeoulCultureItems('secret', now), message)
    );
  }
});

test('거부된 키는 재시도하지 않고 오류에 키를 남기지 않는다', async () => {
  let calls = 0;
  await withFetch(
    () => {
      calls += 1;
      return seoulErrorResponse('INFO-100');
    },
    async () =>
      assert.rejects(fetchSeoulCultureItems('secret', now), (error: Error) => {
        assert.match(error.message, /INFO-100: 요청 거부/);
        assert.doesNotMatch(error.message, /secret/);
        return true;
      })
  );
  assert.equal(calls, 1);
});

test('목록을 한 번만 받아 상세에도 쓰고, 목록에 없는 행사는 건너뛴다', async () => {
  let calls = 0;
  await withFetch(
    url => {
      calls += 1;
      return seoulResponse(url.pathname.includes('/20/') || calls > 1 ? [] : [createSeoulItem('7')]);
    },
    async () => {
      const { d1, database } = await createSqliteD1();
      const source = createSeoulCultureSource('secret');
      assert.equal((await source.fetchRows(d1)).length, 1);
      const callsForList = calls;
      assert.equal((await source.fetchDetails('seoul:7', {}))?.details.complete, true);
      assert.equal(await source.fetchDetails('seoul:8', {}), null);
      assert.equal(calls, callsForList);
      database.close();
    }
  );
});

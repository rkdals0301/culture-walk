import {
  fetchCultureInfoDetails,
  fetchCultureInfoItems,
  mapCultureInfoItemToCulture,
  parseCultureInfoResponse,
} from '@/services/cultureInfoSource';
import { createTourApiDetailSummary, normalizeTourApiDetails } from '@/services/tourApiDetails';

import { createCultureInfoItemXml, createCultureInfoXml, withFetch } from './helpers/cultureInfo';

import assert from 'node:assert/strict';
import test from 'node:test';

const config = { baseUrl: 'https://apis.data.go.kr/B553457/cultureinfo', serviceKey: 'secret+key=' };

test('문화포털 목록 항목을 공연·전시 행사로 변환한다', () => {
  const xml = createCultureInfoXml([
    createCultureInfoItemXml('101', {
      title: '&amp;lt;봄날&amp;gt; 특별전 &amp;amp; 강연',
      realmName: '전시',
      thumbnail: 'http://www.culture.go.kr/upload/rdf/a.jpg?x=1&amp;y=2',
    }),
  ]);
  const { items, totalCount } = parseCultureInfoResponse(xml);
  const row = mapCultureInfoItemToCulture(items[0], 'A');

  assert.equal(totalCount, 1);
  assert.equal(row.sourceKey, 'cultureinfo:101');
  assert.equal(row.title, '<봄날> 특별전 & 강연');
  assert.equal(row.classification, '전시');
  assert.equal(row.guName, '서울 종로구');
  assert.equal(row.place, '세종문화회관');
  assert.equal(row.lat, 37.5725);
  assert.equal(row.lng, 126.9757);
  assert.equal(row.mainImage, 'https://www.culture.go.kr/upload/rdf/a.jpg?x=1&y=2');
  assert.equal(row.startDate, '2026-12-01T00:00:00.000Z');
});

test('분야와 서비스 유형으로 분류하고 허용하지 않은 이미지 주소는 버린다', () => {
  const classify = (realmName: string, serviceType: 'A' | 'C') =>
    mapCultureInfoItemToCulture({ seq: '1', realmName }, serviceType).classification;

  assert.equal(classify('뮤지컬/오페라', 'A'), '공연');
  assert.equal(classify('아동/가족', 'A'), '공연');
  assert.equal(classify('교육/체험', 'A'), '교육·체험');
  assert.equal(classify('기타', 'C'), '교육·체험');
  assert.equal(classify('기타', 'A'), '기타');
  assert.equal(classify('도서', 'A'), '기타');
  assert.equal(
    mapCultureInfoItemToCulture({ seq: '1', thumbnail: 'https://example.com/a.jpg' }, 'A').mainImage,
    null
  );
});

test('공연·전시와 교육·체험을 각각 끝 페이지까지 수집한다', async () => {
  const requests: URL[] = [];
  const pageOne = Array.from({ length: 100 }, (_, index) => createCultureInfoItemXml(String(index + 1)));
  await withFetch(
    url => {
      requests.push(url);
      if (url.searchParams.get('serviceTp') === 'C') return new Response(createCultureInfoXml([]));
      return new Response(
        createCultureInfoXml(url.searchParams.get('PageNo') === '1' ? pageOne : [createCultureInfoItemXml('101')], 101)
      );
    },
    async () => {
      const rows = await fetchCultureInfoItems(config, new Date('2026-12-28T16:00:00.000Z'));
      assert.equal(rows.length, 101);
    }
  );
  assert.equal(requests.length, 3);
  assert.equal(requests[0].searchParams.get('numOfrows'), '100');
  assert.equal(requests[0].searchParams.get('from'), '20261229');
  assert.equal(requests[0].searchParams.get('serviceKey'), 'secret+key=');
});

test('일부만 받은 목록은 완전한 스냅샷으로 취급하지 않는다', async () => {
  await withFetch(
    () => new Response(createCultureInfoXml([createCultureInfoItemXml('1')], 100)),
    async () => assert.rejects(fetchCultureInfoItems(config), /수집 건수가 다릅니다/)
  );
});

test('수집 한도를 넘는 목록은 잘라서 반영하지 않는다', async () => {
  await withFetch(
    () => new Response(createCultureInfoXml([createCultureInfoItemXml('1')], 5_001)),
    async () => assert.rejects(fetchCultureInfoItems(config), /수집 한도/)
  );
});

test('활용신청 전 키 거부는 재시도하지 않고 키를 오류에 남기지 않는다', async () => {
  let calls = 0;
  await withFetch(
    () => {
      calls += 1;
      return new Response(
        '<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg><returnAuthMsg>SERVICE_ACCESS_DENIED_ERROR</returnAuthMsg><returnReasonCode>20</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>'
      );
    },
    async () =>
      assert.rejects(fetchCultureInfoItems(config), (error: Error) => {
        assert.match(error.message, /SERVICE_ACCESS_DENIED_ERROR/);
        assert.doesNotMatch(error.message, /secret/);
        return true;
      })
  );
  assert.equal(calls, 1);
});

test('상세 정보의 요금·링크·소개를 기존 상세 구조로 저장한다', async () => {
  await withFetch(
    url => {
      assert.equal(url.searchParams.get('seq'), '101');
      return new Response(
        createCultureInfoXml([
          createCultureInfoItemXml('101', {
            price: 'R석 50,000원',
            url: 'https://tickets.example.com/101?a=1&amp;b=2',
            phone: '02-000-0000',
            placeAddr: '서울 종로구 세종대로 175',
            contents1: '<![CDATA[<p>작품 <봄날>을 만납니다.</p>]]>',
          }),
        ])
      );
    },
    async () => {
      const details = await fetchCultureInfoDetails(config, '101');
      const normalized = normalizeTourApiDetails(details);
      assert.equal(details.complete, true);
      assert.equal(normalized.overview, '작품 〈봄날〉을 만납니다.');
      assert.equal(normalized.eventHomepage, 'https://tickets.example.com/101?a=1&b=2');
      assert.equal(normalized.contact, '02-000-0000');
      assert.equal(normalized.placeInformation, '서울 종로구 세종대로 175');
      assert.equal(createTourApiDetailSummary(details).isFree, '유료');
    }
  );
});

import { readCultureAccessibilitySyncStatusCache, writeCultureAccessibilitySyncStatusCache } from '@/cache/kv';
import { type AccessiblePlace, getVenueNames, matchAccessiblePlaces } from '@/services/cultureAccessibilityMatch';
import {
  describeAccessibilitySyncError,
  hasPendingAccessibilityWork,
  normalizeAccessibilityFields,
  syncCultureAccessibility,
} from '@/services/cultureAccessibilitySync';
import { getCulturePublicRead } from '@/services/cultureReadModel';

import assert from 'node:assert/strict';
import test from 'node:test';

import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

const now = new Date('2026-12-29T03:00:00.000Z');
const nextDay = new Date('2026-12-30T03:00:00.000Z');
const source = { baseUrl: 'https://barrier-free.test/KorWithService2', serviceKey: 'test' };

const place = (value: Partial<AccessiblePlace>): AccessiblePlace => ({
  contentId: '900',
  typeId: '14',
  title: '동대문디자인플라자(DDP)',
  lat: 37.5665,
  lng: 127.009,
  modifiedTime: '20261201000000',
  ...value,
});
const matchVenue = (venue: string, target: Partial<AccessiblePlace>) =>
  matchAccessiblePlaces([place(target)], [{ sourceKey: 'tourapi:1', venue, lat: 37.5665, lng: 127.009 }]).get(
    'tourapi:1'
  );

test('a venue is linked only by its whole name at the same location', () => {
  assert.equal(matchVenue('동대문디자인플라자', {})?.basis, 'venue');
  assert.ok(matchVenue('동대문디자인플라자(DDP)', {}));
  assert.ok(matchVenue('청와대 사랑채 1층', { title: '청와대사랑채' }));
  assert.ok(matchVenue('구남로, 해운대해수욕장 일원', { title: '해운대해수욕장' }));
  assert.ok(matchVenue('일산 킨텍스 제1전시장', { title: '킨텍스(KINTEX)' }));

  assert.equal(matchVenue('광안리 해변 일원', { title: '광안리해수욕장' }), undefined);
  assert.equal(matchVenue('서울광장시장', { title: '서울광장' }), undefined);
  assert.equal(matchVenue('동대문디자인플라자', { lat: 37.6 }), undefined);
  assert.equal(matchVenue('동대문디자인플라자', { lat: Number.NaN }), undefined);
  assert.equal(matchVenue('', {}), undefined);
});

test('places too large for one description are not used', () => {
  assert.equal(matchVenue('감악산 정상', { title: '감악산' }), undefined);
  assert.equal(matchVenue('청계천 일대', { title: '청계천' }), undefined);
  assert.equal(matchVenue('인사동 거리', { title: '인사동' }), undefined);
  assert.equal(matchVenue('성신여자대학교 운정그린캠퍼스 (대강당)', { title: '성신여자대학교' }), undefined);
  // The same names also locate events, where a campus is precise enough.
  assert.ok(getVenueNames('경북대학교 대강당').includes('경북대학교'));
});

test('a hall does not take over the description of the park around it or of its namesake', () => {
  assert.equal(matchVenue('올림픽공원 (올림픽홀)', { title: '올림픽공원' }), undefined);
  assert.equal(matchVenue('올림픽공원 (KSPO DOME(체조경기장))', { title: '올림픽공원' }), undefined);
  assert.equal(matchVenue('서울어린이대공원 (아트센터)', { title: '서울어린이대공원' }), undefined);
  assert.ok(matchVenue('운정호수공원 일대', { title: '운정호수공원' }));

  assert.equal(matchVenue('국립정동극장 세실 (구.세실극장)', { title: '국립정동극장' }), undefined);
  assert.ok(matchVenue('국립정동극장 세실 (구.세실극장)', { title: '국립정동극장 세실' }));
  assert.ok(matchVenue('국립정동극장 (국립정동극장)', { title: '국립정동극장' }));
  assert.equal(matchVenue('서울역사박물관 딜쿠샤', { title: '서울역사박물관' }), undefined);
  assert.ok(matchVenue('서울역사박물관 1층 기획전시실', { title: '서울역사박물관' }));
});

test('information registered for the event itself wins over the venue', () => {
  const match = matchAccessiblePlaces(
    [place({}), place({ contentId: '1', typeId: '15', title: '서울라이트', lat: Number.NaN })],
    [{ sourceKey: 'tourapi:1', venue: '동대문디자인플라자', lat: 37.5665, lng: 127.009 }]
  ).get('tourapi:1');
  assert.equal(match?.basis, 'event');
});

test('source text is kept as written and empty values stay unknown', () => {
  assert.deepEqual(
    normalizeAccessibilityFields({
      contentid: '900',
      elevator: '엘리베이터 있음_무장애 편의시설',
      parking: '장애인 주차구역 있음(4대)<br>주차 도움 필요_무장애 편의시설',
      wheelchair: '',
      restroom: ' - ',
      stroller: '대여 불가',
      room: '장애인 객실 있음',
    }),
    { elevator: '엘리베이터 있음', parking: '장애인 주차구역 있음(4대)\n주차 도움 필요', stroller: '대여 불가' }
  );
});

const createFixture = async () => {
  const fixture = await createSqliteD1();
  for (const [id, venue] of [
    [1, '동대문디자인플라자'],
    [2, '화천천 일원'],
    [3, '동대문디자인플라자 야외'],
  ] as const) {
    fixture.database
      .prepare(
        `INSERT INTO cultures (id, source_key, title, classification, place, lat, lng, start_date, end_date, registration_date)
         VALUES (?, ?, ?, '축제', '주소', 37.5665, 127.009, '2026-12-20T00:00:00.000Z', '2099-01-10T00:00:00.000Z', 'v1')`
      )
      .run(id, `tourapi:${id}`, `행사 ${id}`);
    fixture.database
      .prepare(
        `INSERT INTO culture_tour_api_details (source_key, source_modified_at, intro_json, is_complete) VALUES (?, 'v1', ?, 1)`
      )
      .run(`tourapi:${id}`, JSON.stringify({ eventplace: venue }));
  }
  return fixture;
};

const withSource = async (
  handler: (operation: string, url: URL) => { items: unknown[]; totalCount?: number } | Response,
  run: (requests: string[]) => Promise<void>
) => {
  const original = globalThis.fetch;
  const requests: string[] = [];
  globalThis.fetch = (async input => {
    const url = new URL(String(input));
    const operation = url.pathname.split('/').at(-1) ?? '';
    requests.push(operation);
    const answer = handler(operation, url);
    if (answer instanceof Response) return answer;
    const { items, totalCount = items.length } = answer;
    return Response.json({
      response: { header: { resultCode: '0000' }, body: { items: items.length ? { item: items } : '', totalCount } },
    });
  }) as typeof fetch;
  try {
    await run(requests);
  } finally {
    globalThis.fetch = original;
  }
};

const listItem = {
  contentid: '900',
  title: '동대문디자인플라자(DDP)',
  mapx: '127.009',
  mapy: '37.5665',
  modifiedtime: '20261201000000',
};

test(
  'linked information reaches the public detail once a day and disappears with its source',
  sqliteTestOptions,
  async () => {
    const { d1, database } = await createFixture();
    let listed = true;
    await withSource(
      (operation, url) => {
        if (operation === 'detailWithTour2') return { items: [{ contentid: '900', elevator: '엘리베이터 있음' }] };
        // The service keeps other places, so an empty answer for one type is normal.
        if (url.searchParams.get('contentTypeId') === '12')
          return { items: [{ ...listItem, contentid: '1000', title: '다른 곳' }] };
        return { items: listed && url.searchParams.get('contentTypeId') === '14' ? [listItem] : [] };
      },
      async requests => {
        assert.equal(await hasPendingAccessibilityWork(d1, now), true);
        const { changedCultureIds } = await syncCultureAccessibility(d1, { source, now });
        assert.deepEqual(changedCultureIds.sort(), [1, 3]);
        // Two events at one venue need one request.
        assert.equal(requests.filter(operation => operation === 'detailWithTour2').length, 1);
        assert.equal(await hasPendingAccessibilityWork(d1, now), false);
        assert.equal(await hasPendingAccessibilityWork(d1, nextDay), true);

        assert.deepEqual((await getCulturePublicRead(1, { d1 })).culture?.accessibility, {
          basis: 'venue',
          placeName: '동대문디자인플라자(DDP)',
          fields: { elevator: '엘리베이터 있음' },
        });
        assert.equal((await getCulturePublicRead(2, { d1 })).culture?.accessibility, undefined);

        assert.deepEqual((await syncCultureAccessibility(d1, { source, now: nextDay })).changedCultureIds, []);
        listed = false;
        assert.deepEqual(
          (await syncCultureAccessibility(d1, { source, now: nextDay })).changedCultureIds.sort(),
          [1, 3]
        );
        assert.equal((await getCulturePublicRead(1, { d1 })).culture?.accessibility, undefined);
      }
    );
    database.close();
  }
);

test('an unapproved key or a partial list keeps what is already published', sqliteTestOptions, async () => {
  const { d1, database } = await createFixture();
  database.exec(`INSERT INTO culture_accessibility VALUES
    ('tourapi:1', 'venue', '동대문디자인플라자', 'old', '{"elevator":"엘리베이터 있음"}', '2026-12-28')`);
  await withSource(
    () => new Response('Forbidden', { status: 403 }),
    async () => {
      await assert.rejects(
        syncCultureAccessibility(d1, { source, now }),
        /Barrier-free list failed at type=12, page=1: TourAPI 요청 실패: HTTP 403/
      );
    }
  );
  await withSource(
    () => ({ items: [], totalCount: 7 }),
    async () => {
      await assert.rejects(syncCultureAccessibility(d1, { source, now }), /incomplete/);
    }
  );
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM culture_accessibility').get()?.count, 1);
  assert.equal(await hasPendingAccessibilityWork(d1, now), true);
  database.close();
});

test(
  'a list one row short still links events and keeps a place that is only missing from it',
  sqliteTestOptions,
  async () => {
    const { d1, database } = await createFixture();
    database.exec(`INSERT INTO culture_accessibility VALUES
    ('tourapi:2', 'event', '행사 2', 'event:2:v1', '{"elevator":"엘리베이터 있음"}', '2026-12-28')`);
    const others = Array.from({ length: 198 }, (_, index) => ({
      ...listItem,
      contentid: String(1000 + index),
      title: `다른 곳 ${index}`,
    }));
    let stillThere = true;
    await withSource(
      (operation, url) => {
        if (operation === 'detailWithTour2') {
          if (url.searchParams.get('contentId') === '2' && !stillThere) return { items: [] };
          return { items: [{ elevator: '엘리베이터 있음' }] };
        }
        if (url.searchParams.get('contentTypeId') !== '14') return { items: [] };
        return { items: [listItem, ...others], totalCount: 200 };
      },
      async () => {
        assert.deepEqual((await syncCultureAccessibility(d1, { source, now })).changedCultureIds.sort(), [1, 3]);
        assert.ok((await getCulturePublicRead(2, { d1 })).culture?.accessibility);
        assert.equal(await hasPendingAccessibilityWork(d1, now), false);

        stillThere = false;
        assert.deepEqual((await syncCultureAccessibility(d1, { source, now: nextDay })).changedCultureIds, [2]);
      }
    );
    database.close();
  }
);

test('the last result is kept for the status page without internal details', async () => {
  assert.equal(describeAccessibilitySyncError(new Error('TourAPI 요청 실패: HTTP 403')), 'TourAPI 요청 실패: HTTP 403');
  assert.equal(describeAccessibilitySyncError(new TypeError('D1_ERROR: no such table')), 'TypeError');

  const values = new Map<string, string>();
  const cache = {
    get: async (key: string) => JSON.parse(values.get(key) ?? 'null') as unknown,
    put: async (key: string, value: string) => void values.set(key, value),
  } as unknown as Parameters<typeof readCultureAccessibilitySyncStatusCache>[0];
  const status = {
    checkedAt: now.toISOString(),
    outcome: 'failed' as const,
    reason: 'TourAPI 요청 실패: HTTP 403',
    places: 0,
    matchedEvents: 0,
    matchedVenues: 0,
  };
  await writeCultureAccessibilitySyncStatusCache(status, cache);
  assert.deepEqual(await readCultureAccessibilitySyncStatusCache(cache), status);
});

test('a failed detail request is reported and retried by the next run', sqliteTestOptions, async () => {
  const { d1, database } = await createFixture();
  await withSource(
    (operation, url) => {
      if (operation === 'detailWithTour2') return new Response('Error', { status: 500 });
      return { items: url.searchParams.get('contentTypeId') === '14' ? [listItem] : [] };
    },
    async () => {
      const result = await syncCultureAccessibility(d1, { source, now });
      assert.equal(result.complete, false);
      assert.equal(result.reason, '상세 2건 실패: TourAPI 요청 실패: HTTP 500');
      assert.equal(await hasPendingAccessibilityWork(d1, now), true);
    }
  );
  database.close();
});

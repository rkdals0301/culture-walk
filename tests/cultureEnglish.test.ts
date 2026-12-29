import type { NewCultureRow } from '@/db/schema';
import { formatRegionName } from '@/i18n/koreanNames';
import { getLocaleFromPathname, localizePath, stripLocale } from '@/i18n/locale';
import { hasPendingEnglishWork, syncCultureEnglish } from '@/services/cultureEnglishSync';
import { queryCultureListFromD1 } from '@/services/cultureListRepository';
import { matchOfficialEnglish, splitOfficialTitle } from '@/services/cultureOfficialEnglish';
import { DAILY_NEURON_LIMIT, estimateNeurons, parseTranslation } from '@/services/cultureTranslator';
import { formatCultureData } from '@/utils/cultureDisplayUtils';

import assert from 'node:assert/strict';
import test from 'node:test';

import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

const now = new Date('2026-12-28T03:00:00.000Z');
const official = { baseUrl: 'https://english.test/EngService2', serviceKey: 'test' };

const createFixture = async (count: number) => {
  const fixture = await createSqliteD1();
  for (let id = 1; id <= count; id += 1) {
    fixture.database
      .prepare(
        `INSERT INTO cultures (id, source_key, title, classification, place, gu_name, lat, lng, start_date, end_date,
           registration_date, is_free, use_fee)
         VALUES (?, ?, ?, '축제', '서울광장', '강원 화천군', ?, 126.98, '2026-12-20T00:00:00.000Z',
           '2099-01-10T00:00:00.000Z', 'v1', '무료', '무료')`
      )
      .run(id, `tourapi:${id}`, `산천어축제 ${'가'.repeat(id)}`, 37 + id / 10);
    fixture.database
      .prepare(
        `INSERT INTO culture_tour_api_details (source_key, source_modified_at, common_json, intro_json, is_complete)
         VALUES (?, 'v1', ?, '{"eventplace":"화천천 일원"}', 1)`
      )
      .run(`tourapi:${id}`, JSON.stringify({ overview: '얼음낚시를 즐기는 겨울 축제입니다.' }));
  }
  return fixture;
};

const withFetch = async (handler: (url: URL) => unknown[], run: () => Promise<void>) => {
  const original = globalThis.fetch;
  globalThis.fetch = (async input => {
    const item = handler(new URL(String(input)));
    return Response.json({
      response: { header: { resultCode: '0000' }, body: { items: { item }, totalCount: item.length } },
    });
  }) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
};

const answer = (content: string, usage = { prompt_tokens: 600, completion_tokens: 200 }) => ({
  choices: [{ message: { content }, finish_reason: 'stop' }],
  usage,
});
const goodAnswer = answer(
  '<title>Ice Fishing Festival</title><place>Seoul Plaza</place><overview>A winter festival.</overview>'
);
const markOfficialSynced = (database: Awaited<ReturnType<typeof createFixture>>['database'], neurons = 0) =>
  database
    .prepare("INSERT INTO culture_translation_days (day, neurons, official_synced_at) VALUES ('2026-12-28', ?, 'x')")
    .run(neurons);

test('language paths keep Korean addresses unchanged and put English under /en', () => {
  assert.equal(getLocaleFromPathname('/en/map/3'), 'en');
  assert.equal(getLocaleFromPathname('/en'), 'en');
  assert.equal(getLocaleFromPathname('/entry'), 'ko');
  assert.equal(stripLocale('/en/map/3'), '/map/3');
  assert.equal(stripLocale('/en'), '/');
  assert.equal(localizePath('/saved', 'ko'), '/saved');
  assert.equal(localizePath('/saved', 'en'), '/en/saved');
  assert.equal(localizePath('/', 'en'), '/en');
});

test('official English is paired by Korean name, dates and distance, never by guesswork', () => {
  const candidate = {
    sourceKey: 'tourapi:1',
    title: '제23회 보령머드축제',
    startDate: '2026-07-20T00:00:00.000Z',
    endDate: '2026-07-30T00:00:00.000Z',
    lat: 36.3,
    lng: 126.5,
  };
  const row = (value: Partial<NewCultureRow>) =>
    ({
      ...candidate,
      sourceKey: 'tourapi:900',
      title: 'Boryeong Mud Festival (보령머드축제)',
      ...value,
    }) as NewCultureRow;

  assert.deepEqual(splitOfficialTitle('Boryeong Mud Festival (보령머드축제)'), {
    english: 'Boryeong Mud Festival',
    korean: '보령머드축제',
  });
  assert.equal(matchOfficialEnglish([row({})], [candidate]).size, 1);
  assert.equal(matchOfficialEnglish([row({ title: 'Boryeong Mud Festival' })], [candidate]).size, 1);
  assert.equal(matchOfficialEnglish([row({ title: 'Sea Festival (바다노래축제)' })], [candidate]).size, 0);
  assert.equal(matchOfficialEnglish([row({ lat: 36.5 })], [candidate]).size, 0);
  assert.equal(
    matchOfficialEnglish(
      [row({ startDate: '2027-07-20T00:00:00.000Z', endDate: '2027-07-30T00:00:00.000Z' })],
      [candidate]
    ).size,
    0
  );
  assert.equal(
    matchOfficialEnglish([row({ title: 'Some Festival' })], [candidate, { ...candidate, sourceKey: 'tourapi:2' }]).size,
    0
  );
});

test('an unusable model answer is rejected', () => {
  const input = { title: '축제', place: '광장', overview: '소개' };
  assert.throws(() => parseTranslation('Sure! Here it is', input));
  assert.throws(() => parseTranslation('<title>축제 Festival</title>', input));
  assert.deepEqual(parseTranslation('<title>Festival</title><overview>Intro</overview><useFee>1</useFee>', input), {
    title: 'Festival',
    place: '',
    texts: { overview: 'Intro' },
  });
});

test('official text is stored first and only the rest is machine translated', sqliteTestOptions, async () => {
  const { d1, database } = await createFixture(2);
  let aiCalls = 0;
  await withFetch(
    url => {
      if (url.pathname.endsWith('/searchFestival2')) {
        return [
          {
            contentid: '900',
            title: 'Official Ice Festival (산천어축제 가)',
            eventstartdate: '20261220',
            eventenddate: '20990110',
            mapx: '126.98',
            mapy: '37.1',
            modifiedtime: '20261201000000',
          },
        ];
      }
      if (url.pathname.endsWith('/detailCommon2')) return [{ contentid: '900', overview: 'Official overview' }];
      return url.pathname.endsWith('/detailIntro2') ? [{ contentid: '900', eventplace: 'Hwacheon Stream' }] : [];
    },
    async () => {
      const ai = {
        run: async () => {
          aiCalls += 1;
          return goodAnswer;
        },
      };
      assert.equal(await hasPendingEnglishWork(d1, { canTranslate: true, now }), true);
      const result = await syncCultureEnglish(d1, { official, ai, now });
      assert.deepEqual(result.changedCultureIds.sort(), [1, 2]);
      assert.equal(aiCalls, 1);
      assert.equal(await hasPendingEnglishWork(d1, { canTranslate: true, now }), false);
      assert.deepEqual((await syncCultureEnglish(d1, { official, ai, now })).changedCultureIds, []);
      assert.equal(aiCalls, 1);
    }
  );

  const { items, searchIndex } = await queryCultureListFromD1(d1);
  const byId = new Map(items.map(item => [item.id, item]));
  assert.deepEqual(byId.get(1)?.en, { source: 'official', title: 'Official Ice Festival', place: 'Hwacheon Stream' });
  assert.deepEqual(byId.get(2)?.en, { source: 'machine', title: 'Ice Fishing Festival', place: 'Seoul Plaza' });
  assert.match(searchIndex.get(2) ?? '', /ice fishing/i);
  assert.match(searchIndex.get(2) ?? '', new RegExp(formatRegionName('강원 화천군', 'en'), 'i'));

  const [korean] = formatCultureData([byId.get(2)!], 'ko');
  const [english] = formatCultureData([byId.get(2)!], 'en');
  assert.equal(korean.title, '산천어축제 가가');
  assert.equal(english.title, 'Ice Fishing Festival');

  // A changed Korean source is translated again; an official text stays.
  database.exec("UPDATE cultures SET registration_date = 'v2'");
  database.exec("UPDATE culture_tour_api_details SET source_modified_at = 'v2'");
  assert.equal(await hasPendingEnglishWork(d1, { canTranslate: true, now }), true);
  database.close();
});

test('translation stops at the daily allowance and resumes the next day', sqliteTestOptions, async () => {
  const { d1, database } = await createFixture(5);
  const perCall = estimateNeurons({ title: '가'.repeat(12), place: '서울광장', overview: '가'.repeat(20) });
  markOfficialSynced(database, DAILY_NEURON_LIMIT - perCall * 2);
  let calls = 0;
  // No usage in the answer: the reservation must stand.
  const ai = {
    run: async () => {
      calls += 1;
      return { response: '<title>Festival</title>' };
    },
  };
  await syncCultureEnglish(d1, { official, ai, now });
  assert.ok(calls >= 1 && calls <= 2, `calls=${calls}`);
  const used = () =>
    Number(database.prepare("SELECT neurons FROM culture_translation_days WHERE day = '2026-12-28'").get()?.neurons);
  assert.ok(used() <= DAILY_NEURON_LIMIT, `used=${used()}`);
  const before = calls;
  await syncCultureEnglish(d1, { official, ai, now });
  assert.ok(used() <= DAILY_NEURON_LIMIT);
  assert.ok(calls - before <= 1);

  database.exec("INSERT INTO culture_translation_days (day, official_synced_at) VALUES ('2026-12-29', 'x')");
  await syncCultureEnglish(d1, { official, ai, now: new Date('2026-12-29T03:00:00.000Z') });
  assert.equal(calls, 5);
  database.close();
});

test('a failing translation is retried at most three times per Korean version', sqliteTestOptions, async () => {
  const { d1, database } = await createFixture(1);
  markOfficialSynced(database);
  let calls = 0;
  const ai = {
    run: async () => {
      calls += 1;
      throw new Error('model unavailable');
    },
  };
  for (let index = 0; index < 5; index += 1) await syncCultureEnglish(d1, { official, ai, now });
  assert.equal(calls, 3);
  assert.equal((await queryCultureListFromD1(d1)).items[0].en, undefined);
  database.close();
});

test('an unavailable English service does not block translation', sqliteTestOptions, async () => {
  const { d1, database } = await createFixture(1);
  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response('Forbidden', { status: 403 })) as typeof fetch;
  try {
    const result = await syncCultureEnglish(d1, { official, ai: { run: async () => goodAnswer }, now });
    assert.deepEqual(result.changedCultureIds, [1]);
    assert.equal(await hasPendingEnglishWork(d1, { canTranslate: true, now }), true);
  } finally {
    globalThis.fetch = original;
    database.close();
  }
});

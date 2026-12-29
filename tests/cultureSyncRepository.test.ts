import type { NewCultureRow } from '@/db/schema';
import { queryCultureListFromD1 } from '@/services/cultureListRepository';
import { reconcileCultureSnapshot, toJsonPayloads } from '@/services/cultureSyncRepository';

import assert from 'node:assert/strict';
import test from 'node:test';

import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

const createRows = (count: number, prefix = 'tourapi:'): NewCultureRow[] =>
  Array.from({ length: count }, (_, index) => ({
    sourceKey: `${prefix}${index}`,
    title: `문화 행사 ${index}`,
    startDate: '2099-07-13T00:00:00.000Z',
    endDate: '2099-07-14T00:00:00.000Z',
    place: '서울광장',
    guName: '중구',
    useFee: '요금 정보 확인 필요',
    lat: 37.5665,
    lng: 126.978,
  }));

const createFixture = async () => {
  const { database, d1 } = await createSqliteD1();
  const read = (sourceKey: string) => database.prepare('SELECT * FROM cultures WHERE source_key = ?').get(sourceKey);
  const countChanges = async (task: () => Promise<unknown>) => {
    const total = () => Number(database.prepare('SELECT total_changes() AS count').get()?.count);
    const before = total();
    await task();
    return total() - before;
  };
  return { database, d1, read, countChanges };
};

test('바뀐 행사만 쓰고 주소로 쓰이는 id와 상세에서 채운 값은 유지한다', sqliteTestOptions, async () => {
  const { database, d1, read, countChanges } = await createFixture();
  const rows = createRows(10);
  assert.equal((await reconcileCultureSnapshot(d1, rows)).inserted, 10);
  const id = read('tourapi:3')?.id;
  database.exec("UPDATE cultures SET use_fee = '전석 5,000원' WHERE source_key = 'tourapi:3'");

  assert.equal(await countChanges(() => reconcileCultureSnapshot(d1, rows)), 0);

  const changed = rows.map(row => (row.sourceKey === 'tourapi:3' ? { ...row, title: '바뀐 "제목"', lat: null } : row));
  assert.equal(
    await countChanges(async () =>
      assert.deepEqual(await reconcileCultureSnapshot(d1, changed), {
        inserted: 0,
        updated: 1,
        reactivated: 0,
        deactivated: 0,
      })
    ),
    1
  );
  assert.equal(read('tourapi:3')?.title, '바뀐 "제목"');
  assert.equal(read('tourapi:3')?.lat, null);
  assert.equal(read('tourapi:3')?.id, id);
  assert.equal(read('tourapi:3')?.use_fee, '전석 5,000원');
  database.close();
});

test('두 번 연속 빠진 행사만 숨기고 다시 나타나면 같은 id로 되살린다', sqliteTestOptions, async () => {
  const { database, d1, read } = await createFixture();
  const rows = createRows(10);
  await reconcileCultureSnapshot(d1, rows);
  const id = read('tourapi:9')?.id;

  assert.equal((await reconcileCultureSnapshot(d1, rows.slice(0, 9))).deactivated, 0);
  assert.equal(read('tourapi:9')?.is_active, 1);
  await reconcileCultureSnapshot(d1, rows);
  assert.equal(read('tourapi:9')?.missing_snapshot_count, 0);

  await reconcileCultureSnapshot(d1, rows.slice(0, 9));
  assert.equal((await reconcileCultureSnapshot(d1, rows.slice(0, 9))).deactivated, 1);
  assert.equal(read('tourapi:9')?.is_active, 0);
  assert.ok(read('tourapi:9')?.deactivated_at);

  assert.equal((await reconcileCultureSnapshot(d1, rows)).reactivated, 1);
  assert.equal(read('tourapi:9')?.is_active, 1);
  assert.equal(read('tourapi:9')?.deactivated_at, null);
  assert.equal(read('tourapi:9')?.id, id);
  database.close();
});

test('한 출처의 반영은 다른 출처의 행사를 건드리지 않는다', sqliteTestOptions, async () => {
  const { database, d1, countChanges } = await createFixture();
  await reconcileCultureSnapshot(d1, createRows(5));
  await reconcileCultureSnapshot(d1, createRows(8, 'seoul:'), { sourceKeyPrefix: 'seoul:' });
  assert.equal(await countChanges(() => reconcileCultureSnapshot(d1, createRows(5))), 0);
  await assert.rejects(reconcileCultureSnapshot(d1, createRows(8, 'seoul:')), /다른 출처/);
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM cultures WHERE is_active = 1').get()?.count, 13);
  database.close();
});

test('급감한 스냅샷은 아무것도 쓰지 않지만 이미 끝난 행사는 기준에서 뺀다', sqliteTestOptions, async () => {
  const { database, d1, countChanges } = await createFixture();
  await reconcileCultureSnapshot(d1, createRows(10));
  let applied = false;
  const beforeApply = async () => {
    applied = true;
  };
  assert.equal(
    await countChanges(() => assert.rejects(reconcileCultureSnapshot(d1, createRows(6), { beforeApply }), /급감/)),
    0
  );
  assert.equal(applied, false);
  await assert.rejects(reconcileCultureSnapshot(d1, createRows(4)), /너무 적습니다/);

  database.exec(
    "UPDATE cultures SET end_date = '2020-01-01T00:00:00.000Z' WHERE source_key IN ('tourapi:8', 'tourapi:9')"
  );
  await reconcileCultureSnapshot(d1, createRows(6), { beforeApply });
  assert.equal(applied, true);
  database.close();
});

test('쓰기 직전에 락을 잃으면 반영하지 않는다', sqliteTestOptions, async () => {
  const { database, d1 } = await createFixture();
  const beforeApply = async () => {
    throw new Error('lease lost');
  };
  await assert.rejects(reconcileCultureSnapshot(d1, createRows(5), { beforeApply }), /lease lost/);
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM cultures').get()?.count, 0);
  database.close();
});

test('큰 묶음은 D1 문자열 한도 안에서 나누고 순서와 내용을 지킨다', () => {
  const values = Array.from({ length: 50 }, (_, index) => [index, '가'.repeat(100)]);
  const payloads = toJsonPayloads(values, 1_000);
  assert.ok(payloads.length > 1 && payloads.every(payload => payload.length <= 1_100));
  assert.deepEqual(
    payloads.flatMap(payload => JSON.parse(payload) as unknown[]),
    values
  );
  assert.deepEqual(toJsonPayloads([]), []);
});

test('the public list includes every event when it needs more than one page', sqliteTestOptions, async () => {
  const { database, d1 } = await createFixture();
  await reconcileCultureSnapshot(d1, createRows(2_000));
  const { items, searchIndex } = await queryCultureListFromD1(d1);
  assert.equal(new Set(items.map(item => item.id)).size, 2_000);
  assert.equal(searchIndex.size, 2_000);
  database.close();
});

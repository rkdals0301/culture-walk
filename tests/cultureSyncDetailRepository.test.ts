import {
  hasStaleCachedTourApiDetails,
  persistCultureDetailRefreshSuccess,
  readStaleCultureDetailRows,
} from '@/services/cultureSyncDetailRepository';
import { refreshStaleCachedTourApiDetails } from '@/services/cultureSyncDetails';

import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

import assert from 'node:assert/strict';
import test from 'node:test';

test('detail retry selection accepts elapsed ISO timestamps and blocks future retries', sqliteTestOptions, async () => {
  const { database, d1 } = await createSqliteD1();
  try {
    const now = Date.now();
    const insert = database.prepare('INSERT INTO cultures (source_key, detail_next_retry_at) VALUES (?, ?)');
    insert.run('tourapi:elapsed', new Date(now - 60_000).toISOString());
    insert.run('tourapi:future', new Date(now + 60_000).toISOString());
    insert.run('tourapi:sqlite-format', new Date(now - 60_000).toISOString().slice(0, 19).replace('T', ' '));

    assert.equal(await hasStaleCachedTourApiDetails(d1), true);
    const rows = await readStaleCultureDetailRows(d1);
    assert.deepEqual(rows.map(row => row.sourceKey).sort(), ['tourapi:elapsed', 'tourapi:sqlite-format']);

    database.exec("UPDATE cultures SET is_active = 0 WHERE source_key != 'tourapi:future'");
    assert.equal(await hasStaleCachedTourApiDetails(d1), false);
  } finally {
    database.close();
  }
});

test('an empty mandatory upstream detail preserves the existing detail and fee in SQLite', sqliteTestOptions, async () => {
  const { database, d1 } = await createSqliteD1();
  const originalFetch = globalThis.fetch;
  database.exec(`
    INSERT INTO cultures (source_key, use_fee, detail_refresh_requested_at)
    VALUES ('tourapi:123', '기존 요금', CURRENT_TIMESTAMP);
    INSERT INTO culture_tour_api_details (source_key, common_json, is_complete)
    VALUES ('tourapi:123', '{"overview":"기존 상세 설명"}', 1);
  `);
  globalThis.fetch = (async input => {
    const empty = new URL(String(input)).pathname.endsWith('/detailCommon2');
    return Response.json({ response: {
      header: { resultCode: '0000' },
      body: { items: { item: empty ? [] : [{ contentid: '123' }] }, totalCount: empty ? 0 : 1 },
    } });
  }) as typeof fetch;
  try {
    const result = await refreshStaleCachedTourApiDetails(
      { baseUrl: 'https://tourapi.example', serviceKey: 'test' }, d1
    );
    assert.equal(result.refreshed, 0);
    assert.equal(database.prepare('SELECT use_fee FROM cultures').get()?.use_fee, '기존 요금');
    assert.equal(database.prepare('SELECT common_json FROM culture_tour_api_details').get()?.common_json, '{"overview":"기존 상세 설명"}');
    assert.equal(database.prepare('SELECT detail_sync_fail_count FROM cultures').get()?.detail_sync_fail_count, 1);
  } finally {
    globalThis.fetch = originalFetch;
    database.close();
  }
});

test('위치를 모르는 공연장은 한 번씩 먼저 조회하고, 찾은 위치를 같은 공연장의 행사에 모두 적용한다', sqliteTestOptions, async () => {
  const { database, d1 } = await createSqliteD1();
  try {
    const insert = database.prepare('INSERT INTO cultures (source_key, place, gu_name, lat, lng) VALUES (?, ?, ?, ?, ?)');
    insert.run('kopis:PF1', '아트홀', '서울', 37.5, 127);
    insert.run('kopis:PF2', '시민회관', '부산', null, null);
    insert.run('kopis:PF3', '시민회관', '부산', null, null);
    insert.run('kopis:PF4', '시민회관', '대전', null, null);
    insert.run('seoul:5', '시민회관', '부산', null, null);

    const rows = await readStaleCultureDetailRows(d1, 'kopis:', 10);
    assert.deepEqual(rows.map(row => row.sourceKey), ['kopis:PF2', 'kopis:PF4', 'kopis:PF1', 'kopis:PF3']);

    const details = { common: {}, intro: {}, info: [], images: [], complete: true };
    const location = { lat: 35.1, lng: 129, guName: '부산 동구' };
    await persistCultureDetailRefreshSuccess(d1, rows[0], details, new Date().toISOString(), location);
    const located = database.prepare("SELECT source_key AS key, gu_name AS gu FROM cultures WHERE lat = 35.1 ORDER BY id").all();
    assert.deepEqual(located.map(row => ({ ...row })), [
      { key: 'kopis:PF2', gu: '부산 동구' },
      { key: 'kopis:PF3', gu: '부산 동구' },
    ]);
  } finally {
    database.close();
  }
});

test('출처에서 사라진 행사는 재시도를 미뤄 다음 행사를 막지 않고, 출처 장애는 일찍 멈춘다', sqliteTestOptions, async () => {
  const { database, d1 } = await createSqliteD1();
  try {
    const insert = database.prepare('INSERT INTO cultures (source_key, place) VALUES (?, ?)');
    for (let index = 0; index < 40; index += 1) insert.run(`seoul:${index}`, `공연장 ${index}`);
    let calls = 0;
    const gone = {
      name: 'seoul', prefix: 'seoul:' as const, fetchRows: async () => [],
      fetchDetails: async () => { calls += 1; return null; },
    };
    const run = () => refreshStaleCachedTourApiDetails({ baseUrl: 'https://tourapi.example', serviceKey: 'test' }, d1, {
      additionalSources: [gone],
    });
    assert.equal((await run()).refreshed, 0);
    assert.equal(calls, 12);
    assert.equal((await readStaleCultureDetailRows(d1, 'seoul:', 100)).length, 28);
  } finally {
    database.close();
  }
});

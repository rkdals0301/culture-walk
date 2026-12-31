import { getPublicHealthReport } from '@/server/publicHealth';
import { shouldRunScheduledSync } from '@/services/cultureSyncSchedule';

import { createSqliteD1, sqliteTestOptions } from './helpers/sqliteD1';

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const now = new Date('2026-09-30T12:00:00.000Z');

test('health는 D1 바인딩이나 활성 행사가 없으면 사용 불가로 응답한다', sqliteTestOptions, async () => {
  const missing = await getPublicHealthReport({}, now);
  assert.equal(missing.httpStatus, 503);
  assert.equal(missing.body.status, 'unavailable');
  assert.equal(missing.body.reason, 'd1-binding-missing');

  const { d1, database } = await createSqliteD1();
  const empty = await getPublicHealthReport({ d1 }, now);
  database.close();

  assert.equal(empty.httpStatus, 503);
  assert.equal(empty.body.status, 'unavailable');
  assert.equal(empty.body.reason, 'catalog-empty');
  assert.equal(empty.body.itemCount, 0);
});

test('D1 동기화 이력이 오래되었거나 실패하면 degraded로 응답한다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
  database.exec(`
    INSERT INTO cultures (id, source_key, title, classification, place, lat, lng, start_date, end_date, is_free, use_fee)
    VALUES (1, 'tourapi:1', '테스트 축제', '축제', '서울광장', 37.56, 126.98, '2026-09-01T00:00:00.000Z', '2099-12-31T00:00:00.000Z', '무료', '무료');
    INSERT INTO culture_sync_runs (trigger, status, started_at, completed_at)
    VALUES ('github-actions', 'success', '2026-09-27T11:55:00.000Z', '2026-09-27T12:00:00.000Z');
  `);

  const stale = await getPublicHealthReport({ d1 }, now);
  assert.equal(stale.httpStatus, 200);
  assert.equal(stale.body.status, 'degraded');
  assert.equal(stale.body.reason, 'sync-stale');
  assert.equal(stale.body.latestSync?.completedAt, '2026-09-27T12:00:00.000Z');
  assert.equal(stale.body.latestSync?.ageHours, 72);
  assert.equal(shouldRunScheduledSync(stale.body), true);

  database.exec(`
    INSERT INTO culture_sync_runs (trigger, status, started_at, completed_at)
    VALUES ('github-actions', 'failed', '2026-09-30T11:00:00.000Z', '2026-09-30T11:01:00.000Z');
  `);
  const failed = await getPublicHealthReport({ d1 }, now);
  database.close();

  assert.equal(failed.httpStatus, 200);
  assert.equal(failed.body.status, 'degraded');
  assert.equal(failed.body.reason, 'sync-failed');
  assert.equal(shouldRunScheduledSync(failed.body), true);
});

test('D1에 활성 행사와 최신 동기화 이력이 있으면 healthy로 응답한다', sqliteTestOptions, async () => {
  const { d1, database } = await createSqliteD1();
  database.exec(`
    INSERT INTO cultures (id, source_key, title, classification, place, lat, lng, start_date, end_date, is_free, use_fee)
    VALUES (1, 'tourapi:1', '테스트 축제', '축제', '서울광장', 37.56, 126.98, '2026-09-01T00:00:00.000Z', '2099-12-31T00:00:00.000Z', '무료', '무료');
    INSERT INTO culture_sync_runs (trigger, status, started_at, completed_at)
    VALUES ('github-actions', 'success', '2026-09-30T10:55:00.000Z', '2026-09-30T11:00:00.000Z');
    INSERT INTO culture_accessibility_days (day, synced_at)
    VALUES ('2026-09-30', '2026-09-30T11:05:00.000Z');
    INSERT INTO culture_accessibility (source_key, basis, place_name, source_version, fields_json, updated_at)
    VALUES ('tourapi:1', 'venue', '서울광장', 'v1', '{"elevator":"있음"}', '2026-09-30T11:05:00.000Z');
  `);

  const report = await getPublicHealthReport({ d1 }, now);
  database.close();

  assert.equal(report.httpStatus, 200);
  assert.equal(report.body.status, 'healthy');
  assert.equal(report.body.reason, null);
  assert.equal(report.body.servingSource, 'd1');
  assert.equal(report.body.databaseStatus, 'connected');
  assert.equal(report.body.itemCount, 1);
  assert.equal(report.body.lastSyncedAt, '2026-09-30T11:00:00.000Z');
  assert.equal(report.body.latestSync?.ageHours, 1);
  assert.deepEqual(report.body.accessibilitySync, {
    checkedAt: '2026-09-30T11:05:00.000Z',
    matchedEvents: 0,
    matchedVenues: 1,
  });
});

test('성공한 TourAPI snapshot 처리 뒤에만 동기화 성공 이력을 기록한다', async () => {
  const syncServicePath = fileURLToPath(new URL('../src/services/cultureSyncService.ts', import.meta.url));
  const source = await readFile(syncServicePath, 'utf8');
  const applyIndex = source.indexOf('await reconcileCultureSnapshot(');
  const completedIndex = source.indexOf('await completeCultureSyncRun(');
  const returnIndex = source.indexOf('return result;', completedIndex);

  assert.ok(applyIndex >= 0 && completedIndex > applyIndex);
  assert.ok(returnIndex > completedIndex);
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const publicReadPaths = [
  '../src/app/api/cultures/route.ts',
  '../src/app/api/cultures/feed/route.ts',
  '../src/app/api/cultures/viewport/route.ts',
  '../src/app/api/cultures/[id]/route.ts',
  '../src/app/_shared/mapDetail.tsx',
  '../src/app/sitemap.ts',
  '../src/app/api/health/route.ts',
].map(path => fileURLToPath(new URL(path, import.meta.url)));

test('공개 조회 경로는 D1 데이터베이스를 직접 읽지 않는다', async () => {
  const sources = await Promise.all(publicReadPaths.map(path => readFile(path, 'utf8')));

  for (const source of sources) {
    assert.doesNotMatch(source, /@\/db\/client|getDb\(|@\/db\/schema/);
  }
});

test('공개 상세 조회는 요청 시 D1 refresh write를 만들지 않는다', async () => {
  const detailApi = await readFile(publicReadPaths[3], 'utf8');
  const detailPage = await readFile(publicReadPaths[4], 'utf8');

  assert.doesNotMatch(detailApi, /requestCultureDetailRefresh|writeCultureDetailCache|readLegacyCultureDetailCache/);
  assert.doesNotMatch(detailPage, /writeCultureDetailCache|readLegacyCultureDetailCache/);
});

test('공개 health는 실제 KV read model과 sync freshness를 확인하며 D1은 읽지 않는다', async () => {
  const healthRoute = await readFile(publicReadPaths[6], 'utf8');
  const healthService = await readFile(
    fileURLToPath(new URL('../src/server/publicHealth.ts', import.meta.url)),
    'utf8'
  );

  assert.match(healthRoute, /getPublicHealthReport/);
  assert.match(healthRoute, /Cloudflare-CDN-Cache-Control/);
  assert.match(healthService, /readCultureReadModelMetadataCache/);
  assert.match(healthService, /readCultureReadModelSnapshot/);
  assert.match(healthService, /readCultureSyncHealthMetadataCache/);
  assert.match(healthService, /getSerializedUtf8ByteLength\(snapshot\)/);
  assert.match(healthService, /assessCultureReadModelBudget/);
  assert.match(healthService, /databaseStatus:\s*'not-probed'/);
  assert.doesNotMatch(healthService, /COUNT\(\*\)|cultureSyncRuns|cultureTourApiDetails/);
});

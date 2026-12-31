import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const publicReadPaths = [
  '../src/app/api/cultures/feed/route.ts',
  '../src/app/api/cultures/viewport/route.ts',
  '../src/app/api/cultures/[id]/route.ts',
  '../src/app/_shared/mapDetail.tsx',
  '../src/app/sitemap.ts',
  '../src/app/api/health/route.ts',
].map(path => fileURLToPath(new URL(path, import.meta.url)));

test('공개 조회 경로는 Drizzle 클라이언트나 KV 바인딩을 직접 사용하지 않는다', async () => {
  const sources = await Promise.all(publicReadPaths.map(path => readFile(path, 'utf8')));

  for (const source of sources) {
    assert.doesNotMatch(source, /@\/db\/client|getDb\(|@\/db\/schema|@\/cache\/kv|\bCULTURE_CACHE\b/);
  }
});

test('공개 상세 조회는 요청 시 D1 refresh write를 만들지 않는다', async () => {
  const detailApi = await readFile(publicReadPaths[2], 'utf8');
  const detailPage = await readFile(publicReadPaths[3], 'utf8');

  assert.doesNotMatch(detailApi, /requestCultureDetailRefresh|writeCultureDetailCache|readLegacyCultureDetailCache/);
  assert.doesNotMatch(detailPage, /writeCultureDetailCache|readLegacyCultureDetailCache/);
});

test('공개 health는 D1 집계와 동기화 이력을 확인하며 Edge 캐시 헤더를 적용한다', async () => {
  const healthRoute = await readFile(publicReadPaths[5], 'utf8');
  const healthService = await readFile(
    fileURLToPath(new URL('../src/server/publicHealth.ts', import.meta.url)),
    'utf8'
  );

  assert.match(healthRoute, /getPublicHealthReport/);
  assert.match(healthRoute, /Cloudflare-CDN-Cache-Control/);
  assert.match(healthService, /readLatestCultureSyncRun/);
  assert.match(healthService, /servingSource:\s*'d1'/);
  assert.doesNotMatch(healthService, /@\/cache\/kv|\bCULTURE_CACHE\b/);
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const readProjectFile = (relativePath: string) =>
  readFile(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');

test('app and root-layout failures show a localized, retryable error boundary', async () => {
  const [appError, globalError, fallback, detailError, mapError] = await Promise.all([
    readProjectFile('../src/app/(ko)/error.tsx'),
    readProjectFile('../src/app/global-error.tsx'),
    readProjectFile('../src/components/Common/AppErrorFallback.tsx'),
    readProjectFile('../src/app/(ko)/cultures/[id]/error.tsx'),
    readProjectFile('../src/app/(ko)/map/[id]/error.tsx'),
  ]);

  assert.match(appError, /'use client'/);
  assert.match(appError, /AppErrorFallback/);
  assert.match(globalError, /@\/styles\/globals\.scss/);
  assert.match(globalError, /<html lang=\{locale\}>[\s\S]*<body[^>]*>[\s\S]*<\/body>[\s\S]*<\/html>/);
  assert.match(globalError, /AppErrorFallback/);
  assert.match(fallback, /role='alert'/);
  assert.match(fallback, /ariaLabel=\{t\('다시 시도'/);
  assert.match(fallback, /페이지를 표시할 수 없습니다/);
  assert.doesNotMatch(fallback, /error\.message/);
  assert.doesNotMatch(fallback, /reportClientError/);

  for (const source of [appError, globalError, detailError, mapError]) {
    assert.match(source, /reportClientError/);
  }
  assert.match(appError, /'boundary', 'app'/);
  assert.match(globalError, /'boundary', 'global'/);
  assert.match(detailError, /culture-detail/);
  assert.match(mapError, /map-detail/);
});

test('404 홈 이동은 두 화면 모두 중첩 버튼 없는 단일 링크다', async () => {
  const [notFound, ...reused] = await Promise.all([
    readProjectFile('../src/app/(ko)/not-found.tsx'),
    readProjectFile('../src/app/(ko)/map/[id]/not-found.tsx'),
    readProjectFile('../src/app/en/not-found.tsx'),
    readProjectFile('../src/app/en/map/[id]/not-found.tsx'),
  ]);

  for (const source of reused) assert.match(source, /^export \{ default \} from '@\/app\/\(ko\)\/(?:map\/\[id\]\/)?not-found';$/m);
  assert.doesNotMatch(notFound, /import Button|<Button\b/);
  assert.match(notFound, /<Link[\s\S]*?aria-label=\{t\('홈으로'[\s\S]*?>\s*\{t\('홈으로', '[^']+'\)\}\s*<\/Link>/);
});

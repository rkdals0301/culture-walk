import { expect, test } from '@playwright/test';
import { gotoApp } from './support/test';

test('모든 화면 너비에서 Pretendard의 필요한 조각 파일만 가져온다', async ({ page }) => {
  const fontRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/assets/fonts/')) fontRequests.push(request.url());
  });

  await gotoApp(page, '/about');
  await expect.poll(() => fontRequests.some(url => url.endsWith('PretendardVariable.subset.91.woff2'))).toBe(true);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(fontRequests.every(url => url.includes('/assets/fonts/pretendard-1.3.9/split/'))).toBe(true);
  expect(fontRequests.length).toBeLessThan(20);

  const uncommonGlyphRequest = page.waitForRequest(request =>
    request.url().endsWith('PretendardVariable.subset.1.woff2')
  );
  await page.evaluate(async () => {
    await document.fonts.load('400 16px "Pretendard Variable"', '힣');
    await document.fonts.ready;
  });
  await uncommonGlyphRequest;
});

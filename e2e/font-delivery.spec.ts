import { expect, test } from '@playwright/test';
import { gotoApp } from './support/test';

test('좁은 화면은 시스템 글꼴을 사용하고 넓은 화면은 필요한 Wanted Sans 파일만 가져온다', async ({ page }, testInfo) => {
  const fontRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/assets/fonts/wanted-sans-1.0.3/')) fontRequests.push(request.url());
  });

  await gotoApp(page, '/about');
  if (testInfo.project.use.isMobile) {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(fontRequests).toEqual([]);
    return;
  }

  await expect.poll(() => fontRequests.some(url => url.endsWith('WantedSansVariable.split.90.woff2'))).toBe(true);
  expect(fontRequests.length).toBeLessThan(20);
  expect(fontRequests.some(url => url.endsWith('/WantedSansVariable.woff2'))).toBe(false);

  const uncommonGlyphRequest = page.waitForRequest(request =>
    request.url().endsWith('WantedSansVariable.split.0.woff2')
  );
  await page.evaluate(async () => {
    await document.fonts.load('400 16px "Wanted Sans Variable"', '힣');
    await document.fonts.ready;
  });
  await uncommonGlyphRequest;

  expect(fontRequests.some(url => url.endsWith('WantedSansVariable.split.0.woff2'))).toBe(true);
});

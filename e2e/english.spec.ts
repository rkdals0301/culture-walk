import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, gotoApp, test } from './support/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const expectAccessible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(violations).toEqual([]);
};

test('영어 목록에서 영어 제목으로 상세까지 이동하고 자동 번역임을 알린다', async ({ page }, testInfo) => {
  await gotoApp(page, '/en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // Phones keep the pickers in a sheet behind one button.
  const filters = testInfo.project.use.isMobile ? 'Search filters' : 'Date filter';
  await expect(page.getByRole('button', { name: filters })).toBeVisible();
  await expectAccessible(page);
  if (testInfo.project.use.isMobile) {
    await page.getByRole('button', { name: filters }).click();
    await expect(page.getByRole('button', { name: 'Date filter' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Done' }).click();
  }

  await page.getByRole('link', { name: /Culture Walk Test Concert/ }).click();
  await expect(page).toHaveURL(url => url.pathname === '/en/cultures/101');
  await expect(page.getByRole('heading', { name: 'Culture Walk Test Concert', level: 1 })).toBeVisible();
  await expect(page.getByText('문화산책 테스트 공연', { exact: true })).toBeVisible();
  await expect(page.getByText(/Automatically translated from Korean/)).toBeVisible();
  await expect(page.getByText('An introduction for the end-to-end test.')).toBeVisible();
  await expectAccessible(page);
});

test('언어 링크는 같은 화면을 다른 언어로 연다', async ({ page }) => {
  await gotoApp(page, '/cultures/101');
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/en/cultures/101');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.getByRole('link', { name: '한국어', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/cultures/101');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(page.getByRole('heading', { name: '문화산책 테스트 공연', level: 1 })).toBeVisible();
});

test('언어를 바꿔도 지도 필터가 남는다', async ({ page }, testInfo) => {
  await gotoApp(page, '/map?category=festival');
  if (testInfo.project.use.isMobile) {
    // The phone map has no header; its filter sheet leads to the menu.
    await page.getByRole('button', { name: '지도 필터', exact: true }).click();
    await page.getByRole('button', { name: '사이드메뉴 열기' }).click();
  }
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page).toHaveURL(
    url => url.pathname === '/en/map' && url.searchParams.get('category') === 'festival'
  );
});

// One test a page: all five in one did not finish within the timeout on the mobile project.
for (const path of ['/en/map', '/en/saved', '/en/about', '/en/contact', '/en/privacy']) {
  test(`영어 화면 ${path}은 접근성 검사를 통과한다`, async ({ page }) => {
    await gotoApp(page, path);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expectAccessible(page);
  });
}

test('검색 엔진에는 영어가 있는 행사만 영어 주소로 알린다', async ({ request }) => {
  const korean = await (await request.get('/cultures/101')).text();
  assertLink(korean, 'canonical', '/cultures/101');
  expect(korean).toMatch(/hrefLang="en" href="[^"]*\/en\/cultures\/101"/i);
  expect(korean).not.toContain('Culture Walk Test Concert');

  const english = await (await request.get('/en/cultures/101')).text();
  assertLink(english, 'canonical', '/en/cultures/101');
  expect(english).toContain('Culture Walk Test Concert');

  const untranslated = await (await request.get('/en/cultures/102')).text();
  expect(untranslated).toMatch(/<meta name="robots" content="noindex/);

  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('/en/cultures/101');
  expect(sitemap).not.toContain('/en/cultures/102');
});

test('없는 주소는 그 언어의 404를 보여준다', async ({ page }) => {
  // A separate tab, because the browser logs the expected 404 as a console error.
  const notFoundPage = await page.context().newPage();
  try {
    for (const [path, lang, home, homePath] of [
      ['/en/nothing-here', 'en', 'Go to home', '/en'],
      ['/en/cultures/999999999', 'en', 'Go to home', '/en'],
      ['/nothing-here', 'ko', '홈으로', '/'],
    ]) {
      const response = await notFoundPage.goto(path);
      expect(response?.status()).toBe(404);
      await expect(notFoundPage.getByRole('link', { name: home, exact: true })).toHaveAttribute('href', homePath);
      await expect(notFoundPage.locator('html')).toHaveAttribute('lang', lang);
    }
  } finally {
    await notFoundPage.close();
  }
});

const assertLink = (html: string, rel: string, path: string) =>
  expect(html).toMatch(new RegExp(`<link rel="${rel}" href="https?://[^"/]+${path}"`));

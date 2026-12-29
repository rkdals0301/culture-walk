import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, gotoApp, test } from './support/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const expectNoAccessibilityViolations = async (page: Page) => {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const message = results.violations
    .map(
      violation =>
        violation.id +
        ': ' +
        violation.help +
        '\n' +
        violation.nodes
          .map(node => '  ' + node.target.join(' ') + ': ' + node.failureSummary)
          .join('\n')
    )
    .join('\n\n');

  expect(results.violations, message).toEqual([]);
};

test('피드 핵심 화면은 WCAG 2.1 A/AA 자동 검사를 통과한다', async ({ page }) => {
  await gotoApp(page, '/');
  await expect(page.getByRole('heading', { name: '전국 문화행사 둘러보기' })).toBeVisible();
  await expect(page.getByRole('link', { name: /문화산책 테스트 공연 2099-/ })).toBeVisible();

  await expectNoAccessibilityViolations(page);
});

test('지도 핵심 화면은 WCAG 2.1 A/AA 자동 검사를 통과한다', async ({ page }) => {
  await gotoApp(page, '/map');
  await expect(page.getByRole('region', { name: '전국 문화행사 지도' })).toBeVisible();

  await expectNoAccessibilityViolations(page);
});

test('독립 행사 상세 화면은 WCAG 2.1 A/AA 자동 검사를 통과한다', async ({ page }) => {
  await gotoApp(page, '/cultures/101');
  await expect(page.getByRole('heading', { name: '문화산책 테스트 공연' })).toBeVisible();

  await expectNoAccessibilityViolations(page);
});

test('독립 행사 상세 화면은 문서 안에 main 랜드마크를 하나만 둔다', async ({ page }) => {
  await gotoApp(page, '/cultures/101');
  await expect(page.locator('main')).toHaveCount(1);
});

test('404 화면은 홈 이동을 중첩 인터랙티브 요소 없는 링크로 제공한다', async ({ page }) => {
  const notFoundPage = await page.context().newPage();
  try {
    for (const route of ['/cultures/999999999', '/map/999999999']) {
      await notFoundPage.goto(route, { waitUntil: 'commit' });
      const homeLink = notFoundPage.getByRole('link', { name: '홈으로' });
      await expect(homeLink).toHaveAttribute('href', '/');
      await expect(homeLink.locator('button')).toHaveCount(0);
    }
  } finally {
    await notFoundPage.close();
  }
});

test('작은 화면에서도 정렬과 필터 초기화 버튼이 가로 스크롤 없이 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const path of ['/', '/en']) {
    await gotoApp(page, path);
    const rail = page.locator('.feed-tools');
    await rail.getByRole('button', { name: /무료만|Free only/ }).click();
    await expect(rail.getByRole('button')).toHaveCount(5);
    const boxes = await rail.getByRole('button').evaluateAll(buttons => buttons.map(button => {
      const { left, right, top, height, width } = button.getBoundingClientRect();
      return { left, right, top, height, width };
    }));
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(320);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.top).toBe(boxes[0].top);
    }
    await rail.getByRole('button', {name: /필터 조건 초기화|Reset filters/}).click();
    await expect(rail.getByRole('button')).toHaveCount(4);
  }
});

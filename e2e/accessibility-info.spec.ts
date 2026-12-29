import AxeBuilder from '@axe-core/playwright';

import { expect, gotoApp, test } from './support/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test('행사장의 무장애 정보를 원문과 출처로 보여준다', async ({ page }) => {
  await gotoApp(page, '/cultures/101');
  const section = page.locator('section').filter({ has: page.getByRole('heading', { name: '무장애 정보' }) });
  await expect(section.getByText('문화산책 테스트홀')).toBeVisible();
  await expect(section.getByText('대여 가능(수동 휠체어 2대, 안내데스크)')).toBeVisible();
  await expect(section.getByRole('heading', { name: '청각장애' })).toHaveCount(0);
  await expect(section.getByText(/적혀 있지 않은 항목은 확인된 정보가 없는 것/)).toBeVisible();

  await gotoApp(page, '/en/cultures/101');
  await expect(page.getByRole('heading', { name: 'Accessibility', exact: true })).toBeVisible();
  await expect(page.getByText('Tactile paving')).toBeVisible();
  await expect(page.getByText(/Details are in Korean/)).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(violations).toEqual([]);
});

test('정보가 없는 행사를 이용 불가로 보이게 하지 않는다', async ({ page }) => {
  await gotoApp(page, '/cultures/102');
  await expect(page.getByText(/아직 등록된 정보가 없습니다. 이용할 수 없다는 뜻은 아니니/)).toBeVisible();
});

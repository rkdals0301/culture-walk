import { expect, gotoApp, test } from './support/test';

test('모바일 상세는 포스터 아래에 제목을 두고 확대창은 닫기 버튼에 포커스를 맞춘다', async ({ page }, testInfo) => {
  if (testInfo.project.use.isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await gotoApp(page, '/cultures/101');

  if (testInfo.project.use.isMobile) {
    const heading = await page.getByRole('heading', { name: '문화산책 테스트 공연', exact: true }).boundingBox();
    const poster = await page.getByRole('img', { name: '문화산책 테스트 공연', exact: true }).boundingBox();
    expect(heading).not.toBeNull();
    expect(poster).not.toBeNull();
    expect(poster!.y + poster!.height).toBeLessThan(heading!.y);
    // The title is still on the first screen of the smallest phone.
    expect(heading!.y).toBeLessThan(568);
  }

  await page.getByRole('button', { name: '포스터 크게 보기' }).click();
  const dialog = page.getByRole('dialog', { name: '포스터 전체화면 크게 보기' });
  const closeButton = dialog.getByRole('button', { name: '확대 보기 닫기' });
  await expect(dialog).toBeVisible();
  await expect(closeButton).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(closeButton).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(closeButton).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: '포스터 크게 보기' })).toBeFocused();
});

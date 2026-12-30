import { expect, test } from '@playwright/test';
import { gotoApp } from './support/test';

test('지도 SDK 네트워크 실패 시 오류 안내와 목록 복귀 경로를 제공한다', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    delete (window as unknown as { maplibregl?: unknown }).maplibregl;
  });
  await page.route('**/vendor/maplibre-gl-*/maplibre-gl.js', route => route.abort('failed'));

  await gotoApp(page, '/map');

  const mapError = page.locator('[role="alert"][data-status="map-error"]');
  await expect(mapError).toContainText('지도를 불러오지 못했습니다.');
  await expect(mapError).toContainText('지도 SDK 네트워크 요청에 실패했습니다.');
  await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();

  const shortcut = page.locator('#culture-list').getByRole('button', { name: /행사 목록 보기|현재 영역 .* 보기/ });
  if (testInfo.project.use.isMobile) await expect(shortcut).toHaveCount(0);
  await mapError.getByRole('button', { name: '목록으로 계속 보기', exact: true }).click();
  await expect(page).toHaveURL(/\/map\?list=open$/);
  await expect(page.getByRole('heading', { name: '행사 목록' })).toBeVisible();
  await expect(page.locator('input[aria-label="문화행사 검색"]:visible').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /문화산책 테스트 공연, 2099-/ }).first()).toBeVisible();

  if (testInfo.project.use.isMobile) {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.getByRole('button', { name: '필터', exact: true }).click();
    const results = await page.locator('#culture-list .map-filter-results').boundingBox();
    expect(results?.height ?? 0).toBeGreaterThan(35);
  }
});

test('지도 상세에서 SDK 실패 시 행사 목록 경로로 돌아와 목록을 표시한다', async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as unknown as { maplibregl?: unknown }).maplibregl;
  });
  await page.route('**/vendor/maplibre-gl-*/maplibre-gl.js', route => route.abort('failed'));

  await gotoApp(page, '/map/101?category=performance');

  await expect(page.locator('[role="alert"][data-status="map-error"]')).toContainText('지도를 불러오지 못했습니다.');
  await page.getByRole('button', { name: '상세 패널 닫기' }).click();

  await expect(page).toHaveURL(
    url =>
      url.pathname === '/map' &&
      url.searchParams.get('category') === 'performance' &&
      url.searchParams.get('list') === 'open'
  );
  await expect(page.getByRole('heading', { name: '행사 목록' })).toBeVisible();
  await expect(page.getByRole('button', { name: /문화산책 테스트 공연, 2099-/ }).first()).toBeVisible();
});

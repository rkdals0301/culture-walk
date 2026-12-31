import { expect, gotoApp, test, waitForAppHydration } from './support/test';

test('검색 결과가 없을 때 전체 필터 초기화로 기본 목록을 복구한다', async ({ page }) => {
  await gotoApp(page, '/');
  await expect(page.getByRole('link', { name: /문화산책 테스트 공연 2099-/ })).toBeVisible();

  await page.getByLabel('문화행사 검색').fill('존재하지않는행사-e2e');
  await expect(page.getByRole('heading', { name: '“존재하지않는행사-e2e” 검색 결과가 없습니다' })).toBeVisible();
  await page.getByRole('button', { name: '검색어만 지우기' }).click();
  await expect(page.getByLabel('문화행사 검색')).toHaveValue('');
  await expect(page.getByRole('link', { name: /문화산책 테스트 공연 2099-/ })).toBeVisible();

  await page.getByLabel('문화행사 검색').fill('존재하지않는행사-e2e');
  await page.getByRole('button', { name: '무료만' }).click();
  await expect(page.getByRole('button', { name: '모든 필터 초기화' })).toBeVisible();
  await page.getByRole('button', { name: '모든 필터 초기화' }).click();
  await expect(page.getByLabel('문화행사 검색')).toHaveValue('');
  await expect(page.getByRole('link', { name: /문화산책 테스트 공연 2099-/ })).toBeVisible();
});

test('위치 권한 거부 시 사용자에게 안내하고 거리순 상태로 전환하지 않는다', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition(
          _success: PositionCallback,
          error: PositionErrorCallback | null
        ) {
          error?.({ code: 1, message: 'permission denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
        },
      },
    });
  });

  await gotoApp(page, '/');
  await page.getByRole('button', { name: '현재 위치를 확인하고 거리순으로 정렬' }).click();

  await expect(page.getByText('위치 권한이 거부되었습니다. 브라우저 설정에서 위치 권한을 허용해주세요.')).toBeVisible();
  await expect(page.getByRole('button', { name: '현재 위치를 확인하고 거리순으로 정렬' })).toHaveAttribute(
    'aria-pressed',
    'false'
  );
  await expect(page.locator('button[aria-label="내 위치"], button[aria-label="내 주변 해제"]')).toHaveAttribute(
    'aria-pressed',
    'false'
  );
});

test('필터 초기화 뒤 늦게 도착한 위치 결과는 초기화 상태를 덮지 않는다', async ({ page }) => {
  await page.addInitScript(() => {
    let resolvePosition: PositionCallback | null = null;
    (window as Window & { __completeLocationRequest?: () => void }).__completeLocationRequest = () => {
      resolvePosition?.({
        coords: {
          latitude: 37.5665,
          longitude: 126.978,
          accuracy: 20,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
        },
        timestamp: Date.now(),
      } as GeolocationPosition);
    };
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition(success: PositionCallback) {
          resolvePosition = success;
        },
      },
    });
  });

  await gotoApp(page, '/');
  await page.getByLabel('문화행사 검색').fill('location-reset-race-no-match');
  await expect(page.getByRole('heading', { name: '“location-reset-race-no-match” 검색 결과가 없습니다' })).toBeVisible();

  await page.getByRole('button', { name: '내 위치' }).click();
  await page.getByRole('button', { name: '위치 확인 취소' }).click();
  await page.getByRole('button', { name: '내 위치' }).click();
  await expect(page.getByRole('button', { name: '위치 확인 취소' })).toBeVisible();
  await page.getByRole('button', { name: '필터 조건 초기화' }).click();
  await expect(page.getByLabel('문화행사 검색')).toHaveValue('');

  await page.evaluate(() =>
    (window as Window & { __completeLocationRequest?: () => void }).__completeLocationRequest?.()
  );

  await expect(page.locator('button[aria-label="내 위치"], button[aria-label="내 주변 해제"]')).toHaveAttribute(
    'aria-pressed',
    'false'
  );
});

test('피드 API 응답 오류 후 다시 시도로 정상 상태를 복구한다', async ({ page }) => {
  await page.route(
    '**/api/cultures/feed**',
    async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '{ malformed-json',
      });
    },
    { times: 1 }
  );

  await gotoApp(page, '/');
  await expect(page.getByRole('link', { name: /문화산책 테스트 공연 2099-/ })).toBeVisible();

  await page.getByLabel('문화행사 검색').fill('API-복구-e2e');
  await expect(page.getByText('행사 정보를 불러오지 못했습니다')).toBeVisible();
  await page.getByRole('button', { name: '다시 시도' }).click();

  await expect(page.getByRole('heading', { name: '“API-복구-e2e” 검색 결과가 없습니다' })).toBeVisible();
  await expect(page.getByText('행사 정보를 불러오지 못했습니다')).toHaveCount(0);
});

test('테마 선택은 새로고침 뒤에도 유지된다', async ({ page }, testInfo) => {
  const isMobile = Boolean(testInfo.project.use.isMobile);
  await gotoApp(page, '/');
  if (isMobile) await page.getByRole('button', { name: '사이드메뉴 열기' }).click();
  const darkModeButton = page.getByRole('button', { name: isMobile ? '다크 모드' : '다크모드로 전환' });
  await expect(darkModeButton).toBeVisible();
  await darkModeButton.click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.reload();
  await waitForAppHydration(page);
  await expect(page.locator('html')).toHaveClass(/dark/);
  if (isMobile) {
    await page.getByRole('button', { name: '사이드메뉴 열기' }).click();
    await expect(page.getByRole('button', { name: '다크 모드' })).toHaveAttribute('aria-pressed', 'true');
  } else {
    await expect(page.getByRole('button', { name: '라이트모드로 전환' })).toBeVisible();
  }
});

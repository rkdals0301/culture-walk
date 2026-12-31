import AxeBuilder from '@axe-core/playwright';

import { closeFeedPickers, expect, gotoApp, openFeedPicker, test } from './support/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test('날짜 필터는 목록을 좁히고 지도 URL로 이어진다', async ({ page }) => {
  await gotoApp(page, '/');
  await expect(page.getByRole('link', { name: /문화산책 테스트 공연 2099-/ })).toBeVisible();

  const filteredRequest = page.waitForRequest(
    request => request.url().includes('/api/cultures/feed') && new URL(request.url()).searchParams.has('from')
  );
  await openFeedPicker(page, '날짜 필터');
  await page.getByRole('radio', { name: '이번 주말', exact: true }).check();
  await page.getByRole('dialog').getByRole('button', { name: '행사 보기' }).click();
  await filteredRequest;
  await closeFeedPickers(page);
  // Every seeded event is in 2099, so nothing overlaps this weekend.
  await expect(page.getByText('조건에 맞는 행사가 없습니다')).toBeVisible();

  await page.getByRole('button', { name: '지도에서 보기' }).click();
  await expect(page).toHaveURL(url => url.pathname === '/map' && url.searchParams.get('when') === 'weekend');
});

test('자정이 지난 뒤 화면으로 돌아오면 오늘 필터가 새 날짜로 바뀐다', async ({ page }) => {
  await gotoApp(page, '/');
  const waitForDate = (date: string) =>
    page.waitForRequest(request => new URL(request.url()).searchParams.get('from') === date);

  await page.clock.setFixedTime('2099-09-02T14:59:00Z');
  const firstRequest = waitForDate('2099-09-02');
  await openFeedPicker(page, '날짜 필터');
  await page.getByRole('radio', { name: '오늘', exact: true }).check();
  await page.getByRole('dialog').getByRole('button', { name: '행사 보기' }).click();
  await firstRequest;

  await page.clock.setFixedTime('2099-09-02T15:01:00Z');
  const nextRequest = waitForDate('2099-09-03');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await nextRequest;
});

test('찜한 행사는 새로고침 뒤에도 남고 찜 화면에서 해제할 수 있다', async ({ page }) => {
  await gotoApp(page, '/');
  const saveButton = page.getByRole('button', { name: '문화산책 테스트 공연 찜하기', exact: true });
  await saveButton.click();
  await expect(saveButton).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(url => url.pathname === '/');

  await gotoApp(page, '/saved');
  await expect(page.getByRole('heading', { name: '갈 수 있는 행사 1개' })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(violations).toEqual([]);

  await saveButton.click();
  await expect(page.getByRole('heading', { name: '아직 찜한 행사가 없습니다' })).toBeVisible();
});

test('종료된 찜은 따로 모아 한 번에 비울 수 있다', async ({ page }) => {
  await page.addInitScript(() => {
    const item = { classification: '공연', guName: '서울', isFree: '무료', lat: 37.5, lng: 127, mainImage: '', place: '', useFee: '' };
    localStorage.setItem(
      'culture-walk:saved-cultures',
      JSON.stringify([
        { ...item, id: 900, title: '끝난 행사', startDate: '2020-01-01T00:00:00.000Z', endDate: '2020-01-02T00:00:00.000Z' },
      ])
    );
  });
  await gotoApp(page, '/saved');
  await expect(page.getByRole('heading', { name: '종료된 행사 1개' })).toBeVisible();
  await page.getByRole('button', { name: '종료된 행사 비우기' }).click();
  await expect(page.getByRole('heading', { name: '아직 찜한 행사가 없습니다' })).toBeVisible();
});

test('행사 상세에서 방문 날짜를 골라 캘린더에 추가한다', async ({ page }) => {
  await gotoApp(page, '/cultures/101');
  await page.getByRole('button', { name: '캘린더에 추가' }).click();
  await page.getByLabel('방문할 날짜').fill('2099-09-12');

  const icsLink = page.getByRole('link', { name: '애플·기본 캘린더' });
  await expect(icsLink).toHaveAttribute('href', '/api/cultures/101/calendar?date=2099-09-12');
  await expect(page.getByRole('link', { name: '구글 캘린더' })).toHaveAttribute('href', /20990912%2F20990913/);
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(violations).toEqual([]);

  const response = await page.request.get('/api/cultures/101/calendar?date=2099-09-12');
  expect(response.headers()['content-type']).toContain('text/calendar');
  expect(await response.text()).toContain('DTSTART;VALUE=DATE:20990912');
  expect((await page.request.get('/api/cultures/101/calendar?date=2098-01-01')).status()).toBe(400);

  await page.getByLabel('방문할 날짜').fill('2099-12-01');
  await expect(page.getByRole('alert').filter({ hasText: '사이의 날짜를 선택해 주세요' })).toBeVisible();
  await expect(icsLink).toHaveCount(0);
});

import type { FormattedCultureDetail } from '@/types/culture';
import {
  createCultureIcs,
  createGoogleCalendarUrl,
  getCultureVisitDates,
  isCultureVisitDate,
} from '@/utils/cultureCalendar';

import assert from 'node:assert/strict';
import test from 'node:test';

const culture = {
  id: 7,
  title: '겨울, 음악회; 아주 긴 제목이 있는 전국 문화행사 합동 공연과 부대 전시',
  classification: '공연',
  startDate: new Date('2026-12-20T00:00:00.000Z'),
  endDate: new Date('2027-01-03T00:00:00.000Z'),
  displayDate: '2026-12-20 ~ 2027-01-03',
  displayPlace: '',
  displayPrice: '무료',
  place: '문화홀',
  address: '서울 종로구 1',
  guName: '서울',
  isFree: '무료',
  useFee: '무료',
  eventTime: '19:00',
} as FormattedCultureDetail;

test('방문 날짜는 오늘 이후의 행사 기간으로 제한한다', () => {
  assert.deepEqual(getCultureVisitDates(culture, new Date('2026-12-28T15:00:00Z')), {
    min: '2026-12-29',
    max: '2027-01-03',
  });
  assert.equal(getCultureVisitDates(culture, new Date('2026-12-01T00:00:00Z'))?.min, '2026-12-20');
  assert.equal(getCultureVisitDates(culture, new Date('2027-01-03T15:00:00Z')), null);

  assert.equal(isCultureVisitDate(culture, '2027-01-03'), true);
  for (const value of ['2026-12-19', '2027-01-04', '2026-12-32', '', null]) {
    assert.equal(isCultureVisitDate(culture, value), false);
  }
});

test('ICS는 하루 종일 일정과 전날 오전 9시 알림을 담는다', () => {
  const ics = createCultureIcs(culture, '2026-12-31', new Date('2026-12-28T01:02:03.456Z'));
  const unfolded = ics.replace(/\r\n /g, '');

  assert.match(unfolded, /\r\nDTSTAMP:20261228T010203Z\r\n/);
  assert.match(unfolded, /\r\nDTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n/);
  assert.match(unfolded, /\r\nTRIGGER:-PT15H\r\n/);
  assert.match(unfolded, /\r\nSUMMARY:겨울\\, 음악회\\; 아주 긴 제목/);
  assert.match(unfolded, /\r\nLOCATION:문화홀\\, 서울 종로구 1\r\n/);
  assert.match(unfolded, /운영 시간: 19:00\\n/);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
});

test('구글 캘린더 링크는 같은 날짜와 장소를 쓴다', () => {
  const url = new URL(createGoogleCalendarUrl(culture, '2026-12-31'));
  assert.equal(url.searchParams.get('dates'), '20261231/20270101');
  assert.equal(url.searchParams.get('text'), culture.title);
  assert.equal(url.searchParams.get('location'), '문화홀, 서울 종로구 1');
});

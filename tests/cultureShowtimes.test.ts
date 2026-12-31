import assert from 'node:assert/strict';
import test from 'node:test';

import { formatCulturePeriodLabel } from '@/utils/culturePeriodLabel';
import { formatShowtimeDays, getRunningWeekday, parseShowtimes } from '@/utils/cultureShowtimes';

const SCHEDULE =
  '월요일 ~ 목요일(15:00,17:30), 금요일(15:00,17:00,19:30), 토요일(13:00,15:00), 일요일(13:00,17:00), HOL(13:00,17:00)';

test('요일별 회차를 나누고 시간이 같은 날은 한 줄로 묶는다', () => {
  const groups = parseShowtimes(SCHEDULE);

  assert.deepEqual(
    groups?.map(group => [formatShowtimeDays(group.days), group.times.join(' ')]),
    [
      ['월~목', '15:00 17:30'],
      ['금', '15:00 17:00 19:30'],
      ['토', '13:00 15:00'],
      ['일·공휴일', '13:00 17:00'],
    ]
  );
  assert.equal(formatShowtimeDays([0, 1, 2, 3], 'en'), 'Mon–Thu');
  assert.equal(formatShowtimeDays([6, 7], 'en'), 'Sun, Holidays');
});

test('순서가 섞여도 월요일부터 보여준다', () => {
  const groups = parseShowtimes('토요일(18:00), 일요일(18:00), 화요일(20:00), 수요일(20:00)');

  assert.deepEqual(
    groups?.map(group => formatShowtimeDays(group.days)),
    ['화·수', '토·일']
  );
});

test('다르게 적힌 운영 시간은 해석하지 않는다', () => {
  for (const value of [
    '',
    '10:00~18:00',
    '공연별 상이',
    '화,목 15:00, 17:30 수,금 17:00, 19:30',
    '토요일(14:00) ※ 일정은 바뀔 수 있음',
    '토요일(14:00), 토요일(18:00)',
  ]) {
    assert.equal(parseShowtimes(value), null, value);
  }
});

test('오늘 요일은 한국 날짜로 정하고 진행 중인 행사에만 준다', () => {
  // 2026-12-31 00:30 in Korea is still 30 December in UTC.
  const koreanThursday = new Date('2026-12-30T15:30:00.000Z');

  assert.equal(getRunningWeekday('2026-12-01', '2026-12-31', koreanThursday), 3);
  assert.equal(getRunningWeekday('2027-01-01', '2027-01-31', koreanThursday), null);
  assert.equal(getRunningWeekday('2026-11-01', '2026-11-30', koreanThursday), null);
});

test('카드의 짧은 날짜 표기는 올해가 아니면 연도를 붙인다', () => {
  const today = new Date('2026-12-30T03:00:00.000Z');
  const compact = (start: string, end: string) => formatCulturePeriodLabel(start, end, today, 'ko', { compact: true });

  assert.equal(compact('2026-09-01', '2026-12-31'), '~12.31');
  assert.equal(compact('2026-09-01', '2027-01-05'), '~27.1.5');
  assert.equal(compact('2027-03-02', '2027-03-09'), '27.3.2부터');
  assert.equal(compact('2026-12-31', '2026-12-31'), '12.31 하루');
});

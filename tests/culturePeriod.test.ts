import { buildCultureFeedResult, createCultureFeedFilterKey, type CultureFeedFilters } from '@/services/cultureFeed';
import type { CultureListItem } from '@/types/culture';
import {
  createCultureFeedClientCacheKey,
  createCultureFeedClientFilters,
  createCultureFeedRequestParams,
} from '@/utils/cultureFeedClientRequest';
import { getCulturePeriodRange, normalizeDateKey } from '@/utils/culturePeriod';

import assert from 'node:assert/strict';
import test from 'node:test';

const range = (from: string, to: string) => ({ dateFrom: from, dateTo: to });

test('기간은 한국 날짜 기준으로 계산한다', () => {
  // 2026-12-28 23:59 and 2026-12-29 00:00 in Korea.
  assert.deepEqual(getCulturePeriodRange('today', new Date('2026-12-28T14:59:59Z')), range('2026-12-28', '2026-12-28'));
  assert.deepEqual(getCulturePeriodRange('today', new Date('2026-12-28T15:00:00Z')), range('2026-12-29', '2026-12-29'));
  assert.deepEqual(getCulturePeriodRange('all'), { dateFrom: null, dateTo: null });
});

test('이번 주말은 지난 날짜를 포함하지 않는다', () => {
  const weekend = (now: string) => getCulturePeriodRange('weekend', new Date(now));
  assert.deepEqual(weekend('2026-12-28T03:00:00Z'), range('2027-01-02', '2027-01-03')); // Monday
  assert.deepEqual(weekend('2027-01-01T03:00:00Z'), range('2027-01-02', '2027-01-03')); // Friday
  assert.deepEqual(weekend('2027-01-02T03:00:00Z'), range('2027-01-02', '2027-01-03')); // Saturday
  assert.deepEqual(weekend('2027-01-03T03:00:00Z'), range('2027-01-03', '2027-01-03')); // Sunday
});

test('이번 달은 오늘부터 말일까지다', () => {
  assert.deepEqual(getCulturePeriodRange('month', new Date('2028-02-10T03:00:00Z')), range('2028-02-10', '2028-02-29'));
  assert.deepEqual(getCulturePeriodRange('month', new Date('2026-12-31T03:00:00Z')), range('2026-12-31', '2026-12-31'));
});

test('존재하지 않는 날짜는 무시한다', () => {
  assert.equal(normalizeDateKey('2026-12-31'), '2026-12-31');
  for (const value of ['2026-02-30', '2026-13-01', '20261231', '', null, undefined]) {
    assert.equal(normalizeDateKey(value), null);
  }
});

const event = (id: number, start: string, end: string): CultureListItem => ({
  id,
  classification: '축제',
  startDate: new Date(`${start}T00:00:00.000Z`),
  endDate: new Date(`${end}T00:00:00.000Z`),
  guName: '서울 종로구',
  isFree: '무료',
  lat: 37.5,
  lng: 127,
  mainImage: '',
  place: '',
  title: `행사 ${id}`,
  useFee: '무료',
});

const baseFilters: CultureFeedFilters = { searchQuery: '', category: 'all', region: 'all', freeOnly: false };

test('날짜 필터는 기간과 하루라도 겹치는 행사를 남긴다', () => {
  const events = [
    event(1, '2026-12-01', '2027-01-01'), // ends the day before
    event(2, '2026-12-01', '2027-01-02'), // ends on the first day
    event(3, '2027-01-03', '2027-01-10'), // starts on the last day
    event(4, '2027-01-04', '2027-01-10'), // starts the day after
    event(5, '2026-01-01', '2027-12-31'), // spans the whole range
  ];
  const ids = (filters: Partial<CultureFeedFilters>) =>
    buildCultureFeedResult(events, { ...baseFilters, ...filters }).items.map(item => item.id);

  assert.deepEqual(ids(range('2027-01-02', '2027-01-03')), [2, 3, 5]);
  assert.deepEqual(ids({}), [1, 2, 3, 4, 5]);
  assert.deepEqual(ids({ dateFrom: 'bad', dateTo: '2027-02-30' }), [1, 2, 3, 4, 5]);
});

test('날짜가 다르면 요청·캐시 키·커서 필터도 달라진다', () => {
  const create = (dates: { dateFrom?: string; dateTo?: string }) =>
    createCultureFeedClientFilters({ ...baseFilters, sortMode: 'date', ...dates });
  const all = create({});
  const weekend = create(range('2027-01-02', '2027-01-03'));

  const params = createCultureFeedRequestParams(weekend, null);
  assert.equal(params.from, '2027-01-02');
  assert.equal(params.to, '2027-01-03');
  assert.equal('from' in createCultureFeedRequestParams(all, null), false);
  assert.notEqual(createCultureFeedClientCacheKey(all), createCultureFeedClientCacheKey(weekend));
  assert.notEqual(createCultureFeedFilterKey(all), createCultureFeedFilterKey(weekend));
});

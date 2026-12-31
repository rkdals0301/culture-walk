import { filterSavedCultures, runsDuring } from '../src/utils/savedFilters';

import assert from 'node:assert/strict';
import test from 'node:test';

const culture = (startDate: string, endDate: string, isFree = '유료') => ({
  startDate: `${startDate}T00:00:00.000Z`,
  endDate: `${endDate}T00:00:00.000Z`,
  isFree,
  useFee: '',
});

const weekend = { dateFrom: '2026-10-03', dateTo: '2026-10-04' };

test('an event counts when any of its days falls inside the range', () => {
  assert.equal(runsDuring(culture('2026-10-01', '2026-10-03'), weekend), true);
  assert.equal(runsDuring(culture('2026-10-04', '2026-10-09'), weekend), true);
  assert.equal(runsDuring(culture('2026-09-01', '2026-11-01'), weekend), true);
  assert.equal(runsDuring(culture('2026-10-01', '2026-10-02'), weekend), false);
  assert.equal(runsDuring(culture('2026-10-05', '2026-10-09'), weekend), false);
});

test('saved events are grouped by today, the weekend and free entry', () => {
  const today = culture('2026-10-01', '2026-10-01', '무료');
  const later = culture('2026-10-03', '2026-10-08', '부분 무료');
  const filtered = filterSavedCultures([today, later], {
    today: { dateFrom: '2026-10-01', dateTo: '2026-10-01' },
    weekend,
  });

  assert.deepEqual(filtered.all, [today, later]);
  assert.deepEqual(filtered.today, [today]);
  assert.deepEqual(filtered.weekend, [later]);
  // Partly free events carry their own badge and are not listed as free.
  assert.deepEqual(filtered.free, [today]);
});

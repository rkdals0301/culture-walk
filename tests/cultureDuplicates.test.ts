import type { NewCultureRow } from '@/db/schema';
import { excludeDuplicateCultures, normalizeCultureTitle } from '@/services/cultureDuplicates';

import assert from 'node:assert/strict';
import test from 'node:test';

const row = (sourceKey: string, overrides: Partial<NewCultureRow> = {}): NewCultureRow => ({
  sourceKey,
  title: '서울 빛초롱축제',
  startDate: '2026-12-10T00:00:00.000Z',
  endDate: '2026-12-31T00:00:00.000Z',
  lat: 37.5665,
  lng: 126.978,
  ...overrides,
});
const keys = (rows: NewCultureRow[]) => rows.map(item => item.sourceKey);

test('제목 비교는 말머리·연도·회차·기호 차이를 무시한다', () => {
  assert.equal(normalizeCultureTitle('[서울] 2026 제3회 빛 초롱-축제'), '빛초롱축제');
  assert.equal(normalizeCultureTitle('[전시]'), '전시');
});

test('두 출처에 모두 있는 행사는 우선 출처 쪽만 남긴다', () => {
  const preferred = [row('tourapi:1')];
  const result = excludeDuplicateCultures(
    [
      row('cultureinfo:1', { title: '[서울] 2026 서울빛초롱축제', lat: 37.567 }),
      row('cultureinfo:2', { title: '서울빛초롱축제 개막 공연' }),
      row('cultureinfo:3', { title: '겨울 음악회' }),
    ],
    preferred
  );
  assert.deepEqual(keys(result), ['cultureinfo:3']);
});

test('같은 제목이라도 다른 공연장이나 다른 기간이면 별개 행사로 둔다', () => {
  const result = excludeDuplicateCultures(
    [
      row('cultureinfo:1'),
      row('cultureinfo:2'),
      row('cultureinfo:3', { lat: 35.1796, lng: 129.0756 }),
      row('cultureinfo:4', { startDate: '2027-02-01T00:00:00.000Z', endDate: '2027-02-10T00:00:00.000Z' }),
    ],
    []
  );
  assert.deepEqual(keys(result), ['cultureinfo:1', 'cultureinfo:3', 'cultureinfo:4']);
});

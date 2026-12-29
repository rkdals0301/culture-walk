import type { NewCultureRow } from '@/db/schema';
import { createTitleLookup, excludeDuplicateCultures, normalizeCultureTitle } from '@/services/cultureDuplicates';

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
      row('seoul:1', { title: '[서울] 2026 서울빛초롱축제', lat: 37.567 }),
      row('seoul:2', { title: '서울빛초롱축제 개막 공연' }),
      row('seoul:3', { title: '겨울 음악회' }),
    ],
    preferred
  );
  assert.deepEqual(keys(result), ['seoul:3']);
});

test('같은 제목이라도 다른 공연장이나 다른 기간이면 별개 행사로 둔다', () => {
  const result = excludeDuplicateCultures(
    [
      row('seoul:1'),
      row('seoul:2'),
      row('seoul:3', { lat: 35.1796, lng: 129.0756 }),
      row('seoul:4', { startDate: '2027-02-01T00:00:00.000Z', endDate: '2027-02-10T00:00:00.000Z' }),
    ],
    []
  );
  assert.deepEqual(keys(result), ['seoul:1', 'seoul:3', 'seoul:4']);
});

test('제목 색인은 모든 제목을 하나씩 비교한 결과와 같다', () => {
  const parts = ['겨울', '음악회', '전시', '서울', '빛초롱', '축제', '연극', 'a', '이야기', '나'];
  let seed = 7;
  const next = (limit: number) => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed % limit;
  };
  const createTitle = () => Array.from({ length: next(6) }, () => parts[next(parts.length)]).join('');
  const preferred = Array.from({ length: 300 }, (_, index) => row(`tourapi:${index}`, { title: createTitle() }));
  const lookup = createTitleLookup(preferred);
  let found = 0;
  for (let index = 0; index < 1_000; index += 1) {
    const title = normalizeCultureTitle(createTitle());
    const allowed = next(300);
    const matches = (other: NewCultureRow) => Number(other.sourceKey?.slice(8)) >= allowed;
    const expected = preferred.some(other => {
      const [short, long] = [title, normalizeCultureTitle(other.title)].sort((a, b) => a.length - b.length);
      return Boolean(short) && matches(other) && (short === long || (short.length >= 6 && long.includes(short)));
    });
    assert.equal(lookup(title, matches), expected, title);
    if (expected) found += 1;
  }
  assert.ok(found > 50 && found < 950);
});

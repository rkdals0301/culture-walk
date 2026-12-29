import type { CultureListItemDto } from '@/types/culture';
import {
  createSavedCulturesStore,
  MAX_SAVED_CULTURES,
  parseSavedCultures,
  SAVED_CULTURES_STORAGE_KEY,
} from '@/utils/savedCultures';

import assert from 'node:assert/strict';
import test from 'node:test';

const culture = (id: number, title = `행사 ${id}`): CultureListItemDto => ({
  id,
  classification: '공연',
  startDate: '2027-01-02T00:00:00.000Z',
  endDate: '2027-01-03T00:00:00.000Z',
  guName: '서울',
  isFree: '무료',
  lat: 37.5,
  lng: 127,
  mainImage: '',
  place: '공연장',
  title,
  useFee: '',
});

const createMemoryStorage = () => {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
};

test('찜은 저장과 해제를 오가고 변경을 알린다', () => {
  const store = createSavedCulturesStore(() => createdStorage);
  const createdStorage = createMemoryStorage();
  let notifications = 0;
  const unsubscribe = store.subscribe(() => (notifications += 1));

  assert.equal(store.toggle(culture(1)), 'saved');
  // The detail page passes Date objects and extra fields; only list fields are stored.
  const detail = { ...culture(2), startDate: new Date('2027-01-02'), endDate: new Date('2027-01-03'), overview: 'x' };
  assert.equal(store.toggle(detail), 'saved');
  assert.deepEqual(store.getSnapshot(), [culture(2), culture(1)]);
  assert.equal(store.getSnapshot(), store.getSnapshot());

  assert.equal(store.toggle(culture(2)), 'removed');
  assert.deepEqual(store.getSnapshot(), [culture(1)]);
  assert.equal(notifications, 3);
  unsubscribe();
});

test('다른 탭에서 저장한 찜을 덮어쓰지 않는다', () => {
  const storage = createMemoryStorage();
  const first = createSavedCulturesStore(() => storage);
  const second = createSavedCulturesStore(() => storage);
  first.getSnapshot();
  second.toggle(culture(1));
  first.toggle(culture(2));
  assert.deepEqual(second.getSnapshot().map(item => item.id), [2, 1]);
});

test('최신 정보로 갱신해도 내려간 행사는 남긴다', () => {
  const storage = createMemoryStorage();
  const store = createSavedCulturesStore(() => storage);
  store.toggle(culture(1));
  store.toggle(culture(2));
  store.refresh([culture(1, '바뀐 제목'), culture(3)]);
  assert.deepEqual(store.getSnapshot().map(item => item.title), ['행사 2', '바뀐 제목']);
});

test('저장 공간을 쓸 수 없거나 가득 차면 실패를 알린다', () => {
  const blocked = createSavedCulturesStore(() => {
    throw new Error('SecurityError');
  });
  assert.deepEqual(blocked.getSnapshot(), []);
  assert.equal(blocked.toggle(culture(1)), 'unavailable');

  const storage = createMemoryStorage();
  storage.setItem(
    SAVED_CULTURES_STORAGE_KEY,
    JSON.stringify(Array.from({ length: MAX_SAVED_CULTURES }, (_, index) => culture(index + 1)))
  );
  const full = createSavedCulturesStore(() => storage);
  assert.equal(full.toggle(culture(9999)), 'full');
  assert.equal(full.toggle(culture(1)), 'removed');
});

test('손상된 저장 값은 버린다', () => {
  assert.deepEqual(parseSavedCultures('{'), []);
  assert.deepEqual(parseSavedCultures('{"id":1}'), []);
  assert.deepEqual(parseSavedCultures(JSON.stringify([null, { id: 1 }, culture(2)])), [culture(2)]);
});

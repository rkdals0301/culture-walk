import { pickFeaturedCulture } from '../src/utils/featuredCulture';

import assert from 'node:assert/strict';
import test from 'node:test';

const now = new Date('2026-10-01T03:00:00.000Z');
const culture = (id: number, endDate: string, lat = 37.5, mainImage = 'https://example.com/a.jpg') => ({
  id,
  startDate: '2026-09-01T00:00:00.000Z',
  endDate: `${endDate}T00:00:00.000Z`,
  lat,
  lng: 127,
  mainImage,
});

test('only an event with a poster that closes soon is featured', () => {
  const list = [culture(1, '2026-11-01'), culture(2, '2026-10-01', 37.5, ''), culture(3, '2026-10-02')];
  assert.equal(pickFeaturedCulture(list, null, now)?.id, 3);
  assert.equal(pickFeaturedCulture([culture(1, '2026-11-01')], null, now), null);
});

test('a known location picks the nearest closing event', () => {
  const list = [culture(1, '2026-10-01', 35.1), culture(2, '2026-10-03', 37.6)];
  assert.equal(pickFeaturedCulture(list, { lat: 37.58, lng: 127 }, now)?.id, 2);
  assert.equal(pickFeaturedCulture(list, null, now)?.id, 1);
});

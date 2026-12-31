import { pickThumbnailPins } from '../src/utils/mapThumbnails';

import assert from 'node:assert/strict';
import test from 'node:test';

const area = { width: 390, height: 780 };
const pick = (points: Array<[string, number, number]>) =>
  Array.from(
    pickThumbnailPins(
      points.map(([item, x, y]) => ({ item, point: { x, y } })),
      area
    )
  );

test('earlier pins win where thumbnails would overlap', () => {
  assert.deepEqual(pick([['first', 100, 300], ['covered', 150, 360], ['apart', 250, 300]]), ['first', 'apart']);
});

test('a thumbnail never reaches under the search row, the zoom buttons, the cards or off screen', () => {
  assert.deepEqual(
    pick([
      ['under-search', 195, 150],
      ['under-cards', 195, 700],
      ['off-left', 20, 400],
      ['under-zoom', 340, 250],
      ['fits', 340, 450],
    ]),
    ['fits']
  );
});

test('only a few pins get a picture', () => {
  const grid = [0, 1, 2, 3, 4, 5].map(index => [String(index), 60 + (index % 3) * 110, 250 + Math.floor(index / 3) * 140]);
  assert.equal(pick(grid as Array<[string, number, number]>).length, 4);
});

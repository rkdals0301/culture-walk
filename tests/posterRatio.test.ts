import assert from 'node:assert/strict';
import test from 'node:test';

import { POSTER_RATIO, isSmallCrop, isTallImage, recallImageRatio, rememberImageRatio } from '../src/utils/posterRatio';

test('posters fill their frame and other shapes keep every part of the picture', () => {
  assert.ok(isSmallCrop(POSTER_RATIO, POSTER_RATIO));
  assert.ok(isSmallCrop(4 / 3, POSTER_RATIO));
  assert.ok(!isSmallCrop(1, POSTER_RATIO));
  assert.ok(!isSmallCrop(9 / 16, POSTER_RATIO));
  assert.ok(!isSmallCrop(2, POSTER_RATIO));
});

test('only long information sheets are read by scrolling', () => {
  assert.ok(!isTallImage(POSTER_RATIO));
  assert.ok(!isTallImage(16 / 9));
  assert.ok(isTallImage(4));
});

test('a measured picture is remembered for the next screen that shows it', () => {
  assert.equal(recallImageRatio('https://example.com/a.jpg'), undefined);
  rememberImageRatio('https://example.com/a.jpg', 0.75);
  assert.equal(recallImageRatio('https://example.com/a.jpg'), 0.75);
});

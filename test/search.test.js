import assert from 'node:assert/strict';
import test from 'node:test';
import { findMatches, scoreName } from '../src/search.js';

test('scores exact and case-insensitive Cyrillic matches highest', () => {
  assert.equal(scoreName('брусника', 'Брусника'), 100);
});

test('finds close developer names', () => {
  const names = ['4D', 'Брусника', 'СТРАНА Девелопмент (Тюмень)', 'Комиссия'];
  const matches = findMatches('страна', names);

  assert.equal(matches[0].name, 'СТРАНА Девелопмент (Тюмень)');
});

test('matches common section names', () => {
  const names = ['Акции', 'ИПОТЕКА', 'ТРАНШЕВАЯ ИПОТЕКА', 'Комиссия'];
  const matches = findMatches('комис', names);

  assert.equal(matches[0].name, 'Комиссия');
});

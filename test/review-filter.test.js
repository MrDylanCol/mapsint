import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/filter.js';

const { filterReviews } = globalThis.Mapsint;

// Local times: the panel shows and filters dates in the time zone of the viewer.
const at = (...parts) => new Date(...parts).getTime();
const reviews = [
  { id: 'old', posted: at(2024, 0, 10, 0, 0), edited: at(2024, 0, 10, 0, 0), rating: 5, text: 'Café buenísimo' },
  { id: 'edited', posted: at(2024, 5, 1, 12, 0), edited: at(2026, 5, 1, 12, 0), rating: 1, text: 'Closed' },
  { id: 'new', posted: at(2026, 7, 5, 23, 59), edited: at(2026, 7, 5, 23, 59), rating: 5, text: '' },
  { id: 'undated', posted: null, edited: null, rating: null, text: 'Old café' },
];
const run = (filters) => {
  const result = filterReviews(reviews, { from: null, to: null, rating: 'any', edited: 'any', text: '', sort: 'newest', ...filters });
  return { ids: result.reviews.map((review) => review.id), undated: result.undated };
};

test('sorts reviews by posted date and keeps undated ones last', () => {
  assert.deepEqual(run({}), { ids: ['new', 'edited', 'old', 'undated'], undated: 0 });
  assert.deepEqual(run({ sort: 'oldest' }).ids, ['old', 'edited', 'new', 'undated']);
});

test('includes both ends of the posted range and counts undated reviews', () => {
  assert.deepEqual(run({ from: 20240110, to: 20240601 }), { ids: ['edited', 'old'], undated: 1 });
  assert.deepEqual(run({ from: 20260805 }).ids, ['new']);
  assert.deepEqual(run({ to: 20260804 }).ids, ['edited', 'old']);
});

test('filters reviews by rating, edits and text, ignoring case and accents', () => {
  assert.deepEqual(run({ rating: '1' }).ids, ['edited']);
  assert.deepEqual(run({ edited: 'edited' }).ids, ['edited']);
  assert.deepEqual(run({ text: 'CAFE' }).ids, ['old', 'undated']);
});

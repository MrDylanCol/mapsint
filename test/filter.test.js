import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/filter.js';

const { dateSource, filterPhotos, inputToDate, timeRange } = globalThis.Mapsint;

const photos = [
  { id: 'old', type: 'photo', taken: 20190627, uploaded: 20250101, contributor: 'Ana Pérez' },
  { id: 'new', type: 'photo', taken: 20250320, uploaded: 20250326, contributor: 'Luis' },
  { id: 'video', type: 'video', taken: 20240223, uploaded: 20240224, contributor: 'Luis' },
  { id: 'undated', type: 'photo', taken: null, uploaded: 20230101, contributor: '' },
];
const run = (filters) => {
  const result = filterPhotos(photos, { basis: 'taken', from: null, to: null, type: 'all', contributor: '', sort: 'newest', ...filters });
  return { ids: result.photos.map((photo) => photo.id), undated: result.undated };
};

test('sorts by the selected date and keeps undated photos last', () => {
  assert.deepEqual(run({}).ids, ['new', 'video', 'old', 'undated']);
  assert.deepEqual(run({ sort: 'oldest' }).ids, ['old', 'video', 'new', 'undated']);
  assert.deepEqual(run({ basis: 'uploaded' }).ids, ['new', 'old', 'video', 'undated']);
});

test('includes both ends of the range', () => {
  assert.deepEqual(run({ from: 20190627, to: 20240223 }).ids, ['video', 'old']);
});

test('accepts an open range and counts the photos it cannot place', () => {
  assert.deepEqual(run({ from: 20240101 }), { ids: ['new', 'video'], undated: 1 });
  assert.deepEqual(run({ to: 20200101 }), { ids: ['old'], undated: 1 });
  assert.equal(run({}).undated, 0);
});

test('filters by media type and contributor, ignoring case and accents', () => {
  assert.deepEqual(run({ type: 'video' }).ids, ['video']);
  assert.deepEqual(run({ contributor: 'perez' }).ids, ['old']);
});

test('converts a date input value', () => {
  assert.equal(inputToDate('2024-02-23'), 20240223);
  assert.equal(inputToDate(''), null);
});

// 2024-02-23 is a Friday, 2024-02-25 a Sunday and 2023-07-03 a Monday.
const moments = [
  { id: 'friday', type: 'photo', taken: 20240223, uploaded: 20240301, contributor: '', time: 9 * 60 + 54 },
  { id: 'sunday', type: 'photo', taken: 20240225, uploaded: 20240301, contributor: '', time: 23 * 60 + 30 },
  { id: 'monday', type: 'photo', taken: 20230703, uploaded: 20240301, contributor: '', time: 18 * 60 },
  { id: 'untimed', type: 'photo', taken: 20230704, uploaded: 20240301, contributor: '', time: null },
  { id: 'undated', type: 'photo', taken: null, uploaded: 20240301, contributor: '', time: 5 * 60 + 59 },
];
const runMoments = (filters) => {
  const result = filterPhotos(moments, { basis: 'taken', from: null, to: null, type: 'all', contributor: '', sort: 'newest', ...filters });
  return { ids: result.photos.map((photo) => photo.id), undated: result.undated, untimed: result.untimed };
};
const time = (value, timeFrom = '', timeTo = '') => timeRange({ time: value, timeFrom, timeTo });

test('splits every hour between day and night', () => {
  assert.deepEqual(runMoments({ time: time('day') }), { ids: ['friday'], undated: 0, untimed: 1 });
  assert.deepEqual(runMoments({ time: time('night') }), { ids: ['sunday', 'monday', 'undated'], undated: 0, untimed: 1 });
});

test('accepts custom hours, including both ends, across midnight and open', () => {
  assert.deepEqual(runMoments({ time: time('custom', '09:54', '18:00') }).ids, ['friday', 'monday']);
  assert.deepEqual(runMoments({ time: time('custom', '22:00', '06:00') }).ids, ['sunday', 'undated']);
  assert.deepEqual(runMoments({ time: time('custom', '18:00') }).ids, ['sunday', 'monday']);
  assert.deepEqual(runMoments({ time: time('custom', '', '09:54') }).ids, ['friday', 'undated']);
});

test('ignores the time when no hours are set', () => {
  assert.equal(time('any', '10:00', '11:00'), null);
  assert.equal(time('custom'), null);
  assert.deepEqual(runMoments({ time: null }), { ids: ['sunday', 'friday', 'untimed', 'monday', 'undated'], undated: 0, untimed: 0 });
});

test('filters by weekday and month of the taken date', () => {
  assert.deepEqual(runMoments({ weekday: '5' }), { ids: ['friday'], undated: 1, untimed: 0 });
  assert.deepEqual(runMoments({ weekday: 'weekend' }).ids, ['sunday']);
  assert.deepEqual(runMoments({ weekday: 'weekdays' }).ids, ['friday', 'untimed', 'monday']);
  assert.deepEqual(runMoments({ month: '7' }).ids, ['untimed', 'monday']);
  assert.deepEqual(runMoments({ month: '3', basis: 'uploaded' }).ids, []);
});

test('tells where the taken date comes from', () => {
  const source = (taken, uploaded, minutes) => dateSource({ taken, uploaded, time: minutes });
  assert.equal(source(20250303, 20250312, 797), 'camera');
  assert.equal(source(20250312, 20250312, 797), 'camera');
  assert.equal(source(20250312, 20250312, null), 'probably_upload');
  assert.equal(source(20220809, 20230223, null), 'unconfirmed');
  assert.equal(source(20250303, null, 797), 'camera');
  assert.equal(source(20250303, null, null), 'unconfirmed');
});

test('flags a taken date later than the upload, allowing a day for time zones', () => {
  const source = (taken, uploaded, minutes) => dateSource({ taken, uploaded, time: minutes });
  assert.equal(source(20250301, 20250228, 60), 'camera');
  assert.equal(source(20250302, 20250228, 60), 'after_upload');
  assert.equal(source(20250302, 20250228, null), 'after_upload');
});

test('does not judge a date that is missing or still loading', () => {
  assert.equal(dateSource({ taken: null, uploaded: 20250312, time: 797 }), null);
  assert.equal(dateSource({ taken: undefined, uploaded: 20250312, time: 797 }), undefined);
  assert.equal(dateSource({ taken: 20250303, uploaded: 20250312, time: undefined }), undefined);
});

test('filters by date source and counts the photos without a taken date', () => {
  const base = { type: 'photo', contributor: '', uploaded: 20250312 };
  const list = [
    { ...base, id: 'camera', taken: 20250303, time: 797 },
    { ...base, id: 'upload', taken: 20250312, time: null },
    { ...base, id: 'unconfirmed', taken: 20250301, time: null },
    { ...base, id: 'late', taken: 20250401, time: 797 },
    { ...base, id: 'loading', taken: 20250303, time: undefined },
    { ...base, id: 'undated', taken: null, time: null },
  ];
  const by = (source) => {
    const result = filterPhotos(list, { basis: 'taken', from: null, to: null, type: 'all', contributor: '', sort: 'oldest', source });
    return { ids: result.photos.map((photo) => photo.id), undated: result.undated };
  };
  assert.deepEqual(by('camera'), { ids: ['camera'], undated: 1 });
  assert.deepEqual(by('doubtful'), { ids: ['unconfirmed', 'upload', 'late'], undated: 1 });
  assert.equal(by('any').ids.length, 6);
});

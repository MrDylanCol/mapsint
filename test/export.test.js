import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/filter.js';
import '../src/export.js';

const { toCsv, reviewsToCsv, exportFileName } = globalThis.Mapsint;

const HEADER = 'photo_url,taken_date,taken_time,uploaded_date,latitude,longitude,exported_at,date_source';
const exportedAt = new Date('2026-12-24T15:04:05.678Z');
const photoUrl = (photo) => `https://maps.example/@1,2/${photo.id}`;
const lines = (photos) => toCsv(photos, { photoUrl, exportedAt }).split('\r\n');

test('writes one row per photo, in the order shown', () => {
  assert.deepEqual(
    lines([
      { id: 'B', taken: 20240223, time: 9 * 60 + 5, uploaded: 20250915, lat: 4.6, lng: -74.07, contributor: 'Ana' },
      { id: 'A', taken: 20190701, time: 0, uploaded: 20190702, lat: 0, lng: 0, contributor: 'Luis' },
    ]),
    [
      HEADER,
      '"https://maps.example/@1,2/B",2024-02-23,09:05,2025-09-15,4.6,-74.07,2026-12-24T15:04:05Z,camera',
      '"https://maps.example/@1,2/A",2019-07-01,00:00,2019-07-02,0,0,2026-12-24T15:04:05Z,camera',
      '',
    ],
  );
});

test('leaves unknown values empty', () => {
  assert.equal(
    lines([{ id: 'A', taken: null, time: null, uploaded: null, lat: undefined, lng: undefined }])[1],
    '"https://maps.example/@1,2/A",,,,,,2026-12-24T15:04:05Z,',
  );
});

test('leaves contributor names out', () => {
  assert.ok(!toCsv([{ id: 'A', contributor: 'Ana Pérez' }], { photoUrl, exportedAt }).includes('Ana'));
});

test('names the file after the export time, without characters Windows rejects', () => {
  assert.equal(exportFileName('photos', exportedAt), 'mapsint-photos-2026-12-24T15-04-05Z.csv');
});

test('writes reviews with exact UTC dates and without the author', () => {
  const posted = Date.UTC(2026, 7, 5, 23, 24, 25);
  const csv = reviewsToCsv(
    [
      { id: 'R1', url: 'https://maps.example/R1', posted, edited: posted + 60000, rating: 4, text: 'Good, "very"\ngood', author: 'Ana' },
      { id: 'R2', url: '', posted: null, edited: null, rating: null, text: '', author: 'Luis' },
    ],
    { exportedAt },
  );
  assert.equal(
    csv,
    '\uFEFFreview_url,posted_at,edited_at,rating,text,exported_at\r\n' +
      'https://maps.example/R1,2026-08-05T23:24:25Z,2026-08-05T23:25:25Z,4,"Good, ""very""\ngood",2026-12-24T15:04:05Z\r\n' +
      ',,,,,2026-12-24T15:04:05Z\r\n',
  );
});

test('leaves the edited date empty when the review was never edited', () => {
  const row = reviewsToCsv([{ url: '', posted: 0, edited: 0, rating: 5, text: '' }], { exportedAt }).split('\r\n')[1];
  assert.equal(row, ',1970-01-01T00:00:00Z,,5,,2026-12-24T15:04:05Z');
});

test('stops review text from running as a spreadsheet formula', () => {
  for (const text of ['=HYPERLINK("x")', '+1', '-1', '@SUM(A1)', '\t=1', ' =1']) {
    const csv = reviewsToCsv([{ url: '', posted: null, edited: null, rating: null, text }], { exportedAt });
    assert.match(csv.split('\r\n')[1], /^,,,,"?'/, text);
  }
});

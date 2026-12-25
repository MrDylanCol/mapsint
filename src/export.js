// Turns the results on screen into CSV files. Names of contributors and review
// authors stay out: the files document a place, not the people who visited it.
(() => {
  const PHOTO_COLUMNS = [
    'photo_url', 'taken_date', 'taken_time', 'uploaded_date', 'latitude', 'longitude', 'exported_at', 'date_source',
  ];
  const REVIEW_COLUMNS = ['review_url', 'posted_at', 'edited_at', 'rating', 'text', 'exported_at'];

  const pad = (number) => String(number).padStart(2, '0');
  const isoDate = (date) =>
    date ? `${Math.floor(date / 10000)}-${pad(Math.floor(date / 100) % 100)}-${pad(date % 100)}` : '';
  const isoTime = (time) => (Number.isInteger(time) ? `${pad(Math.floor(time / 60))}:${pad(time % 60)}` : '');
  const timestamp = (date) => (date === null ? '' : new Date(date).toISOString().replace(/\.\d+Z$/, 'Z'));

  // Anyone can write a review, and spreadsheets run text that starts like a formula.
  const safeText = (text) => (/^\s*[=+\-@]/.test(text) ? `'${text}` : text);

  function cell(value) {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }

  const csv = (rows) => rows.map((row) => `${row.map(cell).join(',')}\r\n`).join('');

  function toCsv(photos, { photoUrl, exportedAt }) {
    const rows = photos.map((photo) => [
      photoUrl(photo),
      isoDate(photo.taken),
      isoTime(photo.time),
      isoDate(photo.uploaded),
      photo.lat,
      photo.lng,
      timestamp(exportedAt),
      globalThis.Mapsint.dateSource(photo),
    ]);
    return csv([PHOTO_COLUMNS, ...rows]);
  }

  function reviewsToCsv(reviews, { exportedAt }) {
    const rows = reviews.map((review) => [
      review.url,
      timestamp(review.posted),
      globalThis.Mapsint.isEdited(review) ? timestamp(review.edited) : '',
      review.rating,
      safeText(review.text),
      timestamp(exportedAt),
    ]);
    // Without this mark, Excel misreads accents and emoji.
    return `\uFEFF${csv([REVIEW_COLUMNS, ...rows])}`;
  }

  const exportFileName = (kind, exportedAt) => `mapsint-${kind}-${timestamp(exportedAt).replaceAll(':', '-')}.csv`;

  function downloadCsv(text, fileName) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: fileName }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  globalThis.Mapsint = Object.assign(globalThis.Mapsint ?? {}, { toCsv, reviewsToCsv, exportFileName, downloadCsv });
})();

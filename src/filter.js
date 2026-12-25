(() => {
  const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

  // Hours that count as day; the rest is night.
  const DAY = { from: 6 * 60, to: 18 * 60 - 1 };
  const NIGHT = { from: 18 * 60, to: 6 * 60 - 1 };

  // A range that starts later than it ends crosses midnight.
  const inTimeRange = (time, { from, to }) =>
    from <= to ? time >= from && time <= to : time >= from || time <= to;

  const toDay = (date) => Date.UTC(Math.floor(date / 10000), (Math.floor(date / 100) % 100) - 1, date % 100) / 86400000;

  // Google usually gives a taken date, but often it only repeats the upload date.
  // The time comes from the camera data in the image, so it tells them apart.
  // undefined: still loading. null: no taken date.
  function dateSource({ taken, uploaded, time }) {
    if (taken === null) return null;
    if (taken === undefined || time === undefined) return undefined;
    // Each date can be in a different time zone, so one day later is possible.
    if (uploaded && toDay(taken) - toDay(uploaded) > 1) return 'after_upload';
    if (time !== null) return 'camera';
    return taken === uploaded ? 'probably_upload' : 'unconfirmed';
  }

  function matchesSource(photo, source) {
    const actual = dateSource(photo);
    return source === 'camera' ? actual === 'camera' : actual !== undefined && actual !== 'camera';
  }

  function matchesWeekday(date, weekday) {
    if (weekday === 'any') return true;
    const day = new Date(toDay(date) * 86400000).getUTCDay();
    const isWeekend = day === 0 || day === 6;
    if (weekday === 'weekend') return isWeekend;
    if (weekday === 'weekdays') return !isWeekend;
    return day === Number(weekday);
  }

  const matchesMonth = (date, month) => month === 'any' || Math.floor(date / 100) % 100 === Number(month);

  function filterPhotos(
    photos,
    { basis, from, to, type, contributor, sort, time = null, weekday = 'any', month = 'any', source = 'any' },
  ) {
    const name = normalize(contributor);
    const hasRange = from !== null || to !== null;
    const needsTaken = weekday !== 'any' || month !== 'any' || source !== 'any';
    let undated = 0;
    let untimed = 0;

    const matches = photos.filter((photo) => {
      if (type !== 'all' && photo.type !== type) return false;
      if (name && !normalize(photo.contributor).includes(name)) return false;
      const date = photo[basis] ?? null;
      const taken = photo.taken ?? null;
      if ((hasRange && date === null) || (needsTaken && taken === null)) {
        undated += 1;
        return false;
      }
      if (hasRange && ((from !== null && date < from) || (to !== null && date > to))) return false;
      if (needsTaken && !(matchesWeekday(taken, weekday) && matchesMonth(taken, month))) return false;
      if (source !== 'any' && !matchesSource(photo, source)) return false;
      if (time === null) return true;
      const captured = photo.time ?? null;
      if (captured === null) {
        untimed += 1;
        return false;
      }
      return inTimeRange(captured, time);
    });

    const direction = sort === 'oldest' ? 1 : -1;
    matches.sort((a, b) => {
      const first = a[basis] ?? null;
      const second = b[basis] ?? null;
      if (first === null || second === null) return (first === null) - (second === null);
      return (first - second) * direction;
    });
    return { photos: matches, undated, untimed };
  }

  const toLocalDate = (milliseconds) => {
    const date = new Date(milliseconds);
    return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  };

  const isEdited = ({ posted, edited }) => edited !== null && edited !== posted;

  function filterReviews(reviews, { from, to, rating, edited, text, sort }) {
    const words = normalize(text);
    let undated = 0;

    const matches = reviews.filter((review) => {
      if (rating !== 'any' && review.rating !== Number(rating)) return false;
      if (edited === 'edited' && !isEdited(review)) return false;
      if (words && !normalize(review.text).includes(words)) return false;
      if (from === null && to === null) return true;
      if (review.posted === null) {
        undated += 1;
        return false;
      }
      const date = toLocalDate(review.posted);
      return (from === null || date >= from) && (to === null || date <= to);
    });

    const direction = sort === 'oldest' ? 1 : -1;
    matches.sort((a, b) => {
      if (a.posted === null || b.posted === null) return (a.posted === null) - (b.posted === null);
      return (a.posted - b.posted) * direction;
    });
    return { reviews: matches, undated };
  }

  function inputToDate(value) {
    return value ? Number(value.replaceAll('-', '')) : null;
  }

  function inputToMinutes(value) {
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  }

  function timeRange({ time, timeFrom, timeTo }) {
    if (time === 'day') return DAY;
    if (time === 'night') return NIGHT;
    if (time !== 'custom' || (!timeFrom && !timeTo)) return null;
    return { from: inputToMinutes(timeFrom || '00:00'), to: inputToMinutes(timeTo || '23:59') };
  }

  globalThis.Mapsint = Object.assign(globalThis.Mapsint ?? {}, {
    dateSource, filterPhotos, filterReviews, isEdited, inputToDate, timeRange,
  });
})();

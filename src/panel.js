(() => {
  const { element, select, createShell, createForm, replaceItems } = globalThis.Mapsint.ui;

  const STYLES = `
    form > .custom { display: none; }
    form:has(option[value="custom"]:checked) > .custom { display: grid; }
    .grid { flex: 1; min-height: 0; overflow-y: auto; margin: 0; padding: 0 16px 16px; list-style: none;
      display: grid; grid-template-columns: 1fr 1fr; gap: 12px 8px; align-content: start; }
    .grid .photo { display: block; color: inherit; text-decoration: none; }
    .thumb { position: relative; }
    .thumb img { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 8px; background: var(--line); }
    .badge { position: absolute; right: 6px; bottom: 6px; padding: 1px 6px; border-radius: 4px; background: #000b; color: #fff; font-size: 11px; }
    .date { margin-top: 4px; font-weight: 500; }
    .lens { display: inline-block; margin-top: 2px; font-size: 12px; color: var(--accent); }
  `;

  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
    'October', 'November', 'December'];
  const TIMES = [['any', 'Any'], ['day', 'Day'], ['night', 'Night'], ['custom', 'Custom']];

  const SOURCES = {
    camera: 'Date from the camera',
    probably_upload: 'Probably the upload date',
    unconfirmed: 'Date not confirmed',
    after_upload: 'Later than the upload date',
  };

  const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const formatTime = (minutes) => timeFormat.format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));

  const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  function formatDate(date) {
    return dateFormat.format(new Date(Math.floor(date / 10000), (Math.floor(date / 100) % 100) - 1, date % 100));
  }

  function describeDate(label, date) {
    if (date === undefined) return `${label}: loading…`;
    return date === null ? `${label}: unknown` : `${label}: ${formatDate(date)}`;
  }

  function createPanel({ onToggle, onChange, onLoadMore, onExport, onRetry, onOpenPhoto, photoUrl, lensUrl, dateSource }) {
    const loadMore = element('button', { type: 'button', className: 'action' });
    const retry = element('button', { type: 'button', className: 'action', textContent: 'Try again' });
    const reset = element('button', { type: 'reset', className: 'action', textContent: 'Clear filters' });
    const exportCsv = element('button', { type: 'button', className: 'action export' });
    const summary = element('p', { role: 'status' });
    const notice = element('p');
    const grid = element('ul', { className: 'grid' });
    const form = createForm([
      element('label', {}, ['Date', select('basis', [['taken', 'Taken'], ['uploaded', 'Uploaded']])]),
      element('label', {}, ['Order', select('sort', [['newest', 'Newest first'], ['oldest', 'Oldest first']])]),
      element('label', {}, ['From', element('input', { type: 'date', name: 'from' })]),
      element('label', {}, ['To', element('input', { type: 'date', name: 'to' })]),
      element('label', { className: 'third', title: 'Day is 6:00–17:59. Night is 18:00–5:59.' }, ['Time taken', select('time', TIMES)]),
      element('label', { className: 'third' }, ['Day taken', select('weekday', [
        ['any', 'Any'], ['weekdays', 'Weekdays'], ['weekend', 'Weekend'], ...WEEKDAYS.map((name, i) => [i, name]),
      ])]),
      element('label', { className: 'third' }, ['Month taken', select('month', [
        ['any', 'Any'], ...MONTHS.map((name, i) => [i + 1, name]),
      ])]),
      element('label', { className: 'custom' }, ['From time', element('input', { type: 'time', name: 'timeFrom' })]),
      element('label', { className: 'custom' }, ['To time', element('input', { type: 'time', name: 'timeTo' })]),
      element('label', { className: 'third', title: 'Doubtful dates do not come from the camera, or are later than the upload.' }, [
        'Date source', select('source', [['any', 'Any'], ['camera', 'Camera'], ['doubtful', 'Doubtful']]),
      ]),
      element('label', { className: 'third' }, ['Type', select('type', [['all', 'All'], ['photo', 'Photos'], ['video', 'Videos']])]),
      element('label', { className: 'third' }, ['Contributor', element('input', { type: 'search', name: 'contributor', autocomplete: 'off' })]),
      reset,
      loadMore,
    ], onChange);
    const { host, toggle, isOpen } = createShell({
      title: 'Photo dates',
      styles: STYLES,
      content: [form, element('div', { className: 'status' }, [element('div', {}, [summary, notice, retry]), exportCsv]), grid],
      firstField: form.elements.from,
      onToggle,
    });
    loadMore.addEventListener('click', onLoadMore);
    retry.addEventListener('click', onRetry);
    exportCsv.addEventListener('click', onExport);

    const cards = new Map();

    function card(photo, basis) {
      let entry = cards.get(photo.id);
      if (!entry) {
        const date = element('div', { className: 'date' });
        const other = element('div', { className: 'detail' });
        const source = element('div', { className: 'detail' });
        const contributor = element('div', { className: 'detail' });
        const thumb = element('div', { className: 'thumb' }, [
          element('img', { src: `${photo.image}=w320-h320-n-k-no`, loading: 'lazy', alt: '' }),
        ]);
        if (photo.type === 'video') thumb.append(element('span', { className: 'badge', textContent: 'Video' }));
        const link = element('a', { className: 'photo', href: photoUrl(photo), target: '_blank', rel: 'noopener' }, [thumb, date, other, source, contributor]);
        const lens = element('a', {
          className: 'lens', href: lensUrl(photo), target: '_blank', rel: 'noopener noreferrer', textContent: 'Search image',
          title: 'Search this image with Google Lens',
        });
        link.addEventListener('click', (event) => {
          if (event.ctrlKey || event.metaKey || event.shiftKey) return;
          if (onOpenPhoto(photo)) event.preventDefault();
        });
        entry = { node: element('li', {}, [link, lens]), date, other, source, contributor };
        cards.set(photo.id, entry);
      }
      const time = Number.isInteger(photo.time) ? `, ${formatTime(photo.time)}` : '';
      const taken = describeDate('Taken', photo.taken) + time;
      const uploaded = describeDate('Uploaded', photo.uploaded);
      entry.date.textContent = basis === 'taken' ? taken : uploaded;
      entry.other.textContent = basis === 'taken' ? uploaded : taken;
      const origin = dateSource(photo);
      entry.source.textContent = SOURCES[origin] ?? '';
      entry.source.classList.toggle('doubt', Boolean(origin) && origin !== 'camera');
      entry.contributor.textContent = photo.contributor;
      return entry.node;
    }

    return {
      host,
      readForm: () => Object.fromEntries(new FormData(form)),
      isOpen,
      render({ total, photos, basis, summary: text, notice: noticeText, canRetry, loadingMore, exporting }) {
        toggle.textContent = `Photo dates (${total})`;
        if (!isOpen()) return;
        summary.textContent = text;
        notice.textContent = noticeText;
        retry.hidden = !canRetry;
        loadMore.textContent = loadingMore ? 'Stop loading' : 'Load more photos';
        exportCsv.textContent = exporting ? 'Cancel export' : 'Export CSV';
        exportCsv.disabled = photos.length === 0 && !exporting;
        replaceItems(grid, photos.map((photo) => card(photo, basis)));
      },
      clear() {
        cards.clear();
        grid.replaceChildren();
      },
    };
  }

  globalThis.Mapsint = Object.assign(globalThis.Mapsint ?? {}, { createPanel });
})();

(() => {
  const { element, select, createShell, createForm, replaceItems } = globalThis.Mapsint.ui;

  const STYLES = `
    .list { flex: 1; min-height: 0; overflow-y: auto; margin: 0; padding: 0 16px 16px; list-style: none; }
    .list li { padding: 12px 0; border-top: 1px solid var(--line); }
    .list li:first-child { border-top: 0; padding-top: 4px; }
    .list a { font-size: 12px; color: var(--accent); }
    .date { font-weight: 500; }
    .rating { color: light-dark(#9a4a00, #fdc069); letter-spacing: 1px; }
    .text { margin: 4px 0; white-space: pre-line; overflow-wrap: anywhere; }
  `;

  const dateFormat = new Intl.DateTimeFormat(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  const describe = (label, date) => `${label}: ${date === null ? 'unknown' : dateFormat.format(date)}`;

  function createItem(review, isEdited) {
    const nodes = [];
    if (review.rating !== null) {
      nodes.push(element('div', {
        className: 'rating', role: 'img', ariaLabel: `${review.rating} of 5 stars`,
        textContent: '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating),
      }));
    }
    nodes.push(element('div', { className: 'date', textContent: describe('Posted', review.posted) }));
    if (isEdited(review)) nodes.push(element('div', { className: 'detail doubt', textContent: describe('Edited', review.edited) }));
    if (review.text) nodes.push(element('p', { className: 'text', textContent: review.text }));
    nodes.push(element('div', { className: 'detail', textContent: review.author }));
    if (review.url) {
      nodes.push(element('a', { href: review.url, target: '_blank', rel: 'noopener', textContent: 'Open review' }));
    }
    return element('li', {}, nodes);
  }

  function createReviewsPanel({ onToggle, onChange, onLoadMore, onExport, isEdited }) {
    const loadMore = element('button', { type: 'button', className: 'action' });
    const reset = element('button', { type: 'reset', className: 'action', textContent: 'Clear filters' });
    const exportCsv = element('button', { type: 'button', className: 'action export', textContent: 'Export CSV' });
    const summary = element('p', { role: 'status' });
    const notice = element('p');
    const list = element('ul', { className: 'list' });
    const form = createForm([
      element('label', {}, ['From', element('input', { type: 'date', name: 'from' })]),
      element('label', {}, ['To', element('input', { type: 'date', name: 'to' })]),
      element('label', {}, ['Order', select('sort', [['newest', 'Newest first'], ['oldest', 'Oldest first']])]),
      element('label', {}, ['Rating', select('rating', [['any', 'Any'], ...[5, 4, 3, 2, 1].map((n) => [n, `${n} ${n === 1 ? 'star' : 'stars'}`])])]),
      element('label', {}, ['Edits', select('edited', [['any', 'Any'], ['edited', 'Edited only']])]),
      element('label', {}, ['Text contains', element('input', { type: 'search', name: 'text', autocomplete: 'off' })]),
      reset,
      loadMore,
    ], onChange);
    const { host, toggle, isOpen } = createShell({
      title: 'Review dates',
      styles: STYLES,
      content: [form, element('div', { className: 'status' }, [element('div', {}, [summary, notice]), exportCsv]), list],
      firstField: form.elements.from,
      onToggle,
    });
    loadMore.addEventListener('click', onLoadMore);
    exportCsv.addEventListener('click', onExport);

    // Reviews are replaced, never changed, so each object keeps its own node.
    const items = new WeakMap();

    return {
      host,
      readForm: () => Object.fromEntries(new FormData(form)),
      isOpen,
      render({ total, reviews, summary: text, notice: noticeText, loadingMore }) {
        toggle.textContent = `Review dates (${total})`;
        if (!isOpen()) return;
        summary.textContent = text;
        notice.textContent = noticeText;
        loadMore.textContent = loadingMore ? 'Stop loading' : 'Load more reviews';
        exportCsv.disabled = reviews.length === 0;
        replaceItems(list, reviews.map((review) => {
          if (!items.has(review)) items.set(review, createItem(review, isEdited));
          return items.get(review);
        }));
      },
    };
  }

  globalThis.Mapsint = Object.assign(globalThis.Mapsint ?? {}, { createReviewsPanel });
})();

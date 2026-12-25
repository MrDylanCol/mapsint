// Connects the parts that filter the reviews of a place.
(() => {
  const app = globalThis.Mapsint;
  const reviews = new Map();
  let placeId = '';
  let loadingMore = false;
  let renderQueued = false;

  const panel = app.createReviewsPanel({
    onToggle: scheduleRender,
    onChange: scheduleRender,
    onLoadMore: toggleLoadMore,
    onExport() {
      const exportedAt = new Date();
      app.downloadCsv(app.reviewsToCsv(filtered().reviews, { exportedAt }), app.exportFileName('reviews', exportedAt));
    },
    isEdited: app.isEdited,
  });

  function filtered() {
    const form = panel.readForm();
    return app.filterReviews([...reviews.values()], {
      ...form,
      from: app.inputToDate(form.from),
      to: app.inputToDate(form.to),
    });
  }

  function addReviews({ text, body }) {
    const found = app.parseReviewList(text);
    if (found.length === 0) return;
    const place = app.parsePlaceId(body);
    if (place && place !== placeId) {
      placeId = place;
      reviews.clear();
      loadingMore = false;
    }
    for (const review of found) if (!reviews.has(review.id)) reviews.set(review.id, review);
    scheduleRender();
  }

  async function toggleLoadMore() {
    if (loadingMore) {
      loadingMore = false;
      scheduleRender();
      return;
    }
    loadingMore = true;
    scheduleRender();
    const place = placeId;
    await app.reviewList.loadMore({
      count: () => reviews.size,
      isCancelled: () => !loadingMore || place !== placeId,
    });
    if (place === placeId) loadingMore = false;
    scheduleRender();
  }

  function render() {
    renderQueued = false;
    // Both panels use the same corner of the screen, and the gallery goes first.
    const isShown = app.reviewList.isOpen() || panel.isOpen();
    panel.host.hidden = reviews.size === 0 || !isShown || app.isPhotoPanelShown();
    if (panel.host.hidden) return;
    const result = filtered();
    const isUndated = [...reviews.values()].every((review) => review.posted === null);
    panel.render({
      total: reviews.size,
      reviews: result.reviews,
      summary: `${result.reviews.length} of ${reviews.size} loaded reviews`,
      notice: isUndated
        ? 'No dates found. Google Maps may have changed its data format.'
        : result.undated > 0 ? `${result.undated} reviews without a date are hidden.` : '',
      loadingMore,
    });
  }

  function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    setTimeout(render, 100);
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.data?.source !== 'mapsint') return;
    if (event.data.kind === 'reviews') addReviews(event.data);
  });

  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.append(panel.host);
    // Maps navigates without reloading, so the button follows the review list.
    setInterval(() => {
      if (reviews.size > 0) render();
    }, 1000);
  });
})();

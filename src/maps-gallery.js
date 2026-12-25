// Interacts with the photo gallery and the review list rendered by Google Maps.
(() => {
  const REVIEW = '[data-review-id]';
  // Photos inside reviews carry the same attribute but are not part of the gallery.
  const TILE = `[data-photo-index]:not(${REVIEW} *)`;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function findScroller(item) {
    let element = document.querySelector(item)?.parentElement;
    while (element) {
      if (/auto|scroll/.test(getComputedStyle(element).overflowY)) return element;
      element = element.parentElement;
    }
    return null;
  }

  function openInGallery(photo) {
    for (const tile of document.querySelectorAll(TILE)) {
      const image = tile.querySelector('[style*="background-image"]');
      if (image?.style.backgroundImage.includes(`${photo.image}=`)) {
        tile.click();
        return true;
      }
    }
    return false;
  }

  // Scrolls so Maps requests more items, until `count` stops growing.
  async function loadMore({ item = TILE, count, isCancelled }) {
    let idleRounds = 0;
    while (idleRounds < 3 && !isCancelled()) {
      const scroller = findScroller(item);
      if (!scroller) return;
      const before = count();
      scroller.scrollTop = scroller.scrollHeight;
      await wait(1200);
      idleRounds = count() > before ? 0 : idleRounds + 1;
    }
  }

  function photoUrl({ id, panorama, image, width, height, lat, lng }) {
    const source = encodeURIComponent(`${image}=w203-h270-k-no`);
    // The flat viewer shows a 360 photo as distorted tiles.
    const [view, kind] = panorama ? [1, 11] : [2, 12];
    return `https://www.google.com/maps/@${lat},${lng},3a,75y,90t/data=!3m8!1e${view}!3m6!1s${encodeURIComponent(id)}!2e10!3e${kind}!6s${source}!7i${width}!8i${height}`;
  }

  const lensUrl = ({ image }) => `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(`${image}=s1600`)}`;

  const isShown = (selector) => document.querySelector(selector) !== null;

  globalThis.Mapsint = Object.assign(globalThis.Mapsint ?? {}, {
    gallery: { isOpen: () => isShown(TILE), openInGallery, loadMore, photoUrl, lensUrl },
    reviewList: { isOpen: () => isShown(REVIEW), loadMore: (options) => loadMore({ item: REVIEW, ...options }) },
  });
})();

import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import '../src/maps-gallery.js';

const { reviewList } = globalThis.Mapsint;

// Imitates the Maps list: it requests a page only when scrolling reaches the end,
// and grows a moment after the response arrives.
function fakeList({ pages, responseMs, renderMs = 0, lostRequests = 0 }) {
  const list = { count: 10, height: 1000, position: 0, loading: false, requests: 0 };
  const scroller = {
    clientHeight: 500,
    get scrollHeight() {
      return list.height;
    },
    get scrollTop() {
      return list.position;
    },
    set scrollTop(value) {
      const next = Math.max(0, Math.min(value, list.height - 500));
      const moved = next !== list.position;
      list.position = next;
      if (!moved || next < list.height - 500 || list.loading || list.count >= 10 + pages * 10) return;
      list.requests += 1;
      if (list.requests <= lostRequests) return;
      list.loading = true;
      setTimeout(() => {
        list.count += 10;
        setTimeout(() => {
          list.height += 1000;
          list.loading = false;
        }, renderMs);
      }, responseMs);
    },
  };
  globalThis.document = { querySelector: () => ({ parentElement: scroller }) };
  globalThis.getComputedStyle = () => ({ overflowY: 'auto' });
  return list;
}

async function run(list, isCancelled = () => false) {
  mock.timers.enable({ apis: ['setTimeout'] });
  let done = false;
  let elapsed = 0;
  reviewList.loadMore({ count: () => list.count, isCancelled: () => isCancelled(elapsed) }).then(() => (done = true));
  while (!done && elapsed < 300000) {
    mock.timers.tick(50);
    elapsed += 50;
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  }
  mock.timers.reset();
  assert.ok(done, 'never stopped');
  return elapsed;
}

test('keeps loading when each response is slow', async () => {
  const list = fakeList({ pages: 6, responseMs: 5000 });
  await run(list);
  assert.equal(list.count, 70);
});

test('keeps loading when the list grows after the response', async () => {
  const list = fakeList({ pages: 6, responseMs: 200, renderMs: 1500 });
  await run(list);
  assert.equal(list.count, 70);
});

test('tries again when Maps ignores a request', async () => {
  const list = fakeList({ pages: 3, responseMs: 200, lostRequests: 1 });
  await run(list);
  assert.equal(list.count, 40);
});

test('stops at the end of the list', async () => {
  const elapsed = await run(fakeList({ pages: 0, responseMs: 200 }));
  assert.ok(elapsed < 30000, `took ${elapsed} ms`);
});

test('stops soon after it is cancelled', async () => {
  const list = fakeList({ pages: 100, responseMs: 5000 });
  const elapsed = await run(list, (now) => now > 6000);
  assert.ok(elapsed < 8000, `took ${elapsed} ms`);
});

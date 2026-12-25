import test from 'node:test';
import assert from 'node:assert/strict';

const LIST_URL = 'https://www.google.com/maps/_/MapsWizUi/data/batchexecute?rpcids=hspqX';
const messages = [];
const received = [];

globalThis.XMLHttpRequest = class {
  responseType = '';
  addEventListener(type, listener) {
    this[type] = listener;
  }
  open() {}
};
globalThis.window = {
  location: { origin: 'https://www.google.com', href: 'https://www.google.com/maps' },
  postMessage: (message) => messages.push(message),
  fetch: async (input, init) => {
    received.push(await new Request(input, init).text());
    return new Response('photos');
  },
};
await import('../src/page-hook.js');

async function send(...args) {
  messages.length = 0;
  received.length = 0;
  const response = await window.fetch(...args);
  const text = await response.text();
  await new Promise((resolve) => setTimeout(resolve, 10));
  return text;
}

const expected = { source: 'mapsint', kind: 'list', text: 'photos', body: 'f.req=place' };

test('forwards the body of a list request sent as a Request object', async () => {
  assert.equal(await send(new Request(LIST_URL, { method: 'POST', body: 'f.req=place' })), 'photos');
  assert.deepEqual(messages, [expected]);
  assert.deepEqual(received, ['f.req=place']);
});

test('forwards the body of a list request sent as options', async () => {
  assert.equal(await send(LIST_URL, { method: 'POST', body: 'f.req=place' }), 'photos');
  assert.deepEqual(messages, [expected]);
  assert.deepEqual(received, ['f.req=place']);
});

test('ignores unrelated requests', async () => {
  assert.equal(await send('https://www.google.com/maps/other'), 'photos');
  assert.deepEqual(messages, []);
});

test('forwards review requests with the text that identifies the place', async () => {
  const url = 'https://www.google.com/maps/_/MapsWizUi/data/batchexecute?rpcids=qv9Egd';
  await send(new Request(url, { method: 'POST', body: 'f.req=place' }));
  assert.deepEqual(messages, [{ source: 'mapsint', kind: 'reviews', text: 'photos', body: 'f.req=place' }]);
  const older = 'https://www.google.com/maps/rpc/listugcposts?pb=!1s0x1%3A0x2';
  await send(older);
  assert.deepEqual(messages, [{ source: 'mapsint', kind: 'reviews', text: 'photos', body: older }]);
});

test('forwards reviews requested with XMLHttpRequest', () => {
  messages.length = 0;
  const request = new XMLHttpRequest();
  request.open('GET', '/maps/rpc/listugcposts?pb=1');
  request.responseText = 'reviews';
  request.load();
  assert.deepEqual(messages, [
    { source: 'mapsint', kind: 'reviews', text: 'reviews', body: 'https://www.google.com/maps/rpc/listugcposts?pb=1' },
  ]);
});

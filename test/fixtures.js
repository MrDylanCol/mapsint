// Synthetic data that keeps the array positions observed in Google Maps responses.

export const PLACE_ID = '0x8e3f99a6c60f7ccd:0xc18fcd6091a051ed';

export function photoEntry({ id, uploaded, video = false, panorama = false }) {
  const entry = new Array(22).fill(null);
  entry[0] = id;
  entry[1] = 10;
  entry[6] = [`https://lh3.googleusercontent.com/gps-cs-s/${id}=w203-h270-k-no`, '', [3024, 4032], [203, 100]];
  entry[8] = [[3, -74.07, 4.6], [0, 90], [3024, 4032], 75];
  entry[21] = [
    null,
    [10, id],
    [10, video ? 4 : panorama ? 2 : 3, [4032, 3024]],
    null,
    null,
    null,
    [2, null, null, null, null, null, null, null, uploaded],
  ];
  return entry;
}

export function rpcResponse(rpc, value) {
  const payload = JSON.stringify(value);
  const envelope = JSON.stringify([['wrb.fr', rpc, payload, null, null, null, 'generic'], ['di', 65]]);
  return `)]}'\n\n${envelope.length}\n${envelope}\n26\n[["e",4,null,null,1061]]\n`;
}

export const listResponse = (entries) => rpcResponse('hspqX', [entries, 201, null, 'token']);

// Times are in milliseconds here and in microseconds in the response.
export function reviewEntry({ id, posted, edited = posted, rating = 5, text, author = 'Ana', url }) {
  const details = [`0x0:${id}`, null, posted * 1000, edited * 1000, [null, null, null, null, null, [author]], null, 'a month ago'];
  const content = new Array(16).fill(null);
  content[0] = [rating];
  content[14] = ['en'];
  if (text !== undefined) content[15] = [[text, null, [0, 10]]];
  const link = [null, null, 10, [url ?? `https://www.google.com/maps/reviews/data=!4m8!1s${id}`]];
  return [[id, details, content, null, link]];
}

export const reviewPayload = (entries) => [null, null, entries, null, null, true];

export function metaResponse({ id, taken, uploaded, contributor }) {
  const details = [2, 1, null, null, null, null, null, taken, uploaded];
  const attribution = [null, [[[contributor], '//maps.google.com/maps/contrib/1']]];
  return `)]}'\n${JSON.stringify([[], [[[1], [10, id], [10, 3, [4032, 3024]], null, attribution, null, details]]])}`;
}

// Same layout as the thumbnails Google serves: JFIF, then EXIF with the capture time.
export function thumbnail(captured, { littleEndian = true } = {}) {
  const tiff = new DataView(new ArrayBuffer(64));
  const u16 = (at, value) => tiff.setUint16(at, value, littleEndian);
  const u32 = (at, value) => tiff.setUint32(at, value, littleEndian);
  tiff.setUint16(0, littleEndian ? 0x4949 : 0x4d4d);
  u16(2, 42);
  u32(4, 8);
  u16(8, 1);
  u16(10, 0x8769);
  u16(12, 4);
  u32(14, 1);
  u32(18, 26);
  u16(26, 1);
  u16(28, 0x9003);
  u16(30, 2);
  u32(32, 20);
  u32(36, 44);
  const body = new Uint8Array(tiff.buffer);
  body.set(new TextEncoder().encode(captured), 44);
  const jfif = [0xff, 0xe0, 0, 16, ...new TextEncoder().encode('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0];
  const exif = [0xff, 0xe1, 0, 72, ...new TextEncoder().encode('Exif\0\0'), ...body];
  return Uint8Array.from([0xff, 0xd8, ...jfif, ...exif, 0xff, 0xdb, 0, 4]);
}

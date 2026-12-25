// Runs in the page context. Forwards copies of the photo and review responses
// Maps already receives; it never changes a request or a response.
(() => {
  const forward = (message) =>
    window.postMessage({ source: 'mapsint', ...message }, window.location.origin);

  function kindOf(url) {
    if (url.includes('/maps/rpc/listugcposts')) return 'reviews';
    if (!url.includes('/batchexecute')) return '';
    if (url.includes('hspqX')) return 'list';
    return url.includes('qv9Egd') ? 'reviews' : '';
  }

  const originalFetch = window.fetch;
  window.fetch = function (input, init) {
    const url = String(input?.url ?? input);
    const kind = kindOf(url);
    if (!kind) return Reflect.apply(originalFetch, this, arguments);
    // Maps sends a Request object, whose body must be copied before it is used.
    const body = init?.body === undefined && input instanceof Request ? input.clone().text() : String(init?.body ?? '');
    const response = Reflect.apply(originalFetch, this, arguments);
    const text = response.then((result) => result.clone().text());
    Promise.all([text, body])
      .then(([responseText, requestBody]) => forward({ kind, text: responseText, body: requestBody || url }))
      .catch(() => {});
    return response;
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, requested) {
    const isMeta = String(requested).includes('/maps/photometa/');
    if (isMeta || kindOf(String(requested)) === 'reviews') {
      this.addEventListener('load', () => {
        if (this.responseType !== '' && this.responseType !== 'text') return;
        const url = new URL(requested, window.location.href).href;
        forward(isMeta ? { kind: 'meta', text: this.responseText, url } : { kind: 'reviews', text: this.responseText, body: url });
      });
    }
    return Reflect.apply(originalOpen, this, arguments);
  };
})();

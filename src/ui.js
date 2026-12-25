// Interface parts shared by the photo and review panels.
(() => {
  const STYLES = `
    :host { all: initial; position: fixed; inset: 0; z-index: 2147483000; pointer-events: none;
      font: 14px/1.4 Roboto, Arial, sans-serif; color-scheme: light dark;
      --surface: light-dark(#fff, #202124); --text: light-dark(#202124, #e8eaed);
      --muted: light-dark(#5f6368, #9aa0a6); --line: light-dark(#dadce0, #3c4043);
      --accent: light-dark(#0b57d0, #a8c7fa); --on-accent: light-dark(#fff, #062e6f); }
    :host([hidden]) { display: none; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    button, input, select { font: inherit; color: inherit; }
    button { cursor: pointer; }
    :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .toggle, .panel { pointer-events: auto; position: absolute; box-shadow: 0 2px 8px #0006; }
    .toggle { right: 16px; top: 80px; padding: 10px 16px; border: 0; border-radius: 20px;
      background: var(--accent); color: var(--on-accent); font-weight: 500; }
    .panel { right: 16px; top: 72px; bottom: 32px; width: min(360px, calc(100vw - 32px)); display: flex;
      flex-direction: column; border-radius: 12px; overflow: hidden; background: var(--surface); color: var(--text); }
    header { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px 4px; }
    h2 { margin: 0; font-size: 16px; font-weight: 500; }
    .close { width: 32px; height: 32px; border: 0; border-radius: 50%; background: none; font-size: 20px; line-height: 1; }
    form { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; padding: 8px 16px 12px; border-bottom: 1px solid var(--line); }
    form > * { grid-column: span 3; }
    form > .third { grid-column: span 2; }
    label { display: grid; gap: 2px; min-width: 0; font-size: 12px; color: var(--muted); }
    input, select { width: 100%; height: 34px; padding: 0 8px; border: 1px solid var(--line); border-radius: 6px;
      background: var(--surface); color: var(--text); font-size: 14px; }
    .action { height: 34px; padding: 0 12px; border: 1px solid var(--line); border-radius: 17px;
      background: none; color: var(--accent); font-weight: 500; }
    .status { padding: 8px 16px; font-size: 12px; color: var(--muted); }
    .status p { margin: 0; }
    .status { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .status .action { margin-top: 6px; }
    .status .export { flex: none; margin: 0; }
    .action:disabled { opacity: .5; cursor: default; }
    .detail { font-size: 12px; color: var(--muted); overflow-wrap: anywhere; }
    .detail.doubt { color: light-dark(#9a4a00, #fdc069); }
  `;

  function element(tag, properties = {}, children = []) {
    const node = Object.assign(document.createElement(tag), properties);
    node.append(...children);
    return node;
  }

  function select(name, options) {
    return element('select', { name }, options.map(([value, text]) => element('option', { value, textContent: text })));
  }

  // A floating button that opens a panel. Lives in a shadow root, so Maps' styles
  // and the panel's never mix.
  function createShell({ title, styles, content, firstField, onToggle }) {
    const host = element('div', { hidden: true });
    const root = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(STYLES + styles);
    root.adoptedStyleSheets = [sheet];

    const toggle = element('button', { type: 'button', className: 'toggle' });
    const close = element('button', { type: 'button', className: 'close', textContent: '×', ariaLabel: 'Close' });
    const panel = element('section', { className: 'panel', ariaLabel: title, hidden: true }, [
      element('header', {}, [element('h2', { textContent: title }), close]),
      ...content,
    ]);
    root.append(toggle, panel);

    function setOpen(open) {
      panel.hidden = !open;
      toggle.hidden = open;
      (open ? firstField : toggle).focus();
      onToggle(open);
    }

    toggle.addEventListener('click', () => setOpen(true));
    close.addEventListener('click', () => setOpen(false));
    // Maps binds global shortcuts, so typing here must not reach the page.
    for (const type of ['keydown', 'keyup', 'keypress']) {
      host.addEventListener(type, (event) => {
        event.stopPropagation();
        if (type === 'keydown' && event.key === 'Escape') setOpen(false);
      });
    }
    return { host, toggle, isOpen: () => !panel.hidden };
  }

  function createForm(fields, onChange) {
    const form = element('form', {}, fields);
    form.addEventListener('submit', (event) => event.preventDefault());
    form.addEventListener('input', onChange);
    form.addEventListener('reset', () => setTimeout(onChange));
    return form;
  }

  // Keeps the nodes in place when nothing changed, so scroll and focus survive.
  function replaceItems(list, nodes) {
    const unchanged = nodes.length === list.children.length && nodes.every((node, i) => node === list.children[i]);
    if (!unchanged) list.replaceChildren(...nodes);
  }

  globalThis.Mapsint = Object.assign(globalThis.Mapsint ?? {}, {
    ui: { element, select, createShell, createForm, replaceItems },
  });
})();

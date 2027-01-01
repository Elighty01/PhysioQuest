// Small DOM toolkit: h() builds elements, icons are drawn here, dialogs and toasts live inside the page.
export function h(tag, attrs, ...kids) {
  const [t, ...cls] = tag.split('.');
  const e = document.createElement(t || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (attrs && (attrs instanceof Node || typeof attrs !== 'object' || Array.isArray(attrs))) {
    kids.unshift(attrs);
    attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (k === 'class') e.className += ' ' + v;
    else if (k in e && !['list', 'form', 'width', 'height'].includes(k) && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids);
  return e;
}
function add(e, kids) {
  for (const k of kids.flat(9)) {
    if (k == null || k === false) continue;
    e.append(k instanceof Node ? k : String(k));
  }
}
export const put = (e, ...k) => {
  e.replaceChildren();
  add(e, k);
  return e;
}; // replaceChildren that ignores false and null
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const pickOne = a => a[(Math.random() * a.length) | 0];
export function shuffle(a, rnd = Math.random) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function rng(seed) {
  let s = 0;
  for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  s = s || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
const I = {
  body: '<circle cx="12" cy="4.4" r="2.4"/><path d="M12 8.2c-3 0-4.6 1.2-5.4 3.8L5.2 16M12 8.2c3 0 4.6 1.2 5.4 3.8l1.4 4M9 10.5v5l-.8 6M15 10.5v5l.8 6M9.6 15.6h4.8"/>',
  learn: '<path d="M4 5.5c3-1.2 5.700-1 8 .8 2.300-1.800 5-2 8-.8v13c-3-1.200-5.700-1-8 .8-2.300-1.800-5-2-8-.8zM12 6.300v13"/>',
  labs: '<path d="M9.500 3.500h5M10.500 3.500v6L5 18.300c-.8 1.400.1 2.700 1.600 2.700h10.800c1.500 0 2.400-1.300 1.600-2.700L13.500 9.500v-6M7.800 14.500h8.400"/>',
  play: '<path d="M8.200 7h7.600c2.900 0 4.700 1.900 5 5l.4 4.200c.2 2.200-2.300 3.200-3.700 1.600L15.600 15.500H8.400l-1.900 2.300C5.100 19.400 2.600 18.400 2.800 16.200L3.200 12c.3-3.100 2.100-5 5-5zM8.500 9.800v3.400M6.800 11.500h3.400M15.700 10.400v.01M17.600 12.600v.01"/>',
  class:
    '<circle cx="9" cy="8.200" r="3"/><circle cx="16.800" cy="9.200" r="2.300"/><path d="M3.500 19c.3-3.600 2.300-5.500 5.500-5.500s5.200 1.900 5.500 5.500M15.500 13.700c2.900-.3 4.700 1.400 5 4.300"/>',
  me: '<circle cx="12" cy="8.500" r="3.600"/><path d="M5 20c.5-4 3-6 7-6s6.500 2 7 6"/>',
  back: '<path d="M14.500 5.500 8 12l6.500 6.500"/>',
  look: '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5.500 5.500"/>',
  next: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>',
  down: '<path d="M5.500 9.500 12 16l6.500-6.500"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M5 12.800 9.800 17.500 19 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  star: '<path d="m12 3.800 2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z"/>',
  flame:
    '<path d="M12 3c.6 3.200 5.200 5.300 5.200 10.300 0 3.600-2.400 6.200-5.200 6.200s-5.200-2.500-5.200-5.800c0-2 1-3.500 2.200-4.700.3 1.600 1 2.300 1.700 2.600C10.300 8.500 10.500 5.500 12 3z"/>',
  sound: '<path d="M4.500 9.500v5h3.300L12.500 18.500v-13L7.800 9.500zM15.500 9.200c1.600 1.600 1.600 4 0 5.600M18 6.800c3 3 3 7.400 0 10.400"/>',
  mute: '<path d="M4.500 9.500v5h3.300L12.500 18.500v-13L7.800 9.500zM16 9.800l4.500 4.500M20.500 9.800 16 14.300"/>',
  pause: '<path d="M8.500 6v12M15.500 6v12"/>',
  go: '<path d="M8 5.500v13l10.500-6.500z"/>',
  send: '<path d="M4 12 20 4.500 14.500 20l-3-6.500z"/>',
  hand: '<path d="M8 12.500V6.200c0-1.700 2.300-1.700 2.300 0V11M10.300 10.500V4.700c0-1.700 2.300-1.700 2.300 0v5.800M12.600 10.500V5.700c0-1.700 2.300-1.700 2.300 0V12M14.900 12V8.200c0-1.600 2.200-1.600 2.200 0v6.300c0 3.800-2 6-5 6-2.700 0-4-1.200-5.300-3.600L4.600 13c-.8-1.500 1.200-2.700 2.200-1.300L8 13.500"/>',
  bulb: '<path d="M9 17.500h6M10 20.500h4M8.700 14.500C7.300 13.300 6.500 11.800 6.500 10a5.500 5.500 0 0 1 11 0c0 1.800-.8 3.300-2.200 4.500l-.3 3h-6z"/>',
  layers: '<path d="m12 4 8.500 4.500L12 13 3.500 8.500zM4 12.500l8 4.300 8-4.300M4 16.300l8 4.200 8-4.200"/>',
  expand: '<path d="M4.500 9V4.500H9M15 4.500h4.500V9M19.500 15v4.500H15M9 19.500H4.500V15"/>',
  shrink: '<path d="M9 4.500V9H4.500M19.500 9H15V4.500M15 19.500V15h4.500M4.500 15H9v4.500"/>',
  reset: '<path d="M5 12a7 7 0 1 0 2.200-5.100M5 4.500v4h4"/>',
  heart:
    '<path d="M12 19.500C5.500 15 3.500 11.800 3.500 8.900 3.500 6.300 5.500 4.500 7.800 4.500c1.700 0 3.300 1 4.200 2.700.9-1.700 2.500-2.700 4.200-2.700 2.300 0 4.300 1.800 4.300 4.400 0 2.900-2 6.100-8.500 10.600z"/>',
  pin: '<path d="M12 21c4.500-5 6.500-8.300 6.500-11.200A6.500 6.500 0 0 0 5.500 9.800C5.500 12.700 7.500 16 12 21z"/><circle cx="12" cy="9.700" r="2.300"/>',
  chat: '<path d="M4.500 5.500h15v10.500H11l-4.500 3.800V16h-2z"/>',
  cards: '<path d="M7.500 7.500h12v13h-12zM4.500 16.500v-13h12"/>',
  trophy:
    '<path d="M7.500 4.500h9v5c0 3-1.800 5-4.500 5s-4.500-2-4.500-5zM7.500 6H4.300c0 3 1.200 4.800 3.500 5.200M16.500 6h3.200c0 3-1.200 4.800-3.500 5.200M12 14.500v3M8.500 20h7"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
  ask: '<path d="M9.200 9.300c0-1.700 1.200-2.900 2.900-2.900s2.900 1.100 2.900 2.700c0 2.100-2.900 2.300-2.900 4.700M12.100 17.300v.01"/><circle cx="12" cy="12" r="9"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 3.500v2.300M12 18.200v2.300M3.500 12h2.300M18.200 12h2.300M6 6l1.600 1.600M16.400 16.400 18 18M18 6l-1.600 1.600M7.600 16.400 6 18"/>',
  eye: '<path d="M2.800 12c2.400-4.300 5.500-6.400 9.200-6.400s6.800 2.100 9.200 6.400c-2.400 4.300-5.500 6.400-9.200 6.400S5.200 16.300 2.800 12z"/><circle cx="12" cy="12" r="2.800"/>',
  cap: '<path d="M2.500 9.500 12 5l9.500 4.500L12 14zM6.500 11.500V16c1.500 1.500 3.300 2.200 5.500 2.200s4-.7 5.500-2.200v-4.500M20 10.500v5"/>',
  pulse: '<path d="M2.500 12.500h4l2-5.500 3.500 11 3-8 1.500 2.500h5"/>',
  copy: '<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>',
  bin: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7"/>',
  note: '<path d="M6 3.500h9l4 4v13H6zM9 11h7M9 14.500h7M9 7.500h3"/>',
  lungs:
    '<path d="M12 4v8M12 9.5c-1.500 0-2.300-1.500-3.800-1.500C5.500 8 3.500 13 3.500 16.800c0 2 1.200 3 2.800 2.700 2.200-.4 3.700-1.300 3.700-3.500v-4M12 9.500c1.500 0 2.300-1.500 3.800-1.500 2.700 0 4.700 5 4.700 8.800 0 2-1.200 3-2.800 2.700-2.200-.4-3.700-1.300-3.700-3.500v-4"/>',
  mic: '<path d="M12 3.300a2.900 2.900 0 0 0-2.900 2.900v5.100a2.900 2.900 0 0 0 5.800 0V6.200A2.900 2.900 0 0 0 12 3.300zM6.300 11a5.700 5.700 0 0 0 11.400 0M12 16.700v4M8.800 20.700h6.400"/>',
  micoff:
    '<path d="M9.100 9.300v2a2.900 2.900 0 0 0 4.500 2.400M14.900 10.200v-4a2.900 2.900 0 0 0-5.600-1.100M6.300 11a5.700 5.700 0 0 0 9.200 4.500M17.400 12.700c.2-.5.300-1.100.3-1.700M12 16.700v4M8.800 20.700h6.400M4 4l16 16"/>',
  cam: '<path d="M4.500 6h9.200c.8 0 1.500.700 1.500 1.500v9c0 .8-.7 1.500-1.500 1.500H4.500C3.700 18 3 17.300 3 16.500v-9C3 6.700 3.700 6 4.500 6zM15.200 11l5.800-3.500v9L15.200 13"/>',
  camoff:
    '<path d="M9.500 6h4.200c.8 0 1.500.7 1.500 1.500V11L21 7.500v9l-2.500-1.500M15.200 15.200v1.300c0 .8-.7 1.500-1.500 1.500H4.500C3.700 18 3 17.300 3 16.500v-9c0-.7.4-1.200 1-1.400M4 4l16 16"/>',
  call: '<path d="M6.300 4h2.600l1.600 4.100-2 1.600a12.500 12.500 0 0 0 5.800 5.800l1.600-2 4.100 1.600v2.600c0 1.300-1 2.300-2.300 2.200A15.900 15.900 0 0 1 4.100 6.300C4 5 5 4 6.300 4z"/>',
  hang: '<path d="M3 14.600c0-3.600 4-6.100 9-6.100s9 2.500 9 6.100v1.200c0 .8-.8 1.400-1.600 1.200l-3.200-.9c-.6-.2-1-.7-1-1.300v-1.900a11.400 11.400 0 0 0-6.400 0v1.900c0 .6-.4 1.100-1 1.300l-3.200.9c-.8.2-1.600-.4-1.600-1.200z"/>',
  screen: '<path d="M3.500 5h17v11h-17zM8.500 20h7M12 16v4M12 13.200V8.300M9.600 10.500 12 8.100l2.400 2.400"/>',
  more: '<g fill="currentColor" stroke="none"><circle cx="5.500" cy="12" r="1.900"/><circle cx="12" cy="12" r="1.900"/><circle cx="18.500" cy="12" r="1.900"/></g>',
  flip: '<path d="M4.500 11a7.600 7.600 0 0 1 13.200-4.300l1.800 2M19.500 4.500v4.200h-4.200M19.500 13a7.600 7.600 0 0 1-13.200 4.300l-1.800-2M4.500 19.500v-4.200h4.200"/>',
  pen: '<path d="m4.500 19.500 1-4.200L16.200 4.600a1.700 1.700 0 0 1 2.400 0l.8.8a1.700 1.700 0 0 1 0 2.400L8.700 18.500zM14.300 6.500l3.200 3.200"/>',
  point:
    '<circle cx="12" cy="12" r="3.600" fill="currentColor" stroke="none"/><path d="M12 3.300v3.200M12 17.500v3.200M3.300 12h3.200M17.500 12h3.200M5.900 5.900l2.200 2.200M15.900 15.900l2.200 2.200M18.100 5.900l-2.200 2.200M8.100 15.900l-2.200 2.200"/>',
  type: '<path d="M5 8V5h14v3M12 5v14M9.300 19h5.400"/>',
  rub: '<path d="m8.700 19.300-4.400-4.400a1.800 1.800 0 0 1 0-2.500l8.300-8.300a1.800 1.800 0 0 1 2.500 0l4.700 4.700a1.800 1.800 0 0 1 0 2.500l-8 8zM8.300 8.400l7.300 7.300M8.700 19.300H20"/>',
  undo: '<path d="M8.300 5.200 4.300 9.200l4 4M4.800 9.200H14a5.300 5.300 0 0 1 0 10.600H9"/>',
  photo: '<path d="M4 5h16v14H4zM4 16.200l4.600-4.600 4 4 2.400-2.400 5 5"/><circle cx="15.300" cy="9" r="1.500"/>',
  listen:
    '<path d="M4.300 15v-2.700a7.700 7.700 0 0 1 15.400 0V15M4.300 14.300h2c.6 0 1 .4 1 1v3.400c0 .6-.4 1-1 1h-.5c-.8 0-1.500-.7-1.500-1.500zM19.700 14.300h-2c-.6 0-1 .4-1 1v3.400c0 .6.4 1 1 1h.5c.8 0 1.500-.7 1.500-1.500z"/>',
  out: '<path d="M14 4.500H5v15h9M10 12h10.500M17 8.500l3.500 3.500-3.500 3.500"/>',
  wifi: '<path d="M3 9.500c5.500-4.700 12.500-4.700 18 0M6 13c3.700-3 8.300-3 12 0M9.200 16.300c1.800-1.400 3.800-1.400 5.600 0M12 19.500v.01"/>',
};
export const icon = (n, s = 22) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  e.setAttribute('viewBox', '0 0 24 24');
  e.setAttribute('width', s);
  e.setAttribute('height', s);
  e.setAttribute('class', 'ic');
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = I[n] || '';
  return e;
};
export const btn = (label, onclick, o = {}) =>
  h(
    'button.btn' + (o.kind ? '.' + o.kind : ''),
    { type: 'button', onclick, disabled: o.disabled, 'aria-label': o.aria, id: o.id },
    o.icon && icon(o.icon, o.size || 20),
    label && h('span', label),
  );
export const chip = (label, on, onclick, ic) =>
  h('button.chip', { type: 'button', 'aria-pressed': String(!!on), onclick }, ic && icon(ic, 18), label);
let toastT;
export function toast(msg, kind = '') {
  let t = $('#toast');
  if (!t) document.body.append((t = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' })));
  t.className = 'on ' + kind;
  t.replaceChildren(...[].concat(msg).map(m => (m instanceof Node ? m : document.createTextNode(m))));
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.className = ''), 3200);
}
const open = new Set();
export const closeSheets = () => [...open].forEach(f => f());
export function sheet(title, body, o = {}) {
  // bottom sheet on phones, dialog on wide screens
  const prev = document.activeElement,
    close = () => {
      if (!open.delete(close)) return;
      d.classList.remove('on');
      removeEventListener('keydown', esc);
      setTimeout(() => d.remove(), 200);
      o.onclose?.();
      prev?.focus?.({ preventScroll: true });
    },
    esc = e => {
      if (e.key === 'Escape' && [...open].at(-1) === close) close(); // only the one on top
    };
  const card = h(
    'div.sheet',
    { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('header', { role: 'presentation' }, h('h2', title), h('button.icon', { type: 'button', 'aria-label': 'Close', onclick: close }, icon('close'))),
    h('div.sheet-body', body),
  );
  const d = h(
    'div.veil' + (o.wide ? '.wide' : ''),
    {
      onclick: e => {
        if (e.target === d) close();
      },
    },
    card,
  );
  document.body.append(d);
  open.add(close);
  addEventListener('keydown', esc);
  requestAnimationFrame(() => {
    d.classList.add('on');
    (card.querySelector('[autofocus]') || card.querySelector('button')).focus({ preventScroll: true });
  });
  return { close, card };
}
export function ask(title, text, yes = 'Yes', no = 'Cancel') {
  return new Promise(r => {
    let v = false;
    const s = sheet(
      title,
      h(
        'div',
        h('p', text),
        h(
          'div.row.end',
          btn(no, () => s.close(), { kind: 'quiet' }),
          btn(
            yes,
            () => {
              v = true;
              s.close();
            },
            { kind: 'red' },
          ),
        ),
      ),
      { onclose: () => r(v) },
    );
  });
}
/* hand a file to the reader: on Claude through its own dialog, elsewhere as an ordinary download */
export async function download(name, data, type) {
  const b = data instanceof Blob ? data : new Blob([data], { type });
  if (!window.claude) {
    const a = h('a', { href: URL.createObjectURL(b), download: name });
    document.body.append(a);
    a.click();
    a.remove();
    return true;
  }
  const d = await window.claude.use('downloads').catch(() => null);
  try {
    if (!d) throw { code: 'unavailable' };
    await d.save({ filename: name, data: b });
    toast('Saved');
    return true;
  } catch (e) {
    if (e?.code !== 'declined') toast('Saving files is switched off here');
    return e?.code === 'declined';
  }
}
/* rich text for course prose: **bold**, *italic*, [[key term]]; everything else is escaped */
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const rich = s =>
  esc(s)
    .replace(/\[\[(.+?)\]\]/g, '<dfn>$1</dfn>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(“])\*(.+?)\*(?=[\s).,;:!?”]|$)/g, '$1<em>$2</em>');
export const P = s => {
  const p = h('p');
  p.innerHTML = rich(s);
  return p;
};
export const S = (s, tag = 'span') => {
  const p = h(tag);
  p.innerHTML = rich(s);
  return p;
};
export const plate = (n, alt = '', cls = '') =>
  h('img', { src: `plates/${n}.webp`, alt, loading: 'lazy', decoding: 'async', class: cls, width: '1040', height: '780' });
export const AV = [
  ['#e2483a', 'heart'],
  ['#5a66d6', 'eye'],
  ['#d79a16', 'flame'],
  ['#1f8f86', 'pulse'],
  ['#a24bb0', 'star'],
  ['#d4603a', 'bulb'],
  ['#3d7ec2', 'cap'],
  ['#6a8d2f', 'body'],
];
export const face = (p, s = 34) => {
  const [c, i] = AV[Math.abs(Math.trunc(+p?.a)) % AV.length || 0];
  return h('span.face', { style: { '--c': c, '--s': s + 'px' }, title: p?.n || '' }, icon(i, s * 0.58));
};
export function fmtTime(s) {
  s = Math.max(0, Math.round(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
export const reduced = () => document.documentElement.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

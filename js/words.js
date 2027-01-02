// Hard words explain themselves. Their meanings are in content/words.md, in one line each, and a tap in a lesson shows them.
import { h, clamp } from './ui.js';
let all = null;
const safe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* { list: [{ w, d, sec }], of: every form -> its entry, rx: finds the forms that may be marked in running text } */
export const words = () =>
  (all ||= fetch('content/words.md')
    .then(r => {
      if (!r.ok) throw new Error('The words are missing');
      return r.text();
    })
    .then(parse)
    .catch(e => {
      all = null; // so that the next try loads them again
      throw e;
    }));
export function parse(text) {
  const list = [],
    of = new Map(),
    open = [];
  let sec = '';
  for (const raw of text.split('\n')) {
    const t = raw.trim(),
      i = t.indexOf(' = ');
    if (t.startsWith('## ')) sec = t.slice(3);
    if (t.startsWith('#') || i < 0) continue;
    const forms = t
        .slice(0, i)
        .split('|')
        .map(x => x.trim()),
      bare = forms.map(x => x.replace(/^\[(.+)\]$/, '$1')),
      e = { w: bare[0], d: t.slice(i + 3), sec };
    list.push(e);
    bare.forEach((x, k) => {
      of.set(x.toLowerCase(), e);
      if (bare[k] === forms[k]) open.push(x);
    });
  }
  const rx = new RegExp(
    `(?<![\\w-])(${open
      .sort((a, b) => b.length - a.length)
      .map(safe)
      .join('|')})(?![\\w-])`,
    'i',
  );
  return { list, of, rx };
}
/* makes the words of a lesson tappable: those in [[brackets]], and the first other hard word of each paragraph. Each only once */
export async function mark(root) {
  const W = await words().catch(() => null);
  if (!W || !root) return;
  const told = new Set();
  for (const d of root.querySelectorAll('dfn')) {
    const e = W.of.get(d.textContent.toLowerCase());
    if (!e || d.querySelector('button')) continue;
    told.add(e);
    const b = word(d.textContent, e);
    b.classList.add('told');
    d.replaceChildren(b);
  }
  for (const p of [
    ...root.querySelectorAll('.step p,.step li,.box p,.box li,.deep p'),
    ...(root.matches?.('.msg') ? root.querySelectorAll('p,li') : []),
  ]) {
    if (p.closest('.q,.src,.kind')) continue;
    for (const n of [...p.childNodes]) {
      if (n.nodeType !== 3) continue;
      let m, e;
      for (const rx = new RegExp(W.rx.source, 'gi'); (m = rx.exec(n.data)) && told.has((e = W.of.get(m[1].toLowerCase()))););
      if (!m) continue;
      told.add(e);
      const w = n.splitText(m.index);
      w.splitText(m[1].length);
      w.replaceWith(word(m[1], e));
      break;
    }
  }
}
const word = (text, e) =>
  h('button.term', { type: 'button', 'aria-haspopup': 'true', onclick: ev => (ev.stopPropagation(), explain(ev.currentTarget, e)) }, text);
let note = null;
const shut = () => {
    note?.remove();
    note = null;
    removeEventListener('scroll', shut);
    removeEventListener('hashchange', shut);
    removeEventListener('keydown', esc27);
    document.removeEventListener('pointerdown', away, true);
  },
  esc27 = e => e.key === 'Escape' && shut(),
  away = e => note && !note.contains(e.target) && shut();
export function explain(at, e) {
  const again = note?.for === at;
  shut();
  if (again) return;
  const r = at.getBoundingClientRect(),
    w = Math.min(330, innerWidth - 24);
  note = h(
    'div.gloss',
    { role: 'status', style: { width: w + 'px', left: clamp(r.left + r.width / 2 - w / 2, 12, innerWidth - w - 12) + 'px' } },
    h('b', e.w[0].toUpperCase() + e.w.slice(1)),
    h('p', e.d),
  );
  note.for = at;
  document.body.append(note);
  const up = r.bottom + note.offsetHeight + 14 > innerHeight;
  note.style.top = (up ? r.top - note.offsetHeight - 8 : r.bottom + 8) + 'px';
  setTimeout(() => {
    if (!note) return;
    addEventListener('scroll', shut, { passive: true });
    addEventListener('hashchange', shut);
    addEventListener('keydown', esc27);
    document.addEventListener('pointerdown', away, true);
  }, 60);
}
/* the page with all of them */
export async function wordsPage() {
  const { list } = await words(),
    out = h('dl.words'),
    note2 = h('p.muted', { 'aria-live': 'polite' }),
    box = h('input', {
      type: 'search',
      id: 'find-word',
      autocomplete: 'off',
      placeholder: `Search ${list.length} words`,
      'aria-label': 'Search the words',
      oninput: () => draw(),
    });
  const draw = () => {
    const q = box.value.trim().toLowerCase(),
      hit = list.filter(x => !q || x.w.toLowerCase().includes(q) || x.d.toLowerCase().includes(q)).sort((a, b) => a.w.localeCompare(b.w));
    note2.textContent = q ? `${hit.length} ${hit.length === 1 ? 'word' : 'words'}` : '';
    out.replaceChildren(
      ...(hit.length
        ? hit.map(x => h('div', h('dt', x.w[0].toUpperCase() + x.w.slice(1)), h('dd', x.d)))
        : [h('p.muted', 'No such word here. Try a shorter one.')]),
    );
  };
  draw();
  return {
    title: 'Words',
    cls: 'paper',
    node: h(
      'div.pad.stack',
      { style: { 'max-width': '760px' } },
      h('a', { href: '#learn' }, 'Back to Learn'),
      h('h1', 'Words'),
      h('p.muted', 'The language of physiology in everyday words. In a lesson, tap any word with a dotted line.'),
      box,
      note2,
      out,
    ),
  };
}

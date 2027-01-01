// Search the whole course, and answer from it. The Search page uses this, and so does the tutor where Claude is not there.
import { h, icon, S as T } from './ui.js';
import { loadAll } from './content.js';
import { words } from './words.js';
import { LABS } from './labs/index.js';
import { GAMES } from './games/index.js';
import { atlas, want } from './explorer.js';
/* a passage that the lesson page should scroll to when it opens: { key: the lesson, b: its number among the blocks } */
export const goal = { key: null, b: -1 };
const US = [
  [/\bhem(?=[aoe])/g, 'haem'],
  [/\b(an|hypox|hyperglyc|hypoglyc|isch|leuk|ur|hyperkal|hypokal|hyponatr|bacter)emi/g, '$1aemi'],
  [/\besoph/g, 'oesoph'],
  [/\bedem/g, 'oedem'],
  [/\bestr(?=[oa])/g, 'oestr'],
  [/\bfiber/g, 'fibre'],
  [/\bliter/g, 'litre'],
  [/\bcolor/g, 'colour'],
  [/\bfeces/g, 'faeces'],
  [/\bdiarrhea/g, 'diarrhoea'],
  [/\bfetus/g, 'foetus'],
];
const flat = s => {
  s = String(s || '')
    .replace(/\[\[|\]\]|\*\*?/g, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'");
  for (const [a, b] of US) s = s.replace(a, b);
  return s.replace(/foetus/g, 'fetus').replace(/foetal/g, 'fetal');
};
const cut = s => flat(s).match(/[a-z0-9]+(?:['.-][a-z0-9]+)*/g) || [];
const ENDS = [/(ations?|ates?|ated|ating)$/, /(ions?|ings?)$/, /(?<!e)ed$/, /(es|ly)$/, /(?<![sui])s$/, /e$/];
const stem = w => {
  w = w.replace(/'s?$/, '');
  if (w.length > 4) for (const r of ENDS) if (r.test(w) && w.replace(r, '').length > 3) return w.replace(r, '');
  return w;
};
const STOP = new Set(
  'a an the and or but so if then than that this these those there here what why how when where which who whom whose is are was were be been being am do does did done have has had will would can could should may might must of in on at to for from by with without about into onto up down out over under as it its it’s my me mine i you your yours we us our they them their he she his her not no yes more most much many very just also too please tell explain describe define give show mean means meaning call called happen happens happening work works working use used using get gets make makes made like need needs want know understand lesson chapter simple simply short example word thing things body person people between difference different compare one two first next other another some any all each every'.split(
    ' ',
  ),
);
let made;
/* every passage of the course, with the words in it */
const course = () =>
  (made ||= loadAll()
    .then(all => {
      const list = [],
        seen = new Map();
      for (const M of all)
        for (const L of M.lessons) {
          const put = (b, n, head, text) => {
            const w = new Map();
            for (const x of cut(text)) w.set(stem(x), (w.get(stem(x)) || 0) + 1);
            const top = new Set(cut(head).map(stem));
            for (const x of new Set([...w.keys(), ...top])) seen.set(x, (seen.get(x) || 0) + 1);
            list.push({ M, L, b, n, head, text, w, top, H: ' ' + flat(head), X: ' ' + flat(head + ' ' + text) });
            for (const [x, k] of w) about.set(x, (about.get(x) || 0) + k);
          };
          const about = (L.about = new Map()); // every word of the lesson, and how often
          put(null, -1, L.title, [L.hook, M.title].join(' '));
          for (const x of cut([L.title, L.id, M.title].join(' ')).map(stem)) about.set(x, (about.get(x) || 0) + 6);
          L.blocks.forEach((b, n) => {
            if (b.t === 'q' || b.t === 'link') return;
            const rows = (b.rows || []).map(r => (Array.isArray(r) ? r.join(': ') : r));
            put(
              b,
              n,
              b.title || (b.t === 'recap' ? 'In short' : L.title),
              [...(b.text || []).flat(), ...(b.pairs || []).map(p => p.join(', ')), b.breaks, ...rows, ...(b.steps || []), b.end, b.shows]
                .filter(Boolean)
                .join(' '),
            );
          });
        }
      if (all.length < 14) made = null; // some files did not load: try them again next time
      return { list, seen, n: list.length };
    })
    .catch(e => {
      made = null;
      throw e;
    }));
/* a word that the course does not have, one or two letters away from one that it has */
function near(w, seen) {
  if (seen.has(w) || w.length < 5) return w;
  const max = w.length > 8 ? 2 : 1;
  let best = w,
    d = max + 1;
  for (const [x, n] of seen) {
    if (Math.abs(x.length - w.length) > max || x[0] !== w[0]) continue;
    const e = steps(w, x, d);
    if (e < d || (e === d && d <= max && n > seen.get(best))) [best, d] = [x, e];
  }
  return d <= max ? best : w;
}
function steps(a, b, max) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
    if (Math.min(...c) > max) return max + 1;
    p = c;
  }
  return p[b.length];
}
/* what the course says about a question: { word, part, from: [passages] }. here: the lesson that is open, which counts a little more */
export async function answer(q, here) {
  const [C, W, A] = await Promise.all([course(), words().catch(() => null), atlas().catch(() => null)]),
    s = ` ${cut(q).join(' ')} `,
    ws = [...new Set(cut(q).filter(w => !STOP.has(w) && (w.length > 1 || /\d/.test(w))))].map(w => near(stem(w), C.seen));
  let word = null,
    part = null,
    len = 0;
  if (W) for (const [f, e] of W.of) if (f.length > len && s.includes(` ${cut(f).join(' ')} `)) [word, len] = [e, f.length];
  if (A) {
    len = 0;
    for (const e of A.index()) {
      const n = cut(e.low)
        .join(' ')
        .replace(/^(left|right) /, '');
      if (n.length > Math.max(3, len) && s.includes(` ${n} `)) [part, len] = [e, n.length];
    }
    if (part) part = { ...part, ...A.describe(part.part, part.label) };
  }
  const typed = new Set(cut(q).map(stem)),
    sure = w => (typed.has(w) ? 1 : 0.6), // a corrected word counts a little less
    gain = w => Math.log(1 + C.n / (C.seen.get(w) || 3)),
    all = ws.reduce((a, w) => a + gain(w), 0),
    number = /\b(normal|how (much|many|fast|long|big)|value|range|number)\b/i.test(q),
    fit = L => ws.reduce((a, w) => a + gain(w) * sure(w) * Math.sqrt(L.about.get(w) || 0), 0),
    most = Math.max(0.01, ...C.list.filter(p => !p.b).map(p => fit(p.L)));
  const from = ws.length
    ? C.list
        .filter(p => p.b)
        .map(p => {
          let v = 0,
            got = 0;
          for (const w of ws) {
            const inHead = p.top.has(w),
              n = p.w.get(w) || 0;
            if (!inHead && !n) continue;
            got += gain(w) * sure(w);
            v += gain(w) * sure(w) * (Math.min(1.8, Math.sqrt(n)) + (inHead ? 1.2 : 0));
          }
          const kind = { step: 1.15, recap: 0.6, key: number ? 1.5 : 0.75, example: number ? 1 : 0.7, mistake: 0.85 }[p.b.t] || 1;
          return {
            p,
            got: got / all,
            v: ((v * (got / all)) / (1 + p.text.length / 2600)) * kind * (0.35 + fit(p.L) / most) * (p.L.key === here?.key ? 1.35 : 1),
          };
        })
        .filter(x => x.got > 0.42)
        .sort((a, b) => b.v - a.v)
        .slice(0, 2)
        .filter((x, i, l) => !i || x.v > l[0].v * 0.62)
        .map(x => ({ ...x.p, best: lines(x.p.b, ws) }))
    : [];
  /* the lesson that is named after it, when its own words for it are different */
  const named = C.list.find(
    p =>
      !p.b &&
      ws.some(
        w =>
          gain(w) > 1.5 &&
          cut(p.L.title + ' ' + p.L.id)
            .map(stem)
            .includes(w),
      ) &&
      fit(p.L) > most * 0.8,
  );
  if (named && !from.some(p => p.L === named.L && p.b.t !== 'recap')) {
    const p = C.list.find(p => p.L === named.L && p.b?.t === 'step');
    if (p) from.splice(0, 2, { ...p, best: lines(p.b, ws) });
  }
  return { word, part, from };
}
/* the lines of a passage that say most about these words: one or two paragraphs, or the list around them */
function lines(b, ws) {
  const l = [
      ...(b.text || []).flatMap(x => (Array.isArray(x) ? x.map(y => '- ' + y) : x)),
      ...(b.pairs || []).map(p => '- ' + p.join(': ')),
      ...(b.rows || []).map(r => '- ' + (Array.isArray(r) ? r.join(': ') : r)),
      ...(b.steps || []),
      b.end,
      b.shows,
    ].filter(Boolean),
    has = l.map(x => {
      const w = new Set(cut(x).map(stem));
      return ws.filter(y => w.has(y)).length;
    });
  let i = has.indexOf(Math.max(...has));
  const out = [l[i]];
  while (out.join(' ').length < 330 && ++i < l.length) out.push(l[i]);
  return out;
}
const snippet = (p, ws) => {
  const t = p.text.replace(/\[\[|\]\]|\*\*?/g, ''),
    f = flat(t),
    at = Math.max(0, Math.min(...ws.map(w => f.indexOf(w)).filter(i => i >= 0), t.length)),
    from = at === t.length || at < 50 ? 0 : t.lastIndexOf(' ', at - 40) + 1;
  return (from ? '… ' : '') + t.slice(from, from + 130).replace(/\s\S*$/, '') + ' …';
};
/* everything that matches what has been typed so far */
export async function search(q) {
  const C = await course(),
    ws = cut(q);
  if (!ws.length) return null;
  const hit = (x, w) => x.includes(' ' + w) || (w.length > 3 && x.includes(w)),
    score = (x, w, v) => (x.includes(` ${w} `) ? v : x.includes(' ' + w) ? v * 0.8 : w.length > 3 && x.includes(w) ? v * 0.4 : 0),
    by = new Map(),
    look = ws => {
      for (const p of C.list) {
        if (!ws.every(w => hit(p.X, w))) continue;
        const v = ws.reduce((a, w) => a + score(p.H + ' ', w, p.b ? 3 : 7) + score(p.X + ' ', w, 1), 0),
          was = by.get(p.L.key);
        if (!was || v > was.v) by.set(p.L.key, { v, p });
      }
    };
  look(ws);
  const use = ws.filter(w => !STOP.has(w));
  if (!by.size && use.length) look(use.map(w => near(stem(w), C.seen))); // a spelling mistake
  if (!by.size) for (const p of (await answer(q)).from) if (!by.has(p.L.key)) by.set(p.L.key, { v: 1, p }); // a whole question
  return [...by.values()].sort((a, b) => b.v - a.v).map(x => ({ ...x.p, line: snippet(x.p, use) }));
}
const KIND = {
  story: 'True story',
  example: 'Worked example',
  clinic: 'In the clinic',
  mistake: 'Easy to get wrong',
  analogy: 'Comparison',
  key: 'Key numbers',
  deeper: 'Go deeper',
  recap: 'In short',
};
let last = '';
export async function findPage() {
  const out = h('div.stack', { style: { gap: '26px' } }),
    note = h('p.muted', { 'aria-live': 'polite' }),
    box = h('input', {
      type: 'search',
      id: 'find-all',
      enterkeyhint: 'search',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      value: last,
      placeholder: 'Lessons, words, body parts, labs…',
      'aria-label': 'Search everything',
      oninput: () => {
        clearTimeout(list.t);
        list.t = setTimeout(list, 120);
      },
    });
  const group = (t, l) => l.length > 0 && h('section.stack', { style: { gap: '8px' } }, h('h2', t), h('div.hitlist', l)),
    row = (href, ic, a, b, c, onclick) => h('a', { href, onclick }, icon(ic, 24), h('span', h('b', a), b && T(b), c && h('small', c)));
  let my = 0;
  async function list() {
    const q = (last = box.value).trim(),
      tok = ++my;
    if (q.length < 2) {
      note.textContent = 'Type two letters or more. Or try one of these.';
      out.replaceChildren(
        h(
          'div.row',
          ['blood pressure', 'action potential', 'oxygen curve', 'fever', 'insulin', 'vagus nerve', 'ECG', 'why do I sweat'].map(t =>
            h('button.chip.plain', { type: 'button', onclick: () => ((box.value = t), list()) }, t),
          ),
        ),
      );
      return;
    }
    const f = cut(q).join(' '),
      all = cut(q),
      [L, W, A] = await Promise.all([search(q), words().catch(() => null), atlas().catch(() => null)]);
    if (tok !== my || !out.isConnected) return;
    const fits = (...x) => all.every(w => (' ' + flat(x.join(' '))).includes(' ' + w)),
      W2 = W ? W.list.filter(e => fits(e.w)).sort((a, b) => (flat(b.w) === f) - (flat(a.w) === f) || a.w.length - b.w.length) : [],
      parts = A ? A.search(q, 6) : [],
      labs = Object.entries(LABS).filter(([, l]) => fits(l.title, l.sub)),
      games = Object.entries(GAMES).filter(([, g]) => fits(g.title, g.goal, g.skill)),
      n = (L?.length || 0) + W2.length + parts.length + labs.length + games.length;
    note.textContent = n ? '' : 'Nothing found. Check the spelling, or try one shorter word.';
    out.replaceChildren(
      ...[
        group(
          'Words',
          W2.slice(0, 3).map(e => h('div.meaning', h('b', e.w[0].toUpperCase() + e.w.slice(1)), h('p', e.d))),
        ),
        group(
          'In the lessons',
          (L || [])
            .slice(0, 12)
            .map(p =>
              row(
                `#l-${p.M.id}-${p.L.id}`,
                { story: 'note', example: 'pen' }[p.b?.t] || 'learn',
                p.L.title,
                p.line,
                [p.M.title, KIND[p.b?.t] || (p.b && p.head !== p.L.title && p.head)].filter(Boolean).join(', '),
                () => Object.assign(goal, { key: p.L.key, b: p.n }),
              ),
            ),
        ),
        group(
          'On the 3D body',
          parts.map(e => row('#body', 'body', e.label, A.describe(e.part, e.label).text, null, () => (want.e = e))),
        ),
        group('Labs and games', [
          ...labs.map(([id, l]) => row('#lab-' + id, 'labs', l.title, l.sub)),
          ...games.map(([id, g]) => row('#g-' + id, 'play', g.title, g.goal)),
        ]),
      ].filter(Boolean),
    );
  }
  return {
    title: 'Search',
    cls: 'paper',
    node: h('div.pad.stack', { style: { 'max-width': '760px' } }, h('h1', 'Search'), box, note, out),
    mounted() {
      list();
      if (!last) box.focus({ preventScroll: true });
    },
  };
}

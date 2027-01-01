// Courses are plain text files in content/. This file turns them into lessons, steps, questions and flashcards.
export const MODULES = [
  ['cells', 'Cells and balance', 'How 37 trillion cells keep one steady body', 'cell', 'Foundations'],
  ['nerve', 'Nerve', 'Electricity made of salt water', 'neuron', 'Foundations'],
  ['muscle', 'Muscle', 'Proteins that pull', 'muscle', 'Foundations'],
  ['brain', 'Brain and reflexes', 'From a knee jerk to a memory', 'brain-medial', 'Control'],
  ['senses', 'The senses', 'Turning the world into signals', 'eye', 'Control'],
  ['hormones', 'Hormones', 'Messages posted into the blood', 'pituitary', 'Control'],
  ['blood', 'Blood and immunity', 'A liquid organ that carries and defends', 'blood', 'Transport'],
  ['heart', 'The heart', 'Two pumps, one beat', 'heart-open', 'Transport'],
  ['vessels', 'Circulation', 'Pressure, flow and the pipes between', 'circulation', 'Transport'],
  ['lungs', 'Breathing', 'Moving air, trading gases', 'lungs', 'Transport'],
  ['kidney', 'The kidneys', '180 litres filtered, 1.5 litres lost', 'nephron', 'Supply'],
  ['gut', 'Digestion', 'Nine metres of tunnel', 'stomach', 'Supply'],
  ['life', 'Reproduction', 'How one cell becomes someone', 'ovum', 'Supply'],
  ['whole', 'The whole body at work', 'Heat, height, exercise and emergencies', 'hero', 'Supply'],
].map(([id, title, sub, plate, line], i) => ({ id, title, sub, plate, line, n: i + 1 }));
export const mod = id => MODULES.find(m => m.id === id);
const cache = new Map();
/* a link to something this course does not have */
export const missing = what => Object.assign(new Error('There is no ' + what), { missing: true });
export async function loadModule(id) {
  if (!mod(id)) throw missing('module ' + id);
  if (!cache.has(id)) {
    const p = fetch(`content/${id}.md`)
      .then(r => {
        if (!r.ok) throw new Error('Lesson file missing');
        return r.text();
      })
      .then(t => parse(t, id));
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return cache.get(id);
}
export const loadAll = () => Promise.all(MODULES.map(m => loadModule(m.id).catch(() => null))).then(a => a.filter(Boolean));
const words = s => s.trim().split(/\s+/).filter(Boolean);
/* a line that says what the 3D view shows, such as: heart:home | focus aorta | live beat=60 */
export const state3d = ({ view, labels, live, ...r }) => ({ ...r, view, labels: labels || [], live: live || undefined });
export function step(line, model) {
  const o = { model };
  line
    .split('|')
    .map(s => s.trim())
    .forEach((s, i) => {
      if (!i) {
        const m = s.match(/^([\w-]+):(.*)$/);
        if (m) {
          o.model = m[1];
          s = m[2];
        }
        o.view = s.trim() || 'home';
        return;
      }
      const [k, ...r] = words(s),
        rest = r.join(' ');
      if (k === 'live') {
        o.live = {};
        for (const kv of r) {
          const [a, b] = kv.split('=');
          o.live[a] = b === undefined ? 1 : isNaN(+b) ? b : +b;
        }
      } else if (k === 'tint') {
        o.tint = {};
        for (const kv of r) {
          const [a, b] = kv.split('=');
          o.tint[a] = b;
        }
      } else if (k === 'piece') {
        const [part, names] = rest.split(':'); // piece muscles:soleus+gastrocnemius
        o.piece = { part, like: names.split('+').map(w => w.trim().toLowerCase()) };
      } else if (k === 'side') o.side = rest;
      else if (k === 'zoom') o.zoom = +rest;
      else if (k === 'nodim') o.dim = false;
      else o[k] = r;
    });
  return o;
}
export function parse(text, id) {
  const M = { id, lessons: [], outcomes: [], quiz: [], ...mod(id) };
  let L = null,
    B = null;
  const push = b => {
    B = b;
    (L ? L.blocks : []).push(b);
    return b;
  };
  for (const raw of text.split('\n')) {
    const s = raw.trimEnd(),
      t = s.trim();
    if (!t) {
      if (B?.text?.length) B.gap = true;
      continue;
    }
    if (t.startsWith('== ')) {
      const [lid, title, min, model] = t
        .slice(3)
        .split('|')
        .map(x => x.trim());
      L = { id: lid, key: `${id}/${lid}`, mod: id, title, min: +min || 8, model, hook: '', blocks: [], recap: [], qs: [] };
      M.lessons.push(L);
      B = null;
      continue;
    }
    if (!L) {
      if (t.startsWith('- ')) M.outcomes.push(t.slice(2));
      continue;
    }
    if (t.startsWith('> ')) {
      L.hook = t.slice(2);
      continue;
    }
    if (/^@ /.test(t) || t === '@') {
      push({ t: 'step', s: step(t.slice(1).trim(), L.model), title: '', text: [] });
      continue;
    }
    if (t.startsWith('## ')) {
      if (B?.t === 'step' && !B.title) B.title = t.slice(3);
      else push({ t: 'step', s: null, title: t.slice(3), text: [] });
      continue;
    }
    if (t.startsWith('~ ')) {
      push({ t: 'analogy', title: t.slice(2), text: [], pairs: [], breaks: '' });
      continue;
    }
    if (t.startsWith('* ')) {
      push({ t: 'key', title: t.slice(2), rows: [] });
      continue;
    }
    if (t.startsWith('+ ')) {
      push({ t: 'clinic', title: t.slice(2), text: [] });
      continue;
    }
    if (t.startsWith('x ')) {
      push({ t: 'mistake', title: t.slice(2), text: [] });
      continue;
    }
    if (t.startsWith('^ ')) {
      push({ t: 'deeper', title: t.slice(2), text: [] });
      continue;
    }
    if (t.startsWith('& ')) {
      const [title, when] = t
        .slice(2)
        .split('|')
        .map(x => x.trim());
      push({ t: 'story', title, when: when || '', text: [], shows: '', src: [] });
      continue;
    }
    if (t.startsWith('# ')) {
      push({ t: 'example', title: t.slice(2), text: [], steps: [], end: '' });
      continue;
    }
    if (t.startsWith('$ ')) {
      const [k, tid, ...r] = words(t.slice(2));
      push({ t: 'link', kind: k, id: tid, text: [r.join(' ')] });
      continue;
    }
    if (t.startsWith('% ')) {
      push({ t: 'recap', text: [], rows: [] });
      continue;
    }
    if (t.startsWith('?')) {
      const m = t.match(/^\?(tap|order|num|tf)?\s*(.*)$/),
        kind = m[1] || 'choice',
        a = m[2].split('|').map(x => x.trim());
      const q = push({ t: 'q', kind, key: `${L.key}/${L.qs.length + 1}`, mod: id, lesson: L.key, why: '' });
      if (kind === 'tap') {
        const s = step(a.slice(2).join(' | ') || 'home', L.model); // what to show while the reader looks for the part
        Object.assign(q, { part: a[0].split(' '), q: a[1], s, model: s.model });
      } else if (kind === 'num') Object.assign(q, { q: a[0], ans: +a[1], tol: +a[2] || 0, unit: a[3] || '' });
      else if (kind === 'tf') Object.assign(q, { q: a[0], ans: a[1] === 'true' });
      else if (kind === 'order') Object.assign(q, { q: a[0], items: [] });
      else Object.assign(q, { q: a.join('|'), opts: [], right: '' });
      L.qs.push(q);
      continue;
    }
    if (B?.t === 'q') {
      if (t.startsWith('= ')) {
        B.right = t.slice(2);
        B.opts.push(t.slice(2));
      } else if (t.startsWith('- ')) B.opts.push(t.slice(2));
      else if (/^\d+\. /.test(t)) B.items.push(t.replace(/^\d+\. /, ''));
      else if (t.startsWith(': ')) B.why = t.slice(2);
      continue;
    }
    if (B?.t === 'analogy') {
      if (t.startsWith('- ')) {
        const [a, b] = t.slice(2).split(' = ');
        B.pairs.push([a, b]);
      } else if (t.startsWith('! ')) B.breaks = t.slice(2);
      else para(B, t);
      continue;
    }
    if (B?.t === 'story') {
      if (t.startsWith('! ')) B.shows = t.slice(2);
      else if (t.startsWith(': ')) {
        const [name, url] = t
          .slice(2)
          .split(' | ')
          .map(x => x.trim());
        B.src.push([name, /^https:\/\//.test(url) ? url : '']);
      } else B.text.push(t); // here every line is a paragraph
      continue;
    }
    if (B?.t === 'example') {
      if (/^\d+\. /.test(t)) B.steps.push(t.replace(/^\d+\. /, ''));
      else if (t.startsWith('= ')) B.end = t.slice(2);
      else B.text.push(t);
      continue;
    }
    if (B?.t === 'key') {
      const i = t.indexOf(': ');
      if (t.startsWith('- ')) B.rows.push([t.slice(2, i), t.slice(i + 2)]);
      continue;
    }
    if (B?.t === 'recap') {
      if (t.startsWith('- ')) {
        B.rows.push(t.slice(2));
        L.recap.push(t.slice(2));
      }
      continue;
    }
    if (B) para(B, t);
  }
  M.min = M.lessons.reduce((a, l) => a + l.min, 0);
  M.qs = M.lessons.flatMap(l => l.qs);
  return M;
}
function para(B, t) {
  if (t.startsWith('- ')) {
    const last = B.text.at(-1);
    if (Array.isArray(last)) last.push(t.slice(2));
    else B.text.push([t.slice(2)]);
    B.gap = false;
  } else if (!B.text.length || B.gap || Array.isArray(B.text.at(-1))) {
    B.text.push(t);
    B.gap = false;
  } else B.text[B.text.length - 1] += ' ' + t;
}
export async function findLesson(key) {
  const [m, l] = key.split('/'),
    M = await loadModule(m);
  return { M, L: M.lessons.find(x => x.id === l) };
}
export async function findQ(key) {
  const { L } = await findLesson(key);
  return L?.qs.find(q => q.key === key);
}
/* questions for live games: only the kinds that work as four buttons */
export async function quizPool(mods) {
  const all = mods?.length ? await Promise.all(mods.map(loadModule)) : await loadAll();
  return all.flatMap(m =>
    m.qs
      .filter(q => q.kind === 'choice' && q.opts.length >= 3)
      .map(q => ({ key: q.key, mod: m.id, q: q.q, right: q.right, opts: q.opts, why: q.why })),
  );
}
export const plainText = L =>
  [
    L.title,
    L.hook,
    ...L.blocks.flatMap(b =>
      b.t === 'q'
        ? []
        : [
            b.title,
            ...(b.text || []).flat(),
            ...(b.pairs || []).map(p => p.join(' is like ')),
            b.breaks,
            ...(b.rows || []).map(r => (Array.isArray(r) ? r.join(': ') : r)),
            ...(b.steps || []),
            b.end,
            b.shows,
          ],
    ),
  ]
    .filter(Boolean)
    .join('\n');

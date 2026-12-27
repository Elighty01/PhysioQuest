// What Happens Next? Two chains of cause and effect, five links each. The 3D model shows where it happens.
import { h, icon, btn, rng, shuffle, clamp } from '../ui.js';
import { hud, frame, theatre } from './kit.js';
import { step } from '../content.js';
import * as snd from '../sound.js';

export const calm = true; // no countdown when you play alone: reading comes first
let file;
export const chains = () =>
  (file ||= fetch('content/chains.md')
    .then(r => (r.ok ? r.text() : Promise.reject(new Error('Chains missing'))))
    .then(parse)
    .catch(e => {
      file = null;
      throw e;
    }));
export function parse(text) {
  const all = [],
    word = {};
  let C = null,
    L = null,
    view = null;
  for (const raw of text.split('\n')) {
    const t = raw.trim();
    if (!t || t.startsWith('#')) continue;
    if (t[0] === '$') {
      const i = t.indexOf('=');
      word[t.slice(1, i).trim()] = t.slice(i + 1).trim();
    } else if (t.startsWith('== ')) {
      const [id, title, mod] = t
        .slice(3)
        .split('|')
        .map(x => x.trim());
      all.push((C = { id, title, mod, links: [], end: '' }));
      L = view = null;
    } else if (t[0] === '@') {
      const v = t.slice(1).trim();
      view = v.startsWith('art ')
        ? { art: v.slice(4).trim() }
        : step(
            v.replace(/\$(\w+)/g, (_, k) => word[k]),
            'body',
          );
    } else {
      const s = t.slice(1).trim();
      if (t[0] === '>') C.start = { text: s, view };
      else if (t[0] === '+') C.links.push((L = { text: s, no: [], why: '', view }));
      else if (t[0] === '-') L.no.push(s);
      else if (t[0] === ':') L.why = s;
      else if (t[0] === '=') C.end = s;
    }
  }
  return all;
}
export async function prepare(seed) {
  const l = shuffle(await chains(), rng('chain' + seed));
  return [l[0].id, l.find(c => c.mod !== l[0].mod).id];
}
export function start(ctx) {
  const R = rng('cards' + ctx.seed),
    H = hud({ sc: 'points', n: 'of 10' }),
    box = h('div.scene'),
    panel = h('div.side', { 'aria-live': 'polite' }),
    T = theatre(box, { tagTop: ctx.top + 6 });
  ctx.hud.prepend(H);
  ctx.root.classList.add('split');
  ctx.root.append(box, panel);
  let C = [],
    c = 0,
    i = 0,
    score = 0,
    t = 0,
    tries = 0,
    open = false,
    over = false,
    first = 0;
  const say = () => {
    H.set({ sc: score, n: c * 5 + Math.min(5, i + 1) });
    ctx.tick(score, { p: c * 5 + i }, true);
  };
  /* what has happened so far */
  const past = (n, all) => {
      const l = [C[c].start, ...C[c].links.slice(0, n)];
      return h('ol.links' + (all ? '.all' : ''), l.map((x, k) => h('li', { style: { '--k': k } }, x.text)).slice(all ? 0 : -2));
    },
    top = e => {
      panel.replaceChildren(...e.flat(5).filter(Boolean));
      panel.scrollTop = 0;
    };
  const askNext = () => {
    const L = C[c].links[i],
      cards = shuffle([L.text, ...L.no], R).map(x => h('button.card', { type: 'button', onclick: e => pick(x, e.currentTarget, L) }, x));
    tries = 0;
    t = 0;
    open = true;
    if (i === 0) T.show(C[c].start.view);
    top([
      h('p.what', C[c].title),
      past(i),
      h('h2', 'What happens next?'),
      ctx.first && c === 0 && i === 0 && h('p.muted', 'One of these cards follows. The other two do not.'),
      h('div.cards', cards),
      h('div.why2'),
    ]);
    ctx.probe?.(L.text);
    say();
  };
  const pick = (x, b, L) => {
    if (!open || over || !ctx.go()) return;
    if (x !== L.text) {
      tries++;
      b.disabled = true;
      b.classList.add('no');
      b.append(icon('close', 22));
      snd.bad();
      snd.buzz(40);
      if (tries === 1) ctx.miss(L.text, L.why, C[c].mod);
      if (tries < 2) return;
      b = [...panel.querySelectorAll('.card')].find(e => !e.disabled);
    }
    open = false;
    const p = tries === 0 ? Math.round(100 - 30 * clamp((t - 11) / 24, 0, 1)) : tries === 1 ? 40 : 0;
    score += p;
    if (!tries) first++;
    if (tries < 2) snd.good();
    b.classList.add('ok');
    b.append(icon('check', 22));
    panel.querySelectorAll('.card').forEach(e => (e.disabled = true));
    if (L.view !== (i ? C[c].links[i - 1].view : C[c].start.view)) T.show(L.view);
    const last = i + 1 >= 5,
      go = btn(last ? 'See the whole chain' : 'Next', () => (i++, last ? wrap() : askNext()), { kind: 'red', icon: 'next' });
    panel.querySelector('.why2').replaceChildren(h('b', p ? `+${p}` : 'This one'), h('p', L.why), go);
    go.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    go.focus({ preventScroll: true });
    say();
  };
  const wrap = () => {
    i = 5;
    say();
    const more = c + 1 < C.length;
    if (more) T.ahead(C[c + 1].start.view.model);
    top([
      h('p.what', C[c].title),
      past(5, true),
      h('p.end2', C[c].end),
      btn(
        more ? 'The next chain' : 'See the result',
        () => {
          if (more) {
            c++;
            i = 0;
            askNext();
          } else finish();
        },
        { kind: 'red', icon: 'next' },
      ),
    ]);
    snd.win();
    panel.querySelector('.btn').focus({ preventScroll: true });
  };
  const finish = () => {
    if (over) return;
    over = true;
    ctx.finish({
      score,
      lines: [
        `${first} of 10 links right at the first try.`,
        first > 7 ? 'You think like a physiologist: always ask what comes next.' : 'Read a chain backwards too: what must have happened before?',
      ],
    });
  };
  chains().then(
    all => {
      if (over) return;
      const k = ctx.data.keys || [];
      C = k.map(id => all.find(x => x.id === id)).filter(Boolean);
      if (C.length) askNext();
    },
    () => !over && top([h('h2', 'The cards did not load'), h('p', 'Check your connection, then start again.')]),
  );
  const stop = frame(dt => {
    if (open && ctx.go()) t += dt;
  });
  return () => {
    over = true;
    stop();
    T.off();
    ctx.root.classList.remove('split');
    [box, panel, H].forEach(e => e.remove());
  };
}

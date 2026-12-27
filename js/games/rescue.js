// Save the Patient. Five patients: first say what is wrong inside, then choose what helps. The monitor answers.
// In a room everybody goes from patient to patient together, and the clues are shared out, so people have to talk.
import { h, icon, btn, rng, shuffle, clamp } from '../ui.js';
import { hud, frame, theatre } from './kit.js';
import { step } from '../content.js';
import { ecg } from '../physio.js';
import { stage } from '../stage.js';
import { S, save } from '../store.js';
import * as snd from '../sound.js';

export const calm = true;
const N = 5,
  ASK = [80, 0, 45], // seconds for a question when others are waiting
  READ = 16;
let file;
export const patients = () =>
  (file ||= fetch('content/patients.md')
    .then(r => (r.ok ? r.text() : Promise.reject(new Error('Patients missing'))))
    .then(parse)
    .catch(e => {
      file = null;
      throw e;
    }));
const vitals = t =>
  Object.fromEntries(
    t
      .split(/\s+/)
      .map(x => x.split('='))
      .map(([k, v]) => [k, k === 'bp' ? v.split('/').map(Number) : k === 'ecg' ? v : +v]),
  );
export function parse(text) {
  const all = [],
    word = {};
  let P = null,
    q = null;
  for (const raw of text.split('\n')) {
    const t = raw.trim();
    if (!t || (t[0] === '#' && !P)) continue;
    const s = t.slice(1).trim();
    if (t[0] === '$') word[s.split('=')[0].trim()] = s.slice(s.indexOf('=') + 1).trim();
    else if (t.startsWith('== ')) {
      const [id, who, mod] = t
        .slice(3)
        .split('|')
        .map(x => x.trim());
      all.push((P = { id, who, mod, clues: [], q: [] }));
    } else if (t[0] === '@')
      P.view = step(
        s.replace(/\$(\w+)/g, (_, k) => word[k]),
        'body',
      );
    else if (t[0] === '>') P.story = s;
    else if (t[0] === '#') P.v = vitals(s);
    else if (t[0] === '%') P.after = vitals(s);
    else if (t[0] === '*') P.clues.push(s.split('|').map(x => x.trim()));
    else if (t[0] === '?' || t[0] === '!') P.q.push((q = { no: [] }));
    else if (t[0] === '+') q.yes = s;
    else if (t[0] === '-') q.no.push(s);
    else if (t[0] === ':') q.why = s;
  }
  return all;
}
export async function prepare(seed) {
  const l = shuffle(await patients(), rng('ward' + seed)),
    o = [];
  for (const p of l) if (o.length < N && o.filter(x => x.mod === p.mod).length < 2) o.push(p);
  return o.map(p => p.id);
}
const RANGE = { hr: [55, 105], bp: [95, 145], rr: [10, 22], sat: [94, 101], temp: [35.9, 38], glu: [3.9, 9] },
  NAME = { hr: 'pulse', bp: 'pressure', rr: 'breaths', sat: 'oxygen', temp: 'heat', glu: 'sugar' };
export function start(ctx) {
  const R = rng('beds' + ctx.seed),
    room = ctx.room,
    pace = ctx.pace,
    H = hud({ sc: 'points', n: `of ${N}` }),
    box = h('div.scene.low'),
    panel = h('div.side', { 'aria-live': 'polite' }),
    T = theatre(box, { tagTop: ctx.top + 6, tagBottom: 130 }),
    line = h('canvas'),
    num = {},
    mon = h(
      'div.monitor',
      line,
      h(
        'div',
        Object.keys(NAME).map(k => h('span', (num[k] = h('b', '–')), h('small', NAME[k]))),
      ),
    );
  ctx.hud.prepend(H);
  ctx.root.classList.add('split');
  box.append(mon);
  ctx.root.append(box, panel);
  if (T.ok) stage.pan(0, -0.1);
  let list = [],
    c = -1,
    ph = -1, // 0 what is wrong, 1 the answer, 2 what helps, 3 the answer
    score = 0,
    t = 0,
    tries = 0,
    closed = true, // no more answers to this question
    over = false,
    saved = 0,
    here = 0, // points for this patient
    V = null, // what the monitor shows
    want = null,
    tone = '',
    apart = pace.alone(); // nobody to share the clues with
  const P = () => list[c],
    key = (x = ph) => `${ctx.rid}.${c}.${x}`,
    say = () => {
      H.set({ sc: score, n: Math.min(N, c + 1) });
      ctx.tick(score, { p: c * 2 + (ph >> 1) }, true);
    };
  /* who holds which clue: with three or more people nobody has them all */
  const holders = j => {
      const l = pace.here();
      return l.length < 2 ? null : l.filter((_, i) => i % Math.min(3, l.length) === j % Math.min(3, l.length));
    },
    drawClues = () => {
      const ul = panel.querySelector('.clues');
      if (!ul) return;
      const sharers = new Set((room?.list() || []).filter(p => p.p.cl === `${ctx.rid}.${c}`).map(p => p.id)),
        mine = [];
      ul.replaceChildren(
        ...P().clues.map(([k, x], j) => {
          const w = holders(j),
            me = !w || w.some(p => p.me),
            told = w?.find(p => sharers.has(p.id));
          if (w && me) mine.push(j);
          return h(
            'li' + (me || told ? '' : '.dark'),
            h('b', k),
            h('span', me ? x : told ? `${x} (from ${told.p.n || 'a friend'})` : `${w[0].p.n || 'Someone'} sees this. Ask!`),
          );
        }),
      );
      const b = panel.querySelector('.tellall');
      if (b) b.hidden = !mine.length || sharers.has(room.id);
    };
  const top = e => {
      panel.replaceChildren(...e.flat(5).filter(Boolean));
      panel.scrollTop = 0;
    },
    head = () => [h('p.what', `Patient ${c + 1} of ${N}: ${P().who}`), h('p.story', P().story)];
  const question = () => {
    const q = P().q[ph >> 1];
    tries = 0;
    t = 0;
    closed = false;
    const cards = shuffle([q.yes, ...q.no], R).map(x => h('button.card', { type: 'button', onclick: e => pick(x, e.currentTarget, q) }, x));
    top([
      head(),
      ph === 0
        ? [h('ul.clues'), room && btn('Tell the others what I see', () => room.set({ cl: `${ctx.rid}.${c}` }), { icon: 'chat' })]
        : h('p.found', icon('check', 20), h('span', P().q[0].yes)),
      h('h2', ph ? 'What helps most right now?' : 'What is wrong inside?'),
      h('div.cards', cards),
      h('div.why2'),
    ]);
    panel.querySelector('.clues + .btn')?.classList.add('tellall');
    if (ph === 0) drawClues();
    ctx.probe?.(q.yes);
    say();
  };
  const pick = (x, b, q) => {
    if (closed || over || !ctx.go()) return;
    if (x !== q.yes) {
      tries++;
      b.disabled = true;
      b.classList.add('no');
      b.append(icon('close', 22));
      snd.bad();
      snd.buzz(60);
      if (tries === 1) ctx.miss(`${P().who.split(',')[0]}: ${q.yes.charAt(0).toLowerCase()}${q.yes.slice(1)}`, q.why, P().mod);
      if (V) Object.assign(V, { hr: V.hr * (V.hr > 80 ? 1.06 : 0.92), sat: Math.max(70, V.sat - 3) }); // a wrong turn costs the patient strength
      if (tries < 2) return;
    }
    closed = true;
    const p = x !== q.yes ? 0 : tries ? 40 : Math.round(100 - 30 * clamp((t - (ph ? 10 : 26)) / 34, 0, 1)); // time to read comes free
    score += p;
    here += p;
    if (p) snd.good();
    panel.querySelectorAll('.card').forEach(e => {
      e.disabled = true;
      if (e.firstChild.textContent === q.yes) {
        e.classList.add('ok');
        if (!e.querySelector('.ic')) e.append(icon('check', 22));
      }
    });
    say();
    if (room) {
      pace.answered(key());
      panel.querySelector('.why2').replaceChildren(h('b', p ? `+${p}` : 'Not this time'), h('p', 'Waiting for the others…'));
    } else move(c, ph + 1);
  };
  const answer = () => {
    const q = P().q[ph >> 1],
      end = ph === 3,
      ok = here >= 120;
    if (!closed) {
      closed = true; // time was up
      ctx.miss(`${P().who.split(',')[0]}: ${q.yes.charAt(0).toLowerCase()}${q.yes.slice(1)}`, q.why, P().mod);
      panel.querySelectorAll('.card').forEach(e => {
        e.disabled = true;
        if (e.textContent === q.yes) e.classList.add('ok');
      });
    }
    if (ph === 1) T.show(P().view);
    if (end) {
      want = { ...P().v, ...P().after };
      if (P().after.ecg !== undefined) tone = P().after.ecg;
      if (ok) saved++;
      ok ? snd.win() : snd.tick();
    }
    const go = btn(
      !end ? 'What helps?' : c + 1 < N ? 'The next patient' : 'End of the shift',
      () => (room ? (pace.answered(key()), (go.disabled = true), (go.lastChild.textContent = 'Waiting for the others…')) : next()),
      { kind: 'red', icon: 'next' },
    );
    const w = panel.querySelector('.why2'),
      pts = w.querySelector('b')?.textContent;
    w.replaceChildren(
      ...[
        room && pts ? h('b', pts) : null,
        h('p', q.why),
        end &&
          h(
            'p.found' + (ok ? '' : '.poor'),
            icon(ok ? 'heart' : 'pulse', 20),
            h('span', ok ? `${P().who.split(',')[0]} can go home soon.` : `${P().who.split(',')[0]} survives, but only just. The help came late.`),
          ),
        go,
      ].filter(Boolean),
    );
    go.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    go.focus({ preventScroll: true });
    t = 0;
    say();
  };
  /* one place moves the game on, for this screen */
  const move = (nc, np) => {
    if (over || (nc === c && np === ph)) return;
    if (nc >= N) return finish();
    if (nc !== c) {
      c = nc;
      here = 0;
      V = { ...P().v, bp: [...P().v.bp] };
      want = null;
      tone = P().v.ecg || '';
      T.show({ model: 'body', view: 'torso', hide: ['nerves', 'muscles'], ghost: ['skin'] }, { live: { beat: V.hr, breathe: V.rr, flow: 1 } });
      if (list[c + 1]) T.ahead(P().view.model);
    }
    ph = np;
    if (ph === 0 || ph === 2) question();
    else answer();
    pace.at(c * 4 + ph);
  };
  const next = () => (ph === 3 ? move(c + 1, 0) : move(c, ph + 1)),
    /* in a room: follow whoever is furthest; else go on when all have answered or the time is up. Whoever leads does not wait, the others a little */
    together = () => {
      const far = pace.far(),
        fc = far >> 2,
        fp = far & 3,
        wait = pace.lead() ? 0 : 4;
      if (far > c * 4 + ph) {
        if (fp % 2 && fc < N && !(fc === c && fp === ph + 1)) move(fc, fp - 1);
        move(fc, fp);
      } else if (t > (ph % 2 ? READ : ASK[ph]) + wait || (!wait && t > 0.6 && pace.ready(key()))) next();
    };
  const finish = () => {
    if (over) return;
    over = true;
    pace.at(N * 4);
    if (saved === N) {
      S.won = Date.now();
      save();
    }
    ctx.finish({
      score,
      title: saved === N ? 'All five go home' : saved > 2 ? 'A good shift' : 'A hard shift',
      lines: [`${saved} of ${N} patients can go home soon.`, 'This is a game about how bodies work. In real life, call for help first.'],
    });
  };
  patients().then(
    all => {
      if (over) return;
      list = (ctx.data.keys || []).map(id => all.find(x => x.id === id)).filter(Boolean);
      if (list.length === N) move(0, 0);
    },
    () => !over && top([h('h2', 'The patients did not arrive'), h('p', 'Check your connection, then start again.')]),
  );
  const off = room?.onPeople(() => ph === 0 && drawClues());
  /* the monitor */
  const g = line.getContext('2d');
  let buf = [],
    x = 0,
    rest = 0,
    beat = 0,
    atrium = 0;
  const show = () => {
    const f = {
      hr: Math.round(V.hr),
      bp: `${Math.round(V.bp[0])}/${Math.round(V.bp[1])}`,
      rr: Math.round(V.rr),
      sat: Math.round(V.sat) + '%',
      temp: V.temp.toFixed(1),
      glu: V.glu < 10 ? V.glu.toFixed(1) : Math.round(V.glu),
    };
    for (const k in f) {
      if (num[k].textContent !== String(f[k])) num[k].textContent = f[k];
      const v = k === 'bp' ? V.bp[0] : V[k],
        [lo, hi] = RANGE[k];
      num[k].parentNode.classList.toggle('bad', v < lo || v > hi);
    }
  };
  const stop = frame(dt => {
    if (over) return;
    if (ctx.go()) t += dt;
    if (room && ctx.go() && c >= 0) together();
    if (over || !V) return;
    if (apart !== pace.alone()) {
      apart = pace.alone(); // the room is gone: all the clues are mine now
      if (ph === 0) drawClues();
    }
    const k = 1 - Math.exp(-dt * 1.1);
    if (want) {
      for (const q of ['hr', 'rr', 'sat', 'temp', 'glu']) V[q] += (want[q] - V[q]) * k;
      V.bp = V.bp.map((b, i) => b + (want.bp[i] - b) * k);
    }
    show();
    if (T.ok && stage.model) {
      stage.beat.bpm = V.hr;
      if (stage.breath.rpm) stage.breath.rpm = Math.max(1, V.rr);
    }
    const w = line.clientWidth,
      hh = line.clientHeight,
      d = Math.min(2, devicePixelRatio || 1);
    if (!w) return;
    if (line.width !== Math.round(w * d)) {
      line.width = Math.round(w * d);
      line.height = Math.round(hh * d);
      buf = new Array(Math.ceil(w / 2)).fill(null);
      x = 0;
    }
    let n = dt * 48 + rest;
    rest = n % 1;
    for (n |= 0; n > 0; n--) {
      const b0 = beat;
      beat += V.hr / 60 / 48;
      atrium += 84 / 60 / 48;
      if (Math.floor(beat + 0.77) !== Math.floor(b0 + 0.77) && ctx.go()) snd.tone(560 + V.sat * 3.4, 0.05, 0.03);
      const u = atrium % 1;
      buf[x++ % buf.length] =
        tone === 'block'
          ? ecg(beat, { noP: 1 }) + 0.16 * Math.exp(-((u - 0.5) ** 2) / 0.0009)
          : ecg(beat, tone === 'st' ? { st: 0.28 } : tone === 'k' ? { t: 3, tw: 0.75, noP: 1 } : {});
    }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, hh);
    g.strokeStyle = '#8fe3a8';
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.beginPath();
    let pen = false;
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] == null || (i - (x % buf.length) + buf.length) % buf.length < 7) {
        pen = false;
        continue;
      }
      const y = hh * 0.74 - buf[i] * hh * 0.52;
      pen ? g.lineTo(i * 2, y) : g.moveTo(i * 2, y);
      pen = true;
    }
    g.stroke();
  });
  return () => {
    over = true;
    stop();
    off?.();
    T.off();
    if (T.ok) stage.pan(0, 0);
    ctx.root.classList.remove('split');
    [box, panel, H].forEach(e => e.remove());
    room?.set({ y: null, cl: null });
  };
}

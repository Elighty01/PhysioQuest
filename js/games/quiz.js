// Quiz Clash. In a room everybody goes from question to question together; every device scores itself.
import { h, icon, btn, chip, shuffle, rng, S as T, clamp } from '../ui.js';
import { quizPool, findQ, MODULES } from '../content.js';
import { S } from '../store.js';
import { ownSheet, pickOwn } from '../own.js';
import { hud, frame } from './kit.js';
import * as snd from '../sound.js';
const TIME = 20,
  SHOW = 6.5,
  N = 10;
export const options = { mods: [], own: false };
/* a question somebody has written: it came with the state of the room, so it is looked at with care */
const own = (x, n) =>
  x && Array.isArray(x.opts) && x.opts.length > 1 && x.opts.includes(x.right)
    ? { key: 'own' + n, q: String(x.q).slice(0, 220), right: String(x.right), opts: x.opts.slice(0, 5).map(String), why: String(x.why || '') }
    : null;
export function setup() {
  const row = h('div.scroll', { style: { 'max-width': '640px' } }),
    paint = () =>
      row.replaceChildren(
        chip('All systems', !options.own && !options.mods.length, () => {
          options.mods = [];
          options.own = false;
          paint();
        }),
        chip(S.own?.length ? `My own (${S.own.length})` : 'My own', !!options.own, () => {
          options.own = true;
          paint();
          if (!S.own?.length) ownSheet(() => ((options.own = !!S.own?.length), paint()));
        }),
        ...MODULES.map(m =>
          chip(m.title, !options.own && options.mods.includes(m.id), () => {
            options.own = false;
            options.mods = options.mods.includes(m.id) ? options.mods.filter(x => x !== m.id) : [...options.mods, m.id];
            paint();
          }),
        ),
      );
  paint();
  return h(
    'div',
    { style: { width: '100%' } },
    h('p', { style: { margin: '0 auto 8px' } }, 'Questions from'),
    row,
    btn('Write my own questions', () => ownSheet(() => ((options.own = !!S.own?.length), paint())), { kind: 'quiet', icon: 'pen' }),
  );
}
export async function prepare(seed) {
  if (options.own && S.own?.length) return pickOwn(shuffle(S.own, rng('q' + seed)), N);
  const p = await quizPool(options.mods);
  return shuffle(p, rng('q' + seed))
    .slice(0, N)
    .map(q => q.key);
}
export function start(ctx) {
  const pace = ctx.pace,
    H = hud({ sc: 'points', st: 'streak' });
  ctx.hud.prepend(H);
  const pane = h('div', {
      style: {
        position: 'absolute',
        inset: 0,
        'overflow-y': 'auto',
        padding: `calc(${ctx.room ? 112 : 82}px + var(--st)) 16px 24px`,
        display: 'grid',
        'align-content': 'safe center',
        gap: '16px',
        'z-index': 2,
        'touch-action': 'pan-y',
      },
    }),
    art = h('img', { alt: '', style: { position: 'absolute', inset: 0, width: '100%', height: '100%', 'object-fit': 'cover', opacity: 0.35 } });
  ctx.root.append(art, pane);
  let i = -1,
    ph = 'wait',
    t = 0,
    q = null,
    score = 0,
    streak = 0,
    right = 0,
    over = false,
    mine = null,
    counted = -1, // the last question that has been scored
    bs = [],
    bar,
    keys = ctx.data?.keys || [];
  const key = () => `${ctx.rid}.${i}`;
  const load = async n => {
    i = n;
    ph = 'load';
    mine = null;
    q = typeof keys[n] === 'object' ? own(keys[n], n) : await findQ(keys[n]).catch(() => null);
    if (over || i !== n) return;
    if (!q) {
      ph = 'show'; // this device does not have that question: go on without it
      counted = i;
      t = SHOW;
      if (!ctx.room) nextQ();
      return;
    }
    const M = MODULES.find(m => m.id === q.mod);
    art.src = `plates/${M?.plate || 'hero'}.webp`;
    t = 0;
    const o = shuffle(q.opts, rng(q.key + ctx.seed));
    bar = h('div.bar', { style: { '--w': '100%', height: '11px' } }, h('i'));
    bar.firstChild.style.transition = 'none';
    bs = o.map((x, j) => {
      const b = h(
        'button.opt',
        {
          type: 'button',
          style: { background: ['#0f6f69', '#4d57b8', '#a8541f', '#7c3c8e', '#4a6b1f'][j], color: '#fff', 'min-height': '62px', 'font-weight': 600 },
          onclick: () => answer(j, x),
        },
        h('i'),
        T(x),
      );
      b.x = x;
      return b;
    });
    const c = h(
      'div',
      { style: { width: 'min(100%,720px)', margin: '0 auto', display: 'grid', gap: '14px' } },
      h('p', { style: { color: 'var(--bone2)', 'font-weight': 600 } }, `Question ${n + 1} of ${keys.length}, ${M?.title || 'from your tutor'}`),
      T(q.q, 'h2'),
      bar,
      h('div', { style: { display: 'grid', gap: '10px', 'grid-template-columns': innerWidth > 700 ? '1fr 1fr' : '1fr' } }, bs),
      h('div', { 'aria-live': 'polite' }),
    );
    pane.replaceChildren(c);
    pane.scrollTop = 0;
    ph = 'ask';
    pace.at(2 * n);
    snd.tick();
  };
  const answer = (j, x) => {
      if (ph !== 'ask' || mine || t >= TIME || !ctx.go()) return;
      const ok = x === q.right,
        left = clamp(1 - t / TIME, 0, 1);
      mine = { ok, pts: ok ? Math.round(60 + 40 * clamp((left - 0.15) / 0.65, 0, 1)) : 0 };
      bs.forEach(b => {
        b.disabled = true;
        if (b === bs[j]) b.style.outline = '4px solid #fff';
        else b.style.opacity = 0.45;
      });
      snd.tone(500, 0.06, 0.1);
      pace.answered(key());
      if (!ctx.room) reveal();
    },
    /* every question counts once, also when the others are already further on */
    count = () => {
      if (counted === i) return;
      counted = i;
      if (mine?.ok) {
        right++;
        streak++;
        score += mine.pts;
      } else {
        streak = 0;
        ctx.miss(q.q, `${q.right}. ${q.why}`.trim(), q.mod);
      }
    },
    reveal = () => {
      if (ph !== 'ask') return;
      ph = 'show';
      t = 0;
      const ok = mine?.ok;
      count();
      ok ? snd.good() : snd.bad();
      pace.at(2 * i + 1);
      bs.forEach(b => {
        b.disabled = true;
        const r = b.x === q.right;
        b.style.background = r ? '#0b7a50' : '#0a4a47';
        b.style.opacity = r ? 1 : 0.62;
        if (r) b.firstChild.replaceWith(icon('check'));
      });
      bar.style.setProperty('--w', '0%');
      pane.firstChild.lastChild.replaceChildren(
        h(
          'b.num',
          { style: { 'font-size': '23px', color: ok ? '#8fe3a8' : '#ffb09f' } },
          ok ? `+${mine.pts}` : mine ? 'Not this time' : 'Time is up',
        ),
        T(q.why, 'p'),
      );
      if (!ctx.room)
        pane.firstChild.lastChild.append(
          h(
            'div',
            { style: { 'margin-top': '12px' } },
            btn(i + 1 < keys.length ? 'Next question' : 'See the result', nextQ, { kind: 'red', icon: 'next' }),
          ),
        );
      ctx.tick(score, { p: i + 1 }, true);
    },
    nextQ = () => {
      if (ph !== 'show') return;
      i + 1 < keys.length ? load(i + 1) : end();
    },
    end = () => {
      if (over) return;
      over = true;
      pace.at(2 * keys.length);
      ctx.finish({
        score,
        lines: [
          `${right} of ${keys.length} right.`,
          right === keys.length
            ? 'Flawless.'
            : right >= keys.length * 0.7
              ? 'Strong. The misses are worth a second look.'
              : 'Every wrong answer today is a right one in the exam.',
        ],
      });
    };
  load(0);
  const stop = frame(dt => {
    if (over || !ctx.go()) return;
    H.set({ sc: score, st: streak });
    if (ph === 'load') return;
    t += dt;
    if (ph === 'ask') bar.style.setProperty('--w', Math.max(0, 1 - t / TIME) * 100 + '%');
    const wait = pace.lead() ? 0 : 3, // whoever leads goes on at once, the others give it a moment
      far = pace.far(), // twice the number of the question, and one more when its answer is up
      n = far >> 1;
    if (far >= 2 * keys.length) {
      reveal();
      end();
    } else if (n > i) {
      if (ph === 'ask' && (mine || t > 5)) count();
      load(n);
    } else if (ph === 'ask') {
      if (t >= TIME + wait || far === 2 * i + 1 || (!wait && t > 0.8 && pace.ready(key(), !i))) reveal();
    } else if (ctx.room && t > SHOW + wait) nextQ();
    if (!over) ctx.tick(score, { p: i });
  });
  return () => {
    over = true;
    stop();
    pane.remove();
    art.remove();
    H.remove();
  };
}

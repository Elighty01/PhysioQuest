// Quiz Clash. In a room the host’s device sets the pace; every device scores itself.
import { h, icon, btn, chip, shuffle, rng, S as T, clamp, plate } from '../ui.js';
import { quizPool, findQ, MODULES } from '../content.js';
import { hud, frame } from './kit.js';
import * as snd from '../sound.js';
const TIME = 20,
  SHOW = 6.5,
  N = 10;
export const options = { mods: [] };
export function setup() {
  const row = h('div.scroll', { style: { 'max-width': '640px' } }),
    paint = () =>
      row.replaceChildren(
        chip('All systems', !options.mods.length, () => {
          options.mods = [];
          paint();
        }),
        ...MODULES.map(m =>
          chip(m.title, options.mods.includes(m.id), () => {
            options.mods = options.mods.includes(m.id) ? options.mods.filter(x => x !== m.id) : [...options.mods, m.id];
            paint();
          }),
        ),
      );
  paint();
  return h('div', { style: { width: '100%' } }, h('p', { style: { margin: '0 auto 8px' } }, 'Questions from'), row);
}
export async function prepare(seed) {
  const p = await quizPool(options.mods);
  return shuffle(p, rng('q' + seed))
    .slice(0, N)
    .map(q => q.key);
}
export function start(ctx) {
  const host = !ctx.room || ctx.room.isHost,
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
    bs = [],
    bar,
    keys = ctx.data?.keys || [];
  const load = async n => {
    i = n;
    ph = 'load';
    q = await findQ(keys[n]);
    if (over || !q) return;
    const M = MODULES.find(m => m.id === q.mod);
    art.src = `plates/${M.plate}.webp`;
    mine = null;
    t = 0;
    const o = shuffle(q.opts, rng(q.key + ctx.seed));
    bar = h('div.bar', { style: { '--w': '100%', height: '11px' } }, h('i'));
    bar.firstChild.style.transition = 'none';
    bs = o.map((x, j) => {
      const b = h(
        'button.opt',
        {
          type: 'button',
          style: { background: ['#0f6f69', '#4d57b8', '#a8541f', '#7c3c8e'][j], color: '#fff', 'min-height': '62px', 'font-weight': 600 },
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
      h('p', { style: { color: 'var(--bone2)', 'font-weight': 600 } }, `Question ${n + 1} of ${keys.length}, ${M.title}`),
      T(q.q, 'h2'),
      bar,
      h('div', { style: { display: 'grid', gap: '10px', 'grid-template-columns': innerWidth > 700 ? '1fr 1fr' : '1fr' } }, bs),
      h('div', { 'aria-live': 'polite' }),
    );
    pane.replaceChildren(c);
    pane.scrollTop = 0;
    ph = 'ask';
    snd.tick();
  };
  const answer = (j, x) => {
      if (ph !== 'ask' || mine || !ctx.go()) return;
      const ok = x === q.right,
        left = clamp(1 - t / TIME, 0, 1);
      mine = { ok, pts: ok ? Math.round(500 + 500 * left + Math.min(5, streak) * 50) : 0 };
      bs.forEach(b => {
        b.disabled = true;
        if (b === bs[j]) b.style.outline = '4px solid #fff';
        else b.style.opacity = 0.45;
      });
      snd.tone(500, 0.06, 0.1);
      ctx.room?.set({ y: `${ctx.rid}.${i}` });
      if (!ctx.room) reveal();
    },
    reveal = () => {
      if (ph === 'show') return;
      ph = 'show';
      t = 0;
      const ok = mine?.ok;
      if (ok) {
        right++;
        streak++;
        score += mine.pts;
        snd.good();
      } else {
        streak = 0;
        snd.bad();
      }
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
      if (i + 1 < keys.length) {
        load(i + 1);
        if (ctx.room && host) ctx.push({ i, ph: 'ask' });
      } else {
        if (ctx.room && host) ctx.push({ i, ph: 'end' });
        end();
      }
    },
    end = () => {
      if (over) return;
      over = true;
      ctx.finish({
        score,
        lines: [
          `${right} of ${keys.length} right`,
          right === keys.length
            ? 'Flawless.'
            : right >= keys.length * 0.7
              ? 'Strong. The misses are worth a second look.'
              : 'Every wrong answer today is a right one in the exam.',
        ],
      });
    };
  if (host) load(0).then(() => ctx.room && ctx.push({ i: 0, ph: 'ask' }));
  const stop = frame(dt => {
    if (over || !ctx.go()) return;
    H.set({ sc: score, st: streak });
    if (ph === 'ask') {
      t += dt;
      bar.style.setProperty('--w', Math.max(0, 1 - t / TIME) * 100 + '%');
    }
    if (host) {
      if (ph === 'ask') {
        const l = ctx.room?.list() || [],
          all = l.length > 0 && l.every(p => (p.me ? mine : p.p.y === `${ctx.rid}.${i}`));
        if (t >= TIME || (all && t > 0.8)) {
          if (ctx.room) ctx.push({ i, ph: 'show' });
          reveal();
        }
      } else if (ph === 'show' && ctx.room) {
        t += dt;
        if (t > SHOW) nextQ();
      }
    } else {
      const s = ctx.pull();
      if (s) {
        if (s.ph === 'end') {
          reveal();
          end();
        } else if (s.i !== i && ph !== 'load') load(s.i);
        else if (s.i === i && s.ph === 'show' && ph === 'ask') reveal();
      }
    }
    ctx.tick(score, { p: i });
  });
  return () => {
    over = true;
    stop();
    pane.remove();
    art.remove();
    H.remove();
  };
}

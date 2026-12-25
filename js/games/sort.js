// Keep It or Pee It: the tubule in cross-section. Swipe up to the blood, down to the urine.
import { h, rng, clamp } from '../ui.js';
import { hud, frame } from './kit.js';
import * as snd from '../sound.js';
const K = {
  glu: ['Glucose', '#ffd257', 1, 25, 'Always kept. It is fuel.'],
  aa: ['Amino acid', '#ff9ad0', 1, 24, 'Always kept. Building blocks.'],
  na: ['Na⁺', '#ff9a4a', 1, 20, 'Mostly kept, by order of aldosterone.'],
  h2o: ['Water', '#8fdcff', 1, 22, 'Mostly kept. ADH decides the last part.'],
  hco: ['HCO₃⁻', '#a5e8b0', 1, 21, 'Kept, to buffer acid.'],
  urea: ['Urea', '#d9b24a', 0, 23, 'Waste from protein.'],
  crea: ['Creatinine', '#c9a0e8', 0, 23, 'Waste from muscle. Never taken back.'],
  h: ['H⁺', '#ff6a5a', 0, 18, 'Acid. Out it goes.'],
  drug: ['Penicillin', '#e8e6f5', 0, 24, 'The kidney actively throws it out.'],
  k: ['K⁺', '#9aa3ff', 0, 20, 'Too much is dangerous for the heart.'],
};
const WAVES = [
  ['Ordinary filtrate', 'Keep food, salt and water. Lose waste.', ['glu', 'na', 'h2o', 'urea', 'aa', 'crea'], {}],
  ['ADH shouts: save every drop!', 'You are dehydrated. Water counts double.', ['h2o', 'h2o', 'h2o', 'na', 'urea', 'glu', 'crea'], { h2o: 2 }],
  ['Acid attack', 'Blood pH is falling. Keep bicarbonate, lose H⁺.', ['hco', 'h', 'h', 'hco', 'na', 'urea', 'glu'], { hco: 2, h: 2 }],
  ['You drank three litres', 'No ADH now. Let the water go!', ['h2o', 'h2o', 'h2o', 'na', 'glu', 'urea', 'aa'], { flip: 'h2o' }],
  ['Potassium is high', 'Aldosterone: keep Na⁺, throw out K⁺.', ['k', 'k', 'na', 'na', 'h2o', 'glu', 'crea', 'drug'], { k: 2, na: 2 }],
  ['Sugar flood', 'Diabetes: too much glucose. Save what you can.', ['glu', 'glu', 'glu', 'glu', 'h2o', 'na', 'urea', 'drug'], {}],
];
export function start(ctx) {
  const c = h('canvas.c'),
    g = c.getContext('2d'),
    H = hud({ sc: 'points', st: 'streak', t: 'seconds' }),
    R = rng('sort' + ctx.seed);
  ctx.root.prepend(c);
  ctx.hud.prepend(H);
  const note = h(
    'div',
    {
      'aria-live': 'polite',
      style: {
        position: 'absolute',
        left: '16px',
        right: '16px',
        top: `calc(${ctx.room ? 112 : 84}px + var(--st))`,
        'text-align': 'center',
        'z-index': 4,
        'pointer-events': 'none',
        display: 'grid',
        gap: '3px',
      },
    },
    h('b', { style: { font: '800 23px/1.1 var(--disp)', color: 'var(--fat)' } }),
    h('span', { style: { 'font-size': '16px' } }),
  );
  ctx.root.append(note);
  let W = 0,
    Hh = 0,
    D = 1;
  const size = () => {
      W = ctx.root.clientWidth;
      Hh = ctx.root.clientHeight;
      D = Math.min(2, devicePixelRatio || 1);
      c.width = W * D;
      c.height = Hh * D;
    },
    ro = new ResizeObserver(size);
  ro.observe(ctx.root);
  size();
  const TOTAL = 84,
    WL = 14;
  let t = 0,
    next = 0.5,
    list = [],
    score = 0,
    streak = 0,
    best = 0,
    right = 0,
    wrong = 0,
    w = -1,
    over = false,
    pops = [],
    shake = 0,
    cells = Array.from({ length: 26 }, () => ({ x: R(), y: R(), a: R() * 6, v: 0.6 + R() * 0.5 })),
    miss = {};
  const top = () => Hh * 0.335,
    bot = () => Hh * 0.78,
    keep = k => {
      const f = WAVES[w][3].flip;
      return f === k ? 0 : K[k][2];
    };
  const pop = (x, y, s, col) => pops.push({ x, y, s, col, l: 1 });
  const judge = (m, up) => {
    const ok = !!keep(m.k) === up,
      d = WAVES[w][3][m.k] || 1;
    m.out = up ? -1 : 1;
    if (ok) {
      right++;
      streak++;
      best = Math.max(best, streak);
      const p = (10 + Math.min(20, Math.floor(streak / 5) * 2)) * d;
      score += p;
      pop(m.x, m.y, '+' + p, '#8fe3a8');
      snd.tone(up ? 620 + Math.min(12, streak) * 28 : 330 + Math.min(12, streak) * 18, 0.07, 0.1, 'triangle');
    } else {
      wrong++;
      streak = 0;
      score = Math.max(0, score - 12 * d);
      miss[m.k] = (miss[m.k] || 0) + 1;
      pop(m.x, m.y, up ? `${K[m.k][0]} is waste` : `${K[m.k][0]} is needed`, '#ffb09f');
      shake = 0.25;
      snd.bad();
      snd.buzz(40);
    }
  };
  let drag = null;
  const near = (x, y) =>
      list
        .filter(m => !m.out)
        .map(m => [Math.hypot(m.x - x, m.y - y), m])
        .sort((a, b) => a[0] - b[0])[0],
    down = e => {
      if (e.target.closest('button,a') || over) return;
      const b = c.getBoundingClientRect(),
        x = e.clientX - b.left,
        y = e.clientY - b.top,
        n = near(x, y);
      if (n && n[0] < 74) drag = { m: n[1], y, x };
    },
    move = e => {
      if (!drag) return;
      const b = c.getBoundingClientRect(),
        y = e.clientY - b.top,
        d = y - drag.y;
      drag.m.dy = d * 0.8;
      if (Math.abs(d) > 34) {
        const m = drag.m;
        drag = null;
        if (!m.out) judge(m, d < 0);
      }
    },
    up = () => {
      if (drag) drag.m.dy = 0;
      drag = null;
    };
  ctx.root.addEventListener('pointerdown', down);
  ctx.root.addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  const kd = e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const m = list.filter(m => !m.out).sort((a, b) => b.x - a.x)[0];
    if (m) judge(m, e.key === 'ArrowUp');
  };
  addEventListener('keydown', kd);
  const ball = (x, y, r, col, a = 1) => {
      g.globalAlpha = a;
      const q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      q.addColorStop(0, '#ffffff');
      q.addColorStop(0.28, col);
      q.addColorStop(1, shade(col, 0.42));
      g.fillStyle = q;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.globalAlpha = 1;
    },
    SH = {},
    shade = (c, k) =>
      (SH[c + k] ||=
        '#' +
        [1, 3, 5]
          .map(i =>
            Math.round(parseInt(c.slice(i, i + 2), 16) * k)
              .toString(16)
              .padStart(2, '0'),
          )
          .join(''));
  const scene = () => {
    const T = top(),
      B = bot(),
      q = g.createLinearGradient(0, 0, 0, T);
    q.addColorStop(0, '#4a0d0c');
    q.addColorStop(0.7, '#8f1f18');
    q.addColorStop(1, '#5e1512');
    g.fillStyle = q;
    g.fillRect(0, 0, W, T);
    cells.forEach(p => {
      p.x += p.v * 0.0016;
      if (p.x > 1.08) p.x = -0.08;
      const x = p.x * W,
        y = T * (0.28 + p.y * 0.5);
      g.save();
      g.translate(x, y);
      g.rotate(p.a + t * 0.5 * p.v);
      g.scale(1, 0.55);
      const r = g.createRadialGradient(0, 0, 2, 0, 0, 17);
      r.addColorStop(0, '#9c1f17');
      r.addColorStop(0.6, '#d8392a');
      r.addColorStop(1, '#8c1912');
      g.fillStyle = r;
      g.beginPath();
      g.arc(0, 0, 17, 0, 7);
      g.fill();
      g.restore();
    });
    const cw = 62,
      wall = (y, h0, flip) => {
        for (let i = -1; i < W / cw + 1; i++) {
          const x = i * cw,
            l = g.createLinearGradient(0, y, 0, y + h0);
          l.addColorStop(flip ? 1 : 0, '#a8622e');
          l.addColorStop(flip ? 0 : 1, '#e7ae73');
          g.fillStyle = l;
          g.beginPath();
          g.roundRect(x + 1.5, y, cw - 3, h0, 9);
          g.fill();
          ball(x + cw / 2, y + h0 * 0.52, 8.5, '#8a5fb0');
          g.strokeStyle = '#f7d6a8';
          g.lineWidth = 2;
          g.beginPath();
          for (let j = 4; j < cw - 4; j += 5) {
            const yy = flip ? y : y + h0;
            g.moveTo(x + j, yy);
            g.lineTo(x + j + Math.sin(t * 2 + x + j) * 1.2, yy + (flip ? -7 : 7));
          }
          g.stroke();
        }
      };
    const l = g.createLinearGradient(0, T, 0, B);
    l.addColorStop(0, '#0b625c');
    l.addColorStop(0.5, '#0f7a72');
    l.addColorStop(1, '#0a5752');
    g.fillStyle = l;
    g.fillRect(0, T, W, B - T);
    wall(T - 34, 40, false);
    wall(B - 6, 36, true);
    const u = g.createLinearGradient(0, B + 20, 0, Hh);
    u.addColorStop(0, '#b98d16');
    u.addColorStop(1, '#6d5106');
    g.fillStyle = u;
    g.fillRect(0, B + 30, W, Hh);
    g.fillStyle = '#fff';
    g.font = '700 17px Hyper, system-ui';
    g.textAlign = 'left';
    if (t < WL) {
      g.globalAlpha = Math.min(1, WL - t) * 0.95;
      if (T > 210) g.fillText('Swipe up: back to the blood', 16, T - 46);
      g.fillText('Swipe down: into the urine', 16, Math.min(Hh - 16, B + 54));
      g.globalAlpha = 1;
    }
  };
  const stop = frame(dt => {
    if (over) return;
    if (ctx.go()) t += dt;
    const nw = Math.min(WAVES.length - 1, Math.floor(t / WL));
    if (nw !== w) {
      w = nw;
      note.children[0].textContent = WAVES[w][0];
      note.children[1].textContent = WAVES[w][1];
      snd.alarm();
    }
    if (ctx.go() && t > next && t < TOTAL - 3) {
      const P = WAVES[w][2],
        k = P[Math.floor(R() * P.length)];
      next = t + clamp(1.18 - t * 0.0085, 0.46, 1.2) * (0.75 + R() * 0.5);
      list.push({ k, x: -34, y0: top() + 46 + R() * (bot() - top() - 92), y: 0, dy: 0, ph: R() * 6, r: K[k][3] * clamp(W / 420, 0.92, 1.25) });
    }
    const sp = W * (0.155 + t * 0.0011);
    g.setTransform(D, 0, 0, D, 0, 0);
    shake = Math.max(0, shake - dt);
    if (shake) g.translate(Math.sin(t * 90) * 5 * shake * 4, 0);
    scene();
    for (const m of list) {
      if (m.out) {
        m.y += m.out * dt * 620;
        m.a = (m.a ?? 1) - dt * 1.5;
      } else {
        m.x += sp * dt;
        m.y = m.y0 + Math.sin(t * 1.6 + m.ph) * 9 + (m.dy || 0);
        if (m.x > W + 30) {
          judge(m, false);
          m.x = W - 60;
        }
      }
      const a = clamp(m.a ?? 1, 0, 1);
      g.globalAlpha = 0.28 * a;
      g.fillStyle = '#022';
      g.beginPath();
      g.ellipse(m.x + 5, m.y + m.r * 0.95, m.r * 0.8, m.r * 0.25, 0, 0, 7);
      g.fill();
      if (m.k === 'h2o') {
        ball(m.x - m.r * 0.62, m.y + m.r * 0.5, m.r * 0.48, '#e9f6ff', a);
        ball(m.x + m.r * 0.62, m.y + m.r * 0.5, m.r * 0.48, '#e9f6ff', a);
      }
      ball(m.x, m.y, m.r, K[m.k][1], a);
      g.globalAlpha = a;
      g.fillStyle = '#fff';
      g.strokeStyle = '#022c2c';
      g.lineWidth = 4;
      g.lineJoin = 'round';
      g.font = '700 15px Hyper, system-ui';
      g.textAlign = 'center';
      g.strokeText(K[m.k][0], m.x, m.y + m.r + 16);
      g.fillText(K[m.k][0], m.x, m.y + m.r + 16);
      g.globalAlpha = 1;
    }
    list = list.filter(m => (m.a ?? 1) > 0);
    pops = pops.filter(p => (p.l -= dt * 1.1) > 0);
    pops.forEach(p => {
      g.globalAlpha = Math.min(1, p.l * 2);
      g.fillStyle = p.col;
      g.strokeStyle = '#022c2c';
      g.lineWidth = 4;
      g.font = '800 19px Gabarito, system-ui';
      g.textAlign = 'center';
      const x = clamp(p.x, 80, W - 80);
      g.strokeText(p.s, x, p.y - 40 - (1 - p.l) * 34);
      g.fillText(p.s, x, p.y - 40 - (1 - p.l) * 34);
      g.globalAlpha = 1;
    });
    ctx.tick(Math.round(score), { p: right });
    H.set({ sc: Math.round(score), st: streak, t: Math.max(0, Math.ceil(TOTAL - t)) });
    if (t >= TOTAL) {
      over = true;
      const m = Object.entries(miss).sort((a, b) => b[1] - a[1])[0];
      ctx.finish({
        score: Math.round(score),
        lines: [
          `${right} right, ${wrong} wrong, longest streak ${best}`,
          m ? `Trickiest for you: ${K[m[0]][0]}. ${K[m[0]][4]}` : 'A perfect kidney.',
        ],
      });
    }
  });
  return () => {
    over = true;
    stop();
    ro.disconnect();
    ctx.root.removeEventListener('pointerdown', down);
    ctx.root.removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('keydown', kd);
    c.remove();
    note.remove();
    H.remove();
  };
}

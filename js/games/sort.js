// Keep It or Pee It. You are the wall of the kidney tubule: one thing after another floats past, and you decide.
// Left goes through the wall into the blood, right goes on with the stream to the bladder.
import { h, rng, shuffle, clamp } from '../ui.js';
import { hud, frame, teller, pop, pictures, ready, board2d } from './kit.js';
import * as snd from '../sound.js';

/* name, clue, keep it on an ordinary day?, why */
const K = {
  glu: ['Glucose', 'Fuel for every cell', 1, 'Glucose is fuel. A healthy kidney takes back all of it.'],
  aa: ['Amino acid', 'A building block of protein', 1, 'Amino acids build your proteins. They all go back.'],
  na: ['Sodium', 'The salt that holds water in the blood', 1, 'Sodium holds water in the blood. Over 99% goes back.'],
  h2o: ['Water', 'You also lose it in breath and sweat', 1, 'Of 180 litres filtered a day, you can only spare one or two.'],
  hco: ['Bicarbonate', 'It soaks up acid', 1, 'Bicarbonate is your buffer against acid. Lose it and the blood turns sour.'],
  ca: ['Calcium', 'For bones, nerves and heartbeats', 1, 'Calcium is precious: bone, nerve and muscle all need it.'],
  prot: [
    'A small protein',
    'It slipped through the filter',
    1,
    'Tubule cells swallow small proteins and reuse the parts. Protein in urine is a warning sign.',
  ],
  urea: ['Urea', 'What is left when protein is burnt', 0, 'Urea is waste from protein. About half is left in the urine, and that is enough.'],
  crea: ['Creatinine', 'Worn-out muscle fuel', 0, 'Creatinine is muscle waste. The body never takes it back, so doctors use it to test the kidney.'],
  drug: ['Penicillin', 'A drug, strange to the body', 0, 'The tubule throws penicillin out so fast that you need a new dose every few hours.'],
  h: ['Hydrogen ion', 'This is acid', 0, 'Food makes acid every day. Only the kidney can throw it out for good.'],
  k: ['Potassium', 'Too much of it stops the heart', 0, 'You eat more potassium than you need. The extra must leave, or the heartbeat fails.'],
};
/* heading, order, what floats past, what changes: [keep?, why] */
const WAVES = [
  ['An ordinary day', 'Keep what the body can use. Lose the waste.', ['glu', 'urea', 'na', 'crea', 'h2o', 'aa', 'urea', 'ca'], {}],
  [
    'Hot sun, nothing to drink',
    'ADH calls: save every drop of water!',
    ['h2o', 'crea', 'h2o', 'na', 'urea', 'h2o', 'drug', 'glu'],
    { h2o: [1, 'You are dry. ADH opens water channels, and the water goes back.'] },
  ],
  [
    'Three litres of water at once',
    'ADH is silent: let the extra water go.',
    ['h2o', 'glu', 'h2o', 'urea', 'na', 'h2o', 'prot', 'crea'],
    { h2o: [0, 'There is too much water in the blood. Without ADH it stays in the tubule and leaves.'] },
  ],
  ['Acid in the blood', 'Hard running made acid. Get the balance back.', ['h', 'hco', 'h', 'aa', 'hco', 'h', 'urea', 'hco'], {}],
  ['Potassium is too high', 'Aldosterone orders: sodium in, potassium out.', ['k', 'na', 'k', 'ca', 'na', 'k', 'h2o', 'drug'], {}],
];
const N = 40,
  EACH = 25;
export function start(ctx) {
  const R = rng('sort' + ctx.seed),
    A = board2d(ctx.root),
    g = A.g,
    P = pictures(['tubule', 'rbc0', 'rbc1', 'rbc2', ...Object.keys(K)]),
    H = hud({ sc: 'points', n: `of ${N}` }),
    note = h('div.order', { 'aria-live': 'polite', style: { top: `calc(${ctx.top}px + var(--st))` } }, h('b'), h('span')),
    tell = teller(ctx.root, { bottom: 'calc(102px + var(--sb))' }),
    layer = h('div', { style: { position: 'absolute', inset: 0, 'pointer-events': 'none', 'z-index': 5 } }),
    press = up => e => {
      e.preventDefault();
      decide(up);
    },
    bK = h('button', { type: 'button', style: { background: '#b3281a' } }, h('span', 'Keep'), h('small', 'back into the blood')),
    bL = h('button', { type: 'button', style: { background: '#8a6a08' } }, h('span', 'Lose'), h('small', 'out with the urine')),
    two = h('div.two', bK, bL);
  bK.addEventListener('pointerdown', press(true));
  bL.addEventListener('pointerdown', press(false));
  for (const [b, up] of [
    [bK, true],
    [bL, false],
  ])
    b.addEventListener('click', e => e.detail === 0 && decide(up)); // keyboard and screen readers
  ctx.hud.prepend(H);
  ctx.root.append(note, layer, two);
  const queue = WAVES.flatMap(([, , l], w) => (w ? shuffle(l, R) : l).map(k => ({ k, w })));
  let i = -1,
    wave = -1,
    score = 0,
    right = 0,
    t = 0,
    over = false,
    cur = null,
    hold = 0,
    gone = [],
    glow = { l: 0, r: 0 },
    lost = {},
    kept = {},
    last = -9;
  const cells = Array.from({ length: 22 }, (_, j) => ({ x: 0.12 + R() * 0.7, y: R(), v: 0.05 + R() * 0.05, p: j % 3, a: R() * 6, w: R() - 0.5 })),
    drops = Array.from({ length: 34 }, () => ({ x: R(), y: R(), r: 1 + R() * 2.6, v: 0.05 + R() * 0.07 }));
  /* where things are: the wall with its capillary on the left, a thin slice of the far wall on the right */
  const L = () => Math.min(A.w * 0.4, 236),
    W2 = () => L() * 0.27,
    mid = () => (L() + A.w - W2()) / 2,
    yc = () => A.h * 0.52,
    keep = q => WAVES[q.w][3][q.k]?.[0] ?? K[q.k][2],
    why = q => WAVES[q.w][3][q.k]?.[1] ?? K[q.k][3],
    limit = () => (ctx.first && i < 2 ? 1e9 : 6.4 - 3 * (i / N));
  const next = () => {
    i++;
    if (i >= N) return end();
    const q = queue[i];
    cur = { ...q, t: 0, x: 0, y: -0.34, dx: 0 };
    if (q.w !== wave) {
      wave = q.w;
      note.children[0].textContent = WAVES[wave][0];
      note.children[1].textContent = WAVES[wave][1];
      note.animate?.([{ transform: 'scale(1.06)', background: '#d79a16' }, { transform: 'none' }], 500);
      if (i) {
        snd.alarm();
        hold = 1.1; // time to read the new order
      }
    }
    ctx.probe?.(!!keep(q));
    if (ctx.first && i === 0) tell.say('info', 'Glucose is fuel', 'Send it left, back into the blood. Swipe it, or press Keep.');
    if (ctx.first && i === 1) tell.say('info', 'Urea is waste', 'Send it right, out with the urine.');
  };
  const decide = (up, late) => {
    if (!cur || over || !ctx.go() || cur.y < -0.2 || hold > 0) return;
    const q = cur,
      ok = !!keep(q) === up,
      p = ok ? 15 + Math.round(10 * clamp(1 - (q.t - 0.7) / 3.4, 0, 1)) : 0;
    if (ok && late) {
      cur = null; // it left by itself: no harm done, but no points either
      gone.push({ ...q, up, ok, a: 1, sx: mid() + q.dx, sy: yc() + q.y * A.h, u: 0 });
      tell.say(
        'info',
        'Too slow',
        `The stream took the ${K[q.k][0].toLowerCase().replace(/^a /, '')} away. It should leave, but you have to say so.`,
      );
      last = t;
      ctx.tick(score, { p: i + 1 }, true);
      setTimeout(() => !over && !cur && next(), 130);
      return;
    }
    cur = null;
    gone.push({ ...q, up, ok, a: 1, sx: mid() + q.dx, sy: yc() + q.y * A.h, u: 0 });
    (up ? kept : lost)[q.k] = ((up ? kept : lost)[q.k] || 0) + (ok ? 0 : 1);
    if (ok) {
      right++;
      score += ctx.first && i < 2 ? EACH : p;
      pop(layer, (ctx.root.clientWidth - A.w) / 2 + mid(), yc() - 70, '+' + (ctx.first && i < 2 ? EACH : p));
      snd.tone(up ? 640 : 380, 0.08, 0.12, 'triangle');
      glow[up ? 'l' : 'r'] = 1;
      if (ctx.first && i < 2) tell.hide();
    } else {
      snd.bad();
      snd.buzz(40);
      last = t;
      tell.say('no', up ? `${K[q.k][0]} should leave` : `${K[q.k][0]} should stay`, why(q));
      ctx.miss(`${K[q.k][0]}: ${keep(q) ? 'keep it' : 'let it go'}`, why(q), 'kidney');
      hold = 1.5; // time to read why
    }
    ctx.tick(score, { p: i + 1 }, true);
    setTimeout(() => !over && !cur && next(), ok ? 130 : 60);
  };
  const end = () => {
    if (over) return;
    over = true;
    const L2 = [];
    if (lost.glu) L2.push('The urine test finds sugar. A doctor would think of diabetes.');
    if (lost.prot) L2.push('The urine test finds protein. That is a sign of a tired kidney.');
    if (kept.k) L2.push('Potassium stayed high. The heart does not like that.');
    if (kept.urea || kept.crea) L2.push('Waste went back into the blood, as it does when kidneys fail.');
    if (lost.h2o && L2.length < 2) L2.push('Water was lost in the hot sun. This patient is thirsty.');
    ctx.finish({
      score,
      lines: [
        `${right} of ${N} right. Your kidneys do this all day, 180 litres of it.`,
        ...(L2.length ? L2.slice(0, 2) : ['The urine test is perfect: no sugar, no protein.']),
      ],
    });
  };
  /* swipe: the thing follows the finger */
  let drag = null;
  const down = e => {
      if (e.target.closest('button,a') || !cur) return;
      drag = { x: e.clientX, id: i };
    },
    move = e => {
      if (!drag || !cur || drag.id !== i) return;
      cur.dx = e.clientX - drag.x;
      if (Math.abs(cur.dx) > 62) {
        const up = cur.dx < 0;
        drag = null;
        decide(up);
      }
    },
    up = () => {
      drag = null;
      if (cur) cur.dx = 0;
    },
    kd = e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (!e.repeat) decide(e.key === 'ArrowLeft');
    };
  ctx.root.addEventListener('pointerdown', down);
  ctx.root.addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  addEventListener('keydown', kd);
  const img = (n, x, y, s, a = 1, rot = 0) => {
    if (!ready(P[n]) || s <= 0) return;
    g.save();
    g.globalAlpha *= a;
    g.translate(x, y);
    if (rot) g.rotate(rot);
    g.drawImage(P[n], -s / 2, -s / 2, s, s);
    g.restore();
  };
  const backdrop = g => {
    const l = L(),
      w2 = W2(),
      { w, h: hh } = A,
      q = g.createLinearGradient(0, 0, 0, hh);
    q.addColorStop(0, '#0b4f55');
    q.addColorStop(0.5, '#0e6a63');
    q.addColorStop(0.8, '#7d6a14');
    q.addColorStop(1, '#a97f0c');
    g.fillStyle = q;
    g.fillRect(0, 0, w, hh);
    if (!ready(P.tubule)) return;
    const iw = P.tubule.naturalWidth,
      th = l * 2;
    for (let y = 0; y < hh; y += th) {
      g.drawImage(P.tubule, 0, y, l + 0.5, th + 0.5);
      g.save();
      g.translate(w, y);
      g.scale(-1, 1);
      g.drawImage(P.tubule, iw * 0.73, 0, iw * 0.27, iw * 2, 0, 0, w2, th + 0.5);
      g.restore();
    }
  };
  const scene = dt => {
    const l = L(),
      w2 = W2(),
      { w, h: hh } = A;
    A.still(backdrop, ready(P.tubule));
    if (glow.r > 0) {
      const f = g.createLinearGradient(0, hh * 0.4, 0, hh);
      f.addColorStop(0, 'rgba(255,214,90,0)');
      f.addColorStop(1, `rgba(255,214,90,${glow.r * 0.45})`);
      g.fillStyle = f;
      g.fillRect(l, hh * 0.4, w - l - w2, hh * 0.6);
    }
    g.fillStyle = '#dff7ef';
    g.globalAlpha = 0.28;
    for (const b of drops) {
      b.y += b.v * dt;
      if (b.y > 1.02) b.y = -0.02;
      g.beginPath();
      g.arc(l + 6 + b.x * (w - l - w2 - 12), b.y * hh, b.r, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    for (const c of cells) {
      c.y -= c.v * dt * 1.6;
      if (c.y < -0.08) c.y = 1.08;
      img('rbc' + c.p, l * 0.42 * c.x + 4, c.y * hh, l * 0.19, 0.95, c.a + t * c.w);
    }
    if (glow.l > 0) {
      const f = g.createLinearGradient(0, 0, l, 0);
      f.addColorStop(0, `rgba(255,120,90,${glow.l * 0.4})`);
      f.addColorStop(1, 'rgba(255,120,90,0)');
      g.fillStyle = f;
      g.fillRect(0, 0, l, hh);
    }
    glow.l = Math.max(0, glow.l - dt * 2.4);
    glow.r = Math.max(0, glow.r - dt * 2.4);
  };
  const label = (s, x, y, size, col = '#fff', font = 'Gabarito', wt = 700) => {
    g.font = `${wt} ${size}px ${font}, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.strokeStyle = '#022c2cd0';
    g.lineWidth = 5;
    g.strokeText(s, x, y);
    g.fillStyle = col;
    g.fillText(s, x, y);
  };
  const wrap = (s, max, size) => {
    g.font = `400 ${size}px Hyper, system-ui, sans-serif`;
    const o = [''];
    for (const w of s.split(' ')) {
      const n = o.length - 1;
      if (o[n] && g.measureText(o[n] + ' ' + w).width > max) o.push(w);
      else o[n] += (o[n] ? ' ' : '') + w;
    }
    return o;
  };
  const stop = frame(dt => {
    if (over) return;
    if (ctx.go()) {
      t += dt;
      if (!cur && i < 0) next();
      if (hold > 0) hold -= dt;
    }
    if (last > 0 && t - last > 3) {
      last = -9;
      tell.hide();
    }
    g.setTransform(A.d, 0, 0, A.d, 0, 0);
    scene(dt);
    const x = mid(),
      y0 = yc(),
      S = Math.min(148, (A.w - L() - W2()) * 0.62);
    /* what comes after this one */
    for (let k = 2; k >= 1; k--) {
      const q = queue[Math.max(0, i) + k];
      if (q && (queue[Math.max(0, i)].w === q.w || k > 1))
        img(q.k, x + Math.sin(t * 0.8 + k * 2) * 12, y0 - A.h * (0.13 + k * 0.085) - S * 0.2, S * (0.42 - k * 0.09), 0.5 - k * 0.1);
    }
    if (cur) {
      cur.y += (0 - cur.y) * (1 - Math.exp(-dt * 7));
      if (hold <= 0 && cur.y > -0.05 && ctx.go()) cur.t += dt;
      const left = clamp(1 - cur.t / limit(), 0, 1),
        cx = x + cur.dx,
        cy = y0 + cur.y * A.h + Math.sin(t * 2) * 4;
      g.strokeStyle = left < 0.3 ? '#ff7a62' : '#ffffffb0';
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.globalAlpha = 0.9;
      if (limit() < 1e8) {
        g.beginPath();
        g.arc(cx, cy, S * 0.6, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
        g.stroke();
      }
      g.globalAlpha = 1;
      img(cur.k, cx, cy, S, 1, cur.dx * 0.002);
      label(K[cur.k][0], x, y0 + S * 0.6 + 34, 25);
      wrap(K[cur.k][1], A.w - L() - W2() + 26, 16.5).forEach((s, j) => label(s, x, y0 + S * 0.6 + 58 + j * 20, 16.5, '#fff3cf', 'Hyper', 400));
      if (ctx.first && i < 2) {
        const f = (t * 1.1) % 1,
          d = i ? 1 : -1;
        g.globalAlpha = Math.sin(f * Math.PI);
        label(d < 0 ? '←' : '→', x + d * (S * 0.7 + f * 34), cy + 12, 44, '#ffc94a');
        g.globalAlpha = 1;
      }
      if (cur.t > limit()) decide(false, true); // too late: the stream takes it along
    }
    /* on their way: through the wall into the blood, or down with the stream */
    gone = gone.filter(q => (q.u += dt * (q.up ? 1.7 : 1.9)) < 1.6);
    for (const q of gone) {
      const u = Math.min(1, q.u),
        e = u * u * (3 - 2 * u),
        gx = q.up ? q.sx + (L() * 0.22 - q.sx) * e : q.sx + (A.w - W2() - S * 0.3 - q.sx) * e * 0.5,
        gy = q.up ? q.sy - Math.max(0, q.u - 1) * A.h * 0.5 : q.sy + (A.h - q.sy) * e;
      img(q.k, gx, gy, S * (1 - 0.62 * e), clamp(1.6 - q.u, 0, 1) * (q.ok ? 1 : 0.75), e * (q.up ? -0.8 : 0.8));
    }
    H.set({ sc: score, n: Math.min(N, i + 1) });
    ctx.tick(score, { p: i });
  });
  return () => {
    over = true;
    stop();
    ctx.root.removeEventListener('pointerdown', down);
    ctx.root.removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    removeEventListener('keydown', kd);
    A.off();
    [note, layer, two, tell.el, H].forEach(e => e.remove());
  };
}

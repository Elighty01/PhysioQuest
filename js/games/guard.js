// Body Guard. The skin is cut and invaders walk in. Each of them has one kind of defender that can stop it.
import { h, btn, rng, shuffle, clamp } from '../ui.js';
import { hud, frame, teller, pop, pictures, ready, board2d } from './kit.js';
import * as snd from '../sound.js';

/* defender: name, what it does, what it says when it is sent to the wrong one */
const D = {
  platelets: ['Platelets', 'plug the hole', 'Platelets only plug holes in vessels and skin.'],
  neutrophil: ['Neutrophil', 'eats bacteria', 'Neutrophils hunt bacteria and swallow them.'],
  macrophage: ['Macrophage', 'clears up the dead', 'Macrophages are the cleaners. They clear up what is already dead.'],
  bcell: ['Antibodies', 'catch free viruses', 'Antibodies stick to viruses that float outside cells. They cannot look inside one.'],
  tcell: ['Killer T cell', 'kills infected cells', 'Killer T cells only touch your own cells that show a virus inside.'],
  eosinophil: ['Eosinophil', 'poisons worms', 'Eosinophils spill poison on worms, which are far too big to swallow.'],
  nkcell: ['NK cell', 'kills cancer cells', 'Natural killer cells look for your own cells that have lost their identity marks.'],
};
/* not the best choice here, but not wrong in the body either: say how it really is. defender > invader */
const HALF = {
  'macrophage>rods': 'Macrophages do eat bacteria. But neutrophils come first and in far greater numbers, so send them.',
  'bcell>rods': 'Antibodies mark bacteria, but somebody still has to eat them: the neutrophils.',
  'nkcell>infected': 'NK cells help early in a virus infection. Killer T cells then find exactly the cells that show this virus.',
  'tcell>cancer': 'Killer T cells fight cancer too, if it shows its marks. This one hides them, and that is what NK cells notice.',
  'neutrophil>debris': 'Neutrophils die in the fight and become part of the rubble. Macrophages clear it up.',
};
/* invader: name, who stops it, pictures, size, what it is, what happens when it gets through */
const E = {
  rods: [
    'Bacteria',
    'neutrophil',
    ['rods', 'cocci'],
    1,
    'Living cells that multiply in the wound. White cells called neutrophils arrive first and eat them.',
    'Bacteria reached the blood. That is how blood poisoning starts.',
  ],
  debris: [
    'Dead cells',
    'macrophage',
    ['debris'],
    1,
    'The fight leaves pus and rubble. Macrophages clean it up, and show pieces of the enemy to the rest of the army.',
    'Dead cells pile up, and the wound cannot heal.',
  ],
  virus: [
    'Virus',
    'bcell',
    ['virus'],
    0.8,
    'A virus is not alive on its own. While it floats free, antibodies can stick to it and stop it from entering a cell.',
    'The virus reached the blood and can now travel to every organ.',
  ],
  infected: [
    'Infected cell',
    'tcell',
    ['infected'],
    1.15,
    'This is one of your own cells, turned into a virus factory. Antibodies cannot get in. A killer T cell must destroy it.',
    'The infected cell burst and set a thousand viruses free.',
  ],
  worm: [
    'Worm',
    'eosinophil',
    ['worm'],
    1.35,
    'A parasite, a giant next to a cell. Eosinophils surround it and pour poison on it.',
    'The worm found a vessel. Now it can settle in the lungs or the gut.',
  ],
  cancer: [
    'Cancer cell',
    'nkcell',
    ['cancer'],
    1.1,
    'One of your own cells that no longer obeys and hides its identity. Natural killer cells notice exactly that.',
    'The cancer cell slipped into the blood and may grow somewhere else.',
  ],
};
const ORDER = ['rods', 'debris', 'virus', 'infected', 'worm', 'cancer'],
  N = 39; // and the plug makes forty
export function start(ctx) {
  const R = rng('guard' + ctx.seed),
    A = board2d(ctx.root),
    g = A.g,
    P = pictures(['tissue', 'vessel', 'cut', 'rbc0', 'rbc1', 'rbc2', 'cocci', ...Object.keys(D), ...ORDER]),
    H = hud({ sc: 'points', n: `of ${N + 1}` }),
    tell = teller(ctx.root),
    layer = h('div', { style: { position: 'absolute', inset: 0, 'pointer-events': 'none', 'z-index': 5 } }),
    crew = h('div.crew');
  ctx.hud.prepend(H);
  ctx.root.append(layer, crew);
  /* who comes, in which order: every wave brings one new kind, then all of them mixed */
  const plan = [];
  ORDER.forEach((k, w) => {
    const old = ORDER.slice(0, w),
      l = [k, k, k, ...Array.from({ length: Math.min(2, w) }, () => old[Math.floor(R() * w)])];
    shuffle(l, R).forEach((x, i) => plan.push({ k: x, w, card: i === 0 ? k : 0 }));
  });
  while (plan.length < N) plan.push({ k: ORDER[Math.floor(R() * ORDER.length)], w: 6 });
  const list = [],
    out = [],
    dots = [];
  let i = 0,
    t = 0,
    next = 0.4,
    score = 0,
    stopped = 0,
    wrong = 0,
    through = 0,
    over = false,
    pause = true,
    gap = 1,
    hurt = 0,
    card = null,
    said = -9,
    busy = {};
  const flow = Array.from({ length: 15 }, (_, j) => ({ x: R() * 1.2, y: 0.24 + R() * 0.5, v: 0.1 + R() * 0.06, p: j % 3, a: R() * 6 })),
    size = () => Math.min(92, A.w * 0.22),
    top = () => ctx.top + 8,
    skin = () => Math.min(A.w * 0.383, A.h * 0.24), // height of the picture of the cut
    vesselH = () => Math.min(A.w * 0.3, 120),
    floor = () => A.h - crewH - vesselH() * 0.92;
  let crewH = 190;
  const ro = new ResizeObserver(() => {
    crewH = crew.offsetHeight + 10;
    tell.el.style.bottom = `calc(${crewH + 8}px + var(--sb))`; // over the vessel, where nothing needs a tap
  });
  ro.observe(crew);
  const show = {}; // buttons of those who are already on duty
  const enlist = k => {
    if (show[k]) return;
    const b = h('button', { type: 'button' }, h('img', { src: `art/${k}.webp`, alt: '' }), h('b', D[k][0]), h('small', D[k][1]));
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      send(k);
    });
    b.addEventListener('click', e => e.detail === 0 && send(k));
    show[k] = b;
    crew.append(b);
    b.animate?.(
      [
        { scale: 0.6, opacity: 0 },
        { scale: 1, opacity: 1 },
      ],
      300,
    );
  };
  const brief = (k, fresh) => {
    pause = true;
    const e = E[k],
      go = () => {
        clearTimeout(late);
        card?.remove();
        card = null;
        pause = false;
        t = Math.max(t, next - 0.2);
      },
      late = ctx.room ? setTimeout(go, 7000) : 0; // others are playing too
    card = h(
      'div.brief',
      h('div', h('img', { src: `art/${e[2][0]}.webp`, alt: '' }), h('span', '→'), h('img', { src: `art/${e[1]}.webp`, alt: '' })),
      h('h2', fresh ? `New: ${e[0].toLowerCase()}` : e[0]),
      h('p', e[4]),
      btn('Ready', go, { kind: 'red' }),
    );
    ctx.root.append(card);
    enlist(e[1]);
    card.querySelector('.btn').focus({ preventScroll: true });
    snd.alarm();
  };
  const spawn = () => {
    const q = plan[i++],
      e = E[q.k],
      lane = (R() - 0.5) * 0.66;
    list.push({
      ...q,
      id: i,
      pic: e[2][Math.floor(R() * e[2].length)],
      x: 0.5 + (R() - 0.5) * 0.1,
      tx: 0.5 + lane,
      y: 0,
      ph: R() * 6,
      v: (0.076 + 0.0021 * i) * (0.9 + R() * 0.2) * (q.k === 'worm' ? 0.85 : 1),
      s: e[3],
      try: 0,
    });
  };
  const place = q => {
    const y0 = top() + skin() * 0.35,
      y = y0 + (floor() - y0) * q.y;
    return [(q.x + (q.tx - q.x) * Math.min(1, q.y * 2.6)) * A.w + Math.sin(t * 1.3 + q.ph) * 7, y];
  };
  const send = k => {
    if (over || !ctx.go() || card) return;
    const b = show[k],
      now = performance.now();
    if (now < (busy[k] || 0)) return;
    if (k === 'platelets') {
      if (gap < 1) return tell.say('info', 'The cut is already closed', D.platelets[2]);
      gap = 0.999;
      score += 25;
      stopped++;
      pop(layer, ctx.root.clientWidth / 2, top() + skin() * 0.6, '+25');
      snd.good();
      tell.say('ok', 'The plug holds', 'Platelets stick together and to the edges. Threads of fibrin make the plug firm.');
      said = t;
      b.classList.add('used');
      setTimeout(() => {
        if (over) return;
        b.remove(); // their work is done
        brief(ORDER[0]);
      }, 2300);
      return;
    }
    const free = list.filter(q => !q.hit).sort((a, b) => b.y - a.y),
      own = free.find(q => E[q.k][1] === k),
      q = own || free[0];
    busy[k] = now + (own ? 260 : 900);
    if (!q) return;
    const [x] = place(q);
    out.push({ k, q, ok: !!own, u: 0, x: clamp(x + (R() - 0.5) * 60, 40, A.w - 40), y: floor() + vesselH() * 0.4 });
    if (own) {
      q.hit = 1;
      snd.whoosh();
    } else {
      q.try++;
      wrong++;
      b.animate?.([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 110, iterations: 2 });
    }
  };
  const arrive = o => {
    const q = o.q,
      e = E[q.k];
    if (o.ok) {
      const p = Math.round((q.try ? 0.5 : 1) * (14 + 11 * clamp(1.15 - q.y * 1.25, 0, 1)));
      score += p;
      stopped++;
      const [x, y] = place(q);
      pop(layer, (ctx.root.clientWidth - A.w) / 2 + x, y - 34, '+' + p);
      snd.tone(480 + stopped * 9, 0.1, 0.12, 'triangle');
      for (let j = 0; j < 14; j++)
        dots.push({
          x,
          y,
          a: R() * 6.28,
          v: 40 + R() * 90,
          l: 1,
          c: { neutrophil: '#e9a3c6', macrophage: '#a7cdf4', bcell: '#ffd257', tcell: '#ff9a55', eosinophil: '#ff6a2c', nkcell: '#ff3f6c' }[o.k],
        });
      if (t - said > 2.4) tell.hide();
    } else {
      snd.bad();
      snd.buzz(40);
      said = t;
      const half = HALF[`${o.k}>${q.k}`];
      tell.say('no', half ? `${e[0]}: not the first choice` : `${e[0]}: wrong defender`, half || D[o.k][2]);
      ctx.miss(`${e[0]}: send ${{ bcell: 'antibodies' }[e[1]] || 'the ' + D[e[1]][0]}`, e[4], 'blood');
    }
    ctx.tick(score, { p: i }, true);
  };
  const pic = (n, x, y, s, o = {}) => {
    if (!ready(P[n]) || s < 1) return;
    g.save();
    g.globalAlpha = o.a ?? 1;
    g.translate(x, y);
    if (o.r) g.rotate(o.r);
    if (o.sx) g.scale(o.sx, 1 / o.sx);
    g.drawImage(P[n], -s / 2, -s / 2, s, s);
    g.restore();
  };
  const backdrop = g => {
    const { w, h: hh } = A,
      v = vesselH(),
      f = floor(),
      sk = skin(),
      y0 = top();
    g.fillStyle = '#7a2f2a';
    g.fillRect(0, 0, w, hh);
    if (ready(P.tissue)) {
      const a = P.tissue.naturalWidth / P.tissue.naturalHeight,
        ih = Math.max(hh, w / a);
      g.drawImage(P.tissue, (w - ih * a) / 2, (hh - ih) / 2, ih * a, ih);
    }
    const q = g.createLinearGradient(0, 0, 0, hh);
    q.addColorStop(0, 'rgba(52,10,18,.35)');
    q.addColorStop(0.5, 'rgba(60,12,20,.62)');
    q.addColorStop(1, 'rgba(40,6,12,.9)');
    g.fillStyle = q;
    g.fillRect(0, 0, w, hh);
    /* the skin with the cut, and daylight above it */
    const sky = g.createLinearGradient(0, 0, 0, y0 + sk * 0.55);
    sky.addColorStop(0, '#04413f');
    sky.addColorStop(1, '#0e6a63');
    g.beginPath();
    g.rect(0, 0, w, y0 + sk * 0.16);
    g.moveTo(w * 0.36, y0);
    g.lineTo(w * 0.64, y0);
    g.lineTo(w * 0.6, y0 + sk * 0.72);
    g.quadraticCurveTo(w * 0.5, y0 + sk * 0.95, w * 0.4, y0 + sk * 0.72);
    g.fillStyle = sky;
    g.fill();
    if (ready(P.cut)) g.drawImage(P.cut, 0, y0, w, sk);
    /* the vessel that must stay clean */
    if (ready(P.vessel)) {
      const vw = v * (P.vessel.naturalWidth / P.vessel.naturalHeight);
      for (let x = 0; x < w; x += vw - 0.5) g.drawImage(P.vessel, x, f, vw, v);
    }
    g.fillStyle = '#7a1512';
    g.fillRect(0, f + v * 0.93, w, hh);
  };
  const scene = dt => {
    const w = A.w,
      v = vesselH(),
      f = floor(),
      sk = skin(),
      y0 = top();
    A.still(backdrop, ready(P.tissue) && ready(P.cut) && ready(P.vessel), f | 0);
    if (gap < 1) {
      gap = Math.max(0, gap - dt * 1.3);
      const n = 9;
      for (let j = 0; j < n; j++) {
        const u = clamp((1 - gap) * 1.6 - j * 0.06, 0, 1),
          x = w * (0.395 + (0.21 * (j % 5)) / 4),
          y = y0 + sk * (0.36 + 0.22 * ((j / 5) | 0) + (j % 2) * 0.09);
        pic('platelets', x, y + (1 - u) * 130, w * 0.115 * (0.6 + u * 0.4), { a: u, r: j });
      }
    }
    for (const c of flow) {
      c.x = (c.x + c.v * dt * 1.7) % 1.2;
      pic('rbc' + c.p, (c.x - 0.1) * w, f + v * (0.22 + c.y * 0.72), v * 0.24, { r: c.a + t * c.v * 6 });
    }
    if (hurt > 0) {
      g.fillStyle = `rgba(255,60,30,${hurt * 0.5})`;
      g.fillRect(0, f, w, v);
      hurt = Math.max(0, hurt - dt * 1.4);
    }
  };
  const yShape = (x, y, r, s) => {
    g.save();
    g.translate(x, y);
    g.rotate(r);
    g.strokeStyle = '#ffd257';
    g.lineWidth = s * 0.22;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, s * 0.6);
    g.lineTo(0, 0);
    g.lineTo(-s * 0.45, -s * 0.5);
    g.moveTo(0, 0);
    g.lineTo(s * 0.45, -s * 0.5);
    g.stroke();
    g.restore();
  };
  const finish = () => {
    if (over) return;
    over = true;
    ctx.finish({
      score,
      lines: [
        `${stopped} of ${N + 1} stopped${wrong ? `, ${wrong} sent to the wrong one` : ', and never the wrong defender'}.`,
        through ? `${through} reached the blood.` : 'Nothing reached the blood. The wound heals.',
      ],
    });
  };
  enlist('platelets');
  if (ctx.first) enlist('neutrophil');
  let begun = false;
  const stop = frame((dt, now) => {
    if (over) return;
    if (ctx.go() && !begun) {
      begun = true;
      tell.say('info', 'The skin is cut', 'First stop the leak. Tap Platelets.');
      show.platelets.classList.add('hint');
    }
    const run = ctx.go() && !pause;
    t += run || card ? (card ? 0 : dt) : dt;
    if (run) {
      if (i < plan.length && (t >= next || !list.length)) {
        const q = plan[i];
        if (q.card && q.w && !q.seen) {
          q.seen = 1;
          if (!list.length) brief(q.card, true);
          else q.seen = 0; // finish the last ones first
        } else {
          spawn();
          next = t + clamp(2.5 - i * 0.046, 0.8, 2.5) * (0.85 + R() * 0.3);
        }
      }
      for (const q of list) if (!q.hit) q.y += q.v * dt;
      for (const q of list)
        if (!q.hit && q.y >= 1) {
          q.dead = 1;
          through++;
          hurt = 1;
          said = t;
          snd.bad();
          snd.buzz(80);
          tell.say('no', `${E[q.k][0]} got through`, E[q.k][5]);
          ctx.miss(`${E[q.k][0]}: send ${{ bcell: 'antibodies' }[E[q.k][1]] || 'the ' + D[E[q.k][1]][0]}`, E[q.k][4], 'blood');
        }
    }
    g.setTransform(A.d, 0, 0, A.d, 0, 0);
    scene(dt);
    const S = size();
    for (const q of list) {
      const [x, y] = place(q),
        a = q.gone ? clamp(1 - q.gone, 0, 1) : 1,
        s = S * q.s * (q.gone ? 1 - q.gone * 0.75 : Math.min(1, 0.55 + q.y * 5));
      pic(q.pic, x, y, s, { a, r: Math.sin(t * 0.9 + q.ph) * 0.22 + (q.gone || 0) * 1.4, sx: 1 + Math.sin(t * 3 + q.ph) * 0.03 });
      if (!q.hit && !q.dead) {
        g.font = '700 15px Hyper, system-ui, sans-serif';
        g.textAlign = 'center';
        g.lineWidth = 4;
        g.lineJoin = 'round';
        g.strokeStyle = '#2a060ce0';
        g.strokeText(E[q.k][0], x, y + s * 0.5 + 15);
        g.fillStyle = q.y > 0.72 ? '#ffb09f' : '#fff';
        g.fillText(E[q.k][0], x, y + s * 0.5 + 15);
      }
      if (q.gone !== undefined) q.gone += dt * 1.7;
    }
    for (const o of out) {
      const [tx, ty] = place(o.q),
        u0 = o.u;
      o.u += dt * 1.9;
      const e = clamp(o.u, 0, 1),
        k = e * e * (3 - 2 * e),
        x = o.x + (tx - o.x) * k,
        y = o.y + (ty - o.y) * k,
        after = Math.max(0, o.u - 1);
      if (u0 < 1 && o.u >= 1) {
        arrive(o);
        if (o.ok) o.q.gone = 0;
      }
      if (o.k === 'bcell') {
        pic('bcell', o.x, o.y - Math.sin(Math.min(1, o.u) * 3.14) * 16, S * 0.9, { a: clamp(2.2 - o.u, 0, 1) });
        for (let j = 0; j < 5; j++) {
          const w = clamp(o.u * 1.25 - j * 0.05, 0, 1),
            a = j * 1.26 + 0.4;
          if (o.ok || o.u < 1)
            yShape(
              o.x + (tx + Math.cos(a) * S * 0.36 - o.x) * w,
              o.y + (ty + Math.sin(a) * S * 0.36 - o.y) * w,
              a + 1.57,
              S * 0.17 * (1 - after * 0.6),
            );
        }
      } else if (o.ok)
        pic(o.k, x, y - after * 26, S * (1.12 + Math.sin(Math.min(1, after * 2.4) * 3.14) * 0.22), {
          a: clamp(1.7 - after * 1.5, 0, 1),
          r: Math.sin(o.u * 4) * 0.12,
        });
      else pic(o.k, x + after * 60 * (o.x < A.w / 2 ? -1 : 1), y + after * 190, S * 1.05, { a: clamp(1 - after * 1.1, 0, 1), r: after * 2 });
    }
    for (const p of dots) {
      p.l -= dt * 1.5;
      g.globalAlpha = clamp(p.l, 0, 1);
      g.fillStyle = p.c;
      g.beginPath();
      g.arc(p.x + Math.cos(p.a) * p.v * (1 - p.l), p.y + Math.sin(p.a) * p.v * (1 - p.l), 3.4, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    for (let j = list.length - 1; j >= 0; j--) if (list[j].dead || list[j].gone > 1) list.splice(j, 1);
    for (let j = out.length - 1; j >= 0; j--) if (out[j].u > 2.2) out.splice(j, 1);
    for (let j = dots.length - 1; j >= 0; j--) if (dots[j].l <= 0) dots.splice(j, 1);
    if (said > 0 && t - said > 4) {
      said = -9;
      tell.hide();
    }
    /* the first time, the right button glows until it is used */
    const lead = ctx.first && list.filter(q => !q.hit).sort((a, b) => b.y - a.y)[0];
    for (const k in show) show[k].classList.toggle('hint', k === 'platelets' ? gap === 1 && ctx.go() : !!lead && lead.id < 4 && E[lead.k][1] === k);
    H.set({ sc: score, n: stopped + through });
    ctx.tick(score, { p: i });
    ctx.probe?.(
      gap === 1
        ? 'platelets'
        : card
          ? 'card'
          : (() => {
              const q = list.filter(q => !q.hit).sort((a, b) => b.y - a.y)[0];
              return q ? E[q.k][1] : null;
            })(),
    );
    if (i >= plan.length && !list.length && !out.some(o => o.u < 1)) finish();
  });
  return () => {
    over = true;
    stop();
    ro.disconnect();
    A.off();
    [layer, crew, tell.el, H, card].forEach(e => e?.remove());
  };
}

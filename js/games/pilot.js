// Body Pilot. A line crawls across the screen: body heat, sugar, pressure, carbon dioxide, and then the voltage of a
// nerve and of the heart. One button pushes it up, the other pulls it down. Stay in the green. Five flights a game.
import { h, btn, rng, shuffle, clamp } from '../ui.js';
import { hud, frame, theatre, teller } from './kit.js';
import { step } from '../content.js';
import { stage } from '../stage.js';
import * as snd from '../sound.js';

const LONG = 20; // seconds in the air
/* up, down: name and what it does. push: how strongly the outside world pulls, in band widths a second. [from, to, name, push] */
const FLIGHTS = {
  heat: {
    title: 'Body heat',
    unit: '°C',
    mid: 37,
    half: 0.5,
    up: ['Shiver', 'makes heat'],
    down: ['Sweat', 'gives heat away'],
    view: 'skinblock:front | live heat=0',
    act: { up: { heat: -1 }, down: { heat: 1 }, no: { heat: 0 } },
    first: 'Muscles that shiver make heat. Sweat that dries takes heat away.',
    events: [
      ['Cold rain', -1.1],
      ['Up the stairs', 1.2],
      ['Icy wind', -1.4],
      ['Hot sun', 1.1],
      ['Running for the bus', 1.6],
      ['A cold shower', -1.3],
    ],
    after: 'Your hypothalamus does this all day and never lets go of the stick.',
    mod: 'whole',
  },
  sugar: {
    title: 'Blood sugar',
    unit: 'mmol/L',
    mid: 5.5,
    half: 1.4,
    up: ['Glucagon', 'lets sugar out of the liver'],
    down: ['Insulin', 'lets sugar into the cells'],
    view: 'gut:stomach | hide colon jejunum ileum rectum appendix | ghost liver | focus pancreas',
    first: 'Both hormones come from the pancreas. Food pushes sugar up, work pulls it down.',
    events: [
      ['Rice and stew', 1.2],
      ['Football', -1.4],
      ['A cola', 1.9],
      ['No breakfast', -0.9],
      ['Birthday cake', 1.6],
      ['A long walk', -1],
    ],
    after: 'In type 1 diabetes the insulin button is gone. People have to press it with a needle.',
    mod: 'hormones',
  },
  pressure: {
    title: 'Mean blood pressure',
    unit: 'mmHg',
    mid: 93,
    half: 13,
    up: ['Tighten', 'narrow vessels, faster heart'],
    down: ['Loosen', 'wide vessels, slower heart'],
    view: 'body:home | only heart arteries veins | ghost skin | live flow beat=70',
    act: { up: { flow: 1, beat: 112 }, down: { flow: 1, beat: 54 }, no: { flow: 1, beat: 70 } },
    first: 'Sympathetic nerves tighten the vessels and drive the heart. The vagus nerve slows it. At 120 over 80 the mean pressure is 93.',
    events: [
      ['Up from bed', -1.6],
      ['A fright', 1.7],
      ['A hot bath', -1.1],
      ['Lifting a sack', 1.6],
      ['A cut, some blood lost', -1.4],
      ['Bad news', 1.2],
    ],
    after: 'Stretch sensors in your neck send the news to the brainstem with every single heartbeat.',
    mod: 'vessels',
  },
  breath: {
    title: 'Carbon dioxide',
    unit: 'mmHg',
    mid: 40,
    half: 4,
    up: ['Breathe less', 'the gas stays in'],
    down: ['Breathe more', 'the gas goes out'],
    view: 'lungs:home | live breathe=13',
    act: { up: { breathe: 5 }, down: { breathe: 32, depth: 1.7 }, no: { breathe: 13 } },
    first: 'Your cells make carbon dioxide all the time. Breathing out is the only quick way to get rid of it.',
    events: [
      ['Climbing a hill', 1.5],
      ['A nervous moment', -1.3],
      ['Carrying water', 1.4],
      ['Deep sleep', 0.8],
      ['Blowing up balloons', -1.6],
      ['Sprint', 1.8],
    ],
    after: 'This is why you breathe without thinking: carbon dioxide itself is the signal.',
    mod: 'lungs',
  },
  nerve: {
    title: 'A nerve impulse',
    unit: 'mV',
    path: [
      [0, -70],
      [0.12, -70],
      [0.24, -56],
      [0.4, 30],
      [0.62, -82],
      [0.8, -72],
      [1, -70],
    ],
    lap: 6.6,
    span: [-112, 60],
    room: 26,
    rest: -70,
    up: ['Sodium in', 'pushes the voltage up'],
    down: ['Potassium out', 'pulls the voltage down'],
    view: 'membrane:side | live ions pump',
    act: { up: { ions: 1, na: 1 }, down: { ions: 1, k: 1 }, no: { ions: 1, pump: 1 } },
    first: 'Sodium carries plus charges in: up. Potassium carries them out: down. Follow the green road.',
    after: 'A real impulse is over in two thousandths of a second. You flew it two thousand times slower.',
    mod: 'nerve',
  },
  heart: {
    title: 'A heartbeat, from inside a cell',
    unit: 'mV',
    path: [
      [0, -88],
      [0.1, -88],
      [0.17, 25],
      [0.24, 6],
      [0.56, -4],
      [0.72, -80],
      [0.8, -88],
      [1, -88],
    ],
    lap: 8.4,
    span: [-120, 56],
    room: 27,
    rest: -88,
    up: ['Sodium and calcium in', 'push the voltage up'],
    down: ['Potassium out', 'pulls the voltage down'],
    view: 'heart:home | live beat=0',
    act: { up: { beat: 58 }, down: { beat: 30 }, no: { beat: 9 } },
    first: 'Up like a nerve, but then a long high road: calcium in and potassium out hold each other. Tap both in turn.',
    after: 'The long plateau makes the heart squeeze slowly and stops it from cramping.',
    mod: 'heart',
  },
};
/* one moment of flight: a is the button (1 up, -1 down), w what the outside world does. Returns the new [value, speed] */
export const fly = (F, v, vel, a, w, dt, both) => {
  if (F.path) {
    const pull = a ? a * 265 : (F.rest - v) * (F.lap > 7 ? 0.75 : 1); // with no gate open the cell drifts back to rest
    vel += (pull - vel) * (1 - Math.exp(-dt * (a ? 5 : 16))); // gates open slowly and shut fast
    if (both) vel *= 1 - Math.min(1, dt * 9);
    return [clamp(v + vel * dt * 0.62, F.span[0] + 4, F.span[1] - 4), vel];
  }
  vel += (w * 1.16 + a * 2.5 - v * 0.05 - vel) * (1 - Math.exp(-dt * 4.6));
  return [clamp(v + vel * dt, -2.6, 2.6), vel];
};
/* the green road gets narrower as the flight goes on */
export const wide = (F, t) => (F.path ? F.room : 1 - 0.42 * clamp((t - 4) / 12, 0, 1));
export const plan = seed => {
  const l = shuffle(['heat', 'sugar', 'pressure', 'breath'], rng('fly' + seed));
  return [...l.slice(0, 3), 'nerve', 'heart'];
};
export function start(ctx) {
  const list = plan(ctx.seed),
    H = hud({ sc: 'points', n: 'of 5' }),
    box = h('div.scene.low'),
    T = theatre(box, { tagTop: ctx.top }),
    c = h('canvas.c2.air'),
    g = c.getContext('2d'),
    title = h('div.order.fly', h('b'), h('span')),
    tell = teller(ctx.root, { bottom: 'calc(112px + var(--sb))' }),
    bD = h('button', { type: 'button', style: { background: '#2a62b8' } }, h('span'), h('small')),
    bU = h('button', { type: 'button', style: { background: '#b8451a' } }, h('span'), h('small')),
    two = h('div.two.hold', bU, bD);
  ctx.hud.prepend(H);
  ctx.root.classList.add('sky');
  ctx.root.append(box, c, title, two);
  let i = -1,
    F = null,
    R = null,
    t = 0,
    score = 0,
    good = 0,
    v = 0, // the line, in band widths from the middle (or in millivolts)
    vel = 0,
    flying = false,
    over = false,
    trail = [],
    ev = [],
    press = { up: 0, down: 0 },
    used = { up: 0, down: 0 },
    was = '',
    marks = [],
    W = 0,
    Hh = 0,
    card = null;
  const size = () => {
      W = c.clientWidth;
      Hh = c.clientHeight;
      const d = Math.min(2, devicePixelRatio || 1);
      c.width = Math.round(W * d);
      c.height = Math.round(Hh * d);
      g.setTransform(d, 0, 0, d, 0, 0);
    },
    ro = new ResizeObserver(size);
  ro.observe(c);
  size();
  /* the middle of the green road at a moment, and its half width, both in the units of the flight */
  const curve = x => {
      const P = F.path,
        u = (((x / F.lap) % 1) + 1) % 1;
      let k = 0;
      while (k < P.length - 2 && P[k + 1][0] <= u) k++;
      const [a, y0] = P[k],
        [b, y1] = P[k + 1],
        s = clamp((u - a) / (b - a), 0, 1);
      return y0 + (y1 - y0) * (s * s * (3 - 2 * s));
    },
    road = x => (F.path ? [curve(x), F.room] : [0, wide(F, x)]),
    push = x => ev.reduce((a, [f, to, , p]) => a + (x >= f && x <= to ? p * Math.sin((Math.PI * (x - f)) / (to - f)) : 0), 0),
    lo = () => (F.path ? F.span[0] : -2.7),
    hi = () => (F.path ? F.span[1] : 2.7),
    num = (q, d) => q.toFixed(d).replace('-', '−'),
    shown = () => (F.path ? num(v, 0) : num(F.mid + v * F.half, F.half < 2 ? 1 : 0));
  const board = () => {
    if (over) return;
    i++;
    if (i >= list.length) return finish();
    F = FLIGHTS[list[i]];
    R = rng(`${list[i]}${ctx.seed}`);
    t = good = vel = 0;
    trail = [];
    used = { up: 0, down: 0 };
    v = F.path ? F.rest : 0;
    ev = [];
    if (!F.path) {
      let x = 2.2;
      for (const [n, p] of shuffle(F.events, R)) {
        const d = 3.4 + R() * 1.4;
        if (x + d > LONG + 1) break;
        ev.push([x, x + d, n, p]);
        x += d * 0.94;
      }
    }
    title.children[0].textContent = F.title;
    title.children[1].textContent = F.path ? 'Follow the green road.' : 'Keep the line in the green.';
    bU.children[0].textContent = F.up[0];
    bU.children[1].textContent = F.up[1];
    bD.children[0].textContent = F.down[0];
    bD.children[1].textContent = F.down[1];
    T.show(step(F.view, 'body'));
    was = '';
    const go = () => {
      clearTimeout(late);
      if (over) return;
      card?.remove();
      card = null;
      flying = true;
      snd.beep();
    };
    const late = ctx.room ? setTimeout(go, 9000) : 0;
    card?.remove();
    card = h(
      'div.brief',
      h('p.what', `Flight ${i + 1} of 5`),
      h('h2', F.title),
      h('p', F.first),
      h('div.pair', h('span.u', '▲ ', F.up[0]), h('span.d', '▼ ', F.down[0])),
      btn('Take off', go, { kind: 'red', icon: 'go' }),
    );
    ctx.root.append(card);
    card.querySelector('.btn').focus({ preventScroll: true });
    H.set({ sc: score, n: i + 1 });
  };
  const land = () => {
    flying = false;
    press = { up: 0, down: 0 };
    const share = clamp(good / LONG, 0, 1),
      p = Math.round(200 * clamp((share - 0.1) / 0.84, 0, 1));
    score += p;
    marks.push([F, p]);
    if (p < 130) ctx.miss(`${F.title}: ${F.up[0].toLowerCase()} or ${F.down[0].toLowerCase()}`, `${F.first} ${F.after}`, F.mod);
    p > 120 ? snd.good() : snd.tick();
    ctx.tick(score, { p: i + 1 }, true);
    H.set({ sc: score });
    const next = () => {
        clearTimeout(late);
        board();
      },
      late = ctx.room ? setTimeout(next, 9000) : 0;
    card = h(
      'div.brief',
      h('p.what', F.title),
      h('b.num', `+${p}`),
      h('p', `${Math.round(share * 100)}% of the time in the green. ${F.after}`),
      btn(i + 1 < list.length ? 'Next flight' : 'Land', next, { kind: 'red', icon: 'next' }),
    );
    ctx.root.append(card);
    card.querySelector('.btn').focus({ preventScroll: true });
    if (list[i + 1]) T.ahead(step(FLIGHTS[list[i + 1]].view, 'body').model);
  };
  const finish = () => {
    if (over) return;
    over = true;
    const best = [...marks].sort((a, b) => b[1] - a[1])[0];
    ctx.finish({
      score,
      lines: [
        `Best flight: ${best[0].title.toLowerCase()}, ${best[1]} of 200.`,
        'Your brainstem flies all of these at the same time, even while you sleep.',
      ],
    });
  };
  const hold = (k, on) => e => {
    e.preventDefault();
    press[k] = on;
    (k === 'up' ? bU : bD).classList.toggle('down', !!on);
    if (on && flying) {
      used[k]++;
      snd.tone(k === 'up' ? 520 : 330, 0.05, 0.05, 'triangle');
    }
  };
  const pairs = [
    [bU, 'up'],
    [bD, 'down'],
  ];
  for (const [b, k] of pairs) {
    b.addEventListener('pointerdown', e => {
      b.setPointerCapture?.(e.pointerId);
      hold(k, 1)(e);
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, hold(k, 0));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  const keyOf = e => (e.key === 'ArrowUp' || e.key === 'w' ? 'up' : e.key === 'ArrowDown' || e.key === 's' ? 'down' : null),
    kd = e => {
      const k = keyOf(e);
      if (!k) return;
      if (e.repeat) return e.preventDefault();
      hold(k, 1)(e);
    },
    ku = e => keyOf(e) && hold(keyOf(e), 0)(e);
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);
  const text = (s, x, y, px, col = '#fff', al = 'left', wt = 600) => {
    g.font = `${wt} ${px}px Hyper, system-ui, sans-serif`;
    g.textAlign = al;
    g.fillStyle = col;
    g.fillText(s, x, y);
  };
  const draw = () => {
    if (!F || !W) return;
    const X0 = W * 0.3,
      pps = W * 0.125, // pixels for one second
      y = q => Hh - 12 - ((q - lo()) / (hi() - lo())) * (Hh - 24),
      at = x => X0 + (x - t) * pps;
    g.clearRect(0, 0, W, Hh);
    /* the green road */
    const n = Math.ceil(W / 5);
    g.beginPath();
    for (let k = 0; k <= n; k++) {
      const [m, r] = road(t + (k * 5 - X0) / pps);
      g.lineTo(k * 5, y(m + r));
    }
    for (let k = n; k >= 0; k--) {
      const [m, r] = road(t + (k * 5 - X0) / pps);
      g.lineTo(k * 5, y(m - r));
    }
    g.closePath();
    g.fillStyle = 'rgba(64,196,128,.34)';
    g.fill();
    g.strokeStyle = 'rgba(143,227,168,.75)';
    g.lineWidth = 2;
    g.stroke();
    if (F.path)
      for (const m of [0, F.rest])
        (text(`${num(m, 0)} mV`, 8, y(m) - 5, 13, '#bcd8d2'),
          (g.strokeStyle = '#ffffff24'),
          (g.lineWidth = 1),
          g.beginPath(),
          g.moveTo(0, y(m)),
          g.lineTo(W, y(m)),
          g.stroke());
    else for (const m of [1, -1]) text(`${(F.mid + m * F.half).toFixed(F.half < 2 ? 1 : 0)}`, 8, y(m) + (m > 0 ? -5 : 16), 13, '#bcd8d2');
    /* what is coming */
    for (const [f, to, name, p] of ev) {
      const a = at(f),
        b = at(to);
      if (b < 0 || a > W) continue;
      const u = p > 0,
        yy = u ? Hh - 8 : 8,
        q = g.createLinearGradient(0, u ? Hh : 0, 0, u ? Hh - 60 : 60);
      q.addColorStop(0, u ? 'rgba(255,122,70,.55)' : 'rgba(90,160,255,.55)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(a, u ? Hh - 60 : 0, b - a, 60);
      text(`${u ? '▲' : '▼'} ${name}`, clamp(a + 6, 6, Math.max(6, b - 100)), u ? yy - 3 : yy + 14, 15, '#fff', 'left', 700);
    }
    /* others in the room, and my own trail */
    const inside = Math.abs(v - road(t)[0]) <= road(t)[1],
      col = inside ? '#ffd257' : '#ff7a62';
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = col;
    g.lineWidth = 4;
    g.beginPath();
    trail.forEach(([x, q], k) => (k ? g.lineTo(at(x), y(q)) : g.moveTo(at(x), y(q))));
    g.lineTo(X0, y(v));
    g.stroke();
    for (const m of ctx.mates())
      if (m.f === i && isFinite(m.v))
        (g.beginPath(),
          g.arc(X0, y(clamp(+m.v, lo(), hi())), 6, 0, 7),
          (g.fillStyle = '#ffffff70'),
          g.fill(),
          text(m.n, X0 - 11, y(+m.v) + 5, 13, '#ffffffb0', 'right'));
    g.beginPath();
    g.arc(X0, y(v), 11, 0, 7);
    g.fillStyle = col;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#fff';
    g.stroke();
    text(`${shown()} ${F.unit}`, X0 + 18, clamp(y(v) + 6, 18, Hh - 8), 18, '#fff', 'left', 700);
    /* how much of the flight is left */
    g.fillStyle = '#ffffff26';
    g.fillRect(0, Hh - 4, W, 4);
    g.fillStyle = '#ffd257';
    g.fillRect(0, Hh - 4, W * clamp(t / LONG, 0, 1), 4);
  };
  let begun = false;
  const stop = frame(dt => {
    if (over) return;
    if (ctx.go() && !begun) {
      begun = true;
      board();
    }
    if (flying && ctx.go()) {
      t += dt;
      const a = press.up - press.down;
      [v, vel] = fly(F, v, vel, a, F.path ? 0 : push(t), dt, press.up && press.down);
      const [m, r] = road(t),
        off = Math.abs(v - m) / r;
      if (off <= 1) good += dt;
      else if (off < 1.5) good += dt * (1.5 - off) * 0.8;
      trail.push([t, v]);
      if (trail.length > 260) trail.shift();
      /* help on the first flights: say which button when the line leaves the green */
      if (ctx.first && i < 2 && off > 1.02 && !tell.on) {
        tell.on = 1;
        tell.say('info', v > m ? `Too high: hold ${F.down[0]}` : `Too low: hold ${F.up[0]}`, v > m ? F.down[1] : F.up[1]);
      } else if (tell.on && off < 0.7) {
        tell.on = 0;
        tell.hide();
      }
      const k = a > 0 ? 'up' : a < 0 ? 'down' : 'no';
      if (k !== was && F.act && T.ok && stage.model?.name === step(F.view, 'body').model) {
        was = k;
        stage.setLive(F.act[k]);
      }
      ctx.probe?.(v > m + r * 0.25 ? 'down' : v < m - r * 0.25 ? 'up' : 'no');
      ctx.tick(score + Math.round((200 * good) / LONG), { f: i, v: +v.toFixed(2) });
      if (t >= LONG) {
        tell.hide();
        tell.on = 0;
        land();
      }
    }
    draw();
  });
  return () => {
    over = true;
    stop();
    ro.disconnect();
    removeEventListener('keydown', kd);
    removeEventListener('keyup', ku);
    T.off();
    ctx.root.classList.remove('sky');
    [box, c, title, two, tell.el, card, H].forEach(e => e?.remove());
  };
}

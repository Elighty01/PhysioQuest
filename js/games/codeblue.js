// Code Blue: the patient’s reflexes are gone and players run the organs. The host’s device runs the body; everyone sends their settings.
import { h, chip, rng, shuffle, clamp, toast, icon, face } from '../ui.js';
import { Body, ecg } from '../physio.js';
import { stage } from '../stage.js';
import { frame } from './kit.js';
import * as snd from '../sound.js';
import { S as ST, save } from '../store.js';
const OR = {
  heart: [
    'Heart',
    'heart',
    [
      ['hrSet', 'Rate', 30, 190, 70, '/min'],
      ['conSet', 'Strength', 0.4, 2, 1, '%'],
    ],
    'Low pressure? Beat faster and harder. Above 160 there is no time to fill.',
  ],
  vessels: ['Vessels', 'pulse', [['toneSet', 'Tightness', 0.3, 2.4, 1, '%']], 'Tighten to raise pressure. Loosen when muscles need blood.'],
  lungs: [
    'Lungs',
    'lungs',
    [
      ['rrSet', 'Breaths', 4, 45, 13, '/min'],
      ['tvSet', 'Depth', 0.2, 2.6, 0.5, 'L'],
    ],
    'CO₂ high: breathe more. CO₂ low: breathe less.',
  ],
  skin: [
    'Skin',
    'flame',
    [
      ['sweatSet', 'Sweat', 0, 1, 0, '%'],
      ['skinSet', 'Skin blood flow', 0.3, 4, 1, '%'],
    ],
    'Too hot: sweat and open the skin. That costs blood pressure.',
  ],
  hormones: [
    'Hormones',
    'bulb',
    [
      ['adrSet', 'Adrenaline', 0, 1, 0, '%'],
      ['adhSet', 'Save water', 0.1, 3, 1, '%'],
    ],
    'Adrenaline lifts heart and vessels together. Use it in a crisis.',
  ],
};
const EV = [
  [
    'Running for the bus',
    'Muscles want nine times more oxygen.',
    b => {
      b.met = 6.5;
    },
    b => {
      b.met = 1;
    },
    24,
  ],
  [
    'Deep cut in the thigh',
    'Blood is pouring out. Hold the pressure until the transfusion arrives.',
    b => {
      b.bleed = 5;
      setTimeout(() => {
        b.bleed = 0;
      }, 14000);
      setTimeout(() => {
        b.drip = 5;
      }, 24000);
    },
    b => {
      b.bleed = 0;
      setTimeout(() => {
        b.drip = 0;
      }, 5000);
    },
    30,
  ],
  [
    'Heat wave, 42 °C',
    'The core is heating up.',
    b => {
      b.env = 41;
      b.heatIn = 1;
    },
    b => {
      b.env = 22;
      b.heatIn = 0;
    },
    26,
  ],
  [
    'Asthma attack',
    'The airways are narrowing. Each breath moves less air.',
    b => {
      b.resist = 1.9;
    },
    b => {
      b.resist = 1;
    },
    26,
  ],
  [
    'Blood poisoning',
    'Toxins relax every vessel at once.',
    b => {
      b.leak = 0.52;
    },
    b => {
      b.leak = 1;
    },
    28,
  ],
  [
    'Heart block',
    'Only some beats get through.',
    b => {
      b.blockk = 0.6;
    },
    b => {
      b.blockk = 1;
    },
    24,
  ],
  [
    'Cable car to 4,500 metres',
    'Each breath holds far less oxygen.',
    b => {
      b.pb = 455;
    },
    b => {
      b.pb = 760;
    },
    26,
  ],
];
const Z = { map: [68, 112, 'pressure'], sat: [90, 101, 'oxygen'], co2: [32, 50, 'CO₂'], temp: [35.9, 38.4, 'temperature'] };
export function start(ctx) {
  const R = rng('blue' + ctx.seed),
    LEN = 180,
    host = !ctx.room || ctx.room.isHost,
    b = host ? new Body() : null,
    evs = shuffle(
      EV.map((_, i) => i),
      R,
    )
      .slice(0, 6)
      .map((e, i) => ({ e, t: 7 + i * 29 })),
    set = {},
    touch = {};
  for (const o of Object.values(OR)) for (const [k, , , , d] of o[2]) set[k] = d;
  if (b) {
    for (let i = 0; i < 300; i++) b.step(0.1);
    b.auto = { heart: 0, vessels: 0, lungs: 0, kidneys: 0, hormones: 0, skin: 0 };
    b.leak = 1;
    b.blockk = 1;
    b.venSet = 1;
    b.speedT = 14;
  }
  const people = () => (ctx.room ? ctx.room.list().slice(0, 10) : []),
    K = Object.keys(OR),
    mine = () => {
      if (!ctx.room) return K;
      const l = people(),
        i = l.findIndex(p => p.me),
        n = l.length;
      return n >= 5 ? [K[i % 5]] : K.filter((_, j) => j % n === i);
    };
  let tab = mine()[0],
    st = null,
    t = 0,
    health = 1,
    score = 0,
    over = false,
    cur = -1,
    last = 0,
    bph = 0;
  const cv = h('canvas', { style: { width: '100%', height: '64px', display: 'block' } }),
    vit = {},
    mk = (k, l) =>
      h(
        'div',
        { 'data-k': k, style: { background: '#022c2ccc', 'border-radius': '12px', padding: '8px 9px', display: 'grid', gap: '1px' } },
        (vit[k] = h(
          'b.num',
          { style: { 'font-size': k === 'bp' ? 'clamp(16px,4.7vw,23px)' : 'clamp(18px,5.6vw,23px)', 'white-space': 'nowrap' } },
          '–',
        )),
        h('span', { style: { 'font-size': '13px', color: 'var(--bone2)' } }, l),
      ),
    news = h('div', { 'aria-live': 'assertive', style: { font: '700 19px/1.2 var(--disp)', 'min-height': '46px', padding: '0 14px' } }),
    hb = h('div.bar', { style: { height: '12px', '--w': '100%' } }, h('i')),
    tabs = h('div.scroll', { style: { margin: 0 } }),
    pane = h('div', { style: { display: 'grid', gap: '6px', padding: '0 14px' } }),
    shout = h('div.scroll', { style: { margin: 0 } });
  const top = h(
      'div',
      {
        style: {
          position: 'absolute',
          left: '10px',
          right: '10px',
          top: 'calc(80px + var(--st))',
          display: 'grid',
          gap: '8px',
          'z-index': 4,
          'pointer-events': 'none',
        },
      },
      h(
        'div',
        { style: { display: 'grid', 'grid-template-columns': '1.35fr 1fr 1fr 1fr', gap: '6px' } },
        mk('bp', 'pressure'),
        mk('sat', 'oxygen'),
        mk('co2', 'CO₂'),
        mk('temp', 'temp'),
      ),
      h(
        'div',
        {
          style: {
            display: 'grid',
            'grid-template-columns': 'auto 1fr',
            gap: '10px',
            'align-items': 'center',
            background: '#022c2ccc',
            'border-radius': '12px',
            padding: '9px 12px',
          },
        },
        h('span', { style: { 'font-weight': 700, 'font-size': '15px' } }, 'Patient'),
        hb,
      ),
    ),
    bot = h(
      'div',
      {
        style: {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          'z-index': 5,
          background: 'linear-gradient(#022c2c00,#022c2cf2 12%)',
          padding: '26px 0 calc(12px + var(--sb))',
          display: 'grid',
          gap: '8px',
        },
      },
      cv,
      news,
      tabs,
      pane,
      ctx.room && shout,
    );
  ctx.root.append(top, bot);
  const clock = h('div.st', h('div', (vit.t = h('b', '3:00')), h('span', 'to go')), h('div', (vit.sc = h('b', '0')), h('span', 'points')));
  ctx.hud.prepend(clock);
  const fm = (k, v, u) => (u === '%' ? Math.round(v * 100) + '%' : u === 'L' ? v.toFixed(2) + ' L' : Math.round(v) + ' ' + u);
  const own = k => {
    if (!ctx.room) return null;
    const l = people(),
      n = l.length,
      j = K.indexOf(k);
    return n >= 5 ? l.filter((_, i) => i % 5 === j)[0] : l[j % n];
  };
  const paint = () => {
    const M = mine();
    if (!M.includes(tab)) tab = M[0];
    tabs.replaceChildren(
      ...K.map(k => {
        const w = own(k),
          me = M.includes(k),
          c = chip(
            OR[k][0] + (w && !w.me ? ' · ' + (w.p.n || '') : ''),
            k === tab,
            () => {
              if (me) {
                tab = k;
                paint();
              }
            },
            OR[k][1],
          );
        if (!me) {
          c.disabled = true;
          c.style.opacity = 0.55;
        }
        return c;
      }),
    );
    const o = OR[tab];
    pane.replaceChildren(
      ...o[2].map(([k, l, a, z, , u]) => {
        const out = h('output', fm(k, set[k], u)),
          i = h('input', { type: 'range', id: 'cb-' + k, min: a, max: z, step: (z - a) / 120, value: set[k] }),
          f = () => i.style.setProperty('--f', ((set[k] - a) / (z - a)) * 100 + '%');
        f();
        i.oninput = () => {
          set[k] = +i.value;
          touch[k] = t || 0.01;
          out.textContent = fm(k, set[k], u);
          f();
          ctx.room?.set({ c: Object.fromEntries(M.flatMap(m => OR[m][2].map(([q]) => [q, +set[q].toFixed(2)]))) });
        };
        return h('label.sl', { for: 'cb-' + k }, h('span', l, out), i);
      }),
      h('p', { style: { 'font-size': '15px', color: 'var(--bone2)', 'line-height': 1.3 } }, o[3]),
    );
  };
  if (ctx.room) {
    shout.replaceChildren(
      ...['More pressure!', 'More oxygen!', 'Slow down!', 'Cool them down!', 'Well done!'].map(s => chip(s, false, () => ctx.room.send('shout', s))),
    );
  }
  const offs = ctx.room
    ? [
        ctx.room.on('shout', (s, from) => {
          const p = ctx.room.people.get(from);
          toast(`${p?.p.n || 'Someone'}: ${String(s).slice(0, 40)}`);
          snd.tick();
        }),
        ctx.room.onPeople(() => {
          const k = people()
            .map(p => p.id)
            .join();
          if (paint.k !== k) {
            paint.k = k;
            paint();
          }
        }),
      ]
    : [];
  paint();
  stage.mount(ctx.root, { zoom: false, tagTop: 200, tagBottom: 300 });
  stage.pan(0, -0.09);
  stage
    .show('body', {
      ...{ only: ['heart', 'arteries', 'veins', 'brain', 'kidney_l', 'kidney_r', 'lung_l', 'lung_r', 'liver'], ghost: ['skin'] },
      view: 'torso',
      live: { beat: 70, breathe: 13, flow: 1 },
      auto: 0.4,
    })
    .catch(() => {});
  const say = (a, c) => {
    news.textContent = a;
    news.style.color = c || '#fff';
  };
  say('Get ready. The patient is stable, for now.');
  const sim = dt => {
    t += dt;
    const src = { ...set };
    if (ctx.room)
      for (const p of people())
        if (!p.me && p.p.c)
          for (const [k, v] of Object.entries(p.p.c))
            if (k in src && isFinite(v)) {
              const w = own(K.find(o => OR[o][2].some(q => q[0] === k)));
              if (w?.id === p.id) src[k] = +v;
            }
    for (const k in src) b[k] = src[k];
    b.toneSet = src.toneSet * b.leak * (1 + src.adrSet * 0.25);
    b.hrSet = (src.hrSet + src.adrSet * 38) * b.blockk;
    b.conSet = src.conSet + src.adrSet * 0.45;
    b.venSet = 1 + (src.toneSet - 1) * 0.15;
    const i = evs.findIndex((e, j) => t >= e.t && t < (evs[j + 1]?.t ?? 1e9));
    if (i !== cur) {
      if (cur >= 0) EV[evs[cur].e][3](b);
      cur = i;
      if (i >= 0) {
        EV[evs[i].e][2](b);
        snd.alarm();
      }
    }
    if (b.heatIn) b.temp += dt * 0.035;
    for (let n = 0; n < 2; n++) b.step(dt * 0.75);
    if (b.temp > 37 && !b.heatIn && b.met < 2) b.temp += (37 - b.temp) * dt * 0.02;
    const V = { map: b.map, sat: b.sao2 * 100, co2: b.paco2, temp: b.temp };
    let bad = 0;
    for (const k in Z) {
      const [lo, hi] = Z[k],
        d = V[k] < lo ? (lo - V[k]) / lo : V[k] > hi ? (V[k] - hi) / hi : 0;
      bad += Math.min(1, d * (k === 'temp' ? 14 : 3));
    }
    health = clamp(health + dt * (bad ? -0.017 - bad * 0.052 : 0.035), 0, 1);
    score += dt * (bad ? 2 : 12) * (bad ? 1 : 1 + health * 0.5);
    return {
      t: +t.toFixed(1),
      hr: Math.round(b.hr),
      s: Math.round(b.sys),
      d: Math.round(b.dia),
      map: Math.round(b.map),
      sat: +V.sat.toFixed(0),
      co2: +V.co2.toFixed(0),
      temp: +V.temp.toFixed(1),
      rr: Math.round(b.rr),
      h: +health.toFixed(3),
      sc: Math.round(score),
      ev: cur,
    };
  };
  let g,
    buf,
    bx = 0,
    br = 0,
    ev0 = -1;
  const stop = frame((dt, now) => {
    if (over || !ctx.go()) return;
    if (host) {
      st = sim(dt);
      if (ctx.room && now - last > 220) {
        last = now;
        ctx.push(st);
      }
    } else st = ctx.pull() || st;
    if (!st) return;
    if (st.ev !== ev0) {
      ev0 = st.ev;
      if (ev0 >= 0) {
        const e = EV[evs[ev0].e];
        say(`${e[0]}. ${e[1]}`, 'var(--fat)');
        if (!host) snd.alarm();
      }
    }
    const ok = {
      bp: st.map >= Z.map[0] && st.map <= Z.map[1],
      sat: st.sat >= 90,
      co2: st.co2 >= 32 && st.co2 <= 50,
      temp: st.temp >= 35.9 && st.temp <= 38.4,
    };
    vit.bp.textContent = `${st.s}/${st.d}`;
    vit.sat.textContent = st.sat + '%';
    vit.co2.textContent = st.co2;
    vit.temp.textContent = st.temp.toFixed(1) + '°';
    for (const k in ok) {
      const e = vit[k].parentNode;
      e.style.background = ok[k] ? '#0b6b4bd9' : ((now / 260) | 0) % 2 ? '#d3341f' : '#8f1e0e';
    }
    vit.t.textContent = `${Math.floor(Math.max(0, LEN - st.t) / 60)}:${String(Math.floor(Math.max(0, LEN - st.t) % 60)).padStart(2, '0')}`;
    vit.sc.textContent = st.sc;
    hb.style.setProperty('--w', st.h * 100 + '%');
    hb.style.color = st.h > 0.5 ? '#8fe3a8' : '#ff7a62';
    hb.firstChild.style.background = st.h > 0.5 ? '#5fd694' : '#ff5a40';
    stage.beat.bpm = st.hr;
    stage.breath.rpm = st.rr;
    const W = cv.clientWidth,
      Hh = 64,
      d = Math.min(2, devicePixelRatio || 1);
    if (!g || cv.width !== Math.round(W * d)) {
      cv.width = W * d;
      cv.height = Hh * d;
      g = cv.getContext('2d');
      buf = new Array(Math.ceil(W / 2)).fill(null);
      bx = 0;
    }
    let n = dt * 45 + br;
    br = n % 1;
    n |= 0;
    for (let i = 0; i < n; i++) {
      const q = bph;
      bph += st.hr / 60 / 45;
      if (Math.floor(bph + 0.77) !== Math.floor(q + 0.77)) snd.tone(740 + st.sat * 2, 0.05, 0.045);
      buf[bx++ % buf.length] = ecg(bph);
    }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, W, Hh);
    g.strokeStyle = '#8fe3a8';
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.beginPath();
    let pen = 0;
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] == null || (i - (bx % buf.length) + buf.length) % buf.length < 8) {
        pen = 0;
        continue;
      }
      const y = 46 - buf[i] * 32;
      pen ? g.lineTo(i * 2, y) : g.moveTo(i * 2, y);
      pen = 1;
    }
    g.stroke();
    ctx.tick(st.sc, { p: st.t });
    if (st.h <= 0 || st.t >= LEN) {
      over = true;
      const won = st.h > 0;
      if (ctx.room && host) ctx.push(st);
      if (won) {
        ST.games.codeblue ||= {};
        ST.games.codeblue.won = Date.now();
        save();
      }
      ctx.finish({
        score: st.sc + (won ? 800 : 0),
        coop: true,
        title: won ? 'The patient lives' : 'We lost them',
        lines: won
          ? ['Three minutes, six emergencies.', 'Your own brainstem does this all day, without a single thought.']
          : [
              `They held on for ${Math.round(st.t)} seconds.`,
              st.map < 68
                ? 'Pressure was too low. Raise rate, strength and tightness together.'
                : st.map > 112
                  ? 'Pressure was too high. Loosen the vessels.'
                  : st.sat < 90
                    ? 'Oxygen was too low. Breathe deeper and faster.'
                    : st.co2 > 50
                      ? 'Carbon dioxide built up. Breathe more.'
                      : st.co2 < 32
                        ? 'Carbon dioxide was blown off. Breathe less.'
                        : 'Temperature got away. Sweat and open the skin.',
            ],
      });
    }
  });
  return () => {
    over = true;
    stop();
    offs.forEach(f => f());
    top.remove();
    bot.remove();
    clock.remove();
    stage.pan(0, 0);
    stage.unmount(ctx.root);
    ctx.room?.set({ c: null });
  };
}

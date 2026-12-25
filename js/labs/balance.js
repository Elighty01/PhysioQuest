import { h, chip, btn, clamp, S as T, shuffle, put } from '../ui.js';
import { slider, reads, scope, plot, legend, missions, loop, C } from './kit.js';
import { stage } from '../stage.js';
import * as snd from '../sound.js';
import { gain } from '../store.js';
export const labs = {
  nephron() {
    const st = { map: 95, aff: 1, eff: 1, adh: 0.6, ald: 0.5, glu: 5, fur: 0, sgl: 0 },
      R = reads({
        pg: 'filter pressure, mmHg',
        gfr: 'filtered, mL/min',
        uf: 'urine, mL/min',
        osm: 'urine strength, mOsm',
        na: 'salt lost',
        gl: 'sugar in urine',
      }),
      cup = scope(190, 'Urine colour and amount'),
      tell = h('p.tell', { 'aria-live': 'polite' }),
      M = missions('nephron', [
        ['dry', 'Make the least, strongest urine you can (above 1,100 mOsm)'],
        ['pale', 'Pass more than 12 mL a minute of pale urine'],
        ['sweet', 'Spill sugar into the urine'],
        ['tap', 'Raise filtration without touching blood pressure'],
      ]);
    let cur = {},
      stop,
      wave = 0;
    const calc = () => {
      const Ra = 1 / st.aff ** 3.2,
        Re = 1 / st.eff ** 3.2,
        auto = clamp(1 + ((st.map - 95) / 95) * 0.82, 0.6, 1.7),
        flow = (1100 * (st.map / 95)) / ((Ra * auto + Re * 0.9 + 0.35) / 2.25),
        pg = clamp(((st.map * (Re * 0.9 + 0.16)) / (Ra * auto * 0.62 + Re * 0.9 + 0.16)) * 0.955, 12, 95),
        net = Math.max(0, pg - 15 - 28 - Math.max(0, 6 - flow / 200) * 0.5),
        gfr = net * 10.4 * Math.min(1, flow / 420),
        Tm = 375 * (1 - st.sgl * 0.55),
        fl = gfr * st.glu * 0.18,
        spill = Math.max(0, fl - Tm * Math.min(1, gfr / 125) * 0.98),
        naF = clamp(0.008 + st.fur * 0.17 + (1 - st.ald) * 0.011, 0.002, 0.3),
        osmLoad = (0.55 + gfr * 0.14 * naF * 2 * 0.9 + spill / 180) * clamp(gfr / 60, 0.1, 1.05),
        max = 290 + 910 * (1 - st.fur * 0.82),
        osm = 50 + (max - 50) * st.adh ** 1.25,
        uf = clamp((osmLoad * 1000) / Math.max(50, spill > 5 ? Math.min(osm, 520) : osm), 0.05, gfr * 0.4);
      return { pg, gfr, uf, osm: spill > 5 ? Math.min(osm, 520) : osm, naF, spill };
    };
    const go = () => {
      cur = calc();
      R.set({
        pg: cur.pg.toFixed(0),
        gfr: cur.gfr.toFixed(0),
        uf: cur.uf.toFixed(1),
        osm: Math.round(cur.osm / 10) * 10,
        na: (cur.naF * 100).toFixed(1) + '%',
        gl: cur.spill > 1 ? 'yes' : 'none',
      });
      stage.setLive({ filter: cur.gfr > 15 ? 1 : 0, adh: st.adh });
      tell.replaceChildren(
        T(
          cur.gfr < 40
            ? 'The filter has almost stopped. Waste and potassium build up within hours.'
            : cur.spill > 1
              ? 'Every glucose carrier is busy. The sugar that is left **holds water in the tubule**, so urine floods out.'
              : st.fur > 0.4
                ? 'The loop diuretic wrecks the salty depth. Even with plenty of ADH, urine cannot be concentrated.'
                : st.adh > 0.8
                  ? 'Water channels are open. Water leaves for the salty medulla, and little dark urine remains.'
                  : st.adh < 0.15
                    ? 'No ADH, no water channels. Dilute urine runs straight through.'
                    : st.aff > 1.15
                      ? 'A wider tap **before** the filter raises the pressure in it.'
                      : st.eff < 0.85
                        ? 'A tighter tap **after** the filter dams the blood up in it.'
                        : 'An ordinary day. 180 litres filtered, one or two lost.',
        ),
      );
      if (cur.osm > 1100 && cur.gfr > 60) M.win('dry');
      if (cur.uf > 12) M.win('pale');
      if (cur.spill > 1) M.win('sweet');
      if (st.map === 95 && cur.gfr > 150) M.win('tap');
    };
    const pc = x => Math.round(x * 100) + '%',
      sl = (l, k, a, b, s, f) =>
        slider(l, a, b, st[k], s, f, x => {
          st[k] = x;
          go();
        });
    const node = h(
      'div.panel',
      R,
      cup,
      tell,
      h(
        'div.sls',
        sl('ADH (saves water)', 'adh', 0, 1, 0.02, pc),
        sl('Aldosterone (saves salt)', 'ald', 0, 1, 0.02, pc),
        sl('Afferent arteriole (tap in)', 'aff', 0.6, 1.4, 0.02, x => Math.round(x * 100) + '% wide'),
        sl('Efferent arteriole (tap out)', 'eff', 0.6, 1.4, 0.02, x => Math.round(x * 100) + '% wide'),
        sl('Mean blood pressure', 'map', 45, 180, 1, x => x + ' mmHg'),
        sl('Blood sugar', 'glu', 4, 30, 0.5, x => x + ' mmol/L'),
        sl('Furosemide', 'fur', 0, 1, 0.05, pc),
        sl('SGLT2 inhibitor', 'sgl', 0, 1, 0.05, pc),
      ),
      M,
    );
    let lvl = 0.3,
      colr = 0.5;
    return {
      node,
      start() {
        go();
        stop = loop(dt => {
          wave += dt;
          const c = cup.fit(),
            g = c.g,
            W = c.w,
            H = c.h,
            want = clamp(Math.log10(cur.uf * 10 + 1) / 2.35, 0.04, 0.97);
          lvl += (want - lvl) * dt * 2;
          colr += (clamp((cur.osm - 50) / 1150, 0, 1) - colr) * dt * 2;
          g.clearRect(0, 0, W, H);
          const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t)),
            col = colr < 0.5 ? mix([240, 247, 214], [247, 208, 66], colr * 2) : mix([247, 208, 66], [176, 92, 14], colr * 2 - 1),
            bw = Math.min(170, W * 0.42),
            x0 = W / 2 - bw / 2,
            top = 16,
            bh = H - 34,
            y = top + bh * (1 - lvl);
          g.save();
          g.beginPath();
          g.roundRect(x0, top, bw, bh, [4, 4, 22, 22]);
          g.fillStyle = '#ffffff14';
          g.fill();
          g.clip();
          g.fillStyle = `rgb(${col})`;
          g.beginPath();
          g.moveTo(x0, H);
          for (let i = 0; i <= 20; i++) g.lineTo(x0 + (bw * i) / 20, y + Math.sin(wave * 3 + i * 0.7) * 2.2);
          g.lineTo(x0 + bw, H);
          g.fill();
          g.restore();
          g.strokeStyle = '#ffffff66';
          g.lineWidth = 2;
          g.beginPath();
          g.roundRect(x0, top, bw, bh, [4, 4, 22, 22]);
          g.stroke();
          g.fillStyle = `rgb(${col})`;
          const n = clamp(cur.uf * 0.5, 0.4, 7);
          for (let i = 0; i < n; i++) {
            const p = (wave * 1.3 + i * 0.37) % 1,
              yy = -8 + p * (y + 8);
            g.beginPath();
            g.ellipse(W / 2 + ((i % 3) - 1) * 5, yy, 3, 5, 0, 0, 7);
            g.fill();
          }
          g.fillStyle = '#bcd8d2';
          g.font = '600 14px Hyper, system-ui';
          g.textAlign = 'left';
          g.fillText(`${(cur.uf * 1.44).toFixed(1)} litres a day`, x0 + bw + 14, H * 0.5);
          g.textAlign = 'right';
          g.fillText(colr > 0.7 ? 'dark' : colr < 0.25 ? 'pale' : 'straw', x0 - 14, H * 0.5);
        });
      },
      stop() {
        stop?.();
      },
    };
  },
  acid() {
    const st = { co2: 40, hco: 24 },
      sc = scope(300, 'Bicarbonate against pH, with lines of equal carbon dioxide'),
      ph = (c, b) => 6.1 + Math.log10(b / (0.0301 * c)),
      R = reads({ ph: 'pH', c: 'CO₂, mmHg', b: 'bicarbonate, mmol/L' }),
      tell = h('p.tell', { 'aria-live': 'polite' }),
      box = h('div.stack'),
      M = missions('acid', [
        ['five', 'Solve five patients'],
        ['ten', 'Solve all ten'],
        ['comp', 'In free play, bring pH back to normal with bicarbonate at 12'],
      ]);
    const N = ['Metabolic acidosis', 'Metabolic alkalosis', 'Respiratory acidosis', 'Respiratory alkalosis'],
      CA = [
        [
          20,
          7,
          0,
          'Amina, 19, thirsty for weeks, breathing deeply, breath smells of fruit.',
          'No insulin, so ketone acids use up bicarbonate. She blows off carbon dioxide to compensate.',
        ],
        [
          72,
          27,
          2,
          'Musa, 23, took too much of an opioid. Six breaths a minute.',
          'He barely breathes, so carbon dioxide climbs. The kidneys have had no time to answer.',
        ],
        [
          48,
          38,
          1,
          'Ngozi, 27, pregnant, has vomited for ten days.',
          'She has lost stomach acid. Breathing slows a little to hold back carbon dioxide.',
        ],
        [
          22,
          21,
          3,
          'Tunde, 20, panicking before an exam, tingling fingers.',
          'Fast breathing washes out carbon dioxide. Calm, slow breaths are the cure.',
        ],
        [
          64,
          35,
          2,
          'Mr Eze, 66, smoked for 45 years, always breathless.',
          'He retains carbon dioxide, and over weeks his kidneys have saved bicarbonate. Chronic, and partly compensated.',
        ],
        [
          28,
          13,
          0,
          'Baby Sade, 9 months, watery diarrhoea for two days.',
          'The gut has poured out bicarbonate. She breathes fast to compensate, and needs fluid.',
        ],
        [
          28,
          24,
          3,
          'Halima, 31, a climber on her first night at 3,800 metres.',
          'Thin air makes her breathe harder. In a few days the kidneys will throw out bicarbonate.',
        ],
        [30, 15, 0, 'Mr Bello, 58, in shock after a heart attack.', 'Starved tissues make lactic acid.'],
        [47, 34, 1, 'Mrs Okoro, 70, on a strong water tablet for months.', 'She has lost salt, potassium and hydrogen ions with the urine.'],
        [
          80,
          26,
          2,
          'Kemi, 8, severe asthma, now exhausted and drowsy.',
          'She can no longer move enough air. A “normal” or high carbon dioxide in asthma is an alarm.',
        ],
      ];
    let mode = 'free',
      i = 0,
      solved = 0;
    const order = shuffle(CA.map((_, k) => k));
    const s1 = slider(
        'Carbon dioxide (lungs)',
        15,
        90,
        40,
        1,
        x => x + ' mmHg',
        x => {
          st.co2 = x;
          draw();
        },
      ),
      s2 = slider(
        'Bicarbonate (kidneys)',
        5,
        45,
        24,
        0.5,
        x => x + ' mmol/L',
        x => {
          st.hco = x;
          draw();
        },
      );
    const draw = () => {
      const p = ph(st.co2, st.hco);
      R.set({ ph: p.toFixed(2), c: st.co2, b: st.hco });
      const iso = c => ({ fn: x => 0.0301 * c * 10 ** (x - 6.1), color: '#ffffff38', w: 1.6 });
      plot(sc, {
        x: [6.9, 7.8],
        y: [0, 48],
        xt: [7.0, 7.2, 7.4, 7.6],
        yt: [0, 12, 24, 36, 48],
        xl: 'pH',
        bands: [
          { x: [7.35, 7.45], color: '#8fe3a826', label: '' },
          { x: [6.9, 7.35], color: '#ff7a6212', label: 'acid' },
        ],
        lines: [iso(20), iso(80), { ...iso(40), color: '#ffffff80', w: 2 }],
        marks: [
          { x: 7.6, y: 0.0301 * 20 * 10 ** 1.5, r: 0.1, label: 'CO₂ 20', color: '#bcd8d2', dx: 2, dy: 18 },
          { x: 7.42, y: 0.0301 * 80 * 10 ** 1.28, r: 0.1, label: 'CO₂ 80', color: '#bcd8d2', dx: -64 },
          { x: 7.4, y: 24, r: 4, color: C.green, label: 'normal' },
          { x: p, y: st.hco, r: 10, color: C.red },
        ],
      });
      if (mode === 'free') {
        const ac = p < 7.35,
          al = p > 7.45;
        tell.replaceChildren(
          T(
            ac
              ? st.co2 > 45 && st.hco < 22
                ? '**Mixed acidosis**: lungs and metabolism are both to blame.'
                : st.co2 > 45
                  ? '**Respiratory acidosis**: too little breathing.' + (st.hco > 27 ? ' The kidneys are helping.' : '')
                  : '**Metabolic acidosis**: bicarbonate is used up or lost.' +
                    (st.co2 < 35 ? ' The lungs are helping.' : ' Lower the carbon dioxide to see how breathing helps.')
              : al
                ? st.co2 < 35 && st.hco > 26
                  ? '**Mixed alkalosis.**'
                  : st.co2 < 35
                    ? '**Respiratory alkalosis**: too much breathing.'
                    : '**Metabolic alkalosis**: acid has been lost.'
                : st.co2 > 45 || st.co2 < 35 || st.hco < 22 || st.hco > 26
                  ? 'pH is normal, but the others are not: **fully compensated**, or two problems hiding each other.'
                  : 'All normal.',
          ),
        );
        if (st.hco === 12 && p >= 7.35 && p <= 7.45) M.win('comp');
      }
    };
    const free = () => {
        mode = 'free';
        s1.input.disabled = s2.input.disabled = false;
        box.replaceChildren(h('div.sls', s1, s2), tell, btn('See a patient', next, { kind: 'red', icon: 'me' }));
        draw();
      },
      next = () => {
        mode = 'case';
        const c = CA[order[i % 10]];
        i++;
        st.co2 = c[0];
        st.hco = c[1];
        s1.set(c[0]);
        s2.set(c[1]);
        draw();
        const res = h('div', { 'aria-live': 'polite' }),
          bs = N.map((n, k) =>
            h(
              'button.opt',
              {
                type: 'button',
                style: { background: 'var(--drape2)', color: 'var(--bone)' },
                onclick: () => {
                  const ok = k === c[2];
                  if (ok) {
                    solved++;
                    snd.good();
                    gain(6, 'patient solved');
                    if (solved >= 5) M.win('five');
                    if (solved >= 10) M.win('ten');
                  } else snd.bad();
                  bs.forEach((b, j) => {
                    b.disabled = true;
                    if (j === c[2]) b.style.cssText = 'background:var(--okbg);color:var(--ok)';
                  });
                  res.replaceChildren(
                    h('p.tell', T(`${ok ? '**Right.**' : `It is **${N[c[2]].toLowerCase()}**.`} ${c[4]}`)),
                    h(
                      'div.row',
                      { style: { 'margin-top': '12px' } },
                      btn('Next patient', next, { kind: 'red', icon: 'next' }),
                      btn('Free play', free, { kind: 'quiet' }),
                    ),
                  );
                },
              },
              h('i'),
              n,
            ),
          );
        box.replaceChildren(
          h('h2', c[3]),
          h('p.muted', 'First: acid or alkaline? Then: is carbon dioxide or bicarbonate the reason?'),
          h('div.opts', bs),
          res,
        );
      };
    const node = h('div.panel', R, sc, box, M);
    return { node, start: free };
  },
  glucose() {
    const K = { Healthy: { beta: 1, sens: 1 }, 'Type 2 diabetes': { beta: 0.55, sens: 0.34 }, 'Type 1 diabetes': { beta: 0, sens: 1 } };
    let who = 'Healthy',
      stop,
      done = false;
    const sc = scope(250, 'Blood sugar and insulin over 24 hours'),
      R = reads({ t: 'time', g: 'sugar, mmol/L', i: 'insulin', tir: 'time in range' }),
      tell = h('p.tell', { 'aria-live': 'polite' }),
      M = missions('glucose', [
        ['day', 'Finish a healthy day'],
        ['t1', 'Type 1: stay in range for at least 60% of the day'],
        ['t2', 'Type 2: end the day with sugar below 9 using only walks and meals'],
      ]);
    let s;
    const row = h('div.scroll'),
      act = h('div.row');
    const reset = () => {
        s = {
          t: 6,
          g: who === 'Healthy' ? 5 : who[5] === '2' ? 9 : 10,
          i: K[who].beta ? 10 : 0,
          gut: 0,
          sub: 0,
          walk: 0,
          liver: 1,
          buf: [],
          in: 0,
          all: 0,
          ev: [],
          ran: true,
          glg: 1,
        };
        done = false;
        paint();
        say(
          who === 'Healthy'
            ? 'Six in the morning, before breakfast. Try a meal.'
            : who[5] === '1'
              ? 'No insulin of your own. Every meal needs an injection, and an injection needs a meal.'
              : 'Insulin is there, but the cells listen badly. Walking helps them hear.',
        );
      },
      say = x => tell.replaceChildren(T(x)),
      ev = (n, c) => s.ev.push([s.t, n, c]);
    const paint = () => {
      row.replaceChildren(
        ...Object.keys(K).map(k =>
          chip(k, k === who, () => {
            who = k;
            reset();
          }),
        ),
      );
      put(
        act,
        btn(
          'Rice and stew',
          () => {
            s.gut += 72;
            ev('meal', C.gold);
            say('Starch becomes glucose within minutes. Watch the curve in the next hour.');
          },
          { icon: 'plus' },
        ),
        btn('Beans and greens', () => {
          s.gut += 34;
          s.slow = 1;
          ev('beans', C.green);
          say('Fibre slows the sugar down, so the rise is lower and longer.');
        }),
        btn('Walk 30 min', () => {
          s.walk = 0.5;
          ev('walk', C.o2);
          say('Working muscle takes up glucose without waiting for insulin.');
        }),
        who !== 'Healthy' &&
          btn(
            '4 units of insulin',
            () => {
              s.sub += 4;
              ev('4 u', C.pink);
              say('It starts within 15 minutes, peaks after about an hour and lasts about four.');
            },
            { kind: 'red' },
          ),
        btn('Sugar cube', () => {
          s.gut += 12;
          s.fast = 1;
          ev('sugar', C.gold);
        }),
        chip('New day', false, reset, 'reset'),
      );
    };
    const node = h(
      'div.panel',
      row,
      R,
      sc,
      legend([
        ['blood sugar, mmol/L', C.red],
        ['insulin', C.pink],
      ]),
      act,
      tell,
      M,
    );
    reset();
    return {
      node,
      start() {
        stop = loop(dt => {
          if (!s.ran) return;
          const k = K[who],
            H = dt * 0.42,
            n = 6;
          for (let j = 0; j < n; j++) {
            const q = H / n;
            s.t += q;
            const abs = Math.min(s.gut, s.gut * q * (s.slow && s.gut < 60 ? 0.75 : 1.5));
            s.gut -= abs;
            const inj = s.sub * q * 0.95;
            s.sub -= inj;
            const sec = k.beta * (clamp((s.g - 4.2) * 15, 0, 130) + 6);
            s.i += (sec - s.i) * q * 3.2 + inj * 22;
            s.i = Math.max(0, s.i - (k.beta ? 0 : s.i * q * 1.05));
            if (s.walk > 0) s.walk -= q;
            const glucagon = clamp((5.2 - s.g) * 1.3, 0, 3.2),
              liver = clamp(1.35 - s.i * k.sens * 0.042, 0, 1.5) * (who === 'Healthy' ? 0.9 : 1.15) + glucagon * 1.25,
              up = s.g * (0.115 + s.i * k.sens * 0.0115) + (s.walk > 0 ? s.g * 0.62 : 0),
              renal = Math.max(0, s.g - 10.5) * 0.34;
            s.g = clamp(s.g + q * ((abs / q) * 0.105 + liver - up - renal), 1.2, 33);
            s.all += q;
            if (s.g >= 3.9 && s.g <= 10) s.in += q;
            if (s.g < 3.1 && !s.low) {
              s.low = 1;
              snd.alarm();
              say('**Too low.** Sweating, shaking, confused. Sugar, now!');
            }
            if (s.g > 4) s.low = 0;
            if (s.g > 18 && !s.hi) {
              s.hi = 1;
              say('**Very high.** Sugar spills into the urine and drags water with it.');
            }
            if (s.g < 14) s.hi = 0;
          }
          if (!s.buf.length || s.t - s.buf.at(-1)[0] > 0.05) s.buf.push([s.t, s.g, s.i]);
          const pct = (s.in / Math.max(0.01, s.all)) * 100;
          plot(sc, {
            x: [6, 30],
            y: [0, 22],
            xt: [
              [6, '6 am'],
              [12, 'noon'],
              [18, '6 pm'],
              [24, 'midnight'],
              [30, '6 am'],
            ],
            yt: [0, 4, 7, 10, 15, 20],
            bands: [{ y: [3.9, 10], color: '#8fe3a820' }],
            lines: [
              { pts: s.buf.map(p => [p[0], p[2] / 7]), color: C.pink, w: 2 },
              { pts: s.buf, color: C.red, w: 3 },
            ],
            marks: s.ev.map((e, j) => ({ x: e[0], y: 20.6 - (j % 3) * 1.7, r: 4, color: e[2], label: e[1], dx: 7, dy: 4 })),
          });
          const hh = Math.floor(s.t % 24),
            mm = Math.floor((s.t % 1) * 60);
          R.set({
            t: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'),
            g: s.g.toFixed(1),
            i: Math.round(s.i),
            tir: Math.round(pct) + '%',
          });
          if (s.t >= 30) {
            s.ran = false;
            say(
              `The day is over. In range for **${Math.round(pct)}%** of it. ${pct > 70 ? 'That is a very good day.' : 'Try spacing meals, walks and insulin differently.'}`,
            );
            if (who === 'Healthy') M.win('day');
            if (who[5] === '1' && pct >= 60) M.win('t1');
            if (who[5] === '2' && s.g < 9 && !s.ev.some(e => e[1] === '4 u') && s.ev.filter(e => ['meal', 'beans'].includes(e[1])).length > 1)
              M.win('t2');
          }
        });
      },
      stop() {
        stop?.();
      },
    };
  },
  cycle() {
    const g = (d, m, s, a) => a * Math.exp(-((d - m) ** 2) / (2 * s * s)),
      H = {
        fsh: d => 22 + g(d, 3, 3, 14) + g(d, 13.6, 0.9, 32) - g(d, 21, 4, 10),
        lh: d => 10 + g(d, 13.7, 0.8, 86),
        e2: d => 8 + g(d, 12.6, 2.2, 70) + g(d, 21, 3.4, 42),
        p4: d => 3 + g(d, 21.5, 3.6, 78),
        endo: d => (d < 5 ? 0.5 - d * 0.09 : clamp(0.05 + (d - 5) * 0.062, 0, 1) * (d > 26 ? 1 - (d - 26) * 0.16 : 1)),
        temp: d => 36.4 + (d > 14.5 ? 0.38 * Math.min(1, (d - 14.5) / 1.5) * (d > 27 ? 0.5 : 1) : 0),
      };
    let d = 1,
      play = true,
      stop;
    const sc = scope(250, 'Four hormones across 28 days'),
      R = reads({ d: 'day', w: 'phase', t: 'temperature', f: 'fertile?' }),
      tell = h('p.tell', { 'aria-live': 'polite' }),
      M = missions('cycle', [
        ['lh', 'Stop on the day of the LH surge'],
        ['p4', 'Stop when progesterone is highest'],
        ['end', 'Watch a whole cycle to day 28'],
      ]);
    const ph = d =>
      d < 5.5
        ? ['Bleeding', 'The lining is shed, because progesterone has disappeared. FSH is already waking new follicles.']
        : d < 12.5
          ? ['Building', 'One follicle takes the lead and makes **oestrogen**, which rebuilds the lining.']
          : d < 14.2
            ? ['LH surge', 'Oestrogen has been high for two days. The brake becomes an accelerator, and **LH** shoots up.']
            : d < 16
              ? ['Ovulation', 'The follicle bursts. The egg has about a day to meet a sperm.']
              : d < 26
                ? ['Waiting', 'The corpus luteum makes **progesterone**. The lining is thick, soft and full of sugar.']
                : ['Falling', 'No embryo, no hCG. The corpus luteum dies, and hormones crash.'];
    const sl = slider(
      'Day of the cycle',
      1,
      28,
      1,
      0.1,
      x => 'day ' + Math.floor(x),
      x => {
        d = x;
        play = false;
        pb.querySelector('span').textContent = 'Play';
        draw();
        chk();
      },
    );
    const chk = () => {
        if (Math.abs(d - 13.7) < 0.55) M.win('lh');
        if (Math.abs(d - 21.5) < 0.9) M.win('p4');
      },
      draw = () => {
        plot(sc, {
          x: [1, 28],
          y: [0, 100],
          xt: [1, 7, 14, 21, 28],
          xl: 'day',
          bands: [
            { x: [1, 5], color: '#ff7a6222', label: 'bleeding' },
            { x: [9, 15], color: '#8fe3a81c', label: 'fertile' },
          ],
          lines: [
            { fn: H.fsh, color: C.o2, w: 2 },
            { fn: H.lh, color: C.gold },
            { fn: H.e2, color: C.pink },
            { fn: H.p4, color: C.blue },
          ],
          marks: [{ x: d, v: 1 }],
          pad: [14, 12, 28, 14],
        });
        const p = ph(d);
        R.set({ d: Math.floor(d), w: p[0], t: H.temp(d).toFixed(1) + '°', f: d > 9 && d < 15 ? 'yes' : 'unlikely' });
        if (tell.k !== p[0]) {
          tell.k = p[0];
          tell.replaceChildren(T(p[1]));
        }
        const u = d > 14 && d < 21 ? clamp((d - 14) / 7, 0.001, 0.98) : 0;
        if (stage.model?.name === 'repro') {
          stage.live = { ...stage.live };
          stage.behaviour.state({ endo: H.endo(d), follicle: d < 14.2 ? clamp((d - 3) / 11, 0, 1) : d < 26 ? 0.55 : 0.2, egg: u });
        }
      };
    const pb = btn(
      'Pause',
      () => {
        play = !play;
        pb.querySelector('span').textContent = play ? 'Pause' : 'Play';
      },
      { icon: 'go' },
    );
    const node = h(
      'div.panel',
      R,
      sc,
      legend([
        ['FSH', C.o2],
        ['LH', C.gold],
        ['oestrogen', C.pink],
        ['progesterone', C.blue],
      ]),
      sl,
      tell,
      h('div.row', pb),
      M,
    );
    return {
      node,
      start() {
        stop = loop(dt => {
          if (play) {
            d += dt * 0.9;
            if (d > 28) {
              d = 1;
              M.win('end');
            }
            sl.set(d);
          }
          draw();
        });
      },
      stop() {
        stop?.();
      },
    };
  },
};

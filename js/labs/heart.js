import { h, chip, btn, clamp, S as T, shuffle, pickOne } from '../ui.js';
import { slider, reads, scope, plot, legend, missions, loop, C } from './kit.js';
import { wiggers, ecg } from '../physio.js';
import { stage } from '../stage.js';
import * as snd from '../sound.js';
import { gain } from '../store.js';
export const labs = {
  heart() {
    const st = { hr: 60, pre: 120, aft: 90, con: 1, slow: false },
      a = scope(230, 'Pressures in the left heart through one beat'),
      b = scope(230, 'Pressure volume loop');
    const R = reads({ sv: 'stroke volume, mL', ef: 'ejection fraction', co: 'output, L/min', ph: 'phase' }),
      valve = h('p.tell', { 'aria-live': 'off' }),
      M = missions('heart', [
        ['co', 'Push cardiac output above 9 litres a minute'],
        ['fail', 'Create a failing heart: ejection fraction below 40%'],
        ['frank', 'Raise stroke volume by filling alone (Frank–Starling)'],
        ['low', 'Keep output above 5 L/min with a pressure above 130'],
      ]);
    let ph = 0;
    const calc = () => {
      const fill = st.hr > 110 ? 1 - (st.hr - 110) * 0.0032 : 1,
        edv = 40 + (st.pre - 40) * fill,
        dia = st.aft * 0.82,
        sys = dia + 22 + (st.con - 0.4) * 18,
        esv = clamp((sys * 0.86) / (2.05 * st.con) + 8, 18, edv - 6),
        sv = edv - esv;
      return { edv, esv, sv, dia, sys, ef: sv / edv, co: (sv * st.hr) / 1000, la: clamp(3 + (edv - 70) * 0.085, 3, 24) };
    };
    const node = h(
      'div.panel',
      R,
      h(
        'div.duo',
        h(
          'div.stack',
          a,
          legend([
            ['ventricle', C.red],
            ['aorta', C.gold],
            ['atrium', C.o2],
          ]),
        ),
        h('div.stack', b, h('p.muted', 'Width is the stroke volume, area is the work.')),
      ),
      valve,
      h(
        'div.sls',
        slider(
          'Heart rate',
          40,
          190,
          60,
          1,
          x => x + ' /min',
          x => {
            st.hr = x;
            upd();
          },
        ),
        slider(
          'Filling (preload)',
          70,
          190,
          120,
          1,
          x => x + ' mL',
          x => {
            st.pre = x;
            upd();
            if (x > 150 && st.con === 1 && st.aft === 90) M.win('frank');
          },
        ),
        slider(
          'Resistance to flow (afterload)',
          50,
          170,
          90,
          1,
          x => x + ' mmHg',
          x => {
            st.aft = x;
            upd();
          },
        ),
        slider(
          'Strength (contractility)',
          0.4,
          2,
          1,
          0.05,
          x => Math.round(x * 100) + '%',
          x => {
            st.con = x;
            upd();
          },
        ),
      ),
      h(
        'div.row',
        chip('Slow motion', false, e => {
          st.slow = !st.slow;
          e.currentTarget.setAttribute('aria-pressed', st.slow);
          upd();
        }),
      ),
      M,
    );
    const upd = () => {
      const c = calc();
      stage.setLive({ beat: st.slow ? 12 : st.hr, flow: 1 });
      if (c.co > 9) M.win('co');
      if (c.ef < 0.4) M.win('fail');
      if (c.sys > 150 && c.co > 5) M.win('low');
    };
    let stop;
    return {
      node,
      start() {
        upd();
        stop = loop(() => {
          ph = stage.ok && stage.host ? (stage.beat.ph + 0.04) % 1 : (((performance.now() / 1000) * st.hr) / 60) % 1;
          const c = calc(),
            f = p => wiggers(p, c),
            n = f(ph);
          plot(a, {
            x: [0, 1],
            y: [0, 200],
            yt: [0, 40, 80, 120, 160],
            yl: 'mmHg',
            lines: [
              { fn: p => f(p).at, color: C.o2, w: 2 },
              { fn: p => f(p).ao, color: C.gold },
              { fn: p => f(p).lv, color: C.red, w: 3 },
            ],
            marks: [
              { x: ph, v: 1, color: '#ffffffaa' },
              { x: ph, y: n.lv, color: C.red },
            ],
          });
          const pts = [];
          for (let i = 0; i <= 120; i++) {
            const q = f(i / 120);
            pts.push([q.vol, q.lv]);
          }
          plot(b, {
            x: [0, 200],
            y: [0, 200],
            xt: [0, 50, 100, 150, 200],
            yt: [0, 80, 160],
            xl: 'mL',
            yl: 'mmHg',
            lines: [
              {
                pts: [
                  [8, 0],
                  [8 + 200 / (2.05 * st.con), 200],
                ],
                color: '#ffffff40',
                w: 1.5,
                dash: [5, 6],
              },
              { pts, color: C.red, w: 3 },
            ],
            marks: [{ x: n.vol, y: n.lv, color: '#fff' }],
          });
          R.set({ sv: c.sv.toFixed(0), ef: Math.round(c.ef * 100) + '%', co: c.co.toFixed(1), ph: n.phase.replace('Isovolumetric ', 'Closed, ') });
          if (valve.k !== n.phase) {
            valve.k = n.phase;
            valve.replaceChildren(T(`**${n.phase}.** Mitral valve ${n.mitral ? 'open' : 'shut'}, aortic valve ${n.aortic ? 'open' : 'shut'}.`));
            stage.model?.name === 'heart-open' &&
              [
                ['mitral_valve', n.mitral],
                ['tricuspid_valve', n.mitral],
              ].forEach(([k, o]) => {
                const p = stage.model.parts.get(k);
                if (p) p.tHi = o ? 0 : 0.55;
              });
          }
        });
      },
      stop() {
        stop?.();
      },
    };
  },
  ecg() {
    const K = {
      normal: ['Normal sinus rhythm', 'Every P is followed by a QRS, the rate is 60–100, and the spacing is even.', 72],
      tachy: ['Sinus tachycardia', 'Normal beats, but faster than 100. Look for the cause: fever, pain, bleeding, fear.', 130],
      brady: ['Sinus bradycardia', 'Normal beats below 60. Healthy in athletes, worrying with dizziness.', 44],
      block1: ['First-degree block', 'The gap from P to QRS is longer than 0.2 s, and always the same. The AV node is slow.', 66],
      block3: ['Complete heart block', 'P waves and QRS complexes march to different drums. The ventricles beat slowly by themselves.', 36],
      af: ['Atrial fibrillation', 'No P waves, a trembling baseline, and QRS complexes at completely irregular intervals.', 108],
      flutter: ['Atrial flutter', 'A saw-tooth baseline at about 300 a minute. Every second or fourth wave gets through.', 75],
      vt: ['Ventricular tachycardia', 'Fast, wide, regular complexes. Dangerous: it can collapse into fibrillation.', 180],
      vf: ['Ventricular fibrillation', 'Chaos, no pulse. Start compressions and shock at once.', 0],
      stemi: ['ST-elevation infarction', 'The line after the QRS is lifted. A coronary artery is shut, and minutes count.', 88],
    };
    const sc = scope(210, 'ECG trace'),
      tell = h('p.tell', { 'aria-live': 'polite' }),
      box = h('div.stack');
    let k = 'normal',
      quiz = false,
      sig,
      stop,
      score = 0,
      asked = 0;
    const M = missions('ecg', [
        ['five', 'Name five rhythms in a row without a mistake'],
        ['ten', 'Look at all ten rhythms'],
      ]),
      seen = new Set();
    let run = 0;
    const make = k => {
      const bpm = K[k][2],
        dur = 60,
        beats = [];
      let t = 0.3;
      while (t < dur) {
        let rr = 60 / (bpm || 60);
        if (k === 'af') rr = clamp(0.55 + (Math.random() - 0.5) * 0.62, 0.32, 1.05);
        beats.push(t);
        t += rr;
      }
      const g = (x, m, s, a) => a * Math.exp(-((x - m) ** 2) / (2 * s * s));
      return x => {
        x = x % 58;
        if (k === 'vf')
          return (
            0.34 * Math.sin(x * 27 + 2 * Math.sin(x * 3.1)) +
            0.28 * Math.sin(x * 37 + 3 * Math.sin(x * 1.7)) +
            0.18 * Math.sin(x * 19 * (1 + 0.1 * Math.sin(x)))
          );
        let y = 0;
        for (const b of beats) {
          const d = x - b;
          if (d < -0.5) break;
          if (d > 1) continue;
          if (k === 'vt') {
            y += g(d, 0.06, 0.045, 1.05) + g(d, 0.19, 0.055, -0.75);
            continue;
          }
          const w = k === 'block3' ? 2.6 : 1;
          if (!['af', 'flutter', 'block3'].includes(k)) y += g(d, k === 'block1' ? -0.3 : -0.145, 0.022, 0.15);
          y +=
            g(d, -0.022 * w, 0.0085 * w, -0.11) +
            g(d, 0, 0.0105 * w, w > 1 ? 0.8 : 1.1) +
            g(d, 0.026 * w, 0.0095 * w, -0.24) +
            g(d, 0.27, 0.045, k === 'block3' ? -0.28 : k === 'stemi' ? 0.42 : 0.28);
          if (k === 'stemi' && d > 0.02 && d < 0.3) y += 0.34 * Math.min(1, (d - 0.02) * 30, (0.3 - d) * 12);
        }
        if (k === 'af') y += 0.035 * Math.sin(x * 41) + 0.03 * Math.sin(x * 57 + Math.sin(x * 5) * 2) + 0.02 * Math.sin(x * 33);
        if (k === 'flutter') y += 0.17 * (1 - 2 * ((x * 5) % 1)) * 0.8;
        if (k === 'block3') y += g((x + 0.2) % 0.78, 0.3, 0.022, 0.15);
        return y;
      };
    };
    const set = q => {
      k = q;
      sig = make(q);
      seen.add(q);
      if (!quiz) {
        tell.replaceChildren(T(`**${K[q][0]}.** ${K[q][1]}`));
        if (seen.size >= 10) M.win('ten');
      }
      stage.setLive({ beat: q === 'vf' ? 0 : K[q][2], spark: ['vf', 'vt', 'af'].includes(q) ? 0 : 1 });
    };
    const learn = () => {
      quiz = false;
      box.replaceChildren(
        h(
          'div.scroll',
          Object.keys(K).map(q =>
            chip(K[q][0], q === k, () => {
              set(q);
              learn();
            }),
          ),
        ),
        tell,
        btn('Test me', ask, { kind: 'red', icon: 'trophy' }),
      );
    };
    const ask = () => {
      quiz = true;
      const q = pickOne(Object.keys(K).filter(x => x !== k));
      set(q);
      const o = shuffle([q, ...shuffle(Object.keys(K).filter(x => x !== q)).slice(0, 3)]),
        res = h('div', { 'aria-live': 'polite' }),
        bs = o.map(x =>
          h(
            'button.opt',
            {
              type: 'button',
              style: { background: 'var(--drape2)', color: 'var(--bone)' },
              onclick: () => {
                asked++;
                const ok = x === q;
                run = ok ? run + 1 : 0;
                if (ok) {
                  score++;
                  snd.good();
                  gain(4, 'rhythm');
                } else snd.bad();
                if (run >= 5) M.win('five');
                bs.forEach((b, i) => {
                  b.disabled = true;
                  if (o[i] === q) b.style.cssText = 'background:var(--okbg);color:var(--ok)';
                });
                res.replaceChildren(
                  h('p.tell', T(`${ok ? '**Right.**' : `It was **${K[q][0]}**.`} ${K[q][1]}`)),
                  h(
                    'div.row',
                    { style: { 'margin-top': '12px' } },
                    btn('Next trace', ask, { kind: 'red', icon: 'next' }),
                    btn('Back to learning', learn, { kind: 'quiet' }),
                  ),
                );
              },
            },
            h('i'),
            K[x][0],
          ),
        );
      box.replaceChildren(h('h2', 'Which rhythm is this?'), h('p.muted', `${score} of ${asked} right, ${run} in a row`), h('div.opts', bs), res);
    };
    const node = h('div.panel', sc, h('p.muted', 'Small squares are 0.04 s, large squares 0.2 s.'), box, M);
    set('normal');
    learn();
    let t = 0,
      was = 0;
    return {
      node,
      start() {
        set(k);
        stop = loop(dt => {
          t += dt;
          sc.fit();
          const g = sc.g,
            W = sc.w,
            H = sc.h,
            px = 74;
          g.fillStyle = '#fff6f2';
          g.fillRect(0, 0, W, H);
          for (let i = 0, s = px * 0.04; i * s < W; i++) {
            g.strokeStyle = i % 5 ? '#f7d3c8' : '#eba592';
            g.lineWidth = i % 5 ? 0.7 : 1.2;
            g.beginPath();
            g.moveTo(i * s, 0);
            g.lineTo(i * s, H);
            g.stroke();
          }
          for (let i = 0, s = px * 0.04; i * s < H; i++) {
            g.strokeStyle = i % 5 ? '#f7d3c8' : '#eba592';
            g.lineWidth = i % 5 ? 0.7 : 1.2;
            g.beginPath();
            g.moveTo(0, i * s);
            g.lineTo(W, i * s);
            g.stroke();
          }
          const span = W / px,
            page = Math.floor(t / span),
            hd = (t % span) * px;
          g.strokeStyle = '#1b1210';
          g.lineWidth = 2;
          g.lineJoin = 'round';
          for (const [a, b, o] of [
            [0, hd, page * span],
            [hd + 14, W, (page - 1) * span],
          ]) {
            g.beginPath();
            for (let x = a; x <= b; x += 1) {
              const tt = x / px + o,
                y = H * 0.62 - (tt < 0 ? 0 : sig(tt)) * H * 0.36;
              x === a ? g.moveTo(x, y) : g.lineTo(x, y);
            }
            g.stroke();
          }
          const v = sig(t);
          if (v > 0.7 && was <= 0.7) snd.beep();
          was = v;
        });
      },
      stop() {
        stop?.();
      },
    };
  },
  listen() {
    const P = {
        normal: ['Healthy heart', 'Lub, dub, silence. The gap between them is short, the gap after is long.'],
        as: ['Narrow aortic valve', 'A harsh whoosh between lub and dub, loudest in the middle. Blood is forced through a tight door.'],
        mr: ['Leaky mitral valve', 'A blowing sound filling all of systole, best at the apex. Blood leaks back into the atrium.'],
        ar: ['Leaky aortic valve', 'A soft sigh just after dub, fading away. Blood falls back into the ventricle.'],
        s3: ['Third heart sound', 'Lub, dub, ta. An extra thud in early filling: normal in the young, a warning in older hearts.'],
      },
      AREA = {
        aortic: ['Aortic area', [-0.012, -0.07, 0.545], { as: 1, ar: 0.9, mr: 0.25, s3: 0.3 }],
        pulmonary: ['Pulmonary area', [0.034, -0.075, 0.53], { as: 0.7, ar: 0.8, mr: 0.3, s3: 0.3 }],
        tricuspid: ['Tricuspid area', [0.004, -0.09, 0.447], { as: 0.4, ar: 0.6, mr: 0.45, s3: 0.6 }],
        mitral: ['Apex', [0.066, -0.07, 0.44], { as: 0.45, ar: 0.4, mr: 1, s3: 1 }],
      };
    const sc = scope(150, 'Sound recording of one heartbeat'),
      tell = h('p.tell', { 'aria-live': 'polite' }),
      box = h('div.stack'),
      spots = h('div.scroll');
    let who = 'normal',
      at = 'mitral',
      quiz = false,
      stop,
      off,
      right = 0;
    const M = missions('listen', [
        ['all', 'Listen to all five hearts'],
        ['three', 'Diagnose three patients by ear'],
      ]),
      seen = new Set();
    const v = () => (who === 'normal' ? 0 : AREA[at][2][who] || 0.3),
      say = k => {
        const m = v();
        if (k === 1) {
          snd.lub(0.6);
          if (who === 'as') snd.hiss(210, 1.2, 0.3, 0.3 * m, 0.05, 'diamond');
          if (who === 'mr') snd.hiss(330, 1.4, 0.36, 0.24 * m, 0.01, 'flat');
        } else {
          snd.dub(0.5);
          if (who === 'ar') snd.hiss(420, 1.6, 0.42, 0.2 * m, 0.03, 'fall');
          if (who === 's3') snd.tone(48, 0.09, 0.42 * m, 'sine', 0.15, 0.7);
        }
      };
    const draw = () => {
      sc.fit();
      const g = sc.g,
        W = sc.w,
        H = sc.h,
        m = v();
      g.clearRect(0, 0, W, H);
      const ph = (stage.beat.ph || 0) % 1,
        env = p => {
          const b = (c, s, a) => a * Math.exp(-((p - c) ** 2) / (2 * s * s));
          let e = b(0.19, 0.014, 1) + b(0.5, 0.011, 0.8);
          if (who === 'as' && p > 0.22 && p < 0.47) e += 0.55 * m * Math.sin(((p - 0.22) / 0.25) * Math.PI);
          if (who === 'mr' && p > 0.19 && p < 0.5) e += 0.42 * m;
          if (who === 'ar' && p > 0.51 && p < 0.85) e += 0.4 * m * (1 - (p - 0.51) / 0.34);
          if (who === 's3') e += b(0.64, 0.012, 0.5 * m);
          return e;
        };
      g.strokeStyle = C.o2;
      g.lineWidth = 1.6;
      g.beginPath();
      for (let x = 0; x < W; x++) {
        const p = x / W,
          y = env(p) * H * 0.42 * Math.sin(x * 2.1) * (0.7 + 0.3 * Math.sin(x * 0.73));
        g.moveTo(x, H / 2 - Math.abs(y) - 1);
        g.lineTo(x, H / 2 + Math.abs(y) + 1);
      }
      g.stroke();
      g.fillStyle = '#fff';
      g.fillRect(ph * W, 8, 2, H - 16);
      g.font = '600 14px Hyper, system-ui';
      g.fillStyle = '#bcd8d2';
      g.textAlign = 'center';
      g.fillText('lub', 0.19 * W, H - 8);
      g.fillText('dub', 0.5 * W, H - 8);
    };
    const areas = () =>
        spots.replaceChildren(
          ...Object.keys(AREA).map(k =>
            chip(AREA[k][0], k === at, () => {
              at = k;
              areas();
              show();
            }),
          ),
        ),
      show = () => {
        stage.setLive({ beat: 58 });
        if (!quiz) {
          tell.replaceChildren(T(`**${P[who][0]}.** ${P[who][1]}`));
          seen.add(who);
          if (seen.size === 5) M.win('all');
        }
      };
    const learn = () => {
        quiz = false;
        box.replaceChildren(
          h('h2', 'Choose a patient'),
          h(
            'div.scroll',
            Object.keys(P).map(k =>
              chip(P[k][0], k === who, () => {
                who = k;
                learn();
              }),
            ),
          ),
          tell,
          btn('Test my ears', ask, { kind: 'red', icon: 'trophy' }),
        );
        show();
      },
      ask = () => {
        quiz = true;
        who = pickOne(Object.keys(P).filter(k => k !== who));
        const res = h('div', { 'aria-live': 'polite' }),
          bs = Object.keys(P).map(k =>
            h(
              'button.opt',
              {
                type: 'button',
                style: { background: 'var(--drape2)', color: 'var(--bone)' },
                onclick: () => {
                  const ok = k === who;
                  if (ok) {
                    right++;
                    snd.good();
                    gain(4, 'good ears');
                    if (right >= 3) M.win('three');
                  }
                  bs.forEach((b, i) => {
                    b.disabled = true;
                    if (Object.keys(P)[i] === who) b.style.cssText = 'background:var(--okbg);color:var(--ok)';
                  });
                  res.replaceChildren(
                    h('p.tell', T(`${ok ? '**Right.**' : `It is **${P[who][0]}**.`} ${P[who][1]}`)),
                    h(
                      'div.row',
                      { style: { 'margin-top': '12px' } },
                      btn('Next patient', ask, { kind: 'red' }),
                      btn('Back', learn, { kind: 'quiet' }),
                    ),
                  );
                },
              },
              h('i'),
              P[k][0],
            ),
          );
        box.replaceChildren(h('h2', 'What do you hear?'), h('p.muted', 'Move the stethoscope before you decide.'), h('div.opts', bs), res);
      };
    const node = h(
      'div.panel',
      h('p.tell', 'Turn your sound on. Headphones are best: these notes are very low.'),
      sc,
      h('h2', 'Where do you listen?'),
      spots,
      box,
      M,
    );
    areas();
    learn();
    return {
      node,
      start() {
        show();
        stage.listeners.beat.push((off = say));
        stop = loop(draw);
      },
      stop() {
        stop?.();
        const L = stage.listeners.beat,
          i = L.indexOf(off);
        if (i >= 0) L.splice(i, 1);
      },
    };
  },
};

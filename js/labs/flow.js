import { h, chip, btn, clamp, S as T, put } from '../ui.js';
import { slider, reads, scope, plot, legend, missions, loop, C } from './kit.js';
import { Body, sat } from '../physio.js';
import { stage } from '../stage.js';
import * as snd from '../sound.js';
export const labs = {
  pressure() {
    const b = new Body();
    const warm = () => {
      b.reset();
      for (let i = 0; i < 300; i++) b.step(0.1);
    };
    warm();
    const sc = scope(230, 'Blood pressure, heart rate and output over the last minute'),
      R = reads({ bp: 'mmHg', hr: 'heart rate', co: 'output, L/min', bv: 'blood, litres', svr: 'resistance' }),
      tell = h('p.tell', { 'aria-live': 'polite' }, 'A healthy adult at rest. Do something to them.'),
      M = missions('pressure', [
        ['hide', 'Bleed 1 litre and watch the mean pressure stay above 80'],
        ['noreflex', 'Do the same with the reflex switched off'],
        ['save', 'Bring a patient back above 85 after losing more than 1.8 litres'],
      ]);
    let lost = 0,
      bleeding = 0,
      reflex = true,
      tilt = 0,
      buf = [],
      t = 0,
      worst = 200,
      stop;
    const say = s => tell.replaceChildren(T(s));
    const setReflex = v => {
      reflex = v;
      for (const k of ['heart', 'vessels', 'hormones']) b.auto[k] = v ? 1 : 0;
      if (!v) {
        b.hrSet = 70;
        b.conSet = 1;
        b.toneSet = 1;
        b.adrSet = 0;
        b.venSet = 1;
      }
    };
    const row = h('div.row');
    const paint = () =>
      row.replaceChildren(
        btn(
          bleeding ? 'Bleeding…' : 'Lose 500 mL',
          () => {
            bleeding += 0.5;
            paint();
            say('Less blood returns to the heart, so each beat is smaller. Watch the rate and the resistance answer.');
          },
          { kind: 'red', disabled: bleeding > 0 },
        ),
        btn(tilt ? 'Lie down' : 'Stand up', () => {
          tilt = tilt ? 0 : 1;
          paint();
          say(
            tilt
              ? 'Half a litre has dropped into the legs. The baroreflex has a second or two to react.'
              : 'Blood runs back to the chest, the next beats are bigger, and the reflex relaxes.',
          );
        }),
        btn(
          'Give 500 mL',
          () => {
            b.drip = 6;
            setTimeout(() => {
              b.drip = 0;
            }, 5000);
            lost = Math.max(0, lost - 0.5);
            say('Fluid refills the tank. It restores volume, not haemoglobin.');
          },
          { icon: 'plus' },
        ),
        chip('Baroreflex ' + (reflex ? 'on' : 'off'), reflex, () => {
          setReflex(!reflex);
          paint();
          say(reflex ? 'The medulla is listening again.' : 'The nerves are cut. The heart no longer knows what the pressure is.');
        }),
        chip(
          'Start again',
          false,
          () => {
            warm();
            setReflex(true);
            lost = bleeding = tilt = 0;
            worst = 200;
            buf = [];
            paint();
            say('A healthy adult at rest.');
          },
          'reset',
        ),
      );
    const drug = h(
      'div.sls',
      slider(
        'Noradrenaline drip (tightens vessels)',
        0,
        1,
        0,
        0.05,
        x => Math.round(x * 100) + '%',
        x => {
          b.extra = x;
        },
      ),
      slider(
        'Beta blocker (slows and weakens)',
        0,
        1,
        0,
        0.05,
        x => Math.round(x * 100) + '%',
        x => {
          b.beta = x;
        },
      ),
    );
    paint();
    const node = h(
      'div.panel',
      R,
      sc,
      legend([
        ['mean pressure', C.red],
        ['heart rate', C.gold],
        ['output ×10', C.o2],
      ]),
      tell,
      row,
      drug,
      M,
    );
    return {
      node,
      start() {
        stop = loop(dt => {
          t += dt;
          if (bleeding > 0) {
            const d = Math.min(bleeding, dt * 0.12);
            bleeding -= d;
            lost += d;
            b.bv -= d;
            if (bleeding <= 0) {
              bleeding = 0;
              paint();
            }
          }
          const pool = tilt * 0.55;
          b.bv -= pool;
          const s0 = b.toneSet,
            h0 = b.hrSet;
          b.step(dt);
          b.bv += pool;
          if (b.extra) b.tone += b.extra * dt * 1.3 * (1.9 - b.tone > 0 ? 1 : 0);
          if (b.beta) {
            b.hr -= b.beta * Math.max(0, b.hr - 52) * dt * 0.9;
            b.con -= b.beta * (b.con - 0.7) * dt;
          }
          stage.beat.bpm = b.hr;
          stage.breath.rpm = b.rr;
          if (!buf.length || t - buf.at(-1)[0] > 0.1) buf.push([t, b.map, b.hr, b.co * 10]);
          while (buf[0] && buf[0][0] < t - 45) buf.shift();
          plot(sc, {
            x: [Math.max(0, t - 45), Math.max(45, t)],
            y: [0, 200],
            yt: [0, 40, 80, 120, 160],
            bands: [{ y: [70, 105], label: 'healthy mean pressure', color: '#8fe3a81c' }],
            lines: [
              { pts: buf.map(p => [p[0], p[3]]), color: C.o2, w: 2 },
              { pts: buf.map(p => [p[0], p[2]]), color: C.gold, w: 2 },
              { pts: buf.map(p => [p[0], p[1]]), color: C.red, w: 3 },
            ],
            pad: [14, 12, 10, 40],
          });
          R.set({
            bp: b.sys.toFixed(0) + '/' + b.dia.toFixed(0),
            hr: b.hr.toFixed(0),
            co: b.co.toFixed(1),
            bv: b.bv.toFixed(1),
            svr: b.svr.toFixed(0),
          });
          if (lost > 1.8) worst = Math.min(worst, b.map);
          if (lost >= 0.99 && !bleeding && t > 6) {
            if (reflex && b.map > 80) M.win('hide');
            if (!reflex) M.win('noreflex');
          }
          if (worst < 72 && b.map > 85) M.win('save');
        });
      },
      stop() {
        stop?.();
      },
    };
  },
  spiro() {
    const D = {
      Healthy: { r: 1, c: 1, vc: 4.8, rv: 1.2 },
      Asthma: { r: 3.4, c: 1, vc: 4.3, rv: 1.8 },
      'Stiff lungs': { r: 0.9, c: 0.5, vc: 2.5, rv: 0.9 },
      COPD: { r: 5, c: 1.35, vc: 3.7, rv: 3.0 },
    };
    let d = 'Healthy',
      mode = 'quiet',
      t = 0,
      v = 0,
      mt = 0,
      buf = [],
      fl = [],
      blow = null,
      inh = false,
      stop;
    const S0 = { r: 1, c: 1 },
      sc = scope(240, 'Volume of air over time'),
      f2 = scope(200, 'Flow volume loop'),
      R = reads({ f1: 'first second, L', fvc: 'whole breath, L', q: 'ratio' }),
      tell = h('p.tell', { 'aria-live': 'polite' }, 'Quiet breathing. Half a litre in, half a litre out.'),
      M = missions('spiro', [
        ['blow', 'Record a forced breath in a healthy person'],
        ['ob', 'Find an obstructive pattern: ratio below 0.7'],
        ['re', 'Find a restrictive pattern: small, but quick'],
        ['inhaler', 'Give the person with asthma an inhaler and see the ratio rise'],
      ]);
    let lastRatio = null;
    const P = () => {
      const p = D[d];
      return { r: p.r * S0.r, vc: p.vc * (S0.c > 1 ? 1 : 0.55 + 0.45 * S0.c), rv: p.rv, irv: 0 };
    };
    const row = h('div.scroll'),
      act = h('div.row');
    const pick = k => {
      d = k;
      S0.r = 1;
      blow = null;
      buf = [];
      fl = [];
      mode = 'quiet';
      lastRatio = null;
      paint();
      tell.replaceChildren(
        T(
          {
            Healthy: 'Clear pipes and springy lungs.',
            Asthma: 'The airways are narrow. Everything is there, but it leaves slowly.',
            'Stiff lungs': 'Scarred lungs hold little air, but let it go at once.',
            COPD: 'Slack lungs and collapsing airways. Air is trapped inside.',
          }[k],
        ),
      );
    };
    const paint = () => {
      row.replaceChildren(...Object.keys(D).map(k => chip(k, k === d, () => pick(k))));
      put(
        act,
        btn(
          'Deep breath, then blow hard',
          () => {
            mode = 'in';
            mt = 0;
            blow = null;
            fl = [];
            snd.audio();
          },
          { kind: 'red', icon: 'lungs' },
        ),
        d === 'Asthma' &&
          btn(
            S0.r < 1 ? 'Inhaler given' : 'Give an inhaler',
            () => {
              S0.r = 0.42;
              paint();
              tell.replaceChildren(T('Salbutamol relaxes the muscle around the airways. Blow again.'));
            },
            { disabled: S0.r < 1 },
          ),
      );
    };
    paint();
    const node = h(
      'div.panel',
      row,
      R,
      sc,
      act,
      tell,
      h(
        'div',
        h('h2', 'Flow against volume'),
        h(
          'p.muted',
          { style: { margin: '6px 0 10px' } },
          'A healthy curve leaps up and slides down in a straight line. Narrow airways scoop it out.',
        ),
        f2,
      ),
      M,
    );
    return {
      node,
      start() {
        stop = loop(dt => {
          const p = P(),
            frc = p.rv + p.vc * 0.28,
            top = p.rv + p.vc;
          t += dt;
          mt += dt;
          const pv = v;
          if (mode === 'quiet') {
            v = frc + 0.25 * (1 - Math.cos((t * 2 * Math.PI) / 4.2));
          } else if (mode === 'in') {
            v += (top - v) * (1 - Math.exp(-dt * 2.6)) + dt * 0.15;
            if (v >= top - 0.04 || mt > 2.4) {
              v = Math.min(v, top);
              mode = 'out';
              mt = 0;
              blow = { v0: v, f1: null, t: 0 };
              snd.hiss(900, 0.6, 1.8, 0.22);
            }
          } else if (mode === 'out') {
            const left = v - p.rv,
              fmax =
                ((9.5 * Math.min(1, (left / p.vc) * (1.25 - 0.08 * Math.min(3, p.r)) + 0.02)) / p.r ** 0.92) *
                Math.min(1, mt * 18) *
                (p.r > 2 ? 0.55 + 0.45 * (left / p.vc) : 1);
            v -= fmax * dt;
            blow.t += dt;
            fl.push([blow.v0 - v, fmax]);
            if (blow.f1 == null && blow.t >= 1) blow.f1 = blow.v0 - v;
            if (fmax < 0.09 || mt > 7) {
              blow.fvc = blow.v0 - v;
              blow.f1 ??= blow.fvc;
              const q = blow.f1 / blow.fvc;
              mode = 'hold';
              mt = 0;
              R.set({ f1: blow.f1.toFixed(2), fvc: blow.fvc.toFixed(2), q: q.toFixed(2) });
              tell.replaceChildren(
                T(
                  q < 0.7
                    ? `**Obstructive.** Only ${Math.round(q * 100)}% came out in the first second.`
                    : blow.fvc < 3.2
                      ? '**Restrictive.** The total is small, but the ratio is normal or high.'
                      : 'A **healthy** pattern: about four fifths in the first second.',
                ),
              );
              M.win('blow');
              if (q < 0.7) M.win('ob');
              else if (blow.fvc < 3.2) M.win('re');
              if (d === 'Asthma' && S0.r < 1 && (lastRatio == null || q > 0.7)) M.win('inhaler');
              lastRatio = q;
            }
          } else if (mode === 'hold') {
            const goal = frc;
            v += (goal - v) * (1 - Math.exp(-dt * 2));
            if (mt > 1.8) {
              mode = 'quiet';
              t = 0;
            }
          }
          const Uv = clamp((v - frc) / (top - frc), -0.5, 1.2);
          stage.breath.rpm = 0;
          if (stage.live) {
            stage.live.breathe = 0;
          }
          stage.forceBr = Uv * 1.5;
          buf.push([performance.now() / 1000, v]);
          const now = buf.at(-1)[0];
          while (buf[0][0] < now - 12) buf.shift();
          plot(sc, {
            x: [now - 12, now],
            y: [0, 7],
            yt: [0, 1, 2, 3, 4, 5, 6],
            yl: 'litres in the lungs',
            bands: [{ y: [0, p.rv], color: '#ff7a6226', label: 'residual volume: never leaves' }],
            lines: [{ pts: buf, color: C.o2, w: 3 }],
            pad: [14, 12, 10, 30],
          });
          plot(f2, {
            x: [0, 5],
            y: [0, 10],
            xt: [0, 1, 2, 3, 4, 5],
            yt: [0, 4, 8],
            xl: 'litres blown out',
            yl: 'L per second',
            lines: [
              {
                pts: [
                  [0, 0],
                  [0.25, 8.6],
                  [4.8, 0],
                ],
                color: '#ffffff40',
                w: 1.5,
                dash: [5, 6],
              },
              { pts: fl, color: C.red, w: 3 },
            ],
            pad: [14, 12, 28, 30],
          });
        });
      },
      stop() {
        stop?.();
        stage.forceBr = null;
      },
    };
  },
  oxygen() {
    const st = { ph: 7.4, co2: 40, temp: 37, dpg: 5, co: 0, hb: 150, foetal: false },
      sc = scope(280, 'Oxygen saturation against oxygen pressure'),
      R = reads({ a: 'full in the lungs', v: 'full in the tissue', d: 'delivered, mL per L' }),
      tell = h('p.tell', { 'aria-live': 'polite' }),
      M = missions('oxygen', [
        ['right', 'Shift the curve so that tissue unloads at least 45%'],
        ['co', 'Poison the blood with carbon monoxide and watch both ends'],
        ['foetal', 'Show why a baby can take oxygen from its mother'],
      ]);
    let ti = 40,
      lu = 100;
    const shift = (p, s = st) =>
        p *
        10 **
          (0.024 * (37 - s.temp) +
            0.44 * (s.ph - 7.4) +
            0.06 * (Math.log10(40) - Math.log10(s.co2)) -
            (0.11 * (s.dpg - 5)) / 2.2 +
            (s.foetal ? 0.13 : 0)),
      f = (p, s = st) => {
        const co = s.co || 0;
        return (1 - co) * sat(shift(p, s) * (1 + co * 1.8));
      },
      norm = p => sat(p);
    const go = () => {
      const a = f(lu),
        v = f(ti),
        del = (a - v) * 1.34 * st.hb;
      R.set({ a: Math.round(a * 100) + '%', v: Math.round(v * 100) + '%', d: del.toFixed(0) });
      plot(sc, {
        x: [0, 110],
        y: [0, 100],
        xt: [0, 27, 40, 60, 80, 100],
        yt: [0, 25, 50, 75, 100],
        xl: 'oxygen pressure, mmHg',
        yl: '% full',
        bands: [
          { x: [ti - 1, ti + 1], color: '#ffffff18' },
          { x: [lu - 1, lu + 1], color: '#ffffff18' },
        ],
        lines: [
          { fn: p => norm(p) * 100, color: '#ffffff60', w: 2, dash: [6, 6] },
          { fn: p => f(p) * 100, color: C.red, w: 4 },
        ],
        marks: [
          { x: ti, y: v * 100, color: C.blue, r: 8, label: 'tissue', dy: 24 },
          { x: lu, y: a * 100, color: C.o2, r: 8, label: 'lungs', dx: -22, dy: 26 },
        ],
      });
      const p50 = (() => {
        for (let p = 5; p < 80; p += 0.2) if (f(p) >= 0.5 * (1 - st.co)) return p;
        return 0;
      })();
      tell.replaceChildren(
        T(
          st.co > 0.1
            ? 'Carbon monoxide takes seats **and** makes the others cling to their oxygen. The top is low, and little is released.'
            : st.foetal
              ? 'Fetal haemoglobin holds tighter. At the low pressures of the placenta it can take oxygen from the mother’s.'
              : p50 > 28.5
                ? `Shifted **right** (half full at ${p50.toFixed(0)} mmHg). Looser grip, more oxygen for the tissue.`
                : p50 < 25.2
                  ? `Shifted **left** (half full at ${p50.toFixed(0)} mmHg). Tighter grip, less is released.`
                  : 'The normal curve. The dashed line stays here for comparison.',
        ),
      );
      if (a - v >= 0.45 && lu >= 90 && st.co === 0) M.win('right');
      if (st.co > 0.25) M.win('co');
      if (st.foetal) M.win('foetal');
    };
    const mk = (k, l, a, b, s, fm) => {
        const e = slider(l, a, b, st[k], s, fm, x => {
          st[k] = x;
          go();
        });
        sl[k] = e;
        return e;
      },
      sl = {};
    const PR = {
      Rest: {},
      'Hard-working muscle': { ph: 7.15, co2: 65, temp: 40, _t: 22 },
      'High mountain': { dpg: 7, ph: 7.45, co2: 30, _l: 50, _t: 32 },
      'Generator indoors': { co: 0.4 },
      'Unborn baby': { foetal: true, _l: 32, _t: 18 },
    };
    const tS = slider(
        'Oxygen in the tissue',
        10,
        60,
        40,
        1,
        x => x + ' mmHg',
        x => {
          ti = x;
          go();
        },
      ),
      lS = slider(
        'Oxygen in the lungs',
        30,
        110,
        100,
        1,
        x => x + ' mmHg',
        x => {
          lu = x;
          go();
        },
      );
    const node = h(
      'div.panel',
      R,
      sc,
      tell,
      h(
        'div.scroll',
        Object.keys(PR).map(k =>
          chip(k, false, () => {
            const p = PR[k];
            Object.assign(st, { ph: 7.4, co2: 40, temp: 37, dpg: 5, co: 0, foetal: false }, p);
            ti = p._t || 40;
            lu = p._l || 100;
            tS.set(ti);
            lS.set(lu);
            for (const i in sl) sl[i].set(st[i]);
            go();
          }),
        ),
      ),
      h(
        'div.sls',
        tS,
        lS,
        mk('ph', 'Blood pH', 6.9, 7.7, 0.01, x => x.toFixed(2)),
        mk('temp', 'Temperature', 33, 42, 0.1, x => x.toFixed(1) + ' °C'),
        mk('co2', 'Carbon dioxide', 20, 80, 1, x => x + ' mmHg'),
        mk('dpg', '2,3-BPG', 2, 9, 0.1, x => x.toFixed(1) + ' mmol/L'),
        mk('co', 'Carbon monoxide', 0, 0.6, 0.02, x => Math.round(x * 100) + '%'),
      ),
      M,
    );
    return { node, start: go };
  },
};

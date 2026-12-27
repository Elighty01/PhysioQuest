import { h, chip, btn, clamp, S as T } from '../ui.js';
import { slider, reads, scope, plot, legend, missions, loop, C } from './kit.js';
import { nernst, ghk, HH } from '../physio.js';
import { stage } from '../stage.js';
import * as snd from '../sound.js';
export const labs = {
  membrane() {
    const base = { ko: 4, ki: 140, nao: 142, nai: 14, clo: 105, cli: 10, pk: 1, pna: 0.04, pcl: 0.45 },
      v = { ...base },
      sc = scope(150, 'Voltmeter from minus 110 to plus 80 millivolts'),
      R = reads({ vm: 'membrane, mV', ek: 'balance point K⁺', ena: 'balance point Na⁺', ecl: 'balance point Cl⁻' }),
      tell = h('p.tell', { 'aria-live': 'polite' }),
      M = missions('membrane', [
        ['rest', 'Bring a resting cell to threshold (−55 mV) by raising potassium **outside** only'],
        ['peak', 'Make the inside positive, as at the peak of an impulse'],
        ['kcell', 'Get the voltage within 3 mV of potassium’s balance point'],
      ]),
      sl = {};
    const P = {
      Rest: {},
      'Impulse peak': { pna: 12, pcl: 0.45 },
      'High potassium': { ko: 9 },
      'Only K⁺ channels': { pna: 0.001, pcl: 0.001 },
      'Pump poisoned': { ki: 60, nai: 90, ko: 12 },
    };
    const go = () => {
      const ek = nernst(1, v.ko, v.ki),
        en = nernst(1, v.nao, v.nai),
        ec = nernst(-1, v.clo, v.cli),
        vm = ghk({ k: v.pk, na: v.pna, cl: v.pcl }, { k: v.ko, na: v.nao, cl: v.clo }, { k: v.ki, na: v.nai, cl: v.cli });
      R.set({ vm: vm.toFixed(0), ek: ek.toFixed(0), ena: '+' + en.toFixed(0), ecl: ec.toFixed(0) });
      plot(sc, {
        x: [-110, 80],
        y: [0, 1],
        xt: [-100, -70, -55, 0, 60],
        pad: [16, 14, 28, 14],
        bands: [
          { x: [-110, -55], color: '#9aa3ff18' },
          { x: [-55, 80], color: '#ff7a6218' },
        ],
        marks: [
          { x: ek, y: 0.22, color: C.blue, label: 'K⁺' },
          { x: ec, y: 0.22, color: C.green, label: 'Cl⁻', dy: 22 },
          { x: en, y: 0.22, color: C.gold, label: 'Na⁺', dx: -14, dy: -12 },
          { x: vm, y: 0.68, r: 11, color: '#fff', label: vm.toFixed(0) + ' mV', dx: -24, dy: -18 },
        ],
      });
      stage.setLive({ ions: 1, pump: v.ki > 80 ? 1 : 0, leak: v.pk > 0.2 ? 1 : 0, kopen: v.pk > 3 ? 1 : 0, naopen: v.pna > 1 ? 1 : 0 });
      const dom =
        Math.abs(vm - ek) < 8
          ? 'The voltage hugs potassium’s balance point, because potassium has the most open doors.'
          : vm > 0
            ? 'Sodium has taken over. With this many sodium doors open, the voltage runs towards **+60 mV**.'
            : vm > -55
              ? 'The cell is past threshold. A nerve would fire, or be stuck unable to recover.'
              : 'Potassium leads, with a small sodium leak pulling the voltage up a little.';
      tell.replaceChildren(T(dom));
      if (vm > -56 && vm < -50 && v.ki === base.ki && v.pna === base.pna && v.nao === base.nao && v.pk === 1) M.win('rest');
      if (vm > 15) M.win('peak');
      if (Math.abs(vm - ek) < 3) M.win('kcell');
    };
    const mk = (k, l, a, b, s, f) =>
        (sl[k] = slider(l, a, b, v[k], s, f, x => {
          v[k] = x;
          go();
        })),
      mm = x => x + ' mmol/L',
      lg = x => (10 ** x).toFixed(x < -1 ? 3 : x < 0 ? 2 : 1);
    const pl = (k, l) =>
      (sl[k] = slider(l, -3, 1.3, Math.log10(v[k]), 0.05, lg, x => {
        v[k] = 10 ** x;
        go();
      }));
    const node = h(
      'div.panel',
      R,
      sc,
      tell,
      h(
        'div.scroll',
        Object.keys(P).map(k =>
          chip(k, false, () => {
            Object.assign(v, base, P[k]);
            for (const i in sl) sl[i].set(i[0] === 'p' ? Math.log10(v[i]) : v[i]);
            go();
          }),
        ),
      ),
      h(
        'div.sls',
        mk('ko', 'Potassium outside', 1, 40, 0.5, mm),
        mk('ki', 'Potassium inside', 20, 160, 1, mm),
        mk('nao', 'Sodium outside', 20, 160, 1, mm),
        mk('nai', 'Sodium inside', 5, 120, 1, mm),
        pl('pk', 'Open potassium channels'),
        pl('pna', 'Open sodium channels'),
      ),
      M,
    );
    return { node, start: go };
  },
  ap() {
    const n = new HH(),
      sc = scope(250, 'Voltage of the axon over time'),
      g2 = scope(110, 'Sodium and potassium conductance'),
      W = 60,
      buf = [],
      st = { amp: 10, gap: 10, ttx: 0, tea: 0, twin: false };
    let t = 0,
      stim = [],
      run = false,
      peak = -99,
      spikes = [],
      last = -99;
    const tell = h('p.tell', { 'aria-live': 'polite' }, 'Press Fire. A brief current pushes on the membrane for one millisecond.'),
      R = reads({ v: 'now, mV', pk: 'highest, mV', sp: 'spikes fired' }),
      M = missions('ap', [
        ['thr', 'Find the weakest single pulse that still fires (within 1 µA)'],
        ['ref', 'Send two pulses so close together that the second one fails'],
        ['tea', 'Make an impulse that is much longer than normal'],
        ['ttx', 'Silence the axon with a strong pulse'],
      ]);
    let lowFire = 99,
      highFail = 0;
    const fire = () => {
      snd.audio();
      buf.length = 0;
      t = 0;
      n.gNa = 120 * (1 - st.ttx);
      n.gK = 36 * (1 - st.tea * 0.82);
      n.v = -65;
      n.m = 0.0529;
      n.h = 0.5961;
      n.n = 0.3177;
      for (let i = 0; i < 3000; i++) n.step(0, 0.01);
      stim = [[5, 6, st.amp]];
      if (st.twin) stim.push([5 + st.gap, 6 + st.gap, st.amp]);
      peak = -99;
      spikes = [];
      last = -99;
      run = true;
    };
    const end = () => {
      run = false;
      const s = spikes.length;
      if (!st.ttx && !st.tea && !st.twin) {
        if (s) lowFire = Math.min(lowFire, st.amp);
        else highFail = Math.max(highFail, st.amp);
        if (s && lowFire - highFail <= 1.01) M.win('thr');
      }
      if (st.twin && s === 1 && !st.ttx && st.amp >= 8) M.win('ref');
      if (st.ttx > 0.8 && st.amp >= 25 && !s) M.win('ttx');
      if (st.tea > 0.5 && buf.filter(b => b[1] > -20).length * 0.1 > 3) M.win('tea');
      tell.replaceChildren(
        T(
          st.ttx > 0.8
            ? 'Tetrodotoxin plugs the sodium channels. However hard you push, there is only a small passive bump.'
            : st.twin && s === 1
              ? 'The second pulse fell in the **refractory period**. Sodium channels were still inactivated.'
              : st.twin && s > 1
                ? 'Both fired. Bring the pulses closer together.'
                : st.tea > 0.5
                  ? 'With potassium channels blocked, the voltage comes down late and slowly.'
                  : s
                    ? 'It fired, at full height. A stronger pulse will not make it taller. Try it.'
                    : '**Below threshold.** The membrane leaks the charge away and settles back.',
        ),
      );
    };
    const draw = () => {
      plot(sc, {
        x: [0, W],
        y: [-90, 60],
        xt: [0, 10, 20, 30, 40, 50, 60],
        yt: [-80, -55, 0, 50],
        xl: 'ms',
        yl: 'mV',
        lines: [
          {
            pts: [
              [0, -55],
              [W, -55],
            ],
            color: '#ffc94a88',
            w: 1.5,
            dash: [5, 6],
          },
          { pts: buf.map(b => [b[0], b[1]]), color: C.red, w: 3 },
        ],
        marks: stim.map(s => ({ x: s[0], y: -86, r: 4, color: C.gold, label: 'pulse', dx: 6, dy: 2 })),
      });
      plot(g2, {
        x: [0, W],
        y: [0, 42],
        yt: [0, 40],
        yl: 'open channels',
        lines: [
          { pts: buf.map(b => [b[0], b[2]]), color: C.gold },
          { pts: buf.map(b => [b[0], b[3]]), color: C.blue },
        ],
        pad: [14, 12, 8, 40],
      });
      R.set({ v: n.v.toFixed(0), pk: peak > -90 ? (peak > 0 ? '+' : '') + peak.toFixed(0) : '–', sp: spikes.length });
    };
    const node = h(
      'div.panel',
      R,
      sc,
      legend([
        ['voltage', C.red],
        ['sodium channels', C.gold],
        ['potassium channels', C.blue],
      ]),
      g2,
      h('div.row', btn('Fire', fire, { kind: 'red', icon: 'pulse' })),
      tell,
      h(
        'div.sls',
        slider(
          'Pulse strength',
          1,
          60,
          st.amp,
          1,
          x => x + ' µA/cm²',
          x => {
            st.amp = x;
          },
        ),
        slider(
          'Tetrodotoxin (blocks sodium)',
          0,
          1,
          0,
          0.1,
          x => Math.round(x * 100) + '%',
          x => {
            st.ttx = x;
          },
        ),
        slider(
          'TEA (blocks potassium)',
          0,
          1,
          0,
          0.1,
          x => Math.round(x * 100) + '%',
          x => {
            st.tea = x;
          },
        ),
        slider(
          'Second pulse after',
          2,
          40,
          st.gap,
          1,
          x => (st.twin ? x + ' ms' : 'off'),
          x => {
            st.gap = x;
            st.twin = true;
          },
        ),
      ),
      h(
        'div.row',
        chip('Send only one pulse', false, () => {
          st.twin = false;
          fire();
        }),
      ),
      M,
    );
    let stop;
    return {
      node,
      start() {
        draw();
        setTimeout(fire, 500);
        stop = loop(dt => {
          if (!run) return;
          const T0 = dt * 22;
          for (let i = 0; i < T0 / 0.01; i++) {
            let I = 0;
            for (const [a, b, c] of stim) if (t >= a && t < b) I = c;
            const v0 = n.v;
            n.step(I, 0.01);
            t += 0.01;
            if (v0 < 0 && n.v >= 0 && t - last > 1.5) {
              last = t;
              spikes.push(t);
              snd.tone(420, 0.03, 0.12, 'square');
              stage.setLive({ spark: 1.4, slow: 0 });
              clearTimeout(draw.t);
              draw.t = setTimeout(() => stage.setLive({ spark: 0 }), 900);
            }
            peak = Math.max(peak, n.v);
            if (!buf.length || t - buf.at(-1)[0] >= 0.1) buf.push([t, n.v, n.iNa, n.iK]);
            if (t >= W) {
              end();
              break;
            }
          }
          draw();
        });
      },
      stop() {
        stop?.();
        clearTimeout(draw.t);
      },
    };
  },
  muscle() {
    const st = { hz: 1, units: 4, len: 2.2, on: true },
      sc = scope(220, 'Muscle force over time'),
      W = 4,
      buf = [];
    let t = 0,
      next = 0,
      tw = [],
      F = 0,
      smooth = 0,
      lo = 9;
    const lf = l => clamp(l < 1.3 ? 0 : l < 2.0 ? 0.2 + ((l - 1.3) / 0.7) * 0.8 : l <= 2.2 ? 1 : 1 - (l - 2.2) / 1.45, 0, 1),
      R = reads({ f: 'force, % of maximum', hz: 'impulses a second', ov: 'filament overlap' }),
      tell = h('p.tell'),
      M = missions('muscle', [
        ['sum', 'Make twitches climb on each other without melting together'],
        ['tet', 'Reach a smooth, fused tetanus'],
        ['none', 'Find a length at which the muscle cannot pull at all'],
        ['max', 'Reach at least 95% force'],
      ]);
    const node = h(
      'div.panel',
      R,
      sc,
      tell,
      h(
        'div.sls',
        slider(
          'Nerve impulses per second',
          1,
          80,
          1,
          1,
          x => x + ' Hz',
          x => {
            st.hz = x;
          },
        ),
        slider(
          'Motor units called in',
          1,
          10,
          4,
          1,
          x => x + ' of 10',
          x => {
            st.units = x;
          },
        ),
        slider(
          'Sarcomere length',
          1.3,
          3.7,
          2.2,
          0.05,
          x => x.toFixed(2) + ' µm',
          x => {
            st.len = x;
          },
        ),
      ),
      M,
    );
    let stop;
    return {
      node,
      start() {
        stop = loop(dt => {
          t += dt;
          if (t >= next) {
            tw.push(t);
            next = t + 1 / st.hz;
            if (tw.length > 60) tw.shift();
            if (st.hz < 12) snd.tone(120, 0.03, 0.05, 'square');
          }
          let s = 0;
          for (const a of tw) {
            const x = (t - a) / 0.055;
            if (x > 0 && x < 14) s += x * Math.exp(1 - x);
          }
          const act = 1 - Math.exp(-s * 0.24);
          F = ((act / 0.995) * lf(st.len) * st.units) / 10;
          smooth += (F - smooth) * 0.35;
          buf.push([t, smooth * 100]);
          while (buf[0] && buf[0][0] < t - W) buf.shift();
          const vs = buf.filter(b => b[0] > t - 1).map(b => b[1]),
            mx = Math.max(...vs),
            mn = Math.min(...vs),
            rip = mx ? (mx - mn) / mx : 1;
          plot(sc, {
            x: [t - W, t],
            y: [0, 105],
            yt: [0, 25, 50, 75, 100],
            yl: '% force',
            lines: [{ pts: buf, color: C.red, w: 3 }],
            pad: [14, 12, 10, 40],
          });
          R.set({ f: (smooth * 100).toFixed(0), hz: st.hz, ov: Math.round(lf(st.len) * 100) + '%' });
          if (t - (loop.u || 0) > 0.12) {
            loop.u = t;
            stage.live && stage.setLive({ slide: Math.max(0.001, clamp((3.0 - st.len) / 2.2, 0, 0.75) * 0.5 + smooth * 0.5) });
          }
          const k = lf(st.len) < 0.02 ? 'none' : rip > 0.9 ? 'tw' : rip > 0.1 ? 'sum' : 'tet';
          if (tell.k !== k) {
            tell.k = k;
            tell.replaceChildren(
              T(
                {
                  none: 'No overlap, no cross-bridges, no force. Calcium and ATP cannot help.',
                  tw: 'Separate **twitches**. The muscle relaxes fully before the next impulse arrives.',
                  sum: 'The next impulse arrives before calcium is cleared, so twitches **add up**.',
                  tet: 'Smooth and strong: fused **tetanus**. In your own movements the motor units take turns, so the pull is smooth at lower rates too.',
                }[k],
              ),
            );
          }
          if (t > 2) {
            if (k === 'sum' && rip < 0.7) M.win('sum');
            if (k === 'tet' && smooth > 0.2) M.win('tet');
            if (k === 'none') M.win('none');
            if (smooth > 0.95) M.win('max');
          }
        });
      },
      stop() {
        stop?.();
      },
    };
  },
};

// Shared pieces for the labs: sliders, a plotting scope, read-outs and missions.
import { h, icon, S as T, clamp } from '../ui.js';
import { S, once, save } from '../store.js';
import * as snd from '../sound.js';
export function slider(label, min, max, val, step, fmt, on, id) {
  id ||= 'sl-' + label.replace(/\W+/g, '-').toLowerCase();
  const out = h('output', { for: id }, fmt(val)),
    i = h('input', { type: 'range', id, min, max, step, value: val }),
    upd = () => {
      i.style.setProperty('--f', ((i.value - min) / (max - min)) * 100 + '%');
      out.textContent = fmt(+i.value);
    };
  i.oninput = () => {
    upd();
    on(+i.value);
  };
  upd();
  const e = h('label.sl', { for: id }, h('span', label, out), i);
  e.set = v => {
    i.value = v;
    upd();
  };
  e.input = i;
  return e;
}
export function reads(defs) {
  const o = {},
    e = h(
      'div.reads',
      Object.entries(defs).map(([k, l]) => h('div', (o[k] = h('b', '–')), h('span', l))),
    );
  e.set = v => {
    for (const k in v) if (o[k] && o[k].textContent !== String(v[k])) o[k].textContent = v[k];
  };
  return e;
}
export function scope(height = 220, label = 'Graph') {
  const c = h('canvas.scope', { role: 'img', 'aria-label': label, style: { height: height + 'px' } });
  c.g = c.getContext('2d');
  c.fit = () => {
    const d = Math.min(2.5, devicePixelRatio || 1),
      w = c.clientWidth || 340,
      H = c.clientHeight || height;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(H * d)) {
      c.width = Math.round(w * d);
      c.height = Math.round(H * d);
    }
    c.g.setTransform(d, 0, 0, d, 0, 0);
    c.w = w;
    c.h = H;
    return c;
  };
  return c;
}
const FONT = '600 13px Hyper, system-ui, sans-serif';
export function plot(c, { x, y, xt = [], yt = [], xl = '', yl = '', lines = [], marks = [], bands = [], pad = [14, 12, 28, 40] }) {
  c.fit();
  const g = c.g,
    [pt, pr, pb, pl] = pad,
    W = c.w - pl - pr,
    H = c.h - pt - pb,
    X = v => pl + ((v - x[0]) / (x[1] - x[0])) * W,
    Y = v => pt + H - ((v - y[0]) / (y[1] - y[0])) * H;
  g.clearRect(0, 0, c.w, c.h);
  g.font = FONT;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const b of bands) {
    g.fillStyle = b.color || '#ffffff12';
    const a = X(b.x ? b.x[0] : x[0]),
      z = X(b.x ? b.x[1] : x[1]),
      t = Y(b.y ? b.y[1] : y[1]),
      u = Y(b.y ? b.y[0] : y[0]);
    g.fillRect(a, t, z - a, u - t);
    if (b.label) {
      g.fillStyle = '#bcd8d2';
      g.textAlign = 'left';
      g.fillText(b.label, a + 6, t + 15);
    }
  }
  g.strokeStyle = '#ffffff1c';
  g.lineWidth = 1;
  g.fillStyle = '#bcd8d2';
  g.textAlign = 'center';
  for (const v of xt) {
    const [n, l] = Array.isArray(v) ? v : [v, v];
    g.beginPath();
    g.moveTo(X(n), pt);
    g.lineTo(X(n), pt + H);
    g.stroke();
    g.fillText(l, clamp(X(n), pl + 8, c.w - pr - 6), c.h - 9);
  }
  g.textAlign = 'right';
  for (const v of yt) {
    const [n, l] = Array.isArray(v) ? v : [v, v];
    g.beginPath();
    g.moveTo(pl, Y(n));
    g.lineTo(pl + W, Y(n));
    g.stroke();
    g.fillText(l, pl - 6, Y(n) + 4);
  }
  if (xl) {
    g.textAlign = 'right';
    g.fillText(xl, c.w - pr, pt + H - 6);
  }
  if (yl) {
    g.textAlign = 'left';
    g.fillText(yl, pl + 6, pt + 13);
  }
  g.save();
  g.beginPath();
  g.rect(pl - 1, pt - 4, W + 3, H + 8);
  g.clip();
  for (const l of lines) {
    g.strokeStyle = l.color;
    g.lineWidth = l.w || 2.6;
    g.setLineDash(l.dash || []);
    g.beginPath();
    if (l.fn) {
      const n = Math.min(240, W);
      for (let i = 0; i <= n; i++) {
        const v = x[0] + ((x[1] - x[0]) * i) / n;
        i ? g.lineTo(X(v), Y(l.fn(v))) : g.moveTo(X(v), Y(l.fn(v)));
      }
    } else {
      let pen = 0;
      for (const p of l.pts || []) {
        if (!p) {
          pen = 0;
          continue;
        }
        pen ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]));
        pen = 1;
      }
    }
    g.stroke();
    if (l.fill) {
      g.lineTo(X(x[1]), Y(y[0]));
      g.lineTo(X(x[0]), Y(y[0]));
      g.fillStyle = l.fill;
      g.fill();
    }
  }
  g.setLineDash([]);
  g.restore();
  for (const m of marks) {
    if (m.v) {
      g.strokeStyle = m.color || '#fff';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(X(m.x), pt);
      g.lineTo(X(m.x), pt + H);
      g.stroke();
    } else {
      g.fillStyle = m.color || '#fff';
      g.beginPath();
      g.arc(X(m.x), Y(m.y), m.r || 5.5, 0, 7);
      g.fill();
    }
    if (m.label) {
      g.font = '700 14px Hyper, system-ui, sans-serif';
      const w = g.measureText(m.label).width,
        a = clamp(X(m.x) + (m.dx ?? 9), pl, c.w - pr - w),
        b = clamp((m.v ? pt + 14 : Y(m.y)) + (m.dy ?? -9), 14, c.h - pb);
      g.fillStyle = m.color || '#fff';
      g.textAlign = 'left';
      g.fillText(m.label, a, b);
      g.font = FONT;
    }
  }
  return { X, Y };
}
export function legend(items) {
  return h(
    'div.row',
    { style: { gap: '6px 18px', 'font-size': '15px', 'font-weight': 600 } },
    items.map(([l, c]) =>
      h(
        'span',
        { style: { display: 'inline-flex', gap: '7px', 'align-items': 'center' } },
        h('i', { style: { width: '18px', height: '4px', 'border-radius': '3px', background: c } }),
        l,
      ),
    ),
  );
}
export function missions(lab, list) {
  const key = 'mis:' + lab,
    got = new Set(S.labs[key] || []),
    rows = list.map(([id, t]) => h('li', { style: { color: got.has(id) ? 'var(--fat)' : '' } }, icon(got.has(id) ? 'check' : 'pin'), T(t)));
  const e = h('section.stack', h('h2', 'Try to'), h('ul.ticks', rows));
  e.win = id => {
    if (got.has(id)) return;
    const i = list.findIndex(m => m[0] === id);
    if (i < 0) return;
    got.add(id);
    S.labs[key] = [...got];
    rows[i].style.color = 'var(--fat)';
    rows[i].firstChild.replaceWith(icon('check'));
    snd.good();
    once('labs', key + ':' + id, 15, 'lab goal');
    save();
  };
  e.has = id => got.has(id);
  return e;
}
export function loop(fn) {
  let r = 0,
    l = 0,
    on = true;
  const f = t => {
    if (!on) return;
    r = requestAnimationFrame(f);
    const dt = Math.max(0, Math.min(0.05, (t - l) / 1000 || 0));
    l = t;
    if (!document.hidden) fn(dt, t / 1000);
  };
  r = requestAnimationFrame(f);
  return () => {
    on = false;
    cancelAnimationFrame(r);
  };
}
export const C = { red: '#ff7a62', blue: '#9aa3ff', gold: '#ffc94a', o2: '#9beeff', bone: '#f6f4ec', green: '#8fe3a8', pink: '#ffa8c5' };

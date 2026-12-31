// The drawing board of a live room. Whoever holds the model can point at it, draw over it, write on white pages, and show pictures or
// slides. Lines travel as numbers and not as a film: they are sharp on every screen, and an hour of them is smaller than one photo.
//
// In the state of the person who draws:  bd { i: the page, k: 'm' over the model, 'w' white, 'p' picture, n, of: which one of how many, r: changes }
// Messages on the topic 'ink'; i is always the page, and e the number of the change on it:
//   { i, s, c, o, p: [x, y, …] }   more points for line s, from point o on
//   { i, s, c, p, e }              the whole line, when it is finished; with t it is a word at that place
//   { i, u: [s, …], e }            these lines are gone
//   { i, f: [lines], a, z, e }     everything on the page, part a of z, for somebody who came late
//   { i, pic, m }                  the picture of a page
//   { i, q: 1 or 2 }               somebody asks for the lines, or for the picture too
//   { i, at: [x, y] }              the pointer
import { h, icon, btn, toast, sheet, download } from './ui.js';

const UNIT = 1000, // over the model: the height of the stage, from its middle. On a page: its width, from the corner
  MANY = 300, // points in one line; a longer one goes on as the next
  PAGES = 60,
  key = () => Math.random().toString(36).slice(2, 8),
  INK = {
    m: ['#ffc94a', '#9beeff', '#ffffff', '#ff6a55'],
    w: ['#0b2f2f', '#d3341f', '#2454c7', '#14865a'],
    p: ['#e0301a', '#1d4fd0', '#0b2f2f', '#0f7d50'],
  },
  num = x => (Number.isFinite(+x) ? Math.max(-9999, Math.min(9999, Math.round(+x))) : 0);

/* what came from somebody else, made safe */
const line = d => {
  if (!d || typeof d.s !== 'string' || !/^[a-z0-9]{1,8}$/.test(d.s) || !Array.isArray(d.p)) return null;
  const p = d.p.slice(0, MANY * 2 + 2).map(num);
  if (p.length < 2 || p.length % 2) return null;
  return { s: d.s, c: Math.max(0, Math.min(3, d.c | 0)), p, ...(typeof d.t === 'string' && d.t ? { t: d.t.slice(0, 80) } : {}) };
};

export class Board {
  constructor(R) {
    this.R = R;
    this.pages = new Map(); // everything I know, by page
    this.list = []; // the pages I have made myself, in their order
    this.L = new Set();
    this.asked = new Map();
    this.off = [R.on('ink', (d, from) => this.hear(d, from)), R.onPeople(() => this.sync())];
    R.onEnd(() => this.end());
  }
  /* whoever holds the model */
  lead() {
    const c = this.R.host?.p.s?.ctl;
    return c && this.R.people.has(c) ? c : this.R.host?.id;
  }
  onChange(f) {
    this.L.add(f);
    return () => this.L.delete(f);
  }
  tell() {
    this.L.forEach(f => f());
  }
  get mine() {
    return this.lead() === this.R.id;
  }
  /* what everybody should see now */
  get now() {
    const b = (this.mine ? this.R.p : this.R.people.get(this.lead())?.p)?.bd;
    return b && typeof b.i === 'string' && /^[mwp][a-z0-9]{1,8}$/.test(b.i) ? { ...b, k: b.i[0], n: b.n | 0, of: b.of | 0, r: b.r | 0 } : null;
  }
  page(i, make = true) {
    let g = this.pages.get(i);
    if (!g && make) {
      this.pages.set(i, (g = { i, k: i[0], r: 0, st: new Map(), wide: 4 / 3 }));
      /* of other people's pages only the last few are kept: when an old one is shown again, it is asked for again */
      for (const k of [...this.pages.keys()].filter(k => k !== i && !this.list.includes(k)).slice(0, -12)) {
        this.pages.get(k).pic?.close?.();
        this.pages.delete(k);
      }
    }
    return g;
  }
  /* A picture that is unpacked takes some 6 MB, so only the last few stay unpacked */
  async unpack(g) {
    if (g.pic || g.busy || !g.blob) return;
    g.busy = true;
    try {
      const b = new Blob([g.blob], { type: g.mime });
      g.pic = window.createImageBitmap ? await createImageBitmap(b) : await photo(b);
      g.wide = Math.max(0.3, Math.min(4, g.pic.width / g.pic.height));
      this.open = [g, ...(this.open || []).filter(x => x !== g)];
      for (const x of this.open.splice(3)) {
        x.pic?.close?.();
        x.pic = null;
      }
      this.tell();
    } catch (e) {
      console.warn(e); // not a picture: the page stays white
      g.busy = 'no';
      return;
    }
    g.busy = false;
  }
  /* ---------- for the person who draws ---------- */
  show(i) {
    const n = this.list.indexOf(i),
      g = i && this.page(i);
    this.R.set({ bd: i ? { i, r: g.r, ...(n >= 0 ? { n: n + 1, of: this.list.length } : {}) } : null });
    if (g?.blob && !g.sent) {
      g.sent = true;
      this.R.send('ink', { i, pic: g.blob, m: g.mime });
    }
    this.tell();
  }
  say(g, d) {
    g.r++;
    this.R.send('ink', { i: g.i, ...d, e: g.r });
    if (this.now?.i === g.i) this.R.set({ bd: { ...this.R.p.bd, r: g.r } });
    this.tell();
  }
  /* over the model: a drawing belongs to one view of it, and goes when the model is turned */
  over() {
    this.show('m' + key());
  }
  turned() {
    const b = this.now;
    if (this.mine && b?.k === 'm' && this.page(b.i).st.size) this.over();
  }
  white() {
    if (this.list.length >= PAGES) return toast(`${PAGES} pages are the most a board can hold`);
    const i = 'w' + key(),
      at = this.list.indexOf(this.now?.i);
    this.list.splice(at < 0 ? this.list.length : at + 1, 0, i);
    this.show(i);
  }
  add(blob, mime, wide) {
    if (this.list.length >= PAGES) return false;
    const i = 'p' + key(),
      g = this.page(i);
    Object.assign(g, { blob, mime, wide });
    this.list.push(i);
    return i;
  }
  go(d) {
    const n = this.list.indexOf(this.now?.i);
    const i = this.list[n < 0 ? this.list.length - 1 : n + d];
    if (i) this.show(i);
  }
  close() {
    this.back = this.now?.k === 'm' ? '' : this.now?.i;
    this.show(null);
  }
  /* what the finger does */
  down(x, y, c) {
    const b = this.now;
    if (!b) return;
    this.cur = { i: b.i, s: key(), c, p: [num(x), num(y)], o: 0 };
    this.page(b.i).st.set(this.cur.s, this.cur);
    this.tell();
  }
  move(x, y) {
    const l = this.cur;
    if (!l) return;
    const n = l.p.length;
    if (Math.hypot(x - l.p[n - 2], y - l.p[n - 1]) < 4) return;
    l.p.push(num(x), num(y));
    if (l.p.length >= MANY * 2) {
      this.up();
      this.down(x, y, l.c);
      return;
    }
    const t = Date.now();
    if (t - (this.st || 0) > (this.R.kind === 'claude' ? 150 : 80)) {
      this.st = t;
      this.R.send('ink', { i: l.i, s: l.s, c: l.c, o: l.o, p: l.p.slice(l.o) });
      l.o = l.p.length;
    }
    this.tell();
  }
  up() {
    const l = this.cur;
    this.cur = null;
    if (l) this.say(this.page(l.i), { s: l.s, c: l.c, p: l.p });
  }
  word(x, y, c, t) {
    const g = this.now && this.page(this.now.i),
      l = { s: key(), c, p: [num(x), num(y)], t: t.slice(0, 80) };
    if (!g) return;
    g.st.set(l.s, l);
    this.say(g, l);
  }
  /* takes away what lies under the finger */
  rub(x, y, near = 22) {
    const g = this.now && this.page(this.now.i),
      hit = [];
    if (!g) return;
    for (const l of g.st.values()) {
      if (l.t) {
        if (x > l.p[0] - 10 && x < l.p[0] + l.t.length * 24 && Math.abs(y - l.p[1]) < 34) hit.push(l.s);
        continue;
      }
      for (let i = 0; i < l.p.length; i += 2) {
        const a = l.p[i],
          b = l.p[i + 1],
          c = l.p[i + 2] ?? a,
          d = l.p[i + 3] ?? b,
          q = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)));
        if (Math.hypot(x - a - q * (c - a), y - b - q * (d - b)) < near) {
          hit.push(l.s);
          break;
        }
      }
    }
    if (hit.length) this.lift(g, hit);
  }
  lift(g, l) {
    this.gone = { i: g.i, l: l.map(s => g.st.get(s)).filter(Boolean) };
    for (const s of l) g.st.delete(s);
    this.say(g, { u: l });
  }
  undo() {
    const g = this.now && this.page(this.now.i);
    if (!g) return;
    if (this.gone?.i === g.i) {
      for (const l of this.gone.l) {
        g.st.set(l.s, l);
        this.say(g, { s: l.s, c: l.c, p: l.p, ...(l.t ? { t: l.t } : {}) });
      }
      this.gone = null;
      return;
    }
    const last = [...g.st.keys()].at(-1);
    if (last) {
      g.st.delete(last);
      this.say(g, { u: [last] });
    }
  }
  clear() {
    const g = this.now && this.page(this.now.i);
    if (g?.st.size) this.lift(g, [...g.st.keys()]);
  }
  point(x, y) {
    const t = Date.now(),
      b = this.now;
    if (!b) return;
    this.dot = { i: b.i, x: num(x), y: num(y), t };
    this.tell();
    if (t - (this.pt || 0) < (this.R.kind === 'claude' ? 140 : 70)) return;
    this.pt = t;
    this.R.send('ink', { i: b.i, at: [num(x), num(y)] });
  }
  /* ---------- for everyone ---------- */
  hear(d, from) {
    if (from === this.R.id || !d || typeof d.i !== 'string' || !/^[mwp][a-z0-9]{1,8}$/.test(d.i)) return;
    if (d.q) return this.mine && this.answer(d, from);
    if (from !== this.lead()) return;
    const g = this.page(d.i),
      e = d.e | 0;
    if (Array.isArray(d.at)) {
      this.dot = { i: d.i, x: num(d.at[0]), y: num(d.at[1]), t: Date.now() };
      return this.tell();
    }
    if (d.pic) return this.picture(g, d);
    if (Array.isArray(d.f)) {
      if (e < g.r) return;
      const a = d.a | 0;
      if (a < 0 || a > 399) return;
      if (g.parts?.e !== e) g.parts = { e, l: [] };
      g.parts.l[a] = d.f.map(line).filter(Boolean);
      if (Object.keys(g.parts.l).length < Math.min(400, d.z | 0)) return;
      g.st = new Map(g.parts.l.flat().map(l => [l.s, l]));
      g.r = e;
      g.parts = null;
      this.asked.delete(d.i);
      return this.tell();
    }
    if (!e) {
      const l = line(d);
      if (!l) return;
      const old = g.st.get(l.s);
      if (!d.o) g.st.set(l.s, l);
      else if (old?.p.length === d.o && old.p.length < MANY * 2 + 2) old.p.push(...l.p);
      return this.tell();
    }
    if (e !== g.r + 1) return this.sync(); // something was missed, or came twice
    g.r = e;
    if (Array.isArray(d.u)) d.u.forEach(s => g.st.delete(s));
    else {
      const l = line(d);
      if (l) {
        g.st.delete(l.s);
        g.st.set(l.s, l);
      }
    }
    this.tell();
  }
  picture(g, d) {
    const b = d.pic instanceof ArrayBuffer ? new Uint8Array(d.pic) : d.pic;
    if (g.blob || !ArrayBuffer.isView(b) || !b.byteLength || b.byteLength > 4e6 || !/^image\/(webp|jpeg|png)$/.test(d.m)) return;
    Object.assign(g, { blob: b, mime: d.m });
    this.unpack(g);
    this.sync();
  }
  /* do I have what is being shown? If not, ask for it */
  sync() {
    const b = this.now,
      k = b && b.i + b.r + b.n + b.of;
    if (k !== this.was) {
      this.was = k;
      this.tell();
    }
    if (this.mine || !b) {
      if (!this.mine && this.R.p.bd) this.R.set({ bd: null }); // I do not hold the model any more
      return;
    }
    if (this.late || !this.lacks(b)) return;
    const last = this.asked.get(b.i) || 0;
    this.late = setTimeout(
      () => {
        this.late = 0;
        const c = this.now,
          q = !this.mine && c && this.lacks(c);
        if (!q) return;
        this.asked.set(c.i, Date.now());
        this.R.sendTo(this.lead(), 'ink', { i: c.i, q });
        this.sync();
      },
      last ? Math.max(400, 3000 - (Date.now() - last)) : 700 + Math.random() * 300, // it may be on its way
    );
  }
  lacks(b) {
    const g = this.page(b.i);
    return b.k === 'p' && !g.blob ? 2 : g.r < b.r ? 1 : 0;
  }
  answer(d, from) {
    const g = this.pages.get(d.i);
    if (!g) return;
    if (d.q === 2 && g.blob) this.R.sendTo(from, 'ink', { i: g.i, pic: g.blob, m: g.mime });
    const max = this.R.kind === 'peer' ? 60000 : 2400,
      parts = [[]];
    let size = 0;
    for (const { s, c, p, t } of g.st.values()) {
      if (this.cur?.s === s) continue;
      const l = { s, c, p, ...(t ? { t } : {}) },
        n = JSON.stringify(l).length;
      if (size && size + n > max) {
        parts.push([]);
        size = 0;
      }
      parts.at(-1).push(l);
      size += n;
    }
    const e = g.r;
    parts.forEach((f, a) =>
      setTimeout(() => !this.R.over && this.R.sendTo(from, 'ink', { i: g.i, f, a, z: parts.length, e }), this.R.kind === 'claude' ? a * 180 : 0),
    );
  }
  end() {
    clearTimeout(this.late);
    this.off.forEach(f => f());
    for (const g of this.pages.values()) g.pic?.close?.();
    this.pages.clear();
  }
}
export const boardOf = R => (R.board ||= new Board(R));

/* ---------- drawing it ---------- */
const trace = (x, p, k, ox, oy) => {
  x.beginPath();
  x.moveTo(ox + p[0] * k, oy + p[1] * k);
  if (p.length === 2) x.lineTo(ox + p[0] * k + 0.01, oy + p[1] * k);
  for (let i = 2; i < p.length; i += 2) {
    const a = p[i],
      b = p[i + 1],
      last = i + 2 >= p.length;
    if (last) x.lineTo(ox + a * k, oy + b * k);
    else x.quadraticCurveTo(ox + a * k, oy + b * k, ox + ((a + p[i + 2]) / 2) * k, oy + ((b + p[i + 3]) / 2) * k);
  }
};
/* where a page lies in a box: how large a unit is, and the corner */
export const lay = (g, w, h) => {
  if (!g || g.k === 'm') return { k: h / UNIT, x: w / 2, y: h / 2 };
  const pw = Math.min(w, h * g.wide);
  return { k: pw / UNIT, x: (w - pw) / 2, y: (h - pw / g.wide) / 2, w: pw, h: pw / g.wide };
};
export function paint(x, g, w, h, dot) {
  const L = lay(g, w, h),
    ink = INK[g.k];
  x.clearRect(0, 0, w, h);
  if (g.k !== 'm') {
    x.fillStyle = '#fff';
    x.fillRect(L.x, L.y, L.w, L.h);
    if (g.pic) x.drawImage(g.pic, L.x, L.y, L.w, L.h);
    x.save();
    x.beginPath();
    x.rect(L.x, L.y, L.w, L.h);
    x.clip();
  }
  x.lineCap = x.lineJoin = 'round';
  const thick = Math.max(2.4, (g.k === 'm' ? 11 : 6.5) * L.k),
    edge = g.k === 'm' ? '#02222299' : g.k === 'p' ? '#ffffffcc' : '';
  for (const l of g.st.values()) {
    const c = ink[l.c];
    if (l.t) {
      x.font = `700 ${Math.max(11, 42 * L.k)}px Gabarito, sans-serif`;
      x.textBaseline = 'middle';
      if (edge) {
        x.strokeStyle = edge;
        x.lineWidth = 6 * L.k + 1.5;
        x.strokeText(l.t, L.x + l.p[0] * L.k, L.y + l.p[1] * L.k);
      }
      x.fillStyle = c;
      x.fillText(l.t, L.x + l.p[0] * L.k, L.y + l.p[1] * L.k);
      continue;
    }
    trace(x, l.p, L.k, L.x, L.y);
    if (edge) {
      x.strokeStyle = edge;
      x.lineWidth = thick + 2.5;
      x.stroke();
    }
    x.strokeStyle = c;
    x.lineWidth = thick;
    x.stroke();
  }
  if (g.k !== 'm') x.restore();
  if (dot) {
    const px = L.x + dot.x * L.k,
      py = L.y + dot.y * L.k,
      r = Math.max(9, 22 * L.k);
    const q = x.createRadialGradient(px, py, 0, px, py, r * 2.2);
    q.addColorStop(0, '#ff3a20');
    q.addColorStop(0.4, '#ff3a20cc');
    q.addColorStop(1, '#ff3a2000');
    x.fillStyle = q;
    x.beginPath();
    x.arc(px, py, r * 2.2, 0, 7);
    x.fill();
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(px, py, r * 0.38, 0, 7);
    x.fill();
  }
}

/* ---------- pictures and slides ---------- */
const SIDE = 1400;
async function photo(blob) {
  const u = URL.createObjectURL(blob),
    i = new Image();
  i.src = u;
  try {
    await i.decode();
  } finally {
    URL.revokeObjectURL(u);
  }
  return i;
}
async function shrink(src, w, h) {
  const k = Math.min(1, SIDE / Math.max(w, h)),
    c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const pack = async c => {
  const to = (m, q) => new Promise(r => c.toBlob(r, m, q));
  let b = await to('image/webp', 0.8);
  if (b?.type !== 'image/webp') b = await to('image/jpeg', 0.78); // Safari cannot write WebP
  if (b && b.size > 450e3) b = (await to(b.type, 0.55)) || b;
  return b;
};
async function pages(file, each) {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const { slides } = await import('./slides.js');
    return slides(file, SIDE, each);
  }
  const i = await photo(file);
  await each(await shrink(i, i.naturalWidth, i.naturalHeight));
}
/* the chosen files become pages; the first of them is shown as soon as it is ready */
export async function bring(B, files, busy = () => {}) {
  let first = '',
    n = 0;
  for (const f of files)
    try {
      await pages(f, async c => {
        const blob = await pack(c);
        if (!blob || B.R.over) return false;
        const data = new Uint8Array(await blob.arrayBuffer()),
          i = B.add(data, blob.type, c.width / c.height);
        if (!i) return false;
        n++;
        busy(n);
        if (!first) B.show((first = i));
        else if (B.now) B.R.set({ bd: { ...B.R.p.bd, of: B.list.length } });
        B.tell();
      });
    } catch (e) {
      console.warn(e);
      toast(`${String(f.name).slice(0, 40)} could not be opened. Use a PDF or a picture (JPG, PNG).`);
    }
  if (B.list.length >= PAGES) toast(`${PAGES} pages are the most a board can hold`);
  return n;
}

/* ---------- on the class page ---------- */
const TOOLS = [
  ['hand', 'flip', 'Turn'],
  ['point', 'point', 'Point'],
  ['pen', 'pen', 'Draw'],
  ['word', 'type', 'Text'],
  ['rub', 'rub', 'Erase'],
];
/* st: the stage; under: where the tools go on a phone; follow: do I see the model as the person in control does? */
export function boardView(R, st, under, { follow, stage }) {
  const B = boardOf(R),
    over = h('canvas.ink', { 'aria-hidden': 'true' }), // over the model
    leaf = h('canvas.leaf', { role: 'img', 'aria-label': 'Board' }), // a page
    bar = h('div.btools', { hidden: true, role: 'toolbar', 'aria-label': 'Drawing' }),
    start = btn('Draw', () => begin(), { icon: 'pen', aria: 'Draw and show pages' }),
    file = h('input', { type: 'file', accept: 'image/*,application/pdf', multiple: true, hidden: true, 'aria-label': 'Slides or pictures' });
  start.classList.add('drawbtn');
  let tool = 'hand',
    colour = 0,
    drawn = '',
    raf = 0,
    dead = false,
    home = null;
  const wide = matchMedia('(min-width: 900px)'),
    pageOn = () => ['w', 'p'].includes(B.now?.k),
    use = t => {
      tool = t;
      if (t !== 'hand' && !B.now) B.over();
      draw();
    },
    begin = () => {
      bar.hidden = false;
      B.over();
      use('pen');
    },
    done = () => {
      bar.hidden = true;
      tool = 'hand';
      if (B.now) B.close();
      draw();
    };
  file.onchange = async () => {
    const l = [...file.files];
    file.value = '';
    if (!l.length) return;
    toast('Getting the pages ready…');
    const n = await bring(B, l);
    if (n > 1) toast(`${n} pages are ready`);
    if (tool === 'hand') use('point');
  };
  /* the canvas under the finger */
  const live = () => (pageOn() ? leaf : over);
  const spot = (c, e) => {
    const r = c.getBoundingClientRect(),
      z = r.width / (c.clientWidth || 1), // it may be enlarged
      L = lay(B.now && B.page(B.now.i), c.clientWidth, c.clientHeight);
    return [((e.clientX - r.left) / z - L.x) / L.k, ((e.clientY - r.top) / z - L.y) / L.k];
  };
  let id = null;
  const down = e => {
    if (!B.mine || tool === 'hand' || id !== null || !B.now) return;
    const c = e.currentTarget,
      [x, y] = spot(c, e);
    e.preventDefault();
    if (tool === 'word') return write(x, y);
    id = e.pointerId;
    c.setPointerCapture?.(id);
    if (tool === 'pen') {
      B.gone = null;
      B.down(x, y, colour);
    } else act(x, y);
  };
  const act = (x, y) => (tool === 'pen' ? B.move(x, y) : tool === 'rub' ? B.rub(x, y) : B.point(x, y));
  const move = e => {
    if (e.pointerId !== id) return;
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) act(...spot(e.currentTarget, q));
  };
  const up = e => {
    if (e.pointerId !== id) return;
    id = null;
    if (tool === 'pen') B.up();
  };
  for (const c of [over, leaf])
    for (const [t, f] of [
      ['pointerdown', down],
      ['pointermove', move],
      ['pointerup', up],
      ['pointercancel', up],
    ])
      c.addEventListener(t, f);
  const write = (x, y) => {
    const t = h('input', { type: 'text', id: 'board-word', maxlength: 80, 'aria-label': 'Text for the board', autofocus: true }),
      ok = () => {
        if (t.value.trim()) B.word(x, y, colour, t.value.trim());
        w.close();
      };
    t.onkeydown = e => e.key === 'Enter' && ok();
    const w = sheet('Write on the board', h('div.stack', t, btn('Put it there', ok, { kind: 'red' })));
  };
  /* pictures of the board */
  const size = c => {
    const k = Math.min(2, devicePixelRatio || 1),
      w = c.clientWidth,
      g = c.clientHeight;
    if (c.width !== Math.round(w * k) || c.height !== Math.round(g * k)) {
      c.width = Math.round(w * k);
      c.height = Math.round(g * k);
    }
    const x = c.getContext('2d');
    x.setTransform(k, 0, 0, k, 0, 0);
    return [x, w, g];
  };
  const frame = () => {
    raf = 0;
    if (dead) return;
    const b = B.now,
      g = b && B.page(b.i),
      age = B.dot && B.dot.i === b?.i ? Date.now() - B.dot.t : 1e9,
      dot = age < 700 ? B.dot : null,
      on = b && (b.k !== 'm' || follow());
    if (g?.k === 'p') B.unpack(g);
    for (const c of [over, leaf]) {
      const here = on && c === live();
      if (!c.clientWidth) continue;
      const [x, w, q] = size(c);
      if (here) paint(x, g, w, q, dot);
      else x.clearRect(0, 0, w, q);
    }
    if (dot) again();
  };
  const again = () => (raf ||= requestAnimationFrame(frame));
  /* the tools */
  const T = Object.fromEntries(
    TOOLS.map(([k, ic, label]) => [k, tb(ic, label, () => use(k))]).concat([
      ['col', tb('', 'Colour', () => ((colour = (colour + 1) % 4), draw()))],
      ['undo', tb('undo', 'Undo', () => B.undo())],
      ['white', tb('plus', 'Page', () => (B.white(), tool === 'hand' && use('pen')))],
      ['slides', tb('photo', 'Slides', () => file.click())],
      ['back', tb('back', 'Back', () => B.go(-1))],
      ['at', h('span.bp')],
      ['next', tb('next', 'Next', () => B.go(1))],
      ['clear', tb('bin', 'Clear', () => B.clear())],
      ['done', tb('close', 'Done', done)],
    ]),
  );
  bar.append(...Object.values(T), file);
  T.white.setAttribute('aria-label', 'New white page');
  T.slides.setAttribute('aria-label', 'Show slides or pictures');
  const can = R.kind !== 'claude'; // pages inside Claude can send lines to each other, but no pictures
  if (!can) T.slides.hidden = true;
  const place = () => {
    const full = leaf.closest('.full'),
      to = full || (wide.matches ? st : under);
    if (home !== to) {
      home = to;
      to.append(bar);
    }
  };
  const draw = () => {
    if (dead) return;
    const b = B.now,
      m = B.mine;
    if (!m && !bar.hidden) {
      bar.hidden = true;
      tool = 'hand';
    }
    if (m && b && b.k !== 'm') bar.hidden = false; // I opened a page, went away and came back
    place();
    const k = JSON.stringify([m, b, tool, colour, bar.hidden, B.list.length, stage.ok]);
    if (k !== drawn) {
      drawn = k;
      start.hidden = !m || !bar.hidden;
      for (const [q] of TOOLS) T[q].setAttribute('aria-pressed', tool === q);
      const c = INK[b?.k || 'm'][colour];
      T.col.firstChild.replaceChildren(h('i.dot', { style: { background: c } }));
      T.hand.lastChild.textContent = pageOn() ? 'Move' : 'Turn';
      const n = B.list.indexOf(b?.i) + 1;
      T.at.textContent = B.list.length ? (n ? `${n} of ${B.list.length}` : `${B.list.length} page${B.list.length > 1 ? 's' : ''}`) : '';
      T.back.disabled = n ? n < 2 : !B.list.length;
      T.next.disabled = !n || n >= B.list.length;
      over.classList.toggle('pens', m && tool !== 'hand' && b?.k === 'm');
      leaf.classList.toggle('pens', m && tool !== 'hand' && pageOn());
      leaf.setAttribute('aria-label', b?.k === 'p' ? `Page ${b.n} of ${b.of}` : 'Board');
    }
    again();
  };
  const ro = new ResizeObserver(again);
  ro.observe(over);
  ro.observe(leaf);
  st.append(over, start);
  under.append(bar);
  const off = [B.onChange(draw), R.onPeople(draw)];
  wide.addEventListener('change', draw);
  draw();
  return {
    board: B,
    leaf,
    draw,
    /* is a page on the board now? */
    open: pageOn,
    moving: () => tool === 'hand' || !B.mine,
    close: done,
    save() {
      const g = B.now && B.page(B.now.i);
      if (!g) return;
      const c = document.createElement('canvas');
      c.width = 1600;
      c.height = Math.round(1600 / g.wide);
      paint(c.getContext('2d'), g, c.width, c.height);
      c.toBlob(b => b && download(`board ${B.now?.n || 1}.png`, b), 'image/png');
    },
    kill() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      off.forEach(f => f());
      wide.removeEventListener('change', draw);
      bar.remove();
    },
  };
}
const tb = (ic, label, onclick) => h('button.cb', { type: 'button', onclick }, h('span.ci', ic && icon(ic, 22)), h('small', label));

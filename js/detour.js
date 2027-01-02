// Connections through the class server, for phones whose networks do not let them reach each other. Each behaves like a connection of PeerJS:
// open, peer, send(), close(), on('open' | 'data' | 'close'). So the room (net.js) treats everyone alike, whichever way they came in.
//
// What the class server passes on can get lost when somebody’s line breaks for a moment. So messages are numbered: whoever misses one asks for
// everything from there on. What the one who holds the room says to all others goes up once, and the server hands it out.
//   q: which connection   o: open it   a: it is open (e: the number of the last message to all)   x: it is closed   r, rg: send again from this number
//   n: number of a message, g: number of one that goes to all   m: the message itself, or z / s: as packed or plain text, in pieces c: [which, of how many]
import { flow64, flat64 } from './far/pack.js';
const PIECE = 11000, // characters in one message. The server takes 14,000 bytes
  KEEP = 300, // so many messages are kept for those who missed one
  rnd = () => Math.random().toString(36).slice(2, 10),
  pause = ms => new Promise(r => setTimeout(r, ms));
/* pictures inside a message: bytes become text, and bytes again */
const b64 = u => {
    let s = '';
    for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode(...u.subarray(i, i + 4096));
    return btoa(s);
  },
  toText = m => JSON.stringify(m, (k, v) => (v instanceof ArrayBuffer ? { $b: b64(new Uint8Array(v)) } : ArrayBuffer.isView(v) ? { $b: b64(v) } : v)),
  fromText = t => JSON.parse(t, (k, v) => (v && typeof v.$b === 'string' ? Uint8Array.from(atob(v.$b), c => c.charCodeAt(0)) : v));

/* one side of a numbered stream: what comes in, put in order and together again */
class Inlet {
  constructor(from = 1) {
    this.next = from;
    this.parts = [];
  }
  /* gives the messages that are complete now, or null when something is missing */
  async take(n, d) {
    if (n < this.next) return [];
    if (n > this.next) return null;
    this.next++;
    if (d.m !== undefined) return [d.m];
    if (d.c) {
      this.parts.push(d.z ?? d.s ?? '');
      if (d.c[0] + 1 < d.c[1]) return [];
    }
    const t = d.c ? this.parts.splice(0).join('') : (d.z ?? d.s ?? '');
    return [fromText(d.z === undefined ? t : await flat64(t))];
  }
}
/* and what goes out */
class Outlet {
  constructor() {
    this.n = 0;
    this.log = [];
  }
  add(body) {
    const e = [++this.n, body];
    this.log.push(e);
    if (this.log.length > KEEP) this.log.shift();
    return e;
  }
  from(n) {
    return n <= this.n && this.log[0]?.[0] > n ? null : this.log.filter(e => e[0] >= n);
  }
}

class Detour {
  constructor(D, to, q, caller) {
    Object.assign(this, {
      D,
      to,
      q,
      caller,
      peer: 'd' + to,
      me: 'd' + D.line.id,
      open: false,
      over: false,
      L: {},
      out: new Outlet(),
      in: new Inlet(),
      all: null,
      job: Promise.resolve(),
    });
  }
  on(t, f) {
    (this.L[t] ||= []).push(f);
  }
  fire(t, x) {
    for (const f of this.L[t] || [])
      try {
        f(x);
      } catch (e) {
        console.warn(e);
      }
  }
  start(g) {
    if (this.open || this.over) return;
    if (g !== undefined) this.all = new Inlet(g + 1);
    this.open = true;
    this.fire('open');
  }
  send(m) {
    if (!this.over) this.D.put(this, toText(m));
  }
  /* one after the other, because unpacking takes a moment */
  take(d) {
    this.job = this.job.then(async () => {
      if (this.over) return;
      const big = d.g !== undefined,
        i = big ? this.all : this.in;
      if (!i) return;
      let l = null;
      try {
        l = await i.take(big ? d.g : d.n, d);
      } catch (e) {
        console.warn(e);
        l = [];
      }
      if (l) for (const m of l) this.over || this.fire('data', m);
      else if (Date.now() - (i.asked || 0) > 900) {
        i.asked = Date.now();
        this.D.line.tell(this.to, { q: this.q, [big ? 'rg' : 'r']: i.next });
      }
    });
  }
  close(told) {
    if (this.over) return;
    this.over = true;
    this.open = false;
    this.D.C.delete(this.to + this.q);
    if (!told) this.D.line.tell(this.to, { q: this.q, x: 1 });
    this.fire('close');
  }
}

export class Detours {
  /* line: see far/line.js. came(c): somebody has opened a connection to this device */
  constructor(line, came) {
    Object.assign(this, { line, came, C: new Map(), Q: [], all: new Outlet(), left: 200, at: Date.now() });
    this.off = line.on('hear', (from, d) => d && typeof d === 'object' && this.hear(from, d));
  }
  /* opens a connection to somebody on the class server. Gives null when they do not answer in time */
  async call(to, ms = 4000) {
    const c = new Detour(this, to, rnd(), true),
      end = Date.now() + ms;
    this.C.set(to + c.q, c);
    for (let n = 0; !c.open && !c.over && Date.now() < end; n++) {
      if (n % 8 === 0) this.line.tell(to, { q: c.q, o: 1 });
      await pause(150);
    }
    if (c.open) return c;
    c.close();
    return null;
  }
  hear(from, d) {
    if (d.g !== undefined) {
      // from the one who holds the room, to everybody
      for (const c of this.C.values()) if (c.to === from && c.caller && c.open) c.take(d);
      return;
    }
    if (typeof d.q !== 'string' || d.q.length > 12) return;
    let c = this.C.get(from + d.q);
    if (d.o) {
      if (!c) {
        c = new Detour(this, from, d.q, false);
        this.C.set(from + d.q, c);
        this.line.tell(from, { q: d.q, a: 1, e: this.all.n });
        this.came(c);
        c.start();
      } else this.line.tell(from, { q: d.q, a: 1, e: this.all.n });
    } else if (!c) d.x || this.line.tell(from, { q: d.q, x: 1 });
    else if (d.a) c.start(d.e | 0);
    else if (d.x) c.close(true);
    else if (d.r !== undefined) this.repeat(c, c.out, d.r, 'n');
    else if (d.rg !== undefined) this.repeat(c, this.all, d.rg, 'g');
    else if (d.n !== undefined) c.take(d);
  }
  repeat(c, o, n, k) {
    const l = o.from(n | 0);
    if (!l) return c.close(); // too long ago: they come in again, and get everything afresh
    for (const [i, body] of l) this.R(c.to, k === 'g' ? { g: i, ...body } : { q: c.q, n: i, ...body });
  }
  /* what is waiting to be sent. The server takes some 60 messages a second from one device, and a long one to many people counts as several */
  R(to, d) {
    (this.W ||= []).push([to, d]);
    this.w ||= this.pour();
  }
  async pour() {
    await null;
    while (this.W.length && !this.over) {
      const t = Date.now();
      this.left = Math.min(200, this.left + ((t - this.at) / 1000) * 45);
      this.at = t;
      if (this.left < 1 || this.line.ws?.bufferedAmount > 300000) {
        await pause(120);
        continue;
      }
      const [to, d] = this.W.shift();
      this.left -= Math.max(1, ((Array.isArray(to) ? to.length : 1) * JSON.stringify(d).length) / 14000);
      this.line.tell(to, d); // without a line it is lost, and asked for again
    }
    this.w = null;
  }
  put(c, text) {
    this.Q.push([c, text]);
    this.job ||= this.sort();
  }
  async sort() {
    await null; // let everything that is said to several people at once come together
    while (this.Q.length && !this.over) {
      const text = this.Q[0][1],
        to = [],
        met = new Set();
      this.Q = this.Q.filter(([c, t]) => {
        const first = !met.has(c);
        met.add(c);
        if (!first || t !== text) return true;
        if (!c.over) to.push(c);
        return false;
      });
      const bodies = await this.shape(text),
        mine = [...this.C.values()].filter(c => !c.caller && c.open);
      for (const body of bodies)
        if (mine.length > 1 && mine.every(c => to.includes(c))) {
          const [g] = this.all.add(body);
          this.R(
            mine.map(c => c.to),
            { g, ...body },
          );
        } else
          for (const c of to) {
            const [n] = c.out.add(body);
            this.R(c.to, { q: c.q, n, ...body });
          }
    }
    this.job = null;
  }
  async shape(text) {
    const k = text.includes('"$b":"') ? 's' : 'z';
    if (text.length < 900 && k === 'z') return [{ m: JSON.parse(text) }];
    const t = k === 'z' ? await flow64(text) : text,
      of = Math.ceil(t.length / PIECE);
    return of < 2 ? [{ [k]: t }] : Array.from({ length: of }, (_, i) => ({ [k]: t.slice(i * PIECE, (i + 1) * PIECE), c: [i, of] }));
  }
  end() {
    if (this.over) return;
    for (const c of [...this.C.values()]) c.close();
    this.over = true;
    this.off();
  }
}

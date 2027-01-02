// Live rooms. One interface, three ways to connect:
//  claude  the page runs on claude.ai: signed-in people it is shared with meet in a named room
//  peer    the page runs on an ordinary website: browsers connect to each other (PeerJS), no server of ours
//  local   other tabs on this device (used for testing, or with ?net=local)
import { S } from './store.js';
import { me, record, seat, setShared } from './league.js';
import { Line, roomName, wake } from './far/line.js';
import { Detours } from './detour.js';
const use = async n => {
  try {
    return window.claude?.use ? await Promise.race([window.claude.use(n), new Promise(r => setTimeout(() => r(null), 9000))]) : null;
  } catch {
    return null;
  }
};
export const caps = { user: use('user'), room: use('room'), db: use('db') };
export const onClaude = !!window.claude?.use;
let userId = null;
export const uid = async () =>
  (userId ||= await (async () => {
    const u = await caps.user;
    try {
      return u ? (await u.id?.()) || null : null;
    } catch {
      return null;
    }
  })());
export const myName = () => S.name || 'Guest';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ';
// four letters are enough among invited people; on the open web a longer code is harder to guess
export const newCode = (n = onClaude ? 4 : 6) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => ABC[x % ABC.length]).join('');
export const cleanCode = c =>
  String(c || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
const safe = p => (p && typeof p === 'object' ? p : {});
class Room {
  constructor(code, kind) {
    this.code = code;
    this.kind = kind;
    this.p = { n: myName().slice(0, 24), a: S.av, id: me(), rec: record(), ...seat(code) };
    this.people = new Map();
    this.L = { people: new Set(), end: new Set() };
    this.T = {};
    this.id = '';
  }
  set(patch) {
    for (const [k, v] of Object.entries(patch))
      if (v === null) delete this.p[k];
      else this.p[k] = v;
    this.push(patch);
    const m = this.people.get(this.id);
    if (m) {
      this.people.set(this.id, { ...m, p: { ...this.p }, at: Date.now() });
      this.tell();
    }
  }
  onPeople(f) {
    this.L.people.add(f);
    queueMicrotask(() => this.people.size && f(this.list()));
    return () => this.L.people.delete(f);
  }
  onEnd(f) {
    this.L.end.add(f);
    return () => this.L.end.delete(f);
  }
  on(t, f) {
    (this.T[t] ||= new Set()).add(f);
    return () => this.T[t].delete(f);
  }
  /* a message for one person. Where the room can only speak to everyone, the others leave it aside */
  sendTo(id, t, d) {
    this.send(t, { ...d, for: id });
  }
  hear(t, d, from) {
    if (d?.for && d.for !== this.id) return;
    this.T[t]?.forEach(f => {
      try {
        f(d, from);
      } catch (e) {
        console.warn(e);
      }
    });
  }
  tell() {
    if (this.tq) return;
    this.tq = true;
    queueMicrotask(() => {
      this.tq = false;
      if (this.over) return;
      const no = this.barred(this.p);
      if (no) return this.leave(no);
      if (this.hub)
        for (const x of this.people.values()) if (!x.me && this.barred(x.p) && this.cs.has(x.id)) this.refuse(this.cs.get(x.id), this.barred(x.p));
      this.succeed();
      const l = this.list();
      this.L.people.forEach(f => {
        try {
          f(l);
        } catch (e) {
          console.warn(e);
        }
      });
    });
  }
  list() {
    return [...this.people.values()].sort((a, b) => (a.p.j || 0) - (b.p.j || 0) || (a.id < b.id ? -1 : 1));
  }
  get host() {
    return (
      this.list()
        .filter(x => x.p.host)
        .sort((a, b) => a.p.host - b.p.host)[0] || null
    );
  }
  get isHost() {
    return this.host?.id === this.id;
  }
  /* Nobody leads the room any more: the first in line takes over, whatever page is open there, and goes on from the last host’s state.
     When the host is back, whoever stood in lets go of the lead, and of a state that would soon be out of date */
  succeed() {
    const h = this.host;
    if (h) {
      this.was = h.p.s;
      this.since = h.p.host;
      if (!h.me && this.p.host) this.set({ host: null, s: null });
    } else if (!this.over && !this.ht && this.list()[0]?.me)
      this.ht = setTimeout(() => {
        this.ht = 0;
        if (!this.over && !this.host && this.list()[0]?.me) this.set({ host: this.claim(), s: this.heirs() });
      }, 1500);
  }
  /* the earliest claim leads. Clocks of phones differ, so a new claim is always made later than the last one */
  claim = () => Math.max(Date.now(), (this.since || 0) + 1);
  /* may this person not be here? 'out': the host has sent them away. s.out holds a pair for each of them: player and name.
     'shut': the host has closed the door. s.lk holds the players who were inside then, and only they may come back */
  barred(p) {
    const h = this.host,
      s = h ? h.p.s : this.was;
    if (!p.id || p.id === h?.p.id) return '';
    if (Array.isArray(s?.out) && s.out.some(x => x?.[0] === p.id)) return 'out';
    return Array.isArray(s?.lk) && !s.lk.includes(p.id) ? 'shut' : '';
  }
  heirs = () => ({ foc: null, ...this.was, m: '3d', model: this.was?.model || 'heart-open', ctl: null, v: null });
  done(why) {
    if (this.over) return;
    this.over = true;
    this.ended = why;
    this.L.end.forEach(f => f(why));
  }
}
class ClaudeRoom extends Room {
  static async open(code, first) {
    const api = await caps.room;
    if (!api) return null;
    const R = new ClaudeRoom(code, 'claude');
    let r;
    try {
      r = await api.join('pq-' + code.toLowerCase());
    } catch (e) {
      r = api;
      R.lobby = true;
    }
    R.r = r;
    Object.assign(R.p, first);
    if (R.lobby) R.p.rm = code;
    await r.presence(R.p).catch(() => {});
    const err = e => R.done(e?.code || 'closed');
    R.off = [
      r.onPeers(({ peers }) => {
        const m = new Map();
        for (const q of peers) {
          const p = safe(q.presence);
          if (R.lobby && p.rm !== code) continue;
          if (q.sameTab) R.id = q.peer;
          m.set(q.peer, { id: q.peer, me: q.sameTab, p: q.sameTab ? { ...R.p } : p, at: q.updatedAt, by: q.by });
        }
        R.people = m;
        R.tell();
      }, err),
    ];
    for (const t of ['chat', 'act'])
      R.off.push(
        r.on(
          t,
          m => {
            if (R.lobby && m.data?.rm !== code) return;
            R.hear(m.data?.t, m.data?.d, m.peer);
          },
          () => {},
        ),
      );
    await new Promise(r => setTimeout(r, 350));
    return R;
  }
  push(patch) {
    this.r.presence(patch).catch(() => {});
  }
  send(t, d) {
    this.r.emit('act', { t, d, ...(this.lobby ? { rm: this.code } : {}) }).catch(() => {});
  }
  leave(why = 'left') {
    this.off.forEach(f => f());
    if (this.lobby) this.r.presence({ rm: null, host: null, s: null }).catch(() => {});
    else this.r.leave().catch(() => {});
    this.done(why);
  }
}
class LocalRoom extends Room {
  static async open(code, first) {
    const R = new LocalRoom(code, 'local');
    R.id = Math.random().toString(36).slice(2, 10);
    Object.assign(R.p, first);
    R.c = new BroadcastChannel('pq-' + code);
    R.people.set(R.id, { id: R.id, me: true, p: { ...R.p }, at: Date.now() });
    R.c.onmessage = ({ data: m }) => {
      if (m.k === 'p') {
        const nw = !R.people.has(m.i);
        R.people.set(m.i, { id: m.i, me: false, p: m.p, at: Date.now(), hb: Date.now() });
        if (nw) R.push();
        R.tell();
      } else if (m.k === 'b') {
        R.people.delete(m.i);
        R.tell();
      } else if (m.k === 'm') R.hear(m.t, m.d, m.i);
    };
    R.push();
    R.iv = setInterval(() => {
      R.push();
      let ch = 0;
      for (const [i, x] of R.people)
        if (!x.me && Date.now() - x.hb > 6000) {
          R.people.delete(i);
          ch = 1;
        }
      if (ch) R.tell();
    }, 1500);
    addEventListener('pagehide', () => R.c.postMessage({ k: 'b', i: R.id }));
    await new Promise(r => setTimeout(r, 250));
    return R;
  }
  push() {
    this.c.postMessage({ k: 'p', i: this.id, p: this.p });
  }
  send(t, d) {
    this.c.postMessage({ k: 'm', t, d, i: this.id });
    this.hear(t, d, this.id);
  }
  leave(why = 'left') {
    clearInterval(this.iv);
    this.c.postMessage({ k: 'b', i: this.id });
    setTimeout(() => this.c.close(), 50);
    this.done(why);
  }
}
let peerLib;
const loadPeer = () =>
  (peerLib ||= new Promise((ok, no) => {
    if (window.Peer) return ok(window.Peer);
    const s = document.createElement('script');
    s.src = 'vendor/peerjs.min.js';
    s.onload = () => ok(window.Peer);
    s.onerror = () => {
      peerLib = null; // so that the next try loads it again
      s.remove();
      no(new Error('Could not load the live class part of the app. Check your internet and try again.'));
    };
    document.head.append(s);
  }));
const pause = ms => new Promise(r => setTimeout(r, ms)),
  NOROOM = 'No room with that code is open',
  NOLINK =
    'Could not connect to that room. This network blocks direct links between phones, and the class server that could help did not answer. Try again in a minute, or use Wi-Fi.';
/* The class server, the one that Bodybase uses too. Phones that cannot reach each other meet there, and it helps calls. A room opens without waiting
   for it. To use another, set window.PQ_ROOMS to its address before the app starts; '' means none */
export const classServer = () => window.PQ_ROOMS ?? 'bodybase-rooms.onrender.com';
/* it sleeps when nobody needs it, and takes up to a minute to answer again */
export const wakeServer = () => !onClaude && wake(classServer());
/* STUN servers only tell a device its own address on the internet. PeerJS also names two relays, but they were switched off in 2023.
   Who has a relay (TURN) enters it under Settings on the device that opens the room: that one alone needs it */
export const servers = () => {
  const r = S.set.relay;
  return [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
    ...(r?.u ? [{ urls: r.u.split(/[\s,]+/).filter(Boolean), username: r.n || '', credential: r.p || '' }] : []),
  ];
};
let seal = null;
const NOPEER = { on() {}, destroy() {}, destroyed: true };
class PeerRoom extends Room {
  // a star: whoever opened the room relays for everyone; if they vanish, the next in line takes over
  static async open(code, first, create, say) {
    const R = new PeerRoom(code, 'peer');
    Object.assign(R.p, first);
    R.say = t => t !== R.told && say?.((R.told = t));
    R.meet();
    try {
      await R.begin(create);
    } catch (e) {
      R.part();
      throw e;
    }
    return R;
  }
  async begin(create) {
    const R = this;
    await loadPeer();
    /* Every connection needs a certificate. When a busy phone makes it at the last moment, Chrome now and then fails to answer a call
       ("no identity available"), so one is made beforehand and serves for all */
    seal ||= await RTCPeerConnection.generateCertificate?.({ name: 'ECDSA', namedCurve: 'P-256' }).catch(() => null);
    await R.link(create, true);
    if (R.over) return;
    R.tick = Date.now();
    R.iv = setInterval(() => R.beat(), 3000);
    addEventListener('pagehide', (R.bye = () => R.leave()));
  }
  /* The line to the class server. In its state the device that holds the room says so (h: since when), and in the state of the room everyone
     says who they are there (l) */
  async meet() {
    const at = classServer(),
      name = at && (await roomName('p', this.code).catch(() => ''));
    if (!name || this.over || this.gone) return;
    const L = (this.line = new Line(at, name));
    this.round = new Detours(L, c => (this.hub && this.greet ? this.greet(c) : c.close()));
    if (this.hub) L.set({ h: Date.now() });
    L.on('news', w => w === 'in' && this.p.l !== L.id && this.set({ l: L.id }));
  }
  part() {
    this.gone = true;
    this.round?.end();
    this.line?.close();
  }
  done(why) {
    super.done(why);
    setTimeout(() => this.part(), 300); // the last words must get there first
  }
  opts() {
    const o = window.PQ_PEER || {}; // set window.PQ_PEER to use your own signalling server
    return { ...o, config: { iceServers: servers(), bundlePolicy: 'max-bundle', ...(seal && { certificates: [seal] }), ...o.config } };
  }
  make(id) {
    return new Promise((ok, no) => {
      const p = id ? new window.Peer(id, this.opts()) : new window.Peer(this.opts()),
        t = setTimeout(() => {
          p.destroy();
          no(new Error('The connection service did not answer. Check your internet and try again.'));
        }, 12000);
      p.on('open', () => {
        clearTimeout(t);
        ok(p);
      });
      p.on('error', e => {
        clearTimeout(t);
        no(
          /^(network|server-error|socket)/.test(e.type) ? new Error('The connection service did not answer. Check your internet and try again.') : e,
        );
      });
    });
  }
  get hid() {
    return 'physioquest-' + this.code.toLowerCase();
  }
  async link(create, fresh = false, wait = 12000) {
    if (create)
      try {
        return this.serve(await this.make(this.hid));
      } catch (e) {
        if (e?.type !== 'unavailable-id' && (await this.vacant(fresh))) return this.serve(NOPEER);
        if (fresh || e?.type !== 'unavailable-id') throw e;
      }
    await this.join(this.hid, fresh ? 20000 : wait); // the first link can take a while on mobile data
  }
  /* The service that brings two devices together (PeerJS) does not answer. When the class server does, and nobody holds the room there, the room
     can do without the other one */
  async vacant(fresh) {
    const end = Date.now() + (fresh ? 60000 : 5000);
    while (!this.over && !this.line?.up && !this.line?.over && Date.now() < end) {
      if (fresh) this.say('The connection service does not answer. Trying the class server, which can take a minute…');
      await pause(300);
    }
    return !!this.line?.up && !this.holder();
  }
  serve(pr) {
    this.pr = pr;
    this.hub = true;
    this.c = null;
    this.cs = new Map();
    this.heard = new Map();
    this.id = 'h' + Math.random().toString(36).slice(2, 8);
    if (this.heir && !this.p.host) Object.assign(this.p, { host: this.claim(), s: this.heir });
    this.heir = null;
    this.held = 0;
    this.hubId = this.id;
    this.people = new Map([[this.id, { id: this.id, me: true, p: { ...this.p }, at: Date.now() }]]);
    this.greet = c => {
      const gone = () => (this.cs.get(c.peer) || c) === c && this.drop(c.peer); // not when they came in by a second call
      c.on('data', m => this.fromClient(c, m));
      c.on('close', gone);
      c.on('error', gone);
    };
    pr.on('connection', this.greet);
    this.line?.set({ h: Date.now() });
    pr.on('disconnected', () => {
      if (!this.over && !this.busy && !pr.destroyed)
        // not when the address was given up on purpose
        try {
          pr.reconnect();
        } catch {}
    });
    pr.on('error', e => {
      if (e.type === 'unavailable-id' && this.pr === pr) this.lost();
    });
    this.tell(); // that error means someone took over while this page slept
    this.linked();
  }
  /* A host who comes in to a room that somebody else has kept open takes the lead again, and goes on from where that person is now */
  async join(hid, wait) {
    const { host, s } = this.p;
    delete this.p.host;
    delete this.p.s;
    try {
      await this.reach(hid, wait);
    } catch (e) {
      if (host) Object.assign(this.p, { host, s });
      throw e;
    }
    if (host && !this.over) this.set({ host, s: this.host?.p.s || s || this.heirs() });
  }
  /* Two ways lead to the one who holds the room: straight from device to device, and, where the network does not allow that, by the class
     server. The first connection that stands is kept */
  async reach(hid, wait) {
    this.hub = false;
    this.line?.set({ h: null });
    this.c = null;
    let met; // everyone who is there has been introduced
    const all = new Promise(r => (met = r)),
      t0 = Date.now(),
      use = (c, id) => {
        if (this.c || this.over || this.gone) return c.close();
        this.c = c;
        this.id = id;
        this.at = Date.now();
        this.news = null;
        c.on('close', () => this.c === c && this.lost());
        c.on('data', m => {
          if (this.c !== c) return;
          this.at = Date.now();
          if (m.k === 'all' && Array.isArray(m.a)) {
            this.people = new Map(m.a.map(([i, p]) => [i, { id: i, me: i === this.id, p: i === this.id ? { ...this.p } : safe(p), at: Date.now() }]));
            this.hubId = m.h;
            met();
            this.tell();
          } else if (m.k === 'd' && Array.isArray(m.a)) {
            for (const [i, d] of m.a) if (i !== this.id) this.patch(i, safe(d));
            this.tell();
          } else if (m.k === 'm') this.hear(m.t, m.d, m.i);
          else if (m.k === 'r') this.onDirect?.(safe(m.d), '');
          else if (m.k === 'mv') this.lost(m.to);
          else if (m.k === 'out') {
            met();
            this.leave(m.w === 'shut' ? 'shut' : 'out');
          }
        });
        c.send({ k: 'p', p: this.p });
        this.linked();
      };
    await new Promise((ok, no) => {
      let why = null, // why there is no direct way
        late = t0 + 5000; // the direct way is the better one, so it has five seconds
      const stop = e => {
        clearInterval(iv);
        e ? no(e) : ok();
      };
      const iv = setInterval(() => {
        if (this.c) return stop();
        const t = Date.now(),
          L = this.line;
        if (this.over || this.gone) return stop(new Error(NOLINK));
        if (why && (!L || L.over || (why.message === NOROOM && !this.holder() && (L.up || t - t0 > 4000)))) return stop(why); // a wrong code is refused soon
        if (why) late = Math.min(late, t);
        if (t > late && L?.up && !this.calling) this.around(use);
        /* A class server that sleeps takes a while to answer. When somebody comes in for the first time it is worth the wait */
        const waking = wait > 15000 && L && !L.up && !L.over && classServer();
        if (t > late && waking)
          this.say('This network does not let the two phones connect directly. Trying the class server, which can take a minute…');
        if (t - t0 > (waking ? 75000 : wait)) stop(why || new Error(NOLINK));
      }, 120);
      this.straight(hid, t0 + wait, use).catch(e => (why = e));
    });
    await Promise.race([all, pause(2500)]);
  }
  /* straight from device to device. Gives up when the one who holds the room is not there, or does not answer in time */
  async straight(hid, end, use) {
    const pr = (this.pr = await this.make(null));
    await new Promise((_, no) => {
      let next = 0;
      pr.on('error', e => {
        clearTimeout(next);
        if (!this.c) no(e.type === 'peer-unavailable' ? new Error(NOROOM) : e);
      });
      /* no answer after a while: call once more. The first of the calls that gets through is kept */
      const dial = () => {
        if (this.c || pr.destroyed) return;
        if (Date.now() > end) {
          pr.destroy();
          return no(new Error(NOLINK));
        }
        const c = pr.connect(hid, { reliable: true });
        next = setTimeout(dial, 6500);
        c?.on('open', () => {
          clearTimeout(next);
          use(c, pr.id);
        });
      };
      dial();
    });
  }
  /* who holds the room, as the class server knows it: the newest first, because one who has vanished is still listed for a moment */
  holder = () => (this.line?.up ? [...this.line.people].filter(([, s]) => s?.h > 0).sort((a, b) => b[1].h - a[1].h) : [])[0] || null;
  async around(use) {
    this.calling = true;
    const L = [...this.line.people].filter(([, s]) => s?.h > 0).sort((a, b) => b[1].h - a[1].h);
    for (const [id] of L) {
      const c = !this.c && (await this.round.call(id));
      if (c) {
        use(c, c.me);
        break;
      }
    }
    if (!L.length) await pause(300);
    this.calling = false;
  }
  /* The call (call.js) uses the direct connections of the room. direct: a word to one device only. The one that holds the room can
     speak to each of the others, and they to it. gen counts the connections: a new number means that everything starts afresh */
  linked() {
    this.gen = (this.gen || 0) + 1;
    this.onLink?.();
  }
  direct(d, id) {
    const c = this.hub ? this.cs.get(id) : this.c;
    if (c?.open) c.send({ k: 'r', d });
  }
  pcOf(id) {
    return (this.hub ? this.cs?.get(id) : this.c)?.peerConnection || null;
  }
  /* changes to one person's state; null takes a field away */
  patch(i, d) {
    const p = { ...this.people.get(i)?.p };
    for (const [k, v] of Object.entries(d))
      if (v === null) delete p[k];
      else p[k] = v;
    this.people.set(i, { id: i, me: false, p, at: Date.now() });
  }
  beat() {
    const now = Date.now(),
      slept = now - this.tick > 8000;
    this.tick = now;
    if (this.busy) return;
    if (slept) {
      this.at = now - 14000;
      this.heard?.forEach((_, i) => this.heard.set(i, now));
    }
    if (this.hub) {
      for (const [i, t] of this.heard) if (now - t > 30000) this.drop(i);
      if ((this.n = (this.n || 0) + 1) % 4) this.cs.forEach(c => c.open && c.send({ k: 'd', a: [] }));
      else this.cast(); // everything, now and then, in case something was missed
      this.giveBack(now);
    } else {
      if (this.c?.open) this.c.send({ k: 'd', d: {} });
      if (now - this.at > 22000) this.lost();
    }
  }
  /* The room lives on the host’s device, which carries the load of a call. When somebody stood in for a while, it goes back there */
  giveBack(now) {
    const h = this.host;
    if (!h || h.me || h.p.aw || !this.cs.get(h.id)?.open) this.held = 0;
    else if (!this.held) this.held = now;
    else if (now - this.held > 8000 && (this.moves = (this.moves || 0) + 1) < 4) {
      this.cs.forEach(c => c.open && c.send({ k: 'mv', to: h.id }));
      setTimeout(() => this.lost(h.id), 250);
    }
  }
  async lost(to = '') {
    // the first in line claims the room’s address, the others find it there. to: who is expected to have it next
    if (this.over || this.busy) return;
    this.busy = true;
    this.onLink?.();
    if (this.host) this.was = this.host.p.s;
    this.heir = this.heirs();
    const h = this.host,
      still = !!h && h.id !== this.hubId, // the host was not the one who vanished: they come first
      line =
        to === this.id || h?.id === this.id
          ? 0
          : (still ? 1 : 0) +
            Math.max(
              0,
              this.list()
                .filter(x => !x.p.host && x.id !== this.hubId)
                .findIndex(x => x.id === this.id),
            );
    try {
      this.c?.close();
      for (const c of [...(this.round?.C.values() || [])]) c.close();
      this.pr.destroy();
    } catch {}
    const mine = to === this.id; // the address is free as soon as the one who holds it has let go
    for (let n = 0; n < (mine ? 14 : 6) && !this.over; n++) {
      await pause(mine ? 450 : to ? 900 + n * 1500 : 300 + line * 1400 + n * 2000);
      if (this.over) return;
      try {
        if (mine && n < 10) this.serve(await this.make(this.hid));
        else await this.link(!to || mine || n > 1, false, to ? 6000 : 12000);
        this.busy = false;
        this.onLink?.();
        return;
      } catch {}
    }
    this.busy = false;
    this.done('The connection was lost');
  }
  drop(i) {
    this.heard.delete(i);
    const c = this.cs.get(i);
    if (this.cs.delete(i)) {
      try {
        c.close();
      } catch {}
      this.people.delete(i);
      this.cast();
      this.tell();
    }
  }
  fromClient(c, m) {
    this.heard.set(c.peer, Date.now());
    if (m?.k === 'p') {
      const no = this.barred(safe(m.p));
      if (no) return this.refuse(c, no);
      this.cs.set(c.peer, c);
      this.people.set(c.peer, { id: c.peer, me: false, p: safe(m.p), at: Date.now() });
      this.cast();
      this.tell();
    } else if (m?.k === 'd') {
      if (!this.people.has(c.peer)) return;
      const d = safe(m.d);
      if (!Object.keys(d).length) return;
      this.patch(c.peer, d);
      this.note(c.peer, d);
      this.tell();
    } else if (m?.k === 'm') {
      if (m.to && m.to !== this.id) return this.cs.get(m.to)?.send({ k: 'm', t: m.t, d: m.d, i: c.peer });
      this.hear(m.t, m.d, c.peer);
      if (!m.to) this.cs.forEach(o => o.open && o.send({ ...m, i: c.peer }));
    } else if (m?.k === 'r' && this.cs.has(c.peer)) this.onDirect?.(safe(m.d), c.peer);
  }
  refuse(c, w = 'out') {
    if (c.out) return;
    c.out = true;
    const l = this.people.get(c.peer)?.p.l; // the way through the servers ends too
    if (w === 'out' && typeof l === 'string') this.line?.rule({ own: (this.own ||= crypto.randomUUID()), out: [l] });
    c.send({ k: 'out', w });
    setTimeout(() => {
      this.heard.delete(c.peer);
      this.drop(c.peer);
      c.close();
    }, 400); // the word must get there first
  }
  cast() {
    if (this.ct) return;
    this.ct = setTimeout(() => {
      this.ct = 0;
      const a = [...this.people].map(([i, x]) => [i, x.p]);
      this.cs?.forEach(c => c.open && c.send({ k: 'all', a, h: this.id }));
    }, 60);
  }
  /* the relay gathers small changes and passes them on together; in a full room a little less often */
  note(i, d) {
    this.dd ||= new Map();
    this.dd.set(i, { ...this.dd.get(i), ...d });
    this.dt ||= setTimeout(() => this.hurry(), this.people.size > 8 ? 220 : 70);
  }
  push(patch) {
    if (this.hub) return this.note(this.id, patch);
    this.news = { ...this.news, ...patch };
    this.pt ||= setTimeout(() => this.hurry(), 60);
  }
  /* send what is waiting, now */
  hurry() {
    clearTimeout(this.dt);
    clearTimeout(this.pt);
    this.dt = this.pt = 0;
    const a = this.dd && [...this.dd],
      d = this.news;
    this.dd = this.news = null;
    if (this.hub) a && this.cs?.forEach(c => c.open && c.send({ k: 'd', a }));
    else if (d && this.c?.open) this.c.send({ k: 'd', d });
  }
  send(t, d) {
    if (this.hub) {
      this.hear(t, d, this.id);
      this.cs.forEach(c => c.open && c.send({ k: 'm', t, d, i: this.id }));
    } else if (this.c?.open) this.c.send({ k: 'm', t, d });
  }
  sendTo(id, t, d) {
    if (this.hub) this.cs.get(id)?.send({ k: 'm', t, d, i: this.id });
    else if (this.c?.open) this.c.send({ k: 'm', t, d, to: id });
  }
  leave(why = 'left') {
    if (this.over) return;
    clearInterval(this.iv);
    removeEventListener('pagehide', this.bye);
    this.done(why);
    this.round?.end();
    try {
      this.pr.destroy();
    } catch {}
  }
}
export const net = {
  room: null,
  why: '', // how the last room ended: 'left', or that the connection was lost
  L: new Set(),
  onChange(f) {
    this.L.add(f);
    return () => this.L.delete(f);
  },
  tell() {
    this.L.forEach(f => f(this.room));
  },
};
export async function openRoom(code, { create = false, again = false, role = 'student', say } = {}) {
  net.room?.leave();
  net.room = null;
  code = cleanCode(code);
  if (code.length < 3) throw new Error('That code is too short');
  const first = { r: role, j: Date.now(), ...(create ? { host: Date.now() } : {}) };
  let R = null;
  const force = new URLSearchParams(location.search).get('net');
  if (force === 'local') R = await LocalRoom.open(code, first);
  else {
    R = await ClaudeRoom.open(code, first).catch(() => null);
    if (!R) {
      if (onClaude) throw new Error('Live rooms open for signed-in people this page is shared with. You can still play everything solo.');
      for (let n = 0; !R; n++)
        try {
          R = await PeerRoom.open(code, first, create, say);
        } catch (e) {
          if (!create || e?.type !== 'unavailable-id' || n > 3) throw e;
          if (again) {
            create = false; // my own class is still open on another phone: join it, and lead it again
            first.host = 1;
            continue;
          }
          code = newCode(); // somebody else is using that code: never walk into their class
        }
    }
  }
  if (R.over) {
    net.why = R.ended;
    throw new Error(
      { out: 'The host has removed you from that room', shut: 'The host has closed the door of that room. Ask them to open it for you.' }[R.ended] ||
        'Could not connect. Try again.',
    );
  }
  R.onEnd(w => {
    if (net.room === R) {
      net.room = null;
      net.why = w;
      net.tell();
    }
  });
  net.room = R;
  net.tell();
  return R;
}
/* a phone that is put away says so at once, and the others do not wait for it */
document.addEventListener('visibilitychange', () => {
  net.room?.set({ aw: document.hidden ? 1 : null });
  net.room?.hurry?.();
});
/* a tutor’s phone should not go dark in the middle of a lesson */
let lock = null;
const awake = async () => {
  if (onClaude) return; // pages inside Claude may not hold the screen
  try {
    if (net.room && !lock && document.visibilityState === 'visible') {
      lock = await navigator.wakeLock?.request('screen');
      lock?.addEventListener('release', () => {
        lock = null;
      });
    } else if (!net.room) {
      await lock?.release();
      lock = null;
    }
  } catch {}
};
net.onChange(awake);
document.addEventListener('visibilitychange', awake);
/* the table everyone on the Claude page shares: one row per person, with the best of every game */
export const board = {
  async post() {
    const db = await caps.db,
      id = await uid();
    if (!db || !id) return false;
    try {
      const { n, ...r } = record();
      await db.doc(`scores/${id}`).set({ v: 2, ...r, ...(S.nick ? { n } : {}) }); // only a chosen nickname is stored
      return true;
    } catch {
      return false;
    }
  },
  /* fetch the rows of the others; true when they have come */
  async all() {
    const db = await caps.db,
      u = await caps.user;
    if (!db) return false;
    try {
      const l = (await db.collection('scores').get()).docs.map(d => ({ ...d.data(), id: d.id })).filter(d => d.v === 2),
        ps = l.length && u?.profiles ? await u.profiles(l.map(x => x.id)).catch(() => ({})) : {};
      setShared(l.map(d => [d.id, { ...d, n: d.n || ps[d.id]?.name || 'Someone' }]));
      return true;
    } catch {
      return false;
    }
  },
};

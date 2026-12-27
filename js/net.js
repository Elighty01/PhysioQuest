// Live rooms. One interface, three ways to connect:
//  claude  the page runs on claude.ai: signed-in people it is shared with meet in a named room
//  peer    the page runs on an ordinary website: browsers connect to each other (PeerJS), no server of ours
//  local   other tabs on this device (used for testing, or with ?net=local)
import { S } from './store.js';
import { me, record, seat, setShared } from './league.js';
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
  hear(t, d, from) {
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
  /* nobody leads the room any more: the first in line takes over, whatever page is open there, and goes on from the last host’s state */
  succeed() {
    if (this.host) this.was = this.host.p.s;
    else if (!this.over && !this.ht && this.list()[0]?.me)
      this.ht = setTimeout(() => {
        this.ht = 0;
        if (!this.over && !this.host && this.list()[0]?.me) this.set({ host: Date.now(), s: this.heirs() });
      }, 1500);
  }
  heirs = () => ({ foc: null, ...this.was, m: '3d', model: this.was?.model || 'heart-open', ctl: null, v: null });
  done(why) {
    if (this.over) return;
    this.over = true;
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
  leave() {
    this.off.forEach(f => f());
    if (this.lobby) this.r.presence({ rm: null, host: null, s: null }).catch(() => {});
    else this.r.leave().catch(() => {});
    this.done('left');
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
  leave() {
    clearInterval(this.iv);
    this.c.postMessage({ k: 'b', i: this.id });
    setTimeout(() => this.c.close(), 50);
    this.done('left');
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
  NOLINK = 'Could not connect to that room. Some mobile networks block direct links between phones. Try again, or put both phones on Wi-Fi.';
class PeerRoom extends Room {
  // a star: whoever opened the room relays for everyone; if they vanish, the next in line takes over
  static async open(code, first, create) {
    const R = new PeerRoom(code, 'peer');
    Object.assign(R.p, first);
    await loadPeer();
    await R.link(create, true);
    R.tick = Date.now();
    R.iv = setInterval(() => R.beat(), 3000);
    addEventListener('pagehide', (R.bye = () => R.leave()));
    return R;
  }
  opts() {
    return window.PQ_PEER || {};
  } // set window.PQ_PEER to use your own signalling server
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
  async link(create, fresh = false) {
    const hid = 'physioquest-' + this.code.toLowerCase();
    if (create)
      try {
        return this.serve(await this.make(hid));
      } catch (e) {
        if (fresh || e?.type !== 'unavailable-id') throw e;
      }
    await this.join(hid, fresh ? 20000 : 12000); // the first link can take a while on mobile data
  }
  serve(pr) {
    this.pr = pr;
    this.hub = true;
    this.c = null;
    this.cs = new Map();
    this.heard = new Map();
    this.id = 'h' + Math.random().toString(36).slice(2, 8);
    if (this.heir && !this.p.host) Object.assign(this.p, { host: Date.now(), s: this.heir });
    this.heir = null;
    this.people = new Map([[this.id, { id: this.id, me: true, p: { ...this.p }, at: Date.now() }]]);
    pr.on('connection', c => {
      c.on('data', m => this.fromClient(c, m));
      c.on('close', () => this.drop(c.peer));
      c.on('error', () => this.drop(c.peer));
    });
    pr.on('disconnected', () => {
      if (!this.over && !pr.destroyed)
        try {
          pr.reconnect();
        } catch {}
    });
    pr.on('error', e => {
      if (e.type === 'unavailable-id' && this.pr === pr) this.lost();
    });
    this.tell(); // that error means someone took over while this page slept
  }
  async join(hid, wait) {
    this.hub = false;
    const pr = (this.pr = await this.make(null));
    this.id = pr.id;
    await new Promise((ok, no) => {
      const c = (this.c = pr.connect(hid, { reliable: true })),
        t = setTimeout(() => {
          pr.destroy();
          no(new Error(NOLINK));
        }, wait); // a wrong code is refused at once, so this is a room that cannot be reached
      pr.on('error', e => {
        clearTimeout(t);
        no(e.type === 'peer-unavailable' ? new Error(NOROOM) : e);
      });
      c.on('open', () => {
        clearTimeout(t);
        this.at = Date.now();
        this.news = null;
        c.send({ k: 'p', p: this.p });
        ok();
      });
      c.on('close', () => this.c === c && this.lost());
      c.on('data', m => {
        this.at = Date.now();
        if (m.k === 'all' && Array.isArray(m.a)) {
          this.people = new Map(m.a.map(([i, p]) => [i, { id: i, me: i === this.id, p: i === this.id ? { ...this.p } : safe(p), at: Date.now() }]));
          this.tell();
        } else if (m.k === 'd' && Array.isArray(m.a)) {
          for (const [i, d] of m.a) if (i !== this.id) this.patch(i, safe(d));
          this.tell();
        } else if (m.k === 'm') this.hear(m.t, m.d, m.i);
      });
    });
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
    } else {
      if (this.c?.open) this.c.send({ k: 'd', d: {} });
      if (now - this.at > 22000) this.lost();
    }
  }
  async lost() {
    // the first in line claims the room’s address, the others find it there
    if (this.over || this.busy) return;
    this.busy = true;
    if (this.host) this.was = this.host.p.s;
    this.heir = this.heirs();
    const line = Math.max(
      0,
      this.list()
        .filter(x => !x.p.host)
        .findIndex(x => x.id === this.id),
    );
    try {
      this.pr.destroy();
    } catch {}
    for (let n = 0; n < 6 && !this.over; n++) {
      await pause(300 + line * 1400 + n * 2000);
      if (this.over) return;
      try {
        await this.link(true);
        this.busy = false;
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
      this.hear(m.t, m.d, c.peer);
      this.cs.forEach(o => o.open && o.send({ ...m, i: c.peer }));
    }
  }
  cast() {
    if (this.ct) return;
    this.ct = setTimeout(() => {
      this.ct = 0;
      const a = [...this.people].map(([i, x]) => [i, x.p]);
      this.cs?.forEach(c => c.open && c.send({ k: 'all', a }));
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
  leave() {
    if (this.over) return;
    clearInterval(this.iv);
    removeEventListener('pagehide', this.bye);
    this.done('left');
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
export async function openRoom(code, { create = false, again = false, role = 'student' } = {}) {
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
          R = await PeerRoom.open(code, first, create);
        } catch (e) {
          if (!create || e?.type !== 'unavailable-id' || n > 3) throw e;
          if (again) {
            create = false; // my own class is still open on another phone: join it, as its host
            continue;
          }
          code = newCode(); // somebody else is using that code: never walk into their class
        }
    }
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

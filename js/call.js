// Voice, camera and screen in a live room, on the website. There are two ways:
//
//   near  over the direct connections which the room already has. The device that holds the room (the hub, usually the tutor’s) takes in
//         everyone’s voice and picture, and passes on to each of the others what they need. That costs nothing, but it is a lot of work for one
//         device and its internet, so it is the way for a small call
//   far   by a video server: everyone sends one copy, and the others take it from there, however many they are. Or, where there is no video
//         server, by the class server: the voice and small still pictures. See far/far.js. This is the way for a big call, and for phones that
//         have no direct connection to the hub at all
//
// Everyone decides for themselves by which way they take part (route). The hub belongs to both sides and joins them: those who are near hear the
// far ones through it, and its own voice on the far side carries the near ones along.
//
// What somebody sends is part of their state in the room, so that people who come later see it too:
//   cl  { c: who this is in the call, a: voice on, v: camera on, s: shows a screen since, f: takes part by the far way }
//   tk  is speaking just now      l  who this is on the class server (net.js)
// The host’s state holds the rules:
//   on: the call is open since, q: only the host speaks, sp: those who were given the floor, big: whom everybody sees large,
//   mt: link to a meeting elsewhere, out: people who were removed (see net.js)
import { net, onClaude } from './net.js';
import { S } from './store.js';
import { toast } from './ui.js';
import * as snd from './sound.js';
import { Far, prime } from './far/far.js';

const KIND = ['audio', 'video', 'video', 'video', 'video', 'video'], // the lines of a connection: voice, camera, screen, more cameras
  CAM = [1, 3, 4, 5], // on these a student sees people
  REST = 180000, // a microphone that has been off for so long is let go
  FEW = 4, // up to so many people everything goes through the device that holds the room, when that is possible
  now = () => Date.now(),
  key = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), x => (x % 36).toString(36)).join(''),
  good = x => typeof x === 'string' && /^[a-z0-9]{10}$/.test(x),
  none = () => {};
export const isPhone = () =>
  /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /^Mac/.test(navigator.platform));

export const call = {
  now: null, // the part this person takes in the call
  relay: null, // on the device that holds the room
  L: new Set(),
  onChange(f) {
    this.L.add(f);
    return () => this.L.delete(f);
  },
  tell() {
    if (this.q) return;
    this.q = true;
    queueMicrotask(() => {
      this.q = false;
      this.L.forEach(f => {
        try {
          f(this.now);
        } catch (e) {
          console.warn(e);
        }
      });
    });
  },
};
/* why there can be no call on this page: '' when there can */
export const hindrance = () => (onClaude ? 'claude' : net.room && net.room.kind !== 'peer' ? 'room' : window.RTCPeerConnection ? '' : 'old');
export const canSpeak = () => !!navigator.mediaDevices?.getUserMedia;
export const canShare = () => !!navigator.mediaDevices?.getDisplayMedia && !isPhone();
export const rules = () => net.room?.host?.p.s || {};
export const inCall = (l = net.room?.list() || []) => l.filter(p => good(p.p.cl?.c));
export const byId = c => inCall().find(p => p.p.cl.c === c) || null;
const isHost = p => !!p && p.id === net.room?.host?.id;
/* may this person speak, and show things? */
export const mayTalk = p => {
  const s = rules();
  return !s.q || isHost(p) || (Array.isArray(s.sp) && s.sp.includes(p?.p.cl?.c));
};
/* whose screen is on the air: the newest */
export const sharer = () =>
  inCall()
    .filter(p => p.p.cl.s > 0 && mayTalk(p))
    .sort((a, b) => b.p.cl.s - a.p.cl.s)[0] || null;

/* ---------- the far way ---------- */
const lid = p => (typeof p?.p.l === 'string' ? p.p.l : ''), // who somebody is on the class server
  goesFar = p => !!p?.p.cl?.f && !!lid(p),
  first = m => m?.getVideoTracks()[0] || null;
const farOf = R =>
  !R?.line || R.over
    ? null
    : (R.far ||= new Far({
        line: R.line,
        sound: snd.audio,
        play: e => sound(e),
        change: () => {
          call.relay?.soon();
          call.now?.soon();
          call.tell();
        },
      }));
const endFar = R => {
  R?.far?.end();
  if (R) R.far = null;
};
/* who spoke last, and so whose camera matters most: who is shown large, the host, then whoever spoke last */
const spoke = new Map(), // who spoke last, and who has been speaking since when
  since = new Map();
function listen(all) {
  const t = now();
  for (const p of all) {
    const c = p.p.cl.c;
    if (!p.p.tk) since.delete(c);
    else if (!since.has(c)) since.set(c, t);
    else if (t - since.get(c) > 1000) spoke.set(c, t); // a cough does not count
  }
}
const rank = p => (p.p.cl.c === rules().big ? 4e13 : isHost(p) ? 3e13 : spoke.get(p.p.cl.c) || 0),
  byRank = l => [...l].sort((a, b) => rank(b) - rank(a)).map(p => p.p.cl.c);

/* ---------- microphone and camera ---------- */
const NAME = { audio: 'microphone', video: 'camera' };
/* the reason why one of them did not start, in words that help */
function trouble(e, kind) {
  const k = NAME[kind],
    n = e?.name || '';
  return new Error(
    /NotAllowed|Security|Permission/.test(n)
      ? `The browser does not let this page use the ${k}. Tap the sign beside the web address and allow the ${k}. If that does not help, allow it for the browser in the settings of your phone or computer.`
      : /NotFound/.test(n)
        ? `This device has no ${k} that the page can use.`
        : /NotReadable|TrackStart|Abort/.test(n)
          ? `The ${k} is busy. Close other apps that use it, such as a phone call or WhatsApp, then try again.`
          : `The ${k} did not start. Reload the page and try again.`,
  );
}
export async function grab(kind, face = 'user') {
  if (!canSpeak()) throw new Error('This browser cannot use the microphone or the camera. Open the page in Chrome or Safari.');
  const id = kind === 'audio' ? S.set.micId : S.set.camId,
    dev = id && face === 'user' ? { deviceId: { ideal: id } } : null,
    want =
      kind === 'audio'
        ? { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: { ideal: 1 }, ...dev } }
        : { video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 20, max: 24 }, ...(dev || { facingMode: face }) } };
  let m;
  try {
    m = await navigator.mediaDevices.getUserMedia(want);
  } catch (e) {
    if (!/Overconstrained|NotFound|TypeError/.test(e?.name)) throw trouble(e, kind);
    m = await navigator.mediaDevices.getUserMedia({ [kind]: true }).catch(e2 => Promise.reject(trouble(e2, kind))); // whatever there is
  }
  const t = m.getTracks()[0];
  if (kind === 'video') t.contentHint = 'motion';
  return t;
}

/* ---------- what goes over a line ---------- */
/* Voices: less data in pauses, and half as many packets */
const lean = sdp =>
  sdp
    .replace(/useinbandfec=1(?!;usedtx)/g, 'useinbandfec=1;usedtx=1;maxaveragebitrate=24000')
    .replace(/(a=rtpmap:\d+ opus\/48000\/2\r\n)(?!a=ptime)/g, '$1a=ptime:40\r\n');
/* the size of a picture [short side, pictures a second, kbit a second] that a line of so many kbit can carry */
const fit = kb =>
  kb >= 420 ? [480, 20, kb] : kb >= 230 ? [360, 20, kb] : kb >= 120 ? [240, 15, kb] : kb >= 75 ? [180, 12, kb] : [144, 10, Math.max(45, kb)];
async function limit(s, [px, fps, kb]) {
  const { width: w = 640, height: h = 480 } = s.track?.getSettings?.() || {},
    k = [px, fps, Math.round(kb), w, h].join();
  if (s.pq === k || s.pqBusy) return;
  s.pqBusy = true;
  try {
    const p = s.getParameters();
    if (!p.encodings?.length) p.encodings = [{}];
    Object.assign(p.encodings[0], {
      maxBitrate: Math.round(kb) * 1000,
      maxFramerate: fps,
      scaleResolutionDownBy: Math.max(1, Math.round((Math.min(w, h) / px) * 100) / 100),
    });
    await s.setParameters(p);
    s.pq = k;
  } catch {}
  s.pqBusy = false;
}
/* a voice that comes in plays here, outside the page that is open: it goes on while you turn the pages */
const speaker = tapped => {
  const e = document.createElement('audio');
  e.autoplay = true;
  e.hidden = true;
  e.setAttribute('playsinline', '');
  document.body.append(e);
  if (tapped) e.play().catch(none); // an iPhone lets a sound play later when it was started once in a tap
  return e;
};
const wire = (e, track) => {
  if (e.srcObject?.getTracks()[0] !== track) e.srcObject = new MediaStream([track]);
};
/* the browser wants a tap first. In Chrome lifting the finger is one, elsewhere perhaps only the click that follows */
const tap = e => {
  if (e.type === 'click') for (const t of ['pointerup', 'click']) document.removeEventListener(t, tap);
  call.now?.unlock();
};
const sound = e => {
  if (S.set.outId && e.sinkId !== S.set.outId) e.setSinkId?.(S.set.outId).catch(none);
  if (e.paused)
    e.play().catch(x => {
      if (x?.name !== 'NotAllowedError' || !call.now || call.now.silent) return;
      call.now.silent = true;
      for (const t of ['pointerup', 'click']) document.addEventListener(t, tap);
      call.tell();
    });
};

/* ---------- the device that holds the room ---------- */
/* adds up voices: everyone hears all the others, but not themselves */
class Mix {
  constructor() {
    this.nodes = new Map();
    this.buses = new Map();
  }
  feed(voices) {
    this.voices = voices;
    for (const [c, x] of this.nodes)
      if (voices.get(c) !== x.track) {
        x.node.disconnect();
        this.nodes.delete(c);
        for (const b of this.buses.values()) b.has.delete(c);
      }
    for (const b of this.buses.values()) b.used = false;
  }
  node(ac, c) {
    let x = this.nodes.get(c);
    if (!x) {
      const track = this.voices.get(c);
      this.nodes.set(c, (x = { track, node: ac.createMediaStreamSource(new MediaStream([track])) }));
    }
    return x.node;
  }
  bus(ac, id, who) {
    let b = this.buses.get(id);
    if (!b) {
      b = { d: ac.createMediaStreamDestination(), has: new Set() };
      b.d.channelCount = 1;
      b.d.channelCountMode = 'explicit';
      this.buses.set(id, b);
    }
    b.used = true;
    for (const c of b.has)
      if (!who.includes(c)) {
        this.nodes.get(c)?.node.disconnect(b.d);
        b.has.delete(c);
      }
    for (const c of who)
      if (!b.has.has(c)) {
        this.node(ac, c).connect(b.d);
        b.has.add(c);
      }
    return b.d.stream.getAudioTracks()[0];
  }
  sweep() {
    for (const [i, b] of this.buses)
      if (!b.used) {
        for (const c of b.has) this.nodes.get(c)?.node.disconnect(b.d);
        this.buses.delete(i);
      }
  }
}
class Relay {
  constructor(R) {
    this.R = R;
    this.ls = new Map(); // the lines to the others, by the id of their connection
    this.mix = new Mix();
    this.mine = []; // whose pictures the person at this device sees
    this.off = R.onPeople(() => this.soon());
    this.iv = setInterval(() => this.tick(), 1000);
  }
  soon() {
    this.st ||= setTimeout(() => this.tick(), 60); // in a game the room changes many times a second
  }
  hear(d, id) {
    if (d.t === 'hi') return this.open(id);
    const l = this.ls.get(id);
    if (!l) return;
    if (d.t === 'ans' && d.n === l.n && typeof d.sdp === 'string')
      l.pc.setRemoteDescription({ type: 'answer', sdp: lean(d.sdp) }).then(
        () => {
          l.ok = true;
          l.told = l.cam = '';
          this.tick();
        },
        e => {
          console.warn(e);
          if ((l.bad = (l.bad || 0) + 1) < 4) setTimeout(() => this.ls.get(id) === l && this.open(id), 1000);
        },
      );
    else if (d.t === 'want') {
      l.want = { n: Math.max(0, Math.min(4, d.n | 0)), big: good(d.big) ? d.big : '', sh: !!d.sh };
      this.tick();
    } else if (d.t === 'bye') this.close(id);
  }
  /* somebody comes into the call: their lines are added to the connection that is there. It is always this side that offers */
  async open(id) {
    const pc = this.R.pcOf(id);
    if (!pc || !rules().on) return;
    let l = this.ls.get(id);
    if (l?.pc !== pc) {
      if (l) this.close(id);
      const had = pc.getTransceivers();
      l = { id, pc, n: 0, want: { n: 0, big: '', sh: false }, v: [null, null, null, null], put: [], told: '', cam: '' };
      l.tx = had.length ? had : KIND.map((k, i) => pc.addTransceiver(k, { direction: i < 3 ? 'sendrecv' : 'sendonly' }));
      l.tx[2].receiver.track.contentHint = 'detail'; // sharp letters matter more on a screen than smooth movement
      l.el = speaker();
      l.el.muted = true; // Chrome hands a voice on only when something plays it, if only without a sound
      this.ls.set(id, l);
    }
    l.ok = false;
    const n = ++l.n;
    try {
      if (pc.signalingState === 'have-local-offer') await pc.setLocalDescription({ type: 'rollback' });
      await pc.setLocalDescription(await pc.createOffer());
      if (n === l.n) this.R.direct({ t: 'off', n, sdp: pc.localDescription.sdp }, id);
    } catch (e) {
      console.warn(e); // they ask again
    }
  }
  close(id) {
    const l = this.ls.get(id);
    if (!l) return;
    this.ls.delete(id);
    l.el.remove();
    l.el.srcObject = null;
    if (l.pc.connectionState !== 'closed') for (const x of l.tx) x.sender.replaceTrack(null).catch(none);
    this.soon();
  }
  put(l, i, track, size) {
    const s = l.tx[i].sender;
    if (l.put[i] !== track) {
      l.put[i] = track;
      s.replaceTrack(track).then(
        () => track && size && limit(s, size),
        () => (l.put[i] = undefined),
      );
    } else if (track && size) limit(s, size);
  }
  /* what everyone hears and sees now. Runs after every change, and once a second */
  tick() {
    const R = this.R,
      me = call.now,
      s = rules(),
      t = now();
    clearTimeout(this.st);
    this.st = 0;
    if (R.over || !R.hub) return;
    for (const [id, l] of this.ls) if (R.pcOf(id) !== l.pc) this.close(id);
    const all = inCall(),
      far = farOf(R),
      ls = [...this.ls.values()].filter(l => {
        const p = R.people.get(l.id);
        l.c = p?.p.cl?.c;
        l.p = p;
        if (goesFar(p)) l.el.muted = true;
        return l.ok && good(l.c) && !goesFar(p);
      }),
      fars = far ? all.filter(p => !p.me && goesFar(p)) : [];
    /* voices */
    const voices = new Map();
    if (me?.mic && me.a && mayTalk(me.me)) voices.set(me.c, me.a);
    for (const l of ls) {
      const track = l.tx[0].receiver.track,
        on = !!l.p.p.cl.a && mayTalk(l.p);
      wire(l.el, track);
      if (on) voices.set(l.c, track);
      l.el.muted = !(on && me);
      sound(l.el);
    }
    const here = [...voices.keys()]; // what the far ones cannot get from anybody else: my voice, and those of the near ones
    for (const p of fars) {
      const track = p.p.cl.a && mayTalk(p) && far.track(lid(p));
      if (track) voices.set(p.p.cl.c, track);
    }
    if (far?.relayed) voices.set('~', far.relayed); // all that the class server brings, in one
    this.mix.feed(voices);
    /* cameras, the most important first */
    listen(all);
    const line = c => ls.find(l => l.c === c),
      away = c => fars.find(p => p.p.cl.c === c),
      cams = byRank(all.filter(p => p.p.cl.v && (p.me ? me?.cam && me.v : line(p.p.cl.c) || goesFar(p)))),
      cam = c => (c === me?.c ? me.v : line(c)?.tx[1].receiver.track || first(far?.picture(lid(away(c)))));
    /* one screen */
    const sh = sharer()?.p.cl.c,
      screen = !sh ? null : sh === me?.c ? me.s : line(sh)?.tx[2].receiver.track || first(far?.picture(lid(away(sh)), 's'));
    /* the more people, the smaller the pictures: a phone cannot send a good one to each of twenty */
    const phone = isPhone(),
      m = Math.max(1, ls.filter(l => l.want.n || l.want.sh).length),
      each = Math.max(60, Math.min(900, (phone ? 1800 : 4500) / m)),
      room = phone ? (m < 3 ? 4 : m < 6 ? 3 : m < 13 ? 2 : 1) : m < 8 ? 4 : m < 16 ? 3 : 2,
      large = new Set([s.big, me?.view.big]),
      seen = new Set(),
      wants = me?.wants();
    for (const l of ls) {
      const a = this.voiceFor(l, voices),
        show = l.want.sh && sh !== l.c ? screen : null,
        left = show ? each * 0.35 : each,
        big = l.want.big || s.big,
        n = Math.min(l.want.n, show && left < 200 ? 1 : room);
      l.v = seats(
        l.v,
        cams.filter(c => c !== l.c),
        n,
        l.want.big,
      );
      this.put(l, 0, a);
      this.put(l, 2, show, [1080, 8, Math.max(150, Math.min(1200, each * 1.3))]);
      const k = l.v.filter(Boolean).length;
      CAM.forEach((i, j) => {
        const c = l.v[j],
          part = k < 2 ? 1 : j ? 0.45 / (k - 1) : 0.55;
        if (c) seen.add(c);
        if (c && l.want.big === c) large.add(c);
        this.put(l, i, c ? cam(c) : null, fit(Math.min(left * part, c && c === big ? 800 : j ? 70 : 140))); // a small tile needs little
      });
      const told = JSON.stringify([l.v, show ? sh : null]);
      if (told !== l.told) {
        l.told = told;
        R.direct({ t: 'see', v: l.v, sh: show ? sh : null }, l.id);
      }
    }
    const mine = me
      ? seats(
          this.mine,
          cams.filter(c => c !== me.c),
          wants.n,
          wants.big,
        ).filter(Boolean)
      : [];
    if (mine.join() !== this.mine.join()) {
      this.mine = mine;
      call.tell();
    }
    mine.forEach(c => seen.add(c));
    /* a camera that nobody sees need not be sent */
    for (const l of ls) {
      const q = !seen.has(l.c) ? 0 : large.has(l.c) ? 2 : 1;
      if (q !== l.cam) {
        l.cam = q;
        R.direct({ t: 'cam', q }, l.id);
      }
    }
    /* the far side: my voice with those of the near ones, my pictures, and the screen of somebody who is near */
    if (far) {
      far.silent = !me;
      far.round({
        to: fars.map(lid),
        take: fars.map(p => {
          const c = p.p.cl.c;
          return {
            id: lid(p),
            a: mayTalk(p) && (!!me || ls.length > 0),
            mic: !!p.p.cl.a,
            v: seen.has(c) ? (large.has(c) ? 2 : 1) : 0,
            s: sh === c && (!!wants?.sh || ls.some(l => l.want.sh)),
            first: isHost(p),
            talk: !!p.p.tk,
          };
        }),
        voice: fars.length ? this.voiceFar(here, voices, me) : null,
        rest: me?.a && !me.mic ? me.a : null,
        camera: me?.cam ? me.v : null,
        screen: sh && !away(sh) ? screen : null,
        talk: !!R.p.tk,
      });
    }
    this.mix.sweep();
  }
  /* what the far ones hear from this device */
  voiceFar(who, voices, me) {
    if (!who.length) return null;
    const ac = (who.length > 1 || who[0] !== me?.c) && snd.audio();
    if (ac?.state === 'running')
      try {
        return this.mix.bus(ac, '~far', who);
      } catch (e) {
        console.warn(e);
      }
    return voices.get(who.includes(me?.c) ? me.c : who[0]);
  }
  voiceFor(l, voices) {
    const who = [...voices.keys()].filter(c => c !== l.c);
    if (!who.length) return null;
    const ac = who.length > 1 && snd.audio();
    if (ac?.state === 'running')
      try {
        return this.mix.bus(ac, voices.has(l.c) ? l.c : '*', who);
      } catch (e) {
        console.warn(e);
      }
    const h = this.R.host?.p.cl?.c; // one voice, or a browser that cannot mix just now: the host’s, or that of the last speaker
    return voices.get(who.includes(h) ? h : who.sort((a, b) => (spoke.get(b) || 0) - (spoke.get(a) || 0))[0]);
  }
  video(c) {
    if (!this.mine.includes(c)) return null;
    const l = [...this.ls.values()].find(x => x.ok && x.c === c),
      p = byId(c);
    return goesFar(p) ? first(this.R.far?.picture(lid(p))) : l ? l.tx[1].receiver.track : null;
  }
  screen(c) {
    const l = [...this.ls.values()].find(x => x.ok && x.c === c),
      p = byId(c);
    return goesFar(p) ? first(this.R.far?.picture(lid(p), 's')) : l ? l.tx[2].receiver.track : null;
  }
  end() {
    clearInterval(this.iv);
    clearTimeout(this.st);
    this.off();
    for (const l of this.ls.values()) l.el.remove();
    this.ls.clear();
    this.mix.feed(new Map());
    this.mix.sweep();
  }
}
/* The first seat is for the most important picture. In the others people stay where they are as long as they are among those shown,
   so that faces do not jump about */
function seats(old, list, n, big) {
  const first = n > 0 ? (list.includes(big) ? big : (list[0] ?? null)) : null,
    top = [first, ...list.filter(c => c !== first)].slice(0, n),
    v = Array.from({ length: Math.max(4, n) }, (_, i) => (i > 0 && i < n && old[i] && old[i] !== first && top.includes(old[i]) ? old[i] : null));
  v[0] = first;
  for (const c of top)
    if (c && !v.includes(c)) {
      const i = v.indexOf(null, 1);
      if (i > 0) v[i] = c;
    }
  return v;
}

/* ---------- everyone who takes part ---------- */
class Call {
  constructor(R, { a, v, face } = {}) {
    this.R = R;
    this.c = key();
    this.a = a || null; // the tracks of the microphone, the camera and the screen
    this.v = v || null;
    this.s = null;
    this.mic = !!a;
    this.cam = !!v;
    this.face = face || 'user';
    this.view = { n: 4, big: '', sh: true }; // what I would like to see: how many people, whom large, a screen
    this.sees = { v: [], sh: null };
    this.on = [];
    this.q = 1; // how large my picture is wanted
    this.since = now();
    this.goes = 0; // since when I have been going over to the far way, and whether I have arrived
    this.f = 0;
    this.job = Promise.resolve();
    this.el = speaker(true);
    prime(snd.audio); // this runs in a tap
  }
  get me() {
    return this.R.people.get(this.R.id) || null;
  }
  get away() {
    return this.R.busy || (!this.R.hub && !this.tx && !(this.f && this.R.far?.on));
  }
  /* one thing after the other: quick taps on two buttons must not cross */
  turn(f) {
    const p = this.job.then(() => (this.over ? undefined : f()));
    this.job = p.catch(none);
    return p;
  }
  start() {
    this.free = mayTalk(this.me);
    if (!this.free) this.mic = false;
    if (this.a) this.watchMic();
    if (this.v) this.watchCam();
    this.say();
    this.ears(this.mic ? this.a : null);
    this.attach();
    const mine = (t, f) => this.R.on(t, (d, from) => from === this.R.host?.id && from !== this.R.id && f(d || {}));
    this.off = [
      this.R.onPeople(() => this.sync()),
      mine('hush', d => {
        if ((d.c !== 'all' && d.c !== this.c) || !this.mic) return;
        this.setMic(false);
        toast(`${this.boss} switched your microphone off`);
      }),
      mine('dark', d => {
        if (d.c !== this.c || !(this.cam || this.s)) return;
        if (this.cam) this.setCam(false);
        this.unshare();
        toast(`${this.boss} stopped your picture`);
      }),
      mine('plz', d => {
        if (d.c !== this.c) return;
        this.asked = now(); // the page asks whether to switch the microphone on
        call.tell();
      }),
    ];
    this.iv = setInterval(() => this.beat(), 1000);
  }
  get boss() {
    return this.R.host?.p.n || 'The host';
  }
  /* the connections of the room are new: begin again */
  attach() {
    if (this.over || this.R.busy) return call.tell();
    if (this.gen !== this.R.gen) {
      this.gen = this.R.gen;
      this.tx = null;
      this.on = [];
      this.sees = { v: [], sh: null };
      this.wished = '';
      this.hi = 0;
    }
    if (this.R.hub) this.wish();
    else this.route();
    call.tell();
  }
  soon() {
    this.rt ||= setTimeout(() => {
      this.rt = 0;
      this.route();
    }, 60);
  }
  /* By which way do I take part? Nobody is left without a voice while changing over: the old way goes on until the new one stands */
  route() {
    const R = this.R,
      t = now();
    if (this.over || R.busy || R.over) return;
    if (this.a) this.a.enabled = this.mic; // on the far side a voice stays ready for a while after it was muted
    if (R.hub) {
      this.goes = 0;
      if (this.f) this.arrive(0);
      return call.relay?.soon();
    }
    const far = farOf(R),
      hub = R.people.get(R.hubId),
      round = !R.pcOf(), // there is no direct connection: I came in by the class server
      others = inCall().filter(p => !p.me),
      go = !!far && !!hub && (round ? far.on : far.both(lid(hub)) && (this.goes > 0 || others.length >= FEW));
    if (!go) {
      if (this.goes) {
        this.goes = this.hi = 0;
        this.arrive(0);
      }
      far?.round({ to: [], take: [] });
      const wait = far && others.length >= FEW && t - this.since < 5000; // in a big call it is worth a moment to see whether there is a video server
      if (!round && !this.tx && !wait && t - (this.hi || 0) > 5000) this.hello();
      return;
    }
    this.goes ||= t;
    /* whom I hear and see from there. Those who are near come with the voice of the hub */
    listen(others);
    const w = this.wants(),
      hc = good(hub.p.cl?.c) ? hub.p.cl.c : '',
      near = others.filter(p => p !== hub && !goesFar(p)),
      there = others.filter(p => p === hub || goesFar(p)),
      big = [w.big, rules().big],
      v = seats(this.sees.v, byRank(there.filter(p => p.p.cl.v)), Math.min(w.n, 9), w.big),
      sh = w.sh ? sharer()?.p.cl.c : '',
      talks = p => !!p.p.cl?.a && mayTalk(p),
      take = (there.includes(hub) ? there : [hub, ...there]).map(p => {
        const c = p.p.cl?.c,
          h = p === hub;
        return {
          id: lid(p),
          a: h || mayTalk(p),
          mic: talks(p) || (h && near.some(talks)),
          v: c && v.includes(c) ? (big.includes(c) ? 2 : 1) : 0,
          s: !!sh && sh !== this.c && (c === sh || (h && near.some(x => x.p.cl.c === sh))),
          first: h || isHost(p),
          talk: !!p.p.tk,
        };
      });
    far.silent = !this.f;
    far.round({
      to: take.map(x => x.id),
      take,
      voice: this.mic && mayTalk(this.me) ? this.a : null,
      rest: this.mic ? null : this.a,
      camera: this.cam ? this.v : null,
      screen: this.s,
      talk: !!R.p.tk,
    });
    const sees = { v, sh: sh && sh !== this.c ? sh : null };
    if (JSON.stringify(sees) !== JSON.stringify(this.sees) && (this.f || !this.tx)) {
      this.sees = sees;
      call.tell();
    }
    const ready = (!this.mic || far.F?.card?.a || !far.both(lid(hub))) && take.every(x => !x.mic || far.live(x.id));
    if (!this.f && (round || !this.tx || ready || t - this.goes > 8000)) this.arrive(1);
  }
  /* from now on I take part by the far way (1), or by the near one again (0) */
  arrive(f) {
    this.f = f;
    if (this.R.far) this.R.far.silent = !f && !this.R.hub;
    this.el.muted = !!f;
    this.say();
    clearTimeout(this.bye);
    if (f)
      this.bye = setTimeout(() => {
        if (!this.f || !this.tx || this.over) return;
        for (const i of [0, 1, 2]) this.tx[i].sender.replaceTrack(null).catch(none);
        this.tx = null;
        this.on = [];
        this.R.direct({ t: 'bye' });
      }, 4000); // the others need a moment to find me there
    else this.soon();
  }
  hello() {
    this.hi = now();
    this.R.hurry(); // my state must be there first
    this.R.direct({ t: 'hi' });
  }
  /* a word from the device that holds the room */
  hear(d) {
    if (d.t === 'off' && typeof d.sdp === 'string')
      this.lines = (this.lines || Promise.resolve()).then(async () => {
        const pc = this.R.pcOf();
        if (this.over || !pc) return;
        try {
          await pc.setRemoteDescription({ type: 'offer', sdp: lean(d.sdp) });
          if (this.over || pc !== this.R.pcOf()) return;
          const tx = pc.getTransceivers();
          for (const i of [0, 1, 2]) tx[i].direction = 'sendrecv';
          if (this.tx?.[0] !== tx[0]) this.on = [];
          this.tx = tx;
          this.up();
          await pc.setLocalDescription(await pc.createAnswer());
          this.R.direct({ t: 'ans', n: d.n, sdp: pc.localDescription.sdp });
          wire(this.el, tx[0].receiver.track);
          sound(this.el);
          this.wished = '';
          this.wish();
        } catch (e) {
          console.warn(e);
          this.tx = null; // it asks again
        }
        call.tell();
      });
    else if (d.t === 'see') {
      this.sees = { v: (Array.isArray(d.v) ? d.v : []).slice(0, 4).map(c => (good(c) ? c : null)), sh: good(d.sh) ? d.sh : null };
      call.tell();
    } else if (d.t === 'cam') {
      this.q = d.q | 0;
      this.up();
    }
  }
  /* put my voice and pictures on the lines, or take them off */
  up() {
    this.route();
    if (this.R.hub) return call.relay?.tick();
    if (!this.tx) return;
    [this.mic ? this.a : null, this.cam && this.q ? this.v : null, this.s].forEach((t, i) => {
      const s = this.tx[i].sender,
        size = i === 1 ? (this.q > 1 ? [360, 20, 380] : [240, 15, 150]) : [1080, 8, 1100];
      if (this.on[i] !== t) {
        this.on[i] = t;
        s.replaceTrack(t).then(
          () => t && i && limit(s, size),
          () => (this.on[i] = undefined),
        );
      } else if (t && i) limit(s, size);
    });
  }
  look(o) {
    Object.assign(this.view, o);
    this.wish();
  }
  /* only the pictures that are really on my screen. To save data: no faces, and a screen only when I have opened it */
  wants() {
    const v = this.view,
      dark = document.hidden,
      save = dark || !!S.set.callSaver;
    return {
      n: save ? 0 : Math.min(v.n, !this.R.hub && !this.f ? 4 : isPhone() ? 6 : 9),
      big: save || !good(v.big) ? '' : v.big,
      sh: v.sh && !dark && (!save || v.big === 'screen'),
    };
  }
  wish() {
    if (this.R.hub) return call.relay?.tick();
    if (this.goes) this.soon();
    const w = this.wants(),
      k = JSON.stringify(w);
    if (!this.tx || this.f || k === this.wished) return;
    this.wished = k;
    this.R.direct({ t: 'want', n: Math.min(4, w.n), big: w.big, sh: w.sh ? 1 : 0 });
  }
  /* the picture of somebody, as a track that can be put into a video */
  video(c) {
    if (c === this.c) return this.cam ? this.v : null;
    if (this.R.hub) return call.relay?.video(c) || null;
    const i = this.sees.v.indexOf(c);
    if (this.f) return i < 0 ? null : first(this.R.far?.picture(lid(byId(c))));
    return i < 0 || !this.tx ? null : this.tx[CAM[i]].receiver.track;
  }
  screen() {
    const p = sharer(),
      c = p?.p.cl.c;
    if (!c) return null;
    const from = goesFar(p) ? p : this.R.people.get(this.R.hubId), // the screen of somebody who is near comes from the hub
      track =
        c === this.c
          ? this.s
          : this.R.hub
            ? call.relay?.screen(c)
            : this.f
              ? first(this.R.far?.picture(lid(from), 's'))
              : this.tx && this.sees.sh === c
                ? this.tx[2].receiver.track
                : null;
    return { c, track: track || null, still: this.still(c) };
  }
  /* the last still picture of somebody, when no moving one can come */
  still(c) {
    const p = byId(c);
    return (p && !p.me && this.R.far?.still(lid(goesFar(p) || this.R.hub ? p : this.R.people.get(this.R.hubId)))) || null;
  }
  /* tell the room what I send */
  say() {
    this.R.set({ cl: { c: this.c, ...(this.mic && { a: 1 }), ...(this.cam && { v: 1 }), ...(this.s && { s: this.t }), ...(this.f && { f: 1 }) } });
    call.tell();
  }
  sync() {
    if (this.over || this.R.busy || !this.R.host) return;
    const s = rules();
    if (!s.on) {
      if (now() - (this.shut ||= now()) > 1500) {
        toast('The call has ended');
        this.leave();
      }
      return;
    }
    this.shut = 0;
    if (this.me && this.me.p.cl?.c !== this.c) this.say(); // after a new connection
    const free = mayTalk(this.me);
    if (free !== this.free) {
      this.free = free;
      if (!free) {
        if (this.mic || this.s) toast(`${this.boss} has the floor now`);
        this.setMic(false);
        this.unshare();
      }
      call.tell();
    }
    const top = sharer();
    if (this.s && top && !top.me && top.p.cl.s > this.t) {
      toast(`${top.p.n || 'Somebody'} is showing a screen now`);
      this.unshare();
    }
  }
  beat() {
    this.sync();
    if (this.over) return;
    if (!this.R.busy && this.gen !== this.R.gen) this.attach();
    if (!this.R.hub) {
      this.wish();
      this.up();
    }
    if ((this.k = (this.k || 0) + 1) % 3 === 0) this.care();
  }
  /* ---- microphone ---- */
  watchMic() {
    const t = this.a;
    t.onended = () => this.a === t && this.mic && this.setMic(false); // unplugged, or taken away by a phone call
  }
  setMic(yes) {
    return this.turn(async () => {
      if (yes === this.mic || (yes && !mayTalk(this.me))) return;
      clearTimeout(this.rest);
      if (yes) {
        if (this.a?.readyState !== 'live') {
          this.a = await grab('audio');
          if (this.over) return this.a.stop();
          this.watchMic();
          setTimeout(() => this.over || this.unlock(), 300); // an iPhone stops all players when a microphone starts
        }
        this.mic = true;
      } else {
        this.mic = false;
        this.rest = setTimeout(() => {
          if (this.mic) return;
          this.a?.stop();
          this.a = null;
        }, REST);
      }
      this.ears(this.mic ? this.a : null);
      this.up();
      this.say();
    });
  }
  /* ---- camera ---- */
  watchCam() {
    const t = this.v;
    t.onended = () => this.v === t && this.cam && this.setCam(false);
  }
  setCam(yes) {
    return this.turn(async () => {
      if (yes === this.cam) return;
      if (yes) {
        this.v = await grab('video', this.face);
        if (this.over) return this.v.stop();
        this.watchCam();
        this.cam = true;
      } else {
        this.cam = false;
        this.v?.stop(); // its light goes out
        this.v = null;
      }
      this.up();
      this.say();
    });
  }
  flip() {
    this.face = this.face === 'user' ? 'environment' : 'user';
    return this.renew('video');
  }
  /* another camera or microphone. A phone opens only one camera at a time, so the old one goes first */
  renew(kind) {
    return this.turn(async () => {
      const k = kind === 'audio' ? 'a' : 'v',
        on = kind === 'audio' ? 'mic' : 'cam';
      this[k]?.stop();
      this[k] = null;
      if (this[on])
        try {
          this[k] = await grab(kind, this.face);
          if (this.over) return this[k].stop();
          if (kind === 'video') this.face = this[k].getSettings().facingMode || this.face; // a computer has only one
        } catch (e) {
          this[on] = false;
          this.up();
          this.say();
          throw e;
        }
      if (this[k]) kind === 'audio' ? this.watchMic() : this.watchCam();
      if (kind === 'audio') this.ears(this.mic ? this.a : null);
      this.up();
      call.tell();
    });
  }
  /* ---- screen ---- */
  async share() {
    let m;
    try {
      m = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 8, max: 15 }, width: { max: 1920 } }, audio: false });
    } catch (e) {
      if (e?.name === 'NotAllowedError') return; // changed their mind
      throw new Error('The screen could not be shown. Try again, or choose another window.');
    }
    const t = m.getVideoTracks()[0];
    if (this.over) return t.stop();
    t.contentHint = 'detail';
    this.s?.stop();
    this.s = t;
    this.t = now();
    t.onended = () => this.s === t && this.unshare();
    this.up();
    this.say();
  }
  unshare() {
    if (!this.s) return;
    this.s.onended = null;
    this.s.stop();
    this.s = null;
    if (this.over) return;
    this.up();
    this.say();
  }
  /* ---- hearing ---- */
  unlock() {
    this.silent = false;
    snd.audio();
    for (const e of [this.el, ...[...(call.relay?.ls.values() || [])].map(l => l.el)]) if (e.srcObject) sound(e);
    this.R.far?.unlock();
    call.tell();
  }
  /* am I speaking? Everyone sees a ring around the person who is */
  ears(track) {
    clearInterval(this.ear);
    try {
      this.src?.disconnect();
    } catch {}
    this.src = null;
    this.level = 0;
    if (this.R.p.tk) this.R.set({ tk: null });
    if (!track) return;
    const m = meter(track);
    if (!m) return;
    this.src = m.src;
    let low = 0.01,
      up = 0,
      last = 0;
    this.ear = setInterval(() => {
      const l = (this.level = m.read()),
        t = now();
      low += (l - low) * (l < low ? 0.3 : 0.004); // the noise of the room
      up = l > Math.max(0.012, low * 2.6) ? up + 1 : 0;
      if (up > 1) last = t;
      const talk = t - last < 900;
      if (talk !== !!this.R.p.tk) this.R.set({ tk: talk ? 1 : null });
    }, 110);
  }
  /* Is the connection good enough? Lost sound is the first sign that it is not. And how much data has the call used? */
  async care() {
    const pcs = this.R.hub ? [...(call.relay?.ls.values() || [])].map(l => l.pc) : [this.R.pcOf()].filter(Boolean);
    let bad = 0;
    this.bytes ||= new Map();
    for (const pc of pcs) {
      const st = await pc.getStats().catch(() => null);
      let lost = 0,
        got = 0,
        line = 0,
        pair = 0; // Firefox counts only here
      st?.forEach(r => {
        if (r.type === 'transport') line += (r.bytesSent || 0) + (r.bytesReceived || 0);
        if (r.type === 'candidate-pair' && (r.nominated || r.selected)) pair += (r.bytesSent || 0) + (r.bytesReceived || 0);
        if (r.type === 'inbound-rtp' && r.kind === 'audio') {
          lost += r.packetsLost || 0;
          got += r.packetsReceived || 0;
        }
      });
      const sum = line || pair,
        b = this.bytes.get(pc) || { from: sum, lost, got };
      if (got - b.got > 25 && (lost - b.lost) / (got - b.got + lost - b.lost) > 0.1) bad++;
      this.bytes.set(pc, { from: b.from, sum, lost, got });
    }
    this.bad = pcs.length && bad > pcs.length / 3 ? (this.bad || 0) + 1 : 0;
    const weak = this.bad >= 2 || !!this.R.far?.weak;
    if (weak !== !!this.weak) {
      this.weak = weak;
      call.tell();
    }
  }
  /* megabytes sent and received since I came in */
  get used() {
    return ([...(this.bytes?.values() || [])].reduce((n, b) => n + Math.max(0, b.sum - b.from), 0) + (this.R.far?.used || 0)) / 1e6;
  }
  leave() {
    if (this.over) return;
    this.over = true;
    clearInterval(this.iv);
    for (const t of [this.rest, this.rt, this.bye]) clearTimeout(t);
    this.off?.forEach(f => f());
    this.ears(null);
    this.a?.stop();
    this.v?.stop();
    if (this.s) this.unshare();
    if (this.tx && !this.R.over && !this.R.busy) {
      for (const i of [0, 1, 2]) this.tx[i].sender.replaceTrack(null).catch(none);
      this.R.direct({ t: 'bye' });
    }
    this.el.remove();
    this.el.srcObject = null;
    if (!this.R.over) this.R.set({ cl: null, tk: null });
    if (call.now === this) call.now = null;
    if (!this.R.hub || this.R.over || !rules().on) endFar(this.R); // otherwise the device that holds the room goes on helping the others
    call.relay?.tick();
    call.tell();
  }
}
/* how loud a microphone is, 0 to 1 */
export function meter(track) {
  const ac = snd.audio();
  if (!ac) return null;
  try {
    const an = ac.createAnalyser(),
      src = ac.createMediaStreamSource(new MediaStream([track])),
      b = new Float32Array((an.fftSize = 512));
    src.connect(an);
    return {
      src,
      read() {
        an.getFloatTimeDomainData(b);
        let e = 0;
        for (const v of b) e += v * v;
        return Math.sqrt(e / b.length);
      },
    };
  } catch {
    return null;
  }
}

/* ---------- in and out ---------- */
const hold = R => {
  if (R.hub && !call.relay && rules().on) call.relay = new Relay(R);
  else if ((!R.hub || (R.host && !rules().on)) && call.relay) {
    call.relay.end();
    call.relay = null;
    if (!call.now) endFar(R);
  }
};
/* come in, with the tracks that the join page has opened */
export function join(o) {
  const R = net.room;
  if (!R || call.now) return call.now;
  if (R.isHost && !rules().on) setRules({ on: now() });
  snd.audio();
  hold(R);
  const C = (call.now = new Call(R, o));
  C.start();
  return C;
}
export const leave = () => call.now?.leave();

/* ---------- what the host can do ---------- */
/* changes the rules, and leaves alone what the class is looking at */
export const setRules = o => {
  const R = net.room;
  if (R?.isHost) R.set({ s: { ...R.host.p.s, ...o } });
};
const host = (t, c) => net.room?.isHost && net.room.send(t, { c });
export const end = () => {
  setRules({ on: null, q: null, sp: null, big: null });
  leave();
};
export const hush = c => host('hush', c);
export const dark = c => host('dark', c);
const still = () => (Array.isArray(rules().sp) ? rules().sp : []).filter(byId);
/* give somebody the floor, or take it back. The microphone opens only when they say so themselves */
export const floor = (c, yes) => {
  if (rules().q) setRules({ sp: yes ? [...still().filter(x => x !== c), c] : still().filter(x => x !== c) });
  yes ? host('plz', c) : hush(c);
};
export const only = yes => setRules({ q: yes ? 1 : null, sp: null });
export const large = c => setRules({ big: c || null });
export const remove = p => {
  const l = Array.isArray(rules().out) ? rules().out : [];
  if (p?.p.id) setRules({ out: [...l.filter(x => x[0] !== p.p.id), [p.p.id, String(p.p.n || 'Guest').slice(0, 24)]].slice(-20) });
};
export const readmit = id => setRules({ out: (rules().out || []).filter(x => x[0] !== id) });

/* ---------- the room underneath ---------- */
const hook = R => {
  if (call.now && call.now.R !== R) call.now.leave();
  if (call.relay && call.relay.R !== R) {
    call.relay.end();
    call.relay = null;
  }
  if (R?.kind === 'peer') {
    R.onDirect = (d, id) => {
      if (!R.hub) return call.now?.hear(d);
      hold(R);
      call.relay?.hear(d, id);
    };
    R.onLink = () => {
      if (!R.busy) hold(R);
      call.now?.attach();
    };
    R.onPeople(() => R.hub && !R.busy && R.host && !!call.relay !== !!rules().on && hold(R)); // somebody else has opened the call, or ended it
    R.onEnd(() => endFar(R));
  }
  call.tell();
};
net.onChange(hook);
hook(net.room);
document.addEventListener('visibilitychange', () => {
  if (!call.now) return;
  if (!document.hidden) call.now.unlock();
  call.now.wish();
});

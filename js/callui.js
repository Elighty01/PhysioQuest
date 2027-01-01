// What you see of a call: the bar that stays with you from page to page, the way in, the faces, and what the host can do.
import { h, put, icon, btn, chip, face, toast, sheet, ask } from './ui.js';
import { net } from './net.js';
import { S, save } from './store.js';
import * as snd from './sound.js';
import * as K from './call.js';
const { call, rules, inCall, byId, mayTalk } = K;

const SITE = 'https://elighty01.github.io/PhysioQuest/', // where the app runs as a website: pages inside Claude cannot hold calls
  name = p => (p?.me ? 'You' : String(p?.p.n || 'Guest').slice(0, 24)),
  isHost = p => !!p && p.id === net.room?.host?.id,
  boss = () => (net.room?.isHost ? 'you' : net.room?.host?.p.n || 'the host'),
  fail = e => toast(e?.message || 'That did not work. Try again.'),
  root = document.documentElement;

/* ---------- pictures ---------- */
/* a moving picture; it stays hidden until pictures really come */
export function picture() {
  const v = h('video.vid', { muted: true, autoplay: true });
  v.setAttribute('playsinline', '');
  let track = null,
    n = 0;
  v.put = t => {
    t ||= null;
    if (t === track) {
      if (t && v.paused && v.isConnected) v.play().catch(() => {});
      return;
    }
    track = t;
    const my = ++n,
      on = () => my === n && v.classList.add('on');
    v.classList.remove('on');
    v.srcObject = t && new MediaStream([t]);
    if (!t) return;
    v.play().catch(() => {});
    // a line may still bring the last pictures of whoever had it before
    setTimeout(() => my === n && (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(on) : on()), 280);
  };
  return v;
}
/* and a still one, for those whose network lets no moving picture through */
function still() {
  const i = h('img.vid', { alt: '' });
  i.put = u => {
    i.classList.toggle('on', !!u);
    if (u && i.src !== u) i.src = u;
  };
  return i;
}
/* one person: face or camera, name, and whether the microphone is on */
function tile(onclick) {
  const vid = picture(),
    pic = still(),
    fc = h('span.tf'),
    nm = h('span.tn'),
    mk = h('span.tm'),
    hd = h('span.th'),
    el = h('button.ptile', { type: 'button', onclick: () => p && onclick(p) }, fc, pic, vid, mk, hd, nm);
  let key = '',
    p = null;
  return {
    el,
    draw(q, track, shot) {
      p = q;
      pic.put(!track && shot);
      const cl = p.p.cl || {},
        on = !!cl.a && mayTalk(p),
        talk = on && !!p.p.tk,
        k = JSON.stringify([name(p), p.p.a, on, talk, !!p.p.hand, isHost(p), !!cl.v]);
      vid.put(track);
      vid.classList.toggle('mirror', !!p.me && call.now?.face !== 'environment');
      if (k === key) return;
      key = k;
      fc.replaceChildren(face(p.p, 44));
      put(nm, isHost(p) && icon('cap', 15), h('span', name(p)));
      put(mk, !on && icon('micoff', 15));
      mk.hidden = on;
      put(hd, !!p.p.hand && icon('hand', 17));
      hd.hidden = !p.p.hand;
      el.classList.toggle('talk', talk);
      el.setAttribute(
        'aria-label',
        [name(p), isHost(p) && 'host', on ? (talk ? 'speaking' : 'microphone on') : 'microphone off', cl.v && 'camera on', p.p.hand && 'hand raised']
          .filter(Boolean)
          .join(', '),
      );
    },
  };
}

/* ---------- what is on my screen, so that nothing else is sent ---------- */
const view = { strip: false, pip: false, big: '', stage: false };
function look() {
  const C = call.now;
  if (!C) return;
  const few = +!!(view.big && !['screen', 'board'].includes(view.big)) + +view.pip;
  C.look({ n: view.strip ? 9 : few, big: view.big, sh: view.stage && view.big !== 'board' });
}

/* ---------- the faces on the class page ---------- */
const order = (l, max) => {
  const at = p => (isHost(p) ? 0 : p.me ? 1 : p.p.hand ? 2 : p.p.tk && l.length > max ? 3 : p.p.cl.v ? 4 : 5);
  return [...l].sort((a, b) => at(a) - at(b) || (a.p.j || 0) - (b.p.j || 0));
};
export function callStrip(onpick) {
  const box = h('div.ptiles', { hidden: true, role: 'group', 'aria-label': 'People in the call' }),
    T = new Map(),
    rest = h('button.ptile.rest', { type: 'button', onclick: people }),
    io = new IntersectionObserver(
      e => {
        view.strip = !box.hidden && e.at(-1).isIntersecting;
        look();
        call.tell();
      },
      { rootMargin: '-60px 0px 0px' }, // what lies under the header does not count
    );
  io.observe(box);
  const draw = () => {
    const C = call.now,
      max = K.isPhone() ? 11 : 17,
      l = C ? order(inCall(), max) : [],
      few = l.slice(0, max),
      els = [];
    if (box.hidden !== !C) box.hidden = !C;
    for (const p of few) {
      const c = p.p.cl.c;
      let t = T.get(c);
      if (!t) T.set(c, (t = tile(q => (q.p.cl?.v && !q.me ? onpick(q.p.cl.c) : person(q)))));
      t.draw(p, C.video(c), !!p.p.cl.v && C.still(c));
      els.push(t.el);
    }
    for (const c of T.keys())
      if (!few.some(p => p.p.cl.c === c)) {
        T.get(c).draw({ p: {} }, null);
        T.delete(c);
      }
    if (l.length > few.length) {
      const n = `+${l.length - few.length}`;
      if (rest.textContent !== n) rest.textContent = n;
      rest.setAttribute('aria-label', `${l.length - few.length} more people`);
      els.push(rest);
    }
    if (els.length !== box.children.length || els.some((e, i) => e !== box.children[i])) box.replaceChildren(...els);
  };
  const off = [call.onChange(draw), net.room?.onPeople(draw)];
  draw();
  return {
    node: box,
    kill() {
      off.forEach(f => f?.());
      io.disconnect();
      view.strip = false;
      look();
    },
  };
}

/* ---------- on the stage: one picture large, or the speaker small in the corner ---------- */
export function callView(st, stage, bv) {
  const vid = picture(),
    shot = still(),
    fc = h('span.tf'),
    nm = h('span.bn'),
    tools = h('div.bt'),
    el = h('div.bigview', { hidden: true }, fc, shot, vid, bv.leaf, nm, tools),
    pip = tile(p => pick(p.p.cl.c)),
    note = h('div.shownote', { hidden: true }),
    B = bv.board;
  pip.el.classList.add('pip');
  pip.el.hidden = true;
  let mine, // what I have chosen myself: somebody, 'screen', 'board', or '' for the model
    news = '',
    full = false,
    drawn = '',
    said = '';
  const pick = w => {
      mine = w;
      draw();
    },
    grow = async yes => {
      if (full === yes) return;
      full = yes;
      el.classList.toggle('full', yes);
      (yes ? document.body : st).append(el);
      vid.play().catch(() => {});
      level();
      drawn = '';
      draw();
      bv.draw();
      try {
        if (yes) {
          await el.requestFullscreen?.();
          await screen.orientation?.lock?.('landscape');
        } else if (document.fullscreenElement) await document.exitFullscreen();
      } catch {} // an iPhone: the picture simply fills the page
    },
    shrunk = () => !document.fullscreenElement && full && el.requestFullscreen && grow(false),
    zooms = [zoomable(vid), zoomable(bv.leaf, bv.moving)],
    level = () => zooms.forEach(f => f());
  document.addEventListener('fullscreenchange', shrunk);
  const draw = () => {
    const C = call.now,
      save = !!S.set.callSaver,
      sc = C?.screen(),
      other = sc && sc.c !== C.c ? sc.c : '',
      big = C && byId(rules().big),
      star = big && !big.me && big.p.cl.v ? big.p.cl.c : '',
      page = bv.open(),
      k = `${page}|${other && other + byId(other)?.p.cl.s}|${star}`;
    if (k !== news) {
      news = k; // somebody shows something new
      mine = undefined;
      level();
    }
    let w = mine ?? (page ? 'board' : save ? '' : other ? 'screen' : star);
    if (w === 'board' ? !page : w === 'screen' ? !other : w && !(C && byId(w)?.p.cl.v)) w = '';
    if (!w && full) return grow(false);
    /* large */
    const p = w && w !== 'board' ? byId(w === 'screen' ? other : w) : null,
      now = page && B.now,
      lead = B.mine;
    el.hidden = !w;
    stage.calm = !!C;
    bv.leaf.classList.toggle('on', w === 'board');
    if (!!stage.veiled !== !!w) {
      stage.veiled = !!w; // nobody sees the model now, so it is not drawn
      if (!w) stage.kick();
      bv.draw();
    }
    const film = !p ? null : w === 'screen' ? sc.track : C.video(w);
    vid.put(film);
    shot.put(p && !film && (w === 'screen' ? sc.still : C.still(w)));
    const d = JSON.stringify([w, p && name(p), p?.p.a, full, net.room?.isHost, star, lead, now?.n, now?.of]);
    if (d !== drawn) {
      drawn = d;
      if (w) {
        const what = p ? (w === 'screen' ? `${name(p)} shows a screen` : name(p)) : !lead && now.of > 1 ? `Page ${now.n} of ${now.of}` : '';
        put(fc, p && face(p.p, 74));
        put(nm, what);
        nm.hidden = !what;
        put(
          tools,
          p &&
            w !== 'screen' &&
            net.room?.isHost &&
            chip(star === w ? 'Shown to everyone' : 'Show to everyone', star === w, () => K.large(star === w ? null : w)),
          !p && h('button.icon', { type: 'button', 'aria-label': 'Save this page as a picture', onclick: bv.save }, icon('down')),
          h(
            'button.icon',
            { type: 'button', 'aria-label': full ? 'Smaller' : 'Fill the screen', onclick: () => grow(!full) },
            icon(full ? 'shrink' : 'expand'),
          ),
          !full && btn('Model', () => (!p && lead ? bv.close() : pick('')), { icon: 'back', aria: 'Back to the model' }),
        );
      }
    }
    /* a note at the lower edge of the model */
    const n = w ? '' : page && !lead ? 'board' : other ? 'other' : C?.s ? 'own' : '';
    if (n + other !== said) {
      said = n + other;
      note.hidden = !n;
      put(
        note,
        n === 'board' && [h('span', 'There is something on the board'), btn('Look', () => pick('board'))],
        n === 'own' && [h('span', 'You are showing your screen'), btn('Stop', () => C.unshare())],
        n === 'other' && [h('span', `${name(byId(other))} shows a screen`), btn('Look', () => pick('screen'))],
      );
    }
    /* small: whoever matters most, when their face is not on the screen already */
    const l = C ? (C.R.hub ? call.relay?.mine || [] : C.sees.v).filter(c => c && c !== w) : [],
      m = !view.strip && C && !save ? byId(l[0]) : null,
      cams = !view.strip && !!C && !save && inCall().some(q => !q.me && q.p.cl.v && q.p.cl.c !== w);
    if (view.pip !== cams || view.big !== w || view.stage !== !!C) {
      view.pip = cams;
      view.big = w;
      view.stage = !!C;
      look();
    }
    pip.el.hidden = !m;
    if (m) pip.draw(m, C.video(m.p.cl.c), C.still(m.p.cl.c));
    else pip.draw({ p: {} }, null);
  };
  st.append(el, pip.el, note);
  const off = [call.onChange(draw), net.room?.onPeople(draw), B.onChange(draw)];
  draw();
  return {
    pick,
    kill() {
      off.forEach(f => f?.());
      document.removeEventListener('fullscreenchange', shrunk);
      if (document.fullscreenElement === el) document.exitFullscreen().catch(() => {});
      el.remove();
      stage.veiled = stage.calm = false;
      Object.assign(view, { pip: false, big: '', stage: false });
      look();
    },
  };
}
/* two fingers, a double tap or the wheel enlarge a picture; then it can be moved about. Small letters on a computer screen need it */
function zoomable(v, may = () => true) {
  let s = 1,
    x = 0,
    y = 0,
    t0 = 0,
    last = null;
  const P = new Map(),
    set = () => {
      const w = (v.clientWidth * (s - 1)) / 2,
        g = (v.clientHeight * (s - 1)) / 2;
      x = Math.max(-w, Math.min(w, x));
      y = Math.max(-g, Math.min(g, y));
      v.style.transform = s > 1.01 ? `translate(${x}px,${y}px) scale(${s})` : '';
      v.classList.toggle('near', s > 1.01);
    },
    to = (n, cx, cy) => {
      const r = v.parentNode.getBoundingClientRect(),
        a = cx - r.left - r.width / 2,
        b = cy - r.top - r.height / 2;
      n = Math.max(1, Math.min(5, n));
      x = a - ((a - x) * n) / s;
      y = b - ((b - y) * n) / s;
      s = n;
      set();
    },
    mid = () => {
      const [a, b] = [...P.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
  v.addEventListener('pointerdown', e => {
    if (!may()) return;
    v.setPointerCapture?.(e.pointerId);
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (P.size === 2) last = mid();
    if (P.size > 1) return;
    if (e.timeStamp - t0 < 320) {
      to(s > 1.01 ? 1 : 2.4, e.clientX, e.clientY);
      t0 = 0;
    } else t0 = e.timeStamp;
  });
  v.addEventListener('pointermove', e => {
    const q = P.get(e.pointerId);
    if (!q) return;
    if (P.size === 1 && s > 1.01) {
      x += e.clientX - q.x;
      y += e.clientY - q.y;
      set();
    }
    q.x = e.clientX;
    q.y = e.clientY;
    if (P.size === 2) {
      const m = mid();
      to((s * m.d) / (last?.d || m.d), m.x, m.y);
      last = m;
    }
  });
  const up = e => {
    P.delete(e.pointerId);
    last = null;
  };
  v.addEventListener('pointerup', up);
  v.addEventListener('pointercancel', up);
  v.addEventListener(
    'wheel',
    e => {
      if (!may()) return;
      e.preventDefault();
      to(s * (e.deltaY < 0 ? 1.15 : 0.87), e.clientX, e.clientY);
    },
    { passive: false },
  );
  return () => {
    s = 1;
    x = y = 0;
    set();
  };
}

/* ---------- a meeting somewhere else ---------- */
const PLACES = [
  ['zoom.us', 'Zoom'],
  ['meet.google.com', 'Google Meet'],
  ['teams.microsoft.com', 'Microsoft Teams'],
  ['teams.live.com', 'Microsoft Teams'],
  ['whatsapp.com', 'WhatsApp'],
  ['meet.jit.si', 'Jitsi Meet'],
];
export const meeting = x => {
  x = String(x || '').trim();
  try {
    const u = new URL(/^[a-z]+:/i.test(x) ? x : 'https://' + x);
    if (u.protocol !== 'https:' || !/\.[a-z]{2,}$/i.test(u.hostname) || u.username || u.href.length > 600) return null;
    return { href: u.href, host: u.hostname, name: PLACES.find(([d]) => u.hostname === d || u.hostname.endsWith('.' + d))?.[1] || u.hostname };
  } catch {
    return null;
  }
};
function linkSheet() {
  const i = h('input', {
      type: 'text',
      id: 'meet-link',
      maxlength: 600,
      inputmode: 'url',
      autocomplete: 'off',
      autocapitalize: 'none',
      placeholder: 'https://',
      'aria-label': 'Link to the meeting',
      value: rules().mt || '',
    }),
    msg = h('p', { role: 'alert' }),
    ok = () => {
      const m = meeting(i.value);
      if (!m) {
        msg.textContent = 'That does not look like a link. Copy the whole invitation link from Zoom or Google Meet, starting with https.';
        return i.focus();
      }
      K.setRules({ mt: m.href });
      w.close();
      toast(`Everyone here can now open the meeting on ${m.name}`);
    };
  i.onkeydown = e => e.key === 'Enter' && ok();
  const w = sheet(
    'Meet somewhere else',
    h(
      'div.stack',
      h(
        'p',
        'Large class, or a network that blocks calls? Open a meeting in Zoom or Google Meet and paste its link here. Everyone in the room gets a button to join it.',
      ),
      i,
      msg,
      btn('Share the link', ok, { kind: 'red', icon: 'send' }),
    ),
  );
}

/* ---------- the card on the class page ---------- */
export function callCard() {
  const box = h('div.callcard');
  let key = '';
  const draw = () => {
    const R = net.room;
    if (!R) return;
    const why = K.hindrance(),
      lead = R.isHost,
      open = !!rules().on,
      l = inCall(),
      m = meeting(rules().mt),
      k = JSON.stringify([why, lead, open, !!call.now, l.map(p => [p.id, p.p.n, p.p.a]), m?.href, R.host?.p.n]);
    if (k === key) return;
    key = k;
    const link = lead && !m && btn('Use Zoom or Google Meet', linkSheet, { kind: 'quiet', icon: 'link' }),
      parts = [];
    if (why === 'claude')
      parts.push(
        h('h2', 'Voice and video'),
        h('p', 'Pages inside Claude cannot hold calls. On the website version of PhysioQuest a class can talk, see each other and show a screen.'),
        h('div.row', h('a.btn', { href: SITE + '#class', target: '_blank', rel: 'noopener' }, icon('call', 20), h('span', 'Open the website')), link),
      );
    else if (why === 'old')
      parts.push(
        h('h2', 'Voice and video'),
        h('p', 'This browser is too old for calls. Update it, or open the page in Chrome or Safari.'),
        link && h('div.row', link),
      );
    else if (!why && !call.now) {
      if (open)
        parts.push(
          h('h2', l.length ? `${l.length} in the call` : 'The call is open'),
          l.length > 0 &&
            h(
              'div.row.faces2',
              l.slice(0, 8).map(p => face(p.p, 38)),
              l.length > 8 && h('b', `+${l.length - 8}`),
            ),
          h('div.row', btn('Join the call', joinSheet, { kind: 'red', icon: 'call' }), link),
        );
      else if (lead)
        parts.push(
          h('h2', 'Talk to the class'),
          h('p', 'Voice, camera and screen for everyone in this room, next to the model.'),
          h('div.row', btn('Start the call', joinSheet, { kind: 'red', icon: 'call' }), link),
        );
      else parts.push(h('p.muted', `When ${boss()} starts a call, you can join it here.`));
    }
    if (m)
      parts.push(
        h('p', parts.length ? `There is also a meeting on ${m.name}.` : h('b', `This class meets on ${m.name}.`)),
        h(
          'div.row',
          h('a.btn', { href: m.href, target: '_blank', rel: 'noopener noreferrer' }, icon('out', 20), h('span', `Open ${m.name}`)),
          lead && btn('Remove the link', () => K.setRules({ mt: null }), { kind: 'quiet' }),
        ),
        m.name === m.host ? null : h('p.muted', m.host),
      );
    put(box, parts);
  };
  const off = [call.onChange(draw), net.room?.onPeople(draw)];
  draw();
  return { node: box, kill: () => off.forEach(f => f?.()) };
}

/* ---------- the way in ---------- */
let opened = false;
export function joinSheet() {
  if (call.now || opened || !net.room) return;
  opened = true;
  const R = net.room,
    first = !rules().on,
    free = first || mayTalk(R.people.get(R.id)),
    T = { audio: null, video: null },
    on = { audio: false, video: false },
    vid = picture(),
    lev = h(
      'div.lev',
      { 'aria-hidden': 'true' },
      [0, 1, 2, 3, 4].map(() => h('i')),
    ),
    msg = h('p.joinmsg', { role: 'status' }),
    box = h('div.preview', h('span.tf', face({ a: S.av }, 84)), vid, lev);
  let m = null,
    side = 'user',
    done = false,
    gone = false;
  const word = () => {
      const s = go.querySelector('span');
      s.textContent = first ? 'Start the call' : on.audio || on.video ? 'Join the call' : 'Join and listen';
    },
    drop = k => {
      T[k]?.stop();
      T[k] = null;
      if (k === 'audio') {
        m?.src.disconnect();
        m = null;
      }
    },
    set = async (k, yes) => {
      const b = k === 'audio' ? mic : cam;
      if (b.disabled) return;
      msg.textContent = '';
      if (yes) {
        b.disabled = true;
        try {
          const t = await K.grab(k, side);
          if (gone) return t.stop();
          T[k] = t;
          if (k === 'audio') m = K.meter(t);
          t.onended = () => set(k, false);
          on[k] = true;
        } catch (e) {
          msg.textContent = e.message;
        }
        b.disabled = false;
      } else {
        drop(k);
        on[k] = false;
      }
      show();
    },
    show = () => {
      put(mic, h('span.ci', icon(on.audio ? 'mic' : 'micoff', 27)), h('span', on.audio ? 'Microphone on' : 'Microphone off'));
      put(cam, h('span.ci', icon(on.video ? 'cam' : 'camoff', 27)), h('span', on.video ? 'Camera on' : 'Camera off'));
      mic.setAttribute('aria-pressed', on.audio);
      cam.setAttribute('aria-pressed', on.video);
      flip.hidden = !on.video || !K.isPhone();
      vid.put(T.video);
      box.classList.toggle('low', !on.video);
      vid.classList.toggle('mirror', side === 'user');
      word();
    },
    mic = h('button.round', { type: 'button', onclick: () => set('audio', !on.audio) }),
    cam = h('button.round', { type: 'button', onclick: () => set('video', !on.video) }),
    flip = h(
      'button.round',
      {
        type: 'button',
        hidden: true,
        onclick: async () => {
          side = side === 'user' ? 'environment' : 'user';
          drop('video');
          on.video = false;
          await set('video', true);
        },
      },
      h('span.ci', icon('flip', 27)),
      h('span', 'Other camera'),
    ),
    go = btn(
      'Join',
      () => {
        done = true;
        for (const t of Object.values(T)) if (t) t.onended = null;
        S.set.callMic = on.audio;
        save();
        m?.src.disconnect();
        K.join({ a: T.audio, v: T.video, face: side });
        w.close();
        snd.good();
      },
      { kind: 'red', icon: 'call' },
    ),
    iv = setInterval(() => {
      const l = m ? Math.min(5, Math.round(Math.sqrt(m.read()) * 13)) : 0;
      [...lev.children].forEach((b, i) => b.classList.toggle('on', i < l));
    }, 90),
    l = inCall();
  const w = sheet(
    first ? 'Start the call' : 'Join the call',
    h(
      'div.stack',
      !first && l.length > 0 && h('p', `${l.length} in the call: ${l.slice(0, 4).map(name).join(', ')}${l.length > 4 ? ' and others' : ''}`),
      box,
      h('div.rounds', free ? mic : null, cam, flip),
      msg,
      !free && h('p', `Only ${boss()} speaks for now. Raise your hand in the call when you want to say something.`),
      go,
      h(
        'p.muted',
        `Voice needs about ${DATA.voice} MB an hour, a camera about ${DATA.video} MB more. `,
        R.hub && !(R.line?.can >= 3) && 'Your device sends that to every person in the call, so Wi-Fi is best. ',
        'PhysioQuest does not record calls.',
      ),
    ),
    {
      onclose() {
        gone = true;
        opened = false;
        clearInterval(iv);
        if (!done) {
          drop('audio');
          drop('video');
        }
      },
    },
  );
  show();
  if (!K.canSpeak()) {
    msg.textContent =
      'This browser cannot use the microphone or the camera, but you can listen and watch. To speak, open the page in Chrome or Safari.';
    mic.disabled = cam.disabled = true;
  } else if (free && (S.set.callMic ?? (first || l.length < 5))) set('audio', true);
}
const DATA = { voice: 15, video: 65 }; // measured

/* ---------- people ---------- */
export function person(p) {
  const c = p.p.cl?.c,
    lead = net.room?.isHost,
    s = rules(),
    can = mayTalk(p),
    big = s.big && s.big === c,
    act = (label, ic, f, kind) =>
      btn(
        label,
        () => {
          w.close();
          f();
        },
        { icon: ic, kind },
      );
  if (p.me) return more();
  const w = sheet(
    name(p),
    h(
      'div.stack.deeds',
      h('div.row', face(p.p, 46), h('span', h('b', name(p)), h('br'), stateOf(p))),
      lead &&
        c &&
        (p.p.cl.a && can
          ? act('Mute', 'micoff', () => K.hush(c))
          : act(s.q && !can ? 'Give the floor' : 'Ask to speak', 'mic', () => {
              K.floor(c, true);
              toast(`${name(p)} is asked to switch the microphone on`);
            })),
      lead && c && s.q && can && act('Take the floor back', 'close', () => K.floor(c, false)),
      lead && p.p.cl?.v && act(big ? 'Stop showing to everyone' : 'Show large to everyone', 'expand', () => K.large(big ? null : c)),
      lead && (p.p.cl?.v || p.p.cl?.s) && act(p.p.cl.s ? 'Stop their screen and camera' : 'Stop their camera', 'camoff', () => K.dark(c)),
      lead && act(s.ctl === p.id ? 'Take the model back' : 'Hand over the model', 'pin', () => K.setRules({ ctl: s.ctl === p.id ? null : p.id })),
      lead && p.p.id && act('Remove from the room', 'out', () => out(p), 'quiet'),
      !lead && h('p.muted', c ? 'Only the host can mute somebody or give them the floor.' : 'Not in the call.'),
    ),
  );
}
const stateOf = p => {
  const cl = p.p.cl;
  return h(
    'span.muted',
    !cl
      ? 'in the room, not in the call'
      : cl.s
        ? 'shows a screen'
        : cl.a && mayTalk(p)
          ? p.p.tk
            ? 'speaking'
            : 'microphone on'
          : cl.v
            ? 'camera on'
            : 'listening',
  );
};
async function out(p) {
  if (await ask(`Remove ${name(p)}?`, 'They leave the room and the call, and cannot come back until you let them in again.', 'Remove', 'Keep')) {
    K.remove(p);
    toast(`${name(p)} was removed`);
  }
}
export function people() {
  const R = net.room;
  if (!R) return;
  const top = h('div.row'),
    list = h('ul.plist'),
    gone = h('div.stack');
  let key = '';
  const draw = () => {
    if (net.room !== R) return w?.close();
    const s = rules(),
      lead = R.isHost,
      l = [...R.list()].sort((a, b) => !!b.p.cl - !!a.p.cl || +isHost(b) - +isHost(a) || !!b.p.hand - !!a.p.hand || (a.p.j || 0) - (b.p.j || 0)),
      k = JSON.stringify([lead, s.q, s.sp, s.out, !!s.lk, l.map(p => [p.id, p.p.n, p.p.a, p.p.cl, !!p.p.hand, p.p.tk])]);
    if (k === key) return;
    key = k;
    put(
      top,
      lead && s.on && chip('Only I speak', !!s.q, () => K.only(!s.q), 'mic'),
      lead && s.on && !s.q && chip('Mute everyone', false, () => K.hush('all'), 'micoff'),
      lead &&
        chip(
          s.lk ? 'The door is closed' : 'Close the door',
          !!s.lk,
          () =>
            K.setRules({
              lk: s.lk
                ? null
                : R.list()
                    .map(p => p.p.id)
                    .filter(Boolean),
            }),
          'out',
        ),
    );
    put(
      list,
      l.map(p => {
        const cl = p.p.cl,
          on = cl?.a && mayTalk(p);
        return h(
          'li',
          h(
            'button.pw',
            { type: 'button', onclick: () => person(p) },
            h('span.pf' + (on && p.p.tk ? '.talk' : ''), face(p.p, 38)),
            h('span', h('b', name(p) + (isHost(p) ? ' (host)' : '')), stateOf(p)),
          ),
          p.p.hand && h('span.up', { title: 'Hand raised' }, icon('hand', 22)),
          lead && !p.me && p.p.hand && cl
            ? btn('Let speak', () => {
                K.floor(cl.c, true);
                toast(`${name(p)} is asked to switch the microphone on`);
              })
            : cl && h('span.pi', icon(on ? 'mic' : 'micoff', 20), cl.v && icon('cam', 20)),
        );
      }),
    );
    put(
      gone,
      lead &&
        (Array.isArray(s.out) ? s.out : []).map(([id, n]) =>
          h(
            'div.row',
            h('span', `${String(n).slice(0, 24)} was removed`),
            btn('Let in again', () => K.readmit(id), { kind: 'quiet' }),
          ),
        ),
    );
  };
  const off = [call.onChange(() => draw()), R.onPeople(() => draw())],
    w = sheet('People', h('div.stack', top, list, gone), { onclose: () => off.forEach(f => f()) });
  draw();
}

/* ---------- more ---------- */
async function devices(kind) {
  const l = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  return l.filter(d => d.kind === kind && d.deviceId && d.deviceId !== 'communications' && d.label);
}
function more() {
  const C = call.now;
  if (!C) return;
  const lead = net.room?.isHost,
    act = (label, ic, f) =>
      btn(
        label,
        () => {
          w.close();
          f();
        },
        { icon: ic },
      ),
    pick = h('div.stack'),
    used = h('p.muted');
  const saver = h('div'),
    drawSaver = () =>
      put(
        saver,
        h(
          'button.swi',
          {
            type: 'button',
            role: 'switch',
            'aria-checked': String(!!S.set.callSaver),
            onclick: () => {
              S.set.callSaver = !S.set.callSaver;
              save();
              C.wish();
              call.tell();
              drawSaver();
            },
          },
          h('span', h('b', 'Voice only'), h('small', 'No cameras come in. Saves data.')),
          h('i'),
        ),
      ),
    left = () => (used.textContent = `This call has used ${C.used < 10 ? C.used.toFixed(1) : Math.round(C.used)} MB so far.`);
  drawSaver();
  left();
  const iv = setInterval(left, 3000),
    w = sheet(
      'More',
      h(
        'div.stack.deeds',
        saver,
        K.canShare() &&
          mayTalk(C.me) &&
          (C.s ? act('Stop showing my screen', 'screen', () => C.unshare()) : act('Show my screen', 'screen', () => C.share().catch(fail))),
        C.cam && K.isPhone() && act('Use the other camera', 'flip', () => C.flip().catch(fail)),
        lead && act(rules().mt ? 'Change the meeting link' : 'Use Zoom or Google Meet', 'link', linkSheet),
        lead && act('End the call for everyone', 'hang', K.end),
        pick,
        used,
      ),
      { onclose: () => clearInterval(iv) },
    );
  if (!K.canSpeak()) return;
  Promise.all(['audioinput', 'audiooutput', 'videoinput'].map(devices)).then(([a, o, v]) => {
    const list = (label, l, k, f) =>
      l.length > 1 &&
      h(
        'label.pick',
        h('span', label),
        h(
          'select',
          {
            onchange: e => {
              S.set[k] = e.target.value;
              save();
              f();
            },
          },
          l.map(d => h('option', { value: d.deviceId, selected: d.deviceId === S.set[k] }, d.label.slice(0, 60))),
        ),
      );
    put(
      pick,
      list('Microphone', a, 'micId', () => C.renew('audio').catch(fail)),
      'setSinkId' in HTMLMediaElement.prototype && list('Speaker', o, 'outId', () => C.unlock()),
      !K.isPhone() && list('Camera', v, 'camId', () => C.renew('video').catch(fail)),
    );
  });
}

/* ---------- the bar ---------- */
const tool = onclick => {
  const i = h('span.ci'),
    t = h('small'),
    b = h('button.cb', { type: 'button', onclick }, i, t);
  let key = '';
  b.set = (pic, label, { cls = '', aria = label, n = 0 } = {}) => {
    const k = JSON.stringify([typeof pic === 'string' ? pic : pic.k, label, cls, aria, n]);
    if (k === key) return;
    key = k;
    put(i, typeof pic === 'string' ? icon(pic, 25) : pic.el(), n > 0 && h('b.n', { 'data-n': n }));
    t.textContent = label;
    b.className = 'cb ' + cls;
    b.setAttribute('aria-label', aria);
  };
  return b;
};
export const toggleMic = () => {
  const C = call.now;
  if (!C) return;
  if (!C.mic && !mayTalk(C.me)) return toast(`Only ${boss()} speaks for now. Raise your hand to ask for the floor.`);
  C.setMic(!C.mic).catch(fail);
};
/* a lecture: nobody else can be heard until this is switched off again */
const alone = () => {
  const q = !rules().q;
  K.only(q);
  toast(q ? 'Only you can speak now' : 'Everyone may speak again');
};
const hand = () => {
  const up = !net.room.p.hand;
  net.room.set({ hand: up ? Date.now() : null });
  if (up) toast('Your hand is up');
};
async function hangUp() {
  const C = call.now;
  if (!C) return;
  if (!net.room.isHost || inCall().length < 2) return net.room.isHost ? K.end() : (K.leave(), toast('You left the call'));
  const w = sheet(
    'Leave the call?',
    h(
      'div.stack.deeds',
      btn(
        'End it for everyone',
        () => {
          w.close();
          K.end();
        },
        { kind: 'red', icon: 'hang' },
      ),
      btn(
        'Leave, and let them go on',
        () => {
          w.close();
          K.leave();
        },
        { icon: 'out' },
      ),
      btn('Stay', () => w.close(), { kind: 'quiet' }),
    ),
  );
}
const bar = h('section.callbar', { hidden: true, 'aria-label': 'Call' }),
  row = h('div.cr'),
  note = h('div.cn', { role: 'status' }),
  B = {
    who: tool(people),
    mic: tool(toggleMic),
    cam: tool(() => call.now?.setCam(!call.now.cam).catch(fail)),
    hand: tool(() => (net.room.isHost ? alone() : hand())),
    more: tool(more),
    off: tool(hangUp),
  };
let shut = 0, // the invitation that was closed
  mode = '',
  told = '',
  asked = 0,
  gone = 0, // without a connection since
  came = null, // who was in the call when I last looked
  hands = null;
function draw() {
  const R = net.room,
    C = call.now,
    s = rules(),
    ok = !!R && !K.hindrance(),
    m = !ok ? '' : C ? 'in' : s.on && shut !== s.on ? 'ask' : '';
  if (m !== mode) {
    mode = m;
    bar.hidden = !m;
    root.classList.toggle('in-call', !!m);
    row.className = 'cr ' + m;
    row.replaceChildren(...(m === 'in' ? Object.values(B) : []));
    told = '';
    hands = came = null;
  }
  if (!m) return;
  const l = inCall();
  if (m === 'ask') {
    const k = JSON.stringify([l.map(p => [p.id, p.p.n, p.p.a]), R.host?.p.n]);
    if (k === told) return;
    told = k;
    put(
      row,
      h(
        'span.faces',
        l.slice(0, 3).map(p => face(p.p, 34)),
      ),
      h(
        'span.ct',
        h('b', l.length ? `${name(l[0])}${l.length > 1 ? ` and ${l.length - 1} more` : ''}` : 'Live call'),
        h('small', l.length > 1 ? 'are in the call' : l.length ? 'is in the call' : `opened by ${boss()}`),
      ),
      btn('Join', joinSheet, { kind: 'red', icon: 'call' }),
      h('button.icon', { type: 'button', 'aria-label': 'Not now', onclick: () => ((shut = rules().on), draw()) }, icon('close', 20)),
    );
    put(note);
    return;
  }
  const free = mayTalk(C.me),
    talk = l.find(p => !p.me && p.p.tk && p.p.cl.a && mayTalk(p)) || (C.mic && C.R.p.tk ? C.me : null),
    up = l.filter(p => p.p.hand && !p.me),
    f = talk || (isHost(C.me) ? C.me : R.host) || C.me;
  B.who.set(
    { k: [f?.id, f?.p.a, !!talk].join(), el: () => h('span.pf' + (talk ? '.talk' : ''), face(f?.p, 30)) },
    talk ? name(talk) : `${l.length} here`,
    {
      aria: `${talk ? `${name(talk)} speaks. ` : ''}${l.length} here: people in the call${up.length ? `, ${up.length} with a raised hand` : ''}`,
      n: R.isHost ? up.length : 0,
    },
  );
  B.mic.set(C.mic ? 'mic' : 'micoff', C.mic ? 'Mute' : free ? 'Unmute' : 'Muted', {
    cls: C.mic ? 'on' : free ? '' : 'dim',
    aria: C.mic ? 'Mute my microphone' : free ? 'Unmute my microphone' : `Muted: only ${boss()} speaks`,
  });
  B.cam.set(C.cam ? 'cam' : 'camoff', 'Camera', { cls: C.cam ? 'on' : '', aria: C.cam ? 'Camera: switch it off' : 'Camera: switch it on' });
  if (R.isHost)
    B.hand.set('cap', 'Only me', { cls: s.q ? 'up' : '', aria: s.q ? 'Only me: let everyone speak again' : 'Only me: nobody else can speak' });
  else B.hand.set('hand', 'Hand', { cls: R.p.hand ? 'up' : '', aria: R.p.hand ? 'Hand: take it down' : 'Hand: raise it' });
  B.more.set('more', 'More');
  B.off.set('hang', 'Leave', { cls: 'end', aria: 'Leave the call' });
  /* one line above the bar when something needs attention */
  if (!C.away) gone = 0;
  else gone ||= Date.now();
  const elsewhere = !['class', 'g', 'c'].includes(document.body.dataset.view), // on another page, but not in a game
    lead = R.people.get(s.ctl) || R.host,
    seen = byId(C.screen()?.c),
    shown = !elsewhere ? '' : lead && !lead.me && /^[wp]/.test(lead.p.bd?.i) ? name(lead) : seen && !seen.me ? name(seen) : '';
  const n = C.silent
    ? 'silent'
    : gone && Date.now() - gone > 14000
      ? 'long'
      : C.away
        ? 'away'
        : C.weak
          ? 'weak'
          : C.s && elsewhere
            ? 'screen'
            : shown && '>' + shown;
  if (n !== told) {
    told = n;
    put(
      note,
      n === 'silent' && btn('Tap to hear the call', () => C.unlock(), { icon: 'sound' }),
      n === 'away' && h('span', 'Connecting to the call…'),
      n === 'long' && h('span', `Still no connection to the call. ${R.isHost ? 'Check your internet.' : `Ask ${boss()} to reload the page.`}`),
      n === 'weak' && [
        h('span', S.set.callSaver ? 'Your connection is weak just now' : 'Your connection is weak. Without pictures the voice comes through better.'),
        !S.set.callSaver &&
          btn('Voice only', () => {
            S.set.callSaver = true;
            save();
            C.wish();
            C.weak = false;
            call.tell();
          }),
      ],
      n === 'screen' && [h('span', 'You are showing your screen'), btn('Stop', () => C.unshare())],
      n[0] === '>' && [h('span', `${shown} is showing something`), btn('Look', () => (location.hash = '#class'))],
    );
  }
  /* somebody has come in */
  const here = l.filter(p => !p.me).map(p => p.p.cl.c);
  if (came && here.some(c => !came.has(c))) snd.tick();
  came = new Set(here);
  /* the host gives me the floor */
  if (C.asked && C.asked !== asked) {
    asked = C.asked;
    if (C.mic) toast(`${R.host?.p.n || 'The host'} asks you to speak`);
    else floorSheet(C);
  }
  /* a hand goes up while the host is on another page */
  if (R.isHost) {
    const ids = new Set(up.map(p => p.id));
    if (hands)
      for (const p of up)
        if (!hands.has(p.id)) {
          toast(`${name(p)} raised a hand`);
          snd.tick();
        }
    hands = ids;
  }
}
function floorSheet(C) {
  const w = sheet(
    `${C.R.host?.p.n || 'The host'} asks you to speak`,
    h(
      'div.stack.deeds',
      h('p', 'Everyone in the call will hear you.'),
      btn(
        'Switch my microphone on',
        () => {
          w.close();
          if (C.R.p.hand) C.R.set({ hand: null });
          C.setMic(true).catch(fail);
        },
        { kind: 'red', icon: 'mic' },
      ),
      btn('Not now', () => w.close(), { kind: 'quiet' }),
    ),
  );
}
/* the microphone button in a game, where the bar has no room */
export function gameMic() {
  const b = h('button.icon', { type: 'button', hidden: true, onclick: toggleMic });
  let k = '';
  const d = () => {
    const C = call.now,
      n = C ? (C.mic ? 'mic' : 'micoff') : '';
    if (n === k) return;
    k = n;
    b.hidden = !n;
    b.setAttribute('aria-label', C?.mic ? 'Switch the microphone off' : 'Switch the microphone on');
    b.setAttribute('aria-pressed', !!C?.mic);
    put(b, n && icon(n));
  };
  const off = call.onChange(d);
  d();
  return { node: b, kill: off };
}
bar.append(note, row);
document.body.append(bar);
let un = null;
const watch = R => {
  un?.();
  un = R?.onPeople(draw) || null;
  draw();
};
net.onChange(watch);
call.onChange(draw);
addEventListener('hashchange', () => setTimeout(draw, 60));
watch(net.room);

// The live classroom. Everything shared travels as small pieces of state, so late arrivals see the lesson as it is now.
import { h, put, icon, btn, chip, face, toast, sheet, ask, S as T, shuffle, pickOne } from '../ui.js';
import { S, save } from '../store.js';
import { net, openRoom, newCode, cleanCode, onClaude, caps, uid, myName, wakeServer } from '../net.js';
import { stage, noThree } from '../stage.js';
import { partName, partInfo } from '../models.js';
import { LAYERS, PACKS, atlas } from '../explorer.js';
import { GAMES } from '../games/index.js';
import { quizPool, loadAll } from '../content.js';
import { readTogether } from '../together.js';
import { ownSheet } from '../own.js';
import { classes, roomTable } from '../league.js';
import { callCard, callStrip, callView, person } from '../callui.js';
import { boardView } from '../board.js';
import { isPhone } from '../call.js';
import * as snd from '../sound.js';
/* a link to this room, for WhatsApp or anywhere else */
const invite = async R => {
  const url = `${location.href.split('#')[0]}#r-${R.code}`,
    cn = R.host?.p.s?.cn,
    text = `Join my class${cn ? ` “${cn}”` : ''} on PhysioQuest. Open the link, write your name and tap Join. Room code: ${R.code}`;
  if (navigator.share && isPhone())
    try {
      return await navigator.share({ title: 'PhysioQuest class', text, url });
    } catch (e) {
      if (e?.name === 'AbortError') return; // changed their mind
    }
  navigator.clipboard?.writeText(`${text}\n${url}`).then(
    () => toast('Invitation copied. Paste it to your class.'),
    () => toast('Code: ' + R.code),
  );
};
export function roomPanel({ compact, code: asked } = {}) {
  if (!net.room) wakeServer(); // it may be asleep, and somebody is about to open a room or to join one
  const box = h('div.box', { style: { background: 'var(--drape2)', color: 'var(--bone)' } });
  let role = S.role || 'student',
    busy = false,
    off;
  const draw = () => {
    const R = net.room;
    off?.();
    if (R) {
      const ppl = h('div.row', { style: { gap: '8px' } }),
        n = h('p.muted');
      box.replaceChildren(
        h(
          'div.row',
          { style: { 'justify-content': 'space-between' } },
          h('div', h('p.muted', 'Room code'), h('b.num', { style: { font: '600 40px/1 var(--mono)', 'letter-spacing': '.08em' } }, R.code)),
          btn(
            'Copy',
            () => {
              navigator.clipboard?.writeText(R.code).then(
                () => toast('Code copied'),
                () => toast('Code: ' + R.code),
              );
            },
            { icon: 'copy' },
          ),
        ),
        n,
        ppl,
        h(
          'div.row',
          !compact && h('a.btn.red', { href: '#play' }, 'Choose a game'),
          h('a.btn', { href: '#ranks' }, icon('trophy', 20), 'Leaderboard'),
          btn('Leave the room', () => R.leave(), { kind: 'quiet' }),
        ),
      );
      let was = '';
      off = R.onPeople(l => {
        const k = JSON.stringify(l.map(p => [p.id, p.p.n, p.p.a]));
        if (k === was) return;
        was = k;
        n.textContent = l.length === 1 ? 'Only you so far. Give the code to your friends.' : `${l.length} here`;
        ppl.replaceChildren(
          ...l
            .slice(0, 24)
            .map(p =>
              h(
                'span',
                { style: { display: 'inline-flex', 'align-items': 'center', gap: '6px', 'font-weight': 600, 'font-size': '15px' } },
                face(p.p, 30),
                (p.p.n || 'Guest') + (p.me ? ' (you)' : ''),
              ),
            ),
        );
      });
      return;
    }
    const name = h('input', {
        type: 'text',
        id: 'room-name',
        maxlength: 24,
        autocomplete: 'nickname',
        'aria-label': 'Your name',
        placeholder: 'Your name',
        value: S.name || '',
      }),
      code = h('input', {
        type: 'text',
        id: 'room-code',
        maxlength: 6,
        autocapitalize: 'characters',
        autocomplete: 'off',
        'aria-label': 'Room code',
        placeholder: 'Code',
        value: asked || '',
        style: { font: '600 21px/1 var(--mono)', 'text-transform': 'uppercase' },
      }),
      msg = h('p', { role: 'alert', style: { color: 'var(--fat)' } });
    const go = async (create, old) => {
      if (busy) return;
      if (!name.value.trim()) {
        msg.textContent = 'Write your name first, so others know who you are.';
        name.focus();
        return;
      }
      if (!create && !old && cleanCode(code.value).length < 3) {
        msg.textContent = 'Type the code your tutor or friend gave you.';
        code.focus();
        return;
      }
      if (S.name !== name.value.trim()) {
        S.name = name.value.trim();
        S.nick = true;
      }
      S.role = role;
      save();
      busy = true;
      msg.textContent = 'Connecting…';
      try {
        await openRoom(old || (create ? newCode() : code.value), { create, role, again: !!old, say: t => (msg.textContent = t) });
        snd.good();
      } catch (e) {
        msg.textContent = e.message || 'Could not connect. Try again.';
      }
      busy = false;
    };
    const roles = h('div.row', { role: 'group', 'aria-label': 'I am a' }),
      pr = () =>
        roles.replaceChildren(
          chip(
            'I’m learning',
            role === 'student',
            () => {
              role = 'student';
              pr();
            },
            'learn',
          ),
          chip(
            'I’m teaching',
            role === 'tutor',
            () => {
              role = 'tutor';
              pr();
            },
            'cap',
          ),
        );
    pr();
    code.onkeydown = e => e.key === 'Enter' && go(false);
    box.replaceChildren(
      name,
      roles,
      ...(asked ? [h('p', h('b', `You are invited to room ${asked}.`), ' Write your name and tap Join.')] : []),
      h(
        'div.say',
        code,
        btn('Join', () => go(false), { kind: asked ? 'red' : '' }),
      ),
      btn('Open a new room', () => go(true), { kind: asked ? 'quiet' : 'red', icon: 'plus' }),
      msg,
      ...(onClaude ? [] : classes().slice(0, 3)).map(c =>
        btn(`${c.mine ? 'Open' : 'Join'} ${c.n || 'class ' + c.code} again`, () => go(!!c.mine, c.code), {
          kind: 'quiet',
          icon: c.mine ? 'reset' : 'class',
        }),
      ),
    );
  };
  roomPanel.off?.(); // there is only one on the screen at a time: the one before is no longer kept up to date
  const un = net.onChange(draw);
  roomPanel.off = () => {
    un();
    off?.();
  };
  draw();
  return box;
}
const SHOW = [
  ['heart-open', 'Heart, opened', {}],
  ['heart', 'Heart', {}],
  ['lungs', 'Lungs', {}],
  ['brain', 'Brain', { hide: ['white_matter'] }],
  ['kidney', 'Kidney', {}],
  ['nephron', 'Nephron', {}],
  ['neuron', 'Neuron', {}],
  ['synapse', 'Synapse', {}],
  ['membrane', 'Membrane', {}],
  ['sarcomere', 'Sarcomere', {}],
  ['muscle', 'Muscle', {}],
  ['gut', 'Gut', {}],
  ['villus', 'Villi', {}],
  ['alveolus', 'Alveoli', {}],
  ['vessel', 'Artery', {}],
  ['cell', 'Cell', {}],
  ['eye', 'Eye', {}],
  ['ear', 'Ear', {}],
  ['skinblock', 'Skin', { live: { heat: 1 } }],
  ['pituitary', 'Pituitary', {}],
  ['repro', 'Uterus', {}],
  ['ovum', 'Egg and sperm', {}],
  ['body', 'Whole body', LAYERS.Everything],
  ['body-Organs', 'Organs', LAYERS.Organs],
  ['body-Skeleton', 'Skeleton', LAYERS.Skeleton],
  ['body-Muscles', 'Muscles of the body', LAYERS.Muscles],
  ['body-Blood', 'Blood vessels', LAYERS.Blood],
  ['body-Nerves', 'Nerves', LAYERS.Nerves],
];
const real = m => (String(m).startsWith('body') ? 'body' : m), // the body comes in several layers
  piece = f => {
    const [, part, i] = String(f || '').match(/^(\w+)#(\d{1,4})$/) || []; // a named piece: the part, and its number
    return part ? { part, i: +i } : null;
  };
const MOD = {
  'heart-open': 'heart',
  heart: 'heart',
  lungs: 'lungs',
  alveolus: 'lungs',
  brain: 'brain',
  kidney: 'kidney',
  nephron: 'kidney',
  neuron: 'nerve',
  synapse: 'nerve',
  membrane: 'cells',
  cell: 'cells',
  sarcomere: 'muscle',
  muscle: 'muscle',
  gut: 'gut',
  villus: 'gut',
  vessel: 'vessels',
  eye: 'senses',
  ear: 'senses',
  skinblock: 'whole',
  pituitary: 'hormones',
  repro: 'life',
  ovum: 'life',
  body: 'whole',
};
export async function view(r) {
  if (r?.code && net.room && net.room.code !== r.code) toast(`You are in room ${net.room.code}. Leave it first to join ${r.code}.`);
  const box = h('div');
  let kill = null;
  let had = false;
  const draw = () => {
    kill?.();
    kill = null;
    if (!!net.room !== had) {
      had = !!net.room;
      scrollTo(0, 0);
    }
    if (net.room && location.hash.startsWith('#r-')) history.replaceState(null, '', '#class'); // the invitation is used up
    const v = net.room ? live(net.room) : lobby(r?.code);
    kill = v.kill;
    box.replaceChildren(v.node);
  };
  const un = net.onChange(draw);
  return {
    title: 'Class',
    node: box,
    mounted: draw,
    cleanup() {
      un();
      kill?.();
    },
  };
}
function lobby(code) {
  const qa = h('section.band.paper'),
    life = {};
  board(qa, life);
  const what = h(
      'div.stack',
      h(code ? 'h2' : 'h1', 'One heart, turned by one hand, seen by all'),
      h(
        'p',
        { style: { 'font-size': '19px' } },
        'A tutor opens a room and holds the model. Everyone who joins sees the same view, live: the same turn, the same highlighted valve.',
      ),
      h(
        'ul.ticks',
        [
          onClaude ? 'Raise a hand and be handed the controls' : 'Talk and see each other: voice, camera and screen',
          !onClaude && 'Raise a hand to speak, or to be handed the model',
          'Tell the tutor quietly: got it, slow down, or lost',
          'Instant polls and questions from all 14 systems',
          'Read a lesson together, line by line',
          'Start any game for the whole room',
          onClaude ? 'A board: point, draw over the model, write' : 'A board: point, draw over the model, write, show your slides',
          'Chat and shared notes',
        ]
          .filter(Boolean)
          .map(x => h('li', icon('check'), h('span', x))),
      ),
    ),
    into = h(
      'div.stack',
      code && h('h1', 'Join the class'),
      roomPanel({ code }),
      onClaude &&
        h(
          'p.muted',
          'To let others in, invite them to this page from Share, and ask them to sign in. With only a public link, people can learn and play alone but cannot join live rooms.',
        ),
      onClaude && h('claude-share', { style: { '--claude-color': '#f6f4ec', '--claude-background': '#0a5a56' } }),
    );
  const node = h(
    'div',
    h(
      'section.pad.stack',
      { style: { gap: '22px' } },
      h('div.duo', { style: { 'align-items': 'start', gap: '26px' } }, code ? [into, what] : [what, into]), // who was invited joins first
    ),
    qa,
  );
  return {
    node,
    kill() {
      life.gone = true;
      life.off?.();
    },
  };
}
function live(R) {
  let tab = '3d',
    free = false,
    lastCam = '',
    ctlOff = null,
    applied = '',
    flat = null, // the picture that stands in where the browser has no 3D
    gone = false;
  const still = h('img.still', { alt: '', style: { opacity: 0 } }), // what they see until the model has arrived: a megabyte or more
    load = h('div.load', { style: { opacity: 0 } }, h('i'));
  const uns = [];
  const host = () => R.host,
    amHost = () => R.isHost,
    s = () => host()?.p.s || {},
    setS = o => R.set({ s: { ...s(), m: '3d', ...o } }),
    ctlId = () => {
      const c = s().ctl;
      return c && R.people.has(c) ? c : host()?.id;
    },
    amCtl = () => ctlId() === R.id;
  const st = h('div.stage'),
    bar = h('div', {
      style: {
        position: 'absolute',
        left: '10px',
        top: '10px',
        'z-index': 5,
        display: 'flex',
        gap: '8px',
        'flex-wrap': 'wrap',
        'max-width': 'calc(100% - 20px)',
      },
    }),
    models = h('div.scroll'),
    people = h('div.row', { style: { gap: '10px 16px' } }),
    pulse = h('div'),
    polls = h('div.stack'),
    chat = h('div.talk', { 'aria-live': 'polite', style: { 'max-height': '320px', 'overflow-y': 'auto' } }),
    note = h('div'),
    games = h('div.scroll'),
    ranks = h('div.stack', { style: { gap: '12px' } }),
    door = h('div.row'),
    reading = h('div.stack', { style: { gap: '12px' } }),
    head = h('div.row', { style: { 'justify-content': 'space-between' } });
  const say = h('input', { type: 'text', id: 'chat-text', maxlength: 240, 'aria-label': 'Message', placeholder: 'Say something to the room' }),
    sendMsg = () => {
      const t = say.value.trim();
      if (!t) return;
      say.value = '';
      const m = [...(R.p.msg || []), { i: Date.now().toString(36) + R.id.slice(0, 3), t: Date.now(), x: t }].slice(-4);
      R.set({ msg: m });
    };
  say.onkeydown = e => {
    if (e.key === 'Enter') sendMsg();
  };
  if (R.p.host && !R.p.s) R.set({ s: { m: '3d', model: 'heart-open', foc: null } });
  /* the shared model */
  const pickModel = m => {
      if (amHost()) setS({ model: m, foc: null });
    },
    applyModel = async () => {
      const x = s(),
        m = SHOW.some(q => q[0] === x.model) ? x.model : 'heart-open',
        key = m + '|' + (x.foc || '');
      const art = `plates/${{ skinblock: 'skin', body: 'organs' }[real(m)] || m}.webp`;
      if (flat) flat.src = art;
      if (key === applied || !st.isConnected || stage.host !== st) return;
      const was = applied.split('|')[0],
        cover = () => {
          if (applied !== key || gone) return;
          still.src = art;
          still.style.opacity = /^body-(?!Organs)/.test(m) ? 0 : 1; // there is no picture of the bones or the muscles alone
          load.style.opacity = 1;
        };
      applied = key;
      load.firstChild.style.width = 0;
      const late = real(was) === real(m) ? 0 : was ? setTimeout(cover, 300) : cover(); // most models that were here before are back at once
      const def = SHOW.find(q => q[0] === m)?.[2] || {};
      try {
        const p = piece(x.foc),
          lit = p ? { piece: p, focus: [], dim: false, near: 0.7 } : { focus: x.foc ? [x.foc] : [], labels: x.foc ? [x.foc] : [] },
          same = real(was) === real(m);
        await stage.show(
          real(m),
          { ...def, ...lit, view: same ? null : 'home', still: same && !amCtl() },
          q => (load.firstChild.style.width = q * 100 + '%'),
        );
        for (const k of PACKS[m.slice(5)] || []) stage.pack(k).catch(() => {});
        if (same && x.foc && !p && amCtl()) stage.look(null, [x.foc]);
      } catch {}
      clearTimeout(late);
      if (applied === key) still.style.opacity = load.style.opacity = 0;
      info();
    };
  const infoBox = h('div');
  const info = () => {
    const x = s(),
      q = piece(x.foc),
      label = q && stage.model?.parts.get(q.part)?.names?.[q.i],
      p = x.foc && !q && partInfo(x.foc, real(x.model));
    if (same('info', [x.foc, x.model, amCtl(), label])) return;
    if (label)
      atlas()
        .then(a => {
          if (s().foc !== x.foc) return;
          const d = a.describe(q.part, label);
          infoBox.replaceChildren(h('div', h('h3', d.title), h('p', { style: { 'font-size': '16.5px' } }, d.text)));
        })
        .catch(() => {});
    infoBox.replaceChildren(
      p
        ? h('div', h('h3', p[0]), h('p', { style: { 'font-size': '16.5px' } }, p[1]))
        : h(
            'p.muted',
            amCtl()
              ? flat
                ? 'You choose the model for everyone. Turning it and lighting up parts needs a browser with 3D.'
                : 'You hold the model. Turn it, and tap a part to light it up for everyone.'
              : 'Watch the model. The person in control can light up parts.',
          ),
    );
  };
  const onPick = (n, q) => {
    if (!n) {
      if (amCtl()) amHost() ? setS({ foc: null }) : R.set({ pf: { m: s().model, f: null, t: Date.now() } });
      return;
    }
    const b = n.replace(/_[lr]$/, ''),
      nm = q?.i >= 0 ? `${q.part}#${q.i}` : partInfo(b, real(s().model)) ? b : n;
    if (amCtl()) {
      if (amHost()) setS({ foc: nm });
      else R.set({ pf: { m: s().model, f: nm, t: Date.now() } });
      snd.tick();
    } else toast(q?.label || partName(n, real(s().model)));
  };
  const camLoop = setInterval(() => {
    if (gone || stage.host !== st || !stage.model) return;
    if (amCtl()) {
      const c = stage.camState(),
        k = c.join();
      if (k !== lastCam) {
        lastCam = k;
        R.set({ v: c });
        draws.board.turned();
      }
    } else if (!free) {
      const c = R.people.get(ctlId())?.p.v;
      if (Array.isArray(c) && c.length === 6 && c.every(isFinite)) {
        const k = c.join();
        if (k !== lastCam) {
          lastCam = k;
          stage.setCam(c);
        }
      }
    }
  }, 110);
  const memo = {},
    same = (k, v) => {
      v = JSON.stringify(v);
      if (memo[k] === v) return true;
      memo[k] = v;
      return false;
    };
  const bars = () => {
    const c = R.people.get(ctlId());
    if (same('bar', [amCtl(), amHost(), c?.p.n, free])) return;
    bar.replaceChildren(
      ...[
        h(
          'span',
          { style: { background: '#022c2cc9', 'border-radius': '99px', padding: '8px 14px', font: '600 15px/1.2 var(--text)' } },
          amCtl() ? 'You are in control' : `${c?.p.n || 'Tutor'} is in control`,
        ),
        !amCtl() &&
          chip(free ? 'Follow again' : 'Look around', free, () => {
            free = !free;
            lastCam = '';
            bars();
            draws.draw();
          }),
        !amHost() && amCtl() && chip('Give back', false, () => R.set({ rel: Date.now() })),
      ].filter(Boolean),
    );
  };
  const FE = { ok: ['Got it', '#5fd694'], slow: ['Slow down', '#ffc94a'], lost: ['I’m lost', '#ff7a62'] };
  const act = h('div.scroll');
  const acts = () => {
    const me = R.p;
    if (same('act', [amHost(), !!me.hand, me.f])) return;
    act.replaceChildren(
      ...[
        !amHost() &&
          chip(
            me.hand ? 'Lower my hand' : 'Raise my hand',
            !!me.hand,
            () => {
              R.set({ hand: me.hand ? null : Date.now() });
              acts();
            },
            'hand',
          ),
        ...Object.entries(FE).map(
          ([k, [l]]) =>
            !amHost() &&
            chip(l, me.f === k, () => {
              R.set({ f: me.f === k ? null : k });
              acts();
            }),
        ),
      ].filter(Boolean),
    );
  };
  const drawPeople = l => {
    if (same('ppl', [host()?.id, ctlId(), s().ctl, amHost(), l.map(p => [p.id, p.p.n, p.p.a, !!p.p.hand, p.p.f])])) return;
    people.replaceChildren(
      ...l.map(p => {
        const w = h(
          'span',
          { style: { display: 'inline-flex', 'align-items': 'center', gap: '7px', 'font-weight': 600, 'font-size': '15.5px' } },
          face(p.p, 32),
          h('span', (p.p.n || 'Guest') + (p.me ? ' (you)' : '')),
          p.id === host()?.id && icon('cap', 19),
          p.id === ctlId() && icon('pin', 19),
          p.p.hand && h('b', { style: { color: 'var(--fat)', display: 'inline-flex' }, title: 'Hand raised' }, icon('hand', 21)),
          p.p.f &&
            FE[p.p.f] &&
            h('i', { title: FE[p.p.f][0], style: { width: '11px', height: '11px', 'border-radius': '50%', background: FE[p.p.f][1] } }),
        );
        if (!amHost() || p.me) return w;
        return h(
          'span.row',
          { style: { gap: '6px' } },
          h('button.bare', { type: 'button', 'aria-label': `${p.p.n || 'Guest'}: what you can do`, onclick: () => person(p) }, w),
          s().ctl === p.id
            ? chip('Take back', true, () => setS({ ctl: null }))
            : p.p.hand
              ? chip('Hand over the model', false, () => {
                  setS({ ctl: p.id });
                })
              : null,
        );
      }),
    );
    const g = l.filter(p => p.id !== host()?.id),
      n = k => g.filter(p => p.p.f === k).length,
      tot = n('ok') + n('slow') + n('lost');
    pulse.replaceChildren(
      amHost() && tot > 0
        ? h(
            'div.stack',
            { style: { gap: '6px' } },
            h('b', 'Class pulse'),
            h(
              'div',
              { style: { display: 'flex', height: '16px', 'border-radius': '99px', overflow: 'hidden', background: '#ffffff22' } },
              Object.keys(FE).map(k => h('i', { style: { width: (n(k) / tot) * 100 + '%', background: FE[k][1], transition: 'width .4s' } })),
            ),
            h('p.muted', `${n('ok')} got it, ${n('slow')} want it slower, ${n('lost')} lost`),
          )
        : '',
    );
  };
  /* polls and questions */
  let pkey = '';
  const drawPoll = l => {
    const q = s().poll,
      mine = R.p.vt,
      k = JSON.stringify([q, mine, l.map(p => p.p.vt), amHost()]);
    if (k === pkey) return;
    pkey = k;
    if (!q) {
      polls.replaceChildren(
        amHost()
          ? h(
              'div.row',
              btn('Ask a question from the bank', bank, { icon: 'bulb' }),
              btn('Ask one of my own', ask1, { icon: 'pen' }),
              btn('Make a quick poll', quick, { icon: 'plus' }),
            )
          : h('p.muted', 'No question just now.'),
      );
      return;
    }
    const votes = q.o.map((_, i) => l.filter(p => p.p.vt === `${q.i}:${i}`).length),
      tot = votes.reduce((a, b) => a + b, 0),
      done = q.show || amHost(),
      my = typeof mine === 'string' && mine.startsWith(q.i + ':') ? +mine.split(':')[1] : -1;
    put(
      polls,
      h('h3', { style: { 'font-size': '22px' } }, T(q.q)),
      h(
        'div.opts',
        q.o.map((o, i) =>
          h(
            'button.opt',
            {
              type: 'button',
              disabled: my >= 0 || q.show || amHost(),
              style: {
                background: q.show && q.r === i ? '#0b7a50' : 'var(--drape2)',
                color: '#fff',
                position: 'relative',
                overflow: 'hidden',
                outline: my === i ? '3px solid var(--bone)' : '',
              },
              onclick: () => {
                R.set({ vt: `${q.i}:${i}` });
                snd.tick();
              },
            },
            done &&
              h('i', {
                style: {
                  position: 'absolute',
                  inset: 0,
                  right: 'auto',
                  width: (tot ? (votes[i] / tot) * 100 : 0) + '%',
                  height: '100%',
                  'border-radius': 0,
                  background: '#ffffff2b',
                  'box-shadow': 'none',
                  opacity: 1,
                  transition: 'width .4s',
                },
              }),
            h('span', { style: { position: 'relative', flex: 1 } }, T(o)),
            done && h('b', { style: { position: 'relative' } }, votes[i]),
          ),
        ),
      ),
      q.show && q.w && T(q.w, 'p'),
      h('p.muted', `${tot} answered`),
      amHost() &&
        h(
          'div.row',
          !q.show && btn(q.r >= 0 ? 'Show the answer' : 'Close the poll', () => setS({ poll: { ...q, show: 1 } }), { kind: 'red' }),
          btn('Clear', () => setS({ poll: null }), { kind: 'quiet' }),
        ),
    );
  };
  const bank = async () => {
      const pool = await quizPool([MOD[real(s().model)] || 'heart']).catch(() => []);
      if (!pool.length) return toast('The questions did not load. Check your connection, then try again.');
      const q = pickOne(pool),
        o = shuffle(q.opts);
      setS({
        poll: { i: Date.now().toString(36), q: q.q.slice(0, 220), o: o.map(x => x.slice(0, 110)), r: o.indexOf(q.right), w: q.why.slice(0, 260) },
      });
    },
    /* a question the tutor wrote before the lesson */
    ask1 = () => {
      if (!S.own?.length) return ownSheet(() => S.own?.length && ask1());
      const w = sheet(
        'My own questions',
        h(
          'div.stack',
          S.own.map(x =>
            h(
              'button.opt',
              {
                type: 'button',
                onclick: () => {
                  const o = shuffle(x.opts);
                  w.close();
                  setS({ poll: { i: Date.now().toString(36), q: x.q, o, r: o.indexOf(x.right), w: x.why } });
                },
              },
              h('span', x.q),
            ),
          ),
          btn('Write or change them', () => (w.close(), ownSheet(() => S.own?.length && ask1())), { kind: 'quiet', icon: 'pen' }),
        ),
      );
    },
    quick = () => {
      const q = h('input', { type: 'text', id: 'poll-q', maxlength: 160, placeholder: 'Your question', 'aria-label': 'Your question' }),
        os = [0, 1, 2, 3].map(i =>
          h('input', {
            type: 'text',
            id: 'poll-o' + i,
            maxlength: 70,
            placeholder: `Answer ${i + 1}${i > 1 ? ' (optional)' : ''}`,
            'aria-label': `Answer ${i + 1}`,
          }),
        );
      const w = sheet(
        'Quick poll',
        h(
          'div.stack',
          q,
          os,
          btn(
            'Send to everyone',
            () => {
              const o = os.map(x => x.value.trim()).filter(Boolean);
              if (!q.value.trim() || o.length < 2) return toast('Write a question and at least two answers');
              setS({ poll: { i: Date.now().toString(36), q: q.value.trim(), o, r: -1 } });
              w.close();
            },
            { kind: 'red', icon: 'send' },
          ),
        ),
      );
    };
  /* chat and the board */
  let ckey = '';
  const drawChat = l => {
    const hid = s().hid || [],
      all = l
        .flatMap(p => (Array.isArray(p.p.msg) ? p.p.msg : []).map(m => ({ ...m, p })))
        .filter(m => m && typeof m.x === 'string' && !hid.includes(m.i));
    for (const m of all)
      if (!log.some(x => x.i === m.i)) {
        log.push({ i: m.i, t: +m.t || 0, x: m.x.slice(0, 240), n: String(m.p.p.n || 'Guest').slice(0, 24), me: m.p.me });
        if (log.length > 1 && !m.p.me && drawChat.on) snd.tick();
      }
    drawChat.on = true;
    const v = log
        .filter(m => !hid.includes(m.i))
        .sort((a, b) => a.t - b.t)
        .slice(-60),
      k = v.map(m => m.i).join();
    if (k === ckey) return;
    ckey = k;
    chat.replaceChildren(
      ...(v.length
        ? v.map(m =>
            h(
              'div.msg' + (m.me ? '.me' : ''),
              { style: m.me ? { background: 'var(--bone)', color: '#052f2f' } : { background: 'var(--drape2)', color: '#fff' } },
              h('small', m.me ? 'You' : m.n),
              m.x,
              amHost() &&
                !m.me &&
                h(
                  'button',
                  {
                    type: 'button',
                    style: {
                      display: 'block',
                      border: 0,
                      background: 'none',
                      padding: '8px 0 0',
                      'text-decoration': 'underline',
                      'font-size': '14px',
                    },
                    onclick: () => setS({ hid: [...hid, m.i].slice(-40) }),
                  },
                  'Hide for everyone',
                ),
            ),
          )
        : [h('p.muted', 'Nothing said yet.')]),
    );
    chat.scrollTop = 1e6;
  };
  let nkey = null;
  const drawNote = () => {
    const n = s().note || '';
    if (amHost()) {
      if (nkey === 'host') return;
      nkey = 'host';
      const a = h('textarea', { id: 'board-text', maxlength: 700, 'aria-label': 'Shared notes', placeholder: 'Write here and everyone sees it' });
      a.value = n;
      let t;
      a.oninput = () => {
        clearTimeout(t);
        t = setTimeout(() => setS({ note: a.value.slice(0, 700) }), 350);
      };
      note.replaceChildren(a);
    } else if (n !== nkey) {
      nkey = n;
      note.replaceChildren(
        h(
          'p',
          {
            style: {
              'white-space': 'pre-wrap',
              background: '#f6f4ec',
              color: '#052f2f',
              'border-radius': '14px',
              padding: '14px',
              'min-height': '60px',
              'max-width': 'none',
            },
          },
          n || 'No notes yet.',
        ),
      );
    }
  };
  /* a closed door: whoever is in may come back, nobody else comes in */
  const drawDoor = () => {
    const shut = Array.isArray(s().lk);
    if (same('door', [amHost(), shut])) return;
    put(
      door,
      amHost()
        ? [
            chip(
              shut ? 'The door is closed' : 'Close the door',
              shut,
              () =>
                setS({
                  lk: shut
                    ? null
                    : R.list()
                        .map(p => p.p.id)
                        .filter(Boolean),
                }),
              shut ? 'check' : 'out',
            ),
            h('span.muted.small', shut ? 'Nobody new can come in. Tap to open it again.' : 'Anyone who has the code can come in.'),
          ]
        : shut && h('span.muted.small', 'The door is closed: nobody new can come in.'),
    );
  };
  /* one lesson, open on every device, and everybody at the same line */
  const drawReading = async () => {
    const now = s().m === 'read' ? s().l : '';
    if (same('reading', [amHost(), now])) return;
    if (!amHost())
      return put(
        reading,
        now
          ? h('div.row', h('a.btn.red', { href: '#l-' + now.replace('/', '-') }, icon('learn', 20), 'Go to the lesson'))
          : h('p.muted', 'The host can open a lesson for everyone here.'),
      );
    const all = await loadAll(),
      pick = h(
        'select',
        { id: 'read-lesson', 'aria-label': 'Lesson' },
        all.map(M =>
          h(
            'optgroup',
            { label: M.title },
            M.lessons.map(L => h('option', { value: L.key, selected: L.key === now || null }, L.title)),
          ),
        ),
      );
    const near = all.find(M => M.id === MOD[real(s().model)]);
    if (!now && near) pick.value = near.lessons[0].key;
    put(
      reading,
      h('p.muted', 'The lesson opens on every device and follows your place on the page. You see how the class answers each question.'),
      h(
        'div.toclaude.flat',
        h(
          'div.row',
          pick,
          btn('Open for everyone', () => readTogether(pick.value), { kind: 'red' }),
        ),
      ),
    );
  };
  let mk = '';
  const drawModels = () => {
    const k = (s().model || '') + amHost();
    if (k === mk) return;
    mk = k;
    models.replaceChildren(...(amHost() ? SHOW.map(([id, n]) => chip(n, id === s().model, () => pickModel(id))) : []));
    games.className = amHost() ? 'scroll' : '';
    games.replaceChildren(
      ...(amHost()
        ? Object.entries(GAMES).map(([id, g]) => h('a.chip', { href: '#g-' + id, style: { 'text-decoration': 'none' } }, icon('play', 18), g.title))
        : [h('p.muted', { style: { padding: '0 0 6px' } }, 'The host can start a game for everyone here.')]),
    );
  };
  const drawHead = l =>
    same('head', [l.length, amHost()]) ||
    head.replaceChildren(
      h(
        'div',
        h('p.muted', `${l.length} in the room`),
        h(
          'button.bare.num',
          {
            type: 'button',
            'aria-label': `Room code ${R.code}. Copy it`,
            style: { font: '600 38px/1 var(--mono)', 'letter-spacing': '.08em' },
            onclick: () =>
              navigator.clipboard?.writeText(R.code).then(
                () => toast('Code copied'),
                () => toast('Code: ' + R.code),
              ),
          },
          R.code,
        ),
      ),
      h(
        'div.row',
        onClaude
          ? btn(
              'Copy code',
              () =>
                navigator.clipboard?.writeText(R.code).then(
                  () => toast('Code copied'),
                  () => toast('Code: ' + R.code),
                ),
              { icon: 'copy' },
            )
          : btn('Invite', () => invite(R), { icon: 'send' }),
        btn(
          'Leave',
          async () => {
            if (
              l.length < 2 ||
              (await ask(
                'Leave the room?',
                amHost() ? 'Someone else will be asked to take over.' : 'You can come back with the same code.',
                'Leave',
                'Stay',
              ))
            )
              R.leave();
          },
          { kind: 'quiet' },
        ),
      ),
    );
  /* points won in this room, and the name of the class */
  const drawRanks = () => {
    const t = roomTable(R).slice(0, 5);
    if (same('ranks', [t, amHost()])) return;
    put(
      ranks,
      t.some(x => x.s)
        ? h(
            'ol.board',
            t.map(x => h('li' + (x.me ? '.me' : ''), h('b', x.s ? x.i : '–'), face(x, 30), h('span', x.me ? 'You' : x.n), h('b', x.s))),
          )
        : h('p.muted', 'Points from every game you play together add up here.'),
      h('div.row', h('a.btn', { href: '#ranks' }, icon('trophy', 20), 'Whole leaderboard')),
    );
  };
  const title = h('input', {
    type: 'text',
    id: 'class-name',
    maxlength: 30,
    placeholder: 'Name this class (optional)',
    'aria-label': 'Name of this class',
    value: s().cn || classes().find(c => c.code === R.code)?.n || '',
    onchange: () => amHost() && setS({ cn: title.value.trim().slice(0, 30) || null }),
  });
  const pin = h('div.pinned', st),
    draws = boardView(R, st, pin, { stage, follow: () => amCtl() || !free }),
    big = callView(st, stage, draws),
    strip = callStrip(big.pick),
    card = callCard();
  uns.push(big.kill, strip.kill, card.kill, draws.kill);
  const log = [];
  const upd = l => {
    if (gone) return;
    if (R.id && amHost() !== upd.h) {
      if (upd.h === false && amHost()) {
        toast('You are hosting now');
        nkey = null;
      }
      upd.h = amHost();
    }
    if (amHost()) {
      const c = R.people.get(s().ctl);
      if (s().ctl && !c) setS({ ctl: null });
      else if (c?.p.rel && c.p.rel !== upd.rel) {
        upd.rel = c.p.rel;
        setS({ ctl: null });
      } else if (c?.p.pf && c.p.pf.t !== upd.pf) {
        upd.pf = c.p.pf.t;
        if (c.p.pf.m === s().model && c.p.pf.f !== s().foc) setS({ foc: c.p.pf.f });
      }
    }
    if (amCtl() && !upd.was) {
      upd.was = 1;
      if (!amHost()) {
        toast('You have the model. Everyone sees what you do.');
        R.set({ hand: null });
        acts();
      }
    } else if (!amCtl()) upd.was = 0;
    drawHead(l);
    bars();
    acts();
    drawPeople(l);
    drawPoll(l);
    drawChat(l);
    drawNote();
    drawModels();
    drawDoor();
    drawReading();
    drawRanks();
    title.hidden = !amHost();
    if (amHost() && title.value.trim() && !s().cn && !upd.cn) {
      upd.cn = 1;
      setS({ cn: title.value.trim() }); // a class that was opened again keeps its name
    }
    applyModel();
    info();
  };
  const sect = (t, ...k) => h('section.stack', { style: { gap: '12px' } }, t && h('h2', t), ...k),
    node = h(
      'div.lab.live-class',
      pin,
      h(
        'div.panel',
        { style: { gap: '26px' } },
        h('h1.sr-only', 'Live class'),
        strip.node,
        head,
        card.node,
        title,
        models,
        infoBox,
        act,
        pulse,
        sect('Who is here', people, door),
        sect('Question time', polls),
        sect('Read a lesson together', reading),
        sect('Notes', note),
        sect('Chat', chat, h('div.say', say, h('button.btn.red', { type: 'button', 'aria-label': 'Send', onclick: sendMsg }, icon('send')))),
        sect('Play as a room', games),
        sect('Points in this room', ranks),
      ),
    );
  st.append(still, bar, load);
  requestAnimationFrame(() => {
    if (gone) return;
    if (!stage.mount(st, { onPick, tagTop: 60 })) {
      load.remove();
      flat = still;
      flat.style.opacity = 1;
      noThree(st);
      delete memo.info;
      info();
    }
    applyModel();
  });
  uns.push(R.onPeople(upd));
  return {
    node,
    kill() {
      gone = true;
      clearInterval(camLoop);
      uns.forEach(f => f());
      stage.unmount(st);
    },
  };
}
/* a lasting question board, where the page has a shared database. It listens for news only as long as it is on the screen */
async function board(root, life) {
  const db = await caps.db;
  if (!db) {
    root.remove();
    return;
  }
  const me = await uid(),
    u = await caps.user,
    boss = await u?.canEdit?.().catch(() => false),
    col = db.collection('questions'),
    sign = () => ({ ...(me ? { by: me } : {}), ...(S.nick || !me ? { n: myName().slice(0, 24) } : {}), a: S.av }); // a chosen nickname is stored; an account name never is
  const list = h('div.stack', h('p.muted', 'Loading questions…')),
    q = h('input', { type: 'text', id: 'qa-text', maxlength: 280, placeholder: 'What do you not understand yet?', 'aria-label': 'Your question' });
  const put = async () => {
    const x = q.value.trim();
    if (!x) return;
    q.value = '';
    try {
      await col.doc(Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).set({ q: x, ...sign(), t: Date.now(), r: [] });
    } catch {
      toast('Only people who can contribute to this page can post here');
      q.value = x;
    }
  };
  q.onkeydown = e => e.key === 'Enter' && put();
  const answer = (x, r) => {
    const t = h('textarea', { id: 'qa-ans', maxlength: 400, 'aria-label': 'Your answer' }),
      w = sheet(
        'Answer',
        h(
          'div.stack',
          h('p', String(x.q || '').slice(0, 280)),
          t,
          btn(
            'Post',
            async () => {
              const v = t.value.trim();
              if (!v) return;
              try {
                await db.doc('questions/' + x.id).update({ r: [...r, { ...sign(), x: v }].slice(-12) });
                w.close();
              } catch {
                toast('Could not post. You may not have permission.');
              }
            },
            { kind: 'red' },
          ),
        ),
      );
  };
  const drop = async x => {
    if (await ask('Remove this question?', 'The question and its answers disappear for everyone.', 'Remove', 'Keep it'))
      db.doc('questions/' + x.id)
        .delete()
        .catch(() => toast('Could not remove it'));
  };
  root.append(
    h(
      'div.stack',
      { style: { 'max-width': '820px' } },
      h('h2', 'Question board'),
      h('p', 'Ask now, get an answer later. Tutors and classmates can reply.'),
      h('div.say', q, btn('Ask', put, { kind: 'red' })),
      list,
    ),
  );
  if (life.gone) return;
  let n = 0;
  const late = setTimeout(
    () => list.replaceChildren(h('p.muted', 'The board cannot be reached right now. It will appear when the connection is back.')),
    10000,
  );
  const stop = col
    .orderBy('t', 'desc')
    .limit(40)
    .onSnapshot(
      async s => {
        clearTimeout(late);
        const k = ++n,
          d = s.docs.map(x => ({ ...x.data(), id: x.id })),
          rs = x => (Array.isArray(x.r) ? x.r : []).filter(a => a && typeof a === 'object'),
          ids = [...new Set(d.flatMap(x => [x.by, ...rs(x).map(a => a.by)]).filter(i => typeof i === 'string'))],
          ps = ids.length && u?.profiles ? await u.profiles(ids).catch(() => ({})) : {};
        if (k !== n) return;
        const who = o => String(o.n || ps[o.by]?.name || 'Someone').slice(0, 24);
        list.replaceChildren(
          ...(d.length
            ? d.map(x => {
                const r = rs(x);
                return h(
                  'div.box',
                  h('div.row', face({ a: +x.a || 0 }, 30), h('b', who(x))),
                  h('p', { style: { 'font-size': '18px' } }, String(x.q || '').slice(0, 280)),
                  r.map(a => h('p', { style: { 'font-size': '16.5px' } }, h('b', who(a) + ': '), String(a.x || '').slice(0, 400))),
                  h(
                    'div.row',
                    btn(r.length ? 'Add to the answer' : 'Answer', () => answer(x, r), { kind: 'quiet' }),
                    (boss || (me && x.by === me)) && btn('Remove', () => drop(x), { kind: 'quiet', icon: 'bin' }),
                  ),
                );
              })
            : [h('p.muted', 'No questions yet. Be the first.')]),
        );
      },
      () => {
        clearTimeout(late);
        root.remove();
      },
    );
  life.off = () => {
    clearTimeout(late);
    stop?.();
  };
}

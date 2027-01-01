// Face-off: two players, one phone flat on the table between them. The same question on both sides; the first right answer takes the point.
import { h, icon, btn, chip, put, shuffle, S as T } from '../ui.js';
import { loadAll } from '../content.js';
import { words } from '../words.js';
import { gain } from '../store.js';
import * as snd from '../sound.js';
const TO = 5; // points that win
let kind = 'Both';
/* short questions from the lessons, and meanings whose word has to be found */
async function deck() {
  const out = [];
  if (kind !== 'Words')
    for (const M of await loadAll())
      for (const q of M.qs)
        if (q.kind === 'choice' && q.opts.length > 2 && q.q.length < 112 && q.opts.every(o => o.length < 46))
          out.push({ q: q.q, right: q.right, opts: q.opts });
  if (kind !== 'Questions') {
    const { list } = await words(),
      says = e => e.d.toLowerCase().includes(e.w.toLowerCase().slice(0, 6)), // the meaning must not give the word away
      few = shuffle(list.filter(e => e.d.length < 120 && !says(e))).slice(0, kind === 'Both' ? out.length : 90);
    for (const e of few) {
      const like = list.filter(x => x !== e && x.sec === e.sec),
        more = shuffle(like.length > 2 ? like : list.filter(x => x !== e)).slice(0, 3);
      out.push({ word: true, q: e.d, right: e.w, opts: [e.w, ...more.map(x => x.w)] });
    }
  }
  return shuffle(out);
}
export function view() {
  const node = h('div.pad.stack', { style: { 'max-width': '640px', gap: '20px' } });
  let off = null;
  const intro = () => {
    off = null;
    put(
      node,
      h('a', { href: '#play' }, 'Back to Play'),
      h('h1', 'Face-off'),
      h(
        'p',
        { style: { 'font-size': '19px' } },
        `Two players, one phone. Put it flat on the table and sit across from each other. The same question appears on both sides. The first right answer takes the point, and ${TO} points win.`,
      ),
      h('p.muted', 'A wrong answer locks your side until the next question, so read before you tap.'),
      h(
        'div.row',
        { role: 'group', 'aria-label': 'What to play with' },
        ['Both', 'Words', 'Questions'].map(k =>
          chip(k === 'Both' ? 'Words and questions' : k, k === kind, () => {
            kind = k;
            intro();
          }),
        ),
      ),
      h(
        'div.row',
        btn('Put the phone down and start', () => (off = play(intro)), { kind: 'red', icon: 'go' }),
      ),
    );
  };
  intro();
  return { title: 'Face-off', node, cleanup: () => off?.() };
}
function play(back) {
  const H = [h('section.half.up'), h('section.half')],
    mid = h('div.midbar'),
    root = h('div.faceoff', { role: 'group', 'aria-label': 'Face-off, two players' }, H[0], mid, H[1]);
  let qs = [],
    i = -1,
    sc = [0, 0],
    lock = [false, false],
    open = false,
    on = [false, false],
    t = 0,
    over = false;
  const quit = () => {
      over = true;
      clearTimeout(t);
      removeEventListener('keydown', keys);
      root.remove();
      document.body.classList.remove('facing');
    },
    leave = () => (quit(), back()),
    paintMid = () =>
      put(
        mid,
        h('button.icon', { type: 'button', 'aria-label': 'Leave the game', onclick: leave }, icon('close')),
        h('span', open ? (qs[i].word ? 'Which word is it?' : '') : ''),
        open && btn('Skip', () => reveal(-1), { kind: 'quiet' }),
      );
  const ready = () => {
    H.forEach((e, p) =>
      put(
        e,
        h(
          'div.wait',
          h('h2', on[p] ? 'Ready' : 'Your side'),
          on[p]
            ? h('p', 'Waiting for the other side.')
            : btn('I am ready', () => ((on[p] = true), snd.tick(), on[0] && on[1] ? begin() : ready()), { kind: 'red' }),
        ),
      ),
    );
    paintMid();
  };
  const begin = async () => {
    sc = [0, 0];
    i = -1;
    H.forEach(e => put(e, h('div.wait', h('p', 'Shuffling…'))));
    try {
      qs = await deck();
    } catch {
      qs = [];
    }
    if (over) return;
    if (!qs.length) return H.forEach(e => put(e, h('div.wait', h('p', 'The questions did not load. Check your connection.'))));
    next();
  };
  const next = () => {
    if (over) return;
    i = (i + 1) % qs.length;
    qs[i].use = shuffle(qs[i].opts);
    lock = [false, false];
    open = true;
    draw();
  };
  /* res: null while it is open, the winner’s side, or -1 for nobody */
  const draw = (res = null) => {
    const q = qs[i];
    H.forEach((e, p) => {
      e.classList.toggle('locked', open && lock[p]);
      e.classList.toggle('won', res === p);
      put(
        e,
        h(
          'div.sc',
          h('b', String(sc[p])),
          h(
            'span',
            { role: 'status' },
            open ? (lock[p] ? 'Not that one. Wait for the next.' : '') : res === p ? 'Your point' : res === -1 ? 'Nobody’s point' : 'Too slow',
          ),
          h('small', `first to ${TO}`),
        ),
        h('p.fq', T(q.q)),
        h(
          'div.fo',
          q.use.map((o, k) =>
            h(
              'button' + (!open && o === q.right ? '.ok' : ''),
              {
                type: 'button',
                disabled: !open || lock[p],
                onpointerdown: ev => (ev.preventDefault(), tap(p, k)),
                onclick: () => tap(p, k), // for a keyboard or a screen reader
              },
              h('span', o),
            ),
          ),
        ),
      );
    });
    paintMid();
  };
  const tap = (p, k) => {
    if (!open || lock[p]) return;
    if (qs[i].use[k] === qs[i].right) return reveal(p);
    lock[p] = true;
    snd.bad();
    lock[0] && lock[1] ? reveal(-1) : draw();
  };
  const reveal = p => {
    if (!open) return;
    open = false;
    if (p >= 0) {
      sc[p]++;
      snd.good();
    }
    draw(p);
    t = setTimeout(p >= 0 && sc[p] >= TO ? () => win(p) : next, p < 0 ? 2600 : 1700);
  };
  const win = p => {
    if (over) return;
    snd.win();
    gain(15, 'face-off');
    on = [false, false];
    H.forEach((e, k) => {
      e.classList.remove('won', 'locked');
      put(
        e,
        h(
          'div.wait',
          h('h2', k === p ? 'You win' : 'So close'),
          h('p', `${sc[k]} to ${sc[1 - k]}`),
          h('div.row.mid', btn('Rematch', ready, { kind: 'red' }), btn('Stop', leave, { kind: 'quiet' })),
        ),
      );
    });
  };
  /* on a computer the two sit side by side: A S D F on the left, H J K L on the right */
  const keys = e => {
    const l = 'asdf'.indexOf(e.key.toLowerCase()),
      r = 'hjkl'.indexOf(e.key.toLowerCase());
    if (e.key === 'Escape') leave();
    else if (l >= 0) tap(0, l);
    else if (r >= 0) tap(1, r);
  };
  addEventListener('keydown', keys);
  document.body.append(root);
  document.body.classList.add('facing');
  ready();
  return quit;
}

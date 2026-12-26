import { h, icon, btn, plate, face } from '../ui.js';
import { GAMES } from '../games/index.js';
import { S, save, gain, checkBadges } from '../store.js';
import { net, board } from '../net.js';
import { missing } from '../content.js';
import { roomPanel } from './class.js';
import * as snd from '../sound.js';
export async function view(r) {
  return r.v === 'play' ? list() : game(r.id);
}
function list() {
  return {
    title: 'Play',
    node: h(
      'div.pad.stack',
      h('h1', 'Play your way to the exam'),
      h('p.muted', 'Six games, alone or together. Everyone in a room gets the same challenge at the same moment.'),
      h(
        'div.duo',
        { style: { 'grid-template-columns': 'repeat(auto-fit,minmax(min(100%,340px),1fr))' } },
        Object.entries(GAMES).map(([id, g]) =>
          h(
            'a.gcard',
            { href: '#g-' + id },
            plate(g.plate, ''),
            h(
              'div.t',
              h('h2', g.title),
              h('p', g.sub + '.'),
              S.games[id]?.best ? h('div.row', icon('trophy', 20), h('b', `Your best: ${S.games[id].best}`)) : null,
            ),
          ),
        ),
      ),
      h('div', { style: { 'margin-top': '10px' } }, h('h2', { style: { 'margin-bottom': '14px' } }, 'Play together'), roomPanel()),
    ),
  };
}
async function game(id) {
  const G = Object.hasOwn(GAMES, id) && GAMES[id];
  if (!G) throw missing('game ' + id);
  const mod = await G.load(),
    root = h('div.game'),
    hud = h(
      'div.hud',
      h(
        'div.row',
        { style: { 'margin-left': 'auto', gap: '6px', 'flex-wrap': 'nowrap' } },
        h(
          'button.icon',
          {
            type: 'button',
            'aria-label': 'Sound on or off',
            style: { background: '#022c2cb8' },
            onclick: e => {
              S.set.sound = !S.set.sound;
              save();
              e.currentTarget.replaceChildren(icon(S.set.sound ? 'sound' : 'mute'));
            },
          },
          icon(S.set.sound ? 'sound' : 'mute'),
        ),
        h(
          'button.icon',
          { type: 'button', 'aria-label': 'Leave the game', style: { background: '#022c2cb8' }, onclick: () => quit() },
          icon('close'),
        ),
      ),
    ),
    ranks = h('ol', {
      style: {
        position: 'absolute',
        left: '12px',
        right: '12px',
        top: 'calc(70px + var(--st))',
        'z-index': 4,
        margin: 0,
        padding: 0,
        'list-style': 'none',
        display: 'none',
        gap: '6px',
        overflow: 'hidden',
        'pointer-events': 'none',
      },
    });
  root.append(hud, ranks);
  let stop = null,
    rid = 0,
    live = false,
    off = null,
    lastT = 0,
    cd = 0,
    overEl = null,
    stateOff;
  const over = (...k) => {
      overEl?.remove();
      overEl = h('div.over', k);
      root.append(overEl);
      return overEl;
    },
    clear = () => {
      overEl?.remove();
      overEl = null;
    };
  const room = () => net.room,
    players = () => room()?.list() || [],
    hostS = () => room()?.host?.p.s;
  const intro = () => {
    live = false;
    root.classList.remove('full');
    const R = room();
    over(
      h('img', {
        src: `plates/${G.plate}.webp`,
        alt: '',
        style: { position: 'absolute', inset: 0, width: '100%', height: '100%', 'object-fit': 'cover', 'z-index': -1, opacity: 0.45 },
      }),
      h('h1', G.title),
      h(
        'ul',
        {
          style: {
            'list-style': 'none',
            margin: 0,
            padding: 0,
            display: 'grid',
            gap: '8px',
            'max-width': '42ch',
            'font-size': '18px',
            'line-height': 1.4,
          },
        },
        G.how.map(x => h('li', x)),
      ),
      mod.setup && (!R || R.isHost) && mod.setup(),
      R
        ? R.isHost
          ? [
              h('p', `${players().length} in room ${R.code}`),
              btn(players().length > 1 ? 'Start for everyone' : 'Start', () => launch(), { kind: 'red', icon: 'go' }),
            ]
          : h('p', { style: { 'font-weight': 700 } }, `You are in room ${R.code}. ${R.host?.p.n || 'The host'} starts the game.`)
        : [
            btn(G.solo, () => begin((Math.random() * 1e6) | 0, null), { kind: 'red', icon: 'go' }),
            btn('Play with others', () => together(), { icon: 'class' }),
          ],
      h('div', { id: 'top10', style: { width: 'min(100%,380px)' } }),
    );
    board.top(id).then(t => {
      const e = overEl?.querySelector('#top10');
      if (!t?.length || !e) return;
      e.append(
        h('p', { style: { 'font-weight': 700, margin: '8px 0' } }, 'High scores'),
        h(
          'ol.board',
          t.slice(0, 5).map((x, i) => h('li', h('b', i + 1), face(x, 28), h('span', x.n), h('b', x.s))),
        ),
      );
    });
  };
  const together = () =>
    over(
      h('h1', 'Who is playing?'),
      h('div', { style: { width: 'min(100%,460px)', 'text-align': 'left' } }, roomPanel({ compact: true })),
      btn('Back', intro, { kind: 'quiet' }),
    );
  const launch = async () => {
    const R = room();
    if (!R?.isHost) return;
    const seed = (Math.random() * 1e6) | 0,
      keys = mod.prepare ? await mod.prepare(seed) : null,
      r = Date.now();
    R.set({ s: { m: 'game', g: id, r, seed, keys, v: null } });
  };
  const begin = async (seed, keys, r) => {
    stop?.();
    stop = null;
    clear();
    snd.audio();
    rid = r || Date.now();
    live = false;
    const R = room() && r ? room() : null;
    if (!keys && mod.prepare) keys = await mod.prepare(seed);
    root.classList.add('full');
    let left = 3,
      flat = false; // no 3D here, and the game cannot do without
    const ctx = {
      root,
      hud,
      seed,
      room: R,
      rid,
      data: { keys },
      go: () => live,
      mates: () =>
        R
          ? players()
              .filter(p => !p.me && p.p.g?.r === rid)
              .map(p => ({ id: p.id, n: String(p.p.n || '').slice(0, 14), s: p.p.g.s, ...p.p.g.x }))
          : [],
      tick(score, x, now) {
        if (!R) return;
        const t = performance.now();
        if (!now && t - lastT < 140) return;
        lastT = t;
        R.set({ g: { r: rid, s: score, x } });
        rank();
      },
      push(v) {
        const s = hostS();
        if (s && R?.isHost) R.set({ s: { ...s, v } });
      },
      pull: () => {
        const s = hostS();
        return s?.r === rid ? s.v : null;
      },
      finish: res => done(res, R),
      probe: window.__probe,
      no3d: () => {
        flat = true;
        over(
          h('h1', 'This game needs 3D graphics'),
          h('p', 'Your browser has WebGL switched off or does not support it. Quiz Clash and Keep It or Pee It work without it.'),
          h('a.btn', { href: '#play' }, 'Other games'),
        );
        return () => {};
      },
    };
    stop = mod.start(ctx) || (() => {});
    clearInterval(cd);
    if (flat) return;
    const num = over(h('b.num', { style: { 'font-size': '110px' } }, '3'));
    num.style.background = '#022c2c66';
    const tickd = () => {
      left--;
      if (left > 0) {
        num.firstChild.textContent = left;
        snd.tick();
      } else {
        clearInterval(cd);
        clear();
        live = true;
        snd.beep();
      }
    };
    snd.tick();
    cd = setInterval(tickd, 750);
  };
  const rank = () => {
    const now = performance.now();
    if (now - (rank.t || 0) < 300) return;
    rank.t = now;
    const l = players()
      .filter(p => p.p.g?.r === rid)
      .sort((a, b) => b.p.g.s - a.p.g.s)
      .slice(0, 3);
    if (l.length < 2 || G.coop) {
      ranks.style.display = 'none';
      return;
    }
    ranks.style.display = 'flex';
    ranks.replaceChildren(
      ...l.map((p, i) =>
        h(
          'li',
          {
            style: {
              background: p.me ? 'var(--bone)' : '#022c2cb8',
              color: p.me ? '#052f2f' : '#fff',
              'border-radius': '9px',
              padding: '4px 10px',
              font: '600 14px/1.3 var(--text)',
              display: 'flex',
              gap: '8px',
              'white-space': 'nowrap',
            },
          },
          h('span', `${i + 1}  ${p.me ? 'You' : p.p.n || 'Guest'}`),
          h('b', p.p.g.s),
        ),
      ),
    );
  };
  const done = (res, R) => {
    live = false;
    root.classList.remove('full');
    ranks.style.display = 'none';
    const g = (S.games[id] ||= {}),
      best = res.score > (g.best || 0);
    g.plays = (g.plays || 0) + 1;
    if (best) g.best = res.score;
    if (R && players().length > 1) S.games.team = Date.now();
    save();
    checkBadges();
    gain(Math.min(60, 12 + Math.round(res.score / (id === 'quiz' ? 180 : 45))), 'game');
    board.post(id, res.score);
    if (best) snd.win();
    R?.set({ g: { r: rid, s: res.score, d: 1 } });
    if (R?.isHost && hostS())
      setTimeout(() => {
        const x = hostS();
        if (x?.r === rid) R.set({ s: { ...x, fin: 1 } });
      }, 2500);
    const st = stop;
    setTimeout(() => {
      if (stop === st) {
        stop?.();
        stop = null;
      }
    }, 60);
    const list = h('ol.board'),
      paint = () => {
        if (!R) return;
        list.replaceChildren(
          ...players()
            .filter(p => p.p.g?.r === rid)
            .sort((a, b) => b.p.g.s - a.p.g.s)
            .map((p, i) =>
              h(
                'li' + (p.me ? '.me' : ''),
                h('b', i + 1),
                face(p.p, 30),
                h('span', (p.me ? 'You' : p.p.n || 'Guest') + (p.p.g.d ? '' : ' …')),
                h('b', p.p.g.s),
              ),
            ),
        );
      };
    paint();
    off?.();
    off = R?.onPeople(paint);
    over(
      h('h1', res.title || (best ? 'A new best' : 'Well played')),
      h('b.num', { style: { 'font-size': '64px', color: 'var(--fat)' } }, res.score),
      res.lines.map(l => h('p', l)),
      R && !res.coop && list,
      R
        ? R.isHost
          ? btn('Play again', launch, { kind: 'red', icon: 'reset' })
          : h('p', { style: { 'font-weight': 700 } }, 'Waiting for the host…')
        : btn('Play again', () => begin((Math.random() * 1e6) | 0, null), { kind: 'red', icon: 'reset' }),
      h('a.btn.quiet', { href: R ? '#class' : '#play' }, R ? 'Back to the room' : 'Other games'),
    );
  };
  const quit = () => {
    if (live && room()?.isHost && hostS()?.r === rid) room().set({ s: { m: 'lobby' } });
    stop?.();
    stop = null;
    location.hash = room() ? 'class' : 'play';
  };
  const watch = () => {
    stateOff?.();
    const R = room();
    if (!R) {
      if (!live && !stop) intro();
      return;
    }
    let seen = 0;
    stateOff = R.onPeople(() => {
      const s = hostS();
      if (s?.m === 'game' && s.g === id && !s.fin && s.r !== seen && s.r !== rid) {
        seen = s.r;
        off?.();
        begin(s.seed, s.keys, s.r);
      } else if (!live && !stop && overEl && !overEl.querySelector('.board')) {
        const k = players().length + (R.isHost ? 'h' : '');
        if (watch.k !== k) {
          watch.k = k;
          intro();
        }
      }
      if (live) rank();
    });
  };
  const un = net.onChange(() => {
    watch.k = '';
    watch();
    if (!stop) intro();
  });
  return {
    title: G.title,
    node: root,
    mounted() {
      intro();
      watch();
    },
    cleanup() {
      live = false;
      clearInterval(cd);
      stop?.();
      off?.();
      stateOff?.();
      un();
      document.body.classList.remove('ingame');
    },
  };
}

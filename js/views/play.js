// The Play page, and the frame around every game: intro, countdown, the race against others, the result.
import { h, icon, btn, plate, face, clamp, toast, sheet, S as T } from '../ui.js';
import { GAMES, MOVED } from '../games/index.js';
import { S, save, gain, checkBadges, today } from '../store.js';
import { net, board, onClaude } from '../net.js';
import { missing, MODULES } from '../content.js';
import { roomPanel } from './class.js';
import { gameMic } from '../callui.js';
import { stars, played, record, win, counted, table, roomTable, meet, challenge, challengeLink } from '../league.js';
import * as snd from '../sound.js';

export async function view(r) {
  if (r.v === 'play') return list();
  if (r.v === 'c') {
    const c = challenge(r.id);
    if (!c) throw missing('challenge');
    if (c.i) meet(c.i, c.rec);
    return game(c.g, c);
  }
  return game(r.id);
}
export const starRow = (n, size = 34) =>
  h(
    'span.stars',
    { role: 'img', 'aria-label': `${n} of 3 stars` },
    [1, 2, 3].map(i => h('i' + (i <= n ? '.on' : ''), { style: { '--i': i } }, icon('star', size))),
  );
export const place = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'));
/* on phones this opens WhatsApp and the like; elsewhere the link is copied */
export async function share(text, url) {
  try {
    if (navigator.share) return void (await navigator.share({ title: 'PhysioQuest', text, url }));
  } catch (e) {
    if (e?.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast('Link copied. Paste it into a message.');
  } catch {
    sheet(
      'Send this link',
      h(
        'div.stack',
        h('p', text),
        h('input', { type: 'text', readonly: true, value: url, 'aria-label': 'Link', onfocus: e => e.currentTarget.select() }),
      ),
    );
  }
}
/* where I stand, with a way to the whole table */
export function standing() {
  const l = table(),
    i = l.findIndex(x => x.me),
    my = l[i],
    alone = l.length < 2,
    gap = x => (x.s > my.s ? `, ${(x.s - my.s).toLocaleString('en')} behind ${x.n}` : `, level with ${x.n}`);
  return h(
    'a.standing',
    { href: '#ranks' },
    h(
      'span.faces',
      l.slice(0, 3).map(x => face(x, 40)),
    ),
    h(
      'span',
      h('b', alone ? 'Leaderboard' : `You are ${place(my.i)} of ${l.length}`),
      h(
        'small',
        my?.s
          ? `${my.s.toLocaleString('en')} points${alone ? '. Play with others to fill the table.' : i ? gap(l[i - 1]) : ', nobody above you'}`
          : 'Play any game to get on the table.',
      ),
    ),
    icon('next', 24),
  );
}
function list() {
  let me = standing();
  if (onClaude)
    board.all().then(got => {
      if (!got) return;
      const e = standing();
      me.replaceWith(e);
      me = e;
    });
  return {
    title: 'Play',
    node: h(
      'div.pad.stack',
      h('h1', 'Play your way to the exam'),
      h('p.muted', 'Nine games, alone or together. Each one gives up to 1,000 points, and your best in every game counts for the leaderboard.'),
      me,
      h(
        'div.duo',
        h('a.tile', { href: '#faceoff' }, icon('class', 34), h('h3', 'Face-off'), h('p', 'Two players, one phone between you. First to five.')),
        h(
          'a.tile',
          { href: '#daily' },
          icon('flame', 34),
          h('h3', 'Today’s five'),
          h('p', S.daily?.d === today() ? `You had ${S.daily.s} of 5. Send it to a friend.` : 'The same five questions for everybody.'),
        ),
      ),
      h(
        'div.gcards',
        Object.entries(GAMES).map(([id, g]) => {
          const best = S.games[id]?.best;
          return h(
            'a.gcard',
            { href: '#g-' + id },
            plate(g.plate, ''),
            h(
              'div.t',
              h('small', g.skill),
              h('h2', g.title),
              h('p', g.goal),
              h('div.row', best ? [starRow(stars(best), 20), h('b', `Best ${best}`)] : h('span.new', 'Not played yet')),
            ),
          );
        }),
      ),
      h('div', { style: { 'margin-top': '10px' } }, h('h2', { style: { 'margin-bottom': '14px' } }, 'Play together'), roomPanel()),
    ),
  };
}
async function game(id, rival) {
  id = MOVED[id] || id;
  const G = Object.hasOwn(GAMES, id) && GAMES[id];
  if (!G) throw missing('game ' + id);
  const mod = await G.load(),
    root = h('div.game'),
    sound = h('button.icon', {
      type: 'button',
      'aria-label': 'Sound on or off',
      onclick: () => {
        S.set.sound = !S.set.sound;
        save();
        sound.replaceChildren(icon(S.set.sound ? 'sound' : 'mute'));
      },
    }),
    hud = h(
      'div.hud',
      h('div.tools2', sound, h('button.icon', { type: 'button', 'aria-label': 'Leave the game', onclick: () => quit() }, icon('close'))),
    ),
    race = h('div.race', { 'aria-hidden': 'true' });
  sound.append(icon(S.set.sound ? 'sound' : 'mute'));
  root.append(hud, race);
  const mic = gameMic(); // in a call you can talk while you play
  sound.before(mic.node);
  let stop = null,
    rid = 0,
    live = false,
    off = null,
    lastT = 0,
    cd = 0,
    overEl = null,
    stateOff,
    cur = 0,
    misses = [],
    now = { seed: 0, opt: '' },
    sent = '', // what the room last heard of this game
    ended = null; // renews the buttons of the result page
  if (onClaude) board.all(); // the shared table, for the place on the result page
  const over = (cls, ...k) => {
      overEl?.remove();
      overEl = h('div.over.' + cls, k);
      root.append(overEl);
      return overEl;
    },
    clear = () => {
      overEl?.remove();
      overEl = null;
    },
    room = () => net.room,
    players = () => room()?.list() || [],
    hostS = () => room()?.host?.p.s,
    seed = () => 1 + ((Math.random() * 1e6) | 0);
  const intro = () => {
    live = false;
    root.classList.remove('full');
    race.replaceChildren();
    const R = room(),
      best = S.games[id]?.best;
    over(
      'intro',
      plate(G.plate, '', 'back'),
      h('h1', G.title),
      h('p.goal', G.goal),
      h(
        'ol.how',
        G.how.map(x => h('li', x)),
      ),
      R && G.team && h('p.goal', G.team),
      rival &&
        !R &&
        h(
          'div.rival',
          face(rival, 44),
          h('span', h('b', `${rival.n} scored ${rival.p}`), h('small', 'You get the very same round. Can you beat it?')),
        ),
      mod.setup && !rival && (!R || R.isHost) && mod.setup(),
      R
        ? R.isHost
          ? [
              h('p', `${players().length} in room ${R.code}`),
              btn(players().length > 1 ? 'Start for everyone' : 'Start', () => launch(), { kind: 'red', icon: 'go' }),
            ]
          : h('p', { style: { 'font-weight': 700 } }, `You are in room ${R.code}. ${R.host?.p.n || 'The host'} starts the game.`)
        : [
            btn(rival ? 'Take the challenge' : 'Start', () => begin(rival?.seed || seed(), null, 0, rival ? rival.opt : (mod.opt?.() ?? '')), {
              kind: 'red',
              icon: 'go',
            }),
            !rival && btn('Play with others', together, { icon: 'class' }),
          ],
      best ? h('p.row.mid', starRow(stars(best), 22), h('b', `Your best: ${best}`)) : null,
    );
  };
  const together = () =>
    over(
      'intro',
      h('h1', 'Who is playing?'),
      h('div', { style: { width: 'min(100%,460px)', 'text-align': 'left' } }, roomPanel({ compact: true })),
      btn('Back', intro, { kind: 'quiet' }),
    );
  const launch = async () => {
    const R = room();
    if (!R?.isHost) return;
    const s = seed(),
      o = mod.opt?.() ?? '',
      keys = mod.prepare ? await mod.prepare(s, o).catch(() => null) : null;
    if (mod.prepare && !keys?.length) return toast('The game did not load. Check your connection, then try again.');
    if (R.over || !R.isHost) return;
    R.set({ s: { ...hostS(), m: 'game', g: id, r: Date.now(), seed: s, keys, o, fin: 0 } });
  };
  /* the cards or questions did not come */
  const trouble = again =>
    over(
      'intro',
      h('h1', 'This game did not load'),
      h('p', 'Check your connection, then try again.'),
      btn('Try again', again, { kind: 'red', icon: 'reset' }),
      h('a.btn.quiet', { href: '#play' }, 'Other games'),
    );
  const begin = async (sd, keys, r, opt = '') => {
    stop?.();
    stop = null;
    clear();
    clearInterval(cd);
    snd.audio();
    rid = r || Date.now();
    live = false;
    cur = 0;
    misses = [];
    sent = '';
    now = { seed: sd, opt };
    const R = room() && r ? room() : null,
      my = rid;
    if (!keys && mod.prepare) {
      keys = await mod.prepare(sd, opt).catch(() => null);
      if (my !== rid) return;
      if (!keys?.length) return trouble(() => begin(sd, null, r, opt));
    }
    root.classList.add('full');
    let flat = false; // no 3D here, and the game cannot do without
    const ctx = {
      root,
      hud,
      seed: sd,
      opt,
      room: R,
      rid,
      first: !S.games[id]?.plays, // the first game ever starts more slowly and explains more
      top: R || rival ? 122 : 78, // the game's own things start below this line
      data: { keys },
      go: () => live,
      mates: () =>
        R
          ? players()
              .filter(p => !p.me && p.p.g?.r === rid)
              .map(p => ({ id: p.id, n: String(p.p.n || '').slice(0, 14), a: p.p.a, s: p.p.g.s, ...p.p.g.x }))
          : [],
      tick(score, x, at) {
        cur = clamp(Math.round(score), 0, 1000);
        const t = performance.now();
        if (!at && t - lastT < (players().length > 8 ? 450 : 160)) return;
        lastT = t;
        const k = cur + JSON.stringify(x);
        if (k !== sent) R?.set({ g: { r: rid, s: cur, x } }); // nothing new, nothing sent
        sent = k;
        rank();
      },
      pace: pace(R, rid),
      /* something to look at again afterwards: what it was, the right answer, the module it belongs to */
      miss: (q, a, l) => misses.length < 12 && !misses.some(m => m.q === q) && misses.push({ q, a, l }),
      finish: res => done(res, R),
      probe: window.__probe,
      no3d: () => {
        flat = true;
        over(
          'intro',
          h('h1', 'This game needs 3D graphics'),
          h('p', 'Your browser has WebGL switched off or does not support it. These games work without it.'),
          h(
            'div.row.mid',
            Object.entries(GAMES)
              .filter(([, g]) => g.flat !== false)
              .map(([i, g]) => h('a.chip', { href: '#g-' + i }, g.title)),
          ),
        );
        return () => {};
      },
    };
    stop = mod.start(ctx) || (() => {});
    if (flat) return;
    if (mod.calm && !R) {
      live = true;
      return;
    }
    let left = 3;
    const num = h('b.num', '3');
    over('count', num);
    snd.tick();
    cd = setInterval(() => {
      if (--left > 0) {
        num.textContent = left;
        snd.tick();
      } else {
        clearInterval(cd);
        clear();
        live = true;
        snd.beep();
      }
    }, 750);
  };
  /* Games in which a room goes from question to question together. Every device says how far it has got, and all of them follow whoever is
     furthest. One device leads, which means that it goes on at once: the host’s, or the first in line when the host has left the game. The
     others go on by themselves a little later, so that nobody is stuck when a phone has gone to sleep. */
  const pace = (R, r) => {
    const alone = () => !R || R.over,
      plays = p => p.p.g?.r === r && !p.p.aw; // in this round, and not put away
    return {
      alone,
      lead() {
        if (alone()) return true;
        const H = R.host,
          s = H?.p.s;
        if (H && !H.p.aw && (plays(H) || (s?.m === 'game' && s.r === r))) return H.id === R.id;
        return R.list().find(p => p.me || plays(p))?.me ?? true;
      },
      at: n => R?.set({ w: { r, n } }),
      far: () => (alone() ? 0 : Math.max(0, ...R.list().map(p => (p.p.w?.r === r ? Math.trunc(+p.p.w.n) || 0 : 0)))),
      answered: k => R?.set({ y: k }),
      /* has everybody in this round answered? all: everybody in the room, also those whose game is still loading */
      ready: (k, all) => R?.p.y === k && (alone() || R.list().every(p => p.me || p.p.aw || p.p.y === k || (!all && !plays(p)))),
      here: () => (alone() ? [] : R.list().filter(p => p.me || plays(p))),
    };
  };
  /* small faces on a line from 0 to 1,000 points */
  const rank = () => {
    const t = performance.now();
    if (t - (rank.t || 0) < 300) return;
    rank.t = t;
    let l = room()
      ? players()
          .filter(p => p.p.g?.r === rid)
          .map(p => ({ k: p.id, me: p.me, a: p.p.a, n: p.p.n, s: p.me ? cur : p.p.g.s }))
      : rival
        ? [
            { k: 'r', a: rival.a, n: rival.n, s: rival.p },
            { k: 'me', me: true, a: S.av, s: cur },
          ]
        : [];
    if (l.length < 2) return race.replaceChildren();
    l = l.sort((a, b) => b.s - a.s).filter((x, i) => i < 5 || x.me);
    const was = new Map([...race.children].map(e => [e.dataset.k, e]));
    l.reverse().forEach(x => {
      let e = was.get(x.k);
      was.delete(x.k);
      if (!e)
        race.append(
          (e = h(
            'div' + (x.me ? '.me' : ''),
            { 'data-k': x.k },
            face(x, x.me ? 34 : 28),
            h('small', x.me ? 'You' : String(x.n || 'Guest').slice(0, 10)),
          )),
        );
      e.style.left = clamp(x.s, 0, 1000) / 10 + '%';
    });
    was.forEach(e => e.remove());
    /* names only where there is room for them: mine first, then the leader's */
    const w = race.clientWidth || 300,
      taken = [];
    for (const x of [...l].sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0) || b.s - a.s)) {
      const p = (clamp(x.s, 0, 1000) / 1000) * w,
        free = taken.every(q => Math.abs(q - p) > 58);
      race.querySelector(`[data-k="${CSS.escape(x.k)}"] small`)?.toggleAttribute('hidden', !free);
      if (free) taken.push(p);
    }
  };
  const results = (R, r) => {
    const rows = h('ol.board.wide'),
      paint = () => {
        const tot = new Map(roomTable(R).map(x => [x.id, x]));
        rows.replaceChildren(
          ...R.list()
            .filter(p => p.p.g?.r === r)
            .sort((a, b) => b.p.g.s - a.p.g.s)
            .map((p, i) =>
              h(
                'li' + (p.me ? '.me' : ''),
                h('b', i + 1),
                face(p.p, 32),
                h(
                  'span',
                  (p.me ? 'You' : p.p.n || 'Guest') + (p.p.g.d ? '' : ', still playing'),
                  h('small', `${(tot.get(p.p.id || p.id)?.s || 0).toLocaleString('en')} in this room`),
                ),
                h('b', p.p.g.s),
              ),
            ),
        );
      };
    paint();
    off?.();
    off = R.onPeople(paint);
    return rows;
  };
  /* my place in this game, with the people just above and below */
  const nearMe = () => {
    const l = table({ game: id }),
      i = l.findIndex(x => x.me);
    if (l.length < 2 || i < 0) return null;
    const from = clamp(i - 2, 0, Math.max(0, l.length - 5));
    return [
      h('h2', `You are ${place(l[i].i)} of ${l.length} in this game`),
      h(
        'ol.board.wide',
        l.slice(from, from + 5).map(x => h('li' + (x.me ? '.me' : ''), h('b', x.i), face(x, 32), h('span', x.me ? 'You' : x.n), h('b', x.s))),
      ),
    ];
  };
  const done = (res, R) => {
    const r = rid,
      here = !!R && !R.over; // the room may have closed while the game went on
    live = false;
    clearInterval(cd);
    root.classList.remove('full');
    const score = clamp(Math.round(res.score), 0, 1000),
      st = stars(score),
      had = S.games[id]?.best || 0,
      best = played(id, score);
    cur = score;
    if (here && players().length > 1) S.team = Date.now();
    save();
    gain(10 + Math.round(score / 25), 'game');
    checkBadges();
    board.post(); // also when only this week’s best has changed
    if (st > 1 || best) snd.win();
    if (R) R.set({ g: { r, s: score, d: 1 }, rec: record(), ...win(R.code, score, r) });
    if (here && R.isHost)
      setTimeout(() => {
        const x = R.host?.p.s;
        if (!R.over && R.isHost && x?.r === r && !x.fin) R.set({ s: { ...x, fin: 1 } });
      }, 2500);
    const was = stop;
    setTimeout(() => {
      if (stop === was) {
        stop?.();
        stop = null;
        race.replaceChildren();
      }
    }, 60);
    const mods = [...new Set(misses.map(m => m.l).filter(Boolean))].map(m => MODULES.find(x => x.id === m)).filter(Boolean),
      d = rival && score - rival.p,
      send = () =>
        share(
          d > 0
            ? `I beat ${rival.n}: ${score} points in ${G.title}. Your turn!`
            : `I scored ${score} points in ${G.title} on PhysioQuest. Can you beat me?`,
          challengeLink(id, now.seed, score, now.opt),
        ),
      acts = h('div.stack.acts');
    ended = () => {
      const Q = room(); // it may close, or a new host may take over, while this page is up
      acts.replaceChildren(
        ...[
          Q
            ? Q.isHost
              ? [
                  btn('Play again', launch, { kind: 'red', icon: 'reset' }),
                  h('a.btn', { href: '#play' }, icon('play', 20), 'Choose another game'),
                  btn('Show the podium', () => Q.set({ s: { ...Q.host.p.s, m: 'podium', r: Date.now(), fin: 1 } }), { icon: 'trophy' }),
                ]
              : h('p', { style: { 'font-weight': 700 } }, `${Q.host?.p.n || 'The host'} chooses what comes next.`)
            : [
                btn('Play again', () => begin(rival && d <= 0 ? rival.seed : seed(), null, 0, now.opt), { kind: 'red', icon: 'reset' }),
                !onClaude && btn(rival && d > 0 ? 'Send it back' : 'Challenge a friend', send, { icon: 'send' }),
              ],
          h('a.btn.quiet', { href: '#ranks' }, icon('trophy', 20), 'Leaderboard'),
          h('a.btn.quiet', { href: Q ? '#class' : '#play' }, Q ? 'Back to the room' : 'Other games'),
        ]
          .flat()
          .filter(Boolean),
      );
    };
    ended();
    over(
      'end',
      h('h1', res.title || ['Keep going', 'Good start', 'Well played', 'Superb'][st]),
      starRow(st, 46),
      h('p.points', h('b.num', score), h('span', ' of 1,000')),
      best && had > 0 && h('p.best', icon('trophy', 20), `A new best, ${score - had} more than before`),
      rival && !R && h('p.goal', d > 0 ? `You beat ${rival.n} by ${d}.` : d ? `${rival.n} stays ahead by ${-d}.` : `A draw with ${rival.n}.`),
      (res.lines || []).map(l => h('p', l)),
      misses.length > 0 &&
        h(
          'div.again',
          h('h2', 'Worth another look'),
          misses.slice(0, 4).map(m => h('p', h('b', T(m.q)), T(m.a))),
          mods.slice(0, 2).map(m => h('a.btn.quiet', { href: '#m-' + m.id }, icon('learn', 20), `Lessons: ${m.title}`)),
        ),
      here ? results(R, r) : nearMe(),
      acts,
    );
  };
  /* out of the round: a host hands on the lead, and a half-played game leaves the race */
  const leave = () => {
    const R = room(),
      s = hostS();
    if (!R || !rid) return;
    if (R.isHost && s?.m === 'game' && s.r === rid && !s.fin) R.set({ s: { ...s, m: 'lobby' } });
    if (R.p.g?.r === rid && !R.p.g.d) R.set({ g: null });
    if (R.p.w) R.set({ w: null });
  };
  const quit = () => {
    leave();
    stop?.();
    stop = null;
    location.hash = room() ? 'class' : 'play';
  };
  const watch = () => {
    stateOff?.();
    const R = room();
    if (!R) return;
    let seen = 0;
    stateOff = R.onPeople(() => {
      const s = hostS();
      if (s?.m === 'game' && s.g === id && !s.fin && s.r !== seen && s.r !== rid && !counted(R.code, s.r)) {
        seen = s.r;
        off?.();
        begin(s.seed, s.keys, s.r, s.o || '');
      } else if (!live && !stop) {
        const k = `${players().length} ${R.isHost} ${R.host?.p.n}`;
        if (watch.k !== k) {
          watch.k = k;
          renew();
        }
      }
      if (live) rank();
    });
  };
  /* the room has changed: renew the page that is up */
  const renew = () => {
    if (overEl?.classList.contains('end')) ended?.();
    else if (!live && !stop) intro();
  };
  const un = net.onChange(() => {
    watch.k = '';
    watch();
    renew();
  });
  return {
    title: G.title,
    node: root,
    mounted() {
      intro();
      watch();
    },
    cleanup() {
      leave();
      live = false;
      rid = 0;
      clearInterval(cd);
      stop?.();
      stop = null;
      off?.();
      stateOff?.();
      un();
      mic.kill();
    },
  };
}

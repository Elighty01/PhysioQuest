// The leaderboard: this room, a class, or everybody. And the podium that ends a class.
import { h, icon, btn, chip, face, sheet, ask, download } from '../ui.js';
import { GAMES } from '../games/index.js';
import { S, today } from '../store.js';
import { net, board, onClaude } from '../net.js';
import { missing } from '../content.js';
import { table, roomTable, classes, stars, meet, forget, unpack, scoresLink, me } from '../league.js';
import { share, place } from './play.js';
import * as snd from '../sound.js';

let partied = 0; // the podium that was last shown
const n0 = x => Math.round(x).toLocaleString('en');
/* one little cell per game, filled as far as the best score reaches */
const cells = g =>
  h(
    'span.cells',
    { 'aria-hidden': 'true' },
    Object.keys(GAMES).map(i => h('i', { style: { '--v': (g[i] || 0) / 10 + '%' }, class: g[i] ? 's' + stars(g[i]) : '' })),
  );
export function podium(l, big) {
  const t = [l[1], l[0], l[2]];
  return h(
    'div.podium' + (big ? '.big' : ''),
    t.map((x, k) => x && h('div.p' + [2, 1, 3][k], face(x, big ? 74 : 56), h('b', x.me ? 'You' : x.n), h('span', n0(x.s)), h('i', String(x.i)))),
  );
}
export async function view(r) {
  let newcomer = '';
  if (r.v === 't') {
    const o = unpack(r.id);
    if (!o?.i) throw missing('score');
    if (o.i !== me()) {
      meet(o.i, o);
      newcomer = String(o.i);
    }
  }
  const box = h('div.pad.stack.ranks');
  let scope = net.room ? 'room' : 'all',
    span = 'all',
    game = '',
    off,
    gone = false;
  /* one person’s games, next to mine from the same time */
  const detail = (x, my) => {
    const mine = my?.g || {},
      when = span === 'week' ? ' this week' : '';
    const w = sheet(
      (x.me ? 'Your best games' : x.n) + when,
      h(
        'div.stack',
        h(
          'ul.versus',
          Object.entries(GAMES).map(([i, g]) => {
            const s = x.g?.[i] || 0;
            return h(
              'li',
              h('b', g.title),
              h('span', { style: { '--v': s / 10 + '%' } }, h('i'), h('em', s || '–')),
              !x.me && h('span.you', { style: { '--v': (mine[i] || 0) / 10 + '%' } }, h('i'), h('em', mine[i] || '–')),
            );
          }),
        ),
        !x.me && h('p.muted', `Top bar: ${x.n}. Lower bar: you.`),
        !x.me &&
          !onClaude &&
          btn(
            'Take off this table',
            async () => {
              w.close();
              if (
                await ask(
                  `Take ${x.n} off?`,
                  'Only the leaderboard on this device changes. They come back when you share a room again.',
                  'Take off',
                  'Keep',
                )
              ) {
                forget(x.id);
                draw();
              }
            },
            { kind: 'quiet', icon: 'bin' },
          ),
      ),
    );
  };
  const csv = rows => {
    const ids = Object.keys(GAMES),
      q = v => (/[",\r\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v),
      safe = v => (/^\s*[=+\-@]/.test(v) ? "'" + v : v); // a name must never run as a formula in a spreadsheet
    download(
      `PhysioQuest leaderboard ${span === 'week' ? 'this week ' : ''}${today()}.csv`,
      '\ufeff' + // tells Excel how letters such as ọ and é are written
        [
          [game ? `Place in ${GAMES[game].title}` : 'Place', 'Name', ...ids.map(i => GAMES[i].title), 'Total'],
          ...rows.map(x => [x.i, safe(x.me ? S.name || 'Me' : x.n), ...ids.map(i => x.g?.[i] || 0), ids.reduce((a, i) => a + (x.g?.[i] || 0), 0)]),
        ]
          .map(l => l.map(q).join(','))
          .join('\r\n'),
      'text/csv',
    );
  };
  let last = '';
  function draw() {
    const R = net.room,
      cls = onClaude ? [] : classes(),
      show = R?.host?.p.s?.m === 'podium' ? R.host.p.s.r : 0,
      party = show && show !== partied;
    if (party) scope = 'room'; // also for somebody who was looking at another table
    if (scope === 'room' && !R) scope = 'all';
    const inRoom = scope === 'room',
      l = inRoom ? roomTable(R) : table({ span, game, code: scope === 'all' ? '' : scope }),
      my = l.find(x => x.me),
      ranked = l.filter(x => x.s),
      mine = ranked.indexOf(my);
    if (party) {
      partied = show;
      celebrate(ranked);
    }
    const key = JSON.stringify([scope, span, game, l.slice(0, 100), !!R, R?.isHost, cls]);
    if (key === last) return; // nothing new to show
    last = key;
    /* a new table must not take the reader away from where he was */
    const rows = () => [...box.querySelectorAll('.scroll')],
      at = new Map(rows().map(e => [e.getAttribute('aria-label'), e.scrollLeft])),
      was = box.contains(document.activeElement) ? document.activeElement.textContent : '';
    box.replaceChildren(
      ...[
        h('h1', 'Leaderboard'),
        (R || cls.length > 0) &&
          h(
            'div.scroll',
            { role: 'group', 'aria-label': 'Whose scores' },
            R && chip('This room', inRoom, () => go('room'), 'wifi'),
            cls.map(c => chip(c.n || `Class ${c.code}`, scope === c.code, () => go(c.code), 'class')),
            chip('Everyone', scope === 'all', () => go('all'), 'trophy'),
          ),
        !inRoom &&
          h(
            'div.scroll',
            { role: 'group', 'aria-label': 'Which game' },
            chip('All games', !game, () => ((game = ''), draw())),
            Object.entries(GAMES).map(([i, g]) => chip(g.title, game === i, () => ((game = i), draw()))),
          ),
        !inRoom &&
          h(
            'div.row.span',
            { role: 'group', 'aria-label': 'Since when' },
            chip('This week', span === 'week', () => ((span = 'week'), draw())),
            chip('All time', span === 'all', () => ((span = 'all'), draw())),
          ),
        newcomer && scope === 'all' && S.table[newcomer] && h('p.note', icon('check', 20), `${S.table[newcomer].n} is on your table now.`),
        h(
          'p.muted',
          inRoom
            ? 'Every game played in this room adds its points, from the moment you joined.'
            : game
              ? `The best score in ${GAMES[game].title}${span === 'week' ? ' since Monday' : ''}, out of 1,000.`
              : `Everyone’s best in each of the nine games${span === 'week' ? ' since Monday' : ''}, added up. The most is 9,000.`,
        ),
        ranked.length > 2 && podium(ranked),
        h(
          'ol.board.wide',
          l
            .slice(ranked.length > 2 ? 3 : 0, 100)
            .map(x =>
              h(
                'li' + (x.me ? '.me' : '') + (x.gone ? '.gone' : ''),
                h('b', x.s ? x.i : '–'),
                face(x, 38),
                inRoom
                  ? h('span', x.me ? 'You' : x.n, h('small', x.gone ? 'Has left' : `${x.tn} ${x.tn === 1 ? 'game' : 'games'}`))
                  : h(
                      'button',
                      { type: 'button', onclick: () => detail(x, my) },
                      h('span', x.me ? `You${S.name ? ` (${S.name})` : ''}` : x.n),
                      !game && cells(x.g),
                    ),
                h('b', n0(x.s)),
              ),
            ),
        ),
        ranked.length > 2 && mine > -1 && (mine < 3 || mine > 99) && h('p.goal', `You are ${place(my.i)} of ${ranked.length}.`),
        l.length < 2 &&
          h(
            'div.box',
            { style: { background: 'var(--drape2)', color: 'var(--bone)' } },
            h('h2', { style: { 'font-size': '23px' } }, 'Nobody else here yet'),
            h(
              'p',
              onClaude
                ? 'People who can contribute to this page appear here as soon as they finish a game.'
                : 'Open a room and play one game together, or send a friend a challenge. Everyone you play with joins this table.',
            ),
            h('div.row', h('a.btn.red', { href: '#class' }, icon('class', 20), 'Open a room'), h('a.btn', { href: '#play' }, 'Play a game')),
          ),
        inRoom &&
          R.isHost &&
          h(
            'div.row',
            h('a.btn.red', { href: '#play' }, icon('play', 20), 'Choose a game'),
            ranked.length > 0 &&
              btn('Show the podium to everyone', () => R.set({ s: { ...R.host.p.s, m: 'podium', r: Date.now(), fin: 1 } }), { icon: 'trophy' }),
            btn(
              'Start again from zero',
              async () => {
                if (await ask('Set everyone in this room to zero?', 'Only the points won in this room go. Best scores stay.', 'Start again', 'Keep'))
                  R.send('zero', { r: Date.now() });
              },
              { kind: 'quiet', icon: 'reset' },
            ),
          ),
        !inRoom &&
          h(
            'div.row',
            !onClaude &&
              my?.s > 0 &&
              btn(
                'Send my scores',
                () => share(`These are my PhysioQuest scores, ${my.s} points so far. Open the link to put me on your leaderboard.`, scoresLink()),
                { icon: 'send' },
              ),
            l.length > 1 && btn('Save as a table', () => csv(l), { icon: 'note' }),
            !onClaude &&
              Object.keys(S.table).length > 0 &&
              btn(
                'Empty the table',
                async () => {
                  if (
                    await ask('Remove everyone but you?', 'Your own scores stay. Others come back when you share a room again.', 'Remove', 'Keep')
                  ) {
                    forget();
                    draw();
                  }
                },
                { kind: 'quiet', icon: 'bin' },
              ),
          ),
        !inRoom &&
          h(
            'p.muted.small',
            onClaude
              ? 'This table is shared by everyone who can contribute to this page. Set a nickname under your picture if you do not want your account name here.'
              : 'There is no central server. The table lives on your device and grows when you share a room or open somebody’s link: a tutor who opens the same class again collects everyone’s newest scores.',
          ),
      ].filter(Boolean),
    );
    for (const e of rows()) e.scrollLeft = at.get(e.getAttribute('aria-label')) || 0;
    if (was) [...box.querySelectorAll('button,a')].find(e => e.textContent === was)?.focus({ preventScroll: true });
  }
  const go = s => {
    scope = s;
    draw();
  };
  const listen = () => {
    off?.();
    off = net.room?.onPeople(() => draw());
  };
  const un = net.onChange(() => {
    listen();
    if (net.room) scope = 'room';
    draw();
  });
  return {
    title: 'Leaderboard',
    node: box,
    mounted() {
      listen();
      draw();
      board.all().then(got => got && !gone && draw());
    },
    cleanup() {
      gone = true;
      off?.();
      un();
      document.querySelector('.party')?.remove();
    },
  };
}
/* the end of a class: three on the podium, red cells raining */
function celebrate(l) {
  document.querySelector('.party')?.remove();
  if (!l.length) return;
  const my = l.find(x => x.me),
    p = h(
      'div.party',
      { role: 'dialog', 'aria-label': 'The podium' },
      h(
        'div.rain',
        { 'aria-hidden': 'true' },
        Array.from({ length: 26 }, (_, i) =>
          h('img', {
            src: `art/rbc${i % 3}.webp`,
            alt: '',
            style: {
              left: `${(i * 37) % 100}%`,
              width: `${22 + ((i * 13) % 26)}px`,
              'animation-delay': `${-((i * 7) % 50) / 10}s`,
              'animation-duration': `${4.5 + ((i * 11) % 40) / 10}s`,
            },
          }),
        ),
      ),
      h('h1', l[0].me ? 'You won!' : `${l[0].n} wins!`),
      podium(l, true),
      my && !l.slice(0, 3).includes(my) && h('p.goal', `You came ${place(my.i)} with ${n0(my.s)} points.`),
      btn('See the whole table', () => p.remove(), { kind: 'red' }),
    );
  document.body.append(p);
  snd.win();
  p.querySelector('.btn').focus({ preventScroll: true });
}

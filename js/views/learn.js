import { h, icon, plate, S as T } from '../ui.js';
import { MODULES, mod, loadModule, missing } from '../content.js';
import { S, done, due, today } from '../store.js';
import { card, nextLesson } from './body.js';
import { LABS } from '../labs/index.js';
import { GAMES } from '../games/index.js';
export const LINK = {
    cells: ['membrane', 'chain'],
    nerve: ['ap', 'pilot'],
    muscle: ['muscle', 'build'],
    brain: ['self', 'rescue'],
    senses: ['self', 'hunt'],
    hormones: ['glucose', 'pilot'],
    blood: ['oxygen', 'guard'],
    heart: ['heart', 'route'],
    vessels: ['pressure', 'route'],
    lungs: ['spiro', 'route'],
    kidney: ['nephron', 'sort'],
    gut: ['glucose', 'build'],
    life: ['cycle', 'chain'],
    whole: ['acid', 'rescue'],
  },
  MORE = { heart: ['ecg', 'listen'], lungs: ['oxygen'], kidney: ['acid'] };
export async function view(r) {
  return r.v === 'm' ? modulePage(r.id) : r.v === 's' ? sheetPage(r.id) : list();
}
async function list() {
  const lines = [...new Set(MODULES.map(m => m.line))],
    sub = {
      Foundations: 'Cells, electricity and pull',
      Control: 'Who decides, and how fast',
      Transport: 'Getting oxygen to the last cell',
      Supply: 'Fuel in, waste out, life on',
    },
    n = done(),
    nx = await nextLesson();
  return {
    title: 'Learn',
    node: h(
      'div.pad.stack',
      h('h1', 'Fourteen systems, one body'),
      h('p.muted', `${n} of 56 lessons finished. Each lesson takes about eight minutes, and the model acts it out as you read.`),
      h('div.bar', { style: { '--w': (n / 56) * 100 + '%', 'max-width': '420px' } }, h('i')),
      nx && h('div', h('a.btn.red', { href: '#l-' + nx.key.replace('/', '-') }, n ? 'Continue: ' : 'Start: ', nx.title, icon('next'))),
      ways(),
      h(
        'div.mods',
        lines.flatMap(l => [h('div.linehead', h('h2', l), h('p', sub[l])), ...MODULES.filter(m => m.line === l).map(card)]),
      ),
    ),
  };
}
/* other ways into the same course */
export const ways = () => {
  const d = S.daily?.d === today(),
    miss = Object.keys(S.miss || {}).length,
    cards = due().length;
  return h(
    'nav.ways',
    { 'aria-label': 'More ways to learn' },
    [
      ['daily', 'flame', 'Today’s five', d ? `You had ${S.daily.s} of 5` : 'The same for everybody'],
      ['know', 'body', 'What you know', miss ? `${miss} weak ${miss === 1 ? 'spot' : 'spots'} to fix` : 'See it on your body'],
      cards > 0 && ['cards', 'cards', 'Flashcards', `${cards} ready now`],
      ['stories', 'note', 'True stories', 'With their sources'],
      ['examples', 'pen', 'Worked examples', 'Step by step'],
      ['words', 'type', 'Words', 'In plain language'],
      !cards && ['find', 'look', 'Search', 'Lessons, words, body'],
    ]
      .filter(Boolean)
      .map(([to, ic, a, b]) => h('a', { href: '#' + to }, icon(ic, 26), h('b', a), h('small', b))),
  );
};
const beatPath = i => ['M0 50H22l6-8 6 8h6l5 10 9-52 9 66 6-16h9', 'M0 50H20l6-9 6 9h8l5 8 9-46 9 60 6-14h9'][i % 2];
async function modulePage(id) {
  const m = mod(id);
  if (!m) throw missing('module ' + id);
  const M = await loadModule(id),
    isDone = l => S.lessons[l.key]?.done,
    now = M.lessons.find(l => !isDone(l)),
    [lab, game] = LINK[id],
    q = S.quiz[id];
  const labs = [lab, ...(MORE[id] || [])].filter(x => LABS[x]);
  return {
    title: M.title,
    node: h(
      'div',
      h(
        'section.modhero',
        plate(M.plate, ''),
        h(
          'div.t',
          h(
            'div',
            h(
              'a',
              {
                href: '#learn',
                style: { display: 'inline-flex', gap: '6px', 'align-items': 'center', 'text-decoration': 'none', 'min-height': '44px' },
              },
              icon('back', 20),
              'All systems',
            ),
          ),
          h('h1', M.title),
          h('p', { style: { 'font-size': '19px' } }, M.sub),
        ),
      ),
      h(
        'section.paper',
        h(
          'div.pad.stack',
          { style: { gap: '30px' } },
          h(
            'div',
            h('h2', 'Lessons'),
            h(
              'div.trace',
              M.lessons.map((l, i) => {
                const c = isDone(l) ? 'done' : l === now ? 'now' : '';
                const a = h('a' + (c ? '.' + c : ''), { href: `#l-${id}-${l.id}` });
                a.innerHTML = `<svg viewBox="0 0 78 100" preserveAspectRatio="none" aria-hidden="true"><path d="${beatPath(i)}"/></svg>`;
                a.append(h('div.tx', h('h3', l.title), T(l.hook, 'p')), h('span.m', c === 'done' ? icon('check', 20) : null, l.min + ' min'));
                return a;
              }),
            ),
          ),
          h(
            'div.stack',
            h('h2', 'You will be able to'),
            h(
              'ul.ticks',
              M.outcomes.map(o => h('li', icon('check'), T(o))),
            ),
          ),
          h(
            'div.stack',
            h('h2', 'Then use it'),
            h(
              'div.duo',
              h(
                'a.tile',
                { href: '#q-' + id },
                icon('trophy', 34),
                h('h3', 'Module quiz'),
                h('p', q ? `Best so far: ${Math.round(q.best * 100)}%` : 'Ten questions, mixed from all four lessons.'),
              ),
              labs.map(x => h('a.tile', { href: '#lab-' + x }, icon('labs', 34), h('h3', LABS[x].title), h('p', LABS[x].sub))),
              GAMES[game] && h('a.tile', { href: '#g-' + game }, icon('play', 34), h('h3', GAMES[game].title), h('p', GAMES[game].goal)),
              h(
                'a.tile',
                { href: '#s-' + id },
                icon('note', 34),
                h('h3', 'Revision sheet'),
                h('p', 'Key numbers and the short version of every lesson.'),
              ),
            ),
          ),
        ),
      ),
    ),
  };
}
async function sheetPage(id) {
  const M = await loadModule(id);
  return {
    title: M.title + ' revision',
    cls: 'paper',
    node: h(
      'div.pad.stack',
      { style: { gap: '26px', 'max-width': '900px' } },
      h('a', { href: '#m-' + id }, 'Back to ' + M.title),
      h('h1', M.title + ' on one page'),
      M.lessons.map(l =>
        h(
          'section.stack',
          h('h2', l.title),
          h(
            'ul.ticks',
            l.recap.map(r => h('li', icon('check'), T(r))),
          ),
          l.blocks
            .filter(b => b.t === 'key')
            .map(b =>
              h(
                'div.box',
                T(b.title, 'h3'),
                h(
                  'dl.keyrows',
                  b.rows.map(([a, c]) => h('div', T(a, 'dt'), T(c, 'dd'))),
                ),
              ),
            ),
        ),
      ),
    ),
  };
}

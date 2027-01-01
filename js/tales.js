// True stories and worked examples. In a lesson each stands where it belongs; here are also the pages that collect them.
import { h, icon, btn, P, S as T, reduced } from './ui.js';
import { loadAll } from './content.js';
const paras = l => l.map(P);
/* a true story: what happened first, then what it shows, because it is worth a guess */
export function tale(b, where) {
  const more = h(
      'div.stack',
      { hidden: true },
      h('h4', 'What it shows'),
      P(b.shows),
      b.src.length > 0 &&
        h(
          'p.src',
          b.src.length > 1 ? 'Sources: ' : 'Source: ',
          b.src.map(([n, u], i) => [i ? '; ' : '', u ? h('a', { href: u, target: '_blank', rel: 'noopener' }, n) : n]),
        ),
    ),
    show = btn('What does it show?', () => {
      show.remove();
      more.hidden = false;
      more.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    });
  const e = h(
    'section.box.tale',
    { 'aria-label': 'A true story' },
    h('p.kind', icon('note', 20), h('b', 'True story'), b.when && h('span', b.when)),
    h('h3', T(b.title)),
    paras(b.text),
    show,
    more,
    where,
  );
  e.shown = () => (more.hidden ? 0 : 1); // for reading together: how much is open, and how to open as much
  e.reveal = () => more.hidden && (show.remove(), (more.hidden = false));
  return e;
}
/* a worked example. The steps come one at a time, so that the reader can try each of them first */
export function example(b, where) {
  const ol = h('ol.steps'),
    end = h('div'),
    n = b.steps.length;
  let i = 0;
  const label = () => (next.querySelector('span').textContent = i ? (i < n ? 'Next step' : 'And what does it mean?') : 'Show the first step'),
    step = quiet => {
      if (i < n) {
        const li = h('li', { tabindex: -1 });
        li.append(T(b.steps[i++]));
        ol.append(li);
        label();
        if (!quiet) li.focus({ preventScroll: true });
      } else {
        end.append(P(b.end));
        end.className = 'endsum';
        row.remove();
      }
    },
    next = btn('Show the first step', () => step()),
    all = btn(
      'Show all',
      () => {
        while (i < n) step(true);
        step();
      },
      { kind: 'quiet' },
    ),
    row = h('div.row', next, all);
  const e = h(
    'section.box.exa',
    { 'aria-label': 'Worked example' },
    h('p.kind', icon('pen', 20), h('b', 'Work it out')),
    h('h3', T(b.title)),
    paras(b.text),
    ol,
    end,
    row,
    where,
  );
  e.shown = () => i + (row.isConnected ? 0 : 1);
  e.reveal = k => {
    while (row.isConnected && e.shown() < k) step(true);
  };
  return e;
}
const link = (M, L) => h('a.more', { href: `#l-${M.id}-${L.id}` }, icon('learn', 20), `${M.title}: ${L.title}`);
async function collect(kind) {
  const all = await loadAll();
  return all.flatMap(M => M.lessons.flatMap(L => L.blocks.filter(b => b.t === kind).map(b => ({ b, M, L }))));
}
const page = (title, lead, l, draw) => ({
  title,
  cls: 'paper',
  node: h(
    'div.pad.stack',
    { style: { 'max-width': '760px', gap: '24px' } },
    h('a', { href: '#learn' }, 'Back to Learn'),
    h('h1', title),
    h('p.muted', lead),
    l.map(({ b, M, L }) => h('div.tale-row', draw(b, link(M, L)))),
  ),
});
export const storiesPage = async () => {
  const l = await collect('story');
  return page('True stories', `${l.length} things that really happened, each with its source. Guess what it shows before you look.`, l, tale);
};
export const examplesPage = async () => {
  const l = await collect('example');
  return page(
    'Worked examples',
    `${l.length} sums that physiology is made of. Try each step before you open it: that is where the learning happens.`,
    l,
    example,
  );
};

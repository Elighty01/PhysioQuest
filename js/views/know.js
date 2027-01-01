// "What you know": the body in the colours of what sits firmly and what does not, and the way to the weak spots.
import { h, icon, btn, plate } from '../ui.js';
import { stage, noThree } from '../stage.js';
import { S, due } from '../store.js';
import { knowAll, LEVELS } from '../know.js';
import { MODULES } from '../content.js';
/* which part of the body shows which module */
const PARTS = {
  heart: ['heart'],
  vessels: ['arteries', 'veins'],
  lungs: ['lung_l', 'lung_r', 'airways'],
  brain: ['brain'],
  nerve: ['spinal_cord', 'nerves'],
  senses: ['eyes'],
  kidney: ['kidney_l', 'kidney_r', 'ureters', 'bladder'],
  gut: ['stomach', 'oesophagus', 'liver', 'gallbladder', 'bile_duct', 'small_intestine', 'large_intestine'],
  hormones: ['pancreas', 'thyroid', 'adrenals', 'pituitary'],
  blood: ['spleen', 'thymus'],
  life: ['pelvis'],
};
const OF = Object.fromEntries(Object.entries(PARTS).flatMap(([m, l]) => l.map(p => [p, m])));
export async function view() {
  const all = await knowAll(),
    got = all.filter(m => m.level),
    missed = Object.keys(S.miss || {}).length,
    ready = due().length,
    weak = [...got].sort((a, b) => a.v - b.v)[0];
  const st = h('div.stage.knowst', plate('hero', '', 'still'), h('div.load', h('i'))),
    row = m =>
      h(
        'a.knowrow',
        { href: '#m-' + m.id, 'data-m': m.id },
        h('i.sw', { style: { background: LEVELS[m.level][1] } }),
        h('span', h('b', m.title), h('small', LEVELS[m.level][0])),
        h(
          'span.bar',
          { role: 'img', 'aria-label': `${Math.round(m.v * 100)}%`, style: { '--w': m.v * 100 + '%' } },
          h('i', { style: { background: LEVELS[m.level][1] } }),
        ),
      );
  const list = h('div.knowlist', [...got].sort((a, b) => a.v - b.v).map(row), all.filter(m => !m.level).map(row));
  return {
    title: 'What you know',
    node: h(
      'div.lab',
      st,
      h(
        'div.panel',
        { style: { gap: '20px' } },
        h(
          'a',
          { href: '#learn', style: { display: 'inline-flex', gap: '6px', 'align-items': 'center', 'min-height': '44px', width: 'max-content' } },
          icon('back', 20),
          'Back to Learn',
        ),
        h('h1', 'What you know'),
        h(
          'p.muted',
          got.length
            ? `${got.length} of ${MODULES.length} systems begun. ${weak && weak.level < 3 ? `Weakest at the moment: ${weak.title}.` : 'All of them are strong. Keep the cards going.'}`
            : 'Nothing here yet. Finish a lesson, and its organs light up on this body: red is shaky, yellow is getting there, green is strong.',
        ),
        h(
          'div.row.legend',
          LEVELS.slice(1).map(([n, c]) => h('span', h('i.sw', { style: { background: c } }), n)),
        ),
        h(
          'div.row',
          (got.length > 0 || missed > 0) &&
            h(
              'a.btn.red',
              { href: '#weak' },
              icon('pulse', 20),
              missed ? `Practise ${missed} weak ${missed === 1 ? 'spot' : 'spots'}` : 'Practise where it is weakest',
            ),
          ready > 0 && h('a.btn', { href: '#cards' }, icon('cards', 20), `${ready} ${ready === 1 ? 'card' : 'cards'} ready`),
          !got.length && h('a.btn.red', { href: '#learn' }, 'Pick a lesson'),
        ),
        list,
        h('p.muted.small', 'A finished lesson counts a little over half. The rest comes when its flashcards come back and you still know them.'),
      ),
    ),
    mounted() {
      const begin = () => {
        if (!stage.mount(st, { scrolls: innerWidth < 900, onPick: n => n && lit(OF[n.replace(/__\w+$/, '')]), tagTop: 20 })) {
          st.querySelector('.load')?.remove();
          noThree(st);
          return;
        }
        const tint = {};
        for (const [m, l] of Object.entries(PARTS)) {
          const k = all.find(x => x.id === m);
          if (k?.level) for (const p of l) tint[p] = LEVELS[k.level][1];
        }
        const glass = ['skin', ...Object.keys(OF).filter(p => !tint[p] || /^lung|intestine|stomach/.test(p))]; // what lies in front stays clear, so that the heart and the kidneys can be seen
        stage
          .show(
            'body',
            {
              view: { dir: [0.1, -1, 0.04], at: [0, 0, 0.45], dist: 2.9 },
              hide: ['muscles', 'pelvis'].filter(p => !tint[p]),
              ghost: glass,
              tint,
              auto: 0.5,
              live: { beat: 60, breathe: 12 },
            },
            p => {
              const i = st.querySelector('.load i');
              if (i) i.style.width = p * 100 + '%';
            },
          )
          .then(m => {
            if (!m) return;
            st.querySelector('.still')?.remove();
            st.querySelector('.load')?.remove();
          })
          .catch(() => st.querySelector('.load')?.remove());
      };
      if (S.set.saver) {
        const b = btn('Show it on the body', () => (b.remove(), begin()), { icon: 'body' });
        b.classList.add('ask3d');
        st.append(b);
        st.querySelector('.load').style.opacity = 0;
      } else begin();
    },
    cleanup() {
      stage.unmount(st);
    },
  };
  /* a tap on an organ: its row in the list */
  function lit(m) {
    const r = m && list.querySelector(`[data-m="${m}"]`);
    if (!r) return;
    for (const x of list.children) x.classList.toggle('on', x === r);
    r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

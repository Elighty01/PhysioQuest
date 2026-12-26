import { h, icon, plate } from '../ui.js';
import { LABS } from '../labs/index.js';
import { S, once } from '../store.js';
import { stage, noThree } from '../stage.js';
import { missing } from '../content.js';
import { partInfo } from '../models.js';
export async function view(r) {
  if (r.v === 'labs')
    return {
      title: 'Labs',
      node: h(
        'div.pad.stack',
        h('h1', 'Labs you can’t break'),
        h('p.muted', 'Every lab is a working model. Push it too far on purpose: that is how physiology was discovered.'),
        h(
          'div.mods',
          Object.entries(LABS).map(([id, l]) => {
            const n = (S.labs['mis:' + id] || []).length;
            return h(
              'a.mod',
              { href: '#lab-' + id },
              plate(l.plate, ''),
              n > 0 && h('span.n', `${n} goal${n > 1 ? 's' : ''} reached`),
              h('div.t', h('h3', l.title), h('p', l.sub)),
            );
          }),
        ),
      ),
    };
  const L = Object.hasOwn(LABS, r.id) && LABS[r.id];
  if (!L) throw missing('lab ' + r.id);
  const lab = (await L.load()).labs[r.id]();
  once('labs', r.id, 10, 'new lab');
  const st = L.model && h('div.stage', plate(L.plate, '', 'still'), h('div.load', h('i')));
  let info,
    on = false,
    gone = false;
  const begin = () => {
    if (gone) return; // the reader left before the model arrived
    if (on) lab.stop?.();
    on = true;
    lab.start?.();
  };
  const node = h(
    'div.lab' + (L.model ? '' : '.flat'),
    st,
    h(
      'div',
      h(
        'div.panel',
        { style: { 'padding-bottom': 0 } },
        h(
          'a',
          { href: '#labs', style: { display: 'inline-flex', gap: '6px', 'align-items': 'center', 'min-height': '44px', width: 'max-content' } },
          icon('back', 20),
          'All labs',
        ),
        h('h1', L.title),
        h('p.muted', L.sub),
      ),
      lab.node,
    ),
  );
  return {
    title: L.title,
    node,
    mounted() {
      const go = () => {
        begin(); // numbers and graphs at once; the model joins in when it arrives
        if (
          st &&
          stage.mount(st, {
            scrolls: innerWidth < 900,
            onPick: n => {
              info?.remove();
              const p = n && partInfo(n, stage.model.name);
              if (p)
                st.append(
                  (info = h(
                    'div.info',
                    { role: 'status' },
                    h('h3', p[0]),
                    h('p', p[1]),
                    h('button.icon', { type: 'button', 'aria-label': 'Close', onclick: () => info.remove() }, icon('close')),
                  )),
                );
            },
          })
        ) {
          stage
            .show(L.model, { ...L.st, auto: 0 }, p => {
              const i = st.querySelector('.load i');
              if (i) i.style.width = p * 100 + '%';
            })
            .then(m => {
              if (!m) return;
              st.querySelector('.still')?.remove();
              st.querySelector('.load')?.remove();
              begin();
            })
            .catch(e => console.error(e));
        } else if (st) {
          st.querySelector('.load')?.remove();
          noThree(st);
        }
      };
      go();
    },
    cleanup() {
      gone = true;
      if (on) lab.stop?.();
      st && stage.unmount(st);
    },
  };
}

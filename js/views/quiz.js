import { h, icon, btn, shuffle, put, S as T } from '../ui.js';
import { loadModule } from '../content.js';
import { S, save, gain } from '../store.js';
import { series } from '../ask.js';
import * as snd from '../sound.js';
export async function view({ id }) {
  const M = await loadModule(id),
    box = h('div.stack', { style: { gap: '22px' } }),
    node = h(
      'div.pad',
      { style: { 'max-width': '760px' } },
      h('div.stack', h('a', { href: '#m-' + id }, 'Back to ' + M.title), h('h1', M.title + ' quiz'), box),
    );
  let ok = 0,
    miss = [];
  const start = () => {
    const by = shuffle(M.lessons).flatMap(l => shuffle(l.qs.filter(q => q.kind !== 'tap')).slice(0, 3)),
      qs = shuffle(by).slice(0, 10);
    series(box, qs, {
      end: got => {
        ok = got.filter(Boolean).length;
        miss = qs.filter((q, i) => !got[i]);
        end(qs.length);
      },
    });
  };
  const end = t => {
    const p = ok / t,
      old = S.quiz[id]?.best || 0;
    if (p > old) {
      S.quiz[id] = { best: p, at: Date.now() };
      save();
      gain(Math.round((p - old) * 80), 'quiz');
    }
    if (p >= 0.8) snd.win();
    put(
      box,
      h('h2', `${ok} of ${t}`),
      h(
        'p',
        p === 1
          ? 'Perfect. This system is yours.'
          : p >= 0.8
            ? 'Strong. Look at the ones you missed and it is done.'
            : p >= 0.5
              ? 'A good base. Go back to the lessons below, then try again.'
              : 'Not yet. Read the lessons once more with the model; it sticks better the second time.',
      ),
      miss.length > 0 &&
        h(
          'div.stack',
          h('h3', 'Worth another look'),
          h(
            'ul.ticks',
            miss.map(q => h('li', icon('back'), h('a', { href: '#l-' + q.lesson.replace('/', '-') }, T(q.q)))),
          ),
        ),
      h('div.row', btn('Try again', start, { icon: 'reset' }), h('a.btn.red', { href: '#m-' + id }, 'Back to the module')),
    );
  };
  start();
  return { title: M.title + ' quiz', cls: 'paper', node };
}

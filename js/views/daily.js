// Today’s five: the same five questions for everybody, one try counts. And practice on the weak spots. Both are a row of questions.
import { h, icon, btn, put, shuffle, rng, S as T } from '../ui.js';
import { loadAll, mod } from '../content.js';
import { S, save, gain, today } from '../store.js';
import { series } from '../ask.js';
import { weakest } from '../know.js';
import { share } from './play.js';
import * as snd from '../sound.js';
export const view = r => (r.v === 'weak' ? weak() : daily());
const page = (title, lead, box, back = '#learn') => ({
  title,
  cls: 'paper',
  node: h(
    'div.pad',
    { style: { 'max-width': '760px' } },
    h('div.stack', h('a', { href: back }, 'Back to Learn'), h('h1', title), lead && h('p.muted', lead), box),
  ),
});
/* five systems, one question from each, chosen by the date alone */
async function five(d) {
  const rnd = rng('five' + d),
    all = await loadAll();
  if (all.length < 14) throw new Error('The lessons did not load');
  return shuffle(all, rnd)
    .slice(0, 5)
    .map(M => {
      const l = M.qs.filter(q => ['choice', 'tf'].includes(q.kind));
      return l[Math.floor(rnd() * l.length)];
    });
}
const dots = g =>
  h(
    'div.dots',
    { role: 'img', 'aria-label': `${g.filter(Boolean).length} of 5 right` },
    g.map(x => h('i' + (x ? '.ok' : '.no'), icon(x ? 'check' : 'close', 20))),
  );
const WORDS = ['Tomorrow is another day', 'A start', 'Nearly halfway', 'Solid', 'Very good', 'All five'];
async function daily() {
  const d = today(),
    qs = await five(d),
    box = h('div.stack', { style: { gap: '22px' } }),
    nice = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const play = () =>
    series(box, qs, {
      above: q => h('p.muted', mod(q.mod).title),
      last: 'See your day',
      end: got => {
        if (S.daily?.d !== d) {
          const s = got.filter(Boolean).length;
          S.daily = { d, s, g: got.map(Number) };
          save();
          gain(10 + s * 4, 'today’s five');
          s > 3 ? snd.win() : snd.good();
        }
        result();
      },
    });
  const result = () => {
    const { s, g } = S.daily,
      text = `PhysioQuest, ${nice}: ${s} of 5  ${g.map(x => (x ? '●' : '○')).join('')}  Your turn:`;
    put(
      box,
      h('h2', `${s} of 5. ${WORDS[s]}`),
      dots(g),
      h(
        'p',
        s < 5
          ? 'The ones you missed are in your flashcards now, and will come back. The next five arrive at midnight.'
          : 'The next five arrive at midnight.',
      ),
      h(
        'div.row',
        btn('Send it to a friend', () => share(text, location.href.split('#')[0] + '#daily'), { kind: 'red', icon: 'send' }),
        btn('Go through them again', play, { icon: 'reset' }),
      ),
    );
  };
  S.daily?.d === d && S.daily.g ? result() : play();
  return page('Today’s five', `${nice}. Everybody gets the same five, and the first try counts.`, box);
}
async function weak() {
  const box = h('div.stack', { style: { gap: '22px' } });
  async function start() {
    const before = { ...S.miss },
      qs = await weakest();
    if (qs.length < 3) {
      put(
        box,
        h('p', 'There is not enough to practise yet. Finish a lesson or two, and this page picks the questions that you need most.'),
        h('div.row', h('a.btn.red', { href: '#learn' }, 'Pick a lesson')),
      );
      return;
    }
    series(box, qs, {
      above: q => h('p.muted', h('a', { href: '#l-' + q.lesson.replace('/', '-') }, mod(q.mod).title), before[q.key] ? ', missed before' : ''),
      end: got => {
        const ok = got.filter(Boolean).length,
          won = qs.filter((q, i) => got[i] && before[q.key]).length,
          miss = qs.filter((q, i) => !got[i]);
        if (ok) gain(ok * 3, 'practice');
        ok > qs.length * 0.7 ? snd.win() : snd.good();
        put(
          box,
          h('h2', `${ok} of ${qs.length}`),
          h(
            'p',
            won
              ? `${won} weak ${won === 1 ? 'spot is' : 'spots are'} gone.`
              : ok === qs.length
                ? 'Nothing weak in there.'
                : 'These will come back in your flashcards.',
          ),
          miss.length > 0 &&
            h(
              'div.stack',
              h('h3', 'Read these again'),
              h(
                'ul.ticks',
                miss.map(q => h('li', icon('back'), h('a', { href: '#l-' + q.lesson.replace('/', '-') }, T(q.q)))),
              ),
            ),
          h('div.row', btn('Ten more', start, { kind: 'red', icon: 'next' }), h('a.btn', { href: '#know' }, 'What you know')),
        );
      },
    });
  }
  await start();
  return page('Weak spots', 'The questions you missed come first, then the ones you have known for the shortest time.', box);
}

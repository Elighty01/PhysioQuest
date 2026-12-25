// Experiments on your own body. Nothing is recorded except your best results, on this device.
import { h, btn, S as T, clamp, pickOne, shuffle, icon } from '../ui.js';
import { S, save, once } from '../store.js';
import * as snd from '../sound.js';
import { loop } from './kit.js';
const note = (k, v, low = true) => {
  S.self ||= {};
  if (S.self[k] == null || (low ? v < S.self[k] : v > S.self[k])) S.self[k] = v;
  once('labs', 'self', 25, 'experiment');
  save();
};
const sec = (t, d, ...k) => h('section.box', { style: { background: 'var(--drape2)', color: 'var(--bone)' } }, h('h2', t), T(d, 'p'), ...k);
export const labs = {
  self() {
    const stops = [];
    /* blind spot */ const bs = (() => {
      const f = h('div', { style: { position: 'relative', height: '150px', background: '#f6f4ec', 'border-radius': '14px', overflow: 'hidden' } }),
        plus = h(
          'b',
          { style: { position: 'absolute', left: '7%', top: '50%', translate: '0 -50%', font: '700 34px/1 var(--disp)', color: '#052f2f' } },
          '+',
        ),
        dot = h('i', {
          style: {
            position: 'absolute',
            top: '50%',
            left: '84%',
            width: '26px',
            height: '26px',
            'border-radius': '50%',
            background: '#d3341f',
            translate: '-50% -50%',
          },
        });
      f.append(plus, dot);
      const out = h('p', { 'aria-live': 'polite' });
      return sec(
        'Find your blind spot',
        'Close your **left** eye. With your right eye, stare at the cross. Start with your nose close to the screen, and slowly move back until the red dot vanishes.',
        f,
        h(
          'div.row',
          btn(
            'It vanished!',
            () => {
              snd.good();
              note('blind', 1);
              out.replaceChildren(
                T(
                  'That is your **optic disc**: a spot with no rods or cones, where a million nerve fibres leave the eye. Your brain painted the gap with the background colour. It does this all day.',
                ),
              );
            },
            { kind: 'red' },
          ),
          btn('Swap eyes', () => {
            const l = plus.style.left === '7%';
            plus.style.left = l ? '88%' : '7%';
            dot.style.left = l ? '16%' : '84%';
          }),
        ),
        out,
      );
    })();
    /* reaction */ const rt = (() => {
      let st = 'idle',
        t0,
        tm,
        list = [],
        mode = 'light';
      const pad = h(
          'button',
          {
            type: 'button',
            style: {
              width: '100%',
              height: '170px',
              border: 0,
              'border-radius': '16px',
              background: '#022c2c',
              color: '#fff',
              font: '800 26px/1.1 var(--disp)',
              'touch-action': 'manipulation',
            },
          },
          'Tap to start',
        ),
        out = h(
          'p',
          { 'aria-live': 'polite' },
          S.self?.light
            ? `Your best so far: ${S.self.light} ms by eye${S.self.sound ? `, ${S.self.sound} ms by ear` : ''}.`
            : 'Most people need 200–300 ms.',
        );
      const set = (s, t, c) => {
          st = s;
          pad.textContent = t;
          pad.style.background = c;
        },
        arm = () => {
          set('wait', mode === 'light' ? 'Wait for red…' : 'Close your eyes and listen…', '#0b6a64');
          tm = setTimeout(
            () => {
              if (mode === 'light') set('go', 'Now!', '#d3341f');
              else {
                st = 'go';
                snd.tone(880, 0.12, 0.3);
              }
              t0 = performance.now();
            },
            1300 + Math.random() * 2600,
          );
        };
      pad.addEventListener('pointerdown', e => {
        e.preventDefault();
        snd.audio();
        if (st === 'idle' || st === 'done') {
          list = [];
          arm();
        } else if (st === 'wait') {
          clearTimeout(tm);
          set('done', 'Too early! Tap to start again', '#7a5a00');
        } else if (st === 'go') {
          const r = Math.round(performance.now() - t0);
          list.push(r);
          if (list.length < 5) {
            set('pause', r + ' ms', '#022c2c');
            setTimeout(arm, 700);
          } else {
            const a = Math.round([...list].sort((x, y) => x - y)[2]);
            note(mode, a);
            set('done', `${a} ms`, '#022c2c');
            out.replaceChildren(
              T(
                `Middle of five tries: **${a} ms**. ${mode === 'light' ? 'Light must be turned into chemistry in the retina first, then travel to the back of your brain, to the front, and down to your hand.' : 'Sound is usually about 40 ms faster than light, because hair cells work mechanically and rods and cones need chemistry.'} Screens and phones add 20–60 ms.`,
              ),
            );
          }
        }
      });
      stops.push(() => clearTimeout(tm));
      return sec(
        'How fast are your nerves?',
        'Tap as soon as the panel turns red. Five tries. Then do it by ear.',
        pad,
        h(
          'div.row',
          btn('By eye', () => {
            mode = 'light';
            clearTimeout(tm);
            set('idle', 'Tap to start', '#022c2c');
          }),
          btn('By ear', () => {
            mode = 'sound';
            clearTimeout(tm);
            set('idle', 'Tap to start, then listen', '#022c2c');
          }),
        ),
        out,
      );
    })();
    /* pulse */ const pu = (() => {
      let ts = [];
      const big = h('b.num', { style: { 'font-size': '54px' } }, '– –'),
        out = h('p', { 'aria-live': 'polite' }),
        pad = h(
          'button.btn.red.wide',
          { type: 'button', style: { 'min-height': '84px', 'font-size': '21px' } },
          icon('heart', 28),
          'Tap with every beat',
        );
      pad.addEventListener('pointerdown', () => {
        const n = performance.now();
        if (ts.length && n - ts.at(-1) > 2600) ts = [];
        ts.push(n);
        if (ts.length > 20) ts.shift();
        if (ts.length > 3) {
          const r = Math.round((60000 * (ts.length - 1)) / (ts.at(-1) - ts[0]));
          big.textContent = r;
          if (ts.length > 9) {
            note('pulse', r);
            const iv = ts.slice(1).map((t, i) => t - ts[i]),
              m = iv.reduce((a, b) => a + b) / iv.length,
              sd = Math.sqrt(iv.reduce((a, b) => a + (b - m) ** 2, 0) / iv.length);
            out.replaceChildren(
              T(
                `About **${r} beats a minute**. ${r < 60 ? 'Slow and steady, as in many trained people.' : r <= 100 ? 'Within the usual resting range of 60–100.' : 'Fast. Have you just moved, or had coffee?'} Now stand up quickly and measure again: the jump is your baroreflex at work. This is a game, not a medical device. If your pulse worries you, or you feel unwell, see a clinician.`,
              ),
            );
          }
        }
      });
      return sec(
        'Take your own pulse',
        'Put two fingers on the thumb side of your wrist, or beside your windpipe. Tap the button in time with it, at least ten beats.',
        big,
        pad,
        out,
      );
    })();
    /* afterimage */ const ai = (() => {
      const f = h('div', {
          style: { display: 'grid', 'place-items': 'center', height: '230px', background: '#f6f4ec', 'border-radius': '14px', position: 'relative' },
        }),
        heart = () => {
          const s = icon('heart', 150);
          s.style.cssText = 'fill:#e02b14;stroke:none';
          return s;
        },
        dot = h('i', { style: { position: 'absolute', width: '9px', height: '9px', 'border-radius': '9px', background: '#052f2f' } }),
        out = h('p', { 'aria-live': 'polite' });
      let tm;
      const b = btn(
        'Start: stare at the dot',
        () => {
          b.disabled = true;
          let n = 20;
          const go = () => {
            b.querySelector('span').textContent = n > 0 ? `Keep staring… ${n}` : 'Look at the white!';
            if (n-- > 0) tm = setTimeout(go, 1000);
            else {
              f.replaceChildren(dot);
              snd.beep();
              note('after', 1);
              out.replaceChildren(
                T(
                  'Did a **blue-green heart** appear? Your red cones are tired, so white looks like white minus red. That colour is why surgeons wear green or teal: after staring at blood, the ghost disappears into the cloth. It is also why this app is teal.',
                ),
              );
              tm = setTimeout(() => {
                f.replaceChildren(heart(), dot);
                b.disabled = false;
                b.querySelector('span').textContent = 'Once more';
              }, 11000);
            }
          };
          go();
        },
        { kind: 'red', icon: 'eye' },
      );
      f.append(heart(), dot);
      stops.push(() => clearTimeout(tm));
      return sec(
        'Why surgeons wear teal',
        'Stare at the dot in the red heart for 20 seconds without moving your eyes. Then look at the empty space.',
        f,
        b,
        out,
      );
    })();
    /* stroop */ const sp = (() => {
      const CO = { red: '#ff6a52', blue: '#8f98ff', yellow: '#ffd24a', green: '#7fe09b' },
        N = Object.keys(CO);
      let run = 0,
        i = 0,
        t0,
        res = { m: [], x: [] },
        cur;
      const w = h('b.num', { style: { 'font-size': '56px', 'min-height': '62px', display: 'block', 'text-align': 'center' } }, 'Ready?'),
        out = h('p', { 'aria-live': 'polite' }),
        keys = h(
          'div',
          { style: { display: 'grid', 'grid-template-columns': 'repeat(2,1fr)', gap: '8px' } },
          N.map(n => h('button.btn', { type: 'button', onclick: () => hit(n) }, n)),
        );
      const next = () => {
          if (i >= 16) {
            run = 0;
            const md = a => {
                a = [...a].sort((x, y) => x - y);
                return a[a.length >> 1] || 0;
              },
              a = md(res.m),
              b = md(res.x);
            w.textContent = `+${Math.round(b - a)} ms`;
            w.style.color = '#fff';
            note('stroop', Math.round(b - a));
            out.replaceChildren(
              T(
                `Matching words: **${Math.round(a)} ms**. Clashing words: **${Math.round(b)} ms**. Reading is so automatic that your frontal lobe has to hold it back, and that takes time.`,
              ),
            );
            return;
          }
          const same = i % 2 === 0,
            word = pickOne(N),
            col = same ? word : pickOne(N.filter(n => n !== word));
          cur = { col, same };
          w.textContent = word;
          w.style.color = CO[col];
          t0 = performance.now();
          i++;
        },
        hit = n => {
          if (!run) return;
          if (n === cur.col) {
            (cur.same ? res.m : res.x).push(performance.now() - t0);
            snd.tick();
          } else snd.bad();
          next();
        };
      return sec(
        'Can you stop yourself reading?',
        'Tap the **colour of the ink**, not the word.',
        w,
        keys,
        btn(
          'Start 16 words',
          () => {
            run = 1;
            i = 0;
            res = { m: [], x: [] };
            out.textContent = '';
            next();
          },
          { kind: 'red' },
        ),
        out,
      );
    })();
    const node = h('div.panel', { style: { 'max-width': '760px' } }, bs, rt, pu, ai, sp);
    return {
      node,
      start() {},
      stop() {
        stops.forEach(f => f());
      },
    };
  },
};

// One question, five kinds: choice, true or false, number, put in order, and tap it on the 3D model.
import { h, icon, btn, put, shuffle, rng, S as T } from './ui.js';
import { S, gain, missed, mended } from './store.js';
import { stage } from './stage.js';
import { partName } from './models.js';
import * as snd from './sound.js';
const XP = 6;
export function question(q, { onDone, n, quiet, seed, tap } = {}) {
  const box = h('section.q', { 'aria-label': 'Question' }),
    out = h('div', { 'aria-live': 'polite' });
  let tries = 0,
    over = false;
  const title = T(q.q, 'h3');
  if (n) title.prepend(`${n}. `);
  const finish = (ok, extra) => {
    if (over) return;
    over = true;
    ok ? snd.good() : snd.bad();
    out.replaceChildren(
      h(
        'div.ex.' + (ok ? 'ok' : 'no'),
        h('b', ok ? (tries ? 'Got there' : 'Right') : 'Not this time'),
        extra && T(extra, 'p'),
        q.why && T(q.why, 'p'),
      ),
    );
    if (ok && !tries && !quiet && !S.ans[q.key]) {
      S.ans[q.key] = 1;
      gain(XP, '');
    }
    if (!quiet) {
      if (!ok) missed(q);
      else if (!tries) mended(q.key);
    }
    onDone?.(ok && !tries, q);
  };
  if (q.kind === 'choice' || q.kind === 'tf') {
    const opts = q.kind === 'tf' ? ['True', 'False'] : shuffle(q.opts, rng(seed || q.key)),
      right = q.kind === 'tf' ? (q.ans ? 'True' : 'False') : q.right,
      bs = opts.map(o =>
        h(
          'button.opt',
          {
            type: 'button',
            onclick: () => {
              if (over) return;
              const ok = o === right;
              bs.forEach((b, i) => {
                b.disabled = true;
                if (opts[i] === right) {
                  b.classList.add('ok');
                  b.firstChild.replaceWith(icon('check'));
                } else if (b === bs[opts.indexOf(o)] && !ok) {
                  b.classList.add('no');
                  b.firstChild.replaceWith(icon('close'));
                } else b.classList.add('dimm');
              });
              finish(ok);
            },
          },
          h('i'),
          T(o),
        ),
      );
    box.append(title, h('div.opts', bs), out);
  } else if (q.kind === 'num') {
    const id = 'n' + q.key.replace(/\W/g, ''),
      i = h('input', { type: 'number', id, step: 'any', inputmode: 'decimal', placeholder: 'Your answer' }),
      go = () => {
        const v = parseFloat(i.value);
        if (isNaN(v) || over) return;
        const ok = Math.abs(v - q.ans) <= q.tol + 1e-9;
        if (ok || tries >= 1) {
          i.disabled = b.disabled = true;
          if (!ok) tries = 0;
          finish(ok, ok ? '' : `The answer is **${q.ans}${q.unit ? ' ' + q.unit : ''}**.`);
        } else {
          tries++;
          out.replaceChildren(h('p.muted', v > q.ans ? 'Too high. One more try.' : 'Too low. One more try.'));
          snd.tick();
        }
      },
      b = btn('Check', go);
    i.onkeydown = e => e.key === 'Enter' && go();
    box.append(h('label', { for: id }, title), h('div.say', h('div.row', { style: { 'flex-wrap': 'nowrap' } }, i, q.unit && h('b', q.unit)), b), out);
  } else if (q.kind === 'order') {
    let list = shuffle(q.items, rng(q.key + 'o'));
    if (list.join() === q.items.join()) list = [...list.slice(1), list[0]];
    const ol = h('ol.ord'),
      draw = f => {
        ol.replaceChildren(
          ...list.map((t, i) =>
            h(
              'li' + (over ? (t === q.items[i] ? '.ok' : '.no') : ''),
              h('b', i + 1),
              T(t),
              h('button.icon', { type: 'button', disabled: over || !i, 'aria-label': `Move up: ${t}`, onclick: () => mv(i, -1) }, icon('down')),
              h(
                'button.icon',
                { type: 'button', disabled: over || i === list.length - 1, 'aria-label': `Move down: ${t}`, onclick: () => mv(i, 1) },
                icon('down'),
              ),
            ),
          ),
        );
        ol.querySelectorAll('li>button:nth-of-type(1) svg').forEach(s => (s.style.transform = 'rotate(180deg)'));
        if (f != null) ol.children[f]?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
      },
      mv = (i, d) => {
        const j = i + d;
        [list[i], list[j]] = [list[j], list[i]];
        snd.tick();
        draw(j);
      },
      go = () => {
        const ok = list.every((t, i) => t === q.items[i]);
        if (ok || tries >= 1) {
          over = false;
          const good = ok;
          if (!ok) {
            over = true;
            list = [...q.items];
            draw();
            over = false;
          }
          finish(good, good ? '' : 'This is the right order.');
          over = true;
          draw();
          b.remove();
        } else {
          tries++;
          const c = list.filter((t, i) => t === q.items[i]).length;
          out.replaceChildren(h('p.muted', `${c} of ${list.length} in the right place. Adjust and check again.`));
        }
      },
      b = btn('Check the order', go);
    draw();
    box.append(title, ol, b, out);
  } else if (q.kind === 'tap') {
    const model = q.model,
      look = { ...q.s, model: undefined };
    if (!tap) {
      // no model on this page, or no 3D on this device: ask the same thing as a choice
      const names = [partName(q.part[0], model), ...shuffle(others(model, q.part), rng(q.key)).slice(0, 3)];
      return question(
        { ...q, kind: 'choice', q: q.q.replace(/^Tap /, 'Which is ').replace(/\.$/, '?'), opts: names, right: names[0] },
        { onDone, n, quiet },
      );
    }
    const msg = h('p.muted', 'Turn the model and tap your answer.'),
      start = btn(
        'Answer on the model',
        () => {
          start.disabled = true;
          start.querySelector('span').textContent = 'Now tap the model';
          stage.asking?.();
          const old = stage.listeners.pick;
          const end = () => {
            stage.listeners.pick = old;
            stage.asking = null;
          };
          stage.asking = end;
          stage.show(model, { ...look, labels: [], focus: [] }).catch(() => {});
          stage.host.scrollIntoView?.({ block: 'nearest' });
          stage.listeners.pick = nm => {
            if (!nm) return;
            const base = nm.replace(/_[lr]$/, ''),
              ok = q.part.some(p => p === nm || p === base);
            if (ok) {
              end();
              start.remove();
              msg.remove();
              stage.set({ ...look, view: null, focus: [nm], labels: [nm] });
              finish(true);
            } else {
              tries++;
              snd.bad();
              msg.textContent = `That is the ${partName(nm, model).toLowerCase()}. ${tries >= 2 ? '' : 'Try again.'}`;
              if (tries >= 2) {
                end();
                start.remove();
                msg.remove();
                stage.set({ ...look, view: null, focus: q.part, labels: q.part });
                tries = 0;
                finish(false, 'It is lit up on the model now.');
              }
            }
          };
        },
        { icon: 'pin' },
      );
    box.append(title, msg, start, out);
  }
  return box;
}
/* questions one after the other, with a bar above them. end(got) gets one true or false for each */
export function series(box, qs, { end, above, last = 'See the result', quiet } = {}) {
  const bar = h('div.bar', h('i')),
    next = h('div'),
    got = [];
  const show = () => {
    const n = got.length;
    bar.style.setProperty('--w', (n / qs.length) * 100 + '%');
    if (n >= qs.length) return end(got);
    next.replaceChildren();
    put(
      box,
      bar,
      above?.(qs[n]),
      question(qs[n], {
        n: n + 1,
        quiet,
        seed: Math.random(),
        onDone: ok => {
          got.push(ok);
          next.replaceChildren(btn(got.length < qs.length ? 'Next question' : last, show, { kind: 'red', icon: 'next' }));
          next.firstChild.focus({ preventScroll: true });
        },
      }),
      next,
    );
  };
  show();
}
import { PARTS } from './parts.js';
const others = (m, not) =>
  Object.entries(PARTS[m] || {})
    .filter(([k]) => !not.includes(k))
    .map(([, v]) => v[0]);

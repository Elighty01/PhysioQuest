// Questions that a tutor writes. Quiz Clash can play them, and a class can be asked one. They stay on the device of whoever wrote them.
import { h, btn, toast, sheet } from './ui.js';
import { S, save } from './store.js';
import { ai, askJSON } from './tutor.js';
import { onClaude } from './net.js';
/* One question per block: the question, "* " the right answer, "- " wrong ones, "? " why. The course's own signs, "= " and ": ", work too */
export function parseOwn(text) {
  return String(text)
    .split(/\n\s*\n/)
    .map(b => {
      const l = b
          .split('\n')
          .map(x => x.trim())
          .filter(Boolean),
        q = (l.shift() || '').replace(/^\?\s+/, ''),
        of = r => l.filter(x => r.test(x)).map(x => x.replace(/^\S\s*/, '')),
        good = of(/^[*=+]/),
        bad = of(/^-/),
        why = of(/^[?:]/).join(' ');
      return q && good.length === 1 && bad.length && bad.length < 5
        ? { q: q.slice(0, 220), right: good[0].slice(0, 110), opts: [good[0], ...bad].map(x => x.slice(0, 110)), why: why.slice(0, 260) }
        : null;
    })
    .filter(Boolean);
}
const write = l =>
  l.map(x => [x.q, ...x.opts.map(o => (o === x.right ? '* ' : '- ') + o), x.why && '? ' + x.why].filter(Boolean).join('\n')).join('\n\n');
/* as many as fit into the state of a room: the questions travel in it, so that every device has them */
export function pickOwn(list, n) {
  const max = onClaude ? 2400 : 7000,
    out = [];
  let size = 0;
  for (const x of list) {
    const k = JSON.stringify(x).length;
    if (out.length >= n || size + k > max) break;
    out.push(x);
    size += k;
  }
  return out;
}
export function ownSheet(done) {
  const f = h('textarea', {
      id: 'own-text',
      rows: 10,
      'aria-label': 'Your questions',
      placeholder: 'What does aldosterone save?\n* Sodium\n- Potassium\n- Water only\n- Glucose\n? Water follows the salt, and the pressure rises.',
    }),
    n = h('p.muted', { 'aria-live': 'polite' }),
    count = () => {
      const l = parseOwn(f.value),
        blocks = f.value.split(/\n\s*\n/).filter(x => x.trim()).length;
      n.textContent = !blocks
        ? 'One question per block, with an empty line between them. Put a star before the right answer and a dash before the wrong ones. A line that starts with a question mark explains the answer.'
        : `${l.length} ready to use.${blocks > l.length ? ` ${blocks - l.length} not finished: each needs one star and at least one dash.` : ''}`;
      return l;
    };
  f.value = write(S.own || []);
  f.oninput = count;
  count();
  const topic = h('input', {
      type: 'text',
      id: 'own-topic',
      maxlength: 120,
      placeholder: 'Topic, such as the loop of Henle',
      'aria-label': 'Topic for new questions',
    }),
    draft = btn('Draft with Claude', async () => {
      const t = topic.value.trim();
      if (!t) return topic.focus();
      draft.disabled = true;
      draft.querySelector('span').textContent = 'Writing…';
      try {
        const r = await askJSON(
          `Write 5 single-best-answer questions for students on this topic in human physiology: ${t}. British spelling. Each question under 180 characters. Four answers each, under 60 characters, similar in length, exactly one right. One short sentence that explains the answer. Reply with JSON only: [{"q":"","right":"","wrong":["","",""],"why":""}]`,
        );
        const l = (Array.isArray(r) ? r : [])
          .filter(x => x && typeof x.q === 'string' && typeof x.right === 'string' && Array.isArray(x.wrong))
          .map(x => ({ q: x.q, right: x.right, opts: [x.right, ...x.wrong.slice(0, 3).map(String)], why: String(x.why || '') }));
        f.value = [f.value.trim(), write(l)].filter(Boolean).join('\n\n');
        count();
        toast(l.length ? 'Read them before you use them' : 'Nothing came back. Try again.');
      } catch {
        toast('Claude could not answer just now. Try again in a minute.');
      }
      draft.disabled = false;
      draft.querySelector('span').textContent = 'Draft with Claude';
    }),
    help = h('div.say', { hidden: true }, topic, draft);
  ai.then(s => s && (help.hidden = false));
  const s = sheet(
    'My own questions',
    h(
      'div.stack',
      f,
      n,
      help,
      btn(
        'Save',
        () => {
          const l = count();
          if (!l.length && f.value.trim()) return toast('No question is finished yet');
          S.own = l;
          save();
          s.close();
          done?.();
          toast(l.length ? `${l.length} ${l.length === 1 ? 'question' : 'questions'} saved` : 'Your questions were cleared');
        },
        { kind: 'red', icon: 'check' },
      ),
    ),
  );
}

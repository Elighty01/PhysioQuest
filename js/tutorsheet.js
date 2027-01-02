// The tutor, in the context of a lesson. On claude.ai it is Claude. Everywhere else the course itself answers, and one tap takes the question to Claude.
import { h, icon, chip, P, rich, shuffle, sheet, S as T } from './ui.js';
import { plainText } from './content.js';
import { ai, askTutor, aiError } from './tutor.js';
import { answer, goal } from './find.js';
import { mark } from './words.js';
import { want } from './explorer.js';
import { question } from './ask.js';
const talks = new Map();
const LANG = ['Nigerian Pidgin', 'Yoruba', 'Hausa', 'Igbo', 'French', 'Arabic', 'Swahili', 'Spanish', 'Portuguese', 'Hindi'];
const inLang = l => `Explain the main idea of this lesson in ${l}, in simple words. Keep the scientific terms in English in brackets.`;
/* a new chat on claude.ai, with the lesson and the question already written in it */
const claudeLink = (L, text) =>
  'https://claude.ai/new?q=' +
  encodeURIComponent(
    `I am studying human physiology. ${L ? `My lesson is “${L.title}”. In short: ${L.recap.join(' ').replace(/\[\[|\]\]|\*\*?/g, '')} ` : ''}${text}`.slice(
      0,
      1700,
    ),
  );
export async function tutorSheet(L, M, first) {
  const there = await Promise.race([ai, new Promise(r => setTimeout(() => r(null), window.claude ? 9000 : 0))]);
  return there ? claude(L, first) : course(L, first);
}
function claude(L, first) {
  const key = L?.key || 'free',
    turns = talks.get(key) || [];
  talks.set(key, turns);
  const list = h('div.talk', { 'aria-live': 'polite' }),
    inp = h('textarea', { id: 'ask-box', 'aria-label': 'Your question', placeholder: 'Ask anything about this lesson', rows: 2 });
  let ctl = null;
  const bub = (r, t) => {
    const d = h('div.msg' + (r === 'user' ? '.me' : ''));
    if (r === 'user') d.textContent = t;
    else d.innerHTML = rich(t);
    return d;
  };
  turns.forEach(t => list.append(bub(t.role, t.content)));
  const lang = h(
    'select',
    { id: 'ask-lang', 'aria-label': 'Explain in another language' },
    h('option', { value: '' }, 'Explain in another language…'),
    LANG.map(l => h('option', { value: l }, l)),
  );
  lang.onchange = () => {
    if (lang.value) {
      send(inLang(lang.value));
      lang.value = '';
    }
  };
  const bSend = h('button.btn.red', { type: 'button', 'aria-label': 'Send', onclick: () => (ctl ? ctl.abort() : send()) }, icon('send')),
    busy = on => {
      bSend.replaceChildren(icon(on ? 'close' : 'send'));
      bSend.setAttribute('aria-label', on ? 'Stop' : 'Send');
    };
  const send = async text => {
    text = (text || inp.value).trim();
    if (!text) return;
    inp.value = '';
    ctl?.abort();
    const my = (ctl = new AbortController());
    turns.push({ role: 'user', content: text });
    const out = bub('assistant', 'Thinking…');
    list.append(bub('user', text), out);
    out.scrollIntoView({ block: 'nearest' });
    busy(true);
    try {
      const r = await askTutor(turns.slice(-11), {
        context: L ? plainText(L) : 'General physiology.',
        signal: my.signal,
        onText: ({ text }) => {
          out.innerHTML = rich(text);
        },
      });
      out.innerHTML = rich(r);
      turns.push({ role: 'assistant', content: r });
    } catch (e) {
      turns.splice(
        turns.findIndex(t => t.content === text && t.role === 'user'),
        1,
      );
      const t = e.text || aiError(e);
      if (t) out.textContent = t;
      else out.remove();
    }
    if (ctl === my) {
      ctl = null;
      busy(false);
    }
  };
  const quick = [
    ['Explain it more simply', 'Explain the main idea of this lesson more simply, as if I had never studied biology.'],
    ['Another comparison', 'Give me a different everyday comparison for the main idea, and say where it breaks.'],
    ['Why does it matter?', 'Give me one real situation or illness where this matters, and trace the cause step by step.'],
    [
      'Another problem like this',
      'Give me one new problem in the style of the worked example in this lesson, with other numbers. Do not show the solution. Wait for my answer, then check it step by step.',
    ],
    ['Test me', 'Ask me one exam-style question on this lesson. Wait for my answer, then mark it.'],
  ].filter(([a]) => a !== 'Another problem like this' || L?.blocks.some(b => b.t === 'example'));
  const s = sheet(
    'Ask the tutor',
    h(
      'div.stack',
      list,
      h(
        'div.stack',
        h(
          'div.scroll',
          quick.map(([a, b]) => chip(a, false, () => send(b))),
        ),
        h('div.say', inp, bSend),
        lang,
        h('p.muted.small', 'Answers are written by Claude and count towards your own Claude usage. Check anything important with your tutor.'),
      ),
    ),
    { onclose: () => ctl?.abort() },
  );
  enter(inp, () => send());
  if (first) send(first);
  return s;
}
const enter = (inp, go) =>
  (inp.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      go();
    }
  });
/* no Claude on this page: answers out of the lessons, the words and the names on the 3D body */
function course(L, first) {
  const list = h('div.talk', { 'aria-live': 'polite' }),
    inp = h('textarea', { id: 'ask-box', 'aria-label': 'Your question', placeholder: 'Ask in your own words', rows: 2 }),
    has = t => L?.blocks.find(b => b.t === t),
    asked = new Set();
  const put = (me, ...k) => {
    const d = h('div.msg' + (me ? '.me' : ''), k);
    list.append(d);
    if (!me) mark(d);
    d.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return d;
  };
  const text = l => {
    const out = [];
    for (const x of l)
      if (x.startsWith('- ')) {
        if (out.at(-1)?.tagName !== 'UL') out.push(h('ul'));
        out.at(-1).append(T(x.slice(2), 'li'));
      } else out.push(P(x));
    return out;
  };
  const flat = b =>
    [
      ...(b.text || []).flatMap(x => (Array.isArray(x) ? x.map(y => '- ' + y) : x)),
      ...(b.pairs || []).map(([a, c]) => `- **${a}** is like: ${c}`),
      b.breaks && `**Where it breaks:** ${b.breaks}`,
      ...(b.rows || []).map(r => '- ' + (Array.isArray(r) ? r.join(': ') : r)),
      ...(b.steps || []).map((x, i) => `**${i + 1}.** ${x}`),
      b.end,
      b.shows && `**What it shows:** ${b.shows}`,
    ].filter(Boolean);
  const test = () => {
    const l = (L?.qs || []).filter(q => q.kind !== 'tap' && !asked.has(q.key)),
      q = shuffle(l)[0];
    if (!q) return put(false, h('p', 'That was every question of this lesson. The module quiz has more.'));
    asked.add(q.key);
    put(false, question(q, { seed: Math.random(), onDone: () => put(false, chip('Another question', false, test)) })).classList.add('wide');
  };
  const quick = [
    ['A comparison', has('analogy')],
    ['Why does it matter?', has('clinic')],
    ['What do people get wrong?', has('mistake')],
    ['Work an example', has('example')],
    ['A true story', has('story')],
    ['The short version', has('recap')],
  ].filter(x => x[1]);
  async function send(q = inp.value.trim()) {
    if (!q) return;
    inp.value = '';
    link();
    put(true, q);
    let r = null;
    try {
      r = await answer(q, L);
    } catch {
      return put(false, h('p', 'The course did not load. Check your connection and ask again.'));
    }
    const { word, part, from } = r,
      place = part && (!from.length || /\b(where|nerve|what (is|does|do|are)|show)\b/i.test(q));
    if (!word && !place && !from.length)
      return put(false, h('p', 'The course has nothing on that. Try another word for it, or take the question to Claude with the button below.'));
    if (word) put(false, h('p', h('b', word.w[0].toUpperCase() + word.w.slice(1) + ': '), word.d));
    if (place)
      put(
        false,
        h('p', h('b', part.title + ': '), part.text),
        h(
          'a.more',
          { href: '#body', onclick: () => (s.close(), (want.e = { part: part.part, i: part.i, label: part.label })) },
          icon('body', 20),
          'Show it on the 3D body',
        ),
      );
    for (const p of from)
      put(
        false,
        h('p', h('b', T(p.head))),
        text(p.best),
        (p.L.key !== L?.key || p.b.t !== 'step') &&
          h(
            'a.more',
            {
              href: `#l-${p.M.id}-${p.L.id}`,
              onclick: e => {
                Object.assign(goal, { key: p.L.key, b: p.n });
                s.close();
                if (p.L.key === L?.key) {
                  e.preventDefault();
                  goal.key = null;
                  p.L.blocks[p.n]?.el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                }
              },
            },
            icon('learn', 20),
            p.L.key === L?.key ? 'Go to it in this lesson' : `${p.M.title}: ${p.L.title}`,
          ),
      );
  }
  const lang = h(
      'select',
      { id: 'ask-lang', 'aria-label': 'Language', onchange: () => link() },
      h('option', { value: '' }, 'In English'),
      LANG.map(l => h('option', { value: l }, 'In ' + l)),
    ),
    out = h('a.btn.quiet', { target: '_blank', rel: 'noopener' }, 'Ask Claude'),
    link = () => {
      const q = inp.value.trim();
      out.href = claudeLink(
        L,
        q
          ? `My question: ${q}${lang.value ? ` Please answer in ${lang.value}, and keep the scientific terms in English in brackets.` : ''}`
          : lang.value
            ? inLang(lang.value)
            : 'Explain the main idea of this lesson more simply, with one everyday comparison.',
      );
    };
  inp.oninput = link;
  link();
  put(false, h('p', `I answer from this course${L ? `, and I have “${L.title}” open` : ''}. Ask in your own words, or pick one of these.`));
  const s = sheet(
    'Ask the tutor',
    h(
      'div.stack',
      list,
      h(
        'div.scroll',
        quick.map(([a, b]) =>
          chip(a, false, () => {
            put(true, a);
            put(false, b.title && h('p', h('b', T(b.title))), text(flat(b)));
          }),
        ),
        L && chip('Test me', false, () => (put(true, 'Test me'), test())),
      ),
      h('div.say', inp, h('button.btn.red', { type: 'button', 'aria-label': 'Send', onclick: () => send() }, icon('send'))),
      h(
        'div.toclaude',
        h(
          'p.muted.small',
          'For a free conversation, or in your own language, take your question to Claude. It opens claude.ai, where you sign in with your own account.',
        ),
        h('div.row', lang, out),
      ),
    ),
  );
  enter(inp, () => send());
  if (first) send(first);
  return s;
}

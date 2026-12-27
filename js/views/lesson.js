// The lesson reader. The 3D model stays in view and acts out each step as you scroll to it.
import { h, $$, icon, btn, chip, P, S as T, rich, sheet, toast, plate, reduced } from '../ui.js';
import { stage, noThree } from '../stage.js';
import { partInfo } from '../models.js';
import { loadModule, MODULES, plainText, missing } from '../content.js';
import { S, save, addCards, gain } from '../store.js';
import { question } from '../ask.js';
import { reader, ai, askTutor, aiError } from '../tutor.js';
import { LABS } from '../labs/index.js';
import { GAMES } from '../games/index.js';
export async function view({ mod: m, id }) {
  const M = await loadModule(m),
    i = M.lessons.findIndex(l => l.id === id),
    L = M.lessons[i];
  if (!L) throw missing('lesson ' + id);
  const nxt = M.lessons[i + 1],
    nm = MODULES[MODULES.findIndex(x => x.id === m) + 1];
  let labels = true,
    curStep = null,
    info = null,
    big = false;
  const steps = L.blocks.filter(b => b.t === 'step'),
    prog = h('div.lprog', h('i')),
    load = h('div.load', h('i')),
    still = plate(M.plate, '', 'still');
  still.loading = 'eager';
  const tool = (ic, label, fn, on) =>
    h(
      'button.icon',
      { type: 'button', 'aria-label': label, title: label, 'aria-pressed': on === undefined ? null : String(on), onclick: fn },
      icon(ic),
    );
  const bLab = tool(
      'pin',
      'Labels',
      () => {
        labels = !labels;
        bLab.setAttribute('aria-pressed', labels);
        if (curStep?.s && stage.host === st && stage.shown) stage.set({ ...state(curStep.s), still: true });
      },
      true,
    ),
    bRead = tool('sound', 'Read aloud', () => read()),
    bBig = tool('expand', 'Bigger model', () => {
      big = !big;
      st.style.height = big ? 'calc(78 * var(--vh))' : '';
      bBig.replaceChildren(icon(big ? 'shrink' : 'expand'));
    });
  const st = h(
    'div.lstage.stage',
    still,
    h('div.bk', h('a.icon', { href: '#m-' + m, 'aria-label': 'Back to ' + M.title }, icon('back'))),
    h(
      'div.tools',
      bLab,
      bRead,
      tool('ask', 'Ask the tutor', () => tutorSheet(L, M)),
      bBig,
    ),
    prog,
    load,
  );
  const body = [];
  for (const b of L.blocks) {
    if (b.t === 'step') {
      const e = h('section.step', b.title && T(b.title, 'h2'), prose(b.text));
      b.el = e;
      body.push(e);
    } else if (b.t === 'analogy')
      body.push(
        h(
          'section.box.analogy',
          h('h3', icon('bulb', 24), T(b.title)),
          prose(b.text),
          b.pairs.length > 0 &&
            h(
              'dl.pairs',
              b.pairs.map(([a, c]) => h('div', T(a, 'dt'), icon('next', 20), T(c, 'dd'))),
            ),
          b.breaks && h('p.breaks', h('b', 'Where it breaks: '), T(b.breaks)),
        ),
      );
    else if (b.t === 'key')
      body.push(
        h(
          'section.box',
          h('h3', icon('pulse', 24), T(b.title)),
          h(
            'dl.keyrows',
            b.rows.map(([a, c]) => h('div', T(a, 'dt'), T(c, 'dd'))),
          ),
        ),
      );
    else if (b.t === 'clinic') body.push(h('section.box.clinic', h('h3', icon('plus', 24), T(b.title)), prose(b.text)));
    else if (b.t === 'mistake')
      body.push(h('section.box.mistake', h('h3', icon('close', 24), h('span', 'Easy to get wrong: ', T(b.title))), prose(b.text)));
    else if (b.t === 'deeper') body.push(h('details.deep', h('summary', icon('layers', 24), T(b.title), icon('down', 22)), h('div', prose(b.text))));
    else if (b.t === 'q') body.push(question(b, { tap: !S.set.saver && stage.init() }));
    else if (b.t === 'link') {
      const x = b.kind === 'lab' ? LABS[b.id] : GAMES[b.id];
      if (x)
        body.push(
          h(
            'a.tile',
            { href: `#${b.kind === 'lab' ? 'lab' : 'g'}-${b.id}` },
            icon(b.kind === 'lab' ? 'labs' : 'play', 34),
            h('h3', x.title),
            h('p', b.text[0] || x.sub || x.goal),
          ),
        );
    } else if (b.t === 'recap')
      body.push(
        h(
          'section.stack',
          h('h2', 'In short'),
          h(
            'ul.ticks',
            b.rows.map(r => h('li', icon('check'), T(r))),
          ),
        ),
      );
  }
  const end = h('section.stack'),
    was = !!S.lessons[L.key]?.done,
    note = h('textarea', {
      id: 'note-' + L.key.replace('/', '-'),
      'aria-label': 'Your notes on this lesson',
      placeholder: 'Write it in your own words. Only you can see it.',
    });
  note.value = S.notes[L.key] || '';
  note.oninput = () => {
    S.notes[L.key] = note.value;
    save();
  };
  const paintEnd = done =>
    end.replaceChildren(
      done
        ? h(
            'div.stack',
            h('h2', nxt ? 'Next up' : 'Module finished'),
            nxt
              ? h('a.btn.red.wide', { href: `#l-${m}-${nxt.id}` }, nxt.title, icon('next'))
              : h('a.btn.red.wide', { href: '#q-' + m }, 'Take the module quiz', icon('next')),
            !nxt && nm && h('a.btn.quiet.wide', { href: '#m-' + nm.id }, 'On to ' + nm.title),
            h('a.btn.quiet.wide', { href: '#m-' + m }, 'Back to ' + M.title),
          )
        : btn(
            'I’ve got this: finish the lesson',
            () => {
              S.lessons[L.key] = { done: Date.now() };
              addCards(L.qs.filter(q => ['choice', 'tf', 'num'].includes(q.kind)).map(q => q.key));
              gain(40, 'lesson finished');
              paintEnd(true);
            },
            { kind: 'red', icon: 'check' },
          ),
    );
  paintEnd(was);
  const text = h(
    'article.ltext',
    h(
      'header.stack',
      h('p.muted', `${M.title}, lesson ${i + 1} of ${M.lessons.length}, about ${L.min} minutes`),
      h('h1', L.title),
      L.hook && T(L.hook, 'p'),
    ),
    body,
    h('details.deep', h('summary', icon('note', 24), 'My notes', icon('down', 22)), h('div', note)),
    end,
  );
  if (L.hook) text.querySelector('header').lastChild.className = 'hook';
  function prose(a) {
    return a.map(x =>
      Array.isArray(x)
        ? h(
            'ul',
            x.map(y => T(y, 'li')),
          )
        : P(x),
    );
  }
  const node = h('div.lesson.paper', st, text);
  const closeInfo = () => {
    info?.remove();
    info = null;
    if (stage.host === st && stage.shown?.piece && !curStep?.s?.piece) stage.set({ ...stage.shown, piece: null, still: true });
  };
  const state = s => {
    const { view, labels: lb, live, ...r } = s;
    return { ...r, view, labels: labels ? lb || [] : false, live: live || undefined };
  };
  async function act(b) {
    if (!b?.s || b === curStep || !stage.host || stage.host !== st || stage.asking) return;
    curStep = b;
    closeInfo();
    try {
      load.style.opacity = 1;
      const r = await stage.show(b.s.model, { auto: 0, ...state(b.s) }, p => (load.firstChild.style.width = p * 100 + '%'));
      if (r) {
        still.style.opacity = 0;
        load.style.opacity = 0;
      }
      const nextM = steps[steps.indexOf(b) + 1]?.s?.model;
      if (nextM && nextM !== b.s.model) stage.load(nextM).catch(() => {});
    } catch {
      load.style.opacity = 0;
      still.style.opacity = 1;
    }
  }
  let sc;
  const choose = () => {
    const wide = innerWidth >= 900,
      line = wide ? innerHeight * 0.42 : st.getBoundingClientRect().bottom + (innerHeight - st.getBoundingClientRect().bottom) * 0.42;
    const shown = steps.filter(b => b.s); // a step without a picture of its own keeps the one before
    let best = shown[0];
    for (const b of shown) if (b.el.getBoundingClientRect().top < line) best = b;
    act(best);
    const H = document.documentElement,
      p = scrollY / Math.max(1, H.scrollHeight - innerHeight);
    prog.firstChild.style.width = Math.min(100, p * 100) + '%';
  };
  function read() {
    if (reader.on) {
      reader.stop();
      done();
      return;
    }
    const els = $$('.ltext h1,.ltext .hook,.step h2,.step p,.step li,.box h3,.box p,.box li,.ticks li', node).filter(e => !e.closest('.q,details'));
    const top = st.getBoundingClientRect().bottom,
      from = Math.max(
        0,
        els.findIndex(e => e.getBoundingClientRect().bottom > (innerWidth >= 900 ? 60 : top + 10)),
      ),
      use = els.slice(from);
    bRead.setAttribute('aria-pressed', 'true');
    bRead.replaceChildren(icon('pause'));
    let last;
    const lit = k => {
      last?.classList.remove('speak');
      last = use[k];
      last?.classList.add('speak');
      last?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
    };
    read.end = () => last?.classList.remove('speak');
    reader.start(
      use.map(e => e.textContent),
      lit,
      err => {
        done();
        if (err) toast(err);
      },
    );
  }
  const done = () => {
    read.end?.();
    bRead.setAttribute('aria-pressed', 'false');
    bRead.replaceChildren(icon('sound'));
  };
  return {
    title: L.title,
    cls: 'paper',
    node,
    mounted() {
      const run = () => {
        if (
          !stage.mount(st, {
            scrolls: innerWidth < 900,
            onPick: async (n, q) => {
              closeInfo();
              if (!n) return;
              let p = partInfo(n, stage.model.name);
              const step = curStep;
              if (q?.i >= 0) {
                // a named piece: light it up and say what it does
                const d = await import('../atlas.js').then(a => a.describe(q.part, q.label)).catch(() => null);
                if (curStep !== step || !stage.model) return;
                if (d?.text) p = [d.title, d.text];
                stage.set({ ...stage.shown, piece: { part: q.part, i: q.i }, still: true });
              }
              if (!p) return;
              info = h(
                'div.info',
                { role: 'status' },
                h('h3', p[0]),
                h('p', p[1]),
                h('button.icon', { type: 'button', 'aria-label': 'Close', onclick: closeInfo }, icon('close')),
              );
              st.append(info);
            },
            tagTop: 58,
            tagBottom: 14,
          })
        ) {
          load.remove();
          noThree(st);
          return;
        }
        choose();
      };
      sc = () => {
        cancelAnimationFrame(sc.r);
        sc.r = requestAnimationFrame(choose);
      };
      addEventListener('scroll', sc, { passive: true });
      addEventListener('resize', sc);
      if (S.set.saver) {
        const b = btn(
          'Load the 3D model',
          () => {
            b.remove();
            run();
          },
          { icon: 'body' },
        );
        b.style.cssText =
          'position:absolute;left:50%;bottom:22px;translate:-50% 0;z-index:4;white-space:nowrap;background:var(--bone);color:var(--drape3)';
        st.append(b);
        load.style.opacity = 0;
      } else run();
    },
    cleanup() {
      removeEventListener('scroll', sc);
      removeEventListener('resize', sc);
      reader.stop();
      stage.asking?.();
      stage.unmount(st);
    },
  };
}
/* the tutor, in the context of a lesson */
const talks = new Map();
const LANG = ['Nigerian Pidgin', 'Yoruba', 'Hausa', 'Igbo', 'French', 'Arabic', 'Swahili', 'Spanish', 'Portuguese', 'Hindi'];
export async function tutorSheet(L, M, first) {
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
      send(`Explain the main idea of this lesson in ${lang.value}, in simple words. Keep the scientific terms in English in brackets.`);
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
    ['Test me', 'Ask me one exam-style question on this lesson. Wait for my answer, then mark it.'],
  ];
  const tools = h(
      'div.stack',
      h(
        'div.scroll',
        quick.map(([a, b]) => chip(a, false, () => send(b))),
      ),
      h('div.say', inp, bSend),
      lang,
      h(
        'p.muted',
        { style: { 'font-size': '15px' } },
        'Answers are written by Claude and count towards your own Claude usage. Check anything important with your tutor.',
      ),
    ),
    s = sheet('Ask the tutor', h('div.stack', list, tools), { onclose: () => ctl?.abort() });
  inp.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };
  const there = await Promise.race([ai, new Promise(r => setTimeout(() => r(null), 9000))]);
  if (!there) {
    tools.remove();
    list.replaceChildren(
      h(
        'p',
        'The AI tutor answers when this page is opened on claude.ai. Here you still have three good helpers: tap a part of the model to hear what it does, open “Go deeper” in the lesson, or bring your question to Class.',
      ),
      h('a.btn', { href: '#class' }, 'Open Class'),
    );
  } else if (first) send(first);
  return s;
}

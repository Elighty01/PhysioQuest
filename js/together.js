// Reading a lesson together. Whoever leads the room opens a lesson for everyone; the others follow the place on the page, the model and
// what is opened, until they scroll away by themselves. The leader sees how the room answers each question.
import { h, icon, chip, put, toast } from './ui.js';
import { net } from './net.js';
import { stage } from './stage.js';
let lead = false; // this device is leading a reading, also while it goes from one lesson to the next
/* opens a lesson for the whole room */
export function readTogether(key) {
  const R = net.room;
  if (!R?.isHost) return;
  lead = true;
  R.set({ s: { ...R.host.p.s, m: 'read', l: key, r: Date.now() }, rd: null, rv: null });
  const to = '#l-' + key.replace('/', '-');
  if (location.hash !== to) location.hash = to;
}
export const stopReading = () => {
  const R = net.room;
  lead = false;
  if (R?.isHost && R.host.p.s?.m === 'read') R.set({ s: { ...R.host.p.s, m: '3d', l: null }, rd: null, rv: null });
};
/* key: the lesson on this page. els: its parts from top to bottom. st: the 3D view, where the small bar sits */
export function together(key, els, st) {
  const bar = h('div.withclass'),
    tally = new Map(); // question → person → right or not
  let R = null,
    off = null,
    free = false,
    sent = '',
    got = '',
    cam = '',
    gone = false,
    drawn = '';
  const s = () => R?.host?.p.s || {},
    on = () => s().m === 'read' && s().l === key,
    leads = () => !!R?.isHost,
    line = () => {
      const b = innerWidth >= 900 ? 0 : st.getBoundingClientRect().bottom;
      return b + (innerHeight - b) * 0.3;
    },
    place = () => {
      const y = line();
      let n = 0;
      els.forEach((e, i) => e.getBoundingClientRect().top <= y && (n = i));
      const r = els[n].getBoundingClientRect();
      return [n, +Math.max(0, Math.min(1, (y - r.top) / (r.height || 1))).toFixed(3)];
    },
    opened = () => Object.fromEntries(els.flatMap((e, i) => (e.shown?.() ? [[i, e.shown()]] : [])));
  const follow = () => {
    const rd = R.host?.p.rd;
    if (!Array.isArray(rd) || free || !els[rd[0]]) return;
    const k = JSON.stringify(rd);
    if (k === got) return;
    got = k;
    for (const [i, n] of Object.entries(rd[2] || {})) els[i]?.reveal?.(Math.min(40, +n || 0));
    const r = els[rd[0]].getBoundingClientRect();
    scrollTo({
      top: r.top + scrollY + r.height * rd[1] - line(),
      behavior: Math.abs(r.top + r.height * rd[1] - line()) > innerHeight * 2 ? 'auto' : 'smooth',
    });
  };
  const draw = () => {
    const l = R?.list() || [],
      n = l.length - 1,
      k = [on(), leads(), free, n, R?.host?.p.n].join();
    if (k === drawn) return;
    drawn = k;
    put(
      bar,
      !R || n < 1
        ? null
        : leads()
          ? on()
            ? [h('span', icon('class', 20), `${n} reading with you`), chip('Stop', false, stopReading)]
            : chip('Read it with the class', false, () => readTogether(key), 'class')
          : on() &&
            (free
              ? chip(`Back to ${R.host?.p.n || 'the teacher'}`, true, () => ((free = false), (got = cam = ''), follow(), draw()), 'pin')
              : h('span', icon('class', 20), `Following ${R.host?.p.n || 'the teacher'}`)),
    );
    bar.hidden = !bar.firstChild;
  };
  const marks = () => {
    for (const p of R.list())
      if (Array.isArray(p.p.rq) && !p.me) {
        const [q, ok] = p.p.rq;
        if (!tally.has(q)) tally.set(q, new Map());
        if (!tally.get(q).has(p.id)) tally.get(q).set(p.id, ok);
      }
    for (const e of els) {
      const t = e.q && tally.get(e.q);
      if (!t) continue;
      e.tally ||= e.appendChild(h('p.tally', { 'aria-live': 'polite' }));
      const ok = [...t.values()].filter(Boolean).length;
      e.tally.textContent = `Your class: ${t.size} answered, ${ok} right at the first try`;
    }
  };
  const loop = setInterval(() => {
    if (gone || !R || !on()) return;
    if (leads()) {
      const rd = [...place(), opened()],
        k = JSON.stringify(rd);
      if (k !== sent) R.set({ rd });
      sent = k;
      if (stage.host === st && stage.model) {
        const rv = [stage.model.name, ...stage.camState()],
          v = rv.join();
        if (v !== cam) R.set({ rv });
        cam = v;
      }
    } else if (!free) {
      const rv = R.host?.p.rv;
      if (!Array.isArray(rv) || rv[0] !== stage.model?.name || stage.host !== st || rv.length !== 7 || !rv.slice(1).every(isFinite)) return;
      const v = rv.join();
      if (v !== cam) stage.setCam(rv.slice(1));
      cam = v;
    }
  }, 220);
  const away = e => {
      if (!R || leads() || !on() || free) return;
      if (e.type === 'keydown' && !/^(Arrow|Page|Home|End| )/.test(e.key)) return;
      if (e.target.closest?.('.stage,.withclass,textarea,input')) return;
      free = true;
      draw();
    },
    EV = ['wheel', 'touchmove', 'keydown'];
  EV.forEach(t => addEventListener(t, away, { passive: true }));
  const hook = room => {
    off?.();
    off = null;
    R = room;
    draw();
    if (!R) return;
    if (lead && R.isHost && !on()) readTogether(key); // from one lesson to the next
    let was = on();
    off = R.onPeople(() => {
      if (gone) return;
      draw();
      if (on() && !leads()) follow();
      if (on() && leads()) marks();
      if (was && !on() && !leads() && s().m !== 'read') toast('The reading together is over');
      was = on();
    });
  };
  const un = net.onChange(hook);
  hook(net.room);
  return {
    bar,
    answered(q, ok) {
      if (R && on() && !leads()) R.set({ rq: [q, ok ? 1 : 0] });
    },
    kill() {
      gone = true;
      clearInterval(loop);
      off?.();
      un();
      EV.forEach(t => removeEventListener(t, away));
      setTimeout(() => lead && !/^#l-/.test(location.hash) && stopReading(), 50);
    },
  };
}

// Home: a living body in theatre. Tap an organ, change what the body is doing, and watch it answer.
import { h, $, icon, chip, btn, plate, rich, S as T, reduced } from '../ui.js';
import { stage } from '../stage.js';
import { MODELS, partInfo } from '../models.js';
import { MODULES, mod, loadModule } from '../content.js';
import { S, done, due, rank } from '../store.js';
import { Body, ecg } from '../physio.js';
const HOME = {
  heart: 'heart',
  arteries: 'vessels',
  veins: 'vessels',
  lung_l: 'lungs',
  lung_r: 'lungs',
  airways: 'lungs',
  brain: 'brain',
  spinal_cord: 'nerve',
  nerves: 'nerve',
  eyes: 'senses',
  kidney_l: 'kidney',
  kidney_r: 'kidney',
  ureters: 'kidney',
  bladder: 'kidney',
  stomach: 'gut',
  oesophagus: 'gut',
  liver: 'gut',
  gallbladder: 'gut',
  bile_duct: 'gut',
  small_intestine: 'gut',
  large_intestine: 'gut',
  pancreas: 'hormones',
  thyroid: 'hormones',
  adrenals: 'hormones',
  spleen: 'blood',
  pelvis: 'life',
  muscles: 'muscle',
  skin: 'whole',
};
const ACT = {
  Rest: [{}, 'Everything ticks over. The heart moves about five litres of blood a minute, your whole supply.', {}],
  Run: [
    { met: 9 },
    'Muscles burn nine times more fuel. The heart pumps harder and faster, vessels in muscle open wide, and breathing deepens to clear carbon dioxide.',
    { show: ['muscles'], focus: ['heart', 'muscles'] },
  ],
  Fright: [
    { fright: 0.95 },
    'Adrenaline surges from the adrenal glands. Heart rate and pressure jump before you have moved a step.',
    { focus: ['adrenals', 'heart', 'brain'] },
  ],
  Sleep: [
    { sleep: 1, met: 0.9 },
    'The vagus nerve takes over. Heart rate, pressure and breathing drift down while the brain files the day away.',
    { focus: ['brain'] },
  ],
  Altitude: [
    { pb: 450 },
    'At 4,200 metres each breath holds about 40% less oxygen. Sensors in the neck speed up breathing, which washes out carbon dioxide.',
    { focus: ['lung_l', 'lung_r'] },
  ],
  Bleeding: [
    { bleed: 1.5, stop: 1.15 },
    'One litre lost. Pressure sensors shout, the heart races and small arteries clamp down to protect the brain.',
    { focus: ['arteries', 'veins', 'heart'] },
  ],
  Heat: [
    { env: 40, temp: 38.3 },
    'Blood is sent to the skin and sweat glands open. Losing heat now matters more than keeping blood in the core.',
    { focus: ['skin'], ghostSkin: 1 },
  ],
};
const LAYER = {
  Organs: { ghost: ['skin'], hide: ['muscles', 'nerves'] },
  Blood: { only: ['heart', 'arteries', 'veins', 'kidney_l', 'kidney_r'], ghost: ['skin', 'lung_l', 'lung_r', 'brain', 'liver'], live: { flow: 1 } },
  Nerves: { only: ['brain', 'spinal_cord', 'nerves', 'eyes'], ghost: ['skin'], live: { nerve: 1 } },
  Glands: {
    only: ['thyroid', 'adrenals', 'pancreas', 'heart'],
    ghost: ['skin', 'brain', 'kidney_l', 'kidney_r', 'stomach'],
    focus: ['thyroid', 'adrenals', 'pancreas'],
  },
};
export async function view() {
  const b = new Body();
  for (let i = 0; i < 300; i++) b.step(0.1);
  let act = 'Rest',
    layer = 'Organs',
    info = null,
    t = 0,
    raf = 0,
    last = 0,
    lost = 0;
  const still = h('img.still', {
      src: 'plates/hero.webp',
      alt: 'A transparent human figure with its organs, vessels and brain visible',
      width: 900,
      height: 1200,
    }),
    load = h('div.load', h('i'));
  const cv = h('canvas', { 'aria-hidden': 'true' }),
    N = {},
    num = (k, l, c = '') => h('div' + c, (N[k] = h('b', '–')), h('span', l)),
    why = h('p.why', { 'aria-live': 'polite' }, ACT.Rest[1]),
    acts = h('div.scroll', { role: 'group', 'aria-label': 'What should the body do?' }),
    lays = h('div.layers', { role: 'group', 'aria-label': 'What to show' });
  const th = h(
    'section.stage.theatre',
    { 'aria-label': 'Interactive 3D body' },
    still,
    h(
      'div.hello',
      h('h1', 'Tap an organ to step inside'),
      h('p', S.name ? `Good to see you, ${S.name}.` : 'Drag to turn. Then make this body run, sleep or bleed.'),
    ),
    lays,
    h(
      'div.vit',
      acts,
      h(
        'div.mon',
        cv,
        h('div.nums', num('hr', 'heart rate', '.hr'), num('bp', 'mmHg'), num('rr', 'breaths'), num('sp', 'oxygen', '.sp'), num('tc', 'temp')),
      ),
      why,
    ),
    load,
  );
  const paintBtns = () => {
    acts.replaceChildren(...Object.keys(ACT).map(k => chip(k, k === act, () => doAct(k))));
    lays.replaceChildren(
      ...Object.keys(LAYER).map(k =>
        chip(k, k === layer, () => {
          layer = k;
          paintBtns();
          apply();
        }),
      ),
    );
  };
  const doAct = k => {
    act = k;
    const keep = b.t;
    b.reset();
    for (let i = 0; i < 200; i++) b.step(0.1);
    Object.assign(b, ACT[k][0]);
    lost = 0;
    why.textContent = ACT[k][1];
    paintBtns();
    closeInfo();
    apply();
  };
  const apply = () => {
    const L = LAYER[layer],
      A = ACT[act][2],
      st = { ...L, live: { beat: b.hr, breathe: b.rr, ...(L.live || {}) } };
    if (act !== 'Rest' && layer === 'Organs') {
      st.focus = A.focus.filter(f => f !== 'skin');
      st.dim = false;
      if (A.show) st.hide = L.hide.filter(x => !A.show.includes(x));
      if (act === 'Bleeding' || act === 'Run') st.live.flow = 1;
    }
    if (!st.focus?.length || act !== 'Rest') st.view = 'home';
    else if (layer === 'Glands') st.view = 'home';
    const f = st.focus;
    stage.model?.name === 'body' && stage.set({ ...st, focus: f, view: null });
    if (stage.model?.name === 'body') stage.look('home', []);
  };
  const closeInfo = () => {
    info?.remove();
    info = null;
  };
  const pick = n => {
    closeInfo();
    if (!n) {
      apply();
      return;
    }
    const p = partInfo(n, 'body'),
      m = mod(HOME[n]);
    if (!p) return;
    stage.set({ ...LAYER[layer], focus: [n], live: { beat: b.hr, breathe: b.rr, ...(LAYER[layer].live || {}) }, labels: [n] });
    info = h(
      'div.info',
      { role: 'status' },
      h('h3', p[0]),
      h('p', p[1]),
      h(
        'button.icon',
        {
          type: 'button',
          'aria-label': 'Close',
          onclick: () => {
            closeInfo();
            apply();
          },
        },
        icon('close'),
      ),
      m && h('div.row', h('a.btn.red', { href: '#m-' + m.id }, 'Enter: ' + m.title)),
    );
    th.append(info);
  };
  const draw = now => {
    raf = requestAnimationFrame(draw);
    if (!th.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (document.hidden) return;
    b.step(dt);
    if (b.bleed) {
      lost += (dt / 60) * b.bleed * 14;
      b.bv -= (dt / 60) * b.bleed * 13;
      if (lost > ACT.Bleeding[0].stop) b.bleed = 0;
    }
    if (act === 'Heat') b.temp = Math.max(37.6, b.temp);
    stage.beat.bpm = b.hr;
    stage.breath.rpm = b.rr;
    if (stage.live) stage.live.depth = Math.min(2.1, b.tv / 0.5);
    trace(dt);
    if ((t += dt) > 0.25) {
      t = 0;
      N.hr.textContent = b.hr.toFixed(0);
      N.bp.textContent = b.sys.toFixed(0) + '/' + b.dia.toFixed(0);
      N.rr.textContent = b.rr.toFixed(0);
      N.sp.textContent = (b.sao2 * 100).toFixed(0) + '%';
      N.tc.textContent = b.temp.toFixed(1) + '°';
    }
  };
  let buf = [],
    g;
  const trace = dt => {
    const W = cv.clientWidth,
      H = cv.clientHeight;
    if (!W) return;
    const d = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * d)) {
      cv.width = W * d;
      cv.height = H * d;
      g = cv.getContext('2d');
      buf = new Array(Math.ceil(W / 2)).fill(null);
      trace.x = 0;
      trace.ph = 0;
    }
    let px = (dt * 62) / 2 + (trace.r || 0);
    const n = Math.floor(px);
    trace.r = px - n;
    for (let i = 0; i < n; i++) {
      trace.ph += ((2 / 62) * b.hr) / 60;
      buf[trace.x % buf.length] = ecg(trace.ph);
      trace.x++;
    }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineWidth = 2.2;
    g.lineJoin = 'round';
    g.strokeStyle = '#ff7a62';
    g.beginPath();
    let pen = 0;
    const L = buf.length,
      hd = trace.x % L;
    for (let i = 0; i < L; i++) {
      const v = buf[i],
        gap = (i - hd + L) % L < 9;
      if (v == null || gap) {
        pen = 0;
        continue;
      }
      const y = H * 0.74 - v * H * 0.52;
      pen ? g.lineTo(i * 2, y) : g.moveTo(i * 2, y);
      pen = 1;
    }
    g.stroke();
    const lv = buf[(hd - 1 + L) % L];
    if (lv != null) {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(((hd - 1 + L) % L) * 2, H * 0.74 - lv * H * 0.52, 3, 0, 7);
      g.fill();
    }
  };
  paintBtns();
  const next = await nextLesson(),
    n = due().length;
  const rest = [
    h(
      'section.band.paper',
      next &&
        h(
          'a.resume',
          { href: '#l-' + next.key.replace('/', '-') },
          plate(next.M.plate),
          h(
            'div.stack',
            { style: { gap: '4px' } },
            h('p', done() ? 'Carry on where you left off' : 'Start here'),
            h('h2', next.title),
            h('p', `${next.M.title}, ${next.min} minutes`),
          ),
        ),
      n > 0 &&
        h(
          'div',
          { style: { 'margin-top': '18px' } },
          h(
            'a.tile',
            { href: '#cards' },
            icon('cards', 30),
            h('h3', `${n} card${n > 1 ? 's' : ''} ready to review`),
            h('p', 'A minute now saves an hour before the exam.'),
          ),
        ),
    ),
    h(
      'section.band',
      h('div.head', h('h2', 'Fourteen systems'), h('a', { href: '#learn' }, 'See them all')),
      h(
        'div.mods',
        ['heart', 'nerve', 'lungs', 'kidney', 'brain', 'cells'].map(id => card(mod(id))),
      ),
    ),
    h(
      'section.band.dark',
      h('div.head', h('h2', 'Better together')),
      h(
        'div.duo',
        h(
          'a.tile',
          { href: '#class' },
          icon('class', 34),
          h('h3', 'Open a live class'),
          h('p', 'A tutor turns the heart and everyone’s heart turns. Polls, questions, raised hands.'),
        ),
        h(
          'a.tile',
          { href: '#g-codeblue' },
          icon('pulse', 34),
          h('h3', 'Code Blue'),
          h('p', 'One patient, five organs, one player on each. Keep them alive.'),
        ),
        h('a.tile', { href: '#g-quiz' }, icon('trophy', 34), h('h3', 'Quiz clash'), h('p', 'Fast questions, live leaderboard, any module.')),
        h(
          'a.tile',
          { href: '#lab-self' },
          icon('eye', 34),
          h('h3', 'Experiment on yourself'),
          h('p', 'Find your blind spot, time your reflexes, take your pulse.'),
        ),
      ),
    ),
    h(
      'section.band.paper',
      h('h2', 'Where the anatomy comes from'),
      h(
        'p',
        { style: { 'margin-top': '10px' } },
        'The large organs are real: built by the Human Reference Atlas from the Visible Human data set, then coloured, opened and lit in Blender for this course. ',
        h('a', { href: '#about' }, 'Credits and sources'),
      ),
    ),
  ];
  return {
    title: '',
    node: h('div', th, ...rest),
    async mounted() {
      last = performance.now();
      raf = requestAnimationFrame(draw);
      if (S.set.saver) {
        load.remove();
        const go = btn(
          'Load the 3D body (0.9 MB)',
          () => {
            go.remove();
            start();
          },
          { icon: 'body' },
        );
        go.style.cssText = 'position:absolute;left:50%;top:52%;translate:-50% -50%;z-index:4;white-space:nowrap';
        th.append(go);
        return;
      }
      start();
    },
    cleanup() {
      cancelAnimationFrame(raf);
      stage.unmount(th);
    },
  };
  async function start() {
    if (!stage.mount(th, { onPick: pick, tagTop: 150, tagBottom: 230 })) {
      load.remove();
      return;
    }
    const wide = innerWidth >= 900;
    stage.pan(0, wide ? -0.012 : 0.012);
    try {
      const m = await stage.show(
        'body',
        { ...LAYER.Organs, view: 'home', live: { beat: b.hr, breathe: b.rr }, auto: 0.5, zoom: wide ? 1 : 1.12 },
        p => {
          load.firstChild.style.width = p * 100 + '%';
        },
      );
      if (m) {
        still.style.transition = 'opacity .5s';
        still.style.opacity = 0;
        load.remove();
      }
    } catch {
      load.remove();
    }
  }
}
export const card = m => {
  const c = h('a.mod', { href: '#m-' + m.id }, plate(m.plate, ''), h('span.n', ''), h('div.t', h('h3', m.title), h('p', m.sub)));
  const n = Object.keys(S.lessons).filter(k => k.startsWith(m.id + '/') && S.lessons[k].done).length,
    s = c.querySelector('.n');
  if (n) s.textContent = `${n} of 4 done`;
  else s.remove();
  return c;
};
export async function nextLesson() {
  for (const m of MODULES) {
    let M;
    try {
      M = await loadModule(m.id);
    } catch {
      continue;
    }
    const l = M.lessons.find(l => !S.lessons[l.key]?.done);
    if (l) return { ...l, M };
  }
  return null;
}

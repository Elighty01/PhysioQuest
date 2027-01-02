// Home: a living body in theatre. Tap any part, take the body apart, change what it is doing, and watch it answer.
import { h, icon, chip, btn, plate, toast } from '../ui.js';
import { stage } from '../stage.js';
import { partInfo } from '../models.js';
import { LAYERS, PACKS, packOf, layerOf, alone, finder, bring, atlas, want } from '../explorer.js';
import { MODULES, mod, loadModule } from '../content.js';
import { S, done, due } from '../store.js';
import { Body, ecg } from '../physio.js';
import { ways } from './learn.js';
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
  pituitary: 'hormones',
  thymus: 'blood',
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
    { focus: ['heart', 'muscles'] },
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
/* a thin connection gets the small body first; the other layers then load when they are asked for */
const thin = () => S.set.saver || navigator.connection?.saveData || /2g|3g/.test(navigator.connection?.effectiveType || '');
export async function view() {
  const b = new Body();
  for (let i = 0; i < 300; i++) b.step(0.1);
  let act = 'Rest',
    layer = thin() ? 'Organs' : 'Everything',
    info = null,
    chosen = null, // the piece on the card: { part, i, label }
    solo = false,
    gone = [], // what has been taken away, in order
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
    lays = h('div.layers', { role: 'group', 'aria-label': 'What to show' }),
    hello = h('p', S.name ? `Good to see you, ${S.name}.` : 'Drag to turn. Then make this body run, sleep or bleed.');
  const th = h(
    'section.stage.theatre',
    { 'aria-label': 'Interactive 3D body' },
    still,
    h('div.hello', h('h1', 'Tap any part of the body'), hello),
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
  /* on a phone the head must clear the row of buttons, however short the screen */
  const low = () => (wide() ? -0.012 : 114 / (th.clientHeight || 700) - 0.0915);
  const paintBtns = () => {
    acts.replaceChildren(...Object.keys(ACT).map(k => chip(k, k === act, () => doAct(k))));
    lays.replaceChildren(
      h(
        'button.chip.find',
        { type: 'button', onclick: () => finder(e => choose(e, true)).catch(() => toast('The list did not load. Try again.')) },
        icon('look', 18),
        'Find',
      ),
      ...Object.keys(LAYERS).map(k => chip(k, k === layer, () => pickLayer(k))),
    );
    if (gone.length) lays.firstChild.after(h('button.chip.back', { type: 'button', onclick: putBack }, icon('reset', 18), `Put back ${gone.length}`));
    const on = lays.querySelector('[aria-pressed=true]');
    if (on && lays.scrollWidth > lays.clientWidth) lays.scrollLeft = on.offsetLeft - lays.clientWidth / 2 + on.offsetWidth / 2;
  };
  const pickLayer = k => {
    layer = k;
    closeInfo();
    paintBtns();
    apply();
    lays.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
    need(PACKS[k]);
  };
  /* the bigger layers come in files of their own; the bar at the top shows them arriving */
  const need = async (packs, quiet) => {
    const todo = (packs || []).filter(k => !stage.model?.packs.get(k)?.ready);
    if (!todo.length || stage.model?.name !== 'body') return;
    if (!quiet) th.append(load);
    try {
      await bring(todo, p => (load.firstChild.style.width = p * 100 + '%'));
    } catch {
      if (!quiet) toast('Part of the body did not load. Tap the layer to try again.', 'bad');
    }
    if (!quiet) load.remove();
  };
  const doAct = k => {
    act = k;
    b.reset();
    for (let i = 0; i < 200; i++) b.step(0.1);
    Object.assign(b, ACT[k][0]);
    lost = 0;
    why.textContent = ACT[k][1];
    if (act === 'Heat' && layer === 'Everything') layer = 'Skin';
    closeInfo();
    paintBtns();
    apply();
  };
  /* the state of the picture: the layer, what the body is doing, and what was taken away */
  const scene = () => {
    const L = LAYERS[layer],
      off = {},
      hide = [...(L.hide || [])];
    for (const g of gone)
      if (g.i === -1) hide.push(g.part);
      else (off[g.part] ||= []).push(...[].concat(g.i));
    return { ...L, hide, off, live: { beat: b.hr, breathe: b.rr, ...(L.live || {}) } };
  };
  const apply = () => {
    if (stage.model?.name !== 'body') return;
    const A = ACT[act][2],
      st = scene();
    if (act !== 'Rest' && (layer === 'Organs' || layer === 'Everything')) {
      st.focus = A.focus.filter(f => f !== 'skin');
      st.dim = false;
      if (act === 'Bleeding' || act === 'Run') st.live.flow = 1;
    }
    stage.set({ ...st, still: true });
    stage.glide(0, low());
    stage.look('home', [], wide() ? 1 : 1.06);
  };
  const closeInfo = () => {
    info?.remove();
    info = chosen = null;
    solo = false;
    th.classList.remove('told');
  };
  const pick = (n, p) => {
    if (!n) {
      if (info) {
        closeInfo();
        apply();
      }
      return;
    }
    choose({ part: p?.part || n, i: p?.i ?? -1, label: p?.i >= 0 ? p.label : null });
  };
  /* names one piece, lights it up and says what it does. searched: go to it, whatever is in the way */
  async function choose(e, searched) {
    if (stage.model?.name !== 'body') return;
    chosen = e;
    const base = e.part.replace(/__\w+$/, ''),
      own = partInfo(base, 'body');
    if (searched) {
      gone = gone.filter(g => g.part !== e.part);
      const buried =
        e.part === 'muscles_deep' || /__|heart|brain|adrenals|pancreas|kidney|ureters|spleen|pituitary|oesophagus|gallbladder|bile/.test(e.part);
      layer = layerOf(e.part);
      solo = buried;
      paintBtns();
    }
    const file = packOf(e.part);
    if (file) await need([file, ...(solo ? ['bones'] : [])]);
    let d = own ? { title: own[0], text: own[1], module: HOME[base] } : { title: e.label || base, text: '' };
    if (e.label && e.i !== -1)
      try {
        const A = await atlas(),
          x = A.describe(e.part, e.label);
        d = { ...x, module: HOME[base] || x.module };
      } catch {
        d = { ...d, title: e.label };
      }
    if (chosen !== e) return;
    show(d);
    light(searched);
  }
  const light = close => {
    const e = chosen,
      st = solo ? { ...alone(e.part), live: { beat: b.hr, breathe: b.rr } } : scene(),
      one = e.i !== -1,
      spot = one && stage.piece(e.part, e.i),
      name = (e.label || '').replace(/^(.*) (head|part|belly) of /, '');
    stage.set({
      ...st,
      ...(one ? { piece: { part: e.part, i: e.i }, focus: solo ? [] : [e.part], dim: false } : { focus: [e.part.replace(/__\w+$/, '')] }),
      near: close || solo ? 0.42 : 0.95,
      labels: one ? (spot && name.length < 30 ? [[e.part, name[0].toUpperCase() + name.slice(1), spot.at]] : []) : [e.part],
    });
    stage.glide(wide() ? -0.1 : 0, wide() ? 0 : -0.13);
  };
  const show = d => {
    info?.remove();
    const m = mod(d.module),
      e = chosen;
    info = h(
      'div.info',
      { role: 'status' },
      h('h3', d.title),
      d.text && h('p', d.text),
      d.nerve && h('p.nv', h('b', 'Nerve: '), d.nerve),
      h('button.icon', { type: 'button', 'aria-label': 'Close', onclick: () => (closeInfo(), apply()) }, icon('close')),
      h(
        'div.row.tight',
        m && h('a.btn.red', { href: '#m-' + m.id }, m.title),
        btn(solo ? 'Show the rest' : 'By itself', () => {
          solo = !solo;
          show(d);
          if (solo) need(alone(e.part).show ? ['bones'] : []).then(() => chosen === e && light(true));
          else light();
        }),
        !solo &&
          btn('Take away', () => {
            gone.push({ part: e.part, i: e.i });
            closeInfo();
            paintBtns();
            stage.set({ ...scene(), still: true });
            stage.glide(0, low());
          }),
      ),
    );
    th.classList.add('told', 'away');
    th.append(info);
  };
  const putBack = () => {
    gone.pop();
    closeInfo();
    paintBtns();
    stage.set({ ...scene(), still: true });
    lays.querySelector('.back')?.focus();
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
    h('section.band.dark', ways()),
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
          { href: '#g-rescue' },
          icon('pulse', 34),
          h('h3', 'Save the Patient'),
          h('p', 'Five patients, and everyone in the room holds a different clue. Talk, then decide.'),
        ),
        h(
          'a.tile',
          { href: '#ranks' },
          icon('trophy', 34),
          h('h3', 'Leaderboard'),
          h('p', 'Nine games, up to 1,000 points each. See where you stand among your friends.'),
        ),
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
        'The body is real anatomy: more than 1,600 named pieces from the BodyParts3D atlas. The kidney, the eye and the uterus come from the Human Reference Atlas. They were cleaned, joined, coloured and lit for this course. ',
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
      if (S.set.saver && !want.e) {
        load.remove();
        const go = btn(
          'Load the 3D body (2.4 MB)',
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
    if (
      !stage.mount(th, {
        onPick: pick,
        onUser: () => th.classList.add('away'),
        tagTop: wide() ? 70 : 116,
        tagBottom: 250,
        tagRight: wide() ? 118 : 0,
      })
    ) {
      load.remove();
      lays.remove();
      th.querySelector('h1').textContent = 'Look inside a living body';
      th.querySelector('.hello p').textContent = 'No 3D in this browser, so here is a picture.';
      return;
    }
    stage.pan(0, low());
    try {
      const m = await stage.show(
        'body',
        {
          ...(thin() ? LAYERS.Organs : { ...LAYERS.Everything, show: [] }),
          view: 'home',
          live: { beat: b.hr, breathe: b.rr },
          auto: 0.5,
          zoom: wide() ? 1 : 1.06,
        },
        p => {
          load.firstChild.style.width = p * 100 + '%';
        },
      );
      if (m) {
        still.style.transition = 'opacity .5s';
        still.style.opacity = 0;
        load.remove();
        stage.set({ ...scene(), still: true });
        if (want.e) {
          const e = want.e; // asked for on the Search page
          want.e = null;
          await choose(e, true);
        }
        if (!thin()) {
          await need(PACKS.Everything);
          atlas().catch(() => {});
          setTimeout(() => th.isConnected && need(['fine'], true), 1500);
        }
      }
    } catch {
      load.remove();
    }
  }
}
const wide = () => innerWidth >= 900;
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

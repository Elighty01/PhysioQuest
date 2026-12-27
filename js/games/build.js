// Put It Back. One organ, bone or muscle after another waits at the bottom: drag it to its place in the body.
import { h, rng, shuffle, clamp } from '../ui.js';
import { hud, teller, pop, choices, THREE } from './kit.js';
import { stage } from '../stage.js';
import { BONES } from '../explorer.js';
import * as snd from '../sound.js';

export const calm = true;
let mode = 'organs';
export const setup = () =>
  choices(
    'What is lying on the table?',
    [
      ['organs', 'Organs'],
      ['bones', 'Bones'],
      ['muscles', 'Muscles'],
    ],
    () => mode,
    m => (mode = m),
  );
export const opt = () => mode;
/* name, parts, layer from the back (1) to the front (4), where it belongs, module */
const ORGANS = [
  ['Kidneys', ['kidney_l', 'kidney_r'], 1, 'At the back, one on each side of the spine, under the last ribs.', 'kidney'],
  ['Adrenal glands', ['adrenals'], 1, 'Little caps on top of the kidneys.', 'hormones'],
  ['Windpipe', ['airways'], 1, 'Down the middle of the neck, then one branch for each lung.', 'lungs'],
  ['Gullet', ['oesophagus'], 1, 'Behind the windpipe, from the throat through the diaphragm to the stomach.', 'gut'],
  ['Spleen', ['spleen'], 2, 'High up on the patient’s left, against the back ribs.', 'blood'],
  ['Pancreas', ['pancreas'], 2, 'Lying across, behind the stomach.', 'hormones'],
  ['Brain', ['brain'], 2, 'You know this one. It sits in the skull, down to the level of the ears.', 'brain'],
  ['Thyroid gland', ['thyroid'], 2, 'A butterfly on the front of the windpipe, below the voice box.', 'hormones'],
  ['Bladder', ['bladder'], 2, 'Deep in the pelvis, right behind the pubic bone.', 'kidney'],
  ['Heart', ['heart'], 3, 'In the middle of the chest, with its tip towards the patient’s left.', 'heart'],
  ['Liver', ['liver'], 3, 'Under the ribs on the patient’s right, touching the diaphragm.', 'gut'],
  ['Stomach', ['stomach'], 3, 'Under the ribs on the patient’s left, beside the liver.', 'gut'],
  ['Small intestine', ['small_intestine'], 3, 'Coiled up in the middle of the belly.', 'gut'],
  ['Gallbladder', ['gallbladder'], 4, 'A small green bag tucked under the liver.', 'gut'],
  ['Large intestine', ['large_intestine'], 4, 'A frame around the small intestine: up on the right, across, and down on the left.', 'gut'],
  ['Left lung', ['lung_l'], 4, 'On the patient’s left. It has two lobes and a dent for the heart.', 'lungs'],
  ['Right lung', ['lung_r'], 4, 'On the patient’s right. It has three lobes and is a little bigger.', 'lungs'],
  ['Thymus', ['thymus'], 4, 'Behind the breastbone, just above the heart.', 'blood'],
];
/* name, part, words in the names of its pieces (left side), or none for the whole part */
const HAND = [
    'scaphoid',
    'lunate',
    'triquetral',
    'pisiform',
    'trapezium',
    'trapezoid',
    'capitate',
    'hamate',
    'metacarpal',
    'finger',
    'thumb',
    'little finger',
  ],
  FOOT = ['talus', 'calcaneus', 'navicular', 'cuneiform', 'cuboid', 'metatarsal', 'toe', 'sesamoid'];
const SKELETON = [
  ['Skull', 'skull', null, 'On top of the spine. 22 bones, most of them grown together.'],
  ['Rib cage', 'ribs', null, 'Twelve pairs of ribs around heart and lungs, closed in front by the breastbone.'],
  ['Collarbone', 'arm_bones', ['clavicle'], 'The clavicle: the only strut that holds the arm out from the chest.'],
  ['Shoulder blade', 'arm_bones', ['scapula'], 'The scapula: a flat triangle that glides over the back ribs.'],
  ['Upper arm bone', 'arm_bones', ['humerus'], 'The humerus: from the shoulder to the elbow.'],
  ['Radius', 'arm_bones', ['radius'], 'On the thumb side of the forearm. It turns around the ulna.'],
  ['Ulna', 'arm_bones', ['ulna'], 'On the little finger side of the forearm. Its upper end is the point of your elbow.'],
  ['Bones of the hand', 'arm_bones', HAND, '27 bones: 8 in the wrist, 5 in the palm and 14 in the fingers.'],
  ['Thigh bone', 'leg_bones', ['femur'], 'The femur: from hip to knee, the longest and strongest bone.'],
  ['Kneecap', 'leg_bones', ['patella'], 'The patella: it sits in the tendon of the thigh muscle.'],
  ['Shin bone', 'leg_bones', ['tibia'], 'The tibia: on the inner side, it carries your weight.'],
  ['Calf bone', 'leg_bones', ['fibula'], 'The fibula: thin, on the outer side. Its lower end is the outer ankle.'],
  ['Bones of the foot', 'leg_bones', FOOT, '26 bones, built as an arch that springs with each step.'],
];
const MUSCLES = [
  ['Deltoid', 'muscles', ['deltoid'], 'The cap of the shoulder. It lifts the arm to the side.'],
  ['Pectoralis major', 'muscles', ['pectoralis major'], 'The big chest muscle. It pulls the arm forward and in.'],
  ['Biceps', 'muscles', ['biceps brachii'], 'On the front of the upper arm. It bends the elbow and turns the palm up.'],
  ['Brachioradialis', 'muscles', ['brachioradialis'], 'Along the thumb side of the forearm. It bends the elbow with a hammer in the hand.'],
  ['Rectus abdominis', 'muscles_deep', ['rectus abdominis'], 'The straight belly muscle, from the ribs to the pubic bone.'],
  ['External oblique', 'muscles', ['external oblique'], 'On the side of the belly. It turns and bends the trunk.'],
  ['Sartorius', 'muscles', ['sartorius'], 'The tailor’s muscle, the longest of all, slants across the thigh.'],
  ['Rectus femoris', 'muscles', ['rectus femoris'], 'Straight down the middle of the thigh. It stretches the knee.'],
  ['Vastus lateralis', 'muscles', ['vastus lateralis'], 'On the outer side of the thigh, part of the quadriceps.'],
  ['Vastus medialis', 'muscles', ['vastus medialis'], 'The teardrop on the inner side, just above the knee.'],
  ['Tibialis anterior', 'muscles', ['tibialis anterior'], 'Along the front of the shin. It lifts the foot.'],
  ['Masseter', 'muscles', ['masseter'], 'At the angle of the jaw. The strongest chewing muscle.'],
  ['Sternocleidomastoid', 'muscles', ['sternocleidomastoid'], 'From behind the ear to the breastbone. It turns the head.'],
  ['Gracilis', 'muscles', ['gracilis'], 'A slim strap on the inner side of the thigh.'],
];
export function pieces(kind, seed) {
  const R = rng('build' + seed);
  if (kind !== 'organs')
    return shuffle(kind === 'bones' ? SKELETON : MUSCLES, R)
      .slice(0, 10)
      .map(([name, part, like, why]) => ({ name, parts: [part], like, why, mod: 'muscle' }));
  const of = (k, n) =>
    shuffle(
      ORGANS.filter(o => o[2] === k),
      R,
    ).slice(0, n);
  return [...of(1, 2), ...of(2, 3), ...of(3, 3), ...of(4, 2)].map(([name, parts, , why, mod]) => ({ name, parts, why, mod }));
}
export function start(ctx) {
  const kind = ['bones', 'muscles'].includes(ctx.opt) ? ctx.opt : 'organs',
    Q = pieces(kind, ctx.seed),
    H = hud({ sc: 'points', n: 'of 10' }),
    tray = h('div.tray', h('b', 'Fetching the body…'), h('span')),
    ring = h('div.target', { hidden: true }),
    layer = h('div', { style: { position: 'absolute', inset: 0, 'pointer-events': 'none', 'z-index': 5 } }),
    tell = teller(ctx.root, { top: `calc(${ctx.top}px + var(--st))` });
  if (!stage.mount(ctx.root, { zoom: false })) {
    tell.el.remove();
    return ctx.no3d();
  }
  ctx.hud.prepend(H);
  ctx.root.append(tray, ring, layer);
  ctx.root.classList.add('build');
  stage.ctl.enabled = false;
  stage.canvas.style.touchAction = 'none';
  const V3 = THREE.Vector3,
    full = kind !== 'organs',
    placed = [],
    used = [];
  let i = -1,
    cur = null,
    score = 0,
    clean = 0,
    over = false,
    ready = false,
    t = 0,
    tries = 0,
    w = 0,
    hh = 0,
    spin = 0,
    grab = null;
  /* ---------- the picture ---------- */
  const missing = () => Q.filter(q => !placed.includes(q)),
    ids = (part, like) => (stage.model?.parts.get(part)?.names || []).flatMap((n, k) => (like.some(x => n.toLowerCase().includes(x)) ? [k] : [])),
    state = () => {
      if (kind === 'organs')
        return {
          show: ['ribs', 'spine', 'skull'],
          only: placed.flatMap(q => q.parts),
          exact: true,
          ghost: ['skin', 'ribs', 'spine', 'pelvis'],
          hide: [],
          live: { beat: 70, breathe: 14 },
          still: true,
        };
      const off = {},
        whole = [];
      if (kind === 'bones') {
        for (const q of missing()) q.like ? (off[q.parts[0]] = [...(off[q.parts[0]] || []), ...ids(q.parts[0], q.like)]) : whole.push(q.parts[0]);
        const l = BONES.filter(b => !whole.includes(b));
        return { show: l, only: [...l, 'pelvis'], ghost: ['skin'], off, live: { breathe: 0 }, still: true };
      }
      for (const part of ['muscles', 'muscles_deep']) {
        const on = new Set(placed.filter(q => q.parts[0] === part).flatMap(q => ids(part, q.like)));
        off[part] = (stage.model?.parts.get(part)?.names || []).map((_, k) => k).filter(k => !on.has(k));
      }
      return {
        show: [...BONES, 'muscles', 'muscles_deep'],
        only: [...BONES, 'pelvis', 'eyes', 'muscles', 'muscles_deep'],
        ghost: [],
        off,
        live: { breathe: 0 },
        still: true,
      };
    },
    aim = () => {
      const asp = stage.cam.aspect || 1,
        tall = full ? 2.85 : 1.46, // how much of the body the height of the screen must hold
        wide = (full ? 0.86 : 0.62) / asp,
        d = Math.max(tall, wide) / 0.536;
      stage.look({ dir: [0, -1, 0.02], at: [0, 0, full ? -0.03 : 0.44], dist: d / Math.max(1, 0.92 / asp) }, [], 1, true);
      stage.pan(0, -0.085);
      stage.ctl.update();
      stage.cam.updateMatrixWorld(true);
    };
  /* ---------- from the screen into the model, and back ---------- */
  const px = c => {
      const p = c.clone().multiplyScalar(stage.unit).add(stage.root.position).project(stage.cam);
      return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * hh];
    },
    at = (x, y, c) => {
      const cam = stage.cam,
        f = cam.getWorldDirection(new V3()),
        n = new V3((x / w) * 2 - 1, 1 - (y / hh) * 2, 0.5).unproject(cam).sub(cam.position).normalize(),
        o = c.clone().multiplyScalar(stage.unit).add(stage.root.position);
      return cam.position
        .clone()
        .addScaledVector(n, o.sub(cam.position).dot(f) / n.dot(f))
        .sub(stage.root.position)
        .divideScalar(stage.unit);
    },
    rest = () => [w / 2, hh - (i ? 68 : 75)]; // the first piece leaves room for the hint
  const next = () => {
    i++;
    if (i >= Q.length) return end();
    const q = Q[i],
      side = q.like ? (like => ids(q.parts[0], like))(q.like) : null,
      left = side?.filter(k => /\bleft\b/i.test(stage.model.parts.get(q.parts[0]).names[k])),
      right = side?.filter(k => !left.includes(k)),
      mesh = q.parts.map(p => stage.copy(p, side ? left : null)).filter(Boolean),
      box = new THREE.Box3();
    mesh.forEach(m => box.union(m.userData.box));
    const c = box.getCenter(new V3()),
      r = box.getSize(new V3()).length() / 2,
      homes = [c];
    if (right?.length) homes.push(new V3(-c.x, c.y, c.z)); // its twin on the other side counts too
    mesh.forEach(m => {
      m.renderOrder = 3;
      stage.model.group.add(m);
    });
    cur = { q, mesh, c, r, homes, x: w / 2, y: hh + 60, s: 1, go: 'tray', glow: 0 };
    tries = 0;
    t = 0;
    grab = null;
    ring.hidden = true;
    tray.children[0].textContent = q.name;
    tray.children[1].textContent = i ? '' : 'Drag it to its place in the body.';
    H.set({ sc: score, n: i + 1 });
    ctx.tick(score, { p: i }, true);
  };
  const drop = () => {
    const [bx, by] = [cur.x, cur.y];
    if (by > hh - 128) {
      cur.go = 'tray'; // let go too early: no harm done
      return;
    }
    const rr = Math.abs(px(cur.c.clone().add(new V3(0, cur.r, 0)))[1] - px(cur.c)[1]),
      best = cur.homes.map(c => [c, ...px(c)]).sort((a, b) => Math.hypot(a[1] - bx, a[2] - by) - Math.hypot(b[1] - bx, b[2] - by))[0],
      dx = best[1] - bx,
      dy = best[2] - by,
      near = clamp(rr * 0.5, 28, 54);
    if (Math.hypot(dx, dy) <= near) {
      const p = tries === 0 ? Math.round(100 - 30 * clamp((t - 6) / 18, 0, 1)) : tries === 1 ? 50 : 20;
      score += p;
      if (!tries) clean++;
      cur.go = 'home';
      cur.home = best;
      cur.glow = 1.3;
      ring.hidden = true;
      snd.good();
      snd.buzz(15);
      pop(layer, best[1], best[2] - 20, '+' + p);
      tell.say('ok', cur.q.name, cur.q.why);
      tray.children[0].textContent = '';
      tray.children[1].textContent = '';
      ctx.tick(score, { p: i + 1 }, true);
      H.set({ sc: score });
      return;
    }
    tries++;
    snd.bad();
    snd.buzz(40);
    const say =
      [Math.abs(dy) > near * 0.6 && (dy < 0 ? 'higher' : 'lower'), Math.abs(dx) > near * 0.6 && `more to the patient’s ${dx > 0 ? 'left' : 'right'}`]
        .filter(Boolean)
        .join(', and ') || 'very close, a little further';
    tell.say('no', say[0].toUpperCase() + say.slice(1), tries > 1 ? 'The circle shows you where.' : '');
    if (tries === 1) ctx.miss(cur.q.name, cur.q.why, cur.q.mod);
    if (tries > 1) {
      const [x, y] = px(cur.c);
      Object.assign(ring.style, { left: x + 'px', top: y + 'px', width: Math.max(56, rr * 1.5) + 'px' });
      ring.hidden = false;
    }
    cur.go = 'tray';
  };
  /* ---------- the hand ---------- */
  const pos = e => {
      const b = ctx.root.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    },
    down = e => {
      if (!cur || cur.go === 'home' || !ctx.go() || !ready || e.target.closest('button,a')) return;
      const [x, y] = pos(e),
        onIt = Math.hypot(x - cur.x, y - cur.y) < 120 || y > hh - 150;
      /* lift it above the finger, so the hand does not hide the place, and keep it close to the hand even when it is caught while still sliding in;
         a tap on the body sends it straight there */
      grab = {
        dx: onIt ? clamp(cur.x - x, -40, 40) : 0,
        dy: onIt ? clamp(cur.y - y, -40, 24) : 0,
        lift: e.pointerType === 'mouse' || !onIt ? 0 : 58,
        x,
        y,
      };
      cur.go = 'drag';
      ctx.root.setPointerCapture?.(e.pointerId);
      tell.hide();
      snd.tick();
    },
    move = e => grab && ([grab.x, grab.y] = pos(e)),
    up = () => {
      if (!grab) return;
      if (cur?.go === 'drag') [cur.x, cur.y] = [grab.x + grab.dx, grab.y + grab.dy - grab.lift]; // where the hand is, not where a slow phone still shows it
      grab = null;
      if (cur?.go === 'drag') drop();
    };
  ctx.root.addEventListener('pointerdown', down);
  ctx.root.addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  const settle = () => {
    placed.push(cur.q);
    cur.mesh.forEach(m => {
      m.removeFromParent();
      used.push(m); // kept until the end: the next piece draws with the same program, and building it again would make a phone stutter
    });
    cur = null;
    stage.set(state());
    next();
  };
  const end = () => {
    spin = 0.01;
    tray.hidden = true;
    tell.say(
      'ok',
      kind === 'organs' ? 'All back in place' : kind === 'bones' ? 'The skeleton is whole again' : 'Ready to move',
      'Have a look from all sides.',
    );
    stage.touched = -1e9;
    stage.auto = 15;
    snd.win();
  };
  stage.onFrame = dt => {
    if (over) return;
    if (ready && (stage.w !== w || stage.h !== hh)) {
      w = stage.w;
      hh = stage.h;
      aim();
    }
    if (ctx.go() && ready) t += dt;
    if (spin) {
      spin += dt;
      if (spin > 4.4) {
        over = true;
        ctx.finish({
          score,
          lines: [
            `${clean} of ${Q.length} in the right place at the first try.`,
            clean > 7 ? 'A surgeon would trust you with the map.' : 'Look at the body page and try to say where each piece lies.',
          ],
        });
      }
    }
    if (!cur) return;
    ctx.probe?.(cur.go === 'home' ? null : { x: px(cur.c)[0], y: px(cur.c)[1] });
    const c = cur,
      k = 1 - Math.exp(-dt * (c.go === 'home' ? 11 : 16)),
      R0 = Math.abs(px(c.c.clone().add(new V3(0, c.r, 0)))[1] - px(c.c)[1]) || 1,
      big = clamp((i ? 41 : 31) / R0, 0.4, 3.4); // small enough to stay below its name
    let to = rest(),
      s = big;
    if (c.go === 'drag' && grab) {
      to = [grab.x + grab.dx, grab.y + grab.dy - grab.lift];
      s = to[1] < hh - 150 ? 1 : big;
    } else if (c.go === 'home') {
      to = [c.home[1], c.home[2]];
      s = 1;
    }
    c.x += (to[0] - c.x) * (c.go === 'drag' ? 1 - Math.exp(-dt * 34) : k);
    c.y += (to[1] - c.y) * (c.go === 'drag' ? 1 - Math.exp(-dt * 34) : k);
    c.s += (s - c.s) * k;
    const p = at(c.x, c.y, c.c).addScaledVector(c.c, -c.s);
    c.mesh.forEach(m => {
      m.position.copy(p);
      m.scale.setScalar(c.s);
      const u = m.material.userData.u;
      u.uHi.value = c.go === 'home' ? clamp(c.glow, 0, 1) : 0.12;
    });
    if (c.go === 'home') {
      c.glow -= dt;
      if (c.glow <= 0) settle();
    }
  };
  /* two passes: the body above the tray, then the loose piece on top of everything */
  stage.paint = () => {
    const r = stage.r,
      kids = stage.model?.group.children || [],
      low = tray.hidden ? 0 : tray.offsetHeight + 10;
    if (!cur) return r.render(stage.scene, stage.cam);
    cur.mesh.forEach(m => (m.visible = false));
    r.clear(); // all of it, the tray too
    r.setScissorTest(low > 0);
    r.setScissor(0, low, stage.w, stage.h - low);
    r.render(stage.scene, stage.cam);
    r.setScissorTest(false);
    const was = kids.map(k => k.visible);
    kids.forEach(k => (k.visible = false));
    cur.mesh.forEach(m => (m.visible = true));
    r.autoClear = false;
    r.clearDepth();
    r.render(stage.scene, stage.cam);
    r.autoClear = true;
    kids.forEach((k, j) => (k.visible = was[j]));
    cur.mesh.forEach(m => (m.visible = true));
  };
  (async () => {
    const m = await stage.show('body', { ...state(), view: 'home' }).catch(() => null);
    if (over || !m) return;
    for (const k of kind === 'muscles' ? ['bones', 'muscles'] : ['bones']) {
      tray.children[0].textContent = k === 'bones' ? 'Fetching the bones…' : 'Fetching the muscles…';
      while (!(await stage.pack(k).catch(() => false)) && !over) if (!full || !(await stage.again())) break; // without them there is nothing to place
      if (over) return;
    }
    stage.set(state());
    w = stage.w;
    hh = stage.h;
    aim();
    ready = true;
    next();
  })();
  return () => {
    over = true;
    stage.onFrame = stage.paint = null;
    stage.auto = 0;
    [...used, ...(cur?.mesh || [])].forEach(m => stage.drop(m));
    used.length = 0;
    cur = null;
    ctx.root.removeEventListener('pointerdown', down);
    ctx.root.removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    stage.ctl.enabled = true;
    stage.canvas.style.touchAction = 'pan-y';
    stage.pan(0, 0);
    stage.unmount(ctx.root);
    ctx.root.classList.remove('build');
    [tray, ring, layer, tell.el, H].forEach(e => e.remove());
  };
}

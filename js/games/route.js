// Blood Run. You are a red cell. Each run is a real way round the double circulation: at every fork three openings,
// one of them right. The next piece of vessel is built while you ride.
import { h, rng, shuffle } from '../ui.js';
import { arena, steer, hud, frame, teller, pop, THREE, U, clamp } from './kit.js';
import { rbcGeometry } from '../stage.js';
import * as snd from '../sound.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/* a stretch of the way: name, radius, wall colour (linear light), speed, kind of wall, oxygen-rich?, line on the map */
const SEC = {
  cava: [
    'Vena cava',
    4.8,
    [0.19, 0.032, 0.062],
    24,
    'vein',
    0,
    [
      [22, 118],
      [13, 108],
      [13, 62],
      [27, 58],
    ],
  ],
  ra: [
    'Right atrium',
    7.4,
    [0.32, 0.04, 0.06],
    17,
    'heart',
    0,
    [
      [27, 58],
      [37, 65],
    ],
  ],
  rv: [
    'Right ventricle',
    7.2,
    [0.36, 0.038, 0.045],
    18,
    'heart',
    0,
    [
      [37, 65],
      [41, 82],
      [46, 70],
    ],
  ],
  pa: [
    'Pulmonary artery',
    4.8,
    [0.25, 0.045, 0.08],
    25,
    'artery',
    0,
    [
      [46, 70],
      [46, 44],
      [22, 30],
      [25, 14],
    ],
  ],
  lung: [
    'Lung capillaries',
    3.6,
    [0.54, 0.15, 0.145],
    15,
    'lung',
    0,
    [
      [25, 14],
      [75, 14],
    ],
  ],
  pv: [
    'Pulmonary vein',
    4.8,
    [0.46, 0.062, 0.045],
    24,
    'vein',
    1,
    [
      [75, 14],
      [78, 30],
      [60, 44],
      [63, 57],
    ],
  ],
  la: [
    'Left atrium',
    7.4,
    [0.46, 0.06, 0.05],
    17,
    'heart',
    1,
    [
      [63, 57],
      [65, 65],
    ],
  ],
  lv: [
    'Left ventricle',
    7.2,
    [0.44, 0.042, 0.032],
    19,
    'heart',
    1,
    [
      [65, 65],
      [61, 82],
      [55, 70],
    ],
  ],
  ao: [
    'Aorta',
    6,
    [0.56, 0.105, 0.058],
    29,
    'artery',
    1,
    [
      [55, 70],
      [54, 51],
      [87, 48],
      [87, 96],
    ],
  ],
  art: [
    'Artery',
    4.6,
    [0.52, 0.09, 0.055],
    24,
    'artery',
    1,
    [
      [87, 96],
      [87, 108],
      [78, 118],
    ],
  ],
  org: [
    'Capillaries',
    3.6,
    [0.5, 0.095, 0.07],
    15,
    'tissue',
    1,
    [
      [78, 118],
      [22, 118],
    ],
  ],
  liver: [
    'The liver',
    4.2,
    [0.3, 0.07, 0.035],
    16,
    'tissue',
    0,
    [
      [22, 118],
      [18, 114],
    ],
  ],
};
/* places that call for oxygen: artery, vein, what is special */
const GOAL = {
  brain: ['the brain', 'Carotid artery', 'Jugular vein', 'The brain is 2% of your weight and burns 20% of your oxygen.'],
  muscle: [
    'the heart muscle',
    'Coronary artery',
    'Coronary sinus',
    'The heart muscle cannot use the blood inside its chambers. Its own arteries are the very first branches of the aorta.',
  ],
  kidney: ['the kidneys', 'Renal artery', 'Renal vein', 'A fifth of the blood your heart pumps goes to the kidneys, mostly to be cleaned.'],
  gut: [
    'the gut',
    'Mesenteric artery',
    'Portal vein',
    'Blood from the gut goes to the liver first, so that the liver can check what you have eaten.',
  ],
  leg: ['the calf', 'Femoral artery', 'Femoral vein', 'When you run, the leg muscles take most of the blood your heart can pump.'],
  arm: ['the biceps', 'Brachial artery', 'Brachial vein', 'The brachial artery is where your blood pressure is measured.'],
};
/* forks: [question, right, wrong, wrong, why]. The first time round and the second */
const FORK = {
  ra: [
    [
      'Which way to the lungs?',
      'Right ventricle',
      'Left atrium',
      'Aorta',
      'The right atrium empties into the right ventricle. The two sides of the heart have no door between them.',
    ],
    [
      'Which valve leads on?',
      'Tricuspid valve',
      'Mitral valve',
      'Aortic valve',
      'The tricuspid valve lies between the right atrium and the right ventricle.',
    ],
  ],
  rv: [
    [
      'Which way to the lungs?',
      'Pulmonary artery',
      'Aorta',
      'Pulmonary vein',
      'Arteries lead away from the heart. The pulmonary artery is the only one that carries dark blood.',
    ],
    ['Which valve leads on?', 'Pulmonary valve', 'Aortic valve', 'Tricuspid valve', 'The pulmonary valve is the exit of the right ventricle.'],
  ],
  lung: [
    [
      'Loaded! How do you leave the lungs?',
      'Pulmonary vein',
      'Pulmonary artery',
      'Vena cava',
      'Veins lead to the heart. Four pulmonary veins bring the fresh blood back.',
    ],
    [
      'Where does the fresh blood go?',
      'Left side of the heart',
      'Right side of the heart',
      'Straight to the organs',
      'From the lungs back to the heart, on the left. It needs the strong pump.',
    ],
  ],
  la: [
    [
      'Which chamber comes next?',
      'Left ventricle',
      'Right ventricle',
      'The lungs',
      'The left atrium empties into the left ventricle, through the mitral valve.',
    ],
  ],
  lv: [
    [
      'The strongest pump! Where does it send you?',
      'Aorta',
      'Pulmonary artery',
      'Vena cava',
      'The left ventricle feeds the whole body, and every way there begins in the aorta.',
    ],
    [
      'Which valve leads on?',
      'Aortic valve',
      'Mitral valve',
      'Pulmonary valve',
      'The aortic valve is the exit of the left ventricle. Its snap is part of the second heart sound.',
    ],
  ],
};
const CH = 26,
  WALL = 7.2, // radius of a fork, and of its openings, and where they are
  DOOR = 2.15,
  DX = [-4.15, 0, 4.15],
  DY = [-1.4, 2.5, -1.4],
  PULSE = { artery: 0.3, heart: 0.2, vein: 0.05 },
  KIND = { artery: 0, heart: 1, lung: 2, tissue: 3 },
  small = k => k === 'lung' || k === 'tissue',
  smooth = t => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
/* the whole run, the same for everybody with this seed */
export function plan(seed) {
  const R = rng('run' + seed),
    [g1, g2] = shuffle(Object.keys(GOAL), R),
    way = [],
    names = i =>
      shuffle(
        Object.values(GOAL).map(g => g[i]),
        R,
      ),
    go = (id, o = {}) => way.push({ id, name: SEC[id][0], ...o }),
    fork = (id, k) => {
      const [q, ...a] = FORK[id][k];
      return { q, right: a[0], opts: a.slice(0, 3), why: a[3] };
    },
    out = (g, i, q, why) => ({
      q,
      right: GOAL[g][i],
      opts: [
        GOAL[g][i],
        ...names(i)
          .filter(n => n !== GOAL[g][i])
          .slice(0, 2),
      ],
      why,
    }),
    lap = (k, g) => {
      go('ra', { fork: fork('ra', k), goal: 'the lungs' });
      go('rv', { fork: fork('rv', k), goal: 'the lungs' });
      go('pa', { goal: 'the lungs' });
      go('lung', { fork: fork('lung', k), goal: GOAL[g][0], load: 1 });
      go('pv', { goal: GOAL[g][0] });
      go('la', { fork: k ? null : fork('la', 0), goal: GOAL[g][0] });
      go('lv', { fork: fork('lv', k), goal: GOAL[g][0] });
      go('ao', {
        fork: out(g, 1, `Which artery leads to ${GOAL[g][0]}?`, `The ${GOAL[g][1].toLowerCase()} leads to ${GOAL[g][0]}. ${GOAL[g][3]}`),
        goal: GOAL[g][0],
      });
      go('art', { name: GOAL[g][1], goal: GOAL[g][0] });
      go('org', {
        name: `Capillaries of ${GOAL[g][0]}`,
        goal: GOAL[g][0],
        give: 1,
        fork: k
          ? null
          : out(
              g,
              2,
              'Empty again. Which vein takes you home?',
              `The ${GOAL[g][2].toLowerCase()} drains ${GOAL[g][0]}.${g === 'gut' ? ' It leads to the liver, not straight to the heart.' : ''}`,
            ),
        last: k,
      });
    };
  lap(0, g1);
  if (g1 === 'gut') go('liver', { goal: 'the heart' });
  go('cava', {
    name: g1 === 'muscle' ? 'Coronary sinus' : ['brain', 'arm'].includes(g1) ? 'Superior vena cava' : 'Inferior vena cava',
    goal: 'the heart',
  });
  lap(1, g2);
  let s = 0;
  way.forEach((w, i) => {
    w.len = CH * (w.fork ? (w.load || w.give ? 5 : i ? 4 : 5) : w.give || w.load ? 5 : w.id === 'la' ? 2 : 3);
    w.s = s;
    s += w.len;
    if (w.fork) {
      w.fork.opts = shuffle(w.fork.opts, R);
      w.fork.ok = w.fork.opts.indexOf(w.fork.right);
    }
    const from = way[i - 1]?.fork?.ok; // a new vessel begins where its opening was
    w.off = from === undefined ? 0 : DX[from];
    w.offY = from === undefined ? 0 : DY[from];
  });
  return { way, goals: [g1, g2], end: s };
}

/* ---------- the road: a wandering centre line ---------- */
const bend = s =>
    new THREE.Vector3(Math.sin(s * 0.021 + 1) * 13 + Math.sin(s * 0.0083) * 24, Math.sin(s * 0.017) * 8 + Math.cos(s * 0.0061) * 13, -s),
  UP = new THREE.Vector3(0, 1, 0),
  F = s => {
    const p = bend(s),
      t = bend(s + 0.5)
        .sub(bend(s - 0.5))
        .normalize(),
      right = new THREE.Vector3().crossVectors(t, UP).normalize(),
      up = new THREE.Vector3().crossVectors(right, t).normalize();
    return { p, t, right, up };
  },
  P = (s, x, y) => {
    const f = F(s);
    return f.p.addScaledVector(f.right, x).addScaledVector(f.up, y);
  };
/* whole numbers in front of a: once round the vessel must end where it began */
const wob = (a, b) => Math.sin(a * 3 + b * 1.7) * 0.5 + Math.sin(a * 7 - b * 2.9) * 0.3 + Math.sin(a * 13 + b * 5.1) * 0.2;

/* ---------- living wall: wet lining, muscle ropes, elastic folds, single cells ---------- */
const wallMaterial = () =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uNoise: U.uNoise,
      uLamp: { value: new THREE.Vector3() },
      uFog: { value: new THREE.Color() },
      uBeat: { value: 0 },
      uSign: { value: 1 },
    },
    vertexShader: `
    attribute vec3 tint; attribute vec4 kind; varying vec3 vP, vN, vC; varying vec4 vK; varying vec2 vT; varying float vD; uniform float uBeat, uSign;
    void main() { vC = tint; vK = kind; vT = uv; vN = normal;
      vec3 p = position + normal * uSign * uBeat * (kind.x * .34 - kind.y * .55);   // arteries stretch while the heart squeezes
      vP = p; vec4 m = viewMatrix * vec4(p, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `
    uniform sampler2D uNoise; uniform vec3 uLamp, uFog; varying vec3 vP, vN, vC; varying vec4 vK; varying vec2 vT; varying float vD;
    vec3 nz(vec2 p) { vec4 t = texture2D(uNoise, p); return vec3(t.r, t.gb - .5); }                                    // height, and its slope both ways
    void main() {
      vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
      float artery = vK.x, heart = vK.y, lung = vK.z, tissue = vK.w, cap = lung + tissue, near = smoothstep(46., 6., vD);
      vec3 a = nz(vT * vec2(.2, .5)), b = nz(vT * vec2(.6, .9) + .37), c = nz(vT * vec2(1.2, 1.9) + .11), streak = nz(vT * vec2(.8, .12) + .6), o = nz(vT * vec2(.4, .34) + .2);
      float m = 1. - abs(2. * o.x - 1.), rope = pow(m, 4.), w = vT.x * 18.85 + a.x * 6., fold = .5 + .5 * sin(w);
      vec2 q = vT * vec2(1.6, 2.4) + (vec2(a.x, b.x) - .5) * .7; q.x += .5 * mod(floor(q.y), 2.); vec2 e = fract(q) - .5, ed = abs(e.x) > abs(e.y) ? vec2(sign(e.x), 0.) : vec2(0., sign(e.y));
      float cell = 1. - smoothstep(.34, .50, max(abs(e.x), abs(e.y))), nuc = smoothstep(.29, .08, length(e * vec2(1., 1.6)));
      float H = a.x * .45 + b.x * .28 + c.x * .12 + streak.x * .28 * (1. - heart) + heart * rope * .9 + artery * fold * .22 + cap * (cell * .25 + nuc * .45);
      vec2 g = a.yz * 1.1 + b.yz * 1. + c.yz * .75 * near + streak.yz * vec2(.9, .15) * (1. - heart); g += heart * -8. * m * m * m * sign(2. * o.x - 1.) * o.yz * .55; g.x += artery * cos(w) * .20; g -= cap * (ed * cell * (1. - cell) * 1.8 + normalize(e + 1e-4) * nuc * (1. - nuc) * 2.2);
      vec3 dx = dFdx(vP), dy = dFdy(vP), k1 = cross(dy, N), k2 = cross(N, dx); vec2 ux = dFdx(vT), uy = dFdy(vT); vec3 T = k1 * ux.x + k2 * uy.x, B = k1 * ux.y + k2 * uy.y; float iv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); N = normalize(N - (T * g.x + B * g.y) * iv * 1.35);
      vec3 L = uLamp - vP; float far = 1. / (1. + dot(L, L) * .012); L = normalize(L);
      float soft = clamp((dot(N, L) + .30) / 1.30, 0., 1.), face = max(dot(N, V), 0.);
      vec3 col = vC * (.42 + .90 * H); col = mix(col, col * vec3(.60, .38, .80), cap * nuc * .6); col *= mix(1., .55 + .45 * cell, cap);
      vec3 lit = col * (soft * far * 2.9 + face / (1. + vD * vD * .03) * .50 + .05);
      lit += vC * vec3(1.35, .30, .22) * pow(1. - face, 2.5) * far * 1.1;                                              // light bleeding through wet tissue
      lit += (lung * vec3(.09, .36, .46) * 1.5 + tissue * vec3(.50, .20, .03)) * (1. - cell) * far;                    // air behind one wall, working muscle behind the other
      float s = max(dot(N, normalize(L + V)), 0.); lit += vec3(1., .93, .88) * (pow(s, 60.) * .50 + pow(s, 12.) * .05) * far * (.5 + c.x) * smoothstep(4., 17., vD);
      lit *= mix(.34, 1., smoothstep(.5, 13., vD));
      gl_FragColor = vec4(mix(lit, uFog, 1. - exp(-vD * vD * .00042)), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });

/* ---------- things in the blood ---------- */
const lumpy = (r, w, a, seg = 44) => {
  let g = new THREE.SphereGeometry(1, seg, (seg * 0.7) | 0);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(
      r * (1 + a * (wob(v.x * w + v.z * 1.3, v.y * w) + 0.35 * Math.sin(v.z * w * 4.1 + v.x * 3.7) * Math.sin(v.y * w * 3.3 - v.z * 5))),
    );
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
};
function plaque() {
  // fat and scar under a thin cap, on the wall
  plaque.g ||= (() => {
    const g = lumpy(1, 1.25, 0.15, 56),
      p = g.attributes.position,
      c = [],
      A = new THREE.Color(0xf4c667),
      B = new THREE.Color(0xa83224);
    for (let i = 0; i < p.count; i++) {
      const q = A.clone().lerp(B, clamp(0.3 - 0.55 * p.getY(i) + 0.75 * wob(p.getX(i) * 2.6, p.getZ(i) * 2.1 + p.getY(i) * 1.7), 0, 0.92));
      c.push(q.r, q.g, q.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return g;
  })();
  plaque.m ||= new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    emissive: 0x4a1c0c,
    emissiveIntensity: 0.55,
    roughness: 0.4,
    clearcoat: 0.8,
    clearcoatRoughness: 0.3,
  });
  return new THREE.Mesh(plaque.g, plaque.m);
}

/* the map: heart in the middle, lungs above, the organ below; blue is dark blood, red is fresh */
function chart(name) {
  const NS = 'http://www.w3.org/2000/svg',
    e = (t, a, k = []) => {
      const x = document.createElementNS(NS, t);
      for (const i in a) x.setAttribute(i, a[i]);
      x.append(...k);
      return x;
    },
    line = l => l.map(p => p.join()).join(' '),
    dot = e('circle', { r: 5.5, fill: '#fff', stroke: '#052f2f', 'stroke-width': 2 }),
    ring = e('circle', { r: 9, fill: 'none', stroke: '#ffc94a', 'stroke-width': 3, class: 'pulse2' }),
    text = (x, y, s) =>
      e('text', { x, y, 'text-anchor': 'middle', 'font-size': Math.min(13, 118 / s.length), 'font-weight': 700, fill: '#fff' }, [s]),
    place = text(50, 104, name),
    svg = e('svg', { viewBox: '0 0 100 130', 'aria-hidden': 'true' }, [
      e('path', { d: 'M27 55c4-6 17-6 23 0c6-6 19-6 23 0c4 14-8 26-23 34c-15-8-27-20-23-34z', fill: '#7a1f1a', opacity: 0.75 }),
      ...['cava', 'ra', 'rv', 'pa', 'pv', 'la', 'lv', 'ao', 'art'].map(k =>
        e('polyline', {
          points: line(SEC[k][6]),
          fill: 'none',
          stroke: SEC[k][5] ? '#ff5b45' : '#6f86ff',
          'stroke-width': 5,
          'stroke-linejoin': 'round',
          'stroke-linecap': 'round',
        }),
      ),
      e('line', { x1: 25, y1: 14, x2: 50, y2: 14, stroke: '#6f86ff', 'stroke-width': 5 }),
      e('line', { x1: 50, y1: 14, x2: 75, y2: 14, stroke: '#ff5b45', 'stroke-width': 5 }),
      e('line', { x1: 78, y1: 118, x2: 50, y2: 118, stroke: '#ff5b45', 'stroke-width': 5 }),
      e('line', { x1: 50, y1: 118, x2: 22, y2: 118, stroke: '#6f86ff', 'stroke-width': 5 }),
      text(50, 35, 'Lungs'),
      place,
      ring,
      dot,
    ]);
  return {
    el: h('div.chart', svg),
    at(id, u) {
      const l = SEC[id][6],
        d = l.slice(1).map((p, i) => Math.hypot(p[0] - l[i][0], p[1] - l[i][1]));
      let q = clamp(u, 0, 1) * d.reduce((a, b) => a + b, 0),
        i = 0;
      while (i < d.length - 1 && q > d[i]) q -= d[i++];
      const f = d[i] ? Math.min(1, q / d[i]) : 0;
      dot.setAttribute('transform', `translate(${l[i][0] + (l[i + 1][0] - l[i][0]) * f},${l[i][1] + (l[i + 1][1] - l[i][1]) * f})`);
    },
    aim(goal, organ) {
      ring.setAttribute('transform', goal === 'the lungs' ? 'translate(50,14)' : goal === 'the heart' ? 'translate(32,60)' : 'translate(50,118)');
      place.textContent = organ;
      place.setAttribute('font-size', Math.min(13, 118 / organ.length));
    },
  };
}

export function start(ctx) {
  const A = arena(ctx.root, { fov: 66, bg: 0x1a0406, label: 'The inside of a blood vessel, seen by a red blood cell' });
  if (!A) return ctx.no3d();
  const { way, end, goals } = plan(ctx.seed),
    FORKS = way.filter(w => w.fork).length,
    R = rng('things' + ctx.seed),
    S = steer(ctx.root),
    H = hud({ sc: 'points', o2: 'oxygen', n: 'forks' }),
    cap = t => t[0].toUpperCase() + t.slice(1),
    bare = g => cap(g.replace(/^the /, '')),
    M = chart(bare(GOAL[goals[0]][0])),
    bar = h('div.order.run', { 'aria-live': 'polite', style: { top: `calc(${ctx.top}px + var(--st))` } }, h('b'), h('span')),
    names = h('div.forks', { style: { top: `calc(${ctx.top + 76}px + var(--st))` } }),
    tell = teller(ctx.root, { bottom: 'calc(22px + var(--sb))' }),
    layer = h('div', { style: { position: 'absolute', inset: 0, 'pointer-events': 'none', 'z-index': 3, overflow: 'hidden' } });
  ctx.hud.prepend(H);
  ctx.root.append(layer, bar, names, M.el);
  const { scene, cam } = A,
    dark = new THREE.Color(0x1a0406);
  scene.environmentIntensity = 0.22;
  scene.fog = new THREE.Fog(dark, 26, 92);

  /* ---------- which vessel, how wide, where its middle is ---------- */
  const seg = s => {
      let i = 0;
      while (i < way.length - 1 && s >= way[i].s + way[i].len) i++;
      return i;
    },
    base = i => SEC[way[i].id][1],
    rad = (i, s) => {
      const w = way[i],
        r = base(i),
        u = s - w.s,
        v = w.len - u,
        a = way[i - 1] ? (way[i - 1].fork ? DOOR * 1.06 : (base(i - 1) + r) / 2) : r,
        b = w.fork ? WALL : way[i + 1] ? (r + base(i + 1)) / 2 : r;
      return u < 22 ? a + (r - a) * smooth(u / 22) : v < 26 ? b + (r - b) * smooth(v / 26) : r;
    },
    mid = (i, s) => way[i].off * (1 - smooth((s - way[i].s) / 32)),
    midY = (i, s) => way[i].offY * (1 - smooth((s - way[i].s) / 32)),
    paint = i => {
      const w = [0, 0, 0, 0],
        q = KIND[SEC[way[i].id][4]];
      if (q !== undefined) w[q] = 1;
      return [...SEC[way[i].id][2], ...w];
    },
    skin = (i, s) => {
      const u = s - way[i].s,
        v = way[i].len - u,
        a = paint(i),
        k = 8,
        n = u < k && way[i - 1] && !way[i - 1].fork ? i - 1 : v < k && way[i + 1] && !way[i].fork ? i + 1 : -1;
      if (n < 0) return a;
      const b = paint(n),
        m = 0.5 * (1 - smooth(Math.max(0, Math.min(u, v)) / k));
      return a.map((x, j) => x + (b[j] - x) * m);
    };

  /* ---------- building the vessel ---------- */
  const wall = wallMaterial(),
    SEG = 48,
    ROWS = 20,
    built = new Map(), // chunk or fork -> things to take away again
    geo = (l, idx, own) => {
      const g = new THREE.BufferGeometry();
      for (const [n, a, z] of l) g.setAttribute(n, new THREE.Float32BufferAttribute(a, z));
      g.setIndex(idx);
      if (!own) g.computeVertexNormals();
      return g;
    },
    put = g => {
      const m = new THREE.Mesh(g, wall);
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };
  /* a tube from s0 to s1; radius and middle are functions of s */
  const tube = (s0, s1, rows, rOf, xOf, yOf, cOf) => {
    const pos = [],
      tint = [],
      kind = [],
      uv = [],
      idx = [],
      n = SEG + 1,
      ds = (s1 - s0) / rows;
    for (let i = -1; i <= rows + 1; i++) {
      const s = s0 + ds * i,
        f = F(s),
        r = rOf(s),
        x0 = xOf(s),
        y0 = yOf(s),
        c = cOf(s);
      for (let j = 0; j <= SEG; j++) {
        const a = (j / SEG) * 6.28319;
        let q = r * (1 + 0.03 * wob(a, s * 0.12));
        q *=
          1 -
          c[4] * smooth((r - 2.4) / 3) * (0.13 * Math.max(0, Math.sin(a * 5 + s * 0.17)) ** 3 + 0.07 * Math.max(0, Math.sin(a * 9 - s * 0.13)) ** 3) -
          (c[5] + c[6]) * 0.05 * Math.max(0, Math.sin(a * 8) * Math.sin(s * 1.15));
        const v = f.p
          .clone()
          .addScaledVector(f.right, x0 + Math.cos(a) * q)
          .addScaledVector(f.up, y0 + Math.sin(a) * q);
        pos.push(v.x, v.y, v.z);
        const g = 0.86 + 0.26 * wob(a * 2, s * 0.23);
        tint.push(c[0] * g, c[1] * g, c[2] * g);
        kind.push(c[3], c[4], c[5], c[6]);
        uv.push((j / SEG) * 5, s * 0.075);
      }
    }
    for (let i = 0; i < rows + 2; i++)
      for (let j = 0; j < SEG; j++) {
        const a = i * n + j;
        idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
      }
    const g = geo(
      [
        ['position', pos, 3],
        ['tint', tint, 3],
        ['kind', kind, 4],
        ['uv', uv, 2],
      ],
      idx,
    );
    g.setIndex(idx.slice(SEG * 6, -SEG * 6)); // the outer rows only gave neighbours the same normals
    const N = g.attributes.normal,
      v = new THREE.Vector3();
    for (let i = 0; i <= rows + 2; i++) {
      const a = i * n,
        b = a + SEG;
      v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, v.x, v.y, v.z);
      N.setXYZ(b, v.x, v.y, v.z);
    }
    if (!tube.sign) {
      const f = F(s0 - ds),
        o = new THREE.Vector3(pos[0], pos[1], pos[2]).sub(f.p);
      wall.uniforms.uSign.value = Math.sign(o.dot(new THREE.Vector3(N.getX(0), N.getY(0), N.getZ(0)))) || 1;
      tube.sign = 1;
    }
    return put(g);
  };
  const chunk = k => {
    const i = seg(k * CH + 1),
      lip = way[i].s === k * CH && way[i - 1]?.fork ? 0.9 : 0; // it begins just behind the soft edge of its opening
    built.set(k, [
      tube(
        k * CH + lip,
        (k + 1) * CH,
        ROWS,
        s => rad(i, s),
        s => mid(i, s),
        s => midY(i, s),
        s => skin(i, s),
      ),
    ]);
  };
  /* the wall across a fork, with three soft-lipped openings */
  const black = new THREE.MeshBasicMaterial({ color: 0x0c0204 }),
    disc = new THREE.CircleGeometry(1, 28);
  const fork = i => {
    const w = way[i],
      sJ = w.s + w.len,
      f = F(sJ),
      c = paint(i),
      d = 0.23,
      n = Math.ceil((WALL + 1.2) / d),
      pos = [],
      tint = [],
      kind = [],
      uv = [],
      idx = [],
      id = new Map(),
      out = [];
    for (let a = -n; a <= n; a++)
      for (let b = -n; b <= n; b++) {
        let x = a * d,
          y = b * d;
        const rho = Math.hypot(x, y);
        if (rho > WALL + 1.1) continue; // it reaches out behind the vessel wall
        let z = 0,
          bad = false;
        for (let j = 0; j < 3; j++) {
          const cx = DX[j],
            cy = DY[j],
            q = Math.hypot(x - cx, y - cy),
            e = q - DOOR;
          if (e < -d * 0.75) bad = true;
          else if (e < d * 0.75) {
            x = cx + ((x - cx) / (q || 1)) * DOOR; // the edge of the opening is a true circle
            y = cy + ((y - cy) / (q || 1)) * DOOR;
          }
          const m = Math.max(0, Math.hypot(x - cx, y - cy) - DOOR);
          z += 1.5 * Math.exp(-m / 0.2) - 0.75 * Math.exp(-(((m - 0.55) / 0.36) ** 2));
        }
        if (bad) continue;
        z -= 1.7 * smooth((Math.hypot(x, y) - (WALL - 1.5)) / 1.7) - 0.16 * wob(x * 0.5, y * 0.5);
        id.set(a * 1000 + b, pos.length / 3);
        const v = f.p.clone().addScaledVector(f.right, x).addScaledVector(f.up, y).addScaledVector(f.t, z),
          g = 0.86 + 0.24 * wob(x * 0.4, y * 0.4);
        pos.push(v.x, v.y, v.z);
        tint.push(c[0] * g, c[1] * g, c[2] * g);
        kind.push(c[3], c[4], c[5], c[6]);
        uv.push(x * 0.14 + 3, y * 0.14 + i);
      }
    for (let a = -n; a < n; a++)
      for (let b = -n; b < n; b++) {
        const q = [a * 1000 + b, (a + 1) * 1000 + b, (a + 1) * 1000 + b + 1, a * 1000 + b + 1].map(k => id.get(k));
        if (q[0] !== undefined && q[1] !== undefined && q[2] !== undefined) idx.push(q[0], q[1], q[2]);
        if (q[0] !== undefined && q[2] !== undefined && q[3] !== undefined) idx.push(q[0], q[2], q[3]);
      }
    out.push(
      put(
        geo(
          [
            ['position', pos, 3],
            ['tint', tint, 3],
            ['kind', kind, 4],
            ['uv', uv, 2],
          ],
          idx,
        ),
      ),
    );
    for (let j = 0; j < 3; j++) {
      if (j === w.fork.ok) continue; // behind the right one the way goes on
      const cx = DX[j],
        cy = DY[j];
      /* the wrong ones look just the same from here: they bend away into the dark */
      const ox = cx - DX[w.fork.ok],
        oy = cy - DY[w.fork.ok],
        l = Math.hypot(ox, oy),
        away = u => 0.42 * u + 0.035 * u * u,
        side = paint(i + 1);
      out.push(
        tube(
          sJ + 0.9,
          sJ + 18,
          12,
          s => DOOR * (1.06 + 0.012 * (s - sJ)),
          s => cx + (ox / l) * away(s - sJ),
          s => cy + (oy / l) * away(s - sJ),
          () => side,
        ),
      );
      const m = new THREE.Mesh(disc, black);
      m.scale.setScalar(DOOR * 1.6);
      m.position.copy(P(sJ + 17.4, cx + (ox / l) * away(17.4), cy + (oy / l) * away(17.4)));
      m.lookAt(P(sJ, cx, cy));
      m.userData.keep = true;
      scene.add(m);
      out.push(m);
    }
    built.set('f' + i, out);
    if (SEC[w.id][4] === 'heart') for (let j = 0; j < 3; j++) hang(i, j, sJ, DX[j], DY[j]);
  };
  /* heart valves: thin leaves in the openings. The one you may pass swings open, the others stay shut */
  const flesh = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.38,
      clearcoat: 0.7,
      clearcoatRoughness: 0.3,
      side: THREE.DoubleSide,
    }),
    ROOT = new THREE.Color(0xb23a33),
    EDGE = new THREE.Color(0xeebfae),
    tone = new THREE.Color(),
    UU = 12,
    VV = 8,
    valves = [];
  const hang = (i, j, sJ, cx, cy) => {
    const g = new THREE.Group(),
      leaves = Array.from({ length: 3 }, () => {
        const q = new THREE.PlaneGeometry(1, 1, UU, VV),
          cs = [];
        for (let v = 0; v <= VV; v++)
          for (let u = 0; u <= UU; u++) {
            tone.copy(ROOT).lerp(EDGE, clamp((v / VV) * 1.25 + 0.22 * wob(u * 0.9, v * 0.8), 0, 1));
            cs.push(tone.r, tone.g, tone.b);
          }
        q.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
        const m = new THREE.Mesh(q, flesh);
        m.frustumCulled = false;
        g.add(m);
        return q;
      });
    scene.add(g);
    valves.push({ i, j, sJ, cx, cy, g, leaves, k: -1, shut: 1 });
  };
  const swing = (o, shut) => {
    if (Math.abs(shut - o.k) < 0.006) return;
    o.k = shut;
    const ph = 0.1 + shut * 1.08,
      L = DOOR * 1.06;
    o.leaves.forEach((q, n) => {
      const p = q.attributes.position;
      for (let v = 0; v <= VV; v++)
        for (let u = 0; u <= UU; u++) {
          const x = u / UU,
            y = v / VV,
            an = ((n + x) / 3) * 6.28319 + 0.5,
            len = L * (0.34 + 0.66 * Math.sin(Math.PI * x)) * y,
            belly = Math.sin(y * Math.PI) * Math.sin(x * Math.PI) * 0.17 * DOOR,
            r = DOOR * 1.03 - len * Math.sin(ph) - belly * (1 - shut) * 0.6,
            w = P(o.sJ + 0.5 + len * Math.cos(ph) + belly * (0.3 + shut), o.cx + Math.cos(an) * r, o.cy + Math.sin(an) * r);
          p.setXYZ(v * (UU + 1) + u, w.x, w.y, w.z);
        }
      p.needsUpdate = true;
      q.computeVertexNormals();
    });
  };

  /* ---------- light, you, and those around you ---------- */
  const lamp = new THREE.PointLight(0xffdcc4, 46, 60, 1.5),
    key = new THREE.PointLight(0xfff1e6, 34, 34, 1.6);
  scene.add(lamp, key, new THREE.HemisphereLight(0xffc9ba, 0x3a0c10, 0.5));
  const cell = rbcGeometry(1, 40, 12),
    blood = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    RED = new THREE.Color(0xe32a1c),
    BLUE = new THREE.Color(0x86173a),
    me = new THREE.Mesh(cell, blood(0x86173a));
  scene.add(me);
  const o2m = new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x2cc3ff, emissiveIntensity: 0.75 }),
    seats = Array.from({ length: 4 }, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), o2m);
      m.visible = false;
      scene.add(m);
      return m;
    });
  const NC = 70,
    traffic = new THREE.InstancedMesh(cell, blood(0xb51d16), NC),
    T = Array.from({ length: NC }, () => ({
      s: R() * 120,
      a: R() * 6.28,
      q: 0.5 + R() * 0.36,
      r: new THREE.Euler(R() * 6, R() * 6, 0),
      v: 0.6 + R() * 0.3,
      j: Math.floor(R() * 3),
    })),
    arterial = new THREE.Color(0xc92016),
    venous = new THREE.Color(0x7c1a3c);
  traffic.frustumCulled = false;
  scene.add(traffic);
  const M4 = new THREE.Matrix4(),
    Q4 = new THREE.Quaternion(),
    V1 = new THREE.Vector3(1, 1, 1);

  /* ---------- things on the way ---------- */
  const things = [];
  way.forEach((w, i) => {
    const k = SEC[w.id][4],
      add = (kind, s, m = 1.3) => {
        const a = R() * 6.28,
          q = R() * Math.max(0, rad(i, s) - m);
        things.push({ k: kind, i, s, x: Math.cos(a) * q, y: Math.sin(a) * q });
      };
    if (w.load) for (let s = w.s + 26; s < w.s + w.len - 40; s += 5.2) add('o2', s);
    if (w.give) for (let s = w.s + 26; s < w.s + w.len - (w.fork ? 40 : 14); s += 5.6) add('cell', s);
    if (k === 'artery')
      for (let s = w.s + 34; s < w.s + w.len - 34; s += 21) {
        const a = R() * 6.28,
          r = rad(i, s);
        things.push({ k: 'plaque', i, s, a, x: Math.cos(a) * (r - 0.6), y: Math.sin(a) * (r - 0.6), r: 1.5 + R() * 0.7 });
      }
  });
  const G = {
      o2: [new THREE.SphereGeometry(0.36, 18, 12), o2m],
      cell: [
        new THREE.TorusGeometry(0.95, 0.14, 12, 36),
        new THREE.MeshStandardMaterial({ color: 0xffb21c, emissive: 0xff9a10, emissiveIntensity: 0.8 }),
      ],
    },
    live = new Map(),
    show = t => {
      const o = t.k === 'plaque' ? plaque() : new THREE.Mesh(...G[t.k]),
        c = mid(t.i, t.s);
      o.position.copy(P(t.s, c + t.x, midY(t.i, t.s) + t.y));
      if (t.k === 'plaque') {
        const f = F(t.s),
          n = f.right.clone().multiplyScalar(-Math.cos(t.a)).addScaledVector(f.up, -Math.sin(t.a));
        M4.makeBasis(new THREE.Vector3().crossVectors(n, f.t).normalize(), n, f.t);
        o.quaternion.setFromRotationMatrix(M4);
        o.scale.set(t.r * 1.2, t.r * 0.9, t.r * 1.5);
      }
      if (t.k === 'cell') o.lookAt(P(t.s - 2, c + t.x, midY(t.i, t.s) + t.y));
      scene.add(o);
      live.set(t, o);
    };

  /* ---------- the run ---------- */
  let s = +ctx.probe?.start || 0, // the tests may begin further on
    X = 0, // where you are across the vessel, measured from the line it follows
    Y = 0,
    vx = 0,
    Xc = 0,
    Yc = 0,
    Xl = 0,
    Yl = 0,
    aim = null,
    lane = null,
    waited = false,
    stuck = 0,
    was = -1,
    score = 0,
    o2 = 0,
    hurt = 0,
    boost = 0,
    ti = 0,
    over = false,
    right = 0,
    asked = 0,
    beatN = -1,
    thin = 0,
    hush = 0,
    given = 0,
    btns = [];
  const flash = (t, c) => pop(layer, A.w / 2, A.h * 0.52, t, c);
  const pick = j => {
    const w = way[seg(s)];
    if (!w.fork || w.done || stuck > 0) return;
    lane = j;
    aim = DX[j];
    snd.tick();
  };
  const enter = i => {
    const w = way[i];
    lane = aim = null;
    waited = false;
    bar.children[0].textContent = { 'the lungs': 'Get to the lungs', 'the heart': 'Back to the heart' }[w.goal] || `Oxygen for ${w.goal}`;
    bar.children[1].textContent = `You are in: ${w.name.replace(/^The /, 'the ')}`;
    const g = i >= way.findIndex((x, j) => j > 2 && x.id === 'ra') ? goals[1] : goals[0];
    M.aim(w.goal, bare(GOAL[g][0]));
    names.replaceChildren();
    btns = [];
    if (w.fork) {
      btns = w.fork.opts.map((n, j) => {
        const b = h('button', { type: 'button', style: { '--c': ['#ff8a5c', '#ffcf45', '#5fd0ff'][j] } }, n);
        b.addEventListener('pointerdown', e => {
          e.preventDefault();
          pick(j);
        });
        b.addEventListener('click', e => e.detail === 0 && pick(j));
        return b;
      });
      names.append(h('p', w.fork.q), h('div', btns));
    }
    if (i) snd.whoosh();
    if (!i && ctx.first)
      tell.say('info', 'You are a red blood cell', 'You are dark, because you carry no oxygen. Swipe left or right, or tap a name.');
    else if (w.load && !right) tell.say('info', 'Take on oxygen', 'Steer through the blue bubbles. You have four seats.');
    else if (w.give && !given) tell.say('info', `This is ${w.goal}`, 'Fly through the golden rings to hand over your oxygen.');
    else return;
    hush = 4.5;
  };
  const judge = w => {
    const f = w.fork;
    asked++;
    if (lane === f.ok) {
      const p = waited ? 50 : 70;
      right++;
      score += p;
      w.done = true;
      boost = 1.2;
      snd.good();
      flash('+' + p);
      if (hush < 1.5 || right < 3) (tell.say('ok', f.right, f.why), (hush = 4));
    } else {
      stuck = 2.1;
      hurt = 0.5;
      snd.bad();
      snd.buzz(70);
      tell.say('no', `Not the ${f.opts[lane].replace(/^The /, '').toLowerCase()}`, f.why);
      hush = 6.5;
      ctx.miss(`${f.q} ${f.right}`, f.why, ['lung', 'pa', 'pv'].includes(w.id) ? 'lungs' : ['ao', 'org'].includes(w.id) ? 'vessels' : 'heart');
      w.lost = true;
    }
    ctx.tick(score, { p: +s.toFixed(1), x: +X.toFixed(2) }, true);
  };
  const kd = e => ['1', '2', '3'].includes(e.key) && pick(+e.key - 1);
  addEventListener('keydown', kd);
  const mates = new Map();

  const stop = frame((dt, now) => {
    if (over) return;
    if (!ctx.go()) dt = 0;
    const i = seg(s),
      w = way[i],
      kind = SEC[w.id][4],
      sJ = w.s + w.len,
      left = sJ - s,
      ph = (now / 1000) * 1.2,
      beat = Math.exp(-(ph % 1) * 5.2) * (1 - Math.exp(-(ph % 1) * 40));
    if (i !== was) {
      was = i;
      enter(i);
    }
    if ((ph | 0) !== beatN) {
      beatN = ph | 0;
      if (kind === 'heart' && ctx.go()) {
        snd.lub(0.22);
        setTimeout(() => !over && snd.dub(0.16), 290);
      }
    }
    let sp = SEC[w.id][3] * (1 + (PULSE[kind] || 0) * (beat * 2.2 - 0.4)) * (hurt > 0 ? 0.5 : 1) * (boost > 0 ? 1.35 : 1);
    if (w.fork && !w.done) {
      if (left < 40) sp *= 0.72;
      if (lane === null && left < 19) {
        sp *= smooth((left - 8.5) / 9); // hold still until there is a decision
        if (left < 11 && !waited) {
          waited = true;
          tell.say('info', 'Which opening?', 'Swipe left or right, or tap a name.');
          hush = 5;
        }
      }
      if (stuck > 0) {
        stuck -= dt;
        sp = stuck > 1.75 ? -14 : 0;
        if (stuck < 1) {
          lane = w.fork.ok;
          aim = DX[lane];
        }
        if (stuck <= 0) w.done = true;
      } else if (left < 1.3 && lane !== null) {
        judge(w);
        sp = 0;
      }
    }
    hurt -= dt;
    boost -= dt;
    s += sp * dt;
    /* steering: across the vessel, never through its wall */
    const j = seg(s),
      c = mid(j, s),
      cy = midY(j, s),
      room = Math.max(0.55, rad(j, s) - 0.95),
      [dx, dy] = S.read(dt),
      open = way[j];
    if (Math.abs(dx) > 0.0001 && !(open.fork && !open.done && stuck > 0)) {
      aim = null;
      X += dx * room * 0.95;
      if (open.fork && !open.done && left < 78 && Math.abs(X) > 2) lane = X < 0 ? 0 : 2;
      else if (open.fork && !open.done && lane !== null) lane = 1;
      else if (open.fork && !open.done && left < 60 && Math.abs(dx) > 0.01) lane = 1;
    }
    Y += dy * room * 0.95;
    if (aim !== null) X += (aim - X) * (1 - Math.exp(-dt * 5));
    if (open.fork && left < 13 && lane !== null) {
      const k = 1 - Math.exp(-dt * 9);
      X += (DX[lane] - X) * k; // the stream takes you in
      Y += (DY[lane] - Y) * k;
    }
    const m = Math.hypot(X - c, Y - cy);
    if (m > room) {
      X = c + ((X - c) * room) / m;
      Y = cy + ((Y - cy) * room) / m;
    }
    vx += (dx * 14 - vx) * 0.12;
    btns.forEach((b, n) => b.classList.toggle('on', n === lane));

    /* build what comes, take away what is behind */
    const k0 = Math.floor((s - 14) / CH),
      k1 = Math.floor((s + 98) / CH);
    for (let k = Math.max(0, k0); k <= k1 && k * CH < end; k++) if (!built.has(k)) chunk(k);
    way.forEach((x, n) => {
      const z = x.s + x.len - s;
      if (x.fork && z < 96 && z > -4 && !built.has('f' + n)) fork(n);
    });
    for (const [k, l] of built) {
      const gone = typeof k === 'number' ? k < k0 : way[+k.slice(1)].s + way[+k.slice(1)].len < s - 9;
      if (!gone) continue;
      l.forEach(o => {
        scene.remove(o);
        if (!o.userData.keep) o.geometry.dispose();
      });
      built.delete(k);
    }
    for (let n = valves.length - 1; n >= 0; n--) {
      const v = valves[n],
        z = v.sJ - s;
      if (z < -12) {
        scene.remove(v.g);
        v.leaves.forEach(q => q.dispose());
        valves.splice(n, 1);
        continue;
      }
      const x = way[v.i],
        go = v.j === x.fork.ok && (x.done || (z < 5 && lane === v.j) || (stuck > 0 && stuck < 0.7));
      v.shut += ((go ? 0 : 0.92 + 0.08 * Math.sin(ph * 6.283)) - v.shut) * (1 - Math.exp(-dt * 11));
      swing(v, v.shut);
    }

    /* you: a round disc in wide vessels, a squeezed parachute in capillaries */
    thin += ((small(kind) ? 1 : 0) - thin) * Math.min(1, dt * 3);
    const f = F(s);
    me.position.copy(P(s, X, Y));
    me.lookAt(P(s + 3, X, Y));
    me.rotateY(vx * 0.5);
    me.rotateX(Math.sin(now * 0.003) * 0.22 * (1 - thin) + 0.95 - thin * 0.55);
    me.rotateZ(now * 0.0012);
    me.scale.set(0.62 - thin * 0.1, 0.62 - thin * 0.1, 0.62 + thin * 0.3);
    me.material.color.copy(BLUE).lerp(RED, o2 / 4);
    if (stuck > 1.2 && ((now / 90) | 0) % 2) me.material.color.setHex(0xffffff);
    seats.forEach((q, n) => {
      q.visible = n < o2;
      const a = now * 0.0021 + n * 1.571;
      q.position.copy(P(s, X + Math.cos(a) * 0.78, Y + Math.sin(a) * 0.78));
    });
    /* the camera follows closely through an opening, loosely elsewhere */
    const u = s - open.s,
      z = open.s + open.len - s,
      near = Math.max(open.fork && lane !== null ? smooth(1 - z / 20) : 0, open.off ? smooth(1 - (u - 6) / 16) : 0),
      side = A.w < A.h ? 0.86 : 0.55, // a narrow screen has to stay close to the cell
      loose = side + (1 - side) * near,
      kc = 1 - Math.exp(-dt * (5 + near * 9));
    Xc += (c + (X - c) * loose - Xc) * kc;
    Yc += (cy + (Y - cy) * (0.55 + 0.45 * near) + 0.85 * (1 - near * 0.75) - Yc) * kc;
    Xl += ((near > 0.5 ? X : c + (X - c) * 0.42) - Xl) * (1 - Math.exp(-dt * 5));
    Yl += ((near > 0.5 ? Y : cy + (Y - cy) * 0.3) - Yl) * (1 - Math.exp(-dt * 5));
    cam.position.copy(P(s - 5.2 + near * 1.2, Xc, Yc));
    cam.up.copy(f.up);
    cam.lookAt(P(s + 9, Xl, Yl));
    lamp.position.copy(P(s + 9, Xl * 0.8, Yl + 0.8));
    key.position.copy(P(s - 3.5, Xc - 1.2, Yc + 1.2));
    const col = skin(j, s);
    dark.setRGB(col[0] * 0.12 + 0.006, col[1] * 0.1 + 0.002, col[2] * 0.12 + 0.003, THREE.LinearSRGBColorSpace);
    scene.background.copy(dark);
    scene.fog.color.copy(dark);
    wall.uniforms.uFog.value.copy(dark);
    wall.uniforms.uLamp.value.copy(lamp.position);
    wall.uniforms.uBeat.value = beat;

    T.forEach((q, n) => {
      q.s += (SEC[w.id][3] * q.v - sp) * dt;
      if (q.s < -8) q.s += 125;
      if (q.s > 117) q.s -= 125;
      const S0 = s + q.s,
        g = Math.min(way.length - 1, seg(S0)),
        x = way[g],
        v = x.s + x.len - S0,
        near2 = x.fork ? smooth(1 - v / 24) : 0,
        r0 = rad(g, S0) * q.q,
        rr = r0 + (DOOR * 0.62 * q.q - r0) * near2,
        cx = mid(g, S0) + (DX[q.j] - mid(g, S0)) * near2,
        cy2 = midY(g, S0) + (DY[q.j] - midY(g, S0)) * near2;
      q.r.x += dt;
      q.r.y += dt * 0.7;
      M4.compose(P(S0, cx + Math.cos(q.a) * rr, cy2 + Math.sin(q.a) * rr), Q4.setFromEuler(q.r), V1.setScalar(S0 > end ? 0 : 0.46));
      traffic.setMatrixAt(n, M4);
    });
    traffic.instanceMatrix.needsUpdate = true;
    traffic.material.color.copy(SEC[w.id][5] ? arterial : venous);

    while (ti < things.length && things[ti].s < s + 92) {
      if (things[ti].s > s - 9) show(things[ti]);
      ti++;
    }
    for (const [q, o] of live) {
      if (q.k === 'o2') o.scale.setScalar(1 + 0.12 * Math.sin(now * 0.006 + q.s));
      const d = q.s - s;
      if (d < -9) {
        scene.remove(o);
        live.delete(q);
        continue;
      }
      if (q.hit || Math.abs(d) > 0.9) continue;
      const far = Math.hypot(mid(q.i, q.s) + q.x - X, midY(q.i, q.s) + q.y - Y);
      if (q.k === 'o2' && far < 1.4) {
        q.hit = 1;
        scene.remove(o);
        if (o2 < 4) {
          o2++;
          score += 10;
          snd.tone(660 + o2 * 110, 0.09, 0.12, 'triangle');
          flash('+O₂', '#9beeff');
        }
      } else if (q.k === 'cell' && far < 1.5) {
        q.hit = 1;
        if (o2) {
          o2--;
          given++;
          score += 10;
          scene.remove(o);
          snd.tone(520, 0.14, 0.13, 'triangle', 0, 1.5);
          flash('Delivered', '#ffd257');
        }
      } else if (q.k === 'plaque' && far < q.r * 0.9 + 0.35) {
        q.hit = 1;
        hurt = 1.2;
        snd.bad();
        snd.buzz(50);
        if (!judge.fat) {
          judge.fat = true;
          tell.say('info', 'Plaque', 'Fat under the lining makes this artery narrow and slow.');
          hush = 4;
        }
      }
    }

    /* the others in your room: see-through cells with names */
    const around = ctx.mates();
    for (const [id, g] of mates)
      if (!around.some(q => q.id === id)) {
        g.e.remove(); // gone home
        scene.remove(g.o);
        mates.delete(id);
      }
    for (const q of around) {
      let g = mates.get(q.id);
      if (!g) {
        const o = new THREE.Mesh(cell, new THREE.MeshPhysicalMaterial({ color: 0xffa08c, transparent: true, opacity: 0.6, roughness: 0.4 })),
          e = h('div.mate', q.n);
        o.scale.setScalar(0.58);
        layer.append(e);
        scene.add(o);
        mates.set(q.id, (g = { o, e, s: +q.p || 0, x: 0 }));
      }
      g.s += ((+q.p || 0) - g.s) * 0.12;
      g.x += ((+q.x || 0) - g.x) * 0.12;
      const vis = g.s > s - 4 && g.s < s + 80,
        p = P(g.s, g.x, 0);
      g.o.visible = vis;
      g.o.position.copy(p);
      g.o.rotation.x += dt * 2;
      const a = A.screen(P(g.s, g.x, 1.1));
      g.e.style.display = vis && a[2] < 1 ? '' : 'none';
      g.e.style.transform = `translate(${a[0]}px,${a[1]}px) translate(-50%,-100%)`;
    }
    if (hush > 0 && (hush -= dt) <= 0) tell.hide();
    M.at(w.id, (s - w.s) / w.len);
    ctx.tick(score, { p: +s.toFixed(1), x: +X.toFixed(2) });
    H.set({ sc: score, o2: `${o2}/4`, n: `${asked}/${FORKS}` });
    ctx.probe?.(w.fork && !w.done && stuck <= 0 ? w.fork.ok : null);
    A.render(now);
    if (s >= end - 16) {
      over = true;
      ctx.finish({
        score,
        lines: [
          `${right} of ${FORKS} forks right, ${given} of 8 oxygens delivered.`,
          right > 9 ? 'You know the double circulation from the inside.' : 'Right heart, lungs, left heart, body, and round again.',
        ],
      });
    }
  });
  return () => {
    over = true;
    stop();
    S.off();
    removeEventListener('keydown', kd);
    [layer, bar, names, M.el, tell.el, H].forEach(e => e.remove());
    for (const l of built.values()) l.forEach(o => !o.userData.keep && o.geometry.dispose());
    wall.dispose();
    A.dispose();
  };
}

// Red Cell Rush: one lap is one trip round the double circulation, in the right order.
import { arena, steer, hud, frame, THREE, U, clamp } from './kit.js';
import { rbcGeometry } from '../stage.js';
import { h, rng, shuffle } from '../ui.js';
import * as snd from '../sound.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// name, length, radius, wall colour (linear light), speed, kind of wall
const SEC = [
  ['Vena cava', 95, 4.6, [0.19, 0.032, 0.062], 21, 'vein'],
  ['Right atrium', 52, 7.6, [0.32, 0.04, 0.06], 17, 'heart'],
  ['Right ventricle', 56, 7.0, [0.36, 0.038, 0.045], 18, 'heart'],
  ['Pulmonary artery', 80, 4.8, [0.25, 0.045, 0.08], 25, 'artery'],
  ['Lung capillaries', 120, 3.3, [0.54, 0.15, 0.145], 16, 'lung'],
  ['Pulmonary vein', 70, 4.8, [0.46, 0.062, 0.045], 21, 'vein'],
  ['Left atrium', 52, 7.4, [0.46, 0.06, 0.05], 17, 'heart'],
  ['Left ventricle', 58, 7.2, [0.44, 0.042, 0.032], 19, 'heart'],
  ['Aorta', 110, 6.0, [0.56, 0.105, 0.058], 33, 'artery'],
  ['Muscle capillaries', 120, 3.3, [0.5, 0.095, 0.07], 16, 'tissue'],
];
const N = SEC.length,
  LAP = SEC.reduce((a, s) => a + s[1], 0),
  TOTAL = 90;
const VALVE = { 2: 'Tricuspid valve', 3: 'Pulmonary valve', 7: 'Mitral valve', 8: 'Aortic valve' }; // the door into section n
const KIND = { artery: 0, heart: 1, lung: 2, tissue: 3 },
  small = k => k === 'lung' || k === 'tissue';
const PULSE = { artery: 0.3, heart: 0.22, vein: 0.05 }; // how hard each heartbeat pushes you
const smooth = t => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const at = s => {
  let u = ((s % LAP) + LAP) % LAP,
    i = 0;
  while (u >= SEC[i][1]) u -= SEC[i++][1];
  return [i, u / SEC[i][1], u];
};

/* ---------- the road: a wandering centre line and its radius ---------- */
const bend = s =>
  new THREE.Vector3(Math.sin(s * 0.021 + 1) * 13 + Math.sin(s * 0.0083) * 24, Math.sin(s * 0.017) * 8 + Math.cos(s * 0.0061) * 13, -s);
const UP = new THREE.Vector3(0, 1, 0);
const F = s => {
  const p = bend(s),
    t = bend(s + 0.5)
      .sub(bend(s - 0.5))
      .normalize(),
    right = new THREE.Vector3().crossVectors(t, UP).normalize(),
    up = new THREE.Vector3().crossVectors(right, t).normalize();
  return { p, t, right, up };
};
const P = (s, x, y) => {
  const f = F(s);
  return f.p.addScaledVector(f.right, x).addScaledVector(f.up, y);
};
const rad = s => {
  const [i, f] = at(s),
    r = SEC[i][2],
    k = 0.16;
  if (f < k) {
    const p = SEC[(i + N - 1) % N][2];
    return p + (r - p) * (0.5 + 0.5 * smooth(f / k));
  }
  if (f > 1 - k) {
    const n = SEC[(i + 1) % N][2];
    return r + (n - r) * 0.5 * smooth((f - 1 + k) / k);
  }
  return r;
};
// colour and character of the wall, blended where one part becomes the next
const skin = s => {
  const [i, , u] = at(s),
    len = SEC[i][1],
    k = 8,
    one = j => {
      const w = [0, 0, 0, 0],
        q = KIND[SEC[j][5]];
      if (q !== undefined) w[q] = 1;
      return [...SEC[j][3], ...w];
    },
    a = one(i);
  let b = a,
    m = 0;
  if (u > len - k) {
    b = one((i + 1) % N);
    m = 0.5 * smooth((u - len + k) / k);
  } else if (u < k) {
    b = one((i + N - 1) % N);
    m = 0.5 * (1 - smooth(u / k));
  }
  return a.map((v, j) => v + (b[j] - v) * m);
};
const wob = (a, b) => Math.sin(a * 3.1 + b * 1.7) * 0.5 + Math.sin(a * 7.3 - b * 2.9) * 0.3 + Math.sin(a * 13 + b * 5.1) * 0.2;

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
function whiteCell() {
  // a neutrophil: clear ruffled body, lobed nucleus
  const g = new THREE.Group(),
    body = new THREE.Mesh(
      (whiteCell.b ||= lumpy(1, 1.7, 0.06, 56)),
      (whiteCell.m ||= new THREE.MeshPhysicalMaterial({
        color: 0xe6dff2,
        roughness: 0.32,
        clearcoat: 0.8,
        clearcoatRoughness: 0.25,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      })),
    );
  whiteCell.n ||= lumpy(1, 1.1, 0.08, 30);
  whiteCell.k ||= new THREE.MeshPhysicalMaterial({ color: 0x6a3fb0, roughness: 0.5, clearcoat: 0.4 });
  for (const [x, y, z, r] of [
    [-0.36, 0.12, 0.1, 0.34],
    [-0.02, -0.18, -0.1, 0.36],
    [0.34, 0.1, 0.08, 0.33],
    [0.12, 0.42, -0.05, 0.26],
  ]) {
    const n = new THREE.Mesh(whiteCell.n, whiteCell.k);
    n.position.set(x, y, z);
    n.scale.setScalar(r);
    g.add(n);
  }
  g.add(body);
  return g;
}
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

export function start(ctx) {
  const A = arena(ctx.root, { fov: 66, bg: 0x1a0406 });
  if (!A) return ctx.no3d();
  const R = rng('rush' + ctx.seed),
    S = steer(ctx.root),
    H = hud({ sc: 'points', o2: 'oxygen', t: 'seconds' });
  ctx.hud.prepend(H);
  const { scene, cam } = A,
    dark = new THREE.Color(0x1a0406);
  scene.environmentIntensity = 0.22;
  scene.fog = new THREE.Fog(dark, 26, 92);
  const top = ctx.room ? 106 : 78;
  const text = css =>
    h('div', {
      style: {
        position: 'absolute',
        left: 0,
        right: 0,
        'text-align': 'center',
        'pointer-events': 'none',
        'text-shadow': '0 2px 10px #000c',
        'z-index': 4,
        ...css,
      },
    });
  const where = text({ bottom: 'calc(18px + var(--sb))', font: '800 25px/1.1 var(--disp)' }),
    ask = text({ top: `calc(${top}px + var(--st))`, font: '700 21px/1.2 var(--disp)' }),
    layer = h('div', { style: { position: 'absolute', inset: 0, 'pointer-events': 'none', 'z-index': 3, overflow: 'hidden' } });
  ctx.root.append(layer, where, ask);

  /* the vessel is built in chunks just ahead of you */
  const wall = wallMaterial(),
    CH = 26,
    SEG = 48,
    ROWS = 20,
    chunks = new Map();
  const chunk = k => {
    const pos = [],
      tint = [],
      kind = [],
      uv = [],
      idx = [],
      w = SEG + 1;
    for (let i = -1; i <= ROWS + 1; i++) {
      const s = k * CH + (CH * i) / ROWS,
        f = F(s),
        r = rad(s),
        c = skin(s);
      for (let j = 0; j <= SEG; j++) {
        const a = (j / SEG) * 6.28319;
        let q = r * (1 + 0.03 * wob(a, s * 0.12));
        q *=
          1 -
          c[4] * (0.13 * Math.max(0, Math.sin(a * 5 + s * 0.17)) ** 3 + 0.07 * Math.max(0, Math.sin(a * 9 - s * 0.13)) ** 3) -
          (c[5] + c[6]) * 0.05 * Math.max(0, Math.sin(a * 8) * Math.sin(s * 1.15));
        const v = f.p
          .clone()
          .addScaledVector(f.right, Math.cos(a) * q)
          .addScaledVector(f.up, Math.sin(a) * q);
        pos.push(v.x, v.y, v.z);
        const g = 0.86 + 0.26 * wob(a * 2, s * 0.23);
        tint.push(c[0] * g, c[1] * g, c[2] * g);
        kind.push(c[3], c[4], c[5], c[6]);
        uv.push((j / SEG) * 5, s * 0.075);
      }
    }
    for (let i = 0; i < ROWS + 2; i++)
      for (let j = 0; j < SEG; j++) {
        const a = i * w + j;
        idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
    const g = new THREE.BufferGeometry();
    for (const [n, l, z] of [
      ['position', pos, 3],
      ['tint', tint, 3],
      ['kind', kind, 4],
      ['uv', uv, 2],
    ])
      g.setAttribute(n, new THREE.Float32BufferAttribute(l, z));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.setIndex(idx.slice(SEG * 6, -SEG * 6)); // the outer rows were only there to give neighbouring chunks the same normals
    const nr = g.attributes.normal;
    for (let i = 0; i <= ROWS + 2; i++) {
      const a = i * w,
        b = a + SEG,
        v = new THREE.Vector3(nr.getX(a) + nr.getX(b), nr.getY(a) + nr.getY(b), nr.getZ(a) + nr.getZ(b)).normalize();
      nr.setXYZ(a, v.x, v.y, v.z);
      nr.setXYZ(b, v.x, v.y, v.z);
    } // hide the seam
    if (!chunks.size) {
      const o = new THREE.Vector3(pos[0], pos[1], pos[2]).sub(bend(k * CH - CH / ROWS));
      wall.uniforms.uSign.value = Math.sign(o.x * nr.getX(0) + o.y * nr.getY(0) + o.z * nr.getZ(0)) || 1;
    }
    const m = new THREE.Mesh(g, wall);
    m.frustumCulled = false;
    scene.add(m);
    chunks.set(k, m);
  };

  /* light travels with you */
  const lamp = new THREE.PointLight(0xffdcc4, 46, 60, 1.5),
    key = new THREE.PointLight(0xfff1e6, 34, 34, 1.6);
  scene.add(lamp, key, new THREE.HemisphereLight(0xffc9ba, 0x3a0c10, 0.5));

  /* you, and the oxygen you carry */
  const geo = rbcGeometry(1, 40, 12),
    blood = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    RED = new THREE.Color(0xe32a1c),
    BLUE = new THREE.Color(0x86173a),
    me = new THREE.Mesh(geo, blood(0x86173a));
  scene.add(me);
  const seats = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x2cc3ff, emissiveIntensity: 0.75 }),
    );
    m.visible = false;
    scene.add(m);
    return m;
  });

  /* passing traffic, and specks in the plasma that show your speed */
  const NC = 84,
    traffic = new THREE.InstancedMesh(geo, blood(0xb51d16), NC),
    T = Array.from({ length: NC }, () => ({
      s: R() * 120,
      a: R() * 6.28,
      q: 0.55 + R() * 0.36,
      r: new THREE.Euler(R() * 6, R() * 6, 0),
      v: 0.6 + R() * 0.3,
    }));
  traffic.frustumCulled = false;
  scene.add(traffic);
  const ND = 110,
    dustAt = new Float32Array(ND * 3),
    D = Array.from({ length: ND }, () => [R() * 70, R() * 6.28, Math.sqrt(R()) * 0.9]),
    dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dustAt, 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  {
    const c = dot.getContext('2d'),
      q = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    q.addColorStop(0, '#fff');
    q.addColorStop(0.4, '#fffc');
    q.addColorStop(1, '#fff0');
    c.fillStyle = q;
    c.fillRect(0, 0, 32, 32);
  }
  const dotT = new THREE.CanvasTexture(dot),
    dust = new THREE.Points(
      dg,
      new THREE.PointsMaterial({ map: dotT, color: 0xffd9b8, size: 0.12, transparent: true, opacity: 0.6, depthWrite: false }),
    );
  dust.frustumCulled = false;
  scene.add(dust);
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    V1 = new THREE.Vector3(1, 1, 1),
    AXIS = new THREE.Vector3(0, 1, 0);

  /* things on the road, identical for everyone with the same seed */
  const things = [],
    gates = [],
    doors = [];
  const addLap = L => {
    let s = L * LAP;
    SEC.forEach(([n, len, r, , , kind], i) => {
      const a = s,
        b = s + len,
        nx = (i + 1) % N;
      if (small(kind))
        for (let x = a + 14; x < b - 8; x += 6.4) {
          const an = R() * 6.28,
            q = R() * (r - 1.3);
          things.push({ k: kind === 'lung' ? 'o2' : 'cell', s: x, x: Math.cos(an) * q, y: Math.sin(an) * q });
        }
      else
        for (let x = a + 24; x < b - 16; x += 15 - Math.min(6, L * 3)) {
          const an = R() * 6.28,
            w = R();
          if (w < 0.55 && kind !== 'heart')
            things.push({ k: 'plaque', s: x, a: an, x: Math.cos(an) * (r - 0.7), y: Math.sin(an) * (r - 0.7), r: 1.9 + R() * 0.9 });
          else if (w < 0.9) things.push({ k: 'wbc', s: x, x: Math.cos(an) * r * 0.42, y: Math.sin(an) * r * 0.42, r: 1.3 });
        }
      if ([1, 2, 3, 6, 7, 8].includes(nx)) {
        const valve = L % 2 ? VALVE[nx] : '',
          pool = valve
            ? Object.values(VALVE)
            : ['Right atrium', 'Right ventricle', 'Pulmonary artery', 'Left atrium', 'Left ventricle', 'Aorta', 'Pulmonary vein', 'Vena cava'],
          right = valve || SEC[nx][0];
        gates.push({
          s: b - 6,
          o: shuffle(
            [
              right,
              ...shuffle(
                pool.filter(p => p !== right && p !== n),
                R,
              ).slice(0, 2),
            ],
            R,
          ),
          right,
          q: valve ? 'Which valve leads on?' : 'Where next?',
        });
      }
      if (VALVE[nx]) doors.push({ s: b, n: nx === 7 ? 2 : 3, cords: nx === 2 || nx === 7, r: (r + SEC[nx][2]) / 2 });
      s = b;
    });
  };
  for (let i = 0; i < 4; i++) addLap(i);
  things.sort((a, b) => a.s - b.s);
  const G = {
    o2: [new THREE.SphereGeometry(0.34, 18, 12), new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x2cc3ff, emissiveIntensity: 0.75 })],
    cell: [
      new THREE.TorusGeometry(0.95, 0.13, 12, 36),
      new THREE.MeshStandardMaterial({ color: 0xffb21c, emissive: 0xff9a10, emissiveIntensity: 0.8 }),
    ],
  };
  const live = new Map(),
    show = t => {
      const o = t.k === 'wbc' ? whiteCell() : t.k === 'plaque' ? plaque() : new THREE.Mesh(...G[t.k]);
      o.position.copy(P(t.s, t.x, t.y));
      if (t.k === 'wbc') o.scale.setScalar(t.r);
      if (t.k === 'plaque') {
        const f = F(t.s),
          n = f.right.clone().multiplyScalar(-Math.cos(t.a)).addScaledVector(f.up, -Math.sin(t.a));
        M.makeBasis(new THREE.Vector3().crossVectors(n, f.t).normalize(), n, f.t);
        o.quaternion.setFromRotationMatrix(M);
        o.scale.set(t.r * 1.2, t.r * 0.9, t.r * 1.5);
      }
      if (t.k === 'cell') o.lookAt(P(t.s - 2, t.x, t.y));
      scene.add(o);
      live.set(t, o);
    };

  /* valves: leaflets that shut between beats and swing open as you arrive, held by tendon strings */
  const flesh = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.38,
      clearcoat: 0.7,
      clearcoatRoughness: 0.3,
      side: THREE.DoubleSide,
    }),
    cordM = new THREE.MeshPhysicalMaterial({ color: 0xd9b59a, roughness: 0.4, clearcoat: 0.5 }),
    ROOT = new THREE.Color(0xa8352c),
    EDGE = new THREE.Color(0xe3b795),
    tone = new THREE.Color(),
    string = new THREE.CylinderGeometry(0.045, 0.065, 1, 7),
    shown = new Map(),
    UU = 16,
    VV = 10;
  const hang = d => {
    const g = new THREE.Group(),
      leaves = Array.from({ length: d.n }, () => {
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
    if (d.cords) {
      const n = 18,
        c = new THREE.InstancedMesh(string, cordM, n),
        a = new THREE.Vector3(),
        b = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        const root = [0.7, 2.8, 4.7][i % 3],
          an = (i / n) * 6.28;
        a.copy(P(d.s + 3.6, Math.cos(an) * d.r * 0.84, Math.sin(an) * d.r * 0.84));
        b.copy(P(d.s + 15 + (i % 3) * 1.4, Math.cos(root + (i % 5) * 0.05) * d.r * 0.97, Math.sin(root + (i % 5) * 0.05) * d.r * 0.97));
        const l = a.distanceTo(b);
        M.compose(a.clone().lerp(b, 0.5), Q.setFromUnitVectors(AXIS, b.clone().sub(a).normalize()), new THREE.Vector3(1, l, 1));
        c.setMatrixAt(i, M);
      }
      c.frustumCulled = false;
      g.add(c);
    }
    scene.add(g);
    shown.set(d, { g, leaves, k: -1 });
  };
  const swing = (d, o, shut) => {
    if (Math.abs(shut - o.k) < 0.004) return;
    o.k = shut;
    const ph = 0.16 + shut * 0.92,
      L = d.r * 0.86;
    o.leaves.forEach((q, i) => {
      const p = q.attributes.position;
      for (let v = 0; v <= VV; v++)
        for (let u = 0; u <= UU; u++) {
          const x = u / UU,
            y = v / VV,
            an = ((i + x) / d.n) * 6.28319,
            len = L * (0.3 + 0.7 * Math.sin(Math.PI * x)) * y,
            belly = Math.sin(y * Math.PI) * Math.sin(x * Math.PI) * 0.2 * d.r + 0.03 * d.r * wob(x * 5 + i, y * 4),
            r = d.r * 1.02 - len * Math.sin(ph) - belly * (1 - shut) * 0.6,
            w = P(d.s + len * Math.cos(ph) + belly * (0.3 + shut), Math.cos(an) * r, Math.sin(an) * r);
          p.setXYZ(v * (UU + 1) + u, w.x, w.y, w.z);
        }
      p.needsUpdate = true;
      q.computeVertexNormals();
    });
  };

  /* gates: fly through the ring that names the next stop */
  let gate = null,
    rings = [];
  const GC = [0xff6a3a, 0xffc832, 0x3cc4ff],
    GS = ['#ff7a4c', '#ffcf45', '#58ccff'];
  const openGate = g => {
    gate = g;
    ask.textContent = g.q;
    rings = g.o.map((name, i) => {
      const r = rad(g.s),
        x = (i - 1) * r * 0.62,
        m = new THREE.Mesh(
          new THREE.TorusGeometry(r * 0.27, 0.12, 14, 52),
          new THREE.MeshStandardMaterial({ color: GC[i], emissive: GC[i], emissiveIntensity: 0.6, roughness: 0.35 }),
        );
      m.position.copy(P(g.s, x, 0));
      m.lookAt(P(g.s - 2, x, 0));
      scene.add(m);
      const e = h(
        'div',
        {
          style: {
            position: 'absolute',
            left: `calc(50% + ${i - 1} * min(31vw,190px))`,
            top: `calc(${top + 32}px + var(--st))`,
            translate: '-50% 0',
            background: '#f6f4ec',
            color: '#052f2f',
            'border-radius': '11px',
            'border-bottom': `6px solid ${GS[i]}`,
            padding: '8px 8px 6px',
            font: '700 16px/1.1 var(--text)',
            'text-align': 'center',
            width: 'min(29vw,176px)',
          },
        },
        name,
      );
      layer.append(e);
      return { m, e, x, name };
    });
  };
  const shutGate = () => {
    rings.forEach(r => {
      scene.remove(r.m);
      r.m.geometry.dispose();
      r.e.remove();
    });
    rings = [];
    gate = null;
    ask.textContent = '';
  };
  const pop = (t, c = '#fff') => {
    const e = h(
      'div',
      {
        style: {
          position: 'absolute',
          left: '50%',
          top: '44%',
          translate: '-50% 0',
          font: '800 26px/1 var(--disp)',
          color: c,
          'text-shadow': '0 2px 8px #000c',
          'white-space': 'nowrap',
        },
      },
      t,
    );
    layer.append(e);
    e.animate(
      [
        { transform: 'translateY(0)', opacity: 1 },
        { transform: 'translateY(-70px)', opacity: 0 },
      ],
      { duration: 1150, easing: 'ease-out' },
    ).onfinish = () => e.remove();
  };

  const mates = new Map(),
    arterial = new THREE.Color(0xc92016),
    venous = new THREE.Color(0x7c1a3c),
    mixed = new THREE.Color(0xa61c28);
  let s = ctx.s0 || 0,
    x = 0,
    y = 0,
    vx = 0,
    score = 0,
    o2 = 0,
    t = TOTAL,
    hurt = 0,
    boost = 0,
    sec = -1,
    ti = 0,
    over = false,
    hits = 0,
    right = 0,
    asked = 0,
    beatN = -1,
    thin = 0;
  const stop = frame((dt, now) => {
    if (over) return;
    if (!ctx.go()) dt = 0;
    t -= dt;
    const [i] = at(s),
      kind = SEC[i][5],
      ph = (now / 1000) * 1.2,
      beat = Math.exp(-(ph % 1) * 5.2) * (1 - Math.exp(-(ph % 1) * 40)),
      push = 1 + (PULSE[kind] || 0) * (beat * 2.2 - 0.4);
    if ((ph | 0) !== beatN) {
      beatN = ph | 0;
      if (kind === 'heart' && ctx.go()) {
        snd.lub(0.22);
        setTimeout(() => snd.dub(0.16), 290);
      }
    }
    const sp =
      SEC[i][4] * push * (hurt > 0 ? 0.45 : 1) * (boost > 0 ? 1.4 : 1) * (gate && gate.s - s < 34 ? 0.62 : 1) * (1 + Math.floor(s / LAP) * 0.1);
    hurt -= dt;
    boost -= dt;
    s += sp * dt;
    score += sp * dt * 0.5;
    if (i !== sec) {
      sec = i;
      where.textContent = SEC[i][0];
      where.animate(
        [
          { opacity: 0, transform: 'scale(.9)' },
          { opacity: 1, transform: 'none' },
        ],
        300,
      );
      snd.whoosh();
    }
    const [dx, dy] = S.read(dt),
      r = rad(s) - 0.95;
    x += dx * r * 0.95;
    y += dy * r * 0.95;
    const m = Math.hypot(x, y);
    if (m > r) {
      x *= r / m;
      y *= r / m;
    }
    vx += (dx * 14 - vx) * 0.12;

    const k0 = Math.floor((s - 12) / CH),
      k1 = Math.floor((s + 100) / CH);
    for (let k = k0; k <= k1; k++) if (!chunks.has(k)) chunk(k);
    for (const [k, q] of chunks)
      if (k < k0) {
        scene.remove(q);
        q.geometry.dispose();
        chunks.delete(k);
      }
    for (const d of doors) {
      const o = shown.get(d),
        z = d.s - s;
      if (z < -26 && o) {
        scene.remove(o.g);
        o.leaves.forEach(q => q.dispose());
        shown.delete(d);
      } else if (z > -26 && z < 96 && !o) hang(d);
      if (shown.has(d)) swing(d, shown.get(d), smooth((z - 10) / 18) * (0.35 + 0.65 * smooth(Math.abs((ph % 1) - 0.5) * 3 - 0.4)));
    }

    /* you: a round disc in wide vessels, a squeezed parachute in capillaries */
    thin += ((small(kind) ? 1 : 0) - thin) * Math.min(1, dt * 3);
    const f = F(s);
    me.position.copy(P(s, x, y));
    me.lookAt(P(s + 3, x, y));
    me.rotateY(vx * 0.5);
    me.rotateX(Math.sin(now * 0.003) * 0.22 * (1 - thin) + 0.95 - thin * 0.55);
    me.rotateZ(now * 0.0012);
    me.scale.set(0.62 - thin * 0.1, 0.62 - thin * 0.1, 0.62 + thin * 0.3);
    me.material.color.copy(BLUE).lerp(RED, o2 / 4);
    if (hurt > 0 && ((now / 90) | 0) % 2) me.material.color.setHex(0xffffff);
    seats.forEach((q, j) => {
      q.visible = j < o2;
      const a = now * 0.0021 + j * 1.571;
      q.position.copy(P(s, x + Math.cos(a) * 0.78, y + Math.sin(a) * 0.78));
    });
    cam.position.copy(P(s - 5.2, x * 0.55, y * 0.55 + 0.85));
    cam.up.copy(f.up);
    cam.lookAt(P(s + 9, x * 0.3, y * 0.3));
    lamp.position.copy(P(s + 10, x * 0.3, y * 0.3 + 0.8));
    key.position.copy(P(s - 3.5, x * 0.5 - 1.4, y * 0.5 + 2.2));
    const c = skin(s);
    dark.setRGB(c[0] * 0.12 + 0.006, c[1] * 0.1 + 0.002, c[2] * 0.12 + 0.003, THREE.LinearSRGBColorSpace);
    scene.background.copy(dark);
    scene.fog.color.copy(dark);
    wall.uniforms.uFog.value.copy(dark);
    wall.uniforms.uLamp.value.copy(lamp.position);
    wall.uniforms.uBeat.value = beat;

    T.forEach((q, j) => {
      q.s += (SEC[i][4] * q.v - sp) * dt;
      if (q.s < -8) q.s += 125;
      if (q.s > 122) q.s -= 125;
      const S0 = s + q.s,
        rr = rad(S0) * q.q;
      q.r.x += dt;
      q.r.y += dt * 0.7;
      M.compose(P(S0, Math.cos(q.a) * rr, Math.sin(q.a) * rr), Q.setFromEuler(q.r), V1.setScalar(0.5));
      traffic.setMatrixAt(j, M);
    });
    traffic.instanceMatrix.needsUpdate = true;
    traffic.material.color.copy(i >= 5 && i <= 8 ? arterial : small(kind) ? mixed : venous);
    D.forEach((q, j) => {
      q[0] -= sp * dt * 0.8;
      if (q[0] < -6) q[0] += 70;
      const S0 = s + q[0],
        v = P(S0, Math.cos(q[1]) * rad(S0) * q[2], Math.sin(q[1]) * rad(S0) * q[2]);
      dustAt[j * 3] = v.x;
      dustAt[j * 3 + 1] = v.y;
      dustAt[j * 3 + 2] = v.z;
    });
    dg.attributes.position.needsUpdate = true;

    while (ti < things.length && things[ti].s < s + 95) {
      if (things[ti].s > s - 9) show(things[ti]);
      ti++;
    }
    for (const [q, o] of live) {
      if (q.k === 'o2') o.scale.setScalar(1 + 0.12 * Math.sin(now * 0.006 + q.s));
      if (q.k === 'wbc') {
        o.rotation.x += dt * 0.5;
        o.rotation.y += dt * 0.3;
      }
      const d = q.s - s;
      if (d < -9) {
        scene.remove(o);
        live.delete(q);
        continue;
      }
      if (q.hit || Math.abs(d) > 0.9) continue;
      const far = Math.hypot(q.x - x, q.y - y);
      if (q.k === 'o2' && far < 1.25) {
        q.hit = 1;
        scene.remove(o);
        if (o2 < 4) {
          o2++;
          score += 25;
          snd.tone(660 + o2 * 110, 0.09, 0.12, 'triangle');
          pop('+O₂', '#9beeff');
        }
      } else if (q.k === 'cell' && far < 1.35) {
        q.hit = 1;
        if (o2) {
          o2--;
          score += 90;
          scene.remove(o);
          snd.tone(520, 0.14, 0.13, 'triangle', 0, 1.5);
          pop('+90 delivered', '#ffd257');
        }
      } else if ((q.k === 'plaque' || q.k === 'wbc') && far < q.r * 0.92 + 0.4) {
        q.hit = 1;
        hurt = 1.1;
        hits++;
        score = Math.max(0, score - 40);
        if (o2) o2--;
        snd.bad();
        snd.buzz(60);
        pop(q.k === 'plaque' ? 'Plaque!' : 'White cell!', '#ffb09f');
      }
    }

    if (!gate) {
      const g = gates.find(g => !g.done && g.s > s && g.s < s + 62);
      if (g) openGate(g);
    } else {
      const w = rad(gate.s) * 0.31,
        pick = x < -w ? 0 : x > w ? 2 : 1;
      rings.forEach((q, j) => {
        const on = j === pick;
        q.e.style.transform = on ? 'scale(1.08)' : 'scale(.94)';
        q.e.style.opacity = on ? 1 : 0.82;
        q.m.scale.setScalar(on ? 1.06 + 0.05 * Math.sin(now * 0.012) : 0.95);
        q.m.material.emissiveIntensity = on ? 1.15 : 0.4;
      });
      if (s >= gate.s) {
        gate.done = 1;
        asked++;
        if (gate.o[pick] === gate.right) {
          right++;
          score += 150;
          boost = 1.6;
          snd.good();
          pop(gate.right, '#8fe3a8');
        } else {
          hurt = 1.3;
          score = Math.max(0, score - 60);
          snd.bad();
          pop('It was: ' + gate.right, '#ffb09f');
        }
        shutGate();
      }
    }

    /* the others in your room: see-through cells with names */
    for (const q of ctx.mates()) {
      let g = mates.get(q.id);
      if (!g) {
        const o = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xffa08c, transparent: true, opacity: 0.6, roughness: 0.4 }));
        o.scale.setScalar(0.58);
        const e = h(
          'div',
          { style: { position: 'absolute', left: 0, top: 0, font: '700 14px/1 var(--text)', 'text-shadow': '0 1px 5px #000' } },
          q.n,
        );
        layer.append(e);
        scene.add(o);
        mates.set(q.id, (g = { o, e, s: +q.p || 0, x: 0, y: 0 }));
      }
      g.s += ((+q.p || 0) - g.s) * 0.12;
      g.x += ((+q.x || 0) - g.x) * 0.12;
      g.y += ((+q.y || 0) - g.y) * 0.12;
      const vis = g.s > s - 4 && g.s < s + 80;
      g.o.visible = vis;
      g.e.style.display = vis ? '' : 'none';
      if (vis) {
        g.o.position.copy(P(g.s, g.x, g.y));
        g.o.rotation.x += dt * 2;
        const a = A.screen(P(g.s, g.x, g.y + 1.1));
        g.e.style.transform = `translate(${a[0]}px,${a[1]}px) translate(-50%,-100%)`;
        g.e.style.display = a[2] < 1 ? '' : 'none';
      }
    }
    ctx.tick(Math.round(score), { p: +s.toFixed(1), x: +x.toFixed(2), y: +y.toFixed(2) });
    H.set({ sc: Math.round(score), o2: o2 + '/4', t: Math.max(0, Math.ceil(t)) });
    A.render(now);
    if (t <= 0) {
      over = true;
      ctx.finish({
        score: Math.round(score),
        lines: [
          `${(s / LAP).toFixed(1)} laps of the circulation`,
          `${right} of ${asked} gates right`,
          hits ? `${hits} bump${hits > 1 ? 's' : ''}` : 'Not a single bump',
        ],
      });
    }
  });
  return () => {
    over = true;
    stop();
    S.off();
    shutGate();
    layer.remove();
    where.remove();
    ask.remove();
    H.remove();
    chunks.forEach(q => q.geometry.dispose());
    wall.dispose();
    dotT.dispose();
    A.dispose();
  };
}

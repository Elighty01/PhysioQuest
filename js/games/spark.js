// Spark: rhythm on an axon. Sodium in, potassium out, node after node.
import { arena, hud, frame, THREE, U, clamp } from './kit.js';
import { h, rng } from '../ui.js';
import * as snd from '../sound.js';

const N = 64,
  TOTAL = 75,
  ORANGE = 0xff8a34,
  VIOLET = 0x9a8bff;
const yy = u => Math.sin(u * 0.11) * 1.6 + Math.sin(u * 0.043 + 1) * 2.2,
  zz = u => Math.cos(u * 0.083) * 1.3,
  at = u => new THREE.Vector3(u, yy(u), zz(u));
const canvasTexture = (w, hh, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = hh;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

export function start(ctx) {
  const A = arena(ctx.root, { fov: 50, bg: 0x03302f });
  if (!A) return ctx.no3d();
  const { scene, cam } = A,
    R = rng('spark' + ctx.seed),
    H = hud({ sc: 'points', c: 'streak', v: 'm/s' });
  ctx.hud.prepend(H);
  U.uScale.value = 0.5;
  const sky = canvasTexture(4, 256, g => {
    const q = g.createLinearGradient(0, 0, 0, 256);
    q.addColorStop(0, '#032b2b');
    q.addColorStop(0.45, '#0a5753');
    q.addColorStop(1, '#021f20');
    g.fillStyle = q;
    g.fillRect(0, 0, 4, 256);
  });
  scene.background = sky;
  scene.fog = new THREE.Fog(0x063a38, 9, 44);
  const key = new THREE.DirectionalLight(0xfff0dd, 2.5),
    rim = new THREE.DirectionalLight(0x8fe6ff, 1.3);
  key.position.set(-4, 9, 8);
  rim.position.set(9, 3, -8);
  scene.add(key, rim, new THREE.HemisphereLight(0xcffaf4, 0x3a1a10, 0.7));

  /* the fibre: bare gaps between wraps of myelin, some of them damaged */
  const nodes = [];
  let x = 0;
  for (let i = 0; i < N; i++) {
    const bare = i > 8 && R() < 0.22 && !nodes.at(-1)?.bare;
    x += bare ? 3.4 : 6.6 + R() * 1.8;
    nodes.push({ x, bare });
  }
  const tube = (a, b, r, m, seg = 20) => {
    const pts = Array.from({ length: seg + 1 }, (_, i) => at(a + ((b - a) * i) / seg)),
      RS = 28,
      g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, 1, RS, false),
      p = g.attributes.position,
      n = g.attributes.normal;
    for (let i = 0; i <= seg; i++) {
      const f = i / seg,
        q = typeof r === 'function' ? r(f) : r,
        c = at(a + (b - a) * f);
      for (let j = 0; j <= RS; j++) {
        const k = i * (RS + 1) + j;
        p.setXYZ(k, c.x + n.getX(k) * q, c.y + n.getY(k) * q, c.z + n.getZ(k) * q);
      }
    }
    g.computeVertexNormals();
    const v = g.attributes.normal;
    for (let i = 0; i <= seg; i++) {
      const s = i * (RS + 1),
        e = s + RS,
        w = new THREE.Vector3(v.getX(s) + v.getX(e), v.getY(s) + v.getY(e), v.getZ(s) + v.getZ(e)).normalize();
      v.setXYZ(s, w.x, w.y, w.z);
      v.setXYZ(e, w.x, w.y, w.z);
    }
    const M = new THREE.Mesh(g, m);
    scene.add(M);
    return M;
  };
  const phys = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.25, ...o }),
    noise = U.uNoise.value.clone();
  noise.repeat.set(3, 2);
  noise.needsUpdate = true;
  const axon = phys(0xd98a45),
    myelin = phys(0xf0ddb8, { bumpMap: noise, bumpScale: 1.4, emissive: 0x2a1606 }),
    sick = phys(0xa9705c, { roughness: 0.8, clearcoat: 0.1, bumpMap: noise, bumpScale: 4 }),
    end = nodes.at(-1).x;
  const wrap = (f, s) => Math.max(0.02, Math.min(1, f * s, (1 - f) * s));
  for (let a = -14; a < end + 10; a += 24) tube(a, a + 24, 0.4, axon, 30);
  let px = -8;
  for (const n of nodes) {
    const a = px + 0.62,
      b = n.x - 0.62;
    if (n.bare) tube(a, b, f => 0.62 * Math.max(0.05, wrap(f, 6)) ** 0.4 * (0.85 + 0.2 * Math.sin(f * 40)), sick, 22);
    else tube(a, b, f => 1.02 * wrap(f, 7) ** 0.38 * (1 + 0.025 * Math.sin(f * 60)), myelin, 30);
    px = n.x;
  }

  /* its neighbours in the bundle, fading into the distance */
  const capsule = new THREE.CapsuleGeometry(1, 4.4, 5, 14).rotateZ(Math.PI / 2),
    rows = [
      [4.2, -6.5, 0.9],
      [-4.6, -7.5, 1.1],
      [8.2, -12, 1.25],
      [-0.4, -13, 1.3],
      [-8.5, -14, 1.4],
      [-5.6, 3.6, 0.8],
    ],
    bundle = new THREE.InstancedMesh(capsule, phys(0x86806a, { roughness: 0.62, clearcoat: 0.25, bumpMap: noise, bumpScale: 2.4 }), rows.length * 74),
    M4 = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    X = new THREE.Vector3(1, 0, 0);
  let bi = 0;
  rows.forEach(([dy, dz, r], j) => {
    for (let i = 0; i < 74; i++) {
      const u = -10 + i * 6.7 + j * 1.9,
        p = at(u * 0.97 + j * 9),
        t = at(u * 0.97 + j * 9 + 0.2)
          .sub(at(u * 0.97 + j * 9 - 0.2))
          .normalize();
      p.x = u;
      p.y += dy;
      p.z += dz;
      M4.compose(p, Q.setFromUnitVectors(X, t), new THREE.Vector3(0.92, r, r));
      bundle.setMatrixAt(bi++, M4);
    }
  });
  bundle.frustumCulled = false;
  scene.add(bundle);

  /* salt water: sodium drifts outside, potassium stays close to the fibre */
  const dot = canvasTexture(32, 32, g => {
      const q = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      q.addColorStop(0, '#fff');
      q.addColorStop(0.5, '#ffffffd0');
      q.addColorStop(1, '#fff0');
      g.fillStyle = q;
      g.fillRect(0, 0, 32, 32);
    }),
    NS = 320,
    sp = new Float32Array(NS * 3),
    sc = new Float32Array(NS * 3),
    sg = new THREE.BufferGeometry(),
    sea = Array.from({ length: NS }, (_, i) => {
      const na = i % 5 > 0,
        a = Math.random() * 6.28,
        d = na ? 1.7 + Math.random() * 7 : 1.15 + Math.random() * 0.8,
        c = new THREE.Color(na ? ORANGE : VIOLET);
      sc.set([c.r, c.g, c.b], i * 3);
      return { u: Math.random() * 46, a, d, w: (Math.random() - 0.5) * 0.3 };
    });
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const salt = new THREE.Points(
    sg,
    new THREE.PointsMaterial({ map: dot, vertexColors: true, size: 0.17, transparent: true, opacity: 0.75, depthWrite: false }),
  );
  salt.frustumCulled = false;
  scene.add(salt);

  /* gates sit in a collar at every node: orange lets sodium in, violet lets potassium out */
  const GP = 12,
    NEAR = 6,
    gates = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.115, 12, 9),
      new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.6 }),
      GP * NEAR,
    );
  gates.frustumCulled = false;
  for (let i = 0; i < GP * NEAR; i++) gates.setColorAt(i, new THREE.Color(i % 2 ? VIOLET : ORANGE));
  scene.add(gates);

  /* rings that close on the beat, the spark and its trail */
  const rg = new THREE.TorusGeometry(1, 0.045, 12, 64),
    ring = c => {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: c, transparent: true, fog: false }));
      m.visible = false;
      scene.add(m);
      return m;
    },
    rNa = ring(ORANGE),
    rK = ring(VIOLET),
    base = ring(0xffffff);
  const flare = canvasTexture(64, 64, g => {
      const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, '#fff6d8');
      q.addColorStop(0.16, '#ffd76a');
      q.addColorStop(0.42, 'rgba(255,170,50,.42)');
      q.addColorStop(1, 'rgba(255,140,30,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
    }),
    spark = () => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: flare, blending: THREE.AdditiveBlending, depthTest: false, transparent: true, fog: false }),
      );
      scene.add(s);
      return s;
    },
    glow = spark(),
    trail = Array.from({ length: 7 }, spark),
    lamp = new THREE.PointLight(0xffc04a, 22, 13, 1.6);
  scene.add(lamp);
  const IN = 150,
    ion = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ emissive: 0x222222 }), IN),
    parts = Array.from({ length: IN }, () => ({ life: 0 })),
    cN = new THREE.Color(ORANGE),
    cK = new THREE.Color(VIOLET);
  ion.frustumCulled = false;
  for (let i = 0; i < IN; i++) ion.setColorAt(i, cN);
  scene.add(ion);
  let pi = 0;
  const burst = (u, na) => {
    for (let i = 0; i < 18; i++) {
      pi = (pi + 1) % IN;
      Object.assign(parts[pi], { life: 1, na, u, a: Math.random() * 6.28, d: 1.2 + Math.random() * 1.6 });
      ion.setColorAt(pi, na ? cN : cK);
    }
    ion.instanceColor.needsUpdate = true;
  };

  /* controls */
  const msg = h('div', {
      style: {
        position: 'absolute',
        left: 0,
        right: 0,
        top: '26%',
        'text-align': 'center',
        font: '800 34px/1 var(--disp)',
        'pointer-events': 'none',
        'z-index': 4,
        'text-shadow': '0 2px 10px #000a',
      },
    }),
    bN = h('button.key', { type: 'button', style: { background: '#c25312' } }, h('span', 'Sodium IN')),
    bK = h('button.key', { type: 'button', style: { background: '#5b4bd0' } }, h('span', 'Potassium OUT')),
    keys = h('div.keys', { style: { 'grid-template-columns': '1fr 1fr' } }, bN, bK);
  ctx.root.append(msg, keys);
  const flash = (t, c) => {
    msg.textContent = t;
    msg.style.color = c;
    msg.animate(
      [
        { opacity: 1, transform: 'scale(1.12)' },
        { opacity: 0, transform: 'scale(1)' },
      ],
      { duration: 620, fill: 'forwards' },
    );
  };

  let t = 0,
    i = 0,
    streak = 0,
    best = 0,
    score = 0,
    tempo = 1.35,
    tn = 1.9,
    over = false,
    perfect = 0,
    miss = 0,
    gate = 'na',
    u = 0,
    from = -4,
    camx = -6,
    heat = 0;
  const due = () => (gate === 'na' ? tn : tn + tempo * 0.34);
  const next = () => {
    from = nodes[i].x;
    i++;
    gate = 'na';
    tempo = Math.max(0.62, tempo * (streak ? 0.985 : 1));
    tn = Math.max(t + 0.12, tn) + tempo * (nodes[i]?.bare ? 0.62 : 1);
    if (i >= N) t = TOTAL;
  };
  const bad = w => {
    miss++;
    streak = 0;
    flash(w, '#ffb09f');
    snd.bad();
    tempo = Math.min(1.35, tempo + 0.12);
    if (gate === 'na' || w === 'Too late') next();
  };
  const judge = na => {
    if (over || !ctx.go() || i >= N) return;
    if (na !== (gate === 'na')) {
      if (Math.abs(t - due()) < 0.32) bad('Wrong gate');
      return;
    }
    const e = Math.abs(t - due());
    if (e > 0.3) {
      if (t > due()) bad('Too late');
      return;
    }
    const p = e < 0.075,
      g = e < 0.16;
    streak++;
    best = Math.max(best, streak);
    if (p) perfect++;
    score += (p ? 30 : g ? 20 : 10) * (1 + Math.min(3, Math.floor(streak / 8) * 0.5));
    flash(p ? 'Perfect' : g ? 'Good' : 'Just', p ? '#ffd257' : '#fff');
    burst(nodes[i].x, na);
    heat = p ? 1 : 0.6;
    snd.tone((na ? 392 : 523) * 2 ** ((streak % 8) / 12), 0.11, 0.13, 'triangle');
    snd.buzz(12);
    if (na) gate = 'k';
    else next();
  };
  const dn = e => {
    e.preventDefault();
    judge(e.currentTarget === bN);
  };
  bN.addEventListener('pointerdown', dn);
  bK.addEventListener('pointerdown', dn);
  const kd = e => {
    if (e.repeat) return;
    if (['ArrowLeft', 'f', 'a'].includes(e.key)) judge(true);
    if (['ArrowRight', 'j', 'd'].includes(e.key)) judge(false);
  };
  addEventListener('keydown', kd);

  const Z = new THREE.Vector3(0, 0, 1),
    one = new THREE.Vector3(1, 1, 1);
  const stop = frame((dt, now) => {
    if (over) return;
    if (ctx.go()) t += dt;
    if (i < N && t > due() + 0.3) bad('Too late');
    const n = nodes[Math.min(i, N - 1)],
      lead = tempo * 0.95,
      k = clamp(1 - (tn - t) / lead, 0, 1);
    u = from + (n.x - from) * (gate === 'k' ? 1 : k ** 2.2);
    heat = Math.max(0, heat - dt * 1.8);
    const p = at(u);
    glow.position.copy(p);
    glow.scale.setScalar(1.9 + (gate === 'k' ? 0.9 : 0) + heat * 1.6 + Math.sin(now * 0.02) * 0.14);
    lamp.position.copy(p).add(new THREE.Vector3(0, 1.4, 1.6));
    lamp.intensity = 13 + heat * 34;
    trail.forEach((s, j) => {
      s.position.copy(at(Math.max(from, u - (j + 1) * 0.55)));
      s.scale.setScalar(1.25 - j * 0.14);
      s.material.opacity = (gate === 'k' ? 0.12 : 0.38) * (1 - j / 7);
    });
    const c = at(n.x),
      tan = at(n.x + 0.1)
        .sub(at(n.x - 0.1))
        .normalize();
    Q.setFromUnitVectors(Z, tan);
    for (const [r, d, on] of [
      [rNa, tn, gate === 'na'],
      [rK, tn + tempo * 0.34, true],
    ]) {
      const z = (d - t) / lead;
      r.visible = on && i < N && z < 1 && z > -0.3;
      r.position.copy(c);
      r.quaternion.copy(Q);
      r.scale.setScalar(1.12 + Math.max(0, z) * 3.2);
      r.material.opacity = clamp(1.15 - z, 0, 1);
    }
    base.visible = i < N;
    base.position.copy(c);
    base.quaternion.copy(Q);
    base.scale.setScalar(1.12 + heat * 0.2);
    camx += (n.x - camx) * (1 - Math.exp(-dt * 3.2));
    const tall = A.w < A.h,
      cp = at(camx - (tall ? 7.4 : 6));
    cam.position.set(cp.x, cp.y * 0.6 + yy(camx) * 0.4 + 3.6, cp.z + (tall ? 6.4 : 6.2));
    cam.lookAt(at(camx + (tall ? 1.7 : 2.6)));

    for (let a = 0; a < NEAR; a++) {
      const m = nodes[clamp(i - 1 + a, 0, N - 1)],
        q = at(m.x),
        open = m === n ? 1 : 0;
      for (let j = 0; j < GP; j++) {
        const an = (j / GP) * 6.283 + a,
          s = 1 + open * (j % 2 === (gate === 'na' ? 0 : 1) ? 0.35 + heat * 0.5 : 0);
        M4.compose(
          new THREE.Vector3(q.x + ((j % 3) - 1) * 0.17, q.y + Math.cos(an) * 0.44, q.z + Math.sin(an) * 0.44),
          Q.identity(),
          new THREE.Vector3(s, s, s),
        );
        gates.setMatrixAt(a * GP + j, M4);
      }
    }
    gates.instanceMatrix.needsUpdate = true;
    sea.forEach((q, j) => {
      q.a += q.w * dt;
      const s = camx - 9 + ((q.u - camx * 0.999 + 4600) % 46),
        o = at(s);
      sp[j * 3] = s;
      sp[j * 3 + 1] = o.y + Math.cos(q.a) * q.d + Math.sin(now * 0.0011 + j) * 0.1;
      sp[j * 3 + 2] = o.z + Math.sin(q.a) * q.d;
    });
    sg.attributes.position.needsUpdate = true;
    parts.forEach((q, j) => {
      if (q.life <= 0) {
        M4.makeScale(0.001, 0.001, 0.001);
        ion.setMatrixAt(j, M4);
        return;
      }
      q.life -= dt * 1.7;
      const f = q.na ? q.life : 1 - q.life,
        r = 0.3 + f * q.d,
        o = at(q.u);
      M4.compose(new THREE.Vector3(o.x + Math.sin(q.a * 3) * 0.25, o.y + Math.cos(q.a) * r, o.z + Math.sin(q.a) * r), Q.identity(), one);
      ion.setMatrixAt(j, M4);
    });
    ion.instanceMatrix.needsUpdate = true;

    ctx.probe?.({ t, due: due(), gate, i });
    ctx.tick(Math.round(score), { p: i });
    H.set({ sc: Math.round(score), c: streak, v: Math.round(18 + ((1.35 - tempo) / 0.73) * 102) });
    A.render(now);
    if (i >= N || t >= TOTAL) {
      over = true;
      ctx.finish({
        score: Math.round(score + i * 5),
        lines: [
          `${i} of ${N} nodes reached`,
          `Longest streak ${best}, ${perfect} perfect`,
          miss ? `${miss} missed. Slow opening of potassium channels is what makes the gap between the two rings.` : 'Not one missed gate.',
        ],
      });
    }
  });
  return () => {
    over = true;
    stop();
    removeEventListener('keydown', kd);
    msg.remove();
    keys.remove();
    H.remove();
    [sky, dot, flare, noise].forEach(q => q.dispose());
    A.dispose();
  };
}

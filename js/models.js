// Registry of 3D models: size, framing, default look and living behaviour. Coordinates are Blender metres (x left of patient, y back, z up).
import { PARTS } from './parts.js';
const RED = 0xb81f14,
  BLUE = 0x3b45b8,
  NA = 0xff8a34,
  KP = 0x8a7bff,
  GOLD = 0xffc94a,
  O2 = 0xe8fbff,
  CO2 = 0x9aa6b5,
  URINE = 0xf2c63c;
export const partName = (n, model) => PARTS[model]?.[n]?.[0] || PARTS[model]?.[n.replace(/_[lr]$/, '')]?.[0] || n.replace(/_/g, ' ');
export const partInfo = (n, model) => PARTS[model]?.[n] || PARTS[model]?.[n.replace(/_[lr]$/, '')] || null;
const mir = p => p.map(([x, y, z]) => [-x, y, z]);
const PATH = {
  right: [
    [-0.028, -0.022, 0.572],
    [-0.028, -0.026, 0.53],
    [-0.022, -0.038, 0.492],
    [-0.012, -0.044, 0.47],
    [0.004, -0.05, 0.456],
    [0.022, -0.066, 0.446],
    [0.03, -0.07, 0.46],
    [0.024, -0.06, 0.488],
    [0.018, -0.043, 0.509],
    [0.021, -0.03, 0.532],
    [0.04, -0.012, 0.541],
    [0.062, -0.002, 0.54],
  ],
  right2: [
    [-0.026, -0.018, 0.405],
    [-0.024, -0.024, 0.44],
    [-0.018, -0.036, 0.468],
    [-0.004, -0.046, 0.46],
    [0.014, -0.06, 0.444],
    [0.028, -0.072, 0.452],
    [0.024, -0.06, 0.488],
    [0.018, -0.043, 0.509],
    [0.018, -0.026, 0.533],
    [0.002, -0.006, 0.534],
    [-0.024, 0.002, 0.53],
  ],
  left: [
    [0.05, 0.012, 0.506],
    [0.034, 0.006, 0.504],
    [0.018, -0.002, 0.498],
    [0.024, -0.012, 0.48],
    [0.04, -0.03, 0.462],
    [0.056, -0.05, 0.446],
    [0.05, -0.046, 0.462],
    [0.026, -0.034, 0.484],
    [0.009, -0.028, 0.497],
    [-0.002, -0.03, 0.522],
    [0.0, -0.024, 0.556],
    [0.01, -0.004, 0.572],
    [0.018, 0.016, 0.555],
    [0.018, 0.026, 0.505],
  ],
  left2: [
    [-0.034, 0.008, 0.5],
    [-0.014, 0.002, 0.5],
    [0.008, -0.004, 0.496],
    [0.024, -0.014, 0.478],
    [0.046, -0.034, 0.458],
    [0.06, -0.054, 0.442],
    [0.052, -0.052, 0.458],
    [0.028, -0.036, 0.483],
    [0.009, -0.028, 0.497],
    [-0.003, -0.03, 0.525],
    [-0.002, -0.02, 0.56],
    [-0.004, -0.018, 0.585],
  ],
  sa: [
    [-0.026, -0.03, 0.519],
    [-0.026, -0.045, 0.502],
    [-0.012, -0.043, 0.486],
    [0.004, -0.03, 0.476],
  ],
  sa2: [
    [-0.026, -0.03, 0.519],
    [-0.012, -0.022, 0.512],
    [-0.002, -0.02, 0.494],
    [0.004, -0.03, 0.476],
  ],
  lb: [
    [0.004, -0.03, 0.476],
    [0.013, -0.036, 0.473],
    [0.022, -0.043, 0.47],
    [0.038, -0.049, 0.458],
    [0.053, -0.06, 0.444],
    [0.066, -0.066, 0.434],
    [0.073, -0.055, 0.44],
    [0.07, -0.036, 0.455],
  ],
  lb2: [
    [0.004, -0.03, 0.476],
    [0.022, -0.043, 0.47],
    [0.034, -0.047, 0.461],
    [0.046, -0.036, 0.455],
    [0.06, -0.024, 0.46],
    [0.062, -0.012, 0.472],
  ],
  rb: [
    [0.004, -0.03, 0.476],
    [0.022, -0.043, 0.47],
    [0.026, -0.06, 0.455],
    [0.034, -0.076, 0.438],
    [0.028, -0.084, 0.44],
    [0.01, -0.08, 0.452],
    [-0.004, -0.072, 0.456],
  ],
  airL: [
    [-0.002, -0.046, 0.69],
    [-0.002, -0.034, 0.64],
    [-0.003, -0.018, 0.596],
    [-0.005, 0.004, 0.546],
    [0.02, 0.01, 0.524],
    [0.044, 0.012, 0.508],
    [0.066, 0.004, 0.478],
    [0.08, -0.01, 0.44],
  ],
  airL2: [
    [-0.002, -0.046, 0.69],
    [-0.003, -0.018, 0.596],
    [-0.005, 0.004, 0.546],
    [0.02, 0.01, 0.524],
    [0.044, 0.008, 0.516],
    [0.06, -0.014, 0.54],
    [0.066, -0.024, 0.566],
  ],
  airR: [
    [-0.002, -0.046, 0.69],
    [-0.003, -0.018, 0.596],
    [-0.005, 0.005, 0.546],
    [-0.018, 0.007, 0.533],
    [-0.04, 0.01, 0.514],
    [-0.066, 0.006, 0.48],
    [-0.082, -0.006, 0.44],
  ],
  airR2: [
    [-0.002, -0.046, 0.69],
    [-0.003, -0.018, 0.596],
    [-0.005, 0.005, 0.546],
    [-0.022, 0.008, 0.532],
    [-0.044, 0.0, 0.54],
    [-0.06, -0.018, 0.56],
    [-0.068, -0.024, 0.58],
  ],
  armL: [
    [-0.002, -0.03, 0.522],
    [0, -0.024, 0.556],
    [0.006, -0.011, 0.569],
    [0.014, -0.004, 0.573],
    [0.019, -0.006, 0.59],
    [0.0255, -0.0085, 0.611],
    [0.045, -0.012, 0.6215],
    [0.075, -0.015, 0.61],
    [0.11, -0.004, 0.573],
    [0.15, 0.016, 0.527],
    [0.2, 0.024, 0.482],
    [0.25, 0.02, 0.387],
    [0.3, 0.014, 0.288],
    [0.35, 0.008, 0.192],
    [0.395, -0.004, 0.098],
    [0.425, -0.014, 0.057],
    [0.45, -0.022, 0.037],
  ],
  armR: [
    [-0.002, -0.03, 0.522],
    [-0.002, -0.026, 0.55],
    [-0.006, -0.0225, 0.567],
    [-0.014, -0.024, 0.585],
    [-0.0235, -0.024, 0.604],
    [-0.03, -0.0225, 0.6135],
    [-0.045, -0.018, 0.6215],
    [-0.075, -0.015, 0.61],
    [-0.11, -0.004, 0.573],
    [-0.15, 0.016, 0.527],
    [-0.2, 0.024, 0.482],
    [-0.25, 0.02, 0.387],
    [-0.3, 0.014, 0.288],
    [-0.35, 0.008, 0.192],
    [-0.395, -0.004, 0.098],
    [-0.425, -0.014, 0.057],
    [-0.45, -0.022, 0.037],
  ],
  legL: [
    [-0.002, -0.03, 0.522],
    [0, -0.024, 0.556],
    [0.008, -0.002, 0.566],
    [0.016, 0.016, 0.552],
    [0.013, 0.027, 0.52],
    [0.011, 0.031, 0.496],
    [0.013, 0.031, 0.462],
    [0.014, 0.027, 0.428],
    [0.013, 0.022, 0.394],
    [0.013, 0.016, 0.36],
    [0.013, 0, 0.326],
    [0.014, -0.01, 0.292],
    [0.013, -0.019, 0.258],
    [0.012, -0.023, 0.224],
    [0.0115, -0.0235, 0.196],
    [0.0205, -0.0255, 0.17],
    [0.034, -0.019, 0.142],
    [0.0475, -0.02, 0.11],
    [0.0655, -0.036, 0.062],
    [0.083, -0.036, 0.01],
    [0.108, -0.022, -0.06],
    [0.126, -0.01, -0.14],
    [0.137, -0.004, -0.26],
    [0.144, 0.018, -0.42],
    [0.156, 0.054, -0.56],
    [0.176, 0.076, -0.7],
    [0.194, 0.079, -0.83],
  ],
  legR: [
    [-0.002, -0.03, 0.522],
    [0, -0.024, 0.556],
    [0.008, -0.002, 0.566],
    [0.016, 0.016, 0.552],
    [0.013, 0.027, 0.52],
    [0.011, 0.031, 0.496],
    [0.013, 0.031, 0.462],
    [0.014, 0.027, 0.428],
    [0.013, 0.022, 0.394],
    [0.013, 0.016, 0.36],
    [0.013, 0, 0.326],
    [0.014, -0.01, 0.292],
    [0.013, -0.019, 0.258],
    [0.012, -0.023, 0.224],
    [0.0115, -0.0235, 0.196],
    [-0.002, -0.0265, 0.172],
    [-0.022, -0.024, 0.146],
    [-0.043, -0.0235, 0.112],
    [-0.0655, -0.036, 0.062],
    [-0.083, -0.036, 0.01],
    [-0.108, -0.022, -0.06],
    [-0.126, -0.01, -0.14],
    [-0.137, -0.004, -0.26],
    [-0.144, 0.018, -0.42],
    [-0.156, 0.054, -0.56],
    [-0.176, 0.076, -0.7],
    [-0.194, 0.079, -0.83],
  ],
  headL: [
    [-0.002, -0.03, 0.522],
    [0, -0.024, 0.556],
    [0.008, -0.014, 0.572],
    [0.012, -0.016, 0.584],
    [0.018, -0.02, 0.6],
    [0.028, -0.018, 0.66],
    [0.03, -0.012, 0.73],
    [0.024, -0.01, 0.775],
  ],
  headR: [
    [-0.002, -0.03, 0.522],
    [-0.002, -0.026, 0.55],
    [-0.006, -0.0225, 0.567],
    [-0.014, -0.024, 0.585],
    [-0.02, -0.022, 0.602],
    [-0.028, -0.018, 0.66],
    [-0.03, -0.012, 0.73],
    [-0.024, -0.01, 0.775],
  ],
  vlegL: [
    [0.185, 0.088, -0.83],
    [0.167, 0.086, -0.7],
    [0.147, 0.064, -0.56],
    [0.135, 0.028, -0.42],
    [0.127, 0.004, -0.26],
    [0.116, -0.006, -0.14],
    [0.098, -0.018, -0.06],
    [0.074, -0.034, 0.008],
    [0.064, -0.038, 0.038],
    [0.0582, -0.0375, 0.062],
    [0.052, -0.029, 0.08],
    [0.045, -0.016, 0.098],
    [0.037, -0.003, 0.116],
    [0.03, -0.008, 0.134],
    [0.021, -0.014, 0.152],
    [0.008, -0.018, 0.17],
    [-0.003, -0.02, 0.205],
    [-0.007, -0.019, 0.248],
    [-0.014, -0.014, 0.282],
    [-0.021, -0.006, 0.316],
    [-0.028, 0.006, 0.35],
    [-0.027, 0.011, 0.384],
    [-0.022, 0.004, 0.418],
    [-0.021, -0.011, 0.452],
    [-0.022, -0.024, 0.48],
  ],
  vlegR: [
    [-0.185, 0.088, -0.83],
    [-0.167, 0.086, -0.7],
    [-0.147, 0.064, -0.56],
    [-0.135, 0.028, -0.42],
    [-0.127, 0.004, -0.26],
    [-0.116, -0.006, -0.14],
    [-0.098, -0.018, -0.06],
    [-0.074, -0.034, 0.008],
    [-0.058, -0.04, 0.038],
    [-0.0482, -0.0412, 0.062],
    [-0.045, -0.034, 0.08],
    [-0.041, -0.026, 0.098],
    [-0.034, -0.013, 0.116],
    [-0.027, -0.013, 0.134],
    [-0.019, -0.017, 0.152],
    [-0.012, -0.018, 0.17],
    [-0.003, -0.02, 0.205],
    [-0.007, -0.019, 0.248],
    [-0.014, -0.014, 0.282],
    [-0.021, -0.006, 0.316],
    [-0.028, 0.006, 0.35],
    [-0.027, 0.011, 0.384],
    [-0.022, 0.004, 0.418],
    [-0.021, -0.011, 0.452],
    [-0.022, -0.024, 0.48],
  ],
  varmL: [
    [0.445, -0.014, 0.029],
    [0.42, -0.006, 0.049],
    [0.39, 0.004, 0.09],
    [0.345, 0.016, 0.184],
    [0.295, 0.022, 0.28],
    [0.245, 0.028, 0.379],
    [0.195, 0.032, 0.474],
    [0.145, 0.024, 0.519],
    [0.114, -0.007, 0.562],
    [0.086, -0.021, 0.594],
    [0.064, -0.0235, 0.603],
    [0.047, -0.027, 0.604],
    [0.037, -0.028, 0.597],
    [0.028, -0.025, 0.588],
    [0.019, -0.025, 0.58],
    [0.01, -0.028, 0.573],
    [0.001, -0.031, 0.569],
    [-0.01, -0.031, 0.563],
    [-0.024, -0.025, 0.553],
    [-0.026, -0.019, 0.535],
    [-0.027, -0.021, 0.515],
    [-0.024, -0.026, 0.492],
  ],
  varmR: [
    [-0.445, -0.014, 0.029],
    [-0.42, -0.006, 0.049],
    [-0.39, 0.004, 0.09],
    [-0.345, 0.016, 0.184],
    [-0.295, 0.022, 0.28],
    [-0.245, 0.028, 0.379],
    [-0.195, 0.032, 0.474],
    [-0.145, 0.024, 0.519],
    [-0.114, -0.007, 0.562],
    [-0.086, -0.021, 0.594],
    [-0.066, -0.0235, 0.599],
    [-0.051, -0.026, 0.5935],
    [-0.042, -0.025, 0.587],
    [-0.033, -0.0235, 0.579],
    [-0.026, -0.024, 0.563],
    [-0.026, -0.019, 0.535],
    [-0.027, -0.021, 0.515],
    [-0.024, -0.026, 0.492],
  ],
  vheadL: [
    [0.03, 0.01, 0.775],
    [0.04, 0, 0.74],
    [0.04, -0.01, 0.66],
    [0.034, -0.014, 0.61],
    [0.026, -0.024, 0.586],
    [0.01, -0.028, 0.573],
    [-0.01, -0.031, 0.563],
    [-0.024, -0.025, 0.553],
    [-0.026, -0.019, 0.535],
    [-0.027, -0.021, 0.515],
    [-0.024, -0.026, 0.492],
  ],
  vheadR: [
    [-0.03, 0.01, 0.775],
    [-0.04, 0, 0.74],
    [-0.04, -0.01, 0.66],
    [-0.036, -0.016, 0.612],
    [-0.032, -0.022, 0.582],
    [-0.026, -0.024, 0.563],
    [-0.026, -0.019, 0.535],
    [-0.027, -0.021, 0.515],
    [-0.024, -0.026, 0.492],
  ],
  axon: [
    [-0.058, 0, 0],
    [-0.03, 0.006, 0.004],
    [0.004, -0.004, -0.004],
    [0.04, 0.006, 0.002],
    [0.074, 0, -0.002],
    [0.092, -0.002, 0],
  ],
  aff: [
    [-0.052, 0.004, 0.062],
    [-0.036, 0.002, 0.06],
    [-0.022, 0.001, 0.054],
    [-0.014, 0, 0.05],
  ],
  eff: [
    [-0.014, 0, 0.05],
    [-0.022, -0.001, 0.046],
    [-0.034, -0.003, 0.04],
    [-0.046, -0.006, 0.036],
    [-0.05, -0.008, 0.02],
  ],
  tub: [
    [-0.0005, 0, 0.05],
    [0.008, 0, 0.05],
    [0.015, 0.004, 0.055],
    [0.012, 0.01, 0.062],
    [0.004, 0.008, 0.066],
    [0.002, -0.002, 0.07],
    [0.01, -0.008, 0.07],
    [0.019, -0.006, 0.064],
    [0.024, 0.002, 0.058],
    [0.03, 0.007, 0.062],
    [0.029, 0.001, 0.07],
    [0.036, -0.006, 0.068],
    [0.038, -0.004, 0.058],
    [0.034, 0.002, 0.05],
    [0.027, 0.003, 0.044],
    [0.024, 0.002, 0.034],
    [0.023, 0.001, 0.022],
    [0.023, 0, 0.004],
    [0.023, 0, -0.022],
    [0.023, 0, -0.046],
    [0.0245, 0, -0.06],
    [0.0285, 0, -0.0655],
    [0.0325, 0, -0.06],
    [0.034, 0, -0.044],
    [0.034, 0, -0.018],
    [0.034, 0, 0.008],
    [0.033, -0.002, 0.026],
    [0.026, -0.007, 0.036],
    [0.012, -0.01, 0.042],
    [-0.004, -0.009, 0.046],
    [-0.012, -0.01, 0.052],
    [-0.006, -0.013, 0.06],
    [0.006, -0.015, 0.056],
    [0.018, -0.014, 0.052],
    [0.03, -0.013, 0.054],
    [0.04, -0.01, 0.048],
    [0.046, -0.004, 0.046],
    [0.052, 0, 0.044],
    [0.052, 0, 0.01],
    [0.052, 0, -0.03],
    [0.052, 0, -0.074],
  ],
};
const vs = (V, a) => a.map(p => V(...p));
const spark = (THREE, c = 0xffd257, r = 0.004) => {
  const g = document.createElement('canvas');
  g.width = g.height = 64;
  const x = g.getContext('2d'),
    gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff');
  gr.addColorStop(0.25, '#fff');
  gr.addColorStop(0.5, 'rgba(255,255,255,.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(g), color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  s.scale.setScalar(r * 4);
  s.renderOrder = 9;
  return s;
};
const ease = t => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));

function heartLife({ THREE, V, Flow, rbcGeometry, stage }, open) {
  const g = new THREE.Group(),
    geo = rbcGeometry(0.0021, 10, 4),
    R = new Flow([vs(V, PATH.right), vs(V, PATH.right2)], {
      n: open ? 78 : 70,
      geo,
      color: BLUE,
      speed: 3.0,
      spread: 0.0046,
      from: open ? 0.19 : 0,
      to: open ? 0.74 : 1,
    }),
    L = new Flow([vs(V, PATH.left), vs(V, PATH.left2)], {
      n: open ? 84 : 76,
      geo,
      color: RED,
      speed: 3.6,
      spread: 0.0048,
      seed: 3,
      from: open ? 0.06 : 0,
      to: open ? 0.66 : 1,
    });
  g.add(R.mesh, L.mesh);
  const C = ['sa', 'sa2', 'lb', 'lb2', 'rb'].map(k => new THREE.CatmullRomCurve3(vs(V, PATH[k]))),
    S = C.map((_, i) => spark(THREE, 0xffd257, i < 2 ? 0.0034 : 0.004)),
    node = spark(THREE, 0xfff0b0, 0.0052);
  node.position.copy(V(-0.026, -0.03, 0.519));
  S.forEach(s => g.add(s));
  g.add(node);
  let st = {};
  return {
    group: g,
    state(l) {
      st = l;
      R.mesh.visible = L.mesh.visible = !!l.flow;
    },
    update(dt) {
      const ven = (stage.constructor && stage.phase) || 0,
        sys = stage.sys || 0.4,
        inS = ven > 0.17 && ven < 0.17 + sys * 0.9,
        k = stage.beat.bpm ? (inS ? 2.2 : 0.75) * (stage.beat.bpm / 70) ** 0.8 : 0.25;
      if (st.flow) {
        R.update(dt, k);
        L.update(dt, k);
      }
      const on = !!st.spark && stage.beat.bpm;
      S.forEach((s, i) => {
        const t = i < 2 ? ven / 0.1 : (ven - 0.16) / 0.09;
        s.visible = on && t > 0 && t < 1.05;
        if (s.visible) C[i].getPointAt(Math.min(1, t), s.position);
      });
      node.visible = !!st.spark && (ven < 0.05 || ven > 0.97);
    },
  };
}
export const MODELS = {
  body: {
    title: 'The human body',
    kb: 1151,
    size: 1.86,
    center: [0, 0, 0],
    fw: 0.6,
    grain: 5,
    near: 1.3,
    look: { coat: 0.5, bump: 0.7, grain: 0.8 },
    ghostTint: 0x8fe8e0,
    start: { ghost: ['skin'], hide: ['muscles', 'nerves'] },
    live: { beat: 70, breathe: 14 },
    kinds: n => ({ heart: 1, lung_l: 2, lung_r: 2, liver: 6, stomach: 6, spleen: 6, gallbladder: 6, bile_duct: 6 })[n] || 0,
    views: {
      home: [0.1, -1, 0.03],
      chest: { dir: [0.12, -1, 0.06], at: [0, 0, 0.47], dist: 2.0 },
      belly: { dir: [0.1, -1, 0.04], at: [0, 0, 0.25], dist: 2.0 },
      head: { dir: [0.35, -1, 0.1], at: [0, 0, 0.8], dist: 1.6 },
      torso: { dir: [0.1, -1, 0.04], at: [0, 0, 0.36], dist: 2.6 },
      neck: { dir: [0.1, -1, 0.05], at: [0, 0, 0.64], dist: 1.25 },
      kidneys: { dir: [0.12, -1, 0.1], at: [0, 0, 0.27], dist: 1.25 },
      glands: { dir: [0.1, -1, 0.04], at: [0, 0, 0.47], dist: 2.05 },
      back: [0.1, 1, 0.05],
    },
    build({ THREE, V, Flow, rbcGeometry, stage }) {
      const g = new THREE.Group(),
        geo = rbcGeometry(0.0076, 9, 3),
        on2 = l => l.map(k => vs(V, PATH[k])),
        A = on2(['armL', 'armR', 'legL', 'legR', 'headL', 'headR']),
        B = on2(['vlegL', 'vlegR', 'varmL', 'varmR', 'vheadL', 'vheadR']),
        a = new Flow(A, { n: 168, geo, color: 0xff3a22, emissive: 0.5, speed: 46, spread: 0.0028 }),
        b = new Flow(B, { n: 150, geo, color: 0x5a68ff, emissive: 0.45, speed: 26, spread: 0.0032, seed: 5 });
      g.add(a.mesh, b.mesh);
      let on = false,
        s = spark(THREE, 0xffe27a, 0.02),
        nv = new THREE.CatmullRomCurve3(
          vs(V, [
            [0.45, -0.018, 0.035],
            [0.35, 0.022, 0.194],
            [0.25, 0.034, 0.389],
            [0.16, 0.028, 0.525],
            [0.05, 0.036, 0.6],
            [0.004, 0.03, 0.64],
            [0, 0.02, 0.74],
            [0, 0.0, 0.83],
          ]),
        ),
        sg = 0;
      s.visible = false;
      g.add(s);
      return {
        group: g,
        state(l) {
          on = !!l.flow;
          sg = l.nerve || 0;
          a.mesh.visible = b.mesh.visible = on;
        },
        update(dt, t) {
          const k = (stage.beat.bpm || 60) / 70;
          if (on) {
            a.update(dt, k);
            b.update(dt, k);
          }
          s.visible = !!sg;
          if (sg) {
            const p = (t * 0.9) % 1;
            nv.getPointAt(sg > 0 ? p : 1 - p, s.position);
          }
        },
      };
    },
  },
  heart: {
    title: 'The heart',
    kb: 540,
    size: 0.166,
    center: [0.022, -0.036, 0.488],
    fw: 0.86,
    near: 1.7,
    kinds: () => 1,
    start: { hide: ['conduction_system'] },
    live: { beat: 66 },
    ghostTint: 0xffb3a6,
    looks: { conduction_system: { grain: 0.2, bump: 0.1 } },
    spots: { sa_node: [-0.026, -0.03, 0.519], av_node: [0.004, -0.03, 0.476], bundle: [0.018, -0.04, 0.4715], purkinje: [0.066, -0.066, 0.434] },
    views: { home: [0.14, -1, 0.12], base: [-0.2, -0.4, 1] },
    build: c => heartLife(c, false),
  },
  'heart-open': {
    title: 'The heart, opened',
    kb: 318,
    size: 0.152,
    center: [0.016, -0.034, 0.48],
    fw: 0.92,
    near: 1.5,
    kinds: () => 1,
    live: { beat: 60, flow: 1 },
    views: { home: [0.2038, -0.5187, 0.8303], left: [0.75, -0.45, 0.6], right: [-0.35, -0.6, 0.7] },
    spots: {},
    build: c => heartLife(c, true),
  },
  lungs: {
    title: 'The lungs',
    kb: 635,
    size: 0.37,
    center: [0, -0.01, 0.505],
    fw: 0.8,
    grain: 1.5,
    near: 1.6,
    look: { grain: 0.8 },
    kinds: n => (n.startsWith('lung_') || n === 'bronchi' ? 2 : n === 'diaphragm' ? 3 : 0),
    live: { breathe: 13 },
    ghostTint: 0xffc9c2,
    start: { hide: [] },
    views: { home: [0.15, -1, 0.06] },
    build({ THREE, V, Flow, stage }) {
      const g = new THREE.Group(),
        P = ['airL', 'airL2', 'airR', 'airR2'].map(k => vs(V, PATH[k])),
        a = new Flow(P, { n: 90, geo: new THREE.SphereGeometry(0.0021, 8, 6), color: O2, emissive: 0.7, speed: 9, spread: 0.004, tumble: false });
      g.add(a.mesh);
      let on = 0;
      const ci = new THREE.Color(0x8fe9ff),
        co = new THREE.Color(0xc9b9a8);
      a.colorAt = (u, k, c) => c.copy(on ? (inn ? ci : co) : ci);
      let inn = true;
      return {
        group: g,
        state(l) {
          on = l.air;
          a.mesh.visible = !!on;
        },
        update(dt) {
          if (!on) return;
          inn = stage.breath.ph % 1 < 0.42;
          a.update(dt, inn ? 1.5 : -1.05);
        },
      };
    },
  },
  alveolus: {
    title: 'Alveoli',
    kb: 389,
    size: 0.15,
    center: [0, 0.004, 0.024],
    fw: 0.86,
    near: 1.4,
    kinds: () => 5,
    live: { breathe: 13, gas: 1 },
    ghostTint: 0xffc6ba,
    views: { home: [0.12, -1, 0.12], inside: { dir: [0.05, -1, 0.02], at: [0.002, -0.012, 0.002], dist: 1.5 } },
    spots: { surfactant: [0.002, -0.01, 0.01] },
    build({ THREE, V, Flow, rbcGeometry }) {
      const g = new THREE.Group(),
        geo = rbcGeometry(0.0017, 9, 3),
        path = [
          [-0.024, 0.024, 0.092],
          [-0.037, 0.014, 0.046],
          [-0.036, -0.004, 0.016],
          [-0.022, -0.0145, 0.0],
          [-0.008, -0.0185, -0.01],
          [0.008, -0.0185, -0.01],
          [0.022, -0.0125, 0.004],
          [0.035, -0.002, 0.018],
          [0.04, 0.012, 0.046],
          [0.027, 0.024, 0.092],
        ],
        p2 = [
          [-0.037, 0.014, 0.046],
          [-0.034, -0.004, 0.03],
          [-0.02, -0.0185, 0.028],
          [0, -0.0178, 0.03],
          [0.02, -0.0205, 0.028],
          [0.034, -0.004, 0.03],
          [0.04, 0.012, 0.046],
        ];
      const f = new Flow([vs(V, path), vs(V, p2)], { n: 64, geo, color: RED, speed: 4.2, spread: 0.0012 }),
        cb = new THREE.Color(BLUE),
        cr = new THREE.Color(0xd3261a);
      f.colorAt = (u, k, c) => c.copy(cb).lerp(cr, ease((u - 0.4) / 0.22));
      const mk = (col, out) => {
          const n = 26,
            it = Array.from({ length: n }, (_, i) => ({ t: i / n, a: i * 2.4, s: ((i * 37) % 17) / 17 })),
            m = new THREE.InstancedMesh(
              new THREE.SphereGeometry(0.00085, 7, 6),
              new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6 }),
              n,
            ),
            M = new THREE.Matrix4();
          m.frustumCulled = false;
          return {
            m,
            up(dt) {
              it.forEach((p, i) => {
                p.t = (p.t + dt * 0.32) % 1;
                const u = out ? 1 - p.t : p.t,
                  r = 0.002 + u * 0.0205,
                  z = -0.4 + p.s * 1.0,
                  q = V(
                    0.002 + Math.cos(p.a) * r * 0.9,
                    -0.004 - u * 0.0145 * (0.6 + 0.4 * Math.sin(p.a)),
                    0.002 + Math.sin(p.a) * r * 0.55 + z * 0.002,
                  ),
                  s = Math.min(1, p.t * 6, (1 - p.t) * 6);
                M.makeScale(s, s, s).setPosition(q);
                m.setMatrixAt(i, M);
              });
              m.instanceMatrix.needsUpdate = true;
            },
          };
        },
        o = mk(0x9beeff, false),
        c = mk(0xb7a58f, true);
      g.add(f.mesh, o.m, c.m);
      let on = 1;
      return {
        group: g,
        state(l) {
          on = l.gas;
          o.m.visible = c.m.visible = !!on;
        },
        update(dt) {
          f.update(dt);
          if (on) {
            o.up(dt);
            c.up(dt);
          }
        },
      };
    },
  },
  kidney: {
    title: 'The kidney, opened',
    kb: 322,
    size: 0.14,
    center: [0.066, 0.018, 0.298],
    fw: 0.8,
    near: 1.4,
    live: { flow: 1 },
    views: { home: [0.3814, -0.7288, 0.5686] },
    ghostTint: 0xffc4a8,
    build({ THREE, V, Flow, rbcGeometry }) {
      const g = new THREE.Group(),
        geo = rbcGeometry(0.0013, 9, 3),
        a = new Flow(
          [
            vs(V, [
              [0.02, -0.004, 0.318],
              [0.038, 0.0, 0.315],
              [0.054, 0.01, 0.311],
              [0.064, 0.017, 0.314],
              [0.078, 0.02, 0.322],
            ]),
            vs(V, [
              [0.03, -0.002, 0.3165],
              [0.05, 0.008, 0.311],
              [0.058, 0.013, 0.3],
              [0.066, 0.019, 0.294],
              [0.082, 0.016, 0.284],
            ]),
          ],
          { n: 34, geo, color: 0xff3a22, emissive: 0.35, speed: 3.6, spread: 0.0022 },
        ),
        b = new Flow(
          [
            vs(V, [
              [0.084, 0.014, 0.306],
              [0.066, 0.013, 0.306],
              [0.054, 0.003, 0.304],
              [0.038, -0.007, 0.305],
              [0.018, -0.012, 0.306],
            ]),
          ],
          { n: 26, geo, color: 0x5a68ff, emissive: 0.35, speed: 3, spread: 0.003, seed: 4 },
        ),
        u = new Flow(
          [
            [0.0725, 0.0375, 0.3245],
            [0.083, 0.027, 0.31],
            [0.078, 0.009, 0.282],
          ].map(c =>
            vs(V, [
              c,
              [0.07, 0.024, 0.31],
              [0.065, 0.0115, 0.302],
              [0.061, 0.004, 0.2925],
              [0.0553, -0.002, 0.2898],
              [0.0505, -0.0085, 0.28],
              [0.0432, -0.0151, 0.2595],
              [0.0356, -0.0225, 0.2298],
            ]),
          ),
          { n: 40, geo: new THREE.SphereGeometry(0.001, 8, 6), color: URINE, emissive: 0.55, speed: 1.6, spread: 0.001, tumble: false },
        );
      u.mesh.material.depthTest = false;
      u.mesh.renderOrder = 8;
      g.add(a.mesh, b.mesh, u.mesh);
      return {
        group: g,
        state(l) {
          g.visible = !!l.flow;
        },
        update(dt) {
          a.update(dt);
          b.update(dt);
          u.update(dt);
        },
      };
    },
  },
  nephron: {
    title: 'One nephron',
    kb: 386,
    size: 0.16,
    center: [0.002, 0, 0.002],
    fw: 0.78,
    near: 1.2,
    live: { filter: 1 },
    views: {
      home: [0.05, -1, 0.1],
      glom: { dir: [-0.16, -1, 0.36], at: [-0.012, 0, 0.05], dist: 1.55 },
      loop: { dir: [0.12, -1, 0.06], at: [0.03, 0, -0.028], dist: 2.3 },
    },
    ghostTint: 0xffe1a8,
    spots: { macula: [0.022, -0.012, 0.052] },
    build({ THREE, V, Flow, rbcGeometry }) {
      const g = new THREE.Group(),
        geo = rbcGeometry(0.0013, 9, 3),
        a = new Flow([vs(V, PATH.aff)], { n: 14, geo, color: 0xff3a22, emissive: 0.35, speed: 2.2, spread: 0.0012 }),
        e = new Flow([vs(V, PATH.eff)], { n: 14, geo, color: 0xd1302a, emissive: 0.3, speed: 1.8, spread: 0.0008, seed: 2 }),
        tub = new THREE.CatmullRomCurve3(vs(V, PATH.tub), false, 'centripetal'),
        N = 150,
        m = new THREE.InstancedMesh(
          new THREE.SphereGeometry(0.00125, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.3 }),
          N,
        ),
        M = new THREE.Matrix4(),
        it = Array.from({ length: N }, (_, i) => ({ t: i / N, out: ((i * 61) % 100) / 100, k: i % 5, a: i * 2.4 })),
        P = new THREE.Vector3(),
        cW = new THREE.Color(0x9fe4ff),
        cY = new THREE.Color(URINE),
        cG = new THREE.Color(0xfff3b0),
        c = new THREE.Color();
      m.frustumCulled = false;
      let adh = 0.6,
        on = 1;
      g.add(a.mesh, e.mesh, m);
      return {
        group: g,
        state(l) {
          on = l.filter;
          adh = l.adh ?? 0.6;
          g.visible = !!on;
        },
        update(dt, t) {
          a.update(dt);
          e.update(dt);
          it.forEach((q, i) => {
            q.t += dt * 0.03;
            if (q.t > 1) {
              q.t -= 1;
              q.out = Math.random();
            }
            const u = q.t;
            tub.getPointAt(u, P);
            let s = 1;
            const leave =
                q.out < 0.62
                  ? 0.02 + (q.out / 0.62) * 0.3
                  : q.out < 0.78
                    ? 0.36 + (q.out - 0.62) * 0.6
                    : q.out < 0.78 + 0.17 * adh
                      ? 0.84 + (q.out - 0.78) * 0.7
                      : 9,
              d = u - leave;
            if (d > 0) {
              const f = Math.min(1, d / 0.035);
              P.x += Math.cos(q.a) * 0.01 * f;
              P.z += Math.sin(q.a) * 0.01 * f;
              s = 1 - f;
            }
            P.x += Math.cos(q.a) * 0.0014;
            P.y += Math.sin(q.a) * 0.0014;
            M.makeScale(s, s, s).setPosition(P);
            m.setMatrixAt(i, M);
            c.copy(cW).lerp(cY, u > 0.8 ? ((u - 0.8) / 0.2) * (0.25 + 0.75 * adh) : u > 0.38 && u < 0.52 ? 0.35 : 0.05);
            if (q.k === 0 && u < 0.2) c.copy(cG);
            m.setColorAt(i, c);
          });
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        },
      };
    },
  },
  brain: {
    title: 'The brain',
    kb: 819,
    size: 0.178,
    center: [0, 0.001, 0.83],
    fh: 0.92,
    near: 1.7,
    grain: 1.2,
    look: { coat: 0.55, bump: 0.6, grain: 0.7 },
    start: { hide: ['white_matter'] },
    ghostTint: 0xffcfc4,
    views: { home: [0.95, -0.55, 0.3], medial: { dir: [1, -0.12, 0.05] }, front: [0.1, -1, 0.15], below: [0.2, -0.5, -1], top: [0.1, -0.3, 1] },
  },
  neuron: {
    title: 'A neuron',
    kb: 288,
    size: 0.225,
    center: [0.006, 0, 0.002],
    fh: 0.56,
    near: 1.2,
    wide: 1,
    live: { spark: 0.5 },
    start: { hide: ['nucleus'] },
    looks: { myelin: { coat: 0.8, rough: 0.3 } },
    spots: { node: [-0.0245, 0.0062, 0.004], hillock: [-0.056, 0, 0.003] },
    views: {
      home: [0.12, -1, 0.32],
      soma: { dir: [0.3, -1, 0.4], at: [-0.072, 0, 0], dist: 1.9 },
      axon: { dir: [0.05, -1, 0.25], at: [0.01, 0, 0], dist: 1.9 },
      end: { dir: [-0.2, -1, 0.2], at: [0.105, 0, 0], dist: 1.5 },
    },
    build({ THREE, V, model }) {
      const g = new THREE.Group(),
        ax = new THREE.CatmullRomCurve3(vs(V, PATH.axon), false, 'centripetal'),
        s = spark(THREE, 0xffe07a, 0.0065),
        tail = spark(THREE, 0xff9d3c, 0.0048),
        n = 7,
        gap = [0, ...Array.from({ length: n }, (_, i) => 0.07 + ((i + 1) * 0.86) / n - 0.009), 1],
        ions = new THREE.InstancedMesh(
          new THREE.SphereGeometry(0.001, 7, 6),
          new THREE.MeshStandardMaterial({ color: NA, emissive: NA, emissiveIntensity: 0.7 }),
          10,
        ),
        M = new THREE.Matrix4(),
        P = new THREE.Vector3(),
        Q = new THREE.Vector3();
      ions.frustumCulled = false;
      g.add(s, tail, ions);
      let hz = 0.5,
        ph = 0,
        slow = 0,
        term = model.parts.get('terminals'),
        soma = model.parts.get('soma');
      const pos = u => {
        if (slow) return Math.min(1, u);
        const x = u * (gap.length - 1),
          i = Math.min(gap.length - 2, Math.floor(x)),
          f = x - i;
        return gap[i] + (gap[i + 1] - gap[i]) * ease((f - 0.45) / 0.55);
      };
      return {
        group: g,
        state(l) {
          hz = l.spark || 0;
          slow = l.slow || 0;
          g.visible = !!hz;
        },
        update(dt) {
          if (!hz) return;
          ph = (ph + dt * hz * (slow ? 0.35 : 1)) % 1;
          const dead = slow > 1 && ph > 0.45,
            u = Math.min(1, ph / 0.72);
          s.visible = tail.visible = ph < 0.74 && !dead;
          const a = pos(u),
            b = pos(Math.max(0, u - 0.035));
          ax.getPointAt(a, s.position);
          ax.getPointAt(b, tail.position);
          if (ph < 0.06) soma.hi = Math.max(soma.hi, 0.7 * (1 - ph / 0.06));
          if (ph > 0.72 && ph < 0.8 && !dead) term.hi = Math.max(term.hi, 0.9);
          ax.getPointAt(a, P);
          for (let i = 0; i < 10; i++) {
            const an = i * 0.628,
              f = 1 - ((ph * 26 + i * 0.1) % 1),
              r = 0.0022 + f * 0.0075;
            Q.set(P.x, P.y + Math.cos(an * 2) * r, P.z + Math.sin(an * 2) * r);
            const z = s.visible ? Math.min(1, f * 3) : 0.001;
            M.makeScale(z, z, z).setPosition(Q);
            ions.setMatrixAt(i, M);
          }
          ions.instanceMatrix.needsUpdate = true;
        },
      };
    },
  },
  synapse: {
    title: 'A synapse',
    kb: 344,
    size: 0.142,
    center: [0, 0, 0.03],
    fw: 0.92,
    near: 1.3,
    live: { release: 1 },
    spots: { cleft: [0.02, 0.0, -0.004] },
    views: {
      home: [0.22, -1, 0.26],
      cleft: { dir: [0.18, -1, 0.16], at: [0, 0, 0], dist: 1.7 },
      neck: { dir: [0.2, -1, 0.1], at: [0.002, 0, 0.06], dist: 2.2 },
    },
    build({ THREE, V, model }) {
      const g = new THREE.Group(),
        sp = spark(THREE, 0xffe07a, 0.006),
        mk = (n, r, c, e = 0.5) => {
          const m = new THREE.InstancedMesh(
            new THREE.SphereGeometry(r, 9, 7),
            new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.35 }),
            n,
          );
          m.frustumCulled = false;
          g.add(m);
          return m;
        },
        ca = mk(24, 0.0008, 0x7fd0ff, 0.8),
        ve = mk(5, 0.0033, 0xf7cf72, 0.1),
        nt = mk(90, 0.00072, 0xffe9a0, 0.75),
        M = new THREE.Matrix4(),
        P = new THREE.Vector3(),
        neck = new THREE.CatmullRomCurve3(
          vs(V, [
            [0.01, 0.001, 0.1],
            [0.004, 0, 0.08],
            [0, 0, 0.055],
            [0, 0, 0.03],
          ]),
        ),
        X = [-0.024, -0.012, 0, 0.012, 0.024],
        rec = model.parts.get('receptors'),
        chan = model.parts.get('calcium_channels');
      g.add(sp);
      let mode = 0,
        t = 0,
        block = 0;
      const put = (m, i, x, y, z, s) => {
        M.makeScale(s, s, s).setPosition(P.copy(V(x, y, z)));
        m.setMatrixAt(i, M);
      };
      return {
        group: g,
        state(l) {
          mode = l.release;
          block = l.block || 0;
          if (!mode) g.visible = false;
          else g.visible = true;
        },
        update(dt) {
          if (!mode) return;
          t = (t + dt / 5.2) % 1;
          const T = t;
          sp.visible = T < 0.16;
          if (sp.visible) neck.getPointAt(T / 0.16, sp.position);
          if (T > 0.12 && T < 0.34) chan.hi = Math.max(chan.hi, 0.8);
          for (let i = 0; i < 24; i++) {
            const c = [-0.03, -0.018, -0.006, 0.006, 0.018, 0.03][i % 6],
              f = ease((T - 0.14 - (i % 4) * 0.03) / 0.12),
              ds = (i % 3) - 1;
            put(
              ca,
              i,
              c + ds * 0.002 * (1 - f) * 2,
              0.001,
              -0.006 + f * 0.018,
              T > 0.13 && T < 0.46 ? Math.min(1, (T - 0.13) * 30, (0.46 - T) * 14) : 0.001,
            );
          }
          for (let i = 0; i < 5; i++) {
            const f = ease((T - 0.28 - i * 0.012) / 0.12),
              z = 0.016 - f * 0.0125,
              fuse = ease((T - 0.42 - i * 0.012) / 0.06),
              s = T > 0.94 ? (T - 0.94) / 0.06 : 1 - fuse;
            M.makeScale(Math.max(0.001, s * (1 + fuse * 0.6)), Math.max(0.001, s), Math.max(0.001, s * (1 + fuse * 0.6))).setPosition(
              P.copy(V(X[i], 0.0015, z)),
            );
            ve.setMatrixAt(i, M);
          }
          let hit = 0;
          for (let i = 0; i < 90; i++) {
            const k = i % 5,
              d = T - 0.43 - k * 0.012 - (i % 7) * 0.004,
              f = Math.min(1, d / 0.13),
              a = i * 2.399,
              r = 0.001 + f * (0.004 + (i % 9) * 0.0007);
            let z = 0.0008 - f * 0.0062,
              s = d > 0 ? 1 : 0.001,
              x = X[k] + Math.cos(a) * r,
              y = 0.002 + Math.abs(Math.sin(a)) * r;
            if (d > 0.13) {
              hit = 1;
              const back = ease((d - 0.24) / 0.16);
              s = block ? 1 : 1 - back;
              z += (block ? 0 : back) * 0.006 + Math.sin(d * 60 + i) * 0.0003;
            }
            put(nt, i, x, y, z, T > 0.97 ? 0.001 : s);
          }
          if (hit && T < 0.8) rec.hi = Math.max(rec.hi, 0.75);
          ca.instanceMatrix.needsUpdate = ve.instanceMatrix.needsUpdate = nt.instanceMatrix.needsUpdate = true;
        },
      };
    },
  },
  muscle: {
    title: 'Muscle, unwrapped',
    kb: 420,
    size: 0.238,
    center: [-0.011, 0, 0],
    fh: 0.5,
    wide: 1,
    near: 1.1,
    views: {
      home: [0.55, -1, 0.36],
      end: { dir: [0.9, -0.8, 0.3], at: [0.04, 0, 0], dist: 2.0 },
      fibre: { dir: [0.45, -1, 0.25], at: [0.08, 0, 0], dist: 1.45 },
    },
    spots: { nmj: [0.052, -0.006, 0.002] },
    build({ model, stage }) {
      let on = 0;
      return {
        state(l) {
          on = l.twitch || 0;
        },
        update(dt, t) {
          const k = on ? Math.max(0, Math.sin(t * on * 3.1)) : 0;
          model.group.scale.set(1 - k * 0.06, 1 + k * 0.05, 1 + k * 0.05);
        },
        dispose() {
          model.group.scale.setScalar(1);
        },
      };
    },
  },
  sarcomere: {
    title: 'One sarcomere',
    kb: 152,
    size: 0.15,
    center: [0, 0, 0],
    fh: 0.56,
    wide: 1,
    near: 1.2,
    proto: ['thick_filament', 'thin_filament', 'z_disc', 'm_line'],
    live: { slide: 1 },
    views: { home: [0.3, -1, 0.36], end: [1, -0.5, 0.2], near: { dir: [0.2, -1, 0.3], at: [0.022, 0, 0], dist: 1.7 } },
    spots: {
      thick_filament: [0.018, -0.0112, 0.0194],
      thin_filament: [0.046, -0.0056, 0.0226],
      z_disc: [0.066, -0.01, 0.02],
      m_line: [0, -0.004, 0.0194],
    },
    build({ THREE, V, model }) {
      const g = new THREE.Group(),
        G = n => model.parts.get(n).mesh,
        s = 0.0112,
        cs = [];
      for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) cs.push([s * (i + 0.5 * (Math.abs(j) % 2)), s * 0.866 * j]);
      const thick = new THREE.InstancedMesh(G('thick_filament').geometry, G('thick_filament').material, cs.length),
        th = [];
      cs.forEach(([y, z]) => {
        for (const [a, b] of [
          [s * 0.5, s * 0.289],
          [s * 0.5, -s * 0.289],
        ])
          th.push([y + a, z + b]);
      });
      const tl = new THREE.InstancedMesh(G('thin_filament').geometry, G('thin_filament').material, th.length * 2),
        M = new THREE.Matrix4(),
        Q = new THREE.Quaternion(),
        Y = new THREE.Vector3(0, 1, 0),
        one = new THREE.Vector3(1, 1, 1);
      thick.frustumCulled = tl.frustumCulled = false;
      cs.forEach(([y, z], i) => {
        M.compose(V(0, y, z), Q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), i * 1.3), one);
        thick.setMatrixAt(i, M);
      });
      const zd = new THREE.Mesh(G('z_disc').geometry, G('z_disc').material),
        ml = new THREE.Mesh(G('m_line').geometry, G('m_line').material);
      zd.name = 'z_disc';
      const zg = G('z_disc').geometry;
      const zr = zd;
      zr.visible = false;
      const split = sg => {
          const src = zg,
            idx = src.index.array,
            p = src.attributes.position,
            keep = [];
          for (let i = 0; i < idx.length; i += 3) if (p.getX(idx[i]) * sg > 0) keep.push(idx[i], idx[i + 1], idx[i + 2]);
          const q = src.clone();
          q.setIndex(keep);
          return new THREE.Mesh(q, G('z_disc').material);
        },
        zR = split(1),
        zL = split(-1);
      g.add(thick, tl, zR, zL, ml);
      let mode = 1,
        c = 0;
      const lay = c => {
        const d = c * 0.0235;
        th.forEach(([y, z], i) => {
          M.compose(V(-0.066 + d, y, z), Q.identity(), one);
          tl.setMatrixAt(i * 2, M);
          M.compose(V(0.066 - d, y, z), Q.setFromAxisAngle(Y, Math.PI), one);
          tl.setMatrixAt(i * 2 + 1, M);
        });
        tl.instanceMatrix.needsUpdate = true;
        zR.position.x = -d;
        zL.position.x = d;
      };
      lay(0);
      return {
        group: g,
        tap: [
          ['thick_filament', thick],
          ['thin_filament', tl],
          ['z_disc', zR],
          ['z_disc', zL],
          ['m_line', ml],
        ].map(([name, mesh]) => ({ name, mesh })),
        state(l) {
          mode = l.slide;
        },
        update(dt, t) {
          const goal = mode === 1 || mode === true ? 0.5 - 0.5 * Math.cos(t * 1.5) : +mode || 0;
          c += (goal - c) * Math.min(1, dt * 6);
          lay(c);
          this.c = c;
        },
        get value() {
          return c;
        },
      };
    },
  },
  membrane: {
    title: 'The cell membrane',
    file: 'proteins',
    kb: 118,
    size: 0.176,
    center: [0, 0.006, 0.004],
    fh: 0.62,
    wide: 1,
    near: 1.2,
    proto: ['na_channel', 'k_channel', 'aquaporin', 'pump', 'glut', 'receptor', 'g_protein', 'lipid'],
    live: { ions: 1, pump: 1, leak: 1 },
    views: {
      home: [0.3, -1, 0.42],
      side: [0.1, -1, 0.12],
      pump: { dir: [0.15, -1, 0.3], at: [-0.012, -0.01, 0], dist: 1.6 },
      k: { dir: [0.2, -1, 0.28], at: [0.024, -0.014, 0], dist: 1.6 },
      na: { dir: [-0.15, -1, 0.3], at: [-0.05, -0.012, 0], dist: 1.6 },
      rec: { dir: [-0.1, -1, 0.34], at: [-0.032, 0.02, 0.004], dist: 1.7 },
      relay: { dir: [-0.1, -1, -0.1], at: [-0.022, 0, 0.002], dist: 2 },
    },
    spots: {
      na_channel: [-0.05, -0.018, 0.018],
      pump: [-0.012, -0.016, 0.018],
      k_channel: [0.024, -0.018, 0.016],
      glut: [0.056, -0.01, 0.016],
      aquaporin: [0.004, 0.024, 0.012],
      receptor: [-0.032, 0.022, 0.025],
      lipid: [0.078, -0.026, 0.016],
      sodium: [-0.03, -0.01, 0.05],
      potassium: [0.04, -0.02, -0.046],
      g_protein: [-0.034, 0.022, -0.026],
    },
    build({ THREE, V, model }) {
      const g = new THREE.Group(),
        H = (x, y) => 0.0045 * Math.sin(x * 38 + 0.6) + 0.003 * Math.sin(y * 46),
        pos = {
          na_channel: [-0.05, -0.012, 0.0128],
          pump: [-0.012, -0.01, 0.0142],
          k_channel: [0.024, -0.014, 0.0114],
          glut: [0.056, -0.004, 0.0122],
          aquaporin: [0.004, 0.026, 0.0124],
          receptor: [-0.032, 0.026, 0.0112],
          na2: [0.044, 0.03, 0.0128],
        },
        lipid = model.parts.get('lipid').mesh,
        li = [],
        M = new THREE.Matrix4(),
        Q = new THREE.Quaternion(),
        E = new THREE.Euler(),
        one = new THREE.Vector3(1, 1, 1);
      lipid.geometry.computeBoundingBox();
      const lx = (lipid.geometry.boundingBox.min.x + lipid.geometry.boundingBox.max.x) / 2;
      const lg = lipid.geometry.clone().translate(-lx, 0, 0);
      for (let i = 0; i < 34; i++)
        for (let j = 0; j < 17; j++) {
          const x = (i - 16.5) * 0.0056 + (j % 2 ? 0.0028 : 0),
            y = (j - 6.5) * 0.005;
          if (Object.values(pos).some(([a, b, r]) => Math.hypot(x - a, y - b) < r)) continue;
          li.push([x, y, 1], [x, y, -1]);
        }
      const L = new THREE.InstancedMesh(lg, lipid.material, li.length);
      L.frustumCulled = false;
      li.forEach(([x, y, sg], i) => {
        const a = (((i * 137.5) % 360) * Math.PI) / 180;
        E.set(sg > 0 ? 0 : Math.PI, a, 0);
        M.compose(V(x, y, H(x, y)), Q.setFromEuler(E), one);
        L.setMatrixAt(i, M);
      });
      g.add(L);
      const PR = {};
      for (const [k, [x, y]] of Object.entries(pos)) {
        const src = model.parts.get(k === 'na2' ? 'na_channel' : k).mesh,
          b = src.geometry.boundingBox,
          geo = src.geometry.clone().translate(-(b.min.x + b.max.x) / 2, 0, 0),
          m = new THREE.Mesh(geo, src.material);
        m.position.copy(V(x, y, H(x, y)));
        g.add(m);
        PR[k] = m;
      }
      const gs = model.parts.get('g_protein').mesh,
        gb = gs.geometry.boundingBox,
        gp = new THREE.Mesh(gs.geometry.clone().translate(-(gb.min.x + gb.max.x) / 2, 0, 0), gs.material);
      gp.position.copy(V(-0.034, 0.022, -0.025));
      g.add(gp);
      const N = 74,
        ion = new THREE.InstancedMesh(
          new THREE.SphereGeometry(0.0021, 12, 9),
          new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.06 }),
          N + 24,
        ),
        it = [],
        cn = new THREE.Color(NA),
        ck = new THREE.Color(KP);
      ion.frustumCulled = false;
      let sd = 5;
      const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < N; i++) {
        const na = i < 40,
          up = na ? rn() < 0.86 : rn() < 0.12;
        it.push({ na, up, x: rn() * 0.16 - 0.08, y: rn() * 0.062 - 0.03, z: 0.028 + rn() * 0.036, p: rn() * 6, q: rn() * 6 });
        ion.setColorAt(i, na ? cn : ck);
      }
      for (let i = N; i < N + 24; i++) ion.setColorAt(i, i < N + 9 ? cn : i < N + 15 ? ck : i < N + 20 ? ck : cn);
      g.add(ion);
      let st = {},
        t0 = 0;
      const put = (i, x, y, z, s = 1) => {
        M.makeScale(s, s, s).setPosition(V(x, y, z));
        ion.setMatrixAt(i, M);
      };
      return {
        group: g,
        tap: [
          ...Object.entries(PR).map(([k, mesh]) => ({ name: k === 'na2' ? 'na_channel' : k, mesh })),
          { name: 'g_protein', mesh: gp },
          { name: 'lipid', mesh: L },
        ],
        at: n => (n === 'g_protein' ? gp.position.clone().add(V(0, 0, -0.007)) : null),
        state(l) {
          st = l;
          ion.visible = !!l.ions;
        },
        update(dt, t) {
          it.forEach((a, i) =>
            put(
              i,
              a.x + Math.sin(t * 0.7 + a.p) * 0.005,
              a.y + Math.cos(t * 0.6 + a.q) * 0.004,
              (a.up ? 1 : -1) * (a.z + Math.sin(t * 0.9 + a.q) * 0.004) + H(a.x, a.y),
            ),
          );
          const [px, py] = pos.pump,
            c = (t * 0.22) % 1;
          for (let i = 0; i < 9; i++) {
            const u = (t * 0.22 + Math.floor(i / 3) * 0) % 1,
              k = i % 3,
              f = ease((u - 0.05 - k * 0.03) / 0.42),
              vis = st.pump && i < 3 && u < 0.58 ? 1 : 0.001;
            put(N + i, px + (k - 1) * 0.0036 * (1 - Math.sin(f * 3.14) * 0.7), py - 0.006, -0.044 + f * 0.092, vis);
          }
          for (let i = 0; i < 6; i++) {
            const k = i % 2,
              f = ease((c - 0.56 - k * 0.03) / 0.36),
              vis = st.pump && i < 2 && c > 0.54 ? 1 : 0.001;
            put(N + 9 + i, px + (k - 0.5) * 0.005, py - 0.006, 0.046 - f * 0.09, vis);
          }
          PR.pump.rotation.z = st.pump ? Math.sin(c * 6.283) * 0.05 : 0;
          PR.pump.scale.setScalar(1);
          for (let i = 0; i < 5; i++) {
            const [kx, ky] = pos.k_channel,
              f = (t * 0.34 * (st.kopen ? 3 : 1) + i / 5) % 1,
              vis = st.leak || st.kopen ? Math.min(1, f * 8, (1 - f) * 8) : 0.001;
            put(N + 15 + i, kx, ky - 0.002, -0.042 + f * 0.086, Math.max(0.001, vis * (st.kopen || i < 2 ? 1 : 0.001)));
          }
          for (let i = 0; i < 4; i++) {
            const [kx, ky] = pos.na_channel,
              f = (t * 1.1 + i / 4) % 1,
              vis = st.naopen ? Math.min(1, f * 8, (1 - f) * 8) : 0.001;
            put(N + 20 + i, kx, ky - 0.002, 0.044 - f * 0.088, Math.max(0.001, vis));
          }
          ion.instanceMatrix.needsUpdate = true;
          if (st.signal) {
            const u = (t * 0.3) % 1;
            gp.position.copy(V(-0.034 + ease((u - 0.3) / 0.4) * 0.04, 0.022, -0.025));
          }
        },
      };
    },
  },
  cell: {
    title: 'A human cell',
    kb: 552,
    size: 0.122,
    center: [-0.002, 0, 0],
    near: 1.4,
    look: { bump: 0.6, grain: 0.6 },
    views: { home: [0.02, -0.9, 0.62] },
    live: { secrete: 1 },
    build({ THREE, V, Flow }) {
      const O = [0, 0.006, -0.008],
        n = [-0.0976, -0.7809, 0.6052],
        at = (u, w, h) => {
          const U = [0.9952, -0.0766, 0.059].map((v, i) => v),
            W = [-0.0003 + 0, 0.6109, 0.7934].map((v, i) => v * -1 * -1),
            q = [0, 1, 2].map(i => O[i] + U[i] * u + W[i] * w + n[i] * h);
          return V(...q);
        };
      const f = new Flow(
        [[at(0.012, 0.004, 0.01), at(-0.006, -0.026, 0.011), at(-0.024, -0.034, 0.01), at(-0.036, -0.044, 0.009), at(-0.044, -0.052, 0.01)]],
        { n: 16, geo: new THREE.SphereGeometry(0.0013, 9, 7), color: 0xffcf6a, emissive: 0.4, speed: 1.4, spread: 0.0022, tumble: false },
      );
      return {
        group: f.mesh,
        state(l) {
          f.mesh.visible = !!l.secrete;
        },
        update(dt) {
          f.update(dt);
        },
      };
    },
  },
  vessel: {
    title: 'Inside an artery',
    kb: 413,
    size: 0.2,
    center: [0.01, 0, 0],
    fh: 0.52,
    wide: 1,
    near: 1.1,
    proto: ['rbc', 'wbc', 'platelet', 'cells'],
    live: { flow: 1 },
    views: {
      home: [0.62, -1, 0.34],
      end: { dir: [1, -0.35, 0.15], at: [0.06, 0, 0], dist: 1.7 },
      cells: { dir: [0.8, -1, 0.35], at: [0.094, 0, 0], dist: 0.95 },
      side: [0.1, -1, 0.2],
    },
    spots: { wbc: [0.066, 0.002, -0.0126], rbc: [0.08, 0.004, 0.006] },
    build({ THREE, V, Flow, model }) {
      const g = new THREE.Group(),
        G = n => model.parts.get(n).mesh,
        path = [V(-0.08, 0, 0), V(-0.02, 0.001, 0), V(0.05, 0, 0.001), V(0.125, 0, 0)],
        mk = (n, src, sp, spd, sd) => {
          const f = new Flow([path], { n, geo: G(src).geometry, speed: spd, spread: sp, color: 0xffffff, seed: sd });
          f.mesh.material = G(src).material;
          return f;
        },
        r = mk(90, 'rbc', 0.0135, 11, 1),
        p = mk(18, 'platelet', 0.0165, 9, 9),
        w = new THREE.Mesh(G('wbc').geometry, G('wbc').material); // one white cell, rolling along the wall by the opening
      [r, p].forEach(f => {
        f.mesh.instanceColor = null;
        g.add(f.mesh);
      });
      g.add(w);
      const fib = new THREE.InstancedMesh(
          new THREE.CylinderGeometry(0.00035, 0.00035, 1, 5),
          new THREE.MeshStandardMaterial({ color: 0xffe6b0, roughness: 0.6 }),
          46,
        ),
        plug = new THREE.InstancedMesh(G('platelet').geometry, G('platelet').material, 70),
        M = new THREE.Matrix4(),
        Q = new THREE.Quaternion(),
        S = new THREE.Vector3(),
        Y = new THREE.Vector3(0, 1, 0);
      fib.frustumCulled = plug.frustumCulled = false;
      g.add(fib, plug);
      let clot = 0,
        goal = 0,
        rad = 1,
        rg = 1,
        on = 1,
        roll = 0,
        sd = 3;
      const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
        PP = Array.from({ length: 70 }, () => {
          const a = rn() * 6.28,
            h = rn(),
            q = 0.0125 * Math.sqrt(rn()) * (1 - h * 0.55);
          return V(0.062 + Math.cos(a) * q, Math.sin(a) * q * 0.8 - 0.002, -0.019 + h * 0.0125);
        }),
        FF = Array.from({ length: 46 }, () => {
          const a = rn() * 6.28,
            b = a + 1.6 + rn() * 2.4,
            h = rn() * 0.013,
            q = 0.014;
          return [
            V(0.062 + Math.cos(a) * q, Math.sin(a) * q * 0.8, -0.0195 + h * rn()),
            V(0.062 + Math.cos(b) * q * 0.8, Math.sin(b) * q * 0.7, -0.0185 + h),
          ];
        });
      const wall = ['adventitia', 'media', 'elastic', 'intima'].map(G);
      return {
        group: g,
        at: n => (n === 'wbc' && w.visible ? w.position : null),
        tap: [
          { name: 'rbc', mesh: r.mesh },
          { name: 'wbc', mesh: w },
          { name: 'platelet', mesh: p.mesh },
          { name: 'platelet', mesh: plug },
        ],
        state(l) {
          on = l.flow;
          goal = l.clot || 0;
          rg = l.radius ?? 1;
        },
        update(dt) {
          clot += (goal - clot) * Math.min(1, dt * 1.2);
          rad += (rg - rad) * Math.min(1, dt * 4);
          wall.forEach(m => m.scale.set(1, 0.35 + 0.65 * rad, 0.35 + 0.65 * rad));
          r.mesh.scale.set(1, rad, rad);
          p.mesh.scale.copy(r.mesh.scale);
          roll += dt * (on ? 0.5 : 0);
          w.position.copy(V(0.066 + 0.0035 * Math.sin(roll), 0.002, 0.0055 - 0.0185 * rad));
          w.rotation.z = w.position.x * -160;
          w.visible = clot < 0.05;
          const k = on ? (1 - clot * 0.75) * Math.min(1.8, rad * rad * 1.0 + 0.1) : 0;
          r.update(dt, k);
          p.update(dt, k);
          PP.forEach((q, i) => {
            const s = Math.max(0.001, ease(clot * 2.2 - i / 70)) * 1.25;
            M.compose(q, Q.setFromAxisAngle(Y, i), S.setScalar(s));
            plug.setMatrixAt(i, M);
          });
          FF.forEach(([a, b], i) => {
            const d = b.clone().sub(a),
              s = Math.max(0.001, ease(clot * 2.4 - 1.1 - i / 46));
            M.compose(a.clone().add(b).multiplyScalar(0.5), Q.setFromUnitVectors(Y, d.clone().normalize()), S.set(1, d.length() * s, 1));
            fib.setMatrixAt(i, M);
          });
          plug.instanceMatrix.needsUpdate = fib.instanceMatrix.needsUpdate = true;
          plug.visible = fib.visible = clot > 0.01;
        },
        dispose() {
          wall.forEach(m => m.scale.setScalar(1));
        },
      };
    },
  },
  gut: {
    title: 'The digestive tract',
    kb: 485,
    size: 0.56,
    center: [0.012, -0.02, 0.275],
    fw: 0.52,
    grain: 2.4,
    near: 1.5,
    live: {},
    ghostTint: 0xffb9a4,
    views: {
      home: [0.1, -1, 0.04],
      stomach: { dir: [0.2, -1, 0.05], at: [0.015, -0.03, 0.36], dist: 1.6 },
      upper: { dir: [0.1, -1, 0.05], at: [0.005, -0.02, 0.4], dist: 2.4 },
      lower: { dir: [0.05, -1, 0.02], at: [0.01, -0.03, 0.2], dist: 2.3 },
      liver: { dir: [-0.2, -1, -0.05], at: [-0.03, -0.03, 0.36], dist: 1.7 },
    },
    build({ THREE, V, Flow }) {
      const g = new THREE.Group(),
        path = new THREE.CatmullRomCurve3(
          vs(V, [
            [-0.001, -0.014, 0.64],
            [0.001, 0.012, 0.585],
            [0.004, 0.022, 0.53],
            [0.01, 0.02, 0.47],
            [0.018, 0.006, 0.425],
            [0.03, -0.01, 0.405],
            [0.06, -0.016, 0.396],
            [0.066, -0.036, 0.368],
            [0.046, -0.062, 0.338],
            [0.01, -0.07, 0.342],
            [-0.02, -0.044, 0.353],
            [-0.037, -0.023, 0.323],
            [-0.008, -0.031, 0.289],
            [0.033, -0.037, 0.326],
            [0.058, -0.024, 0.351],
          ]),
        ),
        s = spark(THREE, 0xffd98a, 0.013),
        b = new THREE.Mesh(
          new THREE.SphereGeometry(0.0068, 18, 14),
          new THREE.MeshStandardMaterial({ color: 0xe9b45a, emissive: 0xd98a2a, emissiveIntensity: 0.55, roughness: 0.6 }),
        );
      s.material.depthTest = false;
      b.material.depthTest = false;
      b.renderOrder = 8;
      g.add(b, s);
      const bile = new Flow(
        [
          vs(V, [
            [-0.058, -0.086, 0.326],
            [-0.044, -0.044, 0.348],
            [-0.034, -0.024, 0.358],
            [-0.026, -0.02, 0.35],
            [-0.028, -0.022, 0.334],
            [-0.036, -0.022, 0.311],
          ]),
        ],
        { n: 22, geo: new THREE.SphereGeometry(0.0022, 8, 6), color: 0x9ccf3a, emissive: 0.7, speed: 3, spread: 0.0014, tumble: false },
      );
      bile.mesh.material.depthTest = false;
      bile.mesh.renderOrder = 8;
      g.add(bile.mesh);
      let on = 0;
      return {
        group: g,
        state(l) {
          on = l.bolus || 0;
          b.visible = s.visible = !!on;
          bile.mesh.visible = !!l.bile;
        },
        update(dt, t) {
          if (on) {
            const u = (t * 0.055) % 1;
            path.getPointAt(u, b.position);
            s.position.copy(b.position);
            const w = 1 + 0.16 * Math.sin(t * 5);
            b.scale.set(1 / w, w, 1 / w);
          }
          if (bile.mesh.visible) bile.update(dt);
        },
      };
    },
  },
  villus: {
    title: 'Villi of the small intestine',
    kb: 320,
    size: 0.138,
    center: [0, 0.012, 0.024],
    near: 1.3,
    live: { absorb: 1 },
    views: { home: [0.1, -1, 0.3], cut: { dir: [0.05, -1, 0.14], at: [0, 0, 0.034], dist: 1.9 } },
    build({ THREE, V }) {
      const N = 66,
        m = new THREE.InstancedMesh(
          new THREE.SphereGeometry(0.00105, 9, 7),
          new THREE.MeshStandardMaterial({ roughness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.12 }),
          N,
        ),
        M = new THREE.Matrix4(),
        it = Array.from({ length: N }, (_, i) => ({
          t: (i * 0.618) % 1,
          k: i % 3,
          sd: i % 2 ? 1 : -1,
          z: 0.008 + (((i * 29) % 50) / 50) * 0.05,
          j: ((i * 13) % 10) / 10,
        })),
        col = [0x7fdcff, 0xff9ad0, 0xffd34a].map(c => new THREE.Color(c));
      m.frustumCulled = false;
      it.forEach((p, i) => m.setColorAt(i, col[p.k]));
      let on = 1;
      return {
        group: m,
        state(l) {
          on = l.absorb;
          m.visible = !!on;
        },
        update(dt, t) {
          it.forEach((p, i) => {
            p.t = (p.t + dt * 0.13) % 1;
            const u = p.t,
              a = ease(u / 0.45),
              b = ease((u - 0.5) / 0.5),
              x0 = p.sd * (0.026 + p.j * 0.006),
              x1 = p.k === 2 ? 0 : p.sd * 0.0062,
              x = x0 + (x1 - x0) * a,
              z = p.z + (u < 0.5 ? Math.sin(u * 9 + i) * 0.0016 : 0) - b * (p.z + 0.01),
              y = -0.006 - 0.001 * p.j,
              s = Math.min(1, u * 9, (1 - u) * 9);
            M.makeScale(s, s, s).setPosition(V(x, y, z));
            m.setMatrixAt(i, M);
          });
          m.instanceMatrix.needsUpdate = true;
        },
      };
    },
  },
  eye: {
    title: 'The eye, opened',
    kb: 191,
    size: 0.046,
    center: [0.0375, -0.077, 0.8085],
    fh: 0.82,
    near: 1.6,
    glass: ['cornea', 'vitreous'],
    start: { hide: ['vitreous'] },
    live: { light: 1 },
    look: { grain: 0.5, bump: 0.5 },
    views: { home: [0.72, -0.62, 1.0], front: [0.3, -1, 0.35], back: [0.6, 0.6, 0.9], top: [0.02, -0.1, 1] },
    build({ THREE, V, model }) {
      const g = new THREE.Group(),
        z = 0.809,
        F = [0.0389, -0.072, z],
        mk = (c, o) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false }),
        rays = [];
      for (let i = -2; i <= 2; i++) {
        const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(5 * 3), 3)),
          l = new THREE.Line(geo, mk(0xfff2b0, 0.95));
        l.renderOrder = 9;
        rays.push([i, l]);
        g.add(l);
      }
      const sp = spark(THREE, 0xfff2b0, 0.0011);
      g.add(sp);
      const lens = model.parts.get('lens').mesh,
        lc = V(0.0387, -0.0907, 0.8084);
      // the nerve ends behind the optic disc: anything of it that pokes into the eyeball is pushed back to the wall
      const nerve = model.parts.get('optic_nerve').mesh.geometry.attributes.position,
        mid = new THREE.Vector3(0.0387, 0.8094, 0.0822),
        v = new THREE.Vector3();
      for (let i = 0; i < nerve.count; i++) {
        v.fromBufferAttribute(nerve, i).sub(mid);
        if (v.length() < 0.0104) {
          v.setLength(0.0104).add(mid);
          nerve.setXYZ(i, v.x, v.y, v.z);
        }
      }
      nerve.needsUpdate = true;
      let st = {},
        ac = 0;
      const draw = () => {
        const near = ac,
          src = [0.0389, near > 0.5 ? -0.128 : -0.15, z];
        rays.forEach(([i, l]) => {
          const p = l.geometry.attributes.position,
            sx = near > 0.3 ? src[0] : F[0] + i * 0.0017,
            A = V(sx, src[1], z),
            B = V(F[0] + i * 0.0017, -0.0958, z),
            C = V(F[0] + i * 0.00128, -0.0915, z),
            D = V(F[0] + i * 0.00108, -0.0893, z),
            blur = st.blur || 0,
            E = V(F[0] + i * blur * 0.00045, F[1] - 0.0003, z);
          [A, B, C, D, E].forEach((v, k) => p.setXYZ(k, v.x, v.y, v.z));
          p.needsUpdate = true;
        });
        sp.position.copy(V(F[0], F[1] - 0.0003, z));
      };
      return {
        group: g,
        state(l) {
          st = l;
          g.visible = !!l.light;
        },
        update(dt, t) {
          const goal = st.accom ?? 0;
          ac += (goal - ac) * Math.min(1, dt * 3);
          draw();
          const k = 1 + ac * 0.3;
          lens.position.copy(lc).multiply(new THREE.Vector3(1 - (1 - ac * 0.06), 1 - (1 - ac * 0.06), 1 - k));
          lens.scale.set(1 - ac * 0.06, 1 - ac * 0.06, k);
        },
        dispose() {
          lens.scale.setScalar(1);
          lens.position.set(0, 0, 0);
        },
      };
    },
  },
  ear: {
    title: 'The ear',
    kb: 212,
    size: 0.202,
    center: [0.008, 0.002, -0.004],
    fh: 0.7,
    wide: 1,
    near: 1.1,
    live: { sound: 1 },
    spots: { hair_cells: [0.058, -0.018, -0.014] },
    views: {
      home: [0.14, -1, 0.26],
      middle: { dir: [0.05, -1, 0.2], at: [-0.006, 0, 0.004], dist: 1.5 },
      inner: { dir: [0.1, -1, 0.12], at: [0.052, 0, -0.004], dist: 1.6 },
      canals: { dir: [0.3, -1, 0.4], at: [0.034, -0.004, 0.018], dist: 1.4 },
    },
    build({ THREE, V, model }) {
      const g = new THREE.Group(),
        P = n => model.parts.get(n).mesh,
        T = Array.from({ length: 80 }, (_, i) => {
          const t = i / 79,
            a = t * 2.65 * 2 * Math.PI,
            r = 0.0195 * (1 - t * 0.8);
          return V(0.058 - Math.cos(a) * r, -0.004 - 0.015 * t, -0.014 + Math.sin(a) * r);
        }),
        cv = new THREE.CatmullRomCurve3(T),
        gl = spark(THREE, 0xffd257, 0.006),
        w = [0, 1, 2, 3].map(i => {
          const m = new THREE.Mesh(
            new THREE.TorusGeometry(0.0085, 0.00045, 8, 40),
            new THREE.MeshBasicMaterial({ color: 0x9ff0ff, transparent: true, opacity: 0.8 }),
          );
          m.rotation.y = Math.PI / 2;
          g.add(m);
          return m;
        });
      gl.material.depthTest = false;
      g.add(gl);
      let on = 1,
        pitch = 0.5,
        turn = 0;
      return {
        group: g,
        state(l) {
          on = l.sound;
          pitch = l.pitch ?? 0.5;
          turn = l.turn || 0;
          g.visible = !!on;
        },
        update(dt, t) {
          const a = on ? Math.sin(t * (9 + pitch * 14)) * 0.0009 : 0;
          P('eardrum').position.x = a;
          P('malleus').position.x = a * 0.9;
          P('incus').position.x = a * 0.8;
          P('stapes').position.x = a * 0.8;
          w.forEach((m, i) => {
            const u = (t * 0.55 + i / 4) % 1;
            m.position.copy(V(-0.11 + u * 0.086, 0, -0.003));
            m.material.opacity = 0.75 * Math.min(1, u * 5, (1 - u) * 4);
          });
          cv.getPointAt(Math.max(0.02, 1 - pitch) * 0.95, gl.position);
          gl.scale.setScalar(0.02 + 0.008 * Math.sin(t * 14));
        },
        dispose() {
          ['eardrum', 'malleus', 'incus', 'stapes'].forEach(n => (P(n).position.x = 0));
        },
      };
    },
  },
  repro: {
    title: 'Uterus, tubes and ovaries',
    kb: 182,
    size: 0.14,
    center: [-0.012, 0.052, 0.04],
    fh: 0.62,
    wide: 1,
    near: 1.2,
    live: { endo: 0.6 },
    views: { home: [0, 0.48, 0.87], front: [0, -1, 0.3], ovary: { dir: [0.3, 0.4, 0.8], at: [0.044, 0.046, 0.062], dist: 1.4 } },
    build({ THREE, V, model }) {
      const g = new THREE.Group(),
        e = model.parts.get('endometrium').mesh,
        c = V(-0.012, 0.05, 0.0365),
        egg = spark(THREE, 0xffe08a, 0.0028),
        path = new THREE.CatmullRomCurve3(
          vs(V, [
            [0.044, 0.05, 0.069],
            [0.041, 0.05, 0.078],
            [0.046, 0.044, 0.082],
            [0.05, 0.04, 0.068],
            [0.042, 0.039, 0.05],
            [0.026, 0.039, 0.045],
            [0.01, 0.041, 0.043],
            [-0.008, 0.046, 0.038],
          ]),
        ),
        fol = new THREE.Mesh(
          new THREE.SphereGeometry(0.0034, 20, 16),
          new THREE.MeshPhysicalMaterial({ color: 0xffd9b0, transparent: true, opacity: 0.85, roughness: 0.25, clearcoat: 1 }),
        );
      fol.position.copy(V(0.0445, 0.05, 0.0655));
      g.add(egg, fol);
      let st = {},
        k = 0.6,
        fk = 0;
      return {
        group: g,
        state(l) {
          st = l;
        },
        update(dt, t) {
          k += ((st.endo ?? 0.6) - k) * Math.min(1, dt * 3);
          const s = 0.7 + k * 0.42;
          e.scale.set(s, 1, s);
          e.position.set(c.x * (1 - s), 0, c.z * (1 - s));
          fk += ((st.follicle ?? 0) - fk) * Math.min(1, dt * 3);
          fol.scale.setScalar(Math.max(0.001, fk));
          egg.visible = !!st.egg;
          if (st.egg) path.getPointAt(st.egg === 1 ? (t * 0.07) % 1 : Math.min(0.999, st.egg), egg.position);
        },
        dispose() {
          e.scale.setScalar(1);
          e.position.set(0, 0, 0);
        },
      };
    },
  },
  ovum: {
    title: 'Egg and sperm',
    kb: 331,
    size: 0.112,
    center: [0, -0.004, 0],
    near: 1.5,
    glass: ['zona'],
    proto: ['sperm'],
    live: { swim: 1 },
    start: { hide: ['nucleus'] },
    views: { home: [0.1, -1, 0.12] },
    build({ THREE, V, model, tissue }) {
      const g = new THREE.Group(),
        geo = model.parts.get('sperm').mesh.geometry,
        m = new THREE.InstancedMesh(geo, model.parts.get('sperm').mesh.material, 26),
        M = new THREE.Matrix4(),
        Q = new THREE.Quaternion(),
        X = new THREE.Vector3(1, 0, 0),
        S = new THREE.Vector3(1, 1, 1),
        it = Array.from({ length: 26 }, (_, i) => {
          const z = 1 - (2 * (i + 0.5)) / 26,
            a = i * 2.399,
            r = Math.sqrt(1 - z * z);
          return { d: new THREE.Vector3(r * Math.cos(a), z, r * Math.sin(a)), t: (i * 0.37) % 1, ph: i };
        });
      m.frustumCulled = false;
      g.add(m);
      const cells = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 28, 20),
        new THREE.MeshPhysicalMaterial({ color: 0xf0a878, roughness: 0.4, clearcoat: 0.7, transparent: true, opacity: 0.94 }),
        32,
      );
      cells.visible = false;
      g.add(cells);
      let st = {};
      const lay = n => {
        cells.count = n;
        const R = 0.0275,
          r = n === 1 ? R : R * (n === 2 ? 0.62 : n === 4 ? 0.53 : n === 8 ? 0.43 : 0.3);
        for (let i = 0; i < n; i++) {
          const z = n === 2 ? (i ? 0 : 0) : 1 - (2 * (i + 0.5)) / n,
            a = i * 2.399 + 0.4,
            q = Math.sqrt(1 - z * z),
            p =
              n === 2
                ? new THREE.Vector3(i ? 0.0125 : -0.0125, 0, 0)
                : new THREE.Vector3(q * Math.cos(a), z, q * Math.sin(a)).multiplyScalar(R - r * 0.92);
          M.makeScale(r, r, r).setPosition(p);
          cells.setMatrixAt(i, M);
        }
        cells.instanceMatrix.needsUpdate = true;
      };
      return {
        group: g,
        state(l) {
          st = l;
          m.visible = !!l.swim;
          cells.visible = !!l.cells;
          if (l.cells) lay(l.cells);
        },
        update(dt, t) {
          if (!st.swim) return;
          it.forEach((p, i) => {
            p.t += dt * 0.1;
            if (p.t > 1) p.t -= 1;
            const r = 0.092 - 0.054 * Math.min(1, p.t * 1.25),
              w = Math.sin(t * 9 + p.ph) * 0.1;
            Q.setFromUnitVectors(
              X,
              p.d
                .clone()
                .negate()
                .applyAxisAngle(new THREE.Vector3(0, 1, 0), w)
                .normalize(),
            );
            const s = Math.min(1, p.t * 6, (1 - p.t) * 7);
            M.compose(p.d.clone().multiplyScalar(r), Q, S.setScalar(Math.max(0.001, s)));
            m.setMatrixAt(i, M);
          });
          m.instanceMatrix.needsUpdate = true;
        },
      };
    },
  },
  skinblock: {
    title: 'A block of skin',
    kb: 463,
    size: 0.126,
    center: [0, 0, 0.014],
    near: 1.3,
    live: { heat: 0 },
    views: { home: [0.52, -1, 0.52], front: { dir: [0.05, -1, 0.15], at: [0, -0.03, 0.006], dist: 2.6 } },
    build({ THREE, V }) {
      const g = new THREE.Group(),
        N = 48,
        m = new THREE.InstancedMesh(
          new THREE.SphereGeometry(0.0011, 10, 8),
          new THREE.MeshPhysicalMaterial({ color: 0xcdf3ff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9, envMapIntensity: 1.6 }),
          N,
        ),
        M = new THREE.Matrix4(),
        it = Array.from({ length: N }, (_, i) => ({
          g: [
            [0.026, -0.031],
            [-0.002, -0.03],
            [-0.036, -0.029],
          ][i % 3],
          t: (i * 0.618) % 1,
          a: i * 2.4,
        })),
        H = 40,
        h = new THREE.InstancedMesh(
          new THREE.SphereGeometry(0.0009, 6, 5),
          new THREE.MeshBasicMaterial({ color: 0xff8a5a, transparent: true, opacity: 0.75 }),
          H,
        );
      m.frustumCulled = h.frustumCulled = false;
      g.add(m, h);
      let heat = 0;
      return {
        group: g,
        state(l) {
          heat = l.heat || 0;
        },
        update(dt, t) {
          it.forEach((p, i) => {
            p.t = (p.t + dt * 0.16) % 1;
            const u = p.t,
              up = u < 0.5,
              z = up ? -0.009 + u * 2 * 0.041 : 0.0322 + (u - 0.5) * 0.002,
              r = up ? 0 : (u - 0.5) * 0.016,
              s = heat > 0.1 ? heat * (up ? 0.7 : 1.3 * (1 - (u - 0.5) * 1.7)) : 0;
            M.makeScale(Math.max(0.001, s), Math.max(0.001, s * (up ? 1 : 0.55)), Math.max(0.001, s)).setPosition(
              V(p.g[0] + Math.cos(p.a) * r, p.g[1] - 0.0035 * (up ? 1 : 0) + Math.sin(p.a) * r * 0.4 + (up ? 0 : 0.003), z),
            );
            m.setMatrixAt(i, M);
          });
          for (let i = 0; i < H; i++) {
            const u = (t * 0.25 + i * 0.618) % 1,
              s = Math.max(0.001, heat > 0 ? heat * (1 - u) : 0);
            M.makeScale(s, s, s).setPosition(
              V((((i * 37) % 80) - 40) / 1000 + Math.sin(t + i) * 0.001, (((i * 53) % 60) - 30) / 1000, 0.034 + u * 0.03),
            );
            h.setMatrixAt(i, M);
          }
          m.instanceMatrix.needsUpdate = h.instanceMatrix.needsUpdate = true;
        },
      };
    },
  },
  pituitary: {
    title: 'Hypothalamus and pituitary',
    kb: 181,
    size: 0.106,
    center: [0, 0, 0.008],
    fw: 0.86,
    near: 1.4,
    start: { hide: [] },
    live: { orders: 1 },
    ghostTint: 0xffd3bd,
    views: { home: [0.12, -1, 0.1] },
    build({ THREE, V, Flow }) {
      const g = new THREE.Group(),
        P = [],
        R = [];
      for (let i = 0; i < 9; i++) {
        const a = -2.6 + i * 0.55;
        P.push(
          vs(V, [
            [Math.cos(a) * 0.0098, Math.sin(a) * 0.0098, 0.014],
            [Math.cos(a) * 0.0062, Math.sin(a) * 0.0062, 0.004],
            [-0.004 + Math.cos(a) * 0.0066, Math.sin(a) * 0.007, -0.008],
            [-0.012 + Math.cos(a) * 0.016, Math.sin(a) * 0.016, -0.018],
            [-0.012 + Math.cos(a) * 0.014, Math.sin(a) * 0.014, -0.03],
          ]),
        );
      }
      for (let i = 0; i < 7; i++) {
        const x = 0.01 + i * 0.0026,
          y = -0.01 + i * 0.003;
        R.push(
          vs(V, [
            [x, y, 0.034],
            [0.004 + i * 0.0006, y * 0.35, 0.016],
            [0.003, y * 0.2, 0],
            [0.01, y * 0.4, -0.014],
            [0.018 + i * 0.001, y * 1.2 - 0.006, -0.03],
          ]),
        );
      }
      const a = new Flow(P, {
          n: 60,
          geo: new THREE.SphereGeometry(0.00105, 8, 6),
          color: 0xffb03a,
          emissive: 0.8,
          speed: 2.2,
          spread: 0.0006,
          tumble: false,
        }),
        b = new Flow(R, {
          n: 40,
          geo: new THREE.SphereGeometry(0.00095, 8, 6),
          color: 0x7fd0ff,
          emissive: 0.8,
          speed: 1.6,
          spread: 0.0004,
          tumble: false,
          seed: 4,
        });
      g.add(a.mesh, b.mesh);
      let st = {};
      b.mesh.renderOrder = 8;
      b.mesh.material.depthTest = false;
      return {
        group: g,
        state(l) {
          st = l;
          a.mesh.visible = l.orders === 1 || l.orders === 'front';
          b.mesh.visible = l.orders === 1 || l.orders === 'back';
        },
        update(dt) {
          a.update(dt);
          b.update(dt);
        },
      };
    },
  },
};

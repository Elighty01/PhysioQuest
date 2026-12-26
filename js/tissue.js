// What living tissue looks like close up: six small textures drawn once at the start (soft flesh, muscle fibres, bone pores,
// capillary nets, lobules, skin), and which of them covers what. Every model wears them.
import * as THREE from 'three';

const S = 256; // pixels per tile
/* repeatable randomness */
const hash = (x, y, s) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const fade = t => t * t * (3 - 2 * t),
  step = (a, b, x) => fade(Math.max(0, Math.min(1, (x - a) / (b - a)))),
  mod = (a, n) => ((a % n) + n) % n;
/* smooth noise 0..1 that repeats after fx by fy cells; u and v run 0..1 over the tile */
function noise(u, v, fx, fy, s) {
  const x = u * fx,
    y = v * fy,
    i = Math.floor(x),
    j = Math.floor(y),
    a = fade(x - i),
    b = fade(y - j),
    g = (p, q) => hash(mod(p, fx), mod(q, fy), s);
  return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
}
function fbm(u, v, f, s, o = 4) {
  let r = 0,
    a = 0.5,
    t = 0;
  for (let k = 0; k < o; k++, f *= 2, a *= 0.55) {
    r += a * noise(u, v, f, f, s + k);
    t += a;
  }
  return r / t;
}
/* the two nearest of n by n scattered points: [distance, second distance, id of the nearest] */
const near = [0, 0, 0];
function cells(u, v, n, s, jitter = 0.86) {
  const x = u * n,
    y = v * n,
    i = Math.floor(x),
    j = Math.floor(y);
  let a = 9,
    b = 9,
    id = 0;
  for (let q = j - 1; q <= j + 1; q++)
    for (let p = i - 1; p <= i + 1; p++) {
      const P = mod(p, n),
        Q = mod(q, n),
        dx = p + 0.5 + (hash(P, Q, s) - 0.5) * jitter - x,
        dy = q + 0.5 + (hash(P, Q, s + 1) - 0.5) * jitter - y,
        d = Math.sqrt(dx * dx + dy * dy);
      if (d < a) {
        b = a;
        a = d;
        id = hash(P, Q, s + 2);
      } else if (d < b) b = d;
    }
  near[0] = a;
  near[1] = b;
  near[2] = id;
  return near;
}
/* each recipe returns [height, mask], both 0..1 */
const RECIPE = [
  // 0 soft flesh
  (u, v) => [fbm(u, v, 5, 11, 5), step(0.55, 0.75, fbm(u, v, 9, 31, 3))],
  // 1 muscle: bundles side by side (u), running along (v); the mask is the pale sheath between bundles
  (u, v) => {
    const w = u + 0.022 * Math.sin(6.2832 * (v + noise(u, v, 3, 2, 5))) + 0.05 * (noise(u, v, 6, 3, 8) - 0.5),
      strand = (n, s, wob) => {
        const x = (w + wob * (noise(u, v, n >> 1, 5, s + 9) - 0.5)) * n,
          i = Math.floor(x);
        let l = -9,
          r = 9;
        for (let k = i - 1; k <= i + 2; k++) {
          const e = k + (hash(mod(k, n), 3, s) - 0.5) * 0.62;
          if (e <= x) l = Math.max(l, e);
          else r = Math.min(r, e);
        }
        const t = (x - l) / (r - l);
        return [Math.pow(Math.max(0, 1 - (2 * t - 1) ** 2), 0.55), Math.min(t, 1 - t) * (r - l)];
      },
      [a, ea] = strand(7, 40, 0.05),
      [b, eb] = strand(20, 60, 0.02),
      [c] = strand(41, 80, 0.008);
    return [
      0.5 * a + 0.32 * b + 0.18 * c,
      Math.max(
        (1 - step(0.02, 0.11, ea)) * (0.35 + 0.65 * noise(u, v, 9, 6, 71)),
        (1 - step(0.02, 0.16, eb)) * 0.5 * step(0.35, 0.8, noise(u, v, 16, 5, 72)),
      ),
    ];
  },
  // 2 bone: fine grain and small vessel holes
  (u, v) => {
    const f = fbm(u, v, 9, 21, 5),
      [d, , id] = cells(u + 0.01 * f, v, 30, 91),
      [e, , ie] = cells(u, v + 0.013 * f, 13, 95),
      pit = id < 0.34 ? 1 - step(0.06, 0.12 + id * 0.75, d) : 0,
      big = ie < 0.2 ? 1 - step(0.04, 0.16, e) : 0,
      p = Math.max(pit * 0.8, big);
    return [f * 0.62 + 0.3 - p * 0.5, p];
  },
  // 3 a net of tiny blood vessels under a wet skin
  (u, v) => {
    const wx = u + 0.055 * (fbm(u, v, 6, 131, 3) - 0.5),
      wy = v + 0.055 * (fbm(u, v, 6, 141, 3) - 0.5),
      line = (n, s, w) => {
        const [a, b] = cells(wx, wy, n, s, 1);
        return 1 - step(w * 0.35, w, b - a);
      },
      on = step(0.34, 0.6, fbm(u, v, 3, 151, 3)),
      m = Math.max(line(4, 160, 0.075) * step(0.25, 0.5, noise(u, v, 5, 5, 171)), line(9, 163, 0.09) * 0.62 * on, line(21, 166, 0.13) * 0.3 * on);
    return [0.42 + 0.3 * (fbm(u, v, 5, 181, 4) - 0.5) + 0.2 * m, m];
  },
  // 4 lobules: rounded fields with a line between them
  (u, v) => {
    const x = u + 0.02 * (fbm(u, v, 8, 191, 3) - 0.5),
      y = v + 0.02 * (fbm(u, v, 8, 197, 3) - 0.5),
      [a, b, id] = cells(x, y, 7, 201, 0.92),
      e = b - a,
      dome = step(0, 0.42, e),
      [c, d] = cells(x, y, 26, 211);
    return [0.12 + 0.5 * dome + 0.18 * id + 0.12 * step(0, 0.3, d - c) + 0.1 * fbm(u, v, 16, 221, 2), 1 - step(0.015, 0.1, e)];
  },
  // 5 skin: a mesh of fine lines, and pores
  (u, v) => {
    const f = fbm(u, v, 7, 231, 4),
      [a, b] = cells(u + 0.012 * f, v, 24, 241),
      [c, d] = cells(u, v + 0.02 * f, 11, 251),
      l = Math.max(1 - step(0, 0.22, b - a), (1 - step(0, 0.12, d - c)) * 0.7),
      pore = 1 - step(0.05, 0.14, a);
    return [0.62 - 0.32 * l - 0.35 * pore + 0.22 * (f - 0.5), Math.max(pore, l * 0.45)];
  },
];
const SLOPE = [1.9, 1.5, 1.6, 1.6, 1.7, 1.5];
/* red: height, green and blue: slope, alpha: mask */
export function detailTexture(aniso = 4) {
  const L = RECIPE.length,
    out = new Uint8Array(S * S * 4 * L),
    h = new Float32Array(S * S),
    cl = x => Math.max(0, Math.min(255, x * 255));
  RECIPE.forEach((f, k) => {
    let lo = 9,
      hi = -9;
    const o = k * S * S * 4;
    for (let y = 0, i = 0; y < S; y++)
      for (let x = 0; x < S; x++, i++) {
        const [a, m] = f((x + 0.5) / S, (y + 0.5) / S);
        h[i] = a;
        if (a < lo) lo = a;
        if (a > hi) hi = a;
        out[o + i * 4 + 3] = cl(m);
      }
    // stretched so that the average is exactly half: far away the texture then changes nothing
    let mean = 0;
    for (let i = 0; i < S * S; i++) mean += h[i] = (h[i] - lo) / (hi - lo);
    mean /= S * S;
    const p = Math.log(0.5) / Math.log(mean);
    for (let i = 0; i < S * S; i++) h[i] = Math.pow(h[i], p);
    const g = SLOPE[k] * 1.6;
    for (let y = 0, i = o; y < S; y++)
      for (let x = 0; x < S; x++, i += 4) {
        const at = (a, b) => h[((b + S) % S) * S + ((a + S) % S)];
        out[i] = cl(at(x, y));
        out[i + 1] = cl(0.5 + (at(x + 1, y) - at(x - 1, y)) * g);
        out[i + 2] = cl(0.5 + (at(x, y + 1) - at(x, y - 1)) * g);
      }
  });
  const t = new THREE.DataArrayTexture(out, S, S, L);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
const N = 0,
  M = 1,
  B = 2,
  C = 3,
  L = 4,
  K = 5;
/* a, b: [texture, tile in mm, relief, light and dark]; ma, mb: [red, green, blue, strength] of the lines in that texture;
   f: muscle fibres [tile in mm, relief, light and dark, sheath]; mix: what the fourth colour channel separates */
export const TISSUE = {
  flesh: { a: [N, 34, 0.5, 0.42], b: [N, 7, 0.5, 0.3] },
  muscle: { a: [N, 60, 0.1, 0.34], b: [N, 9, 0.12, 0.1], f: [11, 1.15, 0.62, 0.36], mix: 1, rough: 0.43, coat: 0.42 },
  heart: { a: [L, 19, 0.75, 0.3], b: [C, 34, 0.12, 0.1], mb: [0.3, 0.02, 0.02, 0.4], f: [14, 0.6, 0.3, 0.13], mix: 2, rough: 0.4, coat: 0.75 },
  bone: { a: [B, 15, 0.42, 0.3], b: [N, 46, 0.12, 0.34], ma: [0.3, 0.18, 0.1, 0.42], mix: 3, rough: 0.6, coat: 0.12 },
  lung: {
    a: [L, 58, 0.3, 0.2],
    b: [L, 15, 0.26, 0.24],
    ma: [0.12, 0.07, 0.09, 0.5],
    mb: [0.16, 0.08, 0.1, 0.2],
    rough: 0.42,
    coat: 0.62,
  },
  liver: { a: [L, 31, 0.1, 0.13], b: [N, 70, 0.1, 0.36], ma: [0.12, 0.02, 0.015, 0.1], rough: 0.36, coat: 0.85 },
  gut: { a: [C, 46, 0.22, 0.12], b: [N, 24, 0.36, 0.28], ma: [0.42, 0.03, 0.03, 0.6], rough: 0.36, coat: 0.85 },
  sac: { a: [C, 36, 0.2, 0.12], b: [N, 18, 0.22, 0.24], ma: [0.12, 0.03, 0.03, 0.32], rough: 0.34, coat: 0.9 },
  brain: { a: [C, 40, 0.18, 0.1], b: [N, 13, 0.24, 0.2], ma: [0.36, 0.03, 0.045, 0.62], mix: 4, rough: 0.4, coat: 0.8 },
  renal: { a: [N, 16, 0.12, 0.24], b: [N, 4, 0.22, 0.2], f: [7, 0.55, 0.42, 0.14], mix: 1, rough: 0.38, coat: 0.7 },
  film: { a: [N, 16, 0.1, 0.2], b: [N, 3.6, 0.16, 0.16], rough: 0.34, coat: 0.8 },
  cobble: { a: [L, 15, 0.7, 0.28], b: [N, 26, 0.16, 0.24], ma: [0.3, 0.1, 0.08, 0.22], rough: 0.36, coat: 0.75 }, // a sheet of cells
  womb: { a: [N, 30, 0.12, 0.3], b: [C, 24, 0.1, 0.08], mb: [0.45, 0.04, 0.04, 0.35], f: [9, 0.6, 0.34, 0.14], mix: 1, rough: 0.4, coat: 0.75 },
  deep: { a: [N, 22, 0.3, 0.3], b: [C, 22, 0.08, 0.08], mb: [0.4, 0.05, 0.05, 0.3], rough: 0.42, coat: 0.6 },
  gland: { a: [L, 17, 0.8, 0.32], b: [C, 30, 0.1, 0.1], mb: [0.4, 0.04, 0.03, 0.4], rough: 0.42, coat: 0.65 },
  fat: { a: [L, 20, 0.95, 0.32], b: [C, 38, 0.1, 0.1], mb: [0.55, 0.08, 0.04, 0.35], rough: 0.4, coat: 0.7 },
  spleen: { a: [N, 40, 0.22, 0.44], b: [N, 7, 0.3, 0.26], rough: 0.36, coat: 0.85 },
  kidney: { a: [C, 30, 0.14, 0.14], b: [N, 24, 0.2, 0.32], ma: [0.12, 0.015, 0.02, 0.5], rough: 0.34, coat: 0.9 },
  vessel: { a: [N, 16, 0.22, 0.3], b: [N, 4.5, 0.2, 0.18], rough: 0.36, coat: 0.7 },
  nerve: { a: [N, 13, 0.3, 0.3], b: [N, 4, 0.35, 0.26], rough: 0.5, coat: 0.4 },
  gristle: { a: [N, 30, 0.2, 0.22], b: [C, 30, 0.08, 0.06], mb: [0.5, 0.12, 0.1, 0.22], rough: 0.4, coat: 0.6 },
  skin: { a: [K, 9, 0.3, 0.1], b: [N, 330, 0.02, 0.2], ma: [0.16, 0.06, 0.04, 0.12], rough: 0.5, coat: 0.2 },
  eye: { a: [C, 14, 0.04, 0.06], b: [N, 20, 0.04, 0.1], ma: [0.5, 0.03, 0.03, 0.35], rough: 0.2, coat: 1 },
};
export const TISSUE_VERT = `
#ifdef HD_SUB
  attribute float _sub; uniform sampler2D uSubT; uniform float uSubN; varying float vPiece;
#endif
#ifdef HD_UV
  attribute vec2 _uv; varying vec2 vF;
#endif
`;
/* runs in the vertex shader after gl_Position: pieces that are switched off are folded away, a chosen piece glows */
export const PIECE_VERT = `
#ifdef HD_SUB
  vPiece=0.; if(uSubN>0.5){ float q=texelFetch(uSubT,ivec2(int(_sub+.5),0),0).r*255.; if(q>.5&&q<1.5) gl_Position=vec4(2.,2.,2.,1.); vPiece=q>1.5?1.:0.; }
#endif
`;
export const TISSUE_FRAG = `
precision highp sampler2DArray;
uniform sampler2DArray uDet; uniform vec4 uLA,uLB,uMA,uMB,uFb; uniform float uMix,uDt;
#ifdef HD_SUB
  varying float vPiece; uniform float uSubN;
#endif
#ifdef HD_UV
  varying vec2 vF;
#endif
vec4 t3(vec4 l,vec3 p,vec3 w,out vec3 g){ p*=l.y*uDt; vec4 a=texture(uDet,vec3(p.yz,l.x)),b=texture(uDet,vec3(p.zx+.37,l.x)),c=texture(uDet,vec3(p.xy+.71,l.x)); g=vec3(0.,a.g-.5,a.b-.5)*w.x+vec3(b.b-.5,0.,b.g-.5)*w.y+vec3(c.g-.5,c.b-.5,0.)*w.z; vec4 s=a*w.x+b*w.y+c*w.z; return s; }
float hFib,mFib; vec2 gFib;
`;
/* one plain soft texture, for the games that draw their own worlds */
export function noiseTexture() {
  const S = 128,
    h = new Float32Array(S * S),
    rnd = (() => {
      let a = 7;
      return () => (a = (a * 16807) % 2147483647) / 2147483647;
    })();
  for (let o = 0, f = 6, amp = 0.5; o < 5; o++, f *= 2, amp *= 0.55) {
    const g = Array.from({ length: f * f }, rnd),
      sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = (x / S) * f,
          v = (y / S) * f,
          i = u | 0,
          j = v | 0,
          a = sm(u - i),
          b = sm(v - j),
          G = (i, j) => g[(j % f) * f + (i % f)];
        h[y * S + x] += amp * ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b);
      }
  }
  let mn = 9,
    mx = -9;
  for (const v of h) {
    mn = Math.min(mn, v);
    mx = Math.max(mx, v);
  }
  const d = new Uint8Array(S * S * 4),
    H = (x, y) => (h[((y + S) % S) * S + ((x + S) % S)] - mn) / (mx - mn),
    cl = v => Math.max(0, Math.min(255, v * 255));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      d[i] = cl(H(x, y));
      d[i + 1] = cl(0.5 + (H(x + 1, y) - H(x - 1, y)) * 1.9);
      d[i + 2] = cl(0.5 + (H(x, y + 1) - H(x, y - 1)) * 1.9);
      d[i + 3] = 255;
    }
  const t = new THREE.DataTexture(d, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// The operating theatre: one WebGL canvas that moves between pages.
// Models are real anatomy (see THIRD_PARTY.md) or modelled in Blender; this file gives them living tissue, light and motion.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';
import { MODELS, partName, tissueOf } from './models.js';
import { TISSUE, TISSUE_VERT, TISSUE_FRAG, PIECE_VERT, detailTexture, noiseTexture } from './tissue.js';

export const V = (x, y, z) => new THREE.Vector3(x, z, -y); // Blender (z up) -> three (y up)
const reduced = () => document.documentElement.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const U = {
  // uniforms shared by every tissue
  uT: { value: 0 },
  uVen: { value: 0 },
  uAtr: { value: 0 },
  uBr: { value: 0 },
  uWave: { value: -9 },
  uNoise: { value: null }, // for the games
  uDet: { value: null }, // the small textures of living tissue
  uDt: { value: 1 }, // tiles per real metre: more on models that are larger than life
  uKey: { value: new THREE.Vector3(-0.45, 0.62, 0.64).normalize() },
  uAVo: { value: new THREE.Vector3(0.011, 0.477, 0.03) }, // centre of the heart's valve ring, and the way to its tip
  uAVd: { value: new THREE.Vector3(0.733, -0.532, 0.426) },
};

/* ---------- movement: one field for the whole chest, so vessels, muscle and valves move as one ---------- */
const DEFORM = `
uniform float uVen,uAtr,uBr,uT,uWave; uniform int uKind; uniform vec3 uAVo,uAVd;
#define AVo uAVo
#define AVd uAVd
vec3 heartMove(vec3 p){
  float s=dot(p-AVo,AVd); vec3 ax=AVo+AVd*s; vec3 r=p-ax;
  float vw=smoothstep(-.004,.022,s)*(1.-smoothstep(.10,.16,s)); float aw=smoothstep(.004,-.014,s)*(1.-smoothstep(-.045,-.085,s));
  float k=uVen*vw; float a=k*.22*clamp(s/.085,0.,1.); vec3 q=r*(1.-.155*k); q=q*cos(a)+cross(AVd,q)*sin(a);
  q*=1.-.11*uAtr*aw; float base=(1.-clamp(s/.088,0.,1.))*(1.-smoothstep(-.05,-.095,s));
  return ax+q+AVd*uVen*.0085*base-AVd*uAtr*.0022*base;
}
vec3 lungMove(vec3 p){
  float side=p.x>0.?1.:-1.; vec3 c=vec3(side*.055,.53,.0); vec3 d=p-c; float low=smoothstep(.56,.40,p.y);
  return p+vec3(d.x*.085,-.016*low,d.z*.10)*uBr;
}
vec3 domeMove(vec3 p){ float r=clamp(1.-length(vec2(p.x/.137,(p.z-.021)/.092)),0.,1.); return p-vec3(0.,.020*uBr*smoothstep(0.,.45,r),0.); }
vec3 deform(vec3 p){
  if(uKind==1) return heartMove(p);
  if(uKind==2) return lungMove(p);
  if(uKind==3) return domeMove(p);
  if(uKind==4){ float w=exp(-pow((p.y-uWave)/.022,2.)); return p; }
  if(uKind==5) return p*(1.+.045*uBr);
  if(uKind==6){ p.y-=.006*uBr*smoothstep(.20,.42,p.y); return p; }
  if(uKind==7){ vec3 h=heartMove(p); return mix(h,p,smoothstep(.10,.13,length(p-vec3(.02,.475,.04)))); }
  return p; }
`;
const VERT_HEAD = `${DEFORM}\n${TISSUE_VERT}\nvarying vec3 vP; varying vec3 vOn;\n`;
const FRAG_HEAD = `
${TISSUE_FRAG}
uniform float uHi,uDim,uT,uBump,uSq; uniform vec3 uKey,uTint; uniform float uTintA; uniform mat3 normalMatrix; varying vec3 vP; varying vec3 vOn;
`;
/* part names: lung_l answers to lung, and arteries__2 (the fine branches, in a file of their own) goes with arteries */
export const stem = n => n.replace(/__\w+$/, '').replace(/_[lr]$/, ''),
  has = (list, n) => !!list && list.some(k => k === n || k === stem(n) || k === n.replace(/__\w+$/, ''));
/* t: a kind of tissue from tissue.js. sub and uv: the mesh has numbered pieces, or fibre lines. pieces: uniforms shared by all materials of a part */
function tissue(opt = {}) {
  const t = TISSUE[opt.t] || TISSUE.flesh,
    layer = l => new THREE.Vector4(l[0], 1000 / l[1], l[2], l[3]),
    lines = l => new THREE.Vector4(...(l || [0, 0, 0, 0])),
    m = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: opt.rough ?? t.rough ?? 0.44,
      clearcoat: opt.coat ?? t.coat ?? 0.6,
      clearcoatRoughness: 0.24,
      envMapIntensity: 1,
      side: THREE.DoubleSide,
    });
  if (opt.sub) m.defines.HD_SUB = 1;
  if (opt.uv) m.defines.HD_UV = 1;
  const own = (m.userData.u = {
    uKind: { value: 0 },
    uHi: { value: 0 },
    uDim: { value: 0 },
    uBump: { value: opt.bump ?? 1 },
    uSq: { value: opt.hd ? 1 : 0 },
    uLA: { value: layer(t.a) },
    uLB: { value: layer(t.b) },
    uMA: { value: lines(t.ma) },
    uMB: { value: lines(t.mb) },
    uFb: { value: t.f ? new THREE.Vector4(1000 / t.f[0], t.f[1], t.f[2], t.f[3]) : new THREE.Vector4() },
    uMix: { value: t.mix || 0 },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uTintA: { value: 0 },
    ...opt.pieces,
  });
  if (opt.grain !== undefined) {
    own.uLA.value.w *= opt.grain;
    own.uLB.value.w *= opt.grain;
  }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_HEAD}`)
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed=deform(position); vP=position; vOn=normal;
        #ifdef HD_UV
          vF=_uv*1e-5;
        #endif`,
      )
      .replace('#include <project_vertex>', `#include <project_vertex>\n${PIECE_VERT}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float al=1.;
        #ifdef USE_COLOR_ALPHA
          al=vColor.a;
        #endif
        if(uSq>.5) diffuseColor.rgb=vColor.rgb*vColor.rgb;
        vec3 tw=pow(abs(normalize(vOn)),vec3(4.)); tw/=tw.x+tw.y+tw.z; vec3 gA,gB; vec4 sA=t3(uLA,vP,tw,gA), sB=t3(uLB,vP,tw,gB);
        float wA=1.,wB=1.,wF=0.,belly=1.,coatK=1.,rough0=0.;
        if(uMix>.5&&uMix<1.5){ wF=1.; belly=al; coatK=mix(1.35,1.,al); rough0=mix(-.05,0.,al); }
        else if(uMix>1.5&&uMix<2.5){ float mu=smoothstep(.55,.95,al), fa=clamp(1.-abs(al-.5)*2.6,0.,1.); wA=fa; wB=mu+.5*fa; wF=mu; }
        else if(uMix>2.5&&uMix<3.5){ wA=al; coatK=mix(5.5,1.,al); rough0=mix(-.26,0.,al); }
        else if(uMix>3.5){ wF=1.-al; wA=al; }
        diffuseColor.rgb*=max(.2,1.+(sA.r-.5)*uLA.w*2.*wA+(sB.r-.5)*uLB.w*2.*wB);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.04,.84,.82),clamp((.5-sB.r)*uLB.w*2.4,0.,1.)*wB);
        diffuseColor.rgb=mix(diffuseColor.rgb,uMA.rgb,sA.a*uMA.a*wA); diffuseColor.rgb=mix(diffuseColor.rgb,uMB.rgb,sB.a*uMB.a*wB);
        hFib=.5; mFib=0.; gFib=vec2(0.);
        #ifdef HD_UV
        if(uMix<3.5){
          vec2 fq=vF*uFb.x*vec2(1.,.19); vec4 f0=texture(uDet,vec3(fq*.19,1.)), f1=texture(uDet,vec3(fq+.31,1.));
          hFib=f0.r*.45+f1.r*.55; mFib=max(f0.a*.55,f1.a*.8); gFib=(f0.gb-.5)*.8+(f1.gb-.5);
          diffuseColor.rgb*=max(.25,1.+(hFib-.5)*uFb.z*2.*wF*mix(.55,1.,belly));
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*1.12,vec3(.60,.34,.27),belly),mFib*uFb.w*wF);
        } else {
          float w=vF.x*1750.+(sB.r-.5)*1.2, c=abs(sin(w)); hFib=pow(c,.6); gFib=vec2(cos(w)*sign(sin(w))*.6*(1.-hFib*.5),0.); diffuseColor.rgb*=mix(1.,.42+.62*hFib,wF);
        }
        #endif
        diffuseColor.rgb=mix(diffuseColor.rgb,uTint*(.35+.9*dot(diffuseColor.rgb,vec3(.4))),uTintA);
        float lum=dot(diffuseColor.rgb,vec3(.3,.5,.2)); diffuseColor.rgb=max(vec3(0.),mix(vec3(lum),diffuseColor.rgb,1.16))*.80; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(lum)*vec3(.34,.52,.52)+.012,uDim*.80);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+rough0+(sB.r-.5)*.28*wB-(hFib-.5)*.16*wF,.12,1.);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 sN=normal, nN=normal-normalMatrix*(gA*uLA.z*wA+gB*uLB.z*wB)*(2.2*uBump*faceDirection);
        #ifdef HD_UV
        if(wF>0.){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vF),s1=dFdy(vF); vec3 a1=cross(q1,sN),a0=cross(sN,q0),T1=a1*s0.x+a0*s1.x,T2=a1*s0.y+a0*s1.y;
          float dd=max(dot(T1,T1),dot(T2,T2)); nN-=(T1*gFib.x+T2*gFib.y*.3)*(dd==0.?0.:inversesqrt(dd))*uFb.y*wF*1.7; }
        #endif
        normal=normalize(nN);`,
      )
      .replace(
        '#include <clearcoat_normal_fragment_begin>',
        '#ifdef USE_CLEARCOAT\n vec3 clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.55));\n#endif',
      )
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n material.clearcoat=clamp(material.clearcoat*coatK,0.,1.);',
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float nl=dot(sN,uKey); float sss=smoothstep(-.62,.10,nl)*(1.-smoothstep(.10,.85,nl)); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.30,.20)*sss*.42*(1.-uDim)*(uMix>2.5&&uMix<3.5?.35:1.);
        float fr=pow(1.-clamp(abs(dot(sN,normalize(vViewPosition))),0.,1.),3.); totalEmissiveRadiance+=vec3(.20,.62,.60)*fr*.16*(1.-uDim*.6);
        float glow=uHi;
        #ifdef HD_SUB
          if(uSubN>.5) glow=max(glow*.25,vPiece*1.25);
        #endif
        totalEmissiveRadiance+=glow*(diffuseColor.rgb*.16+vec3(1.,.80,.42)*(.018+fr*.85)*(.78+.22*sin(uT*4.)));
        #ifdef HD_SUB
          totalEmissiveRadiance+=vPiece*(diffuseColor.rgb*.45+vec3(.10,.070,.018));
        #endif`,
      );
  };
  return m;
}
function ghostMat(col = 0x8fe8e0, pieces) {
  const own = { uKind: { value: 0 }, uC: { value: new THREE.Color(col) }, uA: { value: 1 }, uHi: { value: 0 }, ...pieces };
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: { ...U, ...own },
    defines: pieces ? { HD_SUB: 1 } : {},
    vertexShader: `${DEFORM}\n${TISSUE_VERT}\nvarying vec3 vN,vE; void main(){ vec3 q=deform(position); vec4 e=modelViewMatrix*vec4(q,1.); vN=normalize(normalMatrix*normal); vE=normalize(-e.xyz); gl_Position=projectionMatrix*e;\n${PIECE_VERT}\n}`,
    fragmentShader:
      `uniform vec3 uC,uKey; uniform float uA,uHi; varying vec3 vN,vE; void main(){ vec3 n=normalize(vN),v=normalize(vE); float f=1.-abs(dot(n,v)); float soft=pow(f,2.2),edge=pow(f,7.); vec3 h=reflect(-v,n); float sp=pow(max(dot(h,uKey),0.),30.),win=smoothstep(.72,.97,dot(h,normalize(vec3(.86,.30,.42)))); gl_FragColor=vec4(uC*(.40+.60*soft)+vec3(.80,.98,1.)*(edge*.75+sp*.75+win*.22)+uHi*vec3(.5,.35,.1),clamp(.045+.50*soft+.55*edge+sp*.50+win*.10+uHi*.12,0.,1.)*uA); #include <colorspace_fragment> }`
        .replace('#include', '\n#include')
        .replace('> }', '>\n}'),
  });
  m.userData.u = own;
  return m;
}
function glassMat() {
  const m = ghostMat(0xcff4ff);
  m.userData.glass = 1;
  return m;
}

const idMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { ...U, uKind: { value: 0 }, uId: { value: 0 } },
  vertexShader: `${DEFORM}\n${TISSUE_VERT}\nvarying float vZ; void main(){ vec4 q=vec4(deform(position),1.);
  #ifdef USE_INSTANCING
    q=instanceMatrix*q;
  #endif
  vec4 e=modelViewMatrix*q; vZ=-e.z; gl_Position=projectionMatrix*e;
  ${PIECE_VERT}
  }`,
  fragmentShader: `uniform float uId; varying float vZ; void main(){ float d=clamp(vZ/16.,0.,1.)*255.; gl_FragColor=vec4(uId/255.,floor(d)/255.,fract(d),1.); }`,
});
/* which piece of a part lies under the finger: its number, in two bytes */
const pieceMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  defines: { HD_SUB: 1 },
  uniforms: { ...U, uKind: { value: 0 }, uSubT: { value: null }, uSubN: { value: 0 } },
  vertexShader: `${DEFORM}\n${TISSUE_VERT}\nvarying float vS; void main(){ vS=_sub+1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(deform(position),1.);\n${PIECE_VERT}\n}`,
  fragmentShader: `varying float vS; void main(){ float s=floor(vS+.5); gl_FragColor=vec4(mod(s,256.)/255.,floor(s/256.)/255.,0.,1.); }`,
});
/* ---------- small shared pieces ---------- */
function theatreLight(renderer) {
  // soft boxes of an operating lamp, for wet highlights
  const s = new THREE.Scene();
  s.background = new THREE.Color(0.018, 0.05, 0.052);
  const box = (x, y, z, w, h, c, i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(i), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(-3.2, 4.2, 3.6, 2.6, 2.6, [1, 0.95, 0.88], 15);
  box(-0.6, 5.2, 2.4, 1.4, 1.4, [1, 0.96, 0.9], 10);
  box(4.6, 1.2, 2.6, 2.2, 4.2, [0.72, 0.95, 1], 2.6);
  box(3, 2.8, -4, 3, 2, [0.6, 0.95, 1], 5);
  box(-4, -2.4, -2, 3, 2, [1, 0.55, 0.45], 2.2);
  box(0, -5, 0, 9, 9, [0.05, 0.22, 0.22], 1);
  const p = new THREE.PMREMGenerator(renderer),
    t = p.fromScene(s, 0.035).texture;
  p.dispose();
  return t;
}
export function rbcGeometry(r = 0.004, seg = 14, rings = 6) {
  const pts = [];
  for (let i = 0; i <= rings; i++) {
    const x = i / rings,
      h = 0.5 * Math.sqrt(Math.max(0, 1 - x * x)) * (0.207 + 2.003 * x * x - 1.123 * x ** 4);
    pts.push(new THREE.Vector2(x * r, h * r * 0.95));
  }
  const back = pts
    .slice(0, -1)
    .reverse()
    .map(p => new THREE.Vector2(p.x, -p.y));
  return new THREE.LatheGeometry([...pts, ...back], seg).rotateX(Math.PI / 2);
}
export class Flow {
  // things that travel along a path: cells, ions, molecules, food
  constructor(
    paths,
    {
      n = 40,
      geo,
      size = 1,
      color = 0xc22016,
      colors,
      speed = 0.12,
      spread = 0.003,
      emissive = 0,
      wobble = 1,
      tumble = true,
      rough = 0.45,
      from = 0,
      to = 1,
      fade = true,
      seed = 1,
    } = {},
  ) {
    let a = seed * 9301 + 7;
    const rnd = () => (a = (a * 9301 + 49297) % 233280) / 233280;
    this.curves = paths.map(p => (p.isCurve ? p : new THREE.CatmullRomCurve3(p, false, 'centripetal')));
    this.lens = this.curves.map(c => c.getLength());
    const total = this.lens.reduce((x, y) => x + y, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: rough,
      metalness: 0,
      emissive: new THREE.Color(color),
      emissiveIntensity: emissive,
      envMapIntensity: 0.8,
    });
    this.mesh = new THREE.InstancedMesh(geo || new THREE.SphereGeometry(0.0022, 10, 8), mat, n);
    this.mesh.frustumCulled = false;
    this.items = [];
    this.speed = speed;
    this.size = size;
    this.o = { from, to, fade, wobble, tumble };
    for (let i = 0; i < n; i++) {
      let r = rnd() * total,
        k = 0;
      while (k < this.lens.length - 1 && r > this.lens[k]) r -= this.lens[k++];
      const an = rnd() * 6.28,
        q = Math.sqrt(rnd()) * spread;
      this.items.push({
        k,
        t: rnd(),
        ox: Math.cos(an) * q,
        oy: Math.sin(an) * q,
        v: 0.8 + rnd() * 0.4,
        r: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6),
        ph: rnd() * 6,
      });
      this.mesh.setColorAt(i, new THREE.Color(colors ? colors[k % colors.length] : color));
    }
    this.colorAt = null;
    this.M = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.S = new THREE.Vector3();
    this.P = new THREE.Vector3();
    this.C = new THREE.Color();
  }
  update(dt, k = 1) {
    const { from, to, fade, wobble, tumble } = this.o;
    this.items.forEach((it, i) => {
      it.t += ((dt * this.speed * it.v * k) / (this.lens[it.k] || 0.1)) * 0.1;
      if (it.t > 1) it.t -= 1;
      if (it.t < 0) it.t += 1;
      const u = from + (to - from) * it.t,
        c = this.curves[it.k];
      c.getPointAt(Math.min(1, Math.max(0, u)), this.P);
      this.P.x += it.ox + Math.sin(U.uT.value * 1.7 + it.ph) * 0.0004 * wobble;
      this.P.y += it.oy;
      this.P.z += it.ox * 0.6 + Math.cos(U.uT.value * 1.3 + it.ph) * 0.0004 * wobble;
      if (tumble) {
        it.r.x += dt * 1.1 * k;
        it.r.y += dt * 0.7 * k;
      }
      this.Q.setFromEuler(it.r);
      const f = fade ? Math.min(1, it.t * 9, (1 - it.t) * 9) : 1;
      this.S.setScalar(this.size * Math.max(0.001, f));
      this.M.compose(this.P, this.Q, this.S);
      this.mesh.setMatrixAt(i, this.M);
      if (this.colorAt) this.mesh.setColorAt(i, this.colorAt(u, it.k, this.C, this.P));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.colorAt) this.mesh.instanceColor.needsUpdate = true;
  }
}

/* ---------- the stage itself ---------- */
/* models travel as JSON (a .glb, gzipped, in base64): every host serves it, and it is a quarter smaller on the wire */
async function unpack(text) {
  const { data: raw, names = {}, lods = {}, rev } = JSON.parse(text),
    bytes = s => Uint8Array.fromBase64?.(s) || Uint8Array.from(atob(s), c => c.charCodeAt(0)),
    done = async buf => {
      await MeshoptDecoder.ready;
      const light = {};
      for (const k in lods) {
        const { n, data } = lods[k],
          u = new Uint8Array(n * 4);
        MeshoptDecoder.decodeGltfBuffer(u, n, 4, bytes(data), 'TRIANGLES', 'NONE');
        light[k] = new Uint32Array(u.buffer);
      }
      return { buf, names, light, hd: rev === 2 };
    };
  const u = bytes(raw);
  if (window.DecompressionStream) return done(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const o = (await import('fflate')).gunzipSync(u);
  return done(o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength)); // older phones
}
async function fetchText(url, onProgress) {
  const stop = new AbortController();
  let t;
  const alive = () => {
    clearTimeout(t);
    t = setTimeout(() => stop.abort(), 30000);
  }; // nothing at all for half a minute counts as failed
  alive();
  try {
    const res = await fetch(url, { signal: stop.signal });
    if (!res.ok) throw new Error('model ' + res.status);
    const rd = res.body?.getReader?.();
    if (!rd) return await res.text();
    const chunks = [];
    let total = 0,
      got = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      alive();
      total ||= +(new TextDecoder().decode(value.subarray(0, 60)).match(/"chars":(\d+)/)?.[1] || 6e5);
      chunks.push(value);
      got += value.length;
      onProgress?.(Math.min(0.98, got / total));
    }
    return await new Blob(chunks).text();
  } finally {
    clearTimeout(t);
  }
}
/* tells the reader why there is a picture where a model should be */
export function noThree(host) {
  const p = document.createElement('p');
  p.className = 'gl-note';
  p.textContent = 'This browser cannot draw 3D, so here is a picture.';
  host.classList.add('flat');
  host.append(p);
}
class Stage {
  constructor() {
    this.ok = false;
    this.cache = new Map();
    this.listeners = { pick: null, beat: [], loaded: null };
    this.beat = { bpm: 0, ph: 0 };
    this.breath = { rpm: 0, ph: 0 };
    this.t = 0;
    this.auto = 0;
    this.tags = [];
    this.live = {};
  }
  init() {
    if (this.tried) return this.ok;
    this.tried = true;
    try {
      const c = (this.canvas = document.createElement('canvas'));
      c.className = 'gl';
      c.setAttribute('role', 'img');
      const r = (this.r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, powerPreference: 'high-performance' }));
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.02;
      r.setClearColor(0, 0);
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      r.setPixelRatio(this.dpr);
      this.scene = new THREE.Scene();
      this.scene.environment = theatreLight(r);
      this.scene.environmentIntensity = 0.62;
      U.uNoise.value = noiseTexture();
      U.uDet.value = detailTexture(Math.min(4, r.capabilities.getMaxAnisotropy()));
      this.cam = new THREE.PerspectiveCamera(30, 1, 0.02, 60);
      this.cam.position.set(0, 0, 4.4);
      this.scene.add(this.cam);
      const key = new THREE.DirectionalLight(0xfff1de, 2.55);
      key.position.set(-2.2, 3, 3.1);
      this.cam.add(key, key.target);
      key.target.position.set(0, 0, -4);
      const fill = new THREE.DirectionalLight(0xaef0ff, 0.55);
      fill.position.set(3, 0.4, 2);
      this.cam.add(fill, fill.target);
      fill.target.position.set(0, 0, -4);
      const rim = new THREE.DirectionalLight(0x9ff5ee, 1.5);
      rim.position.set(2.4, 2.6, -8);
      this.cam.add(rim, rim.target);
      rim.target.position.set(0, 0, -4);
      this.scene.add(new THREE.HemisphereLight(0xcdf5f0, 0x3a1512, 0.22));
      const o = (this.ctl = new OrbitControls(this.cam, c));
      o.enableDamping = true;
      o.dampingFactor = 0.08;
      o.enablePan = false;
      o.minDistance = 0.2;
      o.maxDistance = 9;
      o.rotateSpeed = 0.75;
      o.zoomSpeed = 0.7;
      o.addEventListener('start', () => {
        this.fly = null;
        this.touched = performance.now();
        this.onUser?.();
      });
      c.style.touchAction = 'pan-y';
      this.root = new THREE.Group();
      this.scene.add(this.root);
      this.ray = new THREE.Raycaster();
      this.bindPointer(c);
      this.box = document.createElement('div');
      this.box.className = 'gl-box';
      this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.svg.setAttribute('class', 'leads');
      this.svg.setAttribute('aria-hidden', 'true');
      this.lay = document.createElement('div');
      this.lay.className = 'tags';
      this.box.append(c, this.svg, this.lay);
      // phones take the graphics away from pages in the background; most give them back by themselves
      let shut = false;
      c.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        this.lost = true;
        clearTimeout(this.wake);
        const look = async () => {
          if (!this.lost || !this.host || this.failed) return;
          if (document.hidden) return (this.wake = setTimeout(look, 2000));
          shut = true;
          const yes = await this.again('Your phone closed the 3D view to save memory.', 'Open it again', false);
          shut = false;
          if (yes) location.reload();
        };
        this.wake = setTimeout(look, 4000);
      });
      c.addEventListener('webglcontextrestored', () => {
        this.lost = false;
        clearTimeout(this.wake);
        if (shut) this.failed?.(false);
        this.scene.environment = theatreLight(r); // it lived on the graphics card
        this.idT = null;
        this.tagT = 0;
        this.kick();
      });
      this.ro = new ResizeObserver(() => this.size());
      this.io = new IntersectionObserver(e => {
        this.seen = e.at(-1).isIntersecting;
        if (this.seen) this.kick();
      });
      this.ro.observe(this.box);
      this.io.observe(this.box);
      this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      this.ok = true;
      addEventListener('visibilitychange', () => this.kick());
    } catch (e) {
      console.warn('3D is not available', e);
      this.ok = false;
    }
    return this.ok;
  }
  mount(host, opt = {}) {
    if (!this.init()) return false;
    host.prepend(this.box);
    this.host = host;
    this.opt = opt;
    this.ctl.enableZoom = opt.zoom !== false && !opt.scrolls;
    this.seen = true;
    this.onUser = opt.onUser;
    this.listeners.pick = opt.onPick || null;
    this.pan(0, 0);
    this.size();
    this.kick();
    return true;
  }
  unmount(host) {
    if (host && this.host !== host) return;
    this.failed?.(false);
    this.tok = {}; // whatever was still loading is no longer wanted
    this.listeners.pick = null;
    this.box?.remove();
    this.host = null;
    this.setTags([]);
    this.extra = null;
  }
  size() {
    const w = this.box.clientWidth,
      h = this.box.clientHeight;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.applyPan();
    this.cam.updateProjectionMatrix();
    this.dirty = true;
  }
  pan(x, y) {
    this.to = null;
    this.px = x;
    this.py = y;
    if (this.w) {
      this.applyPan();
      this.cam.updateProjectionMatrix();
    }
  } // shift the picture without moving the camera
  glide(x, y) {
    this.to = [x, y];
    this.kick();
  }
  applyPan() {
    if (this.px || this.py) this.cam.setViewOffset(this.w, this.h, -this.px * this.w, -this.py * this.h, this.w, this.h);
    else this.cam.clearViewOffset();
  }
  bindPointer(c) {
    let d = null;
    c.addEventListener('pointerdown', e => {
      d = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    c.addEventListener('pointerup', e => {
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9 || performance.now() - d.t > 600) return;
      const p = this.pick(e.clientX, e.clientY);
      this.listeners.pick?.(p?.name || null, p, e);
    });
  }
  idPass() {
    const W = 144,
      H = Math.max(48, Math.round((W * this.h) / this.w));
    if (!this.idT || this.idT.height !== H) {
      this.idT?.dispose();
      this.idT = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      this.idB = new Uint8Array(W * H * 4);
    }
    const built = this.behaviour?.tap || [], // pieces the model builds itself: channels, filaments, blood cells
      ps = [...this.model.parts.values(), ...built],
      old = [],
      hid = [],
      hide = c => {
        hid.push([c, c.visible]);
        c.visible = false;
      };
    ps.forEach((p, i) => {
      p.id = i + 1;
    });
    this.model.group.children.forEach(c => {
      if (this.model.parts.get(c.name)?.mesh === c) return;
      if (built.length && c === this.behaviour.group) c.traverse(o => o !== c && !built.some(b => b.mesh === o) && hide(o));
      else hide(c);
    });
    ps.forEach(p => {
      old.push(p.mesh.material, p.mesh.visible);
      if (p.mode ? p.mode !== 'solid' || p.glass : false) p.mesh.visible = false;
      if (!p.idm) {
        p.idm = idMat.clone();
        Object.assign(p.idm.uniforms, U, { uKind: { value: p.kind || 0 }, uId: { value: p.id } }, p.pieces);
        if (p.pieces) p.idm.defines = { HD_SUB: 1 };
      }
      p.idm.uniforms.uId.value = p.id;
      p.mesh.material = p.idm;
    });
    this.detail(true);
    const env = this.scene.environment;
    this.scene.environment = null;
    this.r.setRenderTarget(this.idT);
    this.r.setClearColor(0, 0);
    this.r.clear();
    this.r.render(this.scene, this.cam);
    this.r.readRenderTargetPixels(this.idT, 0, 0, W, H, this.idB);
    this.r.setRenderTarget(null);
    this.scene.environment = env;
    ps.forEach((p, i) => {
      p.mesh.material = old[i * 2];
      p.mesh.visible = old[i * 2 + 1];
    });
    this.detail(this.far);
    hid.forEach(([c, v]) => {
      c.visible = v;
    });
    return { W, H, B: this.idB, ps };
  }
  unproject(px, py, W, H, z) {
    const v = new THREE.Vector3(((px + 0.5) / W) * 2 - 1, ((py + 0.5) / H) * 2 - 1, 0.5).unproject(this.cam),
      d = v.sub(this.cam.position).normalize(),
      f = new THREE.Vector3();
    this.cam.getWorldDirection(f);
    return this.root.worldToLocal(this.cam.position.clone().addScaledVector(d, z / d.dot(f)));
  }
  pick(cx, cy) {
    if (!this.model) return null;
    const b = this.canvas.getBoundingClientRect(),
      { W, H, B, ps } = this.idPass(),
      x = ((cx - b.left) / b.width) * W,
      y = (1 - (cy - b.top) / b.height) * H;
    let best = null,
      bd = 99;
    for (let j = -4; j <= 4; j++)
      for (let i = -4; i <= 4; i++) {
        const u = Math.floor(x + i),
          v = Math.floor(y + j);
        if (u < 0 || v < 0 || u >= W || v >= H) continue;
        const k = (v * W + u) * 4,
          id = B[k];
        if (!id) continue;
        const d = Math.hypot(i, j);
        if (d < bd) {
          bd = d;
          best = { part: ps[id - 1], point: this.unproject(u, v, W, H, ((B[k + 1] + B[k + 2] / 255) / 255) * 16) };
        }
      }
    if (!best) return null;
    const { part, point } = best,
      i = part.names ? this.pickPiece(part, cx - b.left, cy - b.top, (99 / W) * b.width) : -1;
    return { name: part.name.replace(/__\w+$/, ''), point, part: part.name, ...(i >= 0 && { i, label: part.names[i] }) };
  }
  /* the numbered piece nearest to a point of the screen, drawn alone into a tiny picture around that point */
  pickPiece(part, x, y, reach) {
    const D = 25,
      span = Math.max(9, Math.min(36, reach / 8)),
      T = (this.pieceT ||= new THREE.WebGLRenderTarget(D, D, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })),
      buf = new Uint8Array(D * D * 4),
      cam = this.cam.clone(),
      seen = this.model.group.children.map(c => [c, c.visible]),
      mat = part.mesh.material,
      env = this.scene.environment;
    cam.setViewOffset(this.w, this.h, x - span / 2 - (this.px || 0) * this.w, y - span / 2 - (this.py || 0) * this.h, span, span);
    cam.updateProjectionMatrix();
    for (const [c] of seen) c.visible = c === part.mesh;
    Object.assign(pieceMat.uniforms, U, { uKind: { value: part.kind }, ...part.pieces });
    part.mesh.material = pieceMat;
    this.scene.environment = null;
    this.r.setRenderTarget(T);
    this.r.setClearColor(0, 0);
    this.r.clear();
    this.r.render(this.scene, cam);
    this.r.readRenderTargetPixels(T, 0, 0, D, D, buf);
    this.r.setRenderTarget(null);
    this.scene.environment = env;
    part.mesh.material = mat;
    for (const [c, v] of seen) c.visible = v;
    let best = -1,
      bd = 1e9;
    for (let j = 0, k = 0; j < D; j++)
      for (let i = 0; i < D; i++, k += 4) {
        const n = buf[k] + buf[k + 1] * 256,
          d = (i - 12) ** 2 + (j - 12) ** 2;
        if (n && d < bd) {
          bd = d;
          best = n - 1;
        }
      }
    return best;
  }
  /* where a label should point: well inside the largest visible piece of its part */
  anchor(tags, { W, H, B }) {
    const N = W * H,
      id = i => B[i * 4],
      deep = new Uint8Array(N), // steps to the edge of the part, up to 9
      seen = new Uint8Array(N),
      stack = new Int32Array(N);
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) {
        const k = id(i);
        if (k) deep[i] = x && y && id(i - 1) === k && id(i - W) === k ? Math.min(9, 1 + Math.min(deep[i - 1], deep[i - W])) : 1;
      }
    for (let y = H - 1, i = N - 1; y >= 0; y--)
      for (let x = W - 1; x >= 0; x--, i--) {
        const k = id(i);
        if (k) deep[i] = x < W - 1 && y < H - 1 && id(i + 1) === k && id(i + W) === k ? Math.min(deep[i], 1 + Math.min(deep[i + 1], deep[i + W])) : 1;
      }
    const top = new Map(); // part id -> its largest piece
    for (let s = 0; s < N; s++) {
      const k = id(s);
      if (!k || seen[s]) continue;
      const piece = [];
      let n = 1,
        X = 0,
        Y = 0;
      stack[0] = s;
      seen[s] = 1;
      while (n) {
        const i = stack[--n],
          x = i % W;
        piece.push(i);
        X += x;
        Y += (i - x) / W;
        for (const [ok, j] of [
          [x > 0, i - 1],
          [x < W - 1, i + 1],
          [i >= W, i - W],
          [i < N - W, i + W],
        ])
          if (ok && !seen[j] && id(j) === k) {
            seen[j] = 1;
            stack[n++] = j;
          }
      }
      if (piece.length > (top.get(k)?.piece.length || 0)) top.set(k, { piece, x: X / piece.length, y: Y / piece.length });
    }
    for (const t of tags) {
      let a = null;
      for (const p of t.ps) {
        const q = top.get(p.id);
        if (q && (!a || q.piece.length > a.piece.length)) a = q;
      }
      if (!a) {
        const p = t.ps.find(p => p.mode !== 'hidden');
        if (p) {
          t.a = p.c;
          t.gone = p.mode === 'solid' && !p.glass;
        } else t.gone = true;
        continue;
      }
      t.gone = false;
      let bs = 1e9,
        b = 0;
      for (const i of a.piece) {
        const s = Math.hypot((i % W) - a.x, Math.floor(i / W) - a.y) - 6 * deep[i];
        if (s < bs) {
          bs = s;
          b = i;
        }
      }
      t.a = this.unproject(b % W, Math.floor(b / W), W, H, ((B[b * 4 + 1] + B[b * 4 + 2] / 255) / 255) * 16);
    }
  }
  /* one file of a model: its parts, ready to draw */
  async parts(M, file, onProgress) {
    const url = new URL(`../models/${file}.json`, import.meta.url),
      text = await fetchText(url, onProgress).catch(async e => {
        if (navigator.onLine === false) throw e;
        await new Promise(r => setTimeout(r, 900));
        return fetchText(url, onProgress); // a short dropout is common on mobile data
      }),
      { buf, names, light, hd } = await unpack(text),
      g = await this.loader.parseAsync(buf, ''),
      out = [];
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const nm = (o.name || o.parent?.name || 'part').replace(/\.\d+$/, ''),
        at = o.geometry.attributes,
        n = at.position.count,
        P = new Float32Array(n * 3),
        N = new Float32Array(n * 3),
        v = new THREE.Vector3(),
        nm3 = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(at.position, i).applyMatrix4(o.matrixWorld);
        v.toArray(P, i * 3);
        v.fromBufferAttribute(at.normal, i).applyMatrix3(nm3).normalize();
        v.toArray(N, i * 3);
      }
      const geo = new THREE.BufferGeometry(),
        plain = (a, k) => {
          const u = new Uint16Array(n * k);
          for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) u[i * k + j] = a.getComponent(i, j);
          return new THREE.BufferAttribute(u, k);
        };
      geo.setIndex(o.geometry.index);
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      if (at.color) geo.setAttribute('color', at.color);
      const list = names[nm];
      if (list) geo.setAttribute('_sub', plain(at._sub, 1));
      if (at._uv) geo.setAttribute('_uv', plain(at._uv, 2));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const part = { name: nm, mode: 'solid', kind: M.kinds?.(nm) || 0, hi: 0, dim: 0, tHi: 0, tDim: 0, names: list };
      if (list) part.pieces = { uSubT: { value: null }, uSubN: { value: 0 } };
      const look = { t: tissueOf(M, nm), hd, uv: !!at._uv, ...(M.look || {}), ...(M.looks?.[nm] || {}) },
        solid = M.glass?.includes(nm) ? glassMat() : tissue({ ...look, sub: !!list, pieces: part.pieces });
      part.plain = () => tissue(look); // the same tissue for a loose copy
      solid.userData.u.uKind.value = part.kind;
      const mesh = new THREE.Mesh(geo, solid);
      mesh.name = nm;
      if (solid.userData.glass) {
        part.glass = true;
        mesh.renderOrder = 5;
      }
      part.mesh = mesh;
      part.full = geo.index;
      part.light = light[nm] ? new THREE.BufferAttribute(n > 65535 ? light[nm] : new Uint16Array(light[nm]), 1) : geo.index; // for the view from far away
      part.solid = solid;
      part.c = geo.boundingBox.getCenter(new THREE.Vector3());
      part.r = geo.boundingSphere.radius;
      out.push(part);
    });
    return out;
  }
  async load(name, onProgress) {
    if (this.cache.has(name)) return this.cache.get(name);
    const M = MODELS[name],
      p = this.parts(M, M.file || name, onProgress).then(list => {
        const m = { name, parts: new Map(), group: new THREE.Group(), M, packs: new Map() };
        for (const q of list) {
          m.parts.set(q.name, q);
          m.group.add(q.mesh);
        }
        return m;
      });
    this.cache.set(name, p);
    p.catch(() => this.cache.delete(name));
    return p;
  }
  /* The heavier layers of a model (bones, muscles, fine vessels) come in files of their own, when they are first asked for */
  pack(k, onProgress) {
    const m = this.model,
      M = m?.M;
    if (!M?.packs?.[k]) return Promise.resolve(false);
    if (!m.packs.has(k)) {
      const p = this.parts(M, M.packs[k].file, onProgress).then(list => {
        for (const q of list) {
          q.pack = k;
          q.mode = 'hidden';
          q.mesh.visible = false;
          m.parts.set(q.name, q);
          m.group.add(q.mesh);
        }
        p.ready = true;
        if (this.model === m) this.set({ ...this.shown, still: true });
        return true;
      });
      p.catch(() => m.packs.delete(k));
      m.packs.set(k, p);
    }
    return m.packs.get(k);
  }
  /* Resolves with the model once it is on the screen, or with null when something else was asked for meanwhile.
     If the download fails, the picture says so and offers to try again. */
  async show(name, state = {}, onProgress) {
    if (!this.ok) return null;
    this.failed?.(false);
    const tok = (this.tok = {});
    const first = this.model?.name !== name;
    let m;
    while (!m) {
      this.box.classList.toggle('busy', first);
      try {
        m = await this.load(name, onProgress);
      } catch (e) {
        console.warn('model', name, e);
        if (tok !== this.tok) return null;
        this.box.classList.remove('busy');
        if (!(await this.again())) return null;
      }
      if (tok !== this.tok) return null;
    }
    this.box.classList.remove('busy');
    if (first) {
      this.root.clear();
      this.unbuild();
      this.model = m;
      this.root.add(m.group);
      const s = m.M.size || 0.1;
      this.unit = 2 / s;
      this.root.scale.setScalar(this.unit);
      const c = V(...(m.M.center || [0, 0, 0]));
      this.root.position.copy(c).multiplyScalar(-this.unit);
      this.root.updateMatrixWorld(true);
      U.uDt.value = m.M.life ? 1 : (0.15 / s) * (m.M.grain || 1);
      U.uAVo.value.set(...(m.M.axis?.[0] || [0.011, 0.477, 0.03]));
      U.uAVd.value.set(...(m.M.axis?.[1] || [0.733, -0.532, 0.426])).normalize();
      this.behaviour = m.M.build ? m.M.build({ THREE, V, Flow, rbcGeometry, stage: this, model: m, U, tissue, ghostMat }) : null;
      if (this.behaviour?.group) m.group.add(this.behaviour.group);
      this.live = {};
      this.auto = state.auto ?? 0;
      for (const p of m.parts.values()) {
        p.hi = p.dim = 0;
      }
    }
    this.canvas.setAttribute('aria-label', `3D model: ${m.M.title}`);
    this.set(state, first);
    if (first) {
      this.hold = true;
      try {
        await Promise.race([this.r.compileAsync(this.scene, this.cam), new Promise(r => setTimeout(r, 3000))]);
      } catch {}
      this.hold = false;
      if (tok !== this.tok) return null;
      this.kick();
      await this.drawn();
      if (tok !== this.tok) return null;
    }
    this.kick();
    return m;
  }
  /* Blood cells, ions and whatever else moves are built anew each time a model comes up. The old ones go, with the memory that is
     theirs alone: otherwise they would hang in the model for good, and every visit would add another set */
  unbuild() {
    const B = this.behaviour,
      own = new Set();
    this.behaviour = null;
    B?.dispose?.();
    if (!B?.group) return;
    for (const { mesh } of this.model.parts.values()) {
      const g = mesh.geometry;
      for (const x of [g, g.index, ...Object.values(g.attributes)]) own.add(x);
    }
    B.group.removeFromParent();
    B.group.traverse(o => {
      if (o.isSprite) return o.material.map?.dispose();
      o.dispose?.(); // the places of many copies of one shape
      const g = o.geometry;
      if (!g || own.has(g)) return;
      for (const k of Object.keys(g.attributes)) if (own.has(g.attributes[k])) g.deleteAttribute(k);
      g.dispose();
    });
  }
  again(text, label = 'Try again', net = true) {
    return new Promise(done => {
      const host = this.host;
      if (!host) return done(false);
      const box = document.createElement('div'),
        p = document.createElement('p'),
        b = document.createElement('button');
      box.className = 'gl-fail';
      box.setAttribute('role', 'alert');
      p.textContent =
        text ||
        (navigator.onLine === false ? 'You are offline, so the 3D model could not load.' : 'The 3D model did not load. The connection may be weak.');
      b.type = 'button';
      b.className = 'btn red';
      b.textContent = label;
      box.append(p, b);
      const end = v => {
        removeEventListener('online', yes);
        box.remove();
        host.classList.remove('failed');
        if (this.failed === end) this.failed = null;
        done(v);
      };
      const yes = () => end(true);
      b.onclick = yes;
      if (net) addEventListener('online', yes);
      this.failed = end;
      host.classList.add('failed');
      host.append(box);
    });
  } // a model did not arrive: wait for a tap, or for the connection to come back
  drawn() {
    return new Promise(r => {
      if (!this.host || document.hidden || this.lost || this.veiled) return r();
      (this.waits ||= []).push(r);
      setTimeout(r, 4000);
    });
  } // resolves once the new model is really on the screen
  /* What to show. only, hide, ghost, focus: lists of parts. show: parts from the extra files. side: 'l' or 'r', shows the layered
     muscles on that side only, and the parts in bare only on the other. exact: only means these very parts. piece: one named piece, { part, i }. off: pieces taken away, { part: [numbers] }. solo: nothing else of that part */
  set(st = {}, jump = false) {
    const m = this.model;
    if (!m) return;
    if (st.piece?.like) {
      const { part, like } = st.piece, // pieces called by name: the numbers are known once their file is here
        names = m.parts.get(part)?.names || [],
        of = w => names.flatMap((n, i) => (n.toLowerCase().includes(w) ? [i] : [])),
        left = l => (l.some(i => /\bleft\b/i.test(names[i])) ? l.filter(i => /\bleft\b/i.test(names[i])) : l);
      st = { ...st, piece: { part, i: like.flatMap(of), like } };
      if (st.labels !== false && !st.labels?.length && names.length)
        st.labels = like.flatMap(w => {
          const at = this.piece(part, left(of(w)))?.at;
          return at ? [[part, w[0].toUpperCase() + w.slice(1), at]] : [];
        });
    }
    this.shown = st;
    const M = m.M,
      base = M.start || {};
    const half = st.half?.[0] === 'r' ? '_l' : st.half?.[0] === 'l' ? '_r' : null,
      hide = st.hide ?? (st.only ? null : base.hide) ?? [],
      ghost = st.ghost ?? base.ghost ?? [],
      only = st.only ?? base.only,
      focus = st.focus ? [].concat(st.focus) : [],
      out = n => (st.exact ? !only.includes(n) : !has(only, n));
    for (const k in M.packs || {})
      if (!m.packs.has(k) && M.packs[k].parts.some(n => has(st.show, n) || has(st.only, n) || has(focus, n) || st.piece?.part === n))
        this.pack(k).catch(() => {});
    for (const p of m.parts.values()) {
      const f = has(focus, p.name);
      let mode = 'solid';
      if (
        (half && p.name.endsWith(half)) ||
        has(hide, p.name) ||
        (only && out(p.name) && !has(ghost, p.name)) ||
        ((p.pack || M.extra?.includes(p.name)) &&
          !(p.pack === 'bones' && (has(st.only, 'muscles') || has(focus, 'muscles'))) &&
          !p.name.includes('__') &&
          !has(st.show, p.name) &&
          !has(st.only, p.name)) || // only when asked for
        (p.name.endsWith('__w') && !st.wall && !has(st.show, 'ribs')) || // vessels of the chest wall belong to the ribs
        M.proto?.includes(p.name)
      )
        mode = 'hidden';
      else if (has(ghost, p.name)) mode = 'ghost';
      if (f && mode !== 'solid' && !(half && p.name.endsWith(half))) mode = f && has(ghost, p.name) && st.keepGhost ? 'ghost' : 'solid';
      if (M.proto?.includes(p.name)) mode = 'hidden';
      p.mode = mode;
      p.mesh.visible = mode !== 'hidden';
      if (mode === 'ghost') {
        if (!p.ghost) {
          p.ghost = ghostMat(M.ghostColor?.[p.name] || M.ghostTint || 0x9fe9e2, p.pieces);
          p.ghost.userData.u.uKind.value = p.kind;
        }
        p.ghost.userData.u.uC.value.set(st.tint?.[p.name] || M.ghostColor?.[p.name] || M.ghostTint || 0x9fe9e2);
        p.mesh.material = p.ghost;
        p.mesh.renderOrder = 6;
      } else {
        p.mesh.material = p.solid;
        p.mesh.renderOrder = p.glass ? 5 : 0;
      }
      p.tHi = f ? 1 : 0;
      p.tDim = focus.length && !f && st.dim !== false ? 1 : 0;
      const tint = st.tint?.[p.name];
      if (p.solid.userData.u.uTintA) {
        p.solid.userData.u.uTintA.value = tint ? 0.8 : 0;
        if (tint) p.solid.userData.u.uTint.value.set(tint);
      }
      if (p.names) this.pieces(p, st);
    }
    /* fine vessels lie on the surface of something: when that is glass or gone they would hang in the air */
    for (const n in M.rides || {})
      for (const p of m.parts.values())
        if (
          p.mode === 'solid' &&
          stem(p.name) === n &&
          !has(focus, p.name) &&
          !has(st.only, p.name) &&
          [...m.parts.values()].some(q => has(M.rides[n], q.name) && q.mode !== 'solid' && !(half && q.name.endsWith(half)))
        ) {
          p.mode = 'hidden';
          p.mesh.visible = false;
        }
    this.live = { ...(M.live || {}), ...(st.live || {}) };
    this.beat.bpm = this.live.beat || 0;
    this.breath.rpm = this.live.breathe || 0;
    this.behaviour?.state?.(this.live, st);
    if (!st.still && (st.view || st.focus || st.piece || jump))
      this.look(st.view || (jump ? 'home' : null), focus, st.zoom, jump, st.piece && this.piece(st.piece.part, st.piece.i));
    if (st.auto !== undefined) this.auto = st.auto;
    this.setTags(st.labels || []);
    this.dirty = true;
    this.kick();
  }
  /* the numbered pieces of a part: 0 shown, 1 taken away, 2 chosen */
  pieces(p, st) {
    const n = p.names.length,
      on = new Uint8Array(n),
      off = st.off?.[p.name],
      pick = st.piece?.part === p.name ? [].concat(st.piece.i) : [],
      bare = st.side && st.bare?.includes(p.name),
      other = st.side && (bare || has(['muscles', 'muscles_deep'], p.name)) ? ((st.side === 'l') !== !!bare ? /\bright\b/i : /\bleft\b/i) : null;
    let any = false;
    for (let i = 0; i < n; i++) {
      if (off?.includes(i) || (other && other.test(p.names[i])) || (st.solo && p.names && st.piece?.part === p.name && !pick.includes(i))) on[i] = 1;
      if (pick.includes(i)) on[i] = 2;
      any ||= on[i] > 0;
    }
    const u = p.pieces;
    if (any) {
      if (!u.uSubT.value) {
        const t = (u.uSubT.value = new THREE.DataTexture(new Uint8Array(n * 4), n, 1));
        t.minFilter = t.magFilter = THREE.NearestFilter;
      }
      const t = u.uSubT.value;
      for (let i = 0; i < n; i++) t.image.data[i * 4] = on[i];
      t.needsUpdate = true;
    }
    u.uSubN.value = any ? n : 0;
  }
  /* where a piece is, and how big: also gives a point on it for its label */
  piece(name, i) {
    const p = this.model?.parts.get(name);
    if (!p?.names) return null;
    const want = [].concat(i),
      key = want.join(),
      memo = (p.where ||= new Map());
    if (!memo.has(key)) {
      const s = p.mesh.geometry.attributes._sub.array,
        a = p.mesh.geometry.attributes.position.array,
        box = new THREE.Box3(),
        v = new THREE.Vector3(),
        c = new THREE.Vector3(),
        at = new THREE.Vector3();
      for (let k = 0; k < s.length; k++) if (want.includes(s[k])) box.expandByPoint(v.fromArray(a, k * 3));
      if (box.isEmpty()) return null;
      box.getCenter(c);
      let d = 1e9;
      for (let k = 0; k < s.length; k++)
        if (want.includes(s[k])) {
          const q = v.fromArray(a, k * 3).distanceToSquared(c) - (v.z - c.z) * 0.002;
          if (q < d) {
            d = q;
            at.copy(v);
          }
        }
      memo.set(key, { box, c, r: box.getSize(new THREE.Vector3()).length() / 2, at });
    }
    return memo.get(key);
  }
  /* turn the model until a part, or a piece of it, faces the viewer: a hint without lighting anything up */
  face({ part, like }) {
    const b = new THREE.Box3(),
      c = new THREE.Vector3(),
      list = [...(this.model?.parts.values() || [])].filter(p => p.mode === 'solid' && has([part], p.name));
    for (const p of list) {
      if (!like || !p.names) b.union(p.mesh.geometry.boundingBox);
      else {
        const i = p.names.findIndex(n => like.some(w => n.toLowerCase().includes(w))),
          q = i >= 0 && this.piece(p.name, i);
        if (q) b.union(q.box);
      }
    }
    if (b.isEmpty()) return;
    b.getCenter(c);
    const d = c.clone().sub(V(...(this.model.M.center || [0, 0, 0]))),
      now = this.cam.position.clone().sub(this.ctl.target),
      flat = new THREE.Vector3(d.x, 0, d.z);
    if (flat.length() * this.unit < 0.05) flat.set(0, 0, 1);
    flat.normalize().multiplyScalar(Math.hypot(now.x, now.z) || 1);
    const to = this.ctl.target.clone().add(new THREE.Vector3(flat.x, now.y, flat.z));
    this.fly = { a: this.cam.position.clone(), b: to, ta: this.ctl.target.clone(), tb: this.ctl.target.clone(), t: 0, d: 1.2 };
    this.kick();
  }
  /* a loose copy of a part, or of some of its numbered pieces, for the games. userData: its middle and its radius */
  copy(name, only) {
    const p = this.model?.parts.get(name);
    if (!p) return null;
    const g = p.mesh.geometry,
      geo = new THREE.BufferGeometry(),
      full = p.full.array,
      box = new THREE.Box3(),
      v = new THREE.Vector3();
    for (const k of ['position', 'normal', 'color', '_uv']) if (g.attributes[k]) geo.setAttribute(k, g.attributes[k]);
    let index = full;
    if (only) {
      const s = g.attributes._sub.array,
        keep = new Set(only);
      index = [];
      for (let i = 0; i < full.length; i += 3) if (keep.has(s[full[i]])) index.push(full[i], full[i + 1], full[i + 2]);
      geo.setIndex(index);
    } else geo.setIndex(p.full);
    for (let i = 0; i < index.length; i++) box.expandByPoint(v.fromBufferAttribute(g.attributes.position, index[i]));
    const m = new THREE.Mesh(geo, p.plain());
    m.frustumCulled = false;
    m.userData = { box, own: !!only };
    return m;
  }
  /* put a loose copy away: it shares its points with the body, so only what is its own may go */
  drop(m) {
    const g = m.geometry;
    m.removeFromParent();
    for (const k in g.attributes) g.deleteAttribute(k);
    if (!m.userData.own) g.setIndex(null);
    g.dispose();
    m.material.dispose();
  }
  setLive(l) {
    const m = this.model;
    if (!m) return;
    this.live = { ...(m.M.live || {}), ...l };
    this.beat.bpm = this.live.beat || 0;
    this.breath.rpm = this.live.breathe || 0;
    this.behaviour?.state?.(this.live, {});
    this.kick();
  }
  look(view, focus = [], zoom = 1, jump = false, piece = null) {
    const M = this.model.M,
      asp = this.cam.aspect || 1,
      raw = typeof view === 'string' ? M.views?.[view] || VIEWS[view] : view,
      vw = Array.isArray(raw) ? { dir: raw } : raw,
      tgt = new THREE.Vector3();
    const fit = Math.max(M.fh || 1, (M.fw || 1) / asp) * 1.04,
      near = Math.max(1, 0.92 / asp);
    let dist = 4.4 * fit;
    const dir = vw?.dir ? V(...vw.dir).normalize() : this.cam.position.clone().sub(this.ctl.target).normalize();
    const fs = focus.map(f => [...this.model.parts.values()].filter(p => !p.name.includes('__') && has([f], p.name))).flat();
    if (vw?.at) {
      tgt.copy(
        V(...vw.at)
          .multiplyScalar(this.unit)
          .add(this.root.position),
      );
    }
    if (piece) {
      tgt.copy(piece.c).multiplyScalar(this.unit).add(this.root.position);
      dist = Math.min(dist, Math.max(this.shown?.near || 0.42, piece.r * this.unit * 4.4) * near);
    } else if (vw?.dist) dist = vw.dist * near;
    else if (fs.length && !M.proto) {
      const b = new THREE.Box3();
      fs.forEach(p => b.union(p.mesh.geometry.boundingBox));
      const c = b.getCenter(new THREE.Vector3()),
        r = (b.getSize(new THREE.Vector3()).length() / 2) * this.unit;
      c.multiplyScalar(this.unit).add(this.root.position);
      tgt.lerp(c, 0.66);
      dist = Math.min(dist, Math.max(M.near || 1.5, r * 4.1) * near);
    }
    dist /= zoom || 1;
    const to = tgt.clone().addScaledVector(dir, dist);
    if (jump || reduced()) {
      this.cam.position.copy(to);
      this.ctl.target.copy(tgt);
      this.fly = null;
    } else
      this.fly = {
        a: this.cam.position.clone(),
        b: to,
        ta: this.ctl.target.clone(),
        tb: tgt,
        t: 0,
        d: Math.min(1.7, 0.7 + this.cam.position.distanceTo(to) * 0.16),
      };
  }
  camState() {
    const p = this.cam.position,
      t = this.ctl.target;
    return [p.x, p.y, p.z, t.x, t.y, t.z].map(v => +v.toFixed(3));
  }
  setCam(a, soft = true) {
    if (!a) return;
    const b = new THREE.Vector3(a[0], a[1], a[2]),
      tb = new THREE.Vector3(a[3], a[4], a[5]);
    if (soft) this.follow = { b, tb };
    else {
      this.cam.position.copy(b);
      this.ctl.target.copy(tb);
    }
    this.fly = null;
    this.kick();
  }
  /* ---------- labels ---------- */
  setTags(names) {
    this.lay?.replaceChildren();
    this.svg?.replaceChildren();
    this.tags = [];
    if (!this.model) return;
    for (const raw of names) {
      const [n, txt, at] = Array.isArray(raw) ? raw : [raw];
      const ps = at ? [] : [...this.model.parts.values()].filter(p => has([n], p.name)),
        sp = this.model.M.spots?.[n];
      if (!ps.length && !sp && !at) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tag';
      b.textContent = txt || partName(n, this.model.name);
      b.onclick = () => this.listeners.pick?.(n, { name: n, label: true });
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'path'),
        d = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      d.setAttribute('r', 3);
      this.svg.append(l, d);
      this.lay.append(b);
      this.tags.push({ n, ps, sp: at || (sp && V(...sp)), b, l, d, a: null });
    }
    this.tagT = 0;
    this.dirty = true;
  }
  /* how much of the model lies under a rectangle of the screen: 0 is empty background, lit parts count most */
  cover({ W, H, B, ps }) {
    const S = new Float32Array((W + 1) * (H + 1)),
      sx = W / this.w,
      sy = H / this.h,
      cl = (v, m) => Math.max(0, Math.min(m, Math.round(v)));
    for (let y = 0; y < H; y++) {
      let row = 0;
      for (let x = 0; x < W; x++) {
        const p = ps[B[((H - 1 - y) * W + x) * 4] - 1];
        if (p) row += p.tHi ? 4 : p.tDim ? 0.5 : 1;
        S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + row;
      }
    }
    return (x, y, w, h) => {
      const a = cl(x * sx, W),
        b = cl((x + w) * sx, W),
        c = cl(y * sy, H) * (W + 1),
        d = cl((y + h) * sy, H) * (W + 1);
      return (S[d + b] - S[c + b] - S[d + a] + S[c + a]) / Math.max(1, w * sx * h * sy);
    };
  }
  /* a column of labels: each close to its part, none on top of another, and off the model where there is room */
  stack(col, x, top, bot) {
    col.sort((a, b) => a.y - b.y);
    const STEP = 6,
      n = Math.max(1, Math.floor((bot - top) / STEP) + 1),
      best = [],
      from = [];
    let need = col.reduce((s, t) => s + t.hb + 5, -5);
    const squeeze = need > bot - top; // more labels than room: just pile them up evenly
    if (squeeze) {
      let y = top;
      const gap = (bot - top - need) / Math.max(1, col.length - 1);
      for (const t of col) {
        t.ly = y;
        y += t.hb + 5 + gap;
      }
      return;
    }
    col.forEach((t, i) => {
      best[i] = new Float32Array(n).fill(1e9);
      from[i] = new Int16Array(n).fill(-1);
      need -= t.hb + 5;
      const lx = x(t);
      let run = i ? 1e9 : 0,
        ri = -1,
        j = 0;
      for (let k = 0; k < n; k++) {
        const y = top + k * STEP;
        if (y + t.hb + (i < col.length - 1 ? need + 5 : 0) > bot + 0.5) break;
        if (i)
          for (; j < n && top + j * STEP + col[i - 1].hb + 5 <= y; j++)
            if (best[i - 1][j] < run) {
              run = best[i - 1][j];
              ri = j;
            }
        if (run >= 1e9) continue;
        let c = Math.abs(y + t.hb / 2 - t.y) + 150 * this.under(lx, y, t.wb, t.hb);
        if (t.ly !== undefined) c += 0.12 * Math.abs(y - t.ly);
        for (const o of this.tags) if (o.a && o.x > lx - 6 && o.x < lx + t.wb + 6 && o.y > y - 5 && o.y < y + t.hb + 5) c += 45;
        best[i][k] = run + c;
        from[i][k] = ri;
      }
    });
    let k = -1;
    for (let i = col.length - 1; i >= 0; i--) {
      if (k < 0) k = best[i].indexOf(Math.min(...best[i]));
      col[i].ly = top + k * STEP;
      k = from[i][k];
    }
  }
  placeTags(now) {
    if (!this.tags.length || !this.w) return;
    const w = this.w,
      h = this.h,
      v = new THREE.Vector3(),
      moving = this.fly || this.follow,
      mg = w < 520 ? 8 : 14,
      cs = this.camState().join(),
      fresh = !this.tagT || (now - this.tagT > (moving ? 380 : 520) && cs !== this.tagC);
    if (fresh) {
      this.tagT = now;
      this.tagC = moving ? '' : cs;
      const id = this.idPass(),
        need = this.tags.filter(t => !t.sp);
      if (need.length) this.anchor(need, id);
      this.under = this.cover(id);
    }
    const L = [],
      R = [];
    for (const t of this.tags) {
      if (t.sp) t.a = this.behaviour?.at?.(t.n) || t.sp;
      if (!t.a) {
        t.b.style.opacity = 0;
        continue;
      }
      v.copy(t.a).multiplyScalar(this.unit).add(this.root.position).project(this.cam);
      t.x = ((v.x + 1) / 2) * w;
      t.y = ((1 - v.y) / 2) * h;
      t.off = t.gone || v.z > 1 || t.x < -40 || t.x > w + 40 || t.y < -40 || t.y > h + 40;
      if (!t.wb) {
        t.wb = t.b.offsetWidth;
        t.hb = t.b.offsetHeight;
      }
      if (fresh || !t.side) (t.x < w * (0.5 + (this.px || 0)) ? L : R).push(t);
      else (t.side > 0 ? R : L).push(t);
    }
    if (fresh) {
      if (L.length > R.length + 2) {
        L.sort((a, b) => b.x - a.x);
        while (L.length > R.length + 1) R.push(L.shift());
      } else if (R.length > L.length + 2) {
        R.sort((a, b) => a.x - b.x);
        while (R.length > L.length + 1) L.push(R.shift());
      }
      for (const t of L) t.side = -1;
      for (const t of R) t.side = 1;
    }
    const top = this.opt?.tagTop ?? 10,
      bot = h - (this.opt?.tagBottom ?? 10);
    for (const [side, col] of [
      [0, L],
      [1, R],
    ]) {
      const at = t => (side ? w - Math.max(mg, this.opt?.tagRight || 0) - t.wb : mg);
      if (fresh && col.length) this.stack(col, at, top, bot);
      for (const t of col) {
        const x = at(t);
        t.sx = t.sx === undefined ? x : t.sx + (x - t.sx) * 0.25;
        t.sy = t.sy === undefined ? t.ly : t.sy + (t.ly - t.sy) * 0.25;
        t.b.style.transform = `translate(${t.sx.toFixed(1)}px,${t.sy.toFixed(1)}px)`;
        t.b.style.opacity = t.off ? 0.25 : 1;
        const ex = side ? t.sx - 3 : t.sx + t.wb + 3,
          ey = t.sy + t.hb / 2,
          kx = ex + (side ? -10 : 10),
          under = t.x > t.sx + 5 && t.x < t.sx + t.wb - 5; // the part is above or below its own label
        t.l.setAttribute(
          'd',
          (under
            ? `M${t.x.toFixed(1)} ${(t.y > ey ? t.sy + t.hb : t.sy).toFixed(1)}`
            : `M${ex.toFixed(1)} ${ey.toFixed(1)}` + ((side ? t.x < kx : t.x > kx) ? `L${kx.toFixed(1)} ${ey.toFixed(1)}` : '')) +
            `L${t.x.toFixed(1)} ${t.y.toFixed(1)}`,
        );
        t.d.setAttribute('cx', t.x.toFixed(1));
        t.d.setAttribute('cy', t.y.toFixed(1));
      }
    }
  }
  project(p) {
    const v = V(...p)
      .multiplyScalar(this.unit)
      .add(this.root.position)
      .project(this.cam);
    return [((v.x + 1) / 2) * this.w, ((1 - v.y) / 2) * this.h, v.z];
  }
  /* ---------- time ---------- */
  kick() {
    if (!this.raf && this.ok && this.host && this.seen && !document.hidden) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(n => this.frame(n));
    }
  }
  frame(now) {
    this.raf = 0;
    if (!this.host || !this.seen || document.hidden || this.lost) return;
    if (this.hold || this.veiled) {
      this.last = now; // veiled: a picture from the call lies over the model
      this.raf = requestAnimationFrame(n => this.frame(n));
      return;
    }
    if (this.calm && now - this.last < 30) {
      this.raf = requestAnimationFrame(n => this.frame(n)); // in a call the phone has other work too: 30 pictures a second are enough
      return;
    }
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    this.t += dt;
    U.uT.value = this.t;
    if (this.beat.bpm) {
      const f = this.beat.bpm / 60,
        p0 = this.beat.ph;
      this.beat.ph += dt * f;
      if (Math.floor(this.beat.ph) !== Math.floor(p0)) for (const fn of this.listeners.beat) fn(1);
      const ph = this.beat.ph % 1,
        sys = Math.min(0.55, 0.3 + this.beat.bpm / 900);
      this.phase = ph;
      this.sys = sys;
      const g = (a, b, x) => {
        const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
      };
      if (p0 % 1 < sys * 0.95 + 0.16 && ph >= sys * 0.95 + 0.16) for (const fn of this.listeners.beat) fn(2);
      U.uAtr.value = g(0, 0.07, ph) * (1 - g(0.11, 0.19, ph));
      U.uVen.value = g(0.16, 0.16 + sys * 0.42, ph) * (1 - g(0.16 + sys * 0.82, 0.16 + sys * 1.28, ph));
    } else {
      U.uAtr.value *= 0.9;
      U.uVen.value *= 0.9;
    }
    if (this.breath.rpm) {
      this.breath.ph += (dt * this.breath.rpm) / 60;
      const p = this.breath.ph % 1,
        i = 0.42,
        d = this.live.depth || 1;
      U.uBr.value = (p < i ? 0.5 - 0.5 * Math.cos((Math.PI * p) / i) : (1 + Math.cos(Math.PI * Math.min(1, ((p - i) / (1 - i)) * 1.18))) / 2) * d;
    } else if (this.forceBr != null) U.uBr.value += (this.forceBr - U.uBr.value) * 0.4;
    else U.uBr.value *= 0.95;
    if (this.fly) {
      const f = this.fly;
      f.t = Math.min(1, f.t + dt / f.d);
      const e = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2;
      this.ctl.target.lerpVectors(f.ta, f.tb, e);
      const a = f.a.clone().sub(f.ta),
        b = f.b.clone().sub(f.tb),
        la = a.length(),
        lb = b.length(),
        q = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize()),
        dir = a.normalize().applyQuaternion(new THREE.Quaternion().slerp(q, e));
      this.cam.position.copy(this.ctl.target).addScaledVector(dir, la + (lb - la) * e);
      if (f.t >= 1) this.fly = null;
    } else if (this.follow) {
      const k = 1 - Math.exp(-dt * 9);
      this.cam.position.lerp(this.follow.b, k);
      this.ctl.target.lerp(this.follow.tb, k);
      if (this.cam.position.distanceTo(this.follow.b) < 0.002) this.follow = null;
    }
    if (this.to) {
      const k = 1 - Math.exp(-dt * 6),
        [x, y] = this.to;
      this.px += (x - this.px) * k;
      this.py += (y - this.py) * k;
      if (Math.abs(x - this.px) + Math.abs(y - this.py) < 0.0008) this.pan(x, y);
      else {
        this.applyPan();
        this.cam.updateProjectionMatrix();
      }
    }
    this.ctl.autoRotate = !!this.auto && !reduced() && now - (this.touched || 0) > 5000 && !this.fly;
    this.ctl.autoRotateSpeed = this.auto || 0;
    this.ctl.update(dt);
    if (this.model)
      for (const p of this.model.parts.values()) {
        const k = 1 - Math.exp(-dt * 7);
        p.hi += (p.tHi - p.hi) * k;
        p.dim += (p.tDim - p.dim) * k;
        const u = p.mesh.material.userData.u;
        if (u) {
          u.uHi.value = p.hi;
          if (u.uDim) u.uDim.value = p.dim;
          if (u.uA) u.uA.value = (1 - p.dim * 0.45) * (this.model.M.thin || 1);
        }
      }
    this.behaviour?.update?.(dt, this.t, this);
    this.onFrame?.(dt, this);
    this.detail();
    if (this.paint)
      this.paint(); // a game may draw in its own way
    else this.r.render(this.scene, this.cam);
    if (this.waits) {
      const w = this.waits;
      this.waits = null;
      requestAnimationFrame(() => w.forEach(f => f()));
    }
    this.placeTags(now);
    this.tune(now);
    this.raf = requestAnimationFrame(n => this.frame(n));
  }
  /* seen from far away a part needs fewer triangles; the change happens at a size where the eye cannot tell */
  detail(all) {
    if (!this.model) return;
    const d = this.cam.position.distanceTo(this.ctl.target),
      far = all ?? (this.far ? d > 2.5 : d > 2.9);
    if (all === undefined) this.far = far;
    for (const p of this.model.parts.values()) {
      const g = p.mesh.geometry,
        want = far ? p.light : p.full;
      if (g.index !== want) g.setIndex(want);
    }
  }
  tune(now) {
    this.fc = (this.fc || 0) + 1;
    if (!this.ft) this.ft = now;
    if (now - this.ft > 1600) {
      const fps = (this.fc * 1000) / (now - this.ft);
      this.fps = fps;
      this.fc = 0;
      this.ft = now;
      if (this.lock) return;
      if (fps < 26 && this.dpr > 0.8) {
        this.dpr = Math.max(0.8, this.dpr * 0.82);
        this.size();
      }
    }
  }
}
export const VIEWS = {
  home: [0.14, -1, 0.1],
  front: [0, -1, 0.04],
  left: [1, -0.12, 0.05],
  right: [-1, -0.12, 0.05],
  back: [0, 1, 0.06],
  top: [0.02, -0.25, 1],
  below: [0, -0.35, -1],
  three: [0.62, -0.9, 0.3],
  tilt: [0.3, -1, 0.55],
};
export const stage = new Stage();
export { THREE, U };

// Games borrow the theatre’s WebGL canvas for scenes of their own.
import { stage, THREE, U } from '../stage.js';
import { h, clamp } from '../ui.js';
export { THREE, U, stage };
export function arena(root, { fov = 64, far = 260, bg = 0x1c0505 } = {}) {
  if (!stage.init()) return null;
  stage.host && stage.unmount(stage.host);
  root.prepend(stage.box);
  stage.setTags([]);
  stage.ctl.enabled = false;
  stage.canvas.style.touchAction = 'none';
  stage.box.classList.remove('busy');
  const old = { s: U.uScale.value, k: U.uKey.value.clone() };
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.environment = stage.scene.environment;
  scene.environmentIntensity = 0.55;
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.05, far);
  scene.add(cam);
  let w = 0,
    H = 0;
  let dpr = Math.min(devicePixelRatio || 1, 1.75),
    fc = 0,
    ft = 0;
  const size = () => {
    w = root.clientWidth;
    H = root.clientHeight;
    if (!w || !H) return;
    stage.r.setPixelRatio(dpr);
    stage.r.setSize(w, H, false);
    cam.aspect = w / H;
    cam.fov = w < H ? fov * 1.12 : fov * 0.86;
    cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size);
  ro.observe(root);
  size();
  return {
    scene,
    cam,
    get w() {
      return w;
    },
    get h() {
      return H;
    },
    render(now) {
      stage.r.render(scene, cam);
      fc++;
      if (!ft) ft = now;
      if (now - ft > 1800) {
        const f = (fc * 1000) / (now - ft);
        fc = 0;
        ft = now;
        if (f < 28 && dpr > 0.75) {
          dpr = Math.max(0.75, dpr * 0.8);
          size();
        }
      }
    },
    screen(v) {
      const p = v.clone().project(cam);
      return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * H, p.z];
    },
    dispose() {
      ro.disconnect();
      scene.traverse(o => {
        if (o.geometry && !o.userData.keep) o.geometry.dispose();
      });
      stage.box.remove();
      stage.ctl.enabled = true;
      stage.canvas.style.touchAction = 'pan-y';
      U.uScale.value = old.s;
      U.uKey.value.copy(old.k);
      stage.w = 0;
      stage.dpr = Math.min(devicePixelRatio || 1, 2);
    },
  };
}
export function steer(root) {
  const s = { x: 0, y: 0, dx: 0, dy: 0, on: false },
    keys = new Set();
  let lx, ly;
  const d = e => {
      if (e.target.closest('button,a')) return;
      s.on = true;
      lx = e.clientX;
      ly = e.clientY;
      root.setPointerCapture?.(e.pointerId);
    },
    m = e => {
      if (!s.on) return;
      const k = 2.6 / Math.min(root.clientWidth, 520);
      s.dx += (e.clientX - lx) * k;
      s.dy -= (e.clientY - ly) * k;
      lx = e.clientX;
      ly = e.clientY;
    },
    u = () => {
      s.on = false;
    },
    kd = e => {
      if (/^Arrow|^[wasd]$/i.test(e.key)) {
        keys.add(e.key.toLowerCase());
        if (e.key.startsWith('Arrow')) e.preventDefault();
      }
    },
    ku = e => keys.delete(e.key.toLowerCase());
  root.addEventListener('pointerdown', d);
  root.addEventListener('pointermove', m);
  addEventListener('pointerup', u);
  addEventListener('pointercancel', u);
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);
  s.read = dt => {
    const has = (...k) => k.some(q => keys.has(q));
    if (has('arrowleft', 'a')) s.dx -= dt * 1.7;
    if (has('arrowright', 'd')) s.dx += dt * 1.7;
    if (has('arrowup', 'w')) s.dy += dt * 1.7;
    if (has('arrowdown', 's')) s.dy -= dt * 1.7;
    const r = [s.dx, s.dy];
    s.dx = s.dy = 0;
    return r;
  };
  s.off = () => {
    root.removeEventListener('pointerdown', d);
    root.removeEventListener('pointermove', m);
    removeEventListener('pointerup', u);
    removeEventListener('pointercancel', u);
    removeEventListener('keydown', kd);
    removeEventListener('keyup', ku);
  };
  return s;
}
export function hud(defs) {
  const o = {},
    st = h(
      'div.st',
      Object.entries(defs).map(([k, l]) => h('div', (o[k] = h('b', '0')), h('span', l))),
    );
  st.set = v => {
    for (const k in v) {
      const t = String(v[k]);
      if (o[k].textContent !== t) o[k].textContent = t;
    }
  };
  return st;
}
export function frame(fn) {
  let r = 0,
    l = 0,
    on = true;
  const f = t => {
    if (!on) return;
    r = requestAnimationFrame(f);
    const dt = Math.max(0, Math.min(0.05, (t - l) / 1000 || 0));
    l = t;
    if (!document.hidden) fn(dt, t);
  };
  r = requestAnimationFrame(f);
  return () => {
    on = false;
    cancelAnimationFrame(r);
  };
}
export { clamp };

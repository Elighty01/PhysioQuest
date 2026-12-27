// Games borrow the theatre’s WebGL canvas for scenes of their own.
import { stage, THREE, U } from '../stage.js';
import { state3d } from '../content.js';
import { h, clamp, icon, chip } from '../ui.js';
export { THREE, U, stage };
export function arena(root, { fov = 64, far = 260, bg = 0x1c0505, label = 'The game' } = {}) {
  if (!stage.init()) return null;
  stage.host && stage.unmount(stage.host);
  root.prepend(stage.box);
  stage.setTags([]);
  stage.ctl.enabled = false;
  stage.canvas.style.touchAction = 'none';
  stage.canvas.setAttribute('aria-label', label);
  stage.box.classList.remove('busy');
  const old = { k: U.uKey.value.clone() };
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
/* one line after every move: right or wrong, and why */
export function teller(root, css) {
  const e = h('div.verdict', { 'aria-live': 'polite', hidden: true, style: css });
  root.append(e);
  return {
    el: e,
    say(kind, head, text) {
      e.hidden = false;
      e.className = 'verdict ' + kind;
      e.replaceChildren(icon({ ok: 'check', no: 'close' }[kind] || 'bulb', 26), h('span', h('b', head), text ? h('span', text) : ''));
      e.animate?.(
        [
          { transform: 'translateY(12px)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        180,
      );
      root.style.setProperty('--say', e.offsetHeight + 'px'); // so that other things can make room
    },
    hide() {
      e.hidden = true;
      root.style.setProperty('--say', '0px');
    },
  };
}
/* points that rise from where they were won */
export function pop(layer, x, y, text, color = '#8fe3a8') {
  const e = h('div.pop', { style: { left: x + 'px', top: y + 'px', color } }, text);
  layer.append(e);
  const a = e.animate?.(
    [
      { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
      { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%,-190%)', opacity: 0 },
    ],
    { duration: 1100, easing: 'ease-out' },
  );
  if (a) a.onfinish = () => e.remove();
  else setTimeout(() => e.remove(), 1000);
}
/* the 3D model inside a game, or its picture where there is no 3D. Views are written as in the lessons */
const FLAT = { skinblock: 'skin', body: 'organs' };
export function theatre(host, opt = {}) {
  const still = h('img.under', { alt: '' }),
    art = h('img.art', { alt: '' }),
    load = h('div.load', h('i')),
    ok = stage.mount(host, { zoom: false, tagTop: 90, ...opt });
  host.append(still, art, load);
  load.style.opacity = art.style.opacity = 0;
  let tok = 0,
    shut = false;
  return {
    ok,
    async show(v, more = {}) {
      if (shut) return false; // the game has been left: the model belongs to another page now
      const my = ++tok;
      art.style.opacity = v.art ? 1 : 0;
      if (v.art) {
        art.src = `art/${v.art}.webp`;
        if (ok) stage.box.style.opacity = 0.12;
        return true;
      }
      if (ok) stage.box.style.opacity = 1;
      const fresh = stage.model?.name !== v.model || !ok;
      if (fresh) {
        still.src = `plates/${FLAT[v.model] || v.model}.webp`;
        still.style.opacity = ok ? 0.4 : 1;
      }
      if (!ok) return true;
      if (fresh) load.style.opacity = 1;
      const r = await stage.show(v.model, { auto: 0, ...state3d(v), ...more }, p => (load.firstChild.style.width = p * 100 + '%')).catch(() => null);
      if (my !== tok) return false;
      load.style.opacity = 0;
      if (r) still.style.opacity = 0;
      return !!r;
    },
    ahead: m => ok && m && stage.load(m).catch(() => {}),
    off() {
      tok++;
      shut = true;
      if (ok) stage.box.style.opacity = 1;
      stage.unmount(host);
      [still, art, load].forEach(e => e.remove());
    },
  };
}
/* pictures for the 2D games */
export function pictures(names) {
  const o = {};
  for (const n of names) {
    o[n] = new Image();
    o[n].src = `art/${n}.webp`;
  }
  return o;
}
export const ready = i => i.complete && i.naturalWidth > 0;
/* a drawing area in the middle of the screen: whole width on a phone, never wider than max */
export function board2d(root, max = 640) {
  const c = h('canvas.c2'),
    g = c.getContext('2d'),
    b = {
      c,
      g,
      w: 0,
      h: 0,
      d: 1,
      off() {
        ro.disconnect();
        c.remove();
      },
    },
    size = () => {
      b.w = Math.min(root.clientWidth, max);
      b.h = root.clientHeight;
      b.d = Math.min(2, devicePixelRatio || 1);
      c.width = Math.round(b.w * b.d);
      c.height = Math.round(b.h * b.d);
      c.style.width = b.w + 'px';
      g.imageSmoothingQuality = 'high';
      b.onsize?.();
    },
    ro = new ResizeObserver(size),
    o = document.createElement('canvas');
  let was = '';
  /* what does not move is painted once and then only copied; full: all pictures have arrived */
  b.still = (paint, full, more = '') => {
    const k = `${c.width}x${c.height} ${more}`;
    if (k !== was) {
      o.width = c.width;
      o.height = c.height;
      const q = o.getContext('2d');
      q.setTransform(b.d, 0, 0, b.d, 0, 0);
      q.imageSmoothingQuality = 'high';
      paint(q);
      if (full) was = k;
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(o, 0, 0);
    g.restore();
  };
  root.prepend(c);
  ro.observe(root);
  size();
  return b;
}
/* a row of choices on the first screen of a game */
export function choices(label, list, get, set) {
  const row = h('div.scroll.mid', { role: 'group', 'aria-label': label }),
    paint = () => row.replaceChildren(...list.map(([k, n]) => chip(n, get() === k, () => (set(k), paint()))));
  paint();
  return h('div.choices', h('p', label), row);
}
export { clamp };

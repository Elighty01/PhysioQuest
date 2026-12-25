import { h, rng, shuffle, clamp } from '../ui.js';
import { stage } from '../stage.js';
import { hud, frame } from './kit.js';
import { partName, partInfo } from '../models.js';
import * as snd from '../sound.js';
const SETS = [
  [
    'body',
    { only: null },
    [
      'heart',
      'liver',
      'stomach',
      'spleen',
      'bladder',
      'thyroid',
      'large_intestine',
      'small_intestine',
      'lung_l',
      'lung_r',
      'brain',
      'airways',
      'pelvis',
    ],
    { ghost: ['skin'], hide: ['muscles', 'nerves'] },
  ],
  [
    'heart-open',
    {},
    ['left_ventricle', 'right_ventricle', 'left_atrium', 'right_atrium', 'septum', 'mitral_valve', 'tricuspid_valve', 'papillary_muscles'],
  ],
  [
    'brain',
    {},
    ['cerebellum', 'occipital_lobe', 'temporal_lobe', 'frontal_lobe', 'motor_cortex', 'sensory_cortex', 'parietal_lobe'],
    { hide: ['white_matter'] },
  ],
  ['kidney', {}, ['cortex', 'pyramids', 'ureter', 'renal_artery', 'renal_vein', 'renal_pelvis'], { live: { flow: 0 } }],
  ['nephron', {}, ['glomerulus', 'pct', 'loop_desc', 'loop_asc', 'dct', 'collecting_duct', 'afferent']],
  ['gut', {}, ['liver', 'jejunum', 'colon', 'oesophagus', 'rectum', 'ileum']],
  ['ear', {}, ['cochlea', 'stapes', 'semicircular_canals', 'eardrum', 'malleus', 'auditory_nerve', 'eustachian_tube'], { live: { sound: 0 } }],
  ['heart', {}, ['aorta', 'pulmonary_artery', 'svc', 'coronary_arteries', 'left_ventricle', 'right_atrium', 'cardiac_veins']],
  ['synapse', {}, ['vesicles', 'receptors', 'mitochondrion', 'postsynaptic', 'terminal'], { live: { release: 0 } }],
  ['cell', {}, ['nucleus', 'mitochondria', 'golgi', 'rough_er', 'nucleolus', 'lysosomes'], { live: { secrete: 0 } }],
];
export function start(ctx) {
  const R = rng('hunt' + ctx.seed),
    sets = [SETS[0], ...shuffle(SETS.slice(1), R).slice(0, 3)],
    Q = sets.flatMap(s =>
      shuffle(s[2], R)
        .slice(0, 3)
        .map(p => ({ m: s[0], p, st: s[3] || {} })),
    ),
    H = hud({ sc: 'points', n: 'target', t: 'seconds' });
  ctx.hud.prepend(H);
  const ask = h('div', {
      'aria-live': 'assertive',
      style: {
        position: 'absolute',
        left: '14px',
        right: '14px',
        bottom: 'calc(18px + var(--sb))',
        background: 'var(--bone)',
        color: '#052f2f',
        'border-radius': '18px',
        padding: '15px 18px',
        'z-index': 5,
        display: 'grid',
        gap: '3px',
        'max-width': '560px',
        margin: '0 auto',
      },
    }),
    a = h('b.num', { style: { 'font-size': '27px' } }),
    sub = h('span', { style: { 'font-size': '16px' } });
  ask.append(a, sub);
  ctx.root.append(ask);
  if (!stage.mount(ctx.root, { tagTop: 90, tagBottom: 130, onPick: tap })) return ctx.no3d();
  stage.noTap = false;
  stage.pan(0, -0.02);
  let i = -1,
    t = 0,
    tries = 0,
    score = 0,
    ok = false,
    over = false,
    found = 0,
    lim = 20;
  const next = async () => {
    i++;
    if (i >= Q.length) {
      over = true;
      ctx.finish({
        score: Math.round(score),
        lines: [
          `${found} of ${Q.length} found`,
          found === Q.length ? 'You could find your way round any theatre.' : 'Missed ones are lit up on the model in the lessons.',
        ],
      });
      return;
    }
    const q = Q[i];
    ok = false;
    tries = 0;
    a.textContent = 'Loading…';
    sub.textContent = '';
    await stage.show(q.m, { ...q.st, view: 'home', labels: [], focus: [] }).catch(() => {});
    if (over) return;
    a.textContent = `Tap: ${partName(q.p, q.m)}`;
    sub.textContent = 'Drag to turn the model.';
    t = 0;
    ok = true;
  };
  function tap(n) {
    if (!ok || over || !ctx.go() || !n) return;
    const q = Q[i],
      b = n.replace(/_[lr]$/, '');
    if (n === q.p || b === q.p) {
      ok = false;
      found++;
      const p = Math.round(clamp(100 - t * 4, 20, 100) * (tries ? 0.6 : 1));
      score += p;
      snd.good();
      stage.set({ ...q.st, focus: [n], labels: [n] });
      a.textContent = `+${p}  ${partName(q.p, q.m)}`;
      sub.textContent = partInfo(q.p, q.m)?.[1] || '';
      setTimeout(next, 1700);
    } else {
      tries++;
      snd.bad();
      score = Math.max(0, score - 8);
      sub.textContent = `That is the ${partName(n, q.m).toLowerCase()}.`;
    }
  }
  const stop = frame(dt => {
    if (over) return;
    if (ctx.go() && ok) {
      t += dt;
      if (t > lim) {
        ok = false;
        snd.bad();
        const q = Q[i];
        stage.set({ ...q.st, focus: [q.p], labels: [q.p] });
        a.textContent = `Here: ${partName(q.p, q.m)}`;
        sub.textContent = partInfo(q.p, q.m)?.[1] || '';
        setTimeout(next, 2300);
      }
    }
    H.set({ sc: Math.round(score), n: `${Math.min(i + 1, Q.length)}/${Q.length}`, t: Math.max(0, Math.ceil(lim - t)) });
    ctx.tick(Math.round(score), { p: i });
  });
  next();
  return () => {
    over = true;
    stop();
    ask.remove();
    H.remove();
    stage.pan(0, 0);
    stage.unmount(ctx.root);
  };
}

import { h, rng, shuffle, clamp } from '../ui.js';
import { stage } from '../stage.js';
import { hud, frame, choices } from './kit.js';
import { BONES, LAYERS, atlas } from '../explorer.js';
import { partName, partInfo } from '../models.js';
import * as snd from '../sound.js';
/* what to look for */
let mode = 'mix';
export const setup = () =>
  choices(
    'Where do you want to hunt?',
    [
      ['mix', 'Everywhere'],
      ['organs', 'Organs'],
      ['bones', 'Bones'],
      ['muscles', 'Muscles'],
      ['inside', 'Inside organs'],
    ],
    () => mode,
    m => (mode = m),
  );
export const opt = () => mode;
export const MOD = {
  body: 'whole',
  'heart-open': 'heart',
  heart: 'heart',
  brain: 'brain',
  kidney: 'kidney',
  nephron: 'kidney',
  gut: 'gut',
  villus: 'gut',
  ear: 'senses',
  eye: 'senses',
  synapse: 'nerve',
  neuron: 'nerve',
  cell: 'cells',
  alveolus: 'lungs',
  muscle: 'muscle',
  vessel: 'vessels',
  repro: 'life',
  skinblock: 'senses',
  pituitary: 'hormones',
};
/* pieces of the body, by the words in their names: [what to ask for, part, words] */
const bone = (ask, part, ...like) => ({ ask, part, like }),
  meat = (ask, ...like) => ({ ask, part: 'muscles', like });
export const ATLAS = [
  [
    'body',
    {},
    [
      bone('Thigh bone (femur)', 'leg_bones', 'femur'),
      bone('Kneecap (patella)', 'leg_bones', 'patella'),
      bone('Shin bone (tibia)', 'leg_bones', 'tibia'),
      bone('Heel bone (calcaneus)', 'leg_bones', 'calcaneus'),
      bone('Collarbone (clavicle)', 'arm_bones', 'clavicle'),
      bone('Upper arm bone (humerus)', 'arm_bones', 'humerus'),
      bone('Shoulder blade (scapula)', 'arm_bones', 'scapula'),
      bone('Radius', 'arm_bones', 'radius'),
      bone('Ulna', 'arm_bones', 'ulna'),
      bone('Lower jaw (mandible)', 'skull', 'mandible'),
      bone('Breastbone (body of sternum)', 'ribs', 'body of sternum'),
      bone('A lumbar vertebra', 'spine', 'lumbar vertebra'),
    ],
    { show: BONES, only: [...BONES, 'pelvis'], ghost: ['skin'] },
    'bones',
  ],
  [
    'body',
    {},
    [
      meat('Deltoid', 'deltoid'),
      meat('Pectoralis major', 'pectoralis major'),
      meat('Biceps brachii', 'biceps brachii'),
      meat('Triceps brachii', 'triceps brachii'),
      meat('Trapezius', 'trapezius'),
      meat('Latissimus dorsi', 'latissimus dorsi'),
      meat('External oblique', 'external oblique'),
      meat('Gluteus maximus', 'gluteus maximus'),
      meat('Sartorius', 'sartorius'),
      meat('Rectus femoris', 'rectus femoris'),
      meat('Gastrocnemius', 'gastrocnemius'),
      meat('Tibialis anterior', 'tibialis anterior'),
      meat('Masseter', 'masseter'),
      meat('Sternocleidomastoid', 'sternocleidomastoid'),
    ],
    { show: [...BONES, 'muscles'], only: [...BONES, 'pelvis', 'muscles', 'eyes'], ghost: [] },
    'muscles',
  ],
];
export const SETS = [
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
    LAYERS.Organs,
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
  ['nephron', {}, ['glomerulus', 'pct', 'loop_desc', 'loop_asc', 'dct', 'collecting_duct', 'afferent', 'efferent', 'podocytes', 'bowman']],
  ['gut', {}, ['liver', 'jejunum', 'colon', 'oesophagus', 'rectum', 'ileum']],
  [
    'ear',
    {},
    ['cochlea', 'incus', 'malleus', 'semicircular_canals', 'vestibule', 'eardrum', 'auditory_nerve', 'eustachian_tube'],
    { live: { sound: 0 } },
  ],
  ['heart', {}, ['aorta', 'pulmonary_artery', 'svc', 'coronary_arteries', 'left_ventricle', 'right_atrium', 'cardiac_veins']],
  [
    'synapse',
    {},
    ['vesicles', 'receptors', 'mitochondrion', 'postsynaptic', 'terminal', 'calcium_channels', 'clathrin', 'spine_apparatus', 'glia'],
    { live: { release: 0 } },
  ],
  ['cell', {}, ['nucleus', 'mitochondria', 'golgi', 'rough_er', 'smooth_er', 'nucleolus', 'lysosomes', 'centrioles'], { live: { secrete: 0 } }],
  ['neuron', {}, ['soma', 'myelin', 'axon', 'terminals', 'inputs'], { live: { spark: 0 } }],
  ['alveolus', {}, ['bronchiole', 'airway_muscle', 'capillaries_oxygenated', 'capillaries_deoxygenated'], { live: { gas: 0 } }],
  ['muscle', {}, ['tendon', 'epimysium', 'fibres', 'myofibrils', 'nerve', 'vein']],
  ['eye', {}, ['lens', 'iris', 'retina', 'sclera', 'optic_nerve', 'eye_muscles'], { live: { light: 0 } }],
  ['vessel', {}, ['adventitia', 'media', 'elastic', 'intima', 'nerve_net'], { live: { flow: 0 } }],
  ['repro', {}, ['uterus', 'endometrium', 'cervix', 'ovary_l', 'tube_l', 'fimbriae']],
  ['skinblock', {}, ['epidermis', 'dermis', 'fat', 'sweat_gland', 'sebaceous_gland', 'follicle', 'hair_muscle', 'nerve_endings']],
  ['villus', {}, ['villi', 'lacteal', 'crypts', 'goblet_cells', 'capillary_vein', 'muscle_layers', 'villus_cut'], { live: { absorb: 0 } }],
  [
    'pituitary',
    {},
    ['hypothalamus', 'stalk', 'anterior_pituitary', 'posterior_pituitary', 'optic_chiasm', 'sella', 'portal_vessels'],
    { live: { orders: 0 } },
  ],
];
export function start(ctx) {
  const R = rng('hunt' + ctx.seed),
    inside = shuffle(SETS.slice(1), R),
    /* which models, and how many finds in each: ten in all */
    sets = {
      organs: [[SETS[0], 10]],
      bones: [[ATLAS[0], 10]],
      muscles: [[ATLAS[1], 10]],
      inside: [
        [inside[0], 4],
        [inside[1], 3],
        [inside[2], 3],
      ],
    }[ctx.opt] || [
      [SETS[0], 3],
      [ATLAS[R() < 0.5 ? 0 : 1], 3],
      [inside[0], 4],
    ],
    Q = sets.flatMap(([s, n]) =>
      shuffle(s[2], R)
        .slice(0, n)
        .map(p => ({ m: s[0], p, st: s[3] || {}, pack: s[4], zoomed: s === SETS[0] })),
    ),
    H = hud({ sc: 'points', n: `of ${Q.length}`, t: 'seconds' });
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
  stage.pan(0, -0.02);
  let i = -1,
    t = 0,
    tries = 0,
    score = 0,
    ok = false,
    over = false,
    found = 0,
    hinted = false,
    lim = 25;
  const name = q => q.p.ask || partName(q.p, q.m),
    is = (q, n, hit) =>
      q.p.like
        ? hit?.label && hit.part === q.p.part && q.p.like.some(w => hit.label.toLowerCase().includes(w))
        : n === q.p || n.replace(/_[lr]$/, '') === q.p,
    show = q => (q.p.like ? { ...q.st, piece: { part: q.p.part, like: q.p.like } } : { ...q.st, focus: [q.p], labels: [q.p] }),
    /* a line about the answer */
    tell = async q => {
      if (!q.p.like) return partInfo(q.p, q.m)?.[1] || '';
      const A = await atlas().catch(() => null);
      return A?.describe(q.p.part, stage.model?.parts.get(q.p.part)?.names?.find(x => x.toLowerCase().includes(q.p.like[0])) || '').text || '';
    };
  const next = async () => {
    if (over) return; // the game was left in the meantime
    i++;
    if (i >= Q.length) {
      over = true;
      ctx.finish({
        score: Math.round(score),
        lines: [
          `${found} of ${Q.length} found.`,
          found === Q.length
            ? 'You could find your way round any operating theatre.'
            : 'Names stick when you have seen them in place. Try the ones you missed on the body page.',
        ],
      });
      return;
    }
    const q = Q[i];
    ok = hinted = false;
    tries = 0;
    a.textContent = 'Loading…';
    sub.textContent = '';
    await stage.show(q.m, { ...q.st, view: q.zoomed ? 'torso' : 'home', labels: [], focus: [] }).catch(() => {});
    if (q.pack && !over) {
      const got = await stage.pack(q.pack).catch(() => false);
      if (over) return;
      if (!got) return next(); // the file did not come: go on without this one
      stage.set({ ...q.st, view: 'home', labels: [], focus: [] });
    }
    if (over) return;
    a.textContent = `Tap: ${name(q)}`;
    sub.textContent = 'Drag to turn the model, pinch to come closer.';
    H.set({ n: i + 1 });
    t = 0;
    ok = true;
  };
  function tap(n, hit) {
    if (!ok || over || !ctx.go() || !n) return;
    const q = Q[i];
    if (is(q, n, hit)) {
      ok = false;
      found++;
      const p = Math.max(20, Math.round(100 - 40 * clamp((t - 4) / 16, 0, 1) - tries * 20 - (hinted ? 15 : 0)));
      score += p;
      snd.good();
      stage.set(q.p.like ? { ...q.st, piece: { part: hit.part, i: hit.i }, still: true } : { ...q.st, focus: [n], labels: [n] });
      a.textContent = `+${p}  ${name(q)}`;
      sub.textContent = '';
      tell(q).then(x => !ok && (sub.textContent = x));
      setTimeout(next, 2600);
    } else {
      tries++;
      snd.bad();
      sub.textContent = `That is the ${(q.p.like && hit?.label ? hit.label : partName(n, q.m)).toLowerCase()}.`;
    }
  }
  const stop = frame(dt => {
    if (over) return;
    if (ctx.go() && ok) {
      t += dt;
      if (t > 14 && !hinted) {
        hinted = true; // turn it so that the right side faces you
        sub.textContent = 'It is on this side now. Look closely.';
        stage.face(Q[i].p.like ? Q[i].p : { part: Q[i].p });
      }
      if (t > lim) {
        ok = false;
        snd.bad();
        const q = Q[i];
        tell(q).then(x => ctx.miss(name(q), x || 'It is lit up on the model.', q.m === 'body' && q.p.part ? 'muscle' : MOD[q.m]));
        stage.set(show(q));
        a.textContent = `Here: ${name(q)}`;
        sub.textContent = '';
        tell(q).then(x => !ok && (sub.textContent = x));
        setTimeout(next, 3200);
      }
    }
    H.set({ sc: Math.round(score), t: Math.max(0, Math.ceil(lim - t)) });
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

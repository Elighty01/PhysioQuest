// Ways to look at the whole body, and the search box for its named pieces. Used by the Body page and the live class.
import { h, sheet } from './ui.js';
import { stage } from './stage.js';

export const BONES = ['skull', 'spine', 'ribs', 'arm_bones', 'leg_bones'];
const FRAME = [...BONES, 'pelvis'];
/* what each layer shows, and the extra files it needs */
export const LAYERS = {
  Everything: {
    show: [...BONES, 'muscles'],
    hide: ['skin'],
    ghost: [],
    side: 'l', // muscles on the body's left, what lies beneath them on its right
    bare: ['nerves', 'nerves__2', 'arteries__2', 'veins__2', 'arteries__w', 'veins__w'],
  },
  Organs: { ghost: ['skin'], hide: ['nerves'] },
  Skeleton: { show: BONES, only: FRAME, ghost: ['skin'] },
  Muscles: { show: [...BONES, 'muscles', 'muscles_deep'], only: [...FRAME, 'muscles', 'muscles_deep', 'eyes'], ghost: [] },
  Blood: {
    only: ['heart', 'arteries', 'veins', 'kidney_l', 'kidney_r'],
    ghost: ['skin', 'lung_l', 'lung_r', 'brain', 'liver'],
    wall: 1,
    live: { flow: 1 },
  },
  Nerves: { only: ['brain', 'spinal_cord', 'nerves', 'eyes'], ghost: ['skin'], live: { nerve: 1 } },
  Glands: {
    only: ['thyroid', 'adrenals', 'pancreas', 'pituitary', 'thymus'],
    ghost: ['skin', 'brain', 'kidney_l', 'kidney_r', 'heart'],
    focus: ['thyroid', 'adrenals', 'pancreas', 'pituitary', 'thymus'],
  },
  Skin: { only: ['skin', 'eyes'], ghost: [] },
};
export const PACKS = { Everything: ['bones', 'muscles'], Skeleton: ['bones'], Muscles: ['bones', 'muscles'], Blood: ['fine'], Nerves: ['fine'] };
export const packOf = part => (BONES.includes(part) ? 'bones' : part.startsWith('muscles') ? 'muscles' : part.includes('__') ? 'fine' : null);
export const layerOf = part =>
  part.startsWith('muscles')
    ? 'Muscles'
    : FRAME.includes(part)
      ? 'Skeleton'
      : /^(arteries|veins)/.test(part)
        ? 'Blood'
        : /^(nerves|spinal_cord)/.test(part)
          ? 'Nerves'
          : /^(thyroid|pituitary|adrenals|thymus)/.test(part)
            ? 'Glands'
            : part === 'skin'
              ? 'Skin'
              : 'Organs';
/* a piece by itself, with just enough around it to see where it is */
export function alone(part) {
  if (part.startsWith('muscles') || part.startsWith('nerves')) return { show: BONES, only: [...FRAME, part], exact: true, ghost: [], solo: true };
  if (/^(arteries|veins)/.test(part)) return { only: [part, 'heart'], exact: true, ghost: ['skin'], solo: true };
  if (part === 'skin') return { only: ['skin', 'eyes'], ghost: [] };
  return { only: [part], show: [part], exact: true, ghost: ['skin'], solo: true };
}
const KIND = { muscle: 'Muscle', bone: 'Bone', nerve: 'Nerve', artery: 'Artery', vein: 'Vein' };
const TRY = ['Diaphragm', 'Biceps', 'Femur', 'Vagus nerve', 'Common carotid', 'Sciatic', 'Achilles', 'Rotator cuff', 'L4', 'Pituitary'];
export const atlas = () => import('./atlas.js');
/* a structure that another page asks the Body page to show as soon as the model is there */
export const want = { e: null };
/* a sheet to find a structure by name; found(entry) gets { label, part, i } */
export async function finder(found) {
  const A = await atlas(),
    out = h('div.hits', { role: 'group', 'aria-label': 'Results' }),
    box = h('input', {
      type: 'search',
      enterkeyhint: 'search',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      autofocus: true,
      placeholder: 'Biceps, femur, vagus, L4…',
      'aria-label': 'Name of a structure',
      oninput: () => list(),
    }),
    note = h('p.dimnote', { 'aria-live': 'polite' });
  const s = sheet('Find a structure', h('div.stack.finder', box, note, out));
  const go = e => {
    s.close();
    found(e);
  };
  function list() {
    const q = box.value.trim(),
      hits = A.search(q);
    if (q.length < 2) {
      note.textContent = `${A.index().length.toLocaleString('en')} named structures. Try one of these.`;
      out.className = 'hits tries';
      out.replaceChildren(
        ...TRY.map(t =>
          h(
            'button.chip',
            {
              type: 'button',
              onclick: () => {
                box.value = t;
                list();
              },
            },
            t,
          ),
        ),
      );
      return;
    }
    out.className = 'hits';
    note.textContent = hits.length
      ? `${hits.length === 40 ? 'The best 40' : hits.length} ${hits.length === 1 ? 'match' : 'matches'}`
      : 'Nothing by that name. Check the spelling, or try a shorter word.';
    out.replaceChildren(
      ...hits.map(e => {
        const k = A.describe(e.part, e.label).kind;
        return h(
          'button.hit',
          { type: 'button', onclick: () => go(e) },
          h('i.' + (k || 'organ')),
          h('span', e.label),
          h('small', KIND[k] || 'Organ'),
        );
      }),
    );
  }
  box.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      out.querySelector('.hit')?.click();
    }
  });
  list();
}
/* loads what a layer still needs, one file after the other; tell(share) gets the progress */
export async function bring(packs, tell) {
  for (const k of packs || []) await stage.pack(k, tell);
}

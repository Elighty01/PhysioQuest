// What you know: how firmly each system sits, from finished lessons, flashcards and missed questions.
import { S, due } from './store.js';
import { MODULES, loadAll } from './content.js';
import { shuffle } from './ui.js';
export const LEVELS = [
  ['Not started', '#6f8a86'],
  ['Shaky', '#e2483a'],
  ['Getting there', '#f0b323'],
  ['Strong', '#3fb57a'],
];
/* a finished lesson is worth a little over half. The rest comes as its cards climb from box to box, and a weak spot takes some away */
const DONE = 0.55;
export function know(M) {
  let sum = 0,
    begun = false;
  for (const L of M.lessons) {
    if (!S.lessons[L.key]?.done) {
      if (L.qs.some(q => S.ans[q.key] || S.miss?.[q.key])) begun = true;
      continue;
    }
    begun = true;
    const c = L.qs.filter(q => S.cards[q.key]),
      up = c.length ? c.reduce((a, q) => a + S.cards[q.key].b / 5, 0) / c.length : 0,
      bad = L.qs.filter(q => S.miss?.[q.key]).length / Math.max(1, L.qs.length);
    sum += Math.max(0.1, DONE + (1 - DONE) * up - 0.35 * bad);
  }
  const v = sum / M.lessons.length;
  return { v, level: !begun ? 0 : v < 0.4 ? 1 : v < 0.8 ? 2 : 3 };
}
export async function knowAll() {
  const all = await loadAll();
  return MODULES.map(m => {
    const M = all.find(x => x.id === m.id);
    return { ...m, M, ...(M ? know(M) : { v: 0, level: 0 }) };
  });
}
/* ten questions where it is needed most: missed ones first, then cards that are due, then the lower boxes, then anything from finished lessons */
export async function weakest(n = 10) {
  const all = await loadAll(),
    Q = new Map(all.flatMap(M => M.qs).map(q => [q.key, q])),
    ok = k => Q.has(k) && Q.get(k).kind !== 'tap',
    miss = Object.keys(S.miss || {})
      .filter(ok)
      .sort((a, b) => S.miss[b] - S.miss[a]),
    low = Object.entries(S.cards)
      .filter(([k]) => ok(k))
      .sort((a, b) => a[1].b - b[1].b)
      .map(([k]) => k),
    rest = shuffle([...Q.keys()].filter(k => ok(k) && S.lessons[Q.get(k).lesson]?.done));
  return [...new Set([...miss, ...due().filter(ok), ...low, ...rest])].slice(0, n).map(k => Q.get(k));
}

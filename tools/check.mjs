// Looks through the whole course for mistakes: lessons, words, stories, links, pictures and code. Nothing is changed.
//   npm run check
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { files } from './files.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  at = p => path.join(root, p),
  has = p => fs.existsSync(at(p)),
  bad = [],
  no = (where, what) => bad.push(`${where}: ${what}`);
globalThis.fetch = async u => ({ ok: has(u), text: async () => fs.readFileSync(at(u), 'utf8') }); // the app's own reader, without a browser
const use = p => import(new URL('../' + p, import.meta.url).href),
  { MODULES, loadModule } = await use('js/content.js'),
  { PARTS } = await use('js/parts.js'),
  { LABS } = await use('js/labs/index.js'),
  { GAMES } = await use('js/games/index.js');
/* ---------- the words ---------- */
const W = new Map();
let n = 0;
for (const [i, raw] of fs.readFileSync(at('content/words.md'), 'utf8').split('\n').entries()) {
  const t = raw.trim(),
    k = t.indexOf(' = ');
  if (!t || t.startsWith('#')) continue;
  if (k < 0) {
    no(`words.md line ${i + 1}`, 'needs " = " between the word and its meaning');
    continue;
  }
  n++;
  for (const f of t.slice(0, k).split('|')) {
    const w = f
      .trim()
      .replace(/^\[(.+)\]$/, '$1')
      .toLowerCase();
    if (W.has(w)) no(`words.md line ${i + 1}`, `"${w}" is explained twice`);
    W.set(w, i);
  }
  if (t.length - k < 12) no(`words.md line ${i + 1}`, 'the meaning is very short');
}
/* ---------- the lessons ---------- */
const plates = new Set(),
  count = { lessons: 0, questions: 0, stories: 0, examples: 0 };
for (const m of MODULES) {
  plates.add(m.plate);
  const M = await loadModule(m.id);
  if (!M.lessons.length) no(m.id, 'has no lessons');
  for (const [, w] of fs.readFileSync(at(`content/${m.id}.md`), 'utf8').matchAll(/\[\[(.+?)\]\]/g))
    if (!W.has(w.toLowerCase())) no(m.id + '.md', `[[${w}]] has no meaning in words.md`);
  for (const L of M.lessons) {
    const e = what => no(L.key, what);
    count.lessons++;
    if (!L.hook) e('has no opening line (> …)');
    if (!L.recap.length) e('has no recap (% …)');
    if (!PARTS[L.model] && !has(`models/${L.model}.json`)) e(`the model "${L.model}" does not exist`);
    for (const b of L.blocks) {
      const name = `"${b.title || b.q || b.t}"`;
      if (b.t === 'q') {
        count.questions++;
        if (b.kind === 'choice') {
          if (!b.right) e(`question ${name} has no right answer (= …)`);
          if (b.opts.length < 3) e(`question ${name} needs at least three answers`);
          if (new Set(b.opts).size < b.opts.length) e(`question ${name} has the same answer twice`);
        }
        if (b.kind === 'order' && b.items.length < 3) e(`question ${name} needs at least three steps`);
        if (b.kind === 'num' && !isFinite(b.ans)) e(`question ${name} has no number as its answer`);
        if (b.kind !== 'tap' && !b.why) e(`question ${name} does not say why (: …)`);
      }
      if (b.t === 'analogy' && !b.pairs.length) e(`comparison ${name} has no pairs (- a = b)`);
      if (b.t === 'story') {
        count.stories++;
        if (!b.shows) e(`story ${name} does not say what it shows (! …)`);
        if (!b.src.length || !b.src.every(s => s[1])) e(`story ${name} needs a source with a link (: name | https://…)`);
      }
      if (b.t === 'example') {
        count.examples++;
        if (b.steps.length < 2) e(`example ${name} needs at least two steps (1. …)`);
        if (!b.end) e(`example ${name} has no ending (= …)`);
      }
      if (b.t === 'link' && !(b.kind === 'lab' ? LABS : GAMES)[b.id]) e(`there is no ${b.kind} called "${b.id}"`);
    }
  }
}
/* ---------- pictures ---------- */
for (const x of [...Object.values(LABS), ...Object.values(GAMES)]) plates.add(x.plate);
for (const p of plates) if (p && !has(`plates/${p}.webp`)) no('plates', `${p}.webp is missing`);
/* ---------- code ---------- */
const js = files()
  .map(x => x[0])
  .filter(f => /^js\/.*\.js$/.test(f));
for (const f of [...js, 'sw.js']) {
  try {
    execFileSync(process.execPath, ['--check', at(f)], { stdio: 'pipe' });
  } catch (e) {
    no(f, String(e.stderr).split('\n').slice(0, 5).join(' '));
  }
  const text = fs.readFileSync(at(f), 'utf8');
  for (const [, , to] of text.matchAll(/(from|import\()\s*['"](\.[^'"]+)['"]/g))
    if (!has(path.posix.join(path.posix.dirname(f), to.split('?')[0]))) no(f, `asks for ${to}, which does not exist`);
}
/* ---------- the list for use without internet ---------- */
const list = has('files.json') ? JSON.parse(fs.readFileSync(at('files.json'), 'utf8')).files.map(x => x[0]) : [],
  now = files().map(x => x[0]);
for (const f of now) if (!list.includes(f)) no('files.json', `does not list ${f}. Run "npm run check" and commit the file again`);
for (const f of list) if (!now.includes(f)) no('files.json', `lists ${f}, which is gone. Run "npm run check" and commit the file again`);
console.log(
  `${count.lessons} lessons, ${count.questions} questions, ${count.stories} true stories, ${count.examples} worked examples, ${n} words, ${js.length} scripts.`,
);
if (bad.length) {
  console.log(`\n${bad.length} to fix:\n` + bad.map(x => '  ' + x).join('\n'));
  process.exit(1);
}
console.log('Everything fits together.');

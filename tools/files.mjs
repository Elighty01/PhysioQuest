// Lists every file that the app needs, with its size, for "Keep the whole course here" on the Me page.
// Run it after you add, remove or replace a file:  npm run check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export function files() {
  const out = [];
  const walk = d => {
    for (const f of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
      const p = path.posix.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (!/licen[cs]e|\.map$|\.md$/i.test(f.name) || d === 'content') out.push([p, fs.statSync(path.join(root, p)).size]);
    }
  };
  ['art', 'content', 'css', 'fonts', 'js', 'models', 'plates', 'vendor'].forEach(walk);
  for (const f of ['icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest']) out.push([f, fs.statSync(path.join(root, f)).size]);
  out.push(['', fs.statSync(path.join(root, 'index.html')).size]); // the page itself is asked for by the folder
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const l = files();
  fs.writeFileSync(path.join(root, 'files.json'), `{"files":[\n${l.map(x => JSON.stringify(x)).join(',\n')}\n]}\n`);
  console.log(`files.json: ${l.length} files, ${(l.reduce((a, x) => a + x[1], 0) / 1048576).toFixed(1)} MB`);
}

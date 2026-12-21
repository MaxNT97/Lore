import fs from 'fs';
import path from 'path';
import { findRoot, kbDir } from './kb-lib.mjs';

const GROUPS = {
  knowledge: ['domains', 'architecture', 'playbooks', 'lessons.md'],
  conventions: ['conventions'],
  config: ['lore.yaml'],
  work: ['.work'],
  reports: ['reports'],
  logs: ['.lore/runs', '.lore/usage']
};
const ALWAYS = ['INDEX.md'];

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .kb/.lore/bin/kb-reset.mjs --keep <' + Object.keys(GROUPS).join(',') + '|none> [--apply]');
  process.exit(2);
}

const argv = process.argv.slice(2);
let keep = null;
let apply = false;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--keep') keep = String(argv[++i] || '');
  else if (argv[i] === '--apply') apply = true;
  else usage('bad option ' + argv[i]);
}

const root = findRoot(process.cwd());
const kb = kbDir(root);
if (!fs.existsSync(kb)) { console.log('no .kb/ in this repo; nothing to clear'); process.exit(0); }

if (keep === null) {
  Object.keys(GROUPS).forEach(function (g) {
    const present = GROUPS[g].filter(function (p) { return fs.existsSync(path.join(kb, p)); });
    let files = 0;
    present.forEach(function (p) {
      (function walk(a) {
        const st = fs.statSync(a);
        if (st.isDirectory()) fs.readdirSync(a).forEach(function (n) { walk(path.join(a, n)); });
        else files++;
      })(path.join(kb, p));
    });
    console.log(g + ' | ' + (present.join(', ') || '-') + ' | ' + files + ' files');
  });
  process.exit(0);
}

const kept = keep === 'none' ? [] : keep.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
kept.forEach(function (g) { if (!GROUPS[g]) usage('unknown group ' + g); });

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const backup = path.join(kb, '.backup', stamp);
const moves = [];
Object.keys(GROUPS).forEach(function (g) {
  if (kept.indexOf(g) >= 0) return;
  GROUPS[g].forEach(function (p) { if (fs.existsSync(path.join(kb, p))) moves.push(p); });
});
ALWAYS.forEach(function (p) { if (fs.existsSync(path.join(kb, p))) moves.push(p); });

if (!moves.length) { console.log('nothing to move'); process.exit(0); }
console.log((apply ? 'moved' : 'would move') + ' to .kb/.backup/' + stamp + '/:');
moves.forEach(function (p) { console.log('  .kb/' + p); });
console.log('kept: ' + (kept.join(', ') || 'none'));
if (!apply) { console.log('(dry run; add --apply)'); process.exit(0); }

moves.forEach(function (p) {
  const dest = path.join(backup, p);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.renameSync(path.join(kb, p), dest);
});
console.log('restore: move the files back from .kb/.backup/' + stamp + '/ into .kb/');

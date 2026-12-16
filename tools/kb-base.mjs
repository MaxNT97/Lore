import fs from 'fs';
import path from 'path';
import { findRoot, isInited, git, kbDir, parseEntry } from './kb-lib.mjs';

const HALF_LIFE_DAYS = 7;

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .kb/.lore/bin/kb-base.mjs [--days N] [--max N]');
  process.exit(2);
}

const argv = process.argv.slice(2);
let days = 30;
let max = 5;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--days') days = parseInt(argv[++i], 10) || days;
  else if (argv[i] === '--max') max = parseInt(argv[++i], 10) || max;
  else usage('bad option ' + argv[i]);
}

const root = findRoot(process.cwd());
if (!root) usage('not in a git repo');

const me = (git(root, ['config', 'user.name']) || '').trim();
const remoteRefs = {};
(git(root, ['for-each-ref', '--format=%(refname:short)\t%(committerdate:unix)', 'refs/remotes/origin/']) || '')
  .split('\n').filter(Boolean).forEach(function (line) {
    const parts = line.split('\t');
    const name = parts[0].replace(/^origin\//, '');
    if (name !== 'HEAD' && name !== 'origin') remoteRefs[name] = parseInt(parts[1], 10);
  });

const cands = {};
function cand(name) {
  if (!cands[name]) cands[name] = { name: name, merges: 0, mine: 0, score: 0, lastMerge: 0, used: [], usedAt: 0 };
  return cands[name];
}

let prefixHead = '';
if (isInited(root)) {
  const yaml = fs.readFileSync(path.join(kbDir(root), 'lore.yaml'), 'utf8');
  const pm = yaml.match(/^branching:.*prefix:\s*['"]?([^,'"}\s]+)/m) || yaml.match(/^\s+prefix:\s*['"]?([^'"\s]+)/m);
  if (pm) prefixHead = pm[1].split('/')[0];
}
function isMine(author, source) {
  if (me && author === me) return true;
  if (!source) return false;
  const head = source.split('/')[0];
  return (me && head === me) || (prefixHead && head === prefixHead);
}

const nowSec = Date.now() / 1000;
const log = git(root, ['log', '--remotes', '--merges', '--since=' + days + '.days', '--format=%ct%x09%an%x09%s']) || '';
const rows = log.split('\n').filter(Boolean).map(function (line) {
  const p = line.split('\t');
  return { time: parseInt(p[0], 10), author: p[1], subject: p.slice(2).join('\t') };
});
const quoted = rows.filter(function (r) { return /into '[^']+'\s*$/.test(r.subject); });
(quoted.length ? quoted : rows).forEach(function (r) {
  const m = r.subject.match(/into '([^']+)'\s*$/) || r.subject.match(/into (\S+)\s*$/);
  if (!m) return;
  const target = m[1].replace(/^origin\//, '');
  if (!(target in remoteRefs)) return;
  const src = r.subject.match(/^Merge branch '([^']+)'/);
  const mine = isMine(r.author, src && src[1]);
  const weight = Math.pow(0.5, (nowSec - r.time) / 86400 / HALF_LIFE_DAYS) * (mine ? 3 : 1);
  const c = cand(target);
  c.merges++;
  c.score += weight;
  c.lastMerge = Math.max(c.lastMerge, r.time);
  if (mine) c.mine++;
});

if (isInited(root)) {
  const work = path.join(kbDir(root), '.work');
  if (fs.existsSync(work)) {
    fs.readdirSync(work).filter(function (f) { return /\.md$/.test(f) && f.split('.').length === 2; }).forEach(function (f) {
      const file = path.join(work, f);
      const parsed = parseEntry(fs.readFileSync(file, 'utf8'));
      const meta = parsed && parsed.meta;
      if (!meta || !meta.base) return;
      const base = String(meta.base).replace(/^origin\//, '');
      if (!(base in remoteRefs)) return;
      const c = cand(base);
      c.used.push(meta.ticket || f.replace(/\.md$/, ''));
      const mtime = fs.statSync(file).mtimeMs / 1000;
      if (nowSec - mtime <= days * 86400) c.usedAt = Math.max(c.usedAt, mtime);
    });
  }
}

if (!Object.keys(remoteRefs).length) {
  console.log('no remote branches under origin/; ask the user for the base branch');
  process.exit(0);
}

const list = Object.keys(cands).map(function (k) { return cands[k]; });
if (!list.length) {
  Object.keys(remoteRefs).sort(function (a, b) { return remoteRefs[b] - remoteRefs[a]; }).slice(0, max)
    .forEach(function (name) { list.push({ name: name, merges: 0, mine: 0, score: 0, lastMerge: 0, used: [], usedAt: 0 }); });
  console.log('no merges in the last ' + days + ' days; most recently updated remote branches:');
}

list.sort(function (a, b) {
  return (b.usedAt - a.usedAt) || (b.score - a.score) || (remoteRefs[b.name] - remoteRefs[a.name]);
});

function ago(t) {
  const d = Math.round((nowSec - t) / 86400);
  return d <= 0 ? 'today' : d + 'd ago';
}
list.slice(0, max).forEach(function (c, i) {
  const notes = [];
  if (c.used.length) notes.push('used for ' + c.used.slice(0, 3).join(', '));
  if (c.merges) notes.push(c.merges + ' merges in ' + days + 'd' + (c.mine ? ' (' + c.mine + ' yours)' : '') + ', last ' + ago(c.lastMerge));
  notes.push('last commit ' + ago(remoteRefs[c.name]));
  console.log((i + 1) + '. ' + c.name + ' | ' + notes.join(' | '));
});

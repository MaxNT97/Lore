import path from 'path';
import {
  findRoot, isInited, kbDir, loadEntries, objectIds, depVersion, splitDep,
  writeEntry, git, runCheck
} from './kb-lib.mjs';

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .kb/.lore/bin/kb-stamp.mjs <id|file> [--ticket ID] [--source PATH]... [--drop-source PATH]... [--dep NAME]... [--drop-dep NAME]...');
  process.exit(1);
}

const argv = process.argv.slice(2);
const root = findRoot(process.cwd());
if (!isInited(root)) process.exit(0);

let target = null;
const opts = { ticket: [], source: [], 'drop-source': [], dep: [], 'drop-dep': [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.indexOf('--') === 0) {
    const k = a.slice(2);
    if (!(k in opts) || i + 1 >= argv.length) usage('bad option ' + a);
    opts[k].push(argv[++i]);
  } else if (target == null) {
    target = a;
  } else {
    usage('unexpected ' + a);
  }
}
if (!target) usage();

const entries = loadEntries(root);
const abs = path.resolve(process.cwd(), target);
const relTarget = target.split(path.sep).join('/');
const entry = entries.filter(function (e) {
  return e.meta.id === target || e.file === abs || e.rel === relTarget || path.join(kbDir(root), target) === e.file;
})[0];
if (!entry) usage('entry not found: ' + target);

const m = entry.meta;
opts.ticket.forEach(function (t) { if (m.tickets.indexOf(t) < 0) m.tickets.push(t); });

const rel = function (p) {
  return path.relative(root, path.resolve(process.cwd(), p)).split(path.sep).join('/');
};
const drop = opts['drop-source'].map(rel);
m.sources = m.sources.filter(function (s) { return drop.indexOf(s.path) < 0; });
opts.source.map(rel).forEach(function (p) {
  if (!m.sources.some(function (s) { return s.path === p; })) m.sources.push({ path: p, blob: '' });
});

const ids = objectIds(root, m.sources.map(function (s) { return s.path; }));
const missing = m.sources.filter(function (s) { return !ids[s.path]; });
if (missing.length) {
  console.error('not in HEAD (commit them or drop them): ' + missing.map(function (s) { return s.path; }).join(', '));
  process.exit(1);
}
m.sources = m.sources.map(function (s) { return { path: s.path, blob: ids[s.path] }; });

const dropDeps = opts['drop-dep'];
const depNames = m.deps.map(function (d) { return splitDep(d).name; })
  .filter(function (n) { return dropDeps.indexOf(n) < 0; });
opts.dep.forEach(function (n) { if (depNames.indexOf(n) < 0) depNames.push(n); });
const unknown = [];
m.deps = depNames.map(function (n) {
  const v = depVersion(root, n);
  if (!v) unknown.push(n);
  return n + '@' + (v || '?');
});

m.verified_at = git(root, ['rev-parse', '--short=12', 'HEAD']);
writeEntry(entry);

const dirty = m.sources.length
  ? git(root, ['status', '--porcelain', '--'].concat(m.sources.map(function (s) { return s.path; })))
  : '';
runCheck(root);

console.log('stamped ' + m.id + ' at ' + m.verified_at + ' (' + m.sources.length + ' sources, ' + m.deps.length + ' deps)');
if (dirty) console.log('warning: uncommitted changes in sources; blobs are from HEAD:\n' + dirty);
if (unknown.length) console.log('warning: version unknown for ' + unknown.join(', '));

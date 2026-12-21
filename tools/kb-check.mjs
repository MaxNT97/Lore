import { findRoot, isInited, runCheck, pruneHint } from './kb-lib.mjs';

const args = process.argv.slice(2);
const root = findRoot(process.cwd());
if (!isInited(root)) process.exit(0);

const results = runCheck(root);
const bad = results.filter(function (r) { return r.status !== 'fresh'; });

if (args.indexOf('--json') >= 0) {
  console.log(JSON.stringify(results.map(function (r) {
    return { id: r.entry.meta.id, file: r.entry.rel, status: r.status, notes: r.notes };
  }), null, 2));
} else if (args.indexOf('--count') >= 0) {
  console.log(String(bad.length));
} else {
  console.log(results.length + ' entries, ' + (results.length - bad.length) + ' fresh, ' + bad.length + ' not fresh');
  bad.forEach(function (r) {
    console.log('- ' + r.entry.meta.id + ' [' + r.status + '] ' + r.entry.rel);
    r.notes.forEach(function (n) { console.log('    ' + n); });
  });
  const hint = pruneHint(results.length, bad.length);
  if (hint) console.log('prune suggested: ' + hint);
}

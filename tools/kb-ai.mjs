import { findRoot, isInited, aiStatus, scanAiResources, stampAiDecisions } from './kb-lib.mjs';

const argv = process.argv.slice(2);
const root = findRoot(process.cwd());
if (!root) { console.error('not in a git repo'); process.exit(2); }

const LOAD = { auto: 'Claude Code loads it', hook: 'hooks/settings', 'on-read': 'only when read' };
function row(r) { return r.path + ' | ' + (r.tracked ? 'tracked' : 'local only') + ' | ' + LOAD[r.load]; }

if (argv[0] === '--scan' || !isInited(root)) {
  const list = scanAiResources(root);
  if (!list.length) { console.log('no AI resources found'); process.exit(0); }
  list.forEach(function (r) { console.log(row(r)); });
  process.exit(0);
}

if (argv[0] === '--stamp') {
  const done = stampAiDecisions(root, argv.slice(1));
  console.log(done.length ? 'stamped: ' + done.join(', ') : 'nothing to stamp');
  process.exit(0);
}

const st = aiStatus(root);
if (argv[0] === '--changed') {
  if (!st.unrecorded.length && !st.changed.length) { console.log('no new or changed AI resources'); process.exit(0); }
  st.unrecorded.forEach(function (r) { console.log('NEW ' + row(r)); });
  st.changed.forEach(function (d) {
    console.log('CHANGED ' + d.path + ' | was: ' + d.decision + (d.note ? ' (' + d.note + ')' : '') +
      (d.at ? ' | see: git diff ' + d.at + ' -- ' + d.path.replace(/\/$/, '') : ''));
  });
  process.exit(0);
}

st.decisions.forEach(function (d) {
  console.log(d.path + ' | ' + (d.cls || '-') + ' | ' + d.decision + (d.note ? ' | ' + d.note : '') +
    (st.changed.indexOf(d) >= 0 ? ' | CHANGED' : ''));
});
if (st.unrecorded.length) {
  console.log('not decided yet:');
  st.unrecorded.forEach(function (r) { console.log('  ' + row(r)); });
}

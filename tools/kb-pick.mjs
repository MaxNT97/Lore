import path from 'path';
import { findRoot, isInited, git, loadDomains, runCheck, logPicks } from './kb-lib.mjs';

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .kb/.lore/bin/kb-pick.mjs [PATH...] [--changed [BASE]] [--domain NAME]... [--max N]');
  process.exit(2);
}

const argv = process.argv.slice(2);
const root = findRoot(process.cwd());
if (!isInited(root)) process.exit(0);

let max = 6;
const paths = [];
const wanted = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--max') {
    max = parseInt(argv[++i], 10) || max;
  } else if (a === '--domain') {
    wanted.push(argv[++i]);
  } else if (a === '--changed') {
    let base = argv[i + 1] && argv[i + 1].indexOf('--') !== 0 ? argv[++i] : null;
    if (!base) {
      const def = (git(root, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']) || '').trim();
      base = def ? git(root, ['merge-base', 'HEAD', def]) : null;
    }
    const lists = [
      base ? git(root, ['diff', '--name-only', base, 'HEAD']) : '',
      git(root, ['diff', '--name-only', 'HEAD']),
      git(root, ['ls-files', '--others', '--exclude-standard'])
    ];
    lists.forEach(function (out) { (out || '').split('\n').filter(Boolean).forEach(function (p) { paths.push(p); }); });
  } else if (a.indexOf('--') === 0) {
    usage('bad option ' + a);
  } else {
    paths.push(path.relative(root, path.resolve(process.cwd(), a)).split(path.sep).join('/'));
  }
}

const touched = Array.from(new Set(paths)).filter(function (p) { return p !== '.kb' && p.indexOf('.kb/') !== 0; });
const domains = loadDomains(root);
const hitDomains = {};
wanted.forEach(function (d) { hitDomains[d] = 'requested'; });
domains.forEach(function (d) {
  d.paths.forEach(function (prefix) {
    const p = prefix.replace(/^\.\//, '');
    touched.forEach(function (t) {
      if (t === p || t.indexOf(p.replace(/\/?$/, '/')) === 0) hitDomains[d.name] = hitDomains[d.name] || 'path ' + p;
    });
  });
});

function dirOf(p) { return p.indexOf('/') >= 0 ? p.slice(0, p.lastIndexOf('/')) : ''; }
const touchedDirs = touched.map(dirOf);

const results = runCheck(root);
const conventions = [];
const playbooks = [];
const picked = [];
results.forEach(function (r) {
  const m = r.entry.meta;
  if (/^conventions\//.test(r.entry.rel)) {
    conventions.push(r);
    return;
  }
  if (/^playbooks\//.test(r.entry.rel)) {
    playbooks.push(r);
    return;
  }
  let score = 0;
  let why = '';
  m.sources.forEach(function (s) {
    if (touched.indexOf(s.path) >= 0 && score < 3) { score = 3; why = 'source ' + s.path; }
    else if (touchedDirs.indexOf(dirOf(s.path)) >= 0 && score < 2) { score = 2; why = 'same dir ' + dirOf(s.path); }
  });
  const domain = (r.entry.rel.match(/^domains\/([^/]+)\//) || [])[1] || m.topic;
  if (hitDomains[domain] && /^map-/.test(String(m.id))) { score = 4; why = 'map of domain ' + domain; }
  else if (score < 1 && hitDomains[domain]) { score = 1; why = 'domain ' + domain + ' (' + hitDomains[domain] + ')'; }
  if (score) picked.push({ r: r, score: score, why: why });
});

picked.sort(function (a, b) {
  if (b.score !== a.score) return b.score - a.score;
  const fa = a.r.status === 'fresh' ? 0 : 1;
  const fb = b.r.status === 'fresh' ? 0 : 1;
  return fa - fb;
});

function line(r) {
  return r.entry.meta.id + ' [' + r.status + '] .kb/' + r.entry.rel + ' — ' + r.entry.meta.summary;
}

const out = [];
out.push(touched.length + ' paths, domains hit: ' + (Object.keys(hitDomains).join(', ') || 'none'));
if (!picked.length) out.push('no matching entries');
picked.slice(0, max).forEach(function (p) { out.push('- ' + line(p.r) + '  (' + p.why + ')'); });
if (picked.length > max) out.push('... ' + (picked.length - max) + ' more lower-ranked matches');
const noMap = Object.keys(hitDomains).filter(function (d) {
  return !results.some(function (r) {
    const dom = (r.entry.rel.match(/^domains\/([^/]+)\//) || [])[1] || r.entry.meta.topic;
    return dom === d && /^map-/.test(String(r.entry.meta.id));
  });
});
if (noMap.length) out.push('no map yet for domain: ' + noMap.join(', '));
if (conventions.length) {
  out.push('conventions:');
  conventions.forEach(function (r) { out.push('- ' + line(r)); });
}
if (playbooks.length) {
  out.push('playbooks (reusable techniques, read when the step needs one):');
  playbooks.forEach(function (r) { out.push('- ' + line(r)); });
}
const unmapped = touched.filter(function (t) {
  return !domains.some(function (d) {
    return d.paths.some(function (p) { p = p.replace(/^\.\//, ''); return t === p || t.indexOf(p.replace(/\/?$/, '/')) === 0; });
  });
});
if (touched.length && unmapped.length === touched.length && domains.length) out.push('note: no touched path is under a mapped domain');
console.log(out.join('\n'));
logPicks(root, {
  ids: picked.slice(0, max).map(function (p) { return String(p.r.entry.meta.id); }),
  domains: Object.keys(hitDomains),
  branch: (git(root, ['branch', '--show-current']) || '').trim()
});

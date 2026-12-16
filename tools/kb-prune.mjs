import fs from 'fs';
import path from 'path';
import { findRoot, isInited, git, kbDir, loadDomains, runCheck, loadPicks } from './kb-lib.mjs';

const argv = process.argv.slice(2);
let staleDays = 60;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--stale-days') staleDays = parseInt(argv[++i], 10) || staleDays;
  else { console.error('usage: node .kb/.lore/bin/kb-prune.mjs [--stale-days N]'); process.exit(2); }
}

const root = findRoot(process.cwd());
if (!isInited(root)) { console.error('repo not inited'); process.exit(2); }
const kb = kbDir(root);
const now = Date.now() / 1000;

const results = runCheck(root);
const domains = loadDomains(root);
function domainOf(r) { return (r.entry.rel.match(/^domains\/([^/]+)\//) || [])[1] || null; }
function norm(p) { return p.replace(/^\.\//, '').replace(/\/?$/, '/'); }

const byDomain = {};
results.forEach(function (r) { const d = domainOf(r); if (d) (byDomain[d] = byDomain[d] || []).push(r); });

const out = [];
function section(title, lines) {
  if (!lines.length) return;
  out.push('\n' + title + ':');
  lines.forEach(function (l) { out.push('  ' + l); });
}

out.push(results.length + ' entries, ' + domains.length + ' domains in lore.yaml, ' + Object.keys(byDomain).length + ' domain folders');

const domainLines = Object.keys(byDomain).concat(domains.map(function (d) { return d.name; }))
  .filter(function (d, i, a) { return a.indexOf(d) === i; }).sort().map(function (d) {
    const def = domains.filter(function (x) { return x.name === d; })[0];
    const list = byDomain[d] || [];
    const hasMap = list.some(function (r) { return /^map-/.test(String(r.entry.meta.id)); });
    return d + ' | ' + list.length + ' entries' + (hasMap ? ', map' : ', no map') + ' | paths: ' +
      (def ? def.paths.join(', ') || '-' : 'NOT IN lore.yaml');
  });
section('domains', domainLines);

const overlap = [];
for (let i = 0; i < domains.length; i++) {
  for (let j = i + 1; j < domains.length; j++) {
    const a = domains[i];
    const b = domains[j];
    a.paths.forEach(function (pa) {
      b.paths.forEach(function (pb) {
        const x = norm(pa);
        const y = norm(pb);
        if (x.indexOf(y) === 0 || y.indexOf(x) === 0) overlap.push(a.name + ' ~ ' + b.name + ' | one path contains the other: ' + pa + ', ' + pb);
        else {
          const px = x.split('/').slice(0, -2).join('/');
          const py = y.split('/').slice(0, -2).join('/');
          if (px && px === py && px.split('/').length >= 2) overlap.push(a.name + ' ~ ' + b.name + ' | same parent ' + px + '/');
        }
      });
    });
  }
}
section('path overlap (merge candidates)', overlap.filter(function (l, i, a) { return a.indexOf(l) === i; }));

const ticketDomains = {};
results.forEach(function (r) {
  const d = domainOf(r);
  if (!d) return;
  r.entry.meta.tickets.forEach(function (t) { (ticketDomains[t] = ticketDomains[t] || {})[d] = true; });
});
const picks = loadPicks(root);
picks.forEach(function (p, i) {
  const ds = (p.domains || []).filter(function (d) { return byDomain[d]; });
  if (ds.length > 1) { const key = 'pick#' + i; ticketDomains[key] = {}; ds.forEach(function (d) { ticketDomains[key][d] = true; }); }
});
const pairs = {};
Object.keys(ticketDomains).forEach(function (t) {
  const ds = Object.keys(ticketDomains[t]).sort();
  for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) {
    const k = ds[i] + ' ~ ' + ds[j];
    pairs[k] = (pairs[k] || 0) + 1;
  }
});
section('used together (tickets or picks touching both)', Object.keys(pairs).filter(function (k) { return pairs[k] >= 2; })
  .sort(function (a, b) { return pairs[b] - pairs[a]; }).map(function (k) { return k + ' | ' + pairs[k] + ' times'; }));

section('thin domains (one entry or less)', Object.keys(byDomain).filter(function (d) { return byDomain[d].length <= 1; })
  .concat(domains.filter(function (d) { return !byDomain[d.name]; }).map(function (d) { return d.name; }))
  .map(function (d) { return d; }));

const dups = [];
for (let i = 0; i < results.length; i++) {
  for (let j = i + 1; j < results.length; j++) {
    const a = results[i].entry.meta;
    const b = results[j].entry.meta;
    const kind = function (m) { return /^(map|decision|lesson|arch)-/.exec(String(m.id)) ? String(m.id).split('-')[0] : 'fact'; };
    if (kind(a) !== 'fact' || kind(b) !== 'fact') continue;
    const sa = a.sources.map(function (s) { return s.path; });
    const sb = b.sources.map(function (s) { return s.path; });
    if (!sa.length || !sb.length) continue;
    const inter = sa.filter(function (p) { return sb.indexOf(p) >= 0; }).length;
    const union = sa.length + sb.length - inter;
    if (inter && inter / union >= 0.5) dups.push(a.id + ' ~ ' + b.id + ' | ' + inter + '/' + union + ' shared sources | "' + a.summary + '" / "' + b.summary + '"');
  }
}
section('possible duplicates (shared sources)', dups);

const commitTime = {};
function ageDays(sha) {
  if (!sha) return null;
  if (!(sha in commitTime)) commitTime[sha] = parseInt(git(root, ['log', '-1', '--format=%ct', String(sha)]) || '0', 10) || null;
  return commitTime[sha] ? Math.round((now - commitTime[sha]) / 86400) : null;
}
const pickCount = {};
const lastPick = {};
picks.forEach(function (p) { (p.ids || []).forEach(function (id) { pickCount[id] = (pickCount[id] || 0) + 1; lastPick[id] = p.ts; }); });

const health = [];
results.forEach(function (r) {
  const m = r.entry.meta;
  const age = ageDays(m.verified_at);
  if (r.status === 'broken') health.push(m.id + ' | broken | ' + r.notes.join('; '));
  else if (r.status !== 'fresh' && age !== null && age >= staleDays) health.push(m.id + ' | ' + r.status + ' for ' + age + ' days since verified');
});
section('broken or long-stale', health);

if (picks.length) {
  const first = Math.round((now - picks[0].ts) / 86400);
  const never = results.filter(function (r) {
    const m = r.entry.meta;
    if (/^conventions\//.test(r.entry.rel)) return false;
    const age = ageDays(m.verified_at);
    return !pickCount[m.id] && (age === null || age >= Math.min(first, 30));
  }).map(function (r) { return r.entry.meta.id; });
  out.push('\npicks: ' + picks.length + ' logged over ' + first + ' days');
  if (first >= 14) section('never picked in that time', never);
  else out.push('  (too little history to judge unused entries; needs 14 days)');
  const hot = Object.keys(pickCount).sort(function (a, b) { return pickCount[b] - pickCount[a]; }).slice(0, 5);
  section('most picked', hot.map(function (id) { return id + ' x' + pickCount[id]; }));
} else {
  out.push('\npicks: none logged yet (kb-pick logs from now on)');
}

let lessons = 0;
try { lessons = fs.readFileSync(path.join(kb, 'lessons.md'), 'utf8').split('\n').filter(function (l) { return /^\s*-\s/.test(l); }).length; } catch (e) {}
if (lessons > 10) out.push('\nlessons.md has ' + lessons + ' lines (limit ~10): merge or drop old ones');

const big = results.filter(function (r) {
  try { return fs.readFileSync(r.entry.file, 'utf8').split('\n').length > 60; } catch (e) { return false; }
}).map(function (r) { return r.entry.meta.id + ' | .kb/' + r.entry.rel; });
section('long entries (over 60 lines)', big);

console.log(out.join('\n'));

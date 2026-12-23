import fs from 'fs';
import path from 'path';
import { findRoot, isInited, git, kbDir, parseEntry, asList, loadUsage } from './kb-lib.mjs';

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .kb/.lore/bin/kb-stats.mjs [TICKET] [--branch B] [--days N]');
  process.exit(2);
}

const argv = process.argv.slice(2);
let ticket = null;
let branch = null;
let days = 7;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--branch') branch = argv[++i];
  else if (argv[i] === '--days') days = parseInt(argv[++i], 10) || days;
  else if (argv[i].indexOf('--') === 0) usage('bad option ' + argv[i]);
  else ticket = argv[i];
}

const root = findRoot(process.cwd());
if (!isInited(root)) usage('repo not inited');
const sessions = loadUsage(root);
if (!sessions.length) {
  console.log('no usage recorded yet (the Stop hook writes .kb/.lore/usage/ after each turn)');
  process.exit(0);
}

const work = path.join(kbDir(root), '.work');
function readBrief(file) {
  try { const p = parseEntry(fs.readFileSync(file, 'utf8')); return p && p.meta; } catch (e) { return null; }
}
let brief = null;
if (ticket) {
  brief = readBrief(path.join(work, ticket + '.md'));
  if (!brief) usage('no brief .kb/.work/' + ticket + '.md');
} else if (!branch) {
  const cur = (git(root, ['branch', '--show-current']) || '').trim();
  let names = [];
  try { names = fs.readdirSync(work).filter(function (f) { return /^[^.]+\.md$/.test(f); }); } catch (e) {}
  names.forEach(function (f) {
    const m = readBrief(path.join(work, f));
    if (m && m.branch && String(m.branch) === cur) { brief = m; ticket = String(m.ticket || f.replace(/\.md$/, '')); }
  });
}
if (brief && brief.branch) branch = String(brief.branch);

const phases = asList(brief && brief.phase_log).filter(function (p) { return p && p.at; }).map(function (p) {
  return { phase: String(p.phase), at: Math.round(Date.parse(String(p.at)) / 1000) };
}).filter(function (p) { return p.at; }).sort(function (a, b) { return a.at - b.at; });

const now = Date.now() / 1000;
let reqs = [];
let tools = [];
let scope;
if (branch || phases.length) {
  sessions.forEach(function (s) {
    const touches = !branch || s.requests.some(function (r) { return r[1] === branch; });
    if (!touches) return;
    const from = phases.length ? phases[0].at : 0;
    const to = phases.length && phases[phases.length - 1].phase === 'done' ? phases[phases.length - 1].at : Infinity;
    const inWin = function (ts, br) { return phases.length ? ts >= from && ts <= to : br === branch; };
    reqs = reqs.concat(s.requests.filter(function (r) { return inWin(r[0], r[1]); }));
    tools = tools.concat(s.tools.filter(function (t) { return inWin(t[0], t[1]); }));
  });
  scope = (ticket ? ticket + ', ' : '') + (branch ? 'branch ' + branch : 'all branches') + (phases.length ? ', from the first phase_log time' : ', branch only (no phase_log)');
} else {
  const since = now - days * 86400;
  sessions.forEach(function (s) {
    reqs = reqs.concat(s.requests.filter(function (r) { return r[0] >= since; }));
    tools = tools.concat(s.tools.filter(function (t) { return t[0] >= since; }));
  });
  scope = 'all sessions, last ' + days + ' days, by branch';
}
(function dedupe() {
  const best = {};
  const order = [];
  reqs.forEach(function (r) {
    const key = r[8] ? r[3] + '|' + r[8] : r.slice(2, 8).concat([r[0]]).join('|');
    const size = r[4] + r[5] + r[6] + r[7];
    if (!best[key]) { order.push(key); best[key] = r; }
    else if (size > best[key][4] + best[key][5] + best[key][6] + best[key][7]) best[key] = r;
  });
  reqs = order.map(function (key) { return best[key]; });
})();
if (!reqs.length) { console.log('no usage for ' + scope); process.exit(0); }

function k(n) { return n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n); }
function sum(list) {
  const t = { n: list.length, input: 0, cw: 0, cr: 0, out: 0 };
  list.forEach(function (r) { t.input += r[4]; t.cw += r[5]; t.cr += r[6]; t.out += r[7]; });
  t.total = t.input + t.cw + t.cr + t.out;
  return t;
}
function line(label, t, all) {
  return label + ' | ' + k(t.total) + ' (' + Math.round(100 * t.total / all.total) + '%) | in ' + k(t.input) + ' | cache write ' + k(t.cw) +
    ' | cache read ' + k(t.cr) + ' | out ' + k(t.out) + ' | ' + t.n + ' calls';
}
function group(keyFn) {
  const g = {};
  reqs.forEach(function (r) { const key = keyFn(r); (g[key] = g[key] || []).push(r); });
  return Object.keys(g).map(function (key) { return { key: key, t: sum(g[key]) }; })
    .sort(function (a, b) { return b.t.total - a.t.total; });
}

const all = sum(reqs);
console.log('scope: ' + scope);
console.log(line('TOTAL', all, all));

if (phases.length) {
  console.log('\nby phase:');
  group(function (r) {
    let p = 'before ' + phases[0].phase;
    phases.forEach(function (ph) { if (r[0] >= ph.at) p = ph.phase; });
    return p;
  }).forEach(function (g) { console.log('  ' + line(g.key, g.t, all)); });
}
if (!branch) {
  console.log('\nby branch:');
  group(function (r) { return r[1] || '?'; }).slice(0, 8).forEach(function (g) { console.log('  ' + line(g.key, g.t, all)); });
}
console.log('\nby model:');
group(function (r) { return r[2]; }).forEach(function (g) { console.log('  ' + line(g.key, g.t, all)); });
console.log('\nby agent:');
group(function (r) { return r[3]; }).slice(0, 8).forEach(function (g) { console.log('  ' + line(g.key, g.t, all)); });

const ctx = reqs.map(function (r) { return r[4] + r[5] + r[6]; });
const maxCtx = Math.max.apply(null, ctx);
const big = ctx.filter(function (c) { return c > 150000; }).length;
console.log('\ncontext: max ' + k(maxCtx) + ' per call; ' + big + ' calls above 150k');

const top = tools.slice().sort(function (a, b) { return b[5] - a[5]; }).slice(0, 5).filter(function (t) { return t[5] > 8000; });
if (top.length) {
  console.log('\nlargest tool results (~chars/4 tokens, re-sent on every later call until compact):');
  top.forEach(function (t) { console.log('  ' + t[3] + ' | ~' + k(Math.round(t[5] / 4)) + ' tokens | ' + t[2] + ' | ' + new Date(t[0] * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'); });
}

const reads = {};
tools.filter(function (t) { return t[3] === 'Read' && t[4]; }).forEach(function (t) { reads[t[4]] = (reads[t[4]] || 0) + 1; });
const repeated = Object.keys(reads).filter(function (p) { return reads[p] >= 3; }).sort(function (a, b) { return reads[b] - reads[a]; });
if (repeated.length) {
  console.log('\nfiles read 3+ times (file names are not stored): ' + repeated.length + ' files, up to x' + reads[repeated[0]]);
}

const flags = [];
if (all.cw > 0.25 * all.cr && all.cw > 200000) flags.push('cache write is ' + Math.round(100 * all.cw / Math.max(all.cr, 1)) + '% of cache read: context was rebuilt often (compact, model switch, long idle, or edits to early context)');
if (big > 5) flags.push(big + ' calls ran with more than 150k context: compact earlier');
if (top.some(function (t) { return t[5] > 40000; })) flags.push('very large tool results: read by range, or run commands through kb-run');
if (repeated.length) flags.push('repeated reads of the same file');
const sizeS = brief && String(brief.size) === 'S';
const bOpus = phases.length ? reqs.filter(function (r) {
  let p = '';
  phases.forEach(function (ph) { if (r[0] >= ph.at) p = ph.phase; });
  return p === 'B' && r[3] === 'main' && /opus/.test(r[2]);
}).length : 0;
if (sizeS && bOpus > 10) flags.push('size S ticket, ' + bOpus + ' opus calls in Phase B: sonnet is usually enough');
if (flags.length) {
  console.log('\nflags:');
  flags.forEach(function (f) { console.log('  - ' + f); });
}

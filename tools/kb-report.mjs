import fs from 'fs';
import path from 'path';
import { findRoot, isInited, git, kbDir, parseEntry, asList, loadEntries, loadUsage } from './kb-lib.mjs';

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .kb/.lore/bin/kb-report.mjs --from YYYY-MM-DD --to YYYY-MM-DD');
  process.exit(2);
}

const argv = process.argv.slice(2);
let fromStr = null;
let toStr = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--from') fromStr = argv[++i];
  else if (argv[i] === '--to') toStr = argv[++i];
  else usage('bad option ' + argv[i]);
}
function day(s, end) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) usage('bad date ' + s);
  return end ? new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59, 999) : new Date(+m[1], +m[2] - 1, +m[3]);
}
const from = day(fromStr, false);
const to = day(toStr, true);
if (from > to) usage('--from is after --to');
const fromS = Math.floor(from.getTime() / 1000);
const toS = Math.floor(to.getTime() / 1000);

const root = findRoot(process.cwd());
if (!isInited(root)) usage('lore: .kb/lore.yaml not found');
const kb = kbDir(root);

function inRange(ms) { return ms >= from.getTime() && ms <= to.getTime(); }
function iso(ms) { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function pad(n) { return n < 10 ? '0' + n : String(n); }
function k(n) { return n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n); }

function title(body) {
  const lines = body.split(/\r?\n/);
  const pick = function (re) {
    for (let i = 0; i < lines.length; i++) { const m = re.exec(lines[i]); if (m) return m[1].trim(); }
    return '';
  };
  return pick(/^\s*-\s*(?:Vấn đề|Tiêu đề|Problem|Title)\s*:\s*(.+)$/i) || pick(/^\s*-\s+(.+)$/);
}
function section(body, name) {
  const re = new RegExp('^##\\s+' + name + '\\s*$', 'm');
  const m = re.exec(body);
  if (!m) return [];
  const rest = body.slice(m.index + m[0].length);
  const end = rest.search(/^##\s/m);
  return (end < 0 ? rest : rest.slice(0, end)).split(/\r?\n/).filter(function (l) { return /^\s*[-*]\s+\S/.test(l); });
}

const work = path.join(kb, '.work');
let names = [];
try { names = fs.readdirSync(work).filter(function (f) { return /^[^.]+\.md$/.test(f); }); } catch (e) {}
const tickets = [];
const branchToTicket = {};
names.forEach(function (f) {
  let parsed = null;
  try { parsed = parseEntry(fs.readFileSync(path.join(work, f), 'utf8')); } catch (e) {}
  if (!parsed) return;
  const meta = parsed.meta;
  const id = String(meta.ticket || f.replace(/\.md$/, ''));
  if (meta.branch) branchToTicket[String(meta.branch)] = id;
  const log = asList(meta.phase_log).filter(function (p) { return p && p.at; }).map(function (p) {
    return { phase: String(p.phase), at: Date.parse(p.at) };
  }).filter(function (p) { return !isNaN(p.at); }).sort(function (a, b) { return a.at - b.at; });
  const inside = log.filter(function (p) { return inRange(p.at); });
  const started = log.length ? log[0].at : null;
  const doneAt = log.filter(function (p) { return p.phase === 'done'; }).map(function (p) { return p.at; }).pop() || null;
  const before = log.filter(function (p) { return p.at <= to.getTime(); });
  const phaseAtEnd = before.length ? before[before.length - 1].phase : null;
  const activeDuring = inside.length > 0 || (phaseAtEnd && phaseAtEnd !== 'done' && started !== null && started <= to.getTime());
  if (!activeDuring) return;
  let status;
  if (doneAt && inRange(doneAt)) status = 'done';
  else if (phaseAtEnd === 'done') status = 'done-before';
  else status = 'open';
  if (status === 'done-before') return;
  tickets.push({
    id: id, status: status, phase: phaseAtEnd, type: meta.type || '', variant: meta.variant || '', size: meta.size || '',
    branch: meta.branch || '', base: meta.base || '', started: started, doneAt: doneAt,
    returnsToA: log.filter(function (p, i) { return i > 0 && p.phase === 'A'; }).length,
    deviations: section(parsed.body, '(?:Deviations|Sai lệch)').length,
    step: meta.step || '', title: title(parsed.body),
    phases: inside.map(function (p) { return p.phase + '@' + iso(p.at); }).join(', ')
  });
});
tickets.sort(function (a, b) { return (a.status === b.status ? 0 : a.status === 'done' ? -1 : 1) || ((a.started || 0) - (b.started || 0)); });

console.log('period: ' + fromStr + ' .. ' + toStr);
console.log('repo: ' + path.basename(root));
console.log('');
console.log('tickets (' + tickets.length + '):');
if (!tickets.length) console.log('- none');
tickets.forEach(function (t) {
  console.log('- ' + t.id + ' | ' + t.status + (t.status === 'open' ? ' (phase ' + t.phase + ')' : ' at ' + iso(t.doneAt)) +
    ' | ' + [t.type, t.variant, t.size].filter(Boolean).join('/') + ' | ' + t.title);
  console.log('  branch: ' + (t.branch || '-') + (t.base ? ' <- ' + t.base : '') + ' | started: ' + (t.started ? iso(t.started) : '-') +
    ' | phase changes in period: ' + (t.phases || 'none') + ' | returns to analysis: ' + t.returnsToA + ' | deviations: ' + t.deviations +
    (t.status === 'open' && t.step ? ' | step: ' + t.step : ''));
});

const email = git(root, ['config', 'user.email']);
console.log('');
let commits = [];
if (email) {
  const out = git(root, ['log', '--branches', '--remotes', '--tags', '--no-merges', '--author=' + email, '--since=' + from.toISOString(), '--format=%at\t%h\t%s']);
  commits = (out ? out.split('\n').filter(Boolean) : []).map(function (l) { return l.split('\t'); })
    .filter(function (c) { return inRange(+c[0] * 1000); })
    .sort(function (a, b) { return b[0] - a[0]; })
    .map(function (c) { return iso(+c[0] * 1000) + '\t' + c[1] + '\t' + c.slice(2).join('\t'); });
}
console.log('my commits (' + commits.length + (email ? '' : ', git user.email not set') + '):');
commits.slice(0, 60).forEach(function (c) { console.log('- ' + c.replace(/\t/g, ' | ')); });
if (commits.length > 60) console.log('- ... ' + (commits.length - 60) + ' more');

console.log('');
const kbChanged = loadEntries(root).filter(function (e) {
  try { return inRange(fs.statSync(e.file).mtime.getTime()); } catch (x) { return false; }
});
console.log('knowledge entries written or updated (' + kbChanged.length + '):');
kbChanged.forEach(function (e) { console.log('- ' + e.meta.id + ' | ' + (e.meta.topic || '') + ' | ' + (e.meta.summary || '')); });

console.log('');
const byTicket = {};
let total = 0;
loadUsage(root).forEach(function (s) {
  (s.requests || []).forEach(function (r) {
    if (r[0] < fromS || r[0] > toS) return;
    const t = r[4] + r[5] + r[6] + r[7];
    total += t;
    const key = branchToTicket[r[1]] || 'other';
    byTicket[key] = (byTicket[key] || 0) + t;
  });
});
console.log('tokens: ' + k(total) + (total ? ' (' + Object.keys(byTicket).sort(function (a, b) { return byTicket[b] - byTicket[a]; })
  .map(function (x) { return x + ' ' + k(byTicket[x]); }).join(', ') + ')' : ''));

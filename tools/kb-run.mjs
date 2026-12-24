import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { findRoot, isInited, kbDir, git, gitBash } from './kb-lib.mjs';

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .kb/.lore/bin/kb-run.mjs <name> [--baseline <name>] [--max N] -- <command...>');
  process.exit(2);
}

const argv = process.argv.slice(2);
const root = findRoot(process.cwd());
if (!isInited(root)) usage('lore: .kb/lore.yaml not found');

const sep = argv.indexOf('--');
if (sep < 1 || sep === argv.length - 1) usage();
const head = argv.slice(0, sep);
const cmd = argv.slice(sep + 1);
const name = head[0];
if (!/^[\w.-]+$/.test(name)) usage('bad name ' + name);
let baseline = null;
let max = 30;
for (let i = 1; i < head.length; i++) {
  if (head[i] === '--baseline' && head[i + 1]) baseline = head[++i];
  else if (head[i] === '--max' && head[i + 1]) max = parseInt(head[++i], 10) || 30;
  else usage('bad option ' + head[i]);
}

function runsDir() {
  let dir = path.join(kbDir(root), '.lore', 'runs');
  const gitDir = git(root, ['rev-parse', '--git-dir']);
  const common = git(root, ['rev-parse', '--git-common-dir']);
  if (gitDir && common && path.resolve(root, gitDir) !== path.resolve(root, common)) dir = path.join(dir, path.basename(root));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const dir = runsDir();
const logFile = path.join(dir, name + '.log');
const jsonFile = path.join(dir, name + '.json');
const fd = fs.openSync(logFile, 'w');
const t0 = Date.now();
const winShell = process.platform === 'win32' ? (gitBash() || true) : null;
const res = cmd.length === 1 || winShell
  ? spawnSync(cmd.length === 1 ? cmd[0] : cmd.map(function (a) { return /^[\w@%+=:,.\/-]+$/.test(a) ? a : '"' + a.replace(/(["\\$`])/g, '\\$1') + '"'; }).join(' '), { cwd: process.cwd(), shell: winShell || true, stdio: ['ignore', fd, fd], env: Object.assign({}, process.env, { FORCE_COLOR: '0', CI: process.env.CI || '1' }) })
  : spawnSync(cmd[0], cmd.slice(1), { cwd: process.cwd(), stdio: ['ignore', fd, fd], env: Object.assign({}, process.env, { FORCE_COLOR: '0', CI: process.env.CI || '1' }) });
fs.closeSync(fd);
const secs = ((Date.now() - t0) / 1000).toFixed(1);
const code = res.error ? 127 : (res.status == null ? 1 : res.status);

const raw = fs.readFileSync(logFile, 'utf8').replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');
const lines = raw.split(/\r?\n/);

const keys = [];
const summary = [];
const detail = {};
function addKey(k, more) {
  if (keys.indexOf(k) < 0) keys.push(k);
  if (more && more.length && !detail[k]) detail[k] = more;
}
function shown(p) {
  const abs = path.resolve(process.cwd(), p);
  return abs.indexOf(root + path.sep) === 0 ? path.relative(root, abs).split(path.sep).join('/') : p;
}

let eslintFile = null;
lines.forEach(function (line, i) {
  let m;
  if (/^\s*(Tests|Test Suites|Test Files|Snapshots):\s/.test(line) || /^\s*Tests\s+\d/.test(line)) summary.push(line.trim());
  else if (/^\s*\d+ (passing|failing|pending)\b/.test(line)) summary.push(line.trim());
  else if (/^\s*✖ \d+ problems?/.test(line) || /^Found \d+ errors?/.test(line)) summary.push(line.trim());

  if ((m = /^\s*FAIL\s+(\S+)/.exec(line))) addKey("FAIL " + m[1]);
  if ((m = /^(\s*)● (.+?)\s*$/.exec(line)) && !/^Console$/.test(m[2])) {
    const indent = m[1].length;
    const block = [];
    for (let j = i + 1; j < lines.length && block.length < 8; j++) {
      const l = lines[j];
      if (!l.trim()) continue;
      const ind = l.length - l.replace(/^\s+/, "").length;
      if (ind <= indent || /^\s*●/.test(l)) break;
      block.push(l);
    }
    addKey("● " + m[2], block);
  }
  if ((m = /^\s*(?:×|✗|✕)\s+(.+?)(?:\s+\d+m?s)?\s*$/.exec(line))) addKey("✕ " + m[1]);
  if ((m = /^\s+\d+\) (.+)$/.exec(line)) && /\d+ failing/.test(raw)) addKey("mocha " + m[1].trim());
  if ((m = /^(.+?)[(:](\d+)[,:](\d+)\)?:? -? ?error (TS\d+): (.+)$/.exec(line))) {
    addKey("tsc " + shown(m[1].trim()) + " " + m[4] + " " + m[5].trim(), [line]);
  }
  if (!/^\s/.test(line) && /^(\/|[A-Za-z]:\\|\.{0,2}\/?[\w@.-]+\/).*\.\w+$/.test(line.trim())) eslintFile = line.trim();
  if (eslintFile && (m = /^\s+\d+:\d+\s+(error|warning)\s+(.+?)\s{2,}(\S+)\s*$/.exec(line)) && m[1] === "error") {
    addKey("eslint " + shown(eslintFile) + " " + m[3] + " " + m[2], [eslintFile + " " + line.trim()]);
  }
});

if (!keys.length && code !== 0) {
  const ai = lines.findIndex(function (l) { return /^\s*(?:Uncaught )?AssertionError\b/.test(l); });
  if (ai >= 0) {
    const at = lines.slice(ai + 1).find(function (l) { return /^\s+at .+[\\/][^\\/]+:\d+:\d+\)?\s*$/.test(l) && !/node:internal|internal[\\/]/.test(l); });
    const loc = at ? at.replace(/^.*?([^\\/(\s]+:\d+):\d+\)?\s*$/, "$1") : "";
    addKey("assert " + (loc || lines[ai].trim().slice(0, 80)), lines.slice(ai, ai + 6));
  }
}

let generic = [];
if (!keys.length && code !== 0) {
  generic = lines.filter(function (l) { return /\b(error|failed|failure|exception)\b/i.test(l); }).slice(0, 15);
  if (!generic.length) generic = lines.filter(function (l) { return l.trim(); }).slice(-15);
}

const record = { name: name, cmd: cmd.join(' '), cwd: path.relative(root, process.cwd()) || '.', exit: code, seconds: Number(secs), head: git(root, ['rev-parse', '--short=12', 'HEAD']), keys: keys, summary: summary };
fs.writeFileSync(jsonFile, JSON.stringify(record, null, 2) + '\n');

let focus = keys;
const out = [];
out.push('[' + name + '] exit ' + code + ' in ' + secs + 's, ' + lines.length + ' lines → ' + path.relative(process.cwd(), logFile));
if (res.error) out.push('spawn error: ' + res.error.message);
summary.slice(-6).forEach(function (s) { out.push('  ' + s); });

if (baseline) {
  let base = null;
  try { base = JSON.parse(fs.readFileSync(path.join(dir, baseline + '.json'), 'utf8')); } catch (e) {}
  if (!base) {
    out.push('baseline "' + baseline + '" not found in ' + path.relative(process.cwd(), dir));
  } else {
    const added = keys.filter(function (k) { return base.keys.indexOf(k) < 0; });
    focus = added;
    const fixed = base.keys.filter(function (k) { return keys.indexOf(k) < 0; });
    out.push('vs baseline ' + baseline + ' (exit ' + base.exit + ', ' + base.keys.length + ' failures): ' + added.length + ' new, ' + fixed.length + ' gone, ' + (keys.length - added.length) + ' still failing');
    added.slice(0, max).forEach(function (k) { out.push('  NEW  ' + k); });
    if (added.length > max) out.push('  ... ' + (added.length - max) + ' more new');
    fixed.slice(0, 10).forEach(function (k) { out.push('  GONE ' + k); });
    if (!added.length && code !== 0 && base.exit === 0) out.push('  exit changed 0 → ' + code + ' but no new failure parsed; read the log');
  }
} else if (keys.length) {
  out.push(keys.length + ' failures:');
  keys.slice(0, max).forEach(function (k) { out.push('  ' + k); });
  if (keys.length > max) out.push('  ... ' + (keys.length - max) + ' more');
}

const shownLines = [];
focus.forEach(function (k) {
  (detail[k] || []).forEach(function (l) { if (shownLines.length < 25) shownLines.push(l); });
});
generic.forEach(function (l) { if (shownLines.length < 25) shownLines.push(l); });
if (code !== 0 && shownLines.length) {
  out.push('details:');
  shownLines.forEach(function (l) { out.push('  | ' + l.slice(0, 240)); });
}
console.log(out.join('\n'));
process.exit(code);

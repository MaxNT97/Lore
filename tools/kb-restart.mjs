import fs from 'fs';
import path from 'path';
import { findRoot, kbDir, git, parseEntry } from './kb-lib.mjs';

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: node .kb/.lore/bin/kb-restart.mjs <ticket> [--apply]');
  process.exit(2);
}

const argv = process.argv.slice(2);
let ticket = '';
let apply = false;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--apply') apply = true;
  else if (argv[i][0] === '-') usage('bad option ' + argv[i]);
  else if (!ticket) ticket = argv[i];
  else usage('one ticket at a time');
}
if (!ticket) usage();
if (/[\/\\]|^\.+$/.test(ticket)) usage('bad ticket key ' + ticket);

const root = findRoot(process.cwd());
const kb = kbDir(root);
const work = path.join(kb, '.work');
let names = [];
try { names = fs.readdirSync(work); } catch (e) {}

const mine = names.filter(function (n) { return n === ticket || n === ticket + '.md' || n.indexOf(ticket + '.') === 0; });
if (!mine.length) {
  const keys = names.filter(function (n) { return /^[^.]+\.md$/.test(n); }).map(function (n) { return n.replace(/\.md$/, ''); });
  console.log('no files for ' + ticket + ' in .kb/.work');
  console.log('tickets with a brief: ' + (keys.join(', ') || '-'));
  process.exit(1);
}

let meta = {};
try { meta = (parseEntry(fs.readFileSync(path.join(work, ticket + '.md'), 'utf8')) || {}).meta || {}; } catch (e) {}
console.log('ticket: ' + ticket + ' | phase: ' + (meta.phase || '?') + (meta.step ? ' | step: ' + meta.step : ''));
const branch = String(meta.branch || '');
if (branch) {
  const exists = (git(root, ['branch', '--list', branch]) || '').trim() !== '';
  const current = (git(root, ['rev-parse', '--abbrev-ref', 'HEAD']) || '').trim();
  console.log('branch: ' + branch + (exists ? ' (exists' + (current === branch ? ', checked out' : '') + ')' : ' (not found locally)') + ' | not touched');
} else {
  console.log('branch: none recorded');
}
const dirty = (git(root, ['status', '--short']) || '').split('\n').filter(Boolean).length;
console.log('working tree: ' + (dirty ? dirty + ' changed files' : 'clean') + ' | not touched');

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const rel = path.join('.backup', stamp + '-' + ticket, '.work');
console.log((apply ? 'moved' : 'would move') + ' to .kb/' + rel + '/:');
mine.forEach(function (n) { console.log('  .kb/.work/' + n); });
if (!apply) { console.log('(dry run; add --apply)'); process.exit(0); }

const dest = path.join(kb, rel);
fs.mkdirSync(dest, { recursive: true });
mine.forEach(function (n) { fs.renameSync(path.join(work, n), path.join(dest, n)); });
console.log('restore: move the files back from .kb/' + rel + '/ into .kb/.work/');

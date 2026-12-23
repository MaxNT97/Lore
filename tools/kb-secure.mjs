import fs from 'fs';
import path from 'path';
import { findRoot, kbDir, git, stampAiDecisions } from './kb-lib.mjs';

export const STANDARD = ['.env', '.env.*', '.npmrc', '.yarnrc.yml', '.netrc', '.git-credentials', '*.pem', '*.key',
  '*.p12', '*.pfx', '*.jks', '*.keystore', 'id_rsa*', 'id_ed25519*', 'credentials*', 'secrets.*', '*.secret*',
  'service-account*.json'];

const SKIP_DIR = /(^|\/)(node_modules|bower_components|dist|build|out|release|coverage|vendor|\.git|\.kb|\.cache|\.next|\.nuxt|tmp|temp|logs?)(\/|$)/;
const SAMPLE = /\.(example|sample|template|dist|defaults?)(\.|$)/i;
const DOC = /\.(md|mdx|txt|rst|html?)$/i;
const DATA = /\.(json|jsonc|ya?ml|ini|conf|cfg|properties|plist|toml|xml|env|txt|keys?|crt|cer|der)$/i;
const NOT_SECRET_DIR = /(^|\/)(\.vscode|\.idea|\.agents|\.codex|\.cursor|\.continue|\.roo|\.gemini|\.windsurf|\.github|\.gitlab|gitlabci|\.circleci|ci)(\/|$)/i;
const NAME_HINT = /(secret|token|credential|passw|apikey|api[-_]key|private[-_]?key|signing|keystore|\bauth\b|\.auth\.|cert)/i;
const SECRET_DIR = /^(\.?secrets?|\.?keys?|certs?|certificates|credentials|\.ssh|private|signing|keystores?)$/i;
const ENV_CONFIG = /(^|[.\-_])(prod|production|staging|local)\.[a-z]+$/i;

function globToRe(g) {
  return new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
}
const STANDARD_RE = STANDARD.map(globToRe);

function classify(rel, ignored) {
  if (SKIP_DIR.test(rel) || /^\.claude\//.test(rel)) return null;
  const secretDirAllowed = !NOT_SECRET_DIR.test(rel);
  const base = path.posix.basename(rel);
  if (SAMPLE.test(base)) return null;
  for (let i = 0; i < STANDARD.length; i++) {
    if (STANDARD_RE[i].test(base)) return { kind: 'standard', reason: 'standard pattern ' + STANDARD[i] };
  }
  if (DOC.test(base) || !secretDirAllowed || !DATA.test(base)) return null;
  if (NAME_HINT.test(base)) return { kind: 'candidate', reason: 'config file whose name suggests credentials' };
  if (ENV_CONFIG.test(base)) return { kind: 'candidate', reason: 'environment-specific config' };
  if (ignored && /(config|settings|conf)/i.test(base)) return { kind: 'candidate', reason: 'local config' };
  return null;
}

function listFiles(root, args) {
  const out = git(root, args);
  return out ? out.split('\n').filter(Boolean) : [];
}

function scan(root) {
  const seen = {};
  const rows = [];
  function add(rel, ignored) {
    if (seen[rel]) return;
    seen[rel] = true;
    if (/\/$/.test(rel)) {
      const dir = rel.replace(/\/$/, '');
      if (!SKIP_DIR.test(rel) && SECRET_DIR.test(path.posix.basename(dir))) rows.push(['candidate', dir + '/**', 'directory whose name suggests keys or certificates, git-ignored']);
      return;
    }
    const c = classify(rel, ignored);
    if (c) rows.push([c.kind, rel, c.reason + (ignored ? ', git-ignored' : '')]);
  }
  listFiles(root, ['ls-files', '-co', '--exclude-standard']).forEach(function (f) { add(f, false); });
  listFiles(root, ['ls-files', '-oi', '--exclude-standard', '--directory']).forEach(function (f) { add(f, true); });
  rows.sort(function (a, b) { return a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : (a[0] === 'standard' ? -1 : 1); });
  console.log('default patterns: ' + STANDARD.join(' '));
  if (!rows.length) { console.log('no sensitive files found by name'); return; }
  rows.forEach(function (r) { console.log(r.join('\t')); });
}

export function toRule(p) {
  p = String(p).trim().replace(/^\.\//, '');
  if (!p) return null;
  if (p.indexOf('/') >= 0 && p[0] !== '/' && p.slice(0, 2) !== '**') p = '/' + p;
  return p;
}

function settingsPath(root) { return path.join(root, '.claude', 'settings.local.json'); }
function ownedPath(root) { return path.join(kbDir(root), '.lore', 'security-rules.json'); }

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}

function writeRules(root, patterns) {
  const file = settingsPath(root);
  let settings = {};
  if (fs.existsSync(file)) {
    settings = readJson(file, null);
    if (!settings) { console.error('lore: .claude/settings.local.json is not valid JSON; not changed'); process.exit(1); }
  }
  const owned = readJson(ownedPath(root), []);
  const perms = settings.permissions || {};
  const mine = [];
  patterns.forEach(function (p) {
    const r = toRule(p);
    if (!r) return;
    ['Read(' + r + ')', 'Edit(' + r + ')'].forEach(function (x) { if (mine.indexOf(x) < 0) mine.push(x); });
  });
  let ask = (perms.ask || []).filter(function (r) { return owned.indexOf(r) < 0; });
  const added = mine.filter(function (x) { return ask.indexOf(x) < 0; });
  ask = ask.concat(added);
  if (ask.length) perms.ask = ask; else delete perms.ask;
  if (Object.keys(perms).length) settings.permissions = perms; else delete settings.permissions;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(settings, null, 2) + '\n');
  fs.mkdirSync(path.dirname(ownedPath(root)), { recursive: true });
  if (added.length) fs.writeFileSync(ownedPath(root), JSON.stringify(added, null, 2) + '\n');
  else { try { fs.unlinkSync(ownedPath(root)); } catch (e) {} }
  try {
    const y = fs.readFileSync(path.join(kbDir(root), 'lore.yaml'), 'utf8');
    if (/path:\s*\.claude\/settings\.local\.json[^\n]*lore's ask rules/.test(y)) stampAiDecisions(root, ['.claude/settings.local.json']);
  } catch (e) {}
  return mine;
}

function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const root = findRoot(process.cwd());
  if (!root) { console.error('lore: not inside a git repository'); process.exit(2); }
  if (cmd === 'scan') return scan(root);
  if (cmd === 'apply') {
    const mine = writeRules(root, argv.slice(1));
    console.log('ask rules owned by lore: ' + mine.length);
    mine.forEach(function (r) { console.log('- ' + r); });
    return;
  }
  if (cmd === 'remove') { writeRules(root, []); console.log('lore ask rules removed'); return; }
  if (cmd === 'list') { readJson(ownedPath(root), []).forEach(function (r) { console.log(r); }); return; }
  console.error('usage: kb-secure.mjs scan | apply <pattern...> | remove | list');
  process.exit(2);
}

if (/kb-secure\.mjs$/.test(process.argv[1] || '')) main();

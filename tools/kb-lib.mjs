import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import crypto from 'crypto';
import os from 'os';

export function git(cwd, args) {
  try {
    return execFileSync('git', args, {
      cwd: cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024
    }).replace(/\s+$/, '');
  } catch (e) {
    return null;
  }
}

export function findRoot(start) {
  const top = git(start || process.cwd(), ['rev-parse', '--show-toplevel']);
  return top ? path.resolve(top) : top;
}

export function gitBash() {
  if (process.platform !== 'win32') return null;
  const env = process.env;
  const list = [env.CLAUDE_CODE_GIT_BASH_PATH];
  [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs')].forEach(function (d) {
    if (d) list.push(path.join(d, 'Git', 'bin', 'bash.exe'));
  });
  for (let i = 0; i < list.length; i++) { if (list[i] && fs.existsSync(list[i])) return list[i]; }
  return null;
}

function managedSettingsFile() {
  if (process.platform === 'darwin') return '/Library/Application Support/ClaudeCode/managed-settings.json';
  if (process.platform === 'win32') return path.join(process.env.ProgramFiles || 'C:\\Program Files', 'ClaudeCode', 'managed-settings.json');
  return '/etc/claude-code/managed-settings.json';
}

export function kbDir(root) {
  return path.join(root, '.kb');
}

export function isInited(root) {
  return !!root && fs.existsSync(path.join(root, '.kb', 'lore.yaml'));
}

export function listEntryFiles(kb) {
  const out = [];
  const index = path.join(kb, 'INDEX.md');
  (function walk(dir) {
    fs.readdirSync(dir).sort().forEach(function (name) {
      if (name.charAt(0) === '.') return;
      const p = path.join(dir, name);
      const st = fs.statSync(p);
      if (st.isDirectory()) walk(p);
      else if (/\.md$/.test(name) && p !== index) out.push(p);
    });
  })(kb);
  return out;
}

function unquote(s) {
  s = s.trim();
  if (s.length >= 2 && s.charAt(0) === '"' && s.charAt(s.length - 1) === '"') {
    try { return JSON.parse(s); } catch (e) { return s.slice(1, -1); }
  }
  if (s.length >= 2 && s.charAt(0) === "'" && s.charAt(s.length - 1) === "'") {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
}

function splitFlow(s) {
  const parts = [];
  let cur = '';
  let quote = null;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charAt(i);
    if (quote) {
      if (ch === quote) quote = null;
      cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === '[' || ch === '{') {
      depth++;
      cur += ch;
    } else if (ch === ']' || ch === '}') {
      depth--;
      cur += ch;
    } else if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  return parts.map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; });
}

function parseValue(v) {
  v = v.trim();
  if (v.charAt(0) === '[' && v.charAt(v.length - 1) === ']') {
    return splitFlow(v.slice(1, -1)).map(parseValue);
  }
  if (v.charAt(0) === '{' && v.charAt(v.length - 1) === '}') {
    const o = {};
    splitFlow(v.slice(1, -1)).forEach(function (kv) {
      const i = kv.indexOf(':');
      if (i > 0) o[kv.slice(0, i).trim()] = parseValue(kv.slice(i + 1));
    });
    return o;
  }
  return unquote(v);
}

export function parseEntry(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(text);
  if (!m) return null;
  const meta = {};
  let key = null;
  m[1].split(/\r?\n/).forEach(function (line) {
    if (!line.trim() || /^\s*#/.test(line)) return;
    const item = /^\s*-\s+(.*)$/.exec(line);
    if (item && key) {
      if (!Array.isArray(meta[key])) meta[key] = [];
      const body = item[1].trim();
      const blockKv = /^([A-Za-z_][\w-]*):\s+(.*)$/.exec(body);
      if (blockKv && body.charAt(0) !== '{') {
        const o = {};
        o[blockKv[1]] = parseValue(blockKv[2]);
        meta[key].push(o);
      } else {
        meta[key].push(parseValue(body));
      }
      return;
    }
    const top = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (top) {
      key = top[1];
      meta[key] = top[2].trim() === '' ? '' : parseValue(top[2]);
      return;
    }
    const nested = /^\s+([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (nested && key && Array.isArray(meta[key])) {
      const last = meta[key][meta[key].length - 1];
      if (last && typeof last === 'object') last[nested[1]] = parseValue(nested[2]);
    }
  });
  return { meta: meta, body: m[2] };
}

function fmt(v, inFlow) {
  const s = v == null ? '' : String(v);
  const risky = /^[\[\]{}'"&*!|>%@`#,?-]|: | #|^\s|\s$/.test(s) || (inFlow && /[,\[\]{}]/.test(s));
  return s === '' || risky ? JSON.stringify(s) : s;
}

function fmtList(arr) {
  return '[' + arr.map(function (x) { return fmt(x, true); }).join(', ') + ']';
}

function fmtMap(o) {
  return '{' + Object.keys(o).map(function (k) { return k + ': ' + fmt(o[k], true); }).join(', ') + '}';
}

const ORDER = ['id', 'topic', 'summary', 'tickets', 'verified_at', 'sources', 'deps'];

export function serializeEntry(meta, body) {
  const keys = ORDER.filter(function (k) { return k in meta; })
    .concat(Object.keys(meta).filter(function (k) { return ORDER.indexOf(k) < 0; }));
  const lines = ['---'];
  keys.forEach(function (k) {
    const v = meta[k];
    if (Array.isArray(v)) {
      const objects = v.some(function (x) { return x && typeof x === 'object'; });
      if (!objects || v.length === 0) {
        lines.push(k + ': ' + fmtList(v));
      } else {
        lines.push(k + ':');
        v.forEach(function (x) {
          lines.push('  - ' + (x && typeof x === 'object' ? fmtMap(x) : fmt(x, false)));
        });
      }
    } else if (v && typeof v === 'object') {
      lines.push(k + ': ' + fmtMap(v));
    } else {
      lines.push(k + ': ' + fmt(v, false));
    }
  });
  lines.push('---');
  return lines.join('\n') + '\n' + (body || '');
}

export function asList(v) {
  if (Array.isArray(v)) return v;
  if (v == null || v === '') return [];
  return [v];
}

export function loadEntries(root) {
  const kb = kbDir(root);
  return listEntryFiles(kb).map(function (file) {
    const parsed = parseEntry(fs.readFileSync(file, 'utf8'));
    if (!parsed || !parsed.meta.id) return null;
    parsed.file = file;
    parsed.rel = path.relative(kb, file).split(path.sep).join('/');
    parsed.meta.sources = asList(parsed.meta.sources).filter(function (s) { return s && typeof s === 'object' && s.path; });
    parsed.meta.deps = asList(parsed.meta.deps);
    parsed.meta.tickets = asList(parsed.meta.tickets);
    return parsed;
  }).filter(Boolean);
}

export function loadDomains(root) {
  let text = '';
  try { text = fs.readFileSync(path.join(kbDir(root), 'lore.yaml'), 'utf8'); } catch (e) { return []; }
  const parsed = parseEntry('---\n' + text.replace(/\s+#\s.*$/gm, '') + '\n---\n');
  return asList(parsed && parsed.meta.domains).map(function (d) {
    if (d && typeof d === 'object') {
      return { name: String(d.name || ''), paths: asList(d.paths).map(String).filter(Boolean) };
    }
    return { name: String(d), paths: [] };
  }).filter(function (d) { return d.name; });
}

export function writeEntry(entry) {
  fs.writeFileSync(entry.file, serializeEntry(entry.meta, entry.body));
}

export function objectIds(root, paths, rev) {
  rev = rev || 'HEAD';
  const uniq = Array.from(new Set(paths));
  const res = {};
  if (!uniq.length) return res;
  let out = '';
  try {
    out = execFileSync('git', ['cat-file', '--batch-check'], {
      cwd: root,
      input: uniq.map(function (p) { return rev + ':' + p; }).join('\n') + '\n',
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024
    });
  } catch (e) {
    return res;
  }
  const lines = out.split('\n');
  uniq.forEach(function (p, i) {
    const first = (lines[i] || '').split(' ')[0];
    res[p] = /^[0-9a-f]{40,64}$/.test(first) && !/ missing$/.test(lines[i]) ? first : null;
  });
  return res;
}

function renamesSince(root, from) {
  const map = {};
  if (!from) return map;
  const out = git(root, ['diff', '--name-status', '-z', '-M', '--diff-filter=R', from, 'HEAD']);
  if (!out) return map;
  const f = out.split('\0');
  for (let i = 0; i + 2 < f.length; i += 3) {
    if (f[i].charAt(0) === 'R') map[f[i + 1]] = f[i + 2];
  }
  return map;
}

function followRename(root, oldPath) {
  let cur = oldPath;
  for (let hop = 0; hop < 5; hop++) {
    const commit = git(root, ['log', '--diff-filter=D', '--format=%H', '-n', '1', 'HEAD', '--', cur]);
    if (!commit) return null;
    const out = git(root, ['show', '-M', '--name-status', '-z', '--format=', commit]);
    if (!out) return null;
    const f = out.replace(/^[\s\0]+/, '').split('\0');
    let next = null;
    for (let i = 0; i + 2 < f.length; i++) {
      if (f[i].charAt(0) === 'R' && f[i + 1] === cur) { next = f[i + 2]; break; }
    }
    if (!next) return null;
    if (objectIds(root, [next])[next]) return next;
    cur = next;
  }
  return null;
}

let lockCache = null;
function readLock(root) {
  if (lockCache && lockCache.root === root) return lockCache.data;
  let data = null;
  try { data = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8')); } catch (e) {}
  lockCache = { root: root, data: data };
  return data;
}

export function splitDep(dep) {
  const s = String(dep);
  const at = s.lastIndexOf('@');
  if (at <= 0) return { name: s, version: '' };
  return { name: s.slice(0, at), version: s.slice(at + 1) };
}

export function depVersion(root, name) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'node_modules', name, 'package.json'), 'utf8')).version || null;
  } catch (e) {}
  const lock = readLock(root);
  if (lock) {
    const p = lock.packages && lock.packages['node_modules/' + name];
    if (p && p.version) return p.version;
    const d = lock.dependencies && lock.dependencies[name];
    if (d && d.version) return d.version;
  }
  return null;
}

export function checkEntries(root, entries) {
  const allPaths = [];
  entries.forEach(function (e) {
    e.meta.sources.forEach(function (s) { allPaths.push(s.path); });
  });
  const head = objectIds(root, allPaths);
  const renameCache = {};
  const results = [];
  entries.forEach(function (e) {
    const notes = [];
    let changed = 0;
    let broken = 0;
    let moved = false;
    e.meta.sources.forEach(function (s) {
      let cur = head[s.path];
      if (cur == null) {
        const from = String(e.meta.verified_at || '');
        if (!(from in renameCache)) renameCache[from] = renamesSince(root, from);
        const next = renameCache[from][s.path] || followRename(root, s.path);
        const nextId = next ? objectIds(root, [next])[next] : null;
        if (next && nextId) {
          notes.push('renamed ' + s.path + ' -> ' + next);
          s.path = next;
          moved = true;
          cur = nextId;
        } else {
          broken++;
          notes.push('missing ' + s.path);
          return;
        }
      }
      if (cur !== s.blob) {
        changed++;
        notes.push('changed ' + s.path);
      }
    });
    e.meta.deps.forEach(function (d) {
      const dep = splitDep(d);
      const cur = depVersion(root, dep.name);
      if (cur !== dep.version) {
        changed++;
        notes.push('dep ' + dep.name + ' ' + dep.version + ' -> ' + (cur || '?'));
      }
    });
    const status = broken ? 'broken' : changed ? 'stale(' + changed + ')' : 'fresh';
    results.push({ entry: e, status: status, notes: notes, moved: moved });
  });
  return results;
}

function cell(s) {
  return String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
}

export function writeIndex(root, results) {
  const sorted = results.slice().sort(function (a, b) {
    const ta = String(a.entry.meta.topic || '');
    const tb = String(b.entry.meta.topic || '');
    if (ta !== tb) return ta < tb ? -1 : 1;
    return String(a.entry.meta.id) < String(b.entry.meta.id) ? -1 : 1;
  });
  const sha = git(root, ['rev-parse', '--short=12', 'HEAD']) || '?';
  const lines = [
    '# KB index',
    '',
    'Status checked at ' + sha + '. Refresh: `node .kb/.lore/bin/kb-check.mjs`',
    '',
    'id | topic | summary | status',
    '--- | --- | --- | ---'
  ];
  sorted.forEach(function (r) {
    const m = r.entry.meta;
    lines.push('[' + cell(m.id) + '](' + r.entry.rel + ') | ' + cell(m.topic) + ' | ' + cell(m.summary) + ' | ' + r.status);
  });
  fs.writeFileSync(path.join(kbDir(root), 'INDEX.md'), lines.join('\n') + '\n');
}

export function runCheck(root) {
  const entries = loadEntries(root);
  const results = checkEntries(root, entries);
  results.forEach(function (r) { if (r.moved) writeEntry(r.entry); });
  writeIndex(root, results);
  return results;
}

function sameFile(a, b) {
  try { return fs.readFileSync(a).equals(fs.readFileSync(b)); } catch (e) { return false; }
}

function copyDir(src, dest, filter) {
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dest, { recursive: true });
  let n = 0;
  fs.readdirSync(src).forEach(function (name) {
    if (!filter(name)) return;
    const s = path.join(src, name);
    const d = path.join(dest, name);
    if (fs.statSync(s).isFile() && !sameFile(s, d)) {
      fs.copyFileSync(s, d);
      n++;
    }
  });
  return n;
}

export function syncKit(root, pluginRoot) {
  const lore = path.join(kbDir(root), '.lore');
  let n = copyDir(path.join(pluginRoot, 'tools'), path.join(lore, 'bin'), function (f) { return /^kb-.*\.mjs$/.test(f); });
  try {
    fs.readdirSync(path.join(lore, 'bin')).forEach(function (f) {
      if (/^kb-.*\.mjs$/.test(f) && !fs.existsSync(path.join(pluginRoot, 'tools', f))) fs.unlinkSync(path.join(lore, 'bin', f));
    });
  } catch (e) {}
  n += copyDir(path.join(pluginRoot, 'skills', 'start', 'references'), path.join(lore, 'refs'), function (f) { return /\.md$/.test(f); });
  let version = '';
  try { version = JSON.parse(fs.readFileSync(path.join(pluginRoot, '.claude-plugin', 'plugin.json'), 'utf8')).version || ''; } catch (e) {}
  fs.writeFileSync(path.join(lore, 'VERSION'), version + '\n');
  return n;
}

const AI_FILES = ['CLAUDE.md', 'CLAUDE.local.md', 'AGENTS.md', 'AGENTS.local.md', 'GEMINI.md', '.mcp.json', '.aiignore',
  '.cursorrules', '.windsurfrules', '.clinerules', '.github/copilot-instructions.md',
  '.claude/settings.json', '.claude/settings.local.json'];
const AI_CHILD_DIRS = ['.claude/skills', '.claude/agents', '.claude/commands', '.cursor/rules', '.cursor/skills',
  '.github/instructions', '.windsurf/rules'];
const AI_DEEP_DIRS = ['.claude/rules'];
const AI_WHOLE_DIRS = ['.agents', '.codex', '.continue', '.roo', '.gemini', '.claude/hooks'];

function walkFiles(abs, rel, depth, out) {
  let names = [];
  try { names = fs.readdirSync(abs); } catch (e) { return; }
  names.sort().forEach(function (n) {
    if (n === '.DS_Store') return;
    const a = path.join(abs, n);
    const r = rel + '/' + n;
    let st;
    try { st = fs.statSync(a); } catch (e) { return; }
    if (st.isDirectory()) { if (depth > 0) walkFiles(a, r, depth - 1, out); }
    else out.push(r);
  });
}

function aiLoad(p, imported) {
  if (imported[p]) return 'auto';
  if (/^\.claude\/(settings(\.local)?\.json|hooks)/.test(p)) return 'hook';
  if (/(^|\/)CLAUDE(\.local)?\.md$/.test(p) || /^\.claude\/(rules|skills|agents|commands)\//.test(p) || p === '.mcp.json') return 'auto';
  return 'on-read';
}

export function scanAiResources(root) {
  const found = [];
  function exists(p) { try { return fs.statSync(path.join(root, p)); } catch (e) { return null; } }
  AI_FILES.forEach(function (p) { const st = exists(p); if (st && st.isFile()) found.push(p); });
  (git(root, ['ls-files', '--', '*/CLAUDE.md', '*/AGENTS.md']) || '').split('\n').filter(Boolean).forEach(function (p) {
    const inWhole = AI_WHOLE_DIRS.some(function (d) { return p.indexOf(d + '/') === 0; });
    if (!inWhole && found.indexOf(p) < 0) found.push(p);
  });
  AI_CHILD_DIRS.forEach(function (d) {
    const st = exists(d);
    if (!st || !st.isDirectory()) return;
    fs.readdirSync(path.join(root, d)).sort().forEach(function (n) { if (n !== '.DS_Store') found.push(d + '/' + n); });
  });
  AI_DEEP_DIRS.forEach(function (d) { walkFiles(path.join(root, d), d, 4, found); });
  AI_WHOLE_DIRS.forEach(function (d) { const st = exists(d); if (st && st.isDirectory()) found.push(d + '/'); });

  const imported = {};
  found.filter(function (p) { return /(^|\/)(CLAUDE|AGENTS)(\.local)?\.md$/.test(p); }).forEach(function (p) {
    let text = '';
    try { text = fs.readFileSync(path.join(root, p), 'utf8'); } catch (e) { return; }
    const re = /(^|\s)@([\w./-]+)/g;
    let m;
    while ((m = re.exec(text))) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(p), m[2]));
      if (exists(target)) imported[target] = true;
    }
  });

  const tracked = {};
  (git(root, ['ls-files', '--'].concat(found.map(function (p) { return p.replace(/\/$/, ''); }))) || '')
    .split('\n').filter(Boolean).forEach(function (f) { tracked[f] = true; });
  return found.map(function (p) {
    const bare = p.replace(/\/$/, '');
    const isTracked = Object.keys(tracked).some(function (f) { return f === bare || f.indexOf(bare + '/') === 0; });
    return { path: p, tracked: isTracked, load: aiLoad(bare, imported) };
  });
}

export function loadAiDecisions(root) {
  let text = '';
  try { text = fs.readFileSync(path.join(kbDir(root), 'lore.yaml'), 'utf8'); } catch (e) { return []; }
  const parsed = parseEntry('---\n' + text.replace(/\s+#\s.*$/gm, '') + '\n---\n');
  return asList(parsed && parsed.meta.ai_resources).filter(function (r) { return r && typeof r === 'object' && r.path; })
    .map(function (r) {
      return { path: String(r.path), cls: String(r.class || ''), decision: String(r.decision || ''), note: r.note ? String(r.note) : '',
        hash: r.hash ? String(r.hash) : '', at: r.at ? String(r.at) : '' };
    });
}

function samePath(a, b) { return a.replace(/\/$/, '') === b.replace(/\/$/, ''); }

export function aiFingerprint(root, p) {
  const bare = p.replace(/\/$/, '');
  let st;
  try { st = fs.statSync(path.join(root, bare)); } catch (e) { return 'missing'; }
  const files = [];
  if (st.isDirectory()) walkFiles(path.join(root, bare), bare, 6, files);
  else files.push(bare);
  const list = files.slice(0, 2000);
  const hashed = {};
  if (list.length) {
    let out = '';
    try {
      out = execFileSync('git', ['hash-object', '--stdin-paths'], {
        cwd: root, encoding: 'utf8', input: list.join('\n') + '\n', stdio: ['pipe', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024
      });
    } catch (e) { out = ''; }
    out.split('\n').filter(Boolean).forEach(function (h, i) { hashed[list[i]] = h; });
  }
  const lines = list.map(function (f) { return f + ' ' + (hashed[f] || '?'); }).sort();
  return crypto.createHash('sha1').update(lines.join('\n')).digest('hex').slice(0, 12);
}

export function aiStatus(root) {
  const decisions = loadAiDecisions(root);
  const scanned = scanAiResources(root);
  const fresh = scanned.filter(function (s) {
    return !decisions.some(function (d) { return samePath(d.path, s.path); });
  });
  const changed = decisions.filter(function (d) { return d.hash && aiFingerprint(root, d.path) !== d.hash; });
  return { decisions: decisions, scanned: scanned, unrecorded: fresh, changed: changed };
}

export function stampAiDecisions(root, paths) {
  const file = path.join(kbDir(root), 'lore.yaml');
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const head = (git(root, ['rev-parse', '--short=12', 'HEAD']) || '').trim();
  let inBlock = false;
  const done = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^ai_resources:/.test(lines[i])) { inBlock = true; continue; }
    if (inBlock && /^\S/.test(lines[i])) inBlock = false;
    if (!inBlock) continue;
    const m = /^(\s*-\s*\{)(.*)(\}\s*)$/.exec(lines[i]);
    if (!m) continue;
    const pm = /(?:^|,)\s*path:\s*['"]?([^,'"]+?)['"]?\s*(?:,|$)/.exec(m[2]);
    if (!pm) continue;
    const p = pm[1].trim();
    const want = paths.length ? paths.some(function (x) { return samePath(x, p); }) : !/\bhash:/.test(m[2]);
    if (!want) continue;
    let body = m[2].replace(/,\s*hash:\s*[^,}]*/, '').replace(/,\s*at:\s*[^,}]*/, '').replace(/\s+$/, '');
    body += ', hash: ' + aiFingerprint(root, p) + (head ? ', at: ' + head : '');
    lines[i] = m[1] + body + m[3];
    done.push(p);
  }
  fs.writeFileSync(file, lines.join('\n'));
  return done;
}

export const USAGE_FORMAT = 2;

function toolKey(name, input) {
  input = input || {};
  const file = input.file_path || input.notebook_path || '';
  if (!file) return '';
  return crypto.createHash('sha1').update(String(file)).digest('hex').slice(0, 12);
}

function resultChars(c) {
  if (typeof c === 'string') return c.length;
  if (Array.isArray(c)) return c.reduce(function (n, b) { return n + (b && typeof b.text === 'string' ? b.text.length : (b && b.type === 'image' ? 6000 : 0)); }, 0);
  return 0;
}

export function summarizeTranscript(file, agent) {
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { return { requests: [], tools: [] }; }
  const reqs = {};
  const order = [];
  const uses = {};
  const tools = [];
  text.split('\n').forEach(function (line) {
    if (!line) return;
    let o;
    try { o = JSON.parse(line); } catch (e) { return; }
    const ts = o.timestamp ? Math.round(Date.parse(o.timestamp) / 1000) : 0;
    if (o.type === 'assistant' && o.message) {
      const content = Array.isArray(o.message.content) ? o.message.content : [];
      content.forEach(function (c) { if (c && c.type === 'tool_use') uses[c.id] = { name: c.name, key: toolKey(c.name, c.input) }; });
      const u = o.message.usage;
      const id = o.requestId || o.message.id;
      if (!u || !id) return;
      if (!reqs[id]) order.push(id);
      reqs[id] = [ts, o.gitBranch || '', o.message.model || '', agent,
        u.input_tokens || 0, u.cache_creation_input_tokens || 0, u.cache_read_input_tokens || 0, u.output_tokens || 0, String(id)];
    } else if (o.type === 'user' && o.message && Array.isArray(o.message.content)) {
      o.message.content.forEach(function (c) {
        if (!c || c.type !== 'tool_result') return;
        const u = uses[c.tool_use_id] || { name: '?', key: '' };
        tools.push([ts, o.gitBranch || '', agent, u.name, u.key, resultChars(c.content)]);
      });
    }
  });
  return { requests: order.map(function (id) { return reqs[id]; }).filter(function (r) { return r[2] !== '<synthetic>'; }), tools: tools };
}

export function recordUsage(root, sessionId, transcriptPath) {
  const dir = path.join(kbDir(root), '.lore', 'usage');
  fs.mkdirSync(dir, { recursive: true });
  const main = summarizeTranscript(transcriptPath, 'main');
  const subDir = transcriptPath.replace(/\.jsonl$/, '') + '/subagents';
  let names = [];
  try { names = fs.readdirSync(subDir).filter(function (n) { return /^agent-.*\.jsonl$/.test(n); }); } catch (e) {}
  names.forEach(function (n) {
    let label = 'subagent';
    try {
      const meta = JSON.parse(fs.readFileSync(path.join(subDir, n.replace(/\.jsonl$/, '.meta.json')), 'utf8'));
      label = 'sub:' + (meta.agentType || 'agent') + '#' + n.replace(/^agent-|\.jsonl$/g, '').slice(0, 6);
    } catch (e) {}
    const s = summarizeTranscript(path.join(subDir, n), label);
    main.requests = main.requests.concat(s.requests);
    main.tools = main.tools.concat(s.tools);
  });
  const out = { session: sessionId, format: USAGE_FORMAT, transcript: transcriptPath, updated: Math.round(Date.now() / 1000), cols: {
    requests: ['ts', 'branch', 'model', 'agent', 'input', 'cache_write', 'cache_read', 'output', 'id'],
    tools: ['ts', 'branch', 'agent', 'tool', 'file_hash', 'chars'] }, requests: main.requests, tools: main.tools };
  fs.writeFileSync(path.join(dir, String(sessionId).replace(/[^\w.-]/g, '_') + '.json'), JSON.stringify(out));
  return out.requests.length;
}

function mtimeSec(file) {
  try { return Math.round(fs.statSync(file).mtimeMs / 1000); } catch (e) { return 0; }
}

export function refreshUsage(root, projectDir, exceptSession) {
  const dir = path.join(kbDir(root), '.lore', 'usage');
  let names = [];
  try { names = fs.readdirSync(dir).filter(function (n) { return /\.json$/.test(n); }); } catch (e) { return 0; }
  const cutoff = Date.now() / 1000 - 3 * 86400;
  let n = 0;
  names.forEach(function (name) {
    let rec;
    try { rec = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')); } catch (e) { return; }
    if (!rec || !rec.session || rec.session === exceptSession) return;
    if (rec.format !== USAGE_FORMAT) { scrubUsageRecord(root, dir, name, rec, projectDir); n++; return; }
    if ((rec.updated || 0) < cutoff) return;
    const tp = rec.transcript || (projectDir ? path.join(projectDir, rec.session + '.jsonl') : '');
    if (!tp || !fs.existsSync(tp)) return;
    let latest = mtimeSec(tp);
    const subDir = tp.replace(/\.jsonl$/, '') + '/subagents';
    try {
      fs.readdirSync(subDir).forEach(function (f) { if (/\.jsonl$/.test(f)) latest = Math.max(latest, mtimeSec(path.join(subDir, f))); });
    } catch (e) {}
    if (latest > (rec.updated || 0)) { recordUsage(root, rec.session, tp); n++; }
  });
  return n;
}

function scrubUsageRecord(root, dir, name, rec, projectDir) {
  const tp = rec.transcript || (projectDir ? path.join(projectDir, rec.session + '.jsonl') : '');
  if (tp && fs.existsSync(tp)) { recordUsage(root, rec.session, tp); return; }
  const hash = function (v) { return v ? crypto.createHash('sha1').update(String(v)).digest('hex').slice(0, 12) : ''; };
  rec.requests = (rec.requests || []).map(function (r) { r = r.slice(); r[3] = String(r[3] || '').replace(/ \(.*$/, ''); return r; });
  rec.tools = (rec.tools || []).map(function (t) {
    t = t.slice(); t[2] = String(t[2] || '').replace(/ \(.*$/, '');
    t[4] = (t[3] === 'Read' || t[3] === 'Edit' || t[3] === 'Write' || t[3] === 'NotebookEdit') ? hash(t[4]) : '';
    return t;
  });
  rec.format = USAGE_FORMAT;
  rec.cols = { requests: ['ts', 'branch', 'model', 'agent', 'input', 'cache_write', 'cache_read', 'output', 'id'], tools: ['ts', 'branch', 'agent', 'tool', 'file_hash', 'chars'] };
  try { fs.writeFileSync(path.join(dir, name), JSON.stringify(rec)); } catch (e) {}
}

export function lastContext(transcriptPath) {
  let fd;
  try {
    fd = fs.openSync(transcriptPath, 'r');
    const size = fs.fstatSync(fd).size;
    const len = Math.min(size, 400000);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    const lines = buf.toString('utf8').split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].indexOf('"usage"') < 0) continue;
      let o;
      try { o = JSON.parse(lines[i]); } catch (e) { continue; }
      if (o.type !== 'assistant' || !o.message || !o.message.usage || o.isSidechain) continue;
      const u = o.message.usage;
      return (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
    }
  } catch (e) {
  } finally {
    try { if (fd !== undefined) fs.closeSync(fd); } catch (e) {}
  }
  return 0;
}

export function loadUsage(root) {
  const dir = path.join(kbDir(root), '.lore', 'usage');
  let names = [];
  try { names = fs.readdirSync(dir).filter(function (n) { return /\.json$/.test(n); }); } catch (e) { return []; }
  return names.map(function (n) {
    try { return JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')); } catch (e) { return null; }
  }).filter(Boolean);
}

export function logPicks(root, rec) {
  try {
    const dir = path.join(kbDir(root), '.lore', 'usage');
    fs.mkdirSync(dir, { recursive: true });
    rec.ts = Math.round(Date.now() / 1000);
    fs.appendFileSync(path.join(dir, 'picks.jsonl'), JSON.stringify(rec) + '\n');
  } catch (e) {}
}

export function loadPicks(root) {
  let text = '';
  try { text = fs.readFileSync(path.join(kbDir(root), '.lore', 'usage', 'picks.jsonl'), 'utf8'); } catch (e) { return []; }
  return text.split('\n').filter(Boolean).map(function (l) { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
}

export function registryPath() {
  return process.env.LORE_REGISTRY || path.join(os.homedir(), '.claude', 'lore', 'registry.json');
}

export function readRegistry(file) {
  try { return JSON.parse(fs.readFileSync(file || registryPath(), 'utf8')); } catch (e) { return { repos: {} }; }
}

function yamlScalar(text, re) {
  const m = text.match(re);
  return m ? m[1].trim().replace(/^['"]|['"]$/g, '') : '';
}

export function repoSummary(root, results) {
  const s = { path: root, name: path.basename(root), inited: isInited(root), seen: Math.round(Date.now() / 1000) };
  s.remote = (git(root, ['remote', 'get-url', 'origin']) || '').trim().replace(/^[a-z]+:\/\/[^@]*@/, '').replace(/^git@/, '');
  if (!s.inited) return s;
  const kb = kbDir(root);
  let y = '';
  try { y = fs.readFileSync(path.join(kb, 'lore.yaml'), 'utf8'); } catch (e) {}
  s.lore_version = yamlScalar(y, /^lore_version:\s*(.+)$/m);
  s.inited_at = yamlScalar(y, /^\s+inited_at:\s*(.+)$/m);
  s.node = yamlScalar(y, /^\s+node:\s*([^#\n]+)/m);
  s.prefix = yamlScalar(y, /prefix:\s*([^,}\s#]+)/m);
  const people = y.match(/^people:[\s\S]*?(?=^\S|$(?![\s\S]))/m);
  s.people = people ? (people[0].match(/\{\s*name:/g) || []).length : 0;
  s.ticket_sources = (y.match(/^ticket_sources:[\s\S]*?(?=^\S|$(?![\s\S]))/m) || [''])[0].split('\n').slice(1)
    .map(function (l) { return l.trim(); }).filter(function (l) { return l && l[0] !== '#'; }).join(', ');
  s.domains = loadDomains(root).map(function (d) {
    const n = (results || []).filter(function (r) { return r.entry.rel.indexOf('domains/' + d.name + '/') === 0; }).length;
    return { name: d.name, paths: d.paths, entries: n };
  });
  s.entries = results ? results.length : 0;
  s.not_fresh = results ? results.filter(function (r) { return r.status !== 'fresh'; }).length : 0;
  try {
    const st = aiStatus(root);
    const count = {};
    st.decisions.forEach(function (d) { count[d.decision] = (count[d.decision] || 0) + 1; });
    s.ai = { decisions: count, new_or_changed: st.unrecorded.length + st.changed.length,
      overrides: st.decisions.filter(function (d) { return d.decision === 'ignore' || d.decision === 'partial'; })
        .map(function (d) { return d.path + ': ' + d.decision + (d.note ? ' (' + d.note + ')' : ''); }) };
  } catch (e) {}
  const lang = readLoreLanguage(root);
  s.chat_language = lang.chat;
  s.chat_language_default = lang.checked;
  const mb = y.match(/^models:[^\n]*\n((?:[ \t]+[^\n]*\n?)*)/m);
  s.models = mb ? mb[1].split('\n').map(function (l) { return l.replace(/#.*$/, '').trim(); })
    .filter(function (l) { return l && l.indexOf(':') > 0; }).join(', ') : '';
  const sec = y.match(/^security:[^\n]*\n[ \t]+sensitive:\s*\[([^\]]*)\]/m);
  s.sensitive = sec ? sec[1].split(',').map(function (x) { return x.trim().replace(/^["']|["']$/g, ''); }).filter(Boolean) : null;
  try { s.ask_rules = JSON.parse(fs.readFileSync(path.join(kb, '.lore', 'security-rules.json'), 'utf8')).length; } catch (e) { s.ask_rules = 0; }
  try { s.report_templates = fs.readdirSync(path.join(kb, 'reports', 'templates')).filter(function (f) { return /\.md$/.test(f); }).map(function (f) { return f.replace(/\.md$/, ''); }); } catch (e) { s.report_templates = []; }
  s.tickets = [];
  const work = path.join(kb, '.work');
  try {
    fs.readdirSync(work).filter(function (f) { return /^[^.]+\.md$/.test(f); }).forEach(function (f) {
      const p = parseEntry(fs.readFileSync(path.join(work, f), 'utf8'));
      const m = p && p.meta;
      if (m && String(m.phase || '') !== 'done') s.tickets.push({ id: String(m.ticket || f.replace(/\.md$/, '')), phase: String(m.phase || '?'), branch: String(m.branch || '') });
    });
  } catch (e) {}
  return s;
}

export function updateRegistry(root, results) {
  const file = registryPath();
  const reg = readRegistry(file);
  reg.repos = reg.repos || {};
  reg.repos[root] = repoSummary(root, results);
  Object.keys(reg.repos).forEach(function (k) { if (!fs.existsSync(k)) reg.repos[k].missing = true; else delete reg.repos[k].missing; });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(reg, null, 1));
  if (isInited(root)) {
    try {
      fs.mkdirSync(path.join(kbDir(root), '.lore'), { recursive: true });
      fs.writeFileSync(path.join(kbDir(root), '.lore', 'repos.json'), JSON.stringify(reg, null, 1));
    } catch (e) {}
  }
  return reg;
}

const LORE_SKILL_MARK = 'Entry point for the lore commands';

export function removeUserSkill() {
  const dir = process.env.LORE_USER_SKILLS_DIR || path.join(os.homedir(), '.claude', 'skills');
  const skillDir = path.join(dir, 'lore');
  const file = path.join(skillDir, 'SKILL.md');
  let have = null;
  try { have = fs.readFileSync(file, 'utf8'); } catch (e) { return 'none'; }
  if (have.indexOf(LORE_SKILL_MARK) < 0) return 'foreign';
  fs.unlinkSync(file);
  try { fs.rmdirSync(skillDir); } catch (e) {}
  return 'removed';
}

export function detectLanguage(root) {
  const home = process.env.LORE_HOME || os.homedir();
  const files = [
    { file: managedSettingsFile(), source: 'managed settings' },
    { file: root ? path.join(root, '.claude', 'settings.json') : '', source: '.claude/settings.json' },
    { file: path.join(home, '.claude', 'settings.json'), source: '~/.claude/settings.json' }
  ];
  for (let i = 0; i < files.length; i++) {
    if (!files[i].file) continue;
    try {
      const v = JSON.parse(fs.readFileSync(files[i].file, 'utf8')).language;
      if (typeof v === 'string' && v.trim()) return { language: v.trim(), source: files[i].source };
    } catch (e) {}
  }
  return { language: '', source: '' };
}

export function readLoreLanguage(root) {
  let text = '';
  try { text = fs.readFileSync(path.join(kbDir(root), 'lore.yaml'), 'utf8'); } catch (e) { return { chat: '', checked: '' }; }
  const get = function (key) { const m = text.match(new RegExp('^' + key + ':\\s*([^#\\n]*)', 'm')); return m ? m[1].trim().replace(/^["']|["']$/g, '') : ''; };
  return { chat: get('chat_language'), checked: get('chat_language_default') };
}

export const RUNS_KEEP_DAYS = 14;
export const PRUNE_ENTRIES = 50;
export const PRUNE_NOT_FRESH = 5;

export function workInProgress(root) {
  const work = path.join(kbDir(root), '.work');
  const out = [];
  let names = [];
  try { names = fs.readdirSync(work); } catch (e) { return out; }
  names.filter(function (f) { return /^[^.]+(\.feedback)?\.md$/.test(f); }).sort().forEach(function (f) {
    let m = null;
    try { m = (parseEntry(fs.readFileSync(path.join(work, f), 'utf8')) || {}).meta; } catch (e) {}
    if (!m) return;
    const feedback = /\.feedback\.md$/.test(f);
    if (feedback ? !m.step || String(m.step) === 'close' : String(m.phase || '') === 'done') return;
    out.push({
      file: '.kb/.work/' + f,
      id: String(m.ticket || f.replace(/(\.feedback)?\.md$/, '')),
      kind: feedback ? 'team review' : (m.kind === 'new-repo' ? 'new repository' : 'ticket'),
      phase: feedback ? '' : String(m.phase || '?'),
      step: String(m.step || ''),
      round: feedback ? String(m.round || '') : '',
      discussing: m.discussing ? String(m.discussing) : ''
    });
  });
  return out;
}

export function describeWork(w) {
  return w.id + ' (' + w.kind + (w.phase ? ', phase ' + w.phase : '') + (w.round ? ', round ' + w.round : '') +
    (w.step ? ', step ' + w.step : '') + (w.discussing ? ', discussing: ' + w.discussing : '') + ') in ' + w.file;
}

export function cleanRuns(root, days) {
  const keep = (days || RUNS_KEEP_DAYS) * 86400000;
  const cutoff = Date.now() - keep;
  let removed = 0;
  let bytes = 0;
  function walk(dir) {
    let names = [];
    try { names = fs.readdirSync(dir); } catch (e) { return; }
    names.forEach(function (n) {
      const p = path.join(dir, n);
      let st;
      try { st = fs.lstatSync(p); } catch (e) { return; }
      if (st.isDirectory()) { walk(p); return; }
      if (!/\.(log|json)$/.test(n) || st.mtimeMs >= cutoff) return;
      try { fs.unlinkSync(p); removed++; bytes += st.size; } catch (e) {}
    });
  }
  walk(path.join(kbDir(root), '.lore', 'runs'));
  return { removed: removed, bytes: bytes };
}

export function pruneHint(total, notFresh) {
  const why = [];
  if (total > PRUNE_ENTRIES) why.push(total + ' entries (over ' + PRUNE_ENTRIES + ')');
  if (notFresh >= PRUNE_NOT_FRESH) why.push(notFresh + ' not fresh');
  return why.join(', ');
}

import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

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
  return git(start || process.cwd(), ['rev-parse', '--show-toplevel']);
}

export function kbDir(root) {
  return path.join(root, '.kb');
}

export function isInited(root) {
  return !!root && fs.existsSync(path.join(root, '.kb', 'kit.yaml'));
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
  try { text = fs.readFileSync(path.join(kbDir(root), 'kit.yaml'), 'utf8'); } catch (e) { return []; }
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
    'Status checked at ' + sha + '. Refresh: `node .kb/.kit/bin/kb-check.mjs`',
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
  const kit = path.join(kbDir(root), '.kit');
  let n = copyDir(path.join(pluginRoot, 'tools'), path.join(kit, 'bin'), function (f) { return /^kb-.*\.mjs$/.test(f); });
  n += copyDir(path.join(pluginRoot, 'skills', 'ticket', 'references'), path.join(kit, 'refs'), function (f) { return /\.md$/.test(f); });
  let version = '';
  try { version = JSON.parse(fs.readFileSync(path.join(pluginRoot, '.claude-plugin', 'plugin.json'), 'utf8')).version || ''; } catch (e) {}
  fs.writeFileSync(path.join(kit, 'VERSION'), version + '\n');
  return n;
}

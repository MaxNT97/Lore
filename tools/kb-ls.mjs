import fs from 'fs';
import path from 'path';
import { findRoot, isInited, kbDir, readRegistry, repoSummary, runCheck, pruneHint } from './kb-lib.mjs';

const arg = process.argv[2] || '';
const root = findRoot(process.cwd());
const snapshot = root && isInited(root) ? path.join(kbDir(root), '.lore', 'repos.json') : null;
const reg = snapshot && fs.existsSync(snapshot) ? readRegistry(snapshot) : readRegistry();
const repos = reg.repos || {};
if (root) repos[root] = repoSummary(root, isInited(root) ? runCheck(root) : null);

const list = Object.keys(repos).map(function (k) { return repos[k]; })
  .sort(function (a, b) { return (b.seen || 0) - (a.seen || 0); });
if (!list.length) { console.log('no repos recorded yet (the SessionStart hook records each repo where lore is enabled)'); process.exit(0); }

function ago(t) {
  if (!t) return '?';
  const d = Math.round((Date.now() / 1000 - t) / 86400);
  return d <= 0 ? 'today' : d + 'd ago';
}
function aiLine(r) {
  if (!r.ai) return '-';
  const d = r.ai.decisions || {};
  const parts = Object.keys(d).map(function (k) { return k + ' ' + d[k]; });
  if (r.ai.new_or_changed) parts.push(r.ai.new_or_changed + ' new/changed');
  return parts.join(', ') || '-';
}

if (!arg) {
  console.log('source: ' + (snapshot && fs.existsSync(snapshot) ? 'snapshot in .kb/.lore/repos.json' : 'user registry') + ', current repo refreshed live');
  console.log('repo | path | lore | knowledge | domains | open tickets | AI resources | language | models | sensitive | seen');
  list.forEach(function (r) {
    const cur = r.path === root ? ' (current)' : '';
    if (!r.inited) {
      console.log(r.name + cur + ' | ' + r.path + ' | not inited | - | - | - | - | ' + ago(r.seen) + (r.missing ? ' | folder missing' : ''));
      return;
    }
    console.log(r.name + cur + ' | ' + r.path + ' | ' + (r.lore_version || '?') + ' | ' + r.entries + ' entries, ' + r.not_fresh + ' not fresh' + (pruneHint(r.entries, r.not_fresh) ? ', prune suggested' : '') + ' | ' +
      (r.domains || []).length + ' | ' + ((r.tickets || []).map(function (t) { return t.id + ' (' + t.phase + ')'; }).join(', ') || '-') +
      ' | ' + aiLine(r) + ' | ' + (r.chat_language || 'not set') + ' | ' + (r.models ? 'set' : 'defaults') +
      ' | ' + (r.sensitive ? r.sensitive.length + ' patterns' : 'not set') + ' | ' + ago(r.seen) + (r.missing ? ' | folder missing' : ''));
  });
  process.exit(0);
}

const r = list.filter(function (x) { return x.name === arg || x.path === arg || path.resolve(arg) === x.path; })[0];
if (!r) { console.log('no recorded repo named ' + arg); process.exit(1); }
console.log('repo: ' + r.name + ' | ' + r.path + (r.remote ? ' | ' + r.remote : ''));
console.log('seen: ' + ago(r.seen) + (r.missing ? ' (folder missing)' : ''));
if (!r.inited) { console.log('lore: enabled, not inited'); process.exit(0); }
console.log('lore: ' + (r.lore_version || '?') + ', inited at ' + (r.inited_at || '?') + ', node ' + (r.node || '?'));
console.log('knowledge: ' + r.entries + ' entries, ' + r.not_fresh + ' not fresh' + (pruneHint(r.entries, r.not_fresh) ? ' (prune suggested: ' + pruneHint(r.entries, r.not_fresh) + ')' : ''));
console.log('domains:');
(r.domains || []).forEach(function (d) { console.log('  ' + d.name + ' | ' + d.entries + ' entries | ' + (d.paths.join(', ') || '-')); });
console.log('chat language: ' + (r.chat_language || 'not set, asked at the next lore:start') + (r.chat_language_default ? ' (default when chosen: ' + r.chat_language_default + ')' : ''));
console.log('models: ' + (r.models || 'not set, lore defaults; confirmed at the next lore:start'));
console.log('sensitive files: ' + (r.sensitive ? r.sensitive.length + ' patterns (' + r.sensitive.join(', ') + '), ' + (r.ask_rules || 0) + ' ask rules applied' : 'not set, asked at the next lore:start'));
console.log('report templates: ' + ((r.report_templates || []).join(', ') || '-'));
console.log('branch prefix: ' + (r.prefix || '-'));
console.log('people: ' + (r.people || 0) + ' | ticket sources: ' + (r.ticket_sources || '-'));
console.log('AI resources: ' + aiLine(r));
(r.ai && r.ai.overrides || []).forEach(function (o) { console.log('  ' + o); });
console.log('open tickets: ' + ((r.tickets || []).map(function (t) { return t.id + ' (' + t.phase + (t.branch ? ', ' + t.branch : '') + ')'; }).join(', ') || '-'));

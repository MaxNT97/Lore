import { findRoot, detectLanguage, readLoreLanguage } from './kb-lib.mjs';

const root = findRoot(process.cwd());
const d = detectLanguage(root);
const r = root ? readLoreLanguage(root) : { chat: '', checked: '' };
console.log('default: ' + (d.language ? d.language + ' (Claude Code setting `language` in ' + d.source + ')' : 'not set in Claude Code settings; use the language the user\'s CLAUDE.md or memory asks for, else the language of the user\'s messages'));
console.log('repo chat_language: ' + (r.chat || 'not set'));
console.log('default when last decided: ' + (r.checked || 'not recorded'));
let verdict;
if (!r.chat) verdict = 'ask: no chat language for this repo yet';
else if (!d.language) verdict = 'compare: settings give no default; compare the default from CLAUDE.md, memory or the user\'s messages with chat_language and chat_language_default';
else if (norm(d.language) === norm(r.chat) || norm(d.language) === norm(r.checked)) verdict = 'ok';
else verdict = 'ask: default ' + d.language + ' differs from chat_language ' + r.chat;
console.log('verdict: ' + verdict);
function norm(s) {
  s = String(s || '').toLowerCase().trim();
  const map = { vi: 'vietnamese', 'tiếng việt': 'vietnamese', 'tieng viet': 'vietnamese', en: 'english', 'tiếng anh': 'english', ja: 'japanese', ko: 'korean', zh: 'chinese', fr: 'french', es: 'spanish', de: 'german' };
  return map[s] || s;
}

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { findRoot, isInited, runCheck, syncKit, aiStatus, updateRegistry } from './kb-lib.mjs';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const syncOnly = process.argv.indexOf('--sync') >= 0;

let input = {};
if (!syncOnly) {
  try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch (e) {}
}

const start = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const root = findRoot(start);
if (!root) process.exit(0);
if (!isInited(root)) {
  if (!syncOnly) { try { updateRegistry(root, null); } catch (e) {} }
  process.exit(0);
}

try {
  const copied = syncKit(root, pluginRoot);
  if (syncOnly) {
    console.log('kit: synced .kb/.kit (' + copied + ' files updated)');
    process.exit(0);
  }
  const results = runCheck(root);
  const bad = results.filter(function (r) { return r.status !== 'fresh'; }).length;
  try { updateRegistry(root, results); } catch (e) {}
  let style = '';
  try { style = fs.readFileSync(path.join(pluginRoot, 'style.md'), 'utf8').trim().slice(0, 4000); } catch (e) {}
  let ai = '';
  let aiNew = 0;
  try {
    const st = aiStatus(root);
    const overrides = st.decisions.filter(function (d) { return d.decision === 'ignore' || d.decision === 'partial'; });
    if (overrides.length) {
      ai += '\n\nThe user decided how the kit treats these AI resources of this repo. Where one of them is loaded anyway, these decisions win over it; safety rules and hooks are never overridden:\n' +
        overrides.map(function (d) {
          return '- ' + d.path + ': ' + (d.decision === 'ignore' ? 'ignore it, do not read or follow it' : 'follow it except: ' + (d.note || '(see .kb/kit.yaml)'));
        }).join('\n');
    }
    aiNew = st.unrecorded.length + st.changed.length;
    if (aiNew) {
      ai += '\n\nAI resources new or changed since the user last decided on them: ' +
        st.unrecorded.map(function (r) { return r.path + ' (new)'; }).concat(st.changed.map(function (d) { return d.path + ' (changed)'; })).join(', ') +
        '. Bring them to the user in the first round of the next kit:start (see that skill), or now if they ask; until the user decides, keep the previous decision for changed ones and follow only safety rules from new ones.';
    }
  } catch (e) {}
  const out = {
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: 'kit: this repo has a knowledge base at .kb/ (' + results.length + ' entries, ' + bad +
        ' not fresh; list in .kb/INDEX.md). Use the kit:kb skill at ticket start and end; kit:start for the ticket workflow.' +
        ai + (style ? '\n\n' + style : '')
    }
  };
  const msgs = [];
  if (bad) msgs.push(bad + ' mục kiến thức lỗi thời');
  if (aiNew) msgs.push(aiNew + ' AI resource mới hoặc đã đổi, sẽ hỏi ở ticket tới');
  if (msgs.length) out.systemMessage = 'kit: ' + msgs.join(', ');
  process.stdout.write(JSON.stringify(out));
} catch (e) {
  process.exit(0);
}

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { findRoot, isInited, runCheck, syncKit } from './kb-lib.mjs';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const syncOnly = process.argv.indexOf('--sync') >= 0;

let input = {};
if (!syncOnly) {
  try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch (e) {}
}

const start = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const root = findRoot(start);
if (!isInited(root)) process.exit(0);

try {
  const copied = syncKit(root, pluginRoot);
  if (syncOnly) {
    console.log('kit: synced .kb/.kit (' + copied + ' files updated)');
    process.exit(0);
  }
  const results = runCheck(root);
  const bad = results.filter(function (r) { return r.status !== 'fresh'; }).length;
  let style = '';
  try { style = fs.readFileSync(path.join(pluginRoot, 'style.md'), 'utf8').trim().slice(0, 4000); } catch (e) {}
  const out = {
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: 'kit: this repo has a knowledge base at .kb/ (' + results.length + ' entries, ' + bad +
        ' not fresh; list in .kb/INDEX.md). Use the kit:kb skill at ticket start and end; kit:ticket for the ticket workflow.' +
        (style ? '\n\n' + style : '')
    }
  };
  if (bad) out.systemMessage = 'kit: ' + bad + ' mục kiến thức lỗi thời';
  process.stdout.write(JSON.stringify(out));
} catch (e) {
  process.exit(0);
}

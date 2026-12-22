import fs from 'fs';
import { findRoot, isInited, lastContext } from './kb-lib.mjs';

const LIMIT = 200000;
let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch (e) { process.exit(0); }
try {
  const root = findRoot(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  if (!root || !isInited(root) || !input.transcript_path || !fs.existsSync(input.transcript_path)) process.exit(0);
  const ctx = lastContext(input.transcript_path);
  if (ctx < LIMIT) process.exit(0);
  const k = Math.round(ctx / 1000);
  const note = 'lore: this session context is about ' + k + 'k tokens (over ' + LIMIT / 1000 + 'k), and every call re-reads all of it. ' +
    'If a ticket is in progress, finish the current step, then make "Compact first" the recommended option of the next transition question: ' +
    'the brief carries the decisions, and the work resumes from it after /compact. Do not interrupt an open decision for this.';
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: note } }));
} catch (e) {}
process.exit(0);

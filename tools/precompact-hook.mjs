import fs from 'fs';
import { findRoot, isInited, workInProgress, describeWork } from './kb-lib.mjs';

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch (e) { process.exit(0); }
try {
  const root = findRoot(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  if (!root || !isInited(root)) process.exit(0);
  const work = workInProgress(root);
  if (!work.length) process.exit(0);
  const text = [
    'Lore work in progress (its files in .kb/.work are the source of truth):',
    work.slice(0, 10).map(function (w) { return '- ' + describeWork(w); }).join('\n'),
    '',
    'Keep in the summary, in this order:',
    '1. Which lore flow and item this session works on, and its file path.',
    '2. The open step and exactly what the user is being asked (the decision, the options and lore\'s recommendation), or that a discussion is in progress and its topic.',
    '3. Answers and decisions the user gave in this session that are not yet written to the brief or work file, quoted.',
    '4. Questions or preferences the user raised for later steps.',
    '5. Commands still running in the background, by their kb-run name.',
    'Leave out file contents, test and lint output, search results and the detail of settled steps: they are re-read from the brief, the spec and .kb/.lore/runs.',
    'After compacting, re-read the brief or work file (and the flow\'s phase file) before replying, continue from its step, and do not ask settled decisions again.'
  ].join('\n');
  process.stdout.write(text.slice(0, 9000));
} catch (e) {}
process.exit(0);

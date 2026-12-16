import fs from 'fs';
import { findRoot, isInited, recordUsage } from './kb-lib.mjs';

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch (e) { process.exit(0); }
try {
  const root = findRoot(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  if (!root || !isInited(root) || !input.transcript_path || !input.session_id || !fs.existsSync(input.transcript_path)) process.exit(0);
  recordUsage(root, input.session_id, input.transcript_path);
} catch (e) {}
process.exit(0);

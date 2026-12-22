import fs from 'fs';
import path from 'path';
import { findRoot, isInited, recordUsage, refreshUsage } from './kb-lib.mjs';

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch (e) { process.exit(0); }
try {
  const root = findRoot(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  if (!root || !isInited(root) || !input.transcript_path || !input.session_id || !fs.existsSync(input.transcript_path)) process.exit(0);
  recordUsage(root, input.session_id, input.transcript_path);
  refreshUsage(root, path.dirname(input.transcript_path), input.session_id);
} catch (e) {}
process.exit(0);

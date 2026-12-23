---
name: stats
description: Summarize how many tokens a ticket (or recent work) used in a lore repo, split by phase, model and subagent, and review where tokens were wasted with concrete fixes. Use when the user asks about token usage, cost or why a ticket was expensive; also run at lore:start gate 8.
argument-hint: "[ticket id | --branch B | --days N]"
---

# lore:stats

If the session context has no lore style (repos not inited yet, or outside a repo), read `${CLAUDE_PLUGIN_ROOT}/style.md` before your first message and follow it in every message.

Guard: if `.kb/lore.yaml` does not exist, reply "This repo is not initialized for lore; run /lore:init" and stop.

The lore's Stop hook records token usage after every turn into `.kb/.lore/usage/` (one file per session, counts and metadata only, never conversation content, commands or file names; from Claude Code's transcripts, subagents included, refreshed when a subagent finishes after its session's last turn; calls copied into a resumed or compacted session are counted once). This command reads those files; it never reads transcripts outside the repo itself.

Run `node .kb/.lore/bin/kb-stats.mjs <args>`. No argument: the ticket of the current branch, otherwise all work of the last 7 days split by branch. If it says nothing is recorded, say the hook only records turns since the lore was enabled, and in repos already inited.

## Answer

First sentence: the total and where most of it went, e.g. "PROJ-123 used about 4.1M tokens, 70% in Phase A, mostly opus re-reading a large context."

Then a small table: phase (if `phase_log` exists), model, and main session vs subagents, each with its share.

Explain the numbers in plain words: cache read is context being re-sent and is much cheaper than new input, cache write is context being rebuilt, output is what Claude wrote. Don't convert to money; the user can type `/cost` for the current session. Never state a price from memory.

## Review

From the tool's report, pick the one or two things that cost the most and say what to do differently, concretely:

- a very large tool result: which tool, in which role and when (file names and commands are not stored), and the cheaper way (read by line range, `kb-run`, a subagent);
- the same file read many times: read once and note what matters, or use the domain map;
- many calls with very large context: compact earlier, at the lock or after Phase C;
- frequent cache rebuilds: model switches or long idle gaps mid-phase;
- opus doing Phase B on a small ticket.

Label each as a measured fact (from the report) or a judgment. If nothing stands out, say so in one line. A pattern seen across tickets can become a lesson through `lore:kb`, only with the user's approval.

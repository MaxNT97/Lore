---
name: status
description: Show where work stands in a repo set up with lore - the open ticket's phase, branch, open questions and next step, plus stale knowledge and new or changed AI resources. Use when the user comes back to work, opens a new session, or asks what is going on. Read-only.
argument-hint: "[ticket id]"
---

# lore:status

Guard: if `.kb/lore.yaml` does not exist, reply "This repo is not initialized for lore; run /lore:init" and stop.

This command only reads. It changes no file, branch or decision.

## Gather

- Tickets: the brief named in the argument, otherwise every `.kb/.work/<ticket>.md` whose `phase` is not `done`. From each, read the frontmatter (`phase`, `step`, `branch`, `base`, `locked_at`, `discussing`), the open items under `## Questions` (count blocking ones), the last line of `## Progress`, and whether `<ticket>.review.md`, `.handoff.md` or `.mr.md` exist. Also every `<key>.feedback.md` (team review of an MR, any phase): its `round` and the threads whose `reply` is not yet `drafted`.
- Git: current branch, `git status --short | wc -l`, and whether the current branch is the brief's `branch`.
- Knowledge: `node .kb/.lore/bin/kb-check.mjs` (the not-fresh entries, and a `prune suggested` line when the knowledge base has grown past its thresholds).
- AI resources: `node .kb/.lore/bin/kb-ai.mjs --changed`.
- Language: `node .kb/.lore/bin/kb-lang.mjs` (its verdict).
- Configuration: whether `.kb/lore.yaml` has `security:` and `models:`.

## Answer

First sentence: what the user should do next, e.g. "PROJ-123 is waiting for your plan approval; 2 questions are still open." Then the full dashboard of `.kb/.lore/refs/reporting.md` for the ticket, rebuilt from the brief (`phase`, `step`, `## Progress`). With more than one open ticket, instead a table `ticket | phase | current step | branch | waiting for`, and the dashboard only for the ticket named in the argument. Then one line each, only when non-zero or wrong:

- a team review in progress (`.feedback.md`): the round, threads still to handle, replies drafted but not yet posted by the user; `/lore:feedback` continues it;
- a discussion in progress (`discussing:`): its topic and step; the next `/lore:start` or `/lore:new` continues it;

- the current branch differs from the ticket's branch;
- uncommitted changes;
- stale knowledge entries;
- `prune suggested`: say why in a few words and suggest `/lore:prune`;
- new or changed AI resources (they are raised in the AI resources step of the next `lore:start`, or now if the user wants);
- configuration the next `lore:start` will ask for: the chat language (verdict `ask`), sensitive files (no `security:`), default models (no `models:`).

Say how to continue: `/lore:start <id>` resumes from the brief; a brief with `kind: new-repo` (a `lore:new` setup) resumes with `/lore:new`. No open ticket: say so in one line and suggest `/lore:start <link>`.

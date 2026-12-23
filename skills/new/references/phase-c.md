# lore:new · Phase C: Hand over

## C1. Review

The checks:

- every decision is applied, and nothing was built beyond the MVP scope;
- `.gitignore` covers `.env`, build output and dependencies; no secret or real credential is in any file;
- lint, test and build pass from a clean state (rerun through `kb-run`);
- `README.md` and `CLAUDE.md` state the same commands as the configuration.

Who runs them:

- S: you, as a self-check reported in the same message as the build report and the first-commit question.
- M and L: an independent review subagent (model `review` from the Models section of `lore:start`, default opus) that reads only `## Product brief`, `## Decisions` and the repository files, never the conversation.

Present the findings by severity, each with what it affects. The user chooses which to fix (multiSelect, the findings that matter recommended); fix only those, then rerun the checks.

## C2. First commit — CHECKPOINT

Lore stamps knowledge against committed files, so the knowledge base needs a first commit. Show `git status --short` grouped by folder, confirm that `.kb/`, `.env` and `.claude/settings.local.json` are not in it, and propose a message in the commit format of `## Decisions`. Options: `Commit with this message (Recommended)`, `I will commit myself`. Lore runs `git add -A && git commit` only on the first option; never pushes or creates a remote. If the user commits themselves, wait until `git log -1` shows the commit.

## C3. Knowledge base

Run `lore:init` (read `${CLAUDE_PLUGIN_ROOT}/skills/init/SKILL.md`) in its new-repository mode: the language is set, the conventions come from the files just created (their evidence is those files), and `CLAUDE.md`, when written by this flow, is recorded as `follow` without asking. It still asks the default models and the sensitive files.

Also write two decision entries in `.kb/decisions/`, in the decision format of `lore:kb` (`id: decision-<slug>`, `topic: decision`), with the files that embody them as sources, so they go stale when those files change. They don't go in `.kb/architecture/`, which holds the exemplars `lore:design` reads:

- `decision-stack.md`: the stack chosen, the options rejected and why;
- `decision-architecture.md`: the shape chosen, what it answers, what was left out of the MVP and when it would be needed.

This init's report and both entries are one message: what init recorded, then the two entries in full. One approval writes the entries; then stamp them with `kb-stamp` and run `kb-check`. At size S that message also carries step C4.

## C4. Backlog — CHECKPOINT

From the MVP scope in the brief, propose the first tickets, ordered so each builds on the previous ones (usually 5–12):

| # | ticket | outcome when done | size | depends on |
|---|---|---|---|---|

Each ticket is an outcome in product terms, small enough for one `lore:start` run. Options: `Save this backlog (Recommended)`, `Edit`. When the skeleton already delivers the whole MVP, say so instead, and offer `No backlog, the MVP is complete (Recommended)` and `Propose follow-ups` (improvements outside the MVP, clearly marked as such). Save it to `.kb/.work/new-<slug>.backlog.md`. Create tracker issues only if the user asks, through the same access methods `lore:start` uses for reading tickets, after showing exactly what will be created.

## C5. Done

Set `phase: done` with its `phase_log` entry, and remove `bootstrap:` from `.kb/lore.yaml`:

```bash
node -e "const fs=require('fs'),f='.kb/lore.yaml';fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace(/^bootstrap:.*\n/m,''))"
```
 Final report: the repository and how to run it, the decisions recorded, the knowledge entries written, the backlog, what was deferred. Next step in one line: `/lore:start "<first backlog ticket>"`, in a new session so lore's hooks load the knowledge base.

---
name: reset
description: Clear the lore from this repo so /lore:init can run again from scratch, asking the user which parts of the lore's memory to keep. Nothing is deleted - removed parts are moved to .kb/.backup/. Use when the user wants to clear, reset or re-run the lore in a repo.
argument-hint: ""
---

# lore:reset

This touches only `.kb/` (git-excluded). It never touches the repo's code, branches, `.claude/settings.local.json` or the plugin itself.

## 1. Show what there is

Run `node .kb/.lore/bin/kb-reset.mjs` (no arguments: it only lists). If `.kb/.lore/bin` is missing but `.kb/` exists, run `node "${CLAUDE_PLUGIN_ROOT}/tools/kb-reset.mjs"` instead. No `.kb/`: say there is nothing to reset and suggest `/lore:init`.

Also check `.kb/.work/*.md` for briefs whose `phase` is not `done`.

## 2. Ask what to keep

One message. First sentence: what clearing does ("The parts you do not keep are moved to `.kb/.backup/<timestamp>/`, not deleted; then run /lore:init again"). Then one table, one row per group, with what it holds in plain words, how much there is, and the suggested default:

| Group | Contains | Recommendation |
|---|---|---|
| knowledge | Learned knowledge: domains, maps, facts, decisions, lessons, playbooks, architecture exemplars | Keep: costly to relearn, and marked stale on its own when code changes |
| conventions | Commit, code, test and env conventions learned at init | Drop: init relearns them from the repo |
| config | `lore.yaml`: AI resource decisions, address form, branch prefix, ticket sources, domain list, language, models, sensitive files | Ask: keep to relearn conventions only; drop to answer everything again |
| work | Ticket briefs and specs | Keep, especially while tickets are unfinished (name them) |
| reports | Confirmed report templates and generated reports | Keep: templates are costly to recreate |
| logs | `kb-run` logs, token usage, `kb-pick` log | Keep: `lore:prune` and `lore:stats` need the history |

`INDEX.md` is always rebuilt. Ask through `AskUserQuestion` (multiSelect) which groups to keep, the recommended ones marked `(Recommended)`; the free-text field takes anything else ("keep everything", "drop everything").

## 3. Apply

Run the dry run (`kb-reset.mjs --keep <groups|none>`) and present it as an impact confirmation (lore style), a short table `group | what moves | effect for you`, for every group that moves: e.g. knowledge (every later ticket starts without the domain maps, facts and lessons; relearning costs tickets and tokens), work (unfinished tickets, named, can no longer be resumed), config (init asks every setting again), logs (`/lore:stats` and `/lore:prune` lose their history). Then what stays, the backup path and how to restore. Ask through `AskUserQuestion`: `Clear the selected groups` or `Cancel`. Running `/lore:reset` or answering the previous question is not the approval: run with `--apply` only after the user picks `Clear the selected groups`. Report in one line what moved and where the backup is.

## 4. Re-init

The sensitive-file ask rules lore wrote in `.claude/settings.local.json` stay in place: they keep protecting the repo, and re-init replaces them. Say so in one line.

Ask whether to run `/lore:init` now. If yes, follow `lore:init`; kept knowledge and config are reused there.

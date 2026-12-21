---
name: restart
description: Run one ticket again from zero context - move only that ticket's brief, spec, review, handoff and other work files out of .kb/.work into .kb/.backup, so the next lore:start begins as a new ticket. Use when the lore workflow was updated and a ticket should be re-run under it, or when the user wants to redo a ticket from scratch.
argument-hint: "<ticket>"
---

# lore:restart

Guard: if `.kb/lore.yaml` does not exist, reply "This repo is not initialized for lore; run /lore:init" and stop.

This clears one ticket's own context and nothing else. It moves the ticket's files out of `.kb/.work/`, never deletes them, and never touches the code, branches, commits, knowledge entries, `lore.yaml`, reports or token logs.

## 1. Show what will move

No argument: list the tickets that have a brief (from `.kb/.work/*.md`, with phase) and ask which one through `AskUserQuestion`, the most recent open ticket marked `(Recommended)`.

Run `node .kb/.lore/bin/kb-restart.mjs <ticket>` (a dry run). If it finds nothing, show the tickets it lists and ask again. Then one message in the document register.

Write this as an impact confirmation (lore style): a short table `what | what happens | effect for you`, one row each for the files that move (with their count), the next run (starts from reading the ticket; every answer, the spec and the plan are asked again), the branch and uncommitted changes (stay; the branch step will find them), knowledge, reports and token logs (stay; for a `done` ticket, the period's reports lose the first run), and restore (the backup path and how to move the files back). Then ask through `AskUserQuestion`: `Restart <ticket>` or `Cancel`. Running the command is not the approval: apply only after the user picks `Restart <ticket>` in this question.

## 2. Apply

On yes, run `node .kb/.lore/bin/kb-restart.mjs <ticket> --apply` and report in two lines where the files went and how to restore them. Then say what comes next: the current conversation still holds the old context, so run `/clear` (or open a new session) and then `/lore:start <ticket>`. When the branch from the first run still exists, the branch step of the new run will find it and ask what to do with it, as usual.

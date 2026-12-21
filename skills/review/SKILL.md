---
name: review
description: Independent review of any change in a lore repo - your own branch, a change made outside lore:start, or a colleague's branch or MR - by a fresh reviewer subagent that tries to prove it wrong, plus QC suggestions. Use when the user asks to review a branch, a diff or an MR.
argument-hint: "[branch | MR link] [vs <base>]"
---

# lore:review

Guard: if `.kb/lore.yaml` does not exist, reply "This repo is not initialized for lore; run /lore:init" and stop.

For a ticket being worked with `lore:start`, its Phase C already does this; use this command for everything else.

## 1. Pin down the change

- **Target**: the argument's branch; for an MR link, read the MR (same access order as `lore:start` gate 0a) for its source branch, target branch and description. No argument: the current branch, plus uncommitted changes.
- **Base**: in this order: `vs <base>` from the argument, the MR's target branch, `base` in a brief whose `branch` is the target, otherwise ask the user with the numbered list from `node .kb/.lore/bin/kb-base.mjs`.
- Fetch what is needed (`git fetch origin <branch> <base>`), never check out or change someone else's branch. The diff is `git diff origin/<base>...<target>`.
- **What it must do**: the brief or spec if one matches, else the MR or ticket description, else the commit messages. Tell the user which one, and that intent inferred from commits is weak.

Show the user one line before starting: target, base, files and lines changed, source of intent.

## 2. Review

Start a fresh `general-purpose` subagent (`model` = `models.review` in `.kb/lore.yaml`, default opus) with the reviewer brief of 7a in `.kb/.lore/refs/phase-c.md` (the Phase C file of `lore:start`), replacing the brief/diff references with the intent source and the diff command above. For a large diff (roughly 1000 lines or more), ask the user whether to also run `/code-review` at a higher effort.

## 3. QC suggestions

For a lore ticket, QC is its own role: run 7c of `lore:start` (`.kb/.lore/refs/phase-c.md`) after this review is accepted, not here. For any other change, propose test cases from the change (`TC | conditions / steps | expected result | auto/manual`), focused on what the diff can break; run nothing until the user approves them.

## 4. Report

First sentence: whether the change looks ready, and the one or two findings that decide it. Then the findings table `id | severity | file:line | issue | failure scenario`, then the TCs. Save to `.kb/.work/review-<target-slug>.md`.

- Own branch: offer to fix each finding; the user decides which.
- Someone else's branch: change nothing. Offer comment drafts in the colleague tone of `lore:start` (address forms from `people:`); never post them yourself.

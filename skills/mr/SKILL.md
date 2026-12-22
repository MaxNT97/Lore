---
name: mr
description: Draft the merge request (or pull request) title and description for the current branch from the ticket brief and the diff, following the repo's own MR template and commit/branch conventions. Use when code is done and the user wants to open an MR.
argument-hint: "[ticket id]"
---

# lore:mr

Guard: if `.kb/lore.yaml` does not exist, reply "This repo is not initialized for lore; run /lore:init" and stop.

The reader is the human reviewer: they should understand what changed and where to look hardest without opening the ticket.

## 1. Inputs

- The brief for the current branch (`.kb/.work/<ticket>.md` whose `branch` matches, or the argument), its spec, `.review.md` and `.handoff.md` if they exist. Reuse the handoff's MR part rather than rewriting it.
- No brief: the ticket (if the user gives one), `git log origin/<base>..HEAD`, and the diff. Say the description is built from commits only.
- Target branch: the brief's `base`; otherwise ask, with the numbered list from `node .kb/.lore/bin/kb-base.mjs`.
- Diff: `git diff --stat origin/<base>...HEAD`, then the files that matter.

## 2. Follow the repo's format

- **Template**: `.gitlab/merge_request_templates/*.md` or `.github/pull_request_template.md` / `.github/PULL_REQUEST_TEMPLATE/`. With several, pick by the ticket type (bug → bug fix, feature → feature, refactor, improvement…) and say which one; ask if unclear. Keep every section, checkbox and quick action (`/label …`) of the template; fill sections from the brief, and mark a section "unknown" rather than invent content.
- **Title**: the repo's commit convention (`.kb/conventions/commit.md`, or a commit-message skill the user chose to follow in `ai_resources`, e.g. `[PROJ-###] type(scope): subject`, ASCII if the hook requires it).
- **People**: never invent reviewer names or @mentions. Ask who reviews, or leave the template placeholder as is.
- **Language**: the language of the template and recent MRs; ask if mixed.
- No Claude attribution anywhere.

## 3. Content

Fill the template with: the problem and root cause (one line each), the chosen solution and the rejected ones with why, the change by file or area, where to look hardest (risky spots, shared components), how it was tested (regression test, QC test cases from `.kb/.work/<ticket>.qc.md` with results, what is still manual), potential impact, and the review findings that still shape the code. With a spec, reference the `AC` ids.

Write it for a reviewer who reads it once, in the document register of the lore style:
- **Say each thing once.** A short summary block (when the template has one) states the gist in a few lines and points to the detail; it never restates the detail sections. A rule or limitation appears in the one section where it belongs, not again in the risks or the summary.
- **One name per concept.** Technical terms stay in the English developers use (tracker, session, click, payload, legacy log); a code name is explained once where it first appears, then used as is. No coined translations, no two names for the same thing.
- **Natural sentences.** The text around the terms reads as written in the description's language, not translated from English; a definition states one thing per sentence.
- **Only what the reviewer needs.** Review findings: keep those that led to a decision still visible in the code (a rule kept on purpose, a known limitation, a rejected approach), each with its resolution; drop findings that were simply fixed, and anything outside the change (other submodules, local setup, the workflow itself). Name people by role ("the developer confirmed QoS is on"), never as "user", which reads as the end user.
- **No lore labels.** Headings carry their content; no section letters or internal ids (`A–H`, `TC3`, `R2`) unless the template uses them. `AC` ids are fine when the spec is linked.
- **Numbers that agree.** Before showing it, check every count and name against the rest of the text and the run logs: test suites and test totals match the tests listed, files listed match the diff, command ids and thresholds match the code. Fix any mismatch before showing the draft.

## 4. Deliver

Show the title and the full description in one copyable block, and save them to `.kb/.work/<ticket>.mr.md`. Then list what is left before opening the MR: uncommitted changes, unpushed commits, open review findings, failing or not-run QC test cases.

Pushing and creating the MR are outward-facing: do them only if the user asks, and confirm the remote branch and target first. Before pushing, run the pre-push check of step 7h in `.kb/.lore/refs/phase-c.md` (base distance, predicted conflicts, remote branch state, outgoing diff) and recommend a rebase or merge when needed. If they ask, use `glab mr create` / `gh pr create` when available, otherwise give the push command and the MR URL to open.

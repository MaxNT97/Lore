---
name: status
description: Show where work stands in a repo set up with kit - the open ticket's phase, branch, open questions and next step, plus stale knowledge and new or changed AI resources. Use when the user comes back to work, opens a new session, or asks what is going on. Read-only.
argument-hint: "[ticket id]"
---

# kit:status

Guard: if `.kb/kit.yaml` does not exist, reply "Repo chưa init kit, chạy /kit:init" and stop.

This command only reads. It changes no file, branch or decision.

## Gather

- Tickets: the brief named in the argument, otherwise every `.kb/.work/<ticket>.md` whose `phase` is not `done`. From each, read the frontmatter (`phase`, `branch`, `base`, `locked_at`), the open items under `## Câu hỏi` (count blocking ones), the last line of `## Tiến độ`, and whether `<ticket>.review.md`, `.handoff.md` or `.mr.md` exist.
- Git: current branch, `git status --short | wc -l`, and whether the current branch is the brief's `branch`.
- Knowledge: `node .kb/.kit/bin/kb-check.mjs --count`.
- AI resources: `node .kb/.kit/bin/kb-ai.mjs --changed`.

## Answer

First sentence: what the user should do next, e.g. "ZPC-1918 đang chờ ông chốt kế hoạch (gate 3b), còn 2 câu hỏi chặn." Then, only if there is more than one open ticket, a table `ticket | giai đoạn | nhánh | còn mở | bước tiếp`. Then one line each, only when non-zero or wrong:

- the current branch differs from the ticket's branch;
- uncommitted changes;
- stale knowledge entries;
- new or changed AI resources (they are raised in the next `kit:ticket` first round, or now if the user wants).

Say how to continue: `/kit:ticket <id>` resumes from the brief. No open ticket: say so in one line and suggest `/kit:ticket <link>`.

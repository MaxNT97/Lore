---
name: report
description: Write a work report for a day, week, month or year from what lore recorded in this repo (tickets, commits, knowledge, tokens), following a template the user confirmed for that kind of report. The first run for a kind asks whether the user provides a template or wants one suggested, iterates until the user confirms, and saves it for reuse. Use when the user asks for a daily, weekly, monthly or yearly report, e.g. /lore:report week.
argument-hint: "day | week | month | year [--edit]"
---

# lore:report

Guard: if `.kb/lore.yaml` does not exist in the repo root, reply with one line ("This repo is not initialized for lore; run /lore:init") and stop.

A report covers this repo only. Each kind (`day`, `week`, `month`, `year`) has its own template, so each can serve a different reader (a lead, the user's own review). Everything the user sees follows lore's style: one step per message, every decision through `AskUserQuestion` with a recommendation, the report itself in the document register, in the repo's `chat_language`.

## 1. Kind

Read the kind from the arguments. If it is missing or not one of the four, ask through `AskUserQuestion`: `Week (Recommended)`, `Day`, `Month`, `Year`. `--edit` means: go to step 2 with the existing template as the starting draft, even if one is saved.

## 2. Template — CHECKPOINT (only if `.kb/reports/templates/<kind>.md` is missing, or `--edit`)

Ask through `AskUserQuestion` how to get the template: `Use the suggested template (Recommended)` or `I will provide a template` (the user pastes it or gives a file path in the free-text field). Then ask who reads this kind of report: `Lead or manager (Recommended)` for `day` and `week`, `Personal review (Recommended)` for `year`, both options always offered, free text for another reader.

- **User's template**: keep its structure, headings, order and wording exactly. Only add, under each section, a short instruction comment saying which data fills it (step 4). Where a section asks for something lore has no data for (e.g. hours worked, meetings), keep it and mark in the comment that the user fills it in or that lore asks each time; never invent a source.
- **Suggested template**: draft one that fits the kind and the reader. Starting points, adapted to the reader:
  - day, for a lead: done today, in progress with the current step, blockers and what is needed, plan for tomorrow; a few lines each.
  - week, for a lead: summary in two or three sentences; tickets done (type, problem, outcome); tickets in progress (phase, next step, expected finish if known); blockers and risks; plan for next week.
  - month: outcomes by area or domain, tickets done and their impact, recurring problems, knowledge captured (facts, decisions, playbooks), process notes (returns to analysis, review findings), next month's focus.
  - year, for self-review: main achievements with impact, areas of the codebase owned or learned, quality signals (review findings, reworks, lessons), growth and what to improve, goals for next year.
  For a personal reader, add the internal measures lore has: tokens by ticket, returns to analysis, deviations, lessons. For a lead, leave them out unless the user asks.

Show the draft, then a preview: the same template filled with the data of the most recent finished period of that kind (run step 4 for it), so the user sees what a real report would look like. Ask through `AskUserQuestion`: `Confirm template (Recommended)` or `Edit` (the user writes the change in the free-text field). Apply each change and show the template again, until the user confirms. Never save before the confirmation.

On confirmation, write `.kb/reports/templates/<kind>.md`:

```md
---
kind: week
reader: lead
source: suggested | user
confirmed_at: <YYYY-MM-DD>
---
# Weekly report {{from}} – {{to}}
## Overview
<!-- 2–3 sentences: tickets done, in progress, the most notable point. Source: tickets. -->
...
```

`{{from}}`, `{{to}}` and `{{repo}}` are the only placeholders; the HTML comments are instructions for filling, never printed in the report.

## 3. Date range — CHECKPOINT (every run)

Always ask the range through `AskUserQuestion`, with the dates written out: for `week`, `This week: <Monday> – <today> (Recommended)` and `Last week: <Monday> – <Sunday>`; for `day`, today and yesterday; for `month` and `year`, the current one to date and the previous one. The free-text field takes any other range (`2026-12-01 to 2026-12-15`). Weeks start on Monday. Use the local date of this machine.

## 4. Collect

```bash
node .kb/.lore/bin/kb-report.mjs --from <YYYY-MM-DD> --to <YYYY-MM-DD>
```

It prints, for the range: the tickets active in it (done in it, or open at its end) with type, size, title, phase changes, returns to analysis, deviations and the current step of open ones; the user's own commits on all branches; the knowledge entries written or updated; tokens by ticket. For detail the template asks for (a root cause, the chosen option, an MR link), read the ticket's brief in `.kb/.work/`. If the template needs something lore does not have, ask the user once through `AskUserQuestion` (with `Leave this section empty (Recommended)` and free text), or write "unknown"; never invent work, dates, links or numbers.

## 5. Write

Fill the template in order. Write in the document register (lore style): concepts and outcomes first, system and behavior terms, no file paths or code detail unless the template asks for them. Group by purpose, not by data source; a ticket appears once, in the section where it belongs. Security (`.kb/.lore/refs/security.md`): no secrets, no user personal data from tickets or logs (names of end users, phone numbers, message content).

Show the report in chat, then save it as `.kb/reports/<kind>/<from>_<to>.md` (if that file exists, ask before replacing it, recommending replace). Then ask through `AskUserQuestion`: `Finalize report (Recommended)` or `Edit`. A change to this report's content is applied to this report only. A change to its structure (a section added, removed, renamed or reordered, or a rule for every report) is applied, and then ask whether to save it into the template too, recommending yes.

`.kb/` is git-excluded, so nothing here is committed or sent anywhere; the user copies the report where it is needed.

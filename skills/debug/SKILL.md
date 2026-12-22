---
name: debug
description: Simulate a ticket through the lore:start workflow without side effects, to see how the flow actually runs - every message, dashboard, question and button, plus a trace of the rules applied and the actions that would run. Use when the user wants to test or preview the lore workflow, e.g. /lore:debug PROJ-123 or /lore:debug "ticket description" --auto.
argument-hint: "[ticket link | id | description | sample] [--auto]"
---

# lore:debug

Guard: if `.kb/lore.yaml` does not exist in the repo root, reply with one line ("This repo is not initialized for lore; run /lore:init") and stop.

Run the `lore:start` workflow exactly as that skill and its phase files (`.kb/.lore/refs/phase-a.md`, `phase-b.md`, `phase-c.md`, each read when its phase starts) describe, on the given ticket, inside a sandbox. The point is to show the real flow, so follow `lore:start` and `.kb/.lore/refs/reporting.md` as written; never shorten or improve the flow for the simulation. Talk in the repo's chat language (`chat_language` in `.kb/lore.yaml`; the language check of `lore:start` runs as usual, with any change shown rather than written).

## Input

- A link, id or description: read it as gate 0a does. A link is read for real (reading is allowed), but `ticket_sources` is not updated.
- `sample` or no argument: invent a small, neutral bug ticket from this repo's code: pick a real component found by a quick look, describe a plausible symptom, and say clearly that the ticket is invented.
- `--auto`: run without waiting (see Modes).

## Sandbox

Everything the workflow would change is simulated, not done:

| Action in lore:start | In debug |
|---|---|
| Read code, git history, kb, the ticket | done for real |
| Explore and plan review subagents | run for real, read-only |
| Code review subagent (7a) | Phase B makes no code, so there is no diff: show the review that would run (model, diff range) and simulate its outcome, saying it is simulated |
| Write the brief and the MVP spec, `## Progress`, `## Deviations` | written under `.kb/.work/debug/` only (`<ticket>.md`, `<ticket>.spec.md`), at the same moments as in a real run (created at the read step, one line per finished step), so `phase_log` times are real |
| Renaming the brief to a tracker id | ask the question exactly as `lore:start` does; on yes, show the rename, keep the debug file name |
| `lore.yaml` changes (address, prefix, ticket sources, AI resource decisions, chat language, sensitive files, models) | shown as the change that would be made, not written |
| `kb-secure.mjs apply` (ask rules in `.claude/settings.local.json`) | not run; shown as the rules that would be added |
| `git fetch` | done (it changes no branch or file) |
| Handoff subagent (7g) | run for real; it writes only under `.kb/.work/debug/` |
| `kb-stats` at write-back | not available for a debug brief; say that token usage is not reported |
| `kb-pick` (gate 0, and when the files are known) | not run, since it writes `.kb/INDEX.md` and the pick log; read `.kb/INDEX.md` and pick the entries by their paths by hand, saying so |
| `git switch`, `git worktree`, stash, discard, commit, push | not run; shown as the exact command |
| Code edits and new tests in Phase B | not made; show the planned change per step (file, old logic → new logic, the test that would be written and why it would fail first) |
| Running tests or builds | not run; show the `kb-run` command that would run |
| QC execution, MR drafting, kb write-back | QC cases are written for real by the QC subagent; execution, the MR and kb writes are shown as what would happen |

Never touch the working tree outside `.kb/.work/debug/`, never change `.kb/` entries or `lore.yaml`, and never send anything outside the machine.

## Modes

- **Interactive** (default): the user plays the developer. Every checkpoint, transition and question works as in `lore:start`, with the same buttons, and waits for the answer.
- **Auto** (`--auto`): play the developer yourself by accepting the marked recommendation at every checkpoint and transition, and the stated default for every question. A question that only the developer can answer (content to paste, a fact not in the repo) gets a clearly labeled invented answer. A recommended `/compact` or `/model` switch cannot run inside the run: print the question, note it as accepted, and continue as if the developer had come back from it. Still print every message the user would see, in order, so the whole flow can be read end to end. Stop early only if the flow is blocked in a way no recommendation covers, and say why.

## Trace

After each message of the workflow, add one short block marked `[debug]` that is not part of the real flow. It says, in the chat language and in plain words (no fixed labels, no rule or gate names), three things: why the flow sent this message at this point, what a real run would execute here (the exact command or write, or that nothing runs), and what the real flow now waits for. For example:

```
[debug] Phase A · Branch
  Reached base selection because the ticket branch does not exist yet.
  A real run would execute: git switch -c dev/fix/search/... origin/release/26.12.20
  A real run stops here and waits for you to pick the base.
```

Keep it to these three lines. It shows what the real run would do at this point without hiding the real message above it.

## End

When the flow ends (handoff and write-back simulated) or the user stops it, give a short summary:

- the path taken: steps in order with their final status symbols, as in the full dashboard;
- how many times the flow waited for the user, and at which steps;
- the simulated actions that a real run would perform, grouped by kind (git, code, tests, kb);
- any place where the flow did not follow `lore:start` or `reporting.md` (two steps in one message, a choice without a recommendation, an internal id shown in chat, a transition without asking). This is the main output of a debug run: list each with the step and what was expected.

Offer to delete `.kb/.work/debug/<ticket>.md`; delete only on the user's yes.

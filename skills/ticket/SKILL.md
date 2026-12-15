---
name: ticket
description: High-level gated workflow for working a ticket (bug, feature, perf/crash, config/flag) in a repo set up with kit (.kb/kit.yaml).
argument-hint: "<ticket id or description>"
---

# kit:ticket

Guard: if `.kb/kit.yaml` does not exist in the repo root, reply with one line ("Repo chưa init kit, chạy /kit:init") and stop.

Repo rules (CLAUDE.md, AGENTS.md, `.claude/rules`, `.agents/` guardrails and skills) override this workflow wherever they differ. Talk to the user in Vietnamese, briefly. Don't move past a gate until it is met; say which gate you are at.

Pick the ticket type and read its reference from `.kb/.kit/refs/` only when you reach gate 2: `bug-ui.md`, `feature.md`, `perf-crash.md`, `config-flag.md`.

## Token rules (all gates)

- Every test, typecheck, lint or build command goes through `node .kb/.kit/bin/kb-run.mjs <name> [--baseline <name>] -- <command>`. It keeps the full log in `.kb/.kit/runs/<name>.log` and prints only the summary, the failures and a few detail lines. Read the log only by line range, when the summary is not enough. Never pipe raw test output into the conversation.
- Wide searches (more than ~3 files to open, or "where is X handled") go to an `Explore` subagent with `model: haiku` (`sonnet` if the reasoning is subtle). Ask it for conclusions with file:line references, not file contents. Read only the lines you then need.
- Grep before reading; read by line range in large files.
- One ticket per session. At the end of gate 3 and gate 5, give a 3-line state summary (decision, files, what's next) and suggest the user run `/compact` so the context stays small.

## Gates

0. **Load knowledge**: use the `kit:kb` skill (start).
1. **Understand**: state the symptom, repro steps and expected behavior (for a feature: goal, scope, acceptance). If any is missing or ambiguous, ask. Don't guess.
2. **Root cause vs symptom**: find where the behavior originates and explain why, with file:line evidence (explore via subagent). Separate the root cause from where it shows up. Once the files are known, run `kb-pick.mjs <paths>` again for entries you didn't load yet.
3. **Approaches**: give at least 2 options with trade-offs (risk, scope, side effects). The user picks. No code edits before this.
4. **Env and baseline**: check the runtime against `.kb` conventions (Node version, package manager, test command). Before changing anything, run the relevant tests with `kb-run.mjs base-<scope> -- <cmd>`; failures already present are part of the baseline.
5. **Fix and regression test**: implement the chosen approach. Add a test that fails without the fix and passes with it; show both runs via `kb-run.mjs`. If a test is not feasible, say why and give manual repro steps.
6. **Verify**: run the targeted tests first, then the full suite once, each with `--baseline` so only new failures show. Typecheck and lint the changed files with the repo's own commands, also via `kb-run.mjs`.
7. **Report**: what changed, what was verified (the `kb-run` names and commands), what was not verified, and the risks left.
8. **Write back**: use the `kit:kb` skill (end).

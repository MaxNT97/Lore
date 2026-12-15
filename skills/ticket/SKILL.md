---
name: ticket
description: High-level gated workflow for working a ticket (bug, feature, perf/crash, config/flag) in a repo set up with kit (.kb/kit.yaml), with user checkpoints on root cause, solution choice and plan.
argument-hint: "<ticket id or description>"
---

# kit:ticket

Guard: if `.kb/kit.yaml` does not exist in the repo root, reply with one line ("Repo chưa init kit, chạy /kit:init") and stop.

Repo rules (CLAUDE.md, AGENTS.md, `.claude/rules`, `.agents/` guardrails and skills) override this workflow wherever they differ. Talk to the user in Vietnamese, briefly. Say which gate you are at.

Pick the ticket type and read its reference from `.kb/.kit/refs/` only when you reach gate 2: `bug-ui.md`, `feature.md`, `perf-crash.md`, `config-flag.md`.

## Checkpoints

The user makes the decisions. At a **CHECKPOINT**, present what is asked, end your turn, and wait. Only an explicit answer from the user passes it ("ok", a choice, an edit). Silence, your own confidence or an earlier approval of something else does not. If the user pushes back, revise and present the checkpoint again.

## Token rules (all gates)

- Every test, typecheck, lint or build command goes through `node .kb/.kit/bin/kb-run.mjs <name> [--baseline <name>] -- <command>`. It keeps the full log in `.kb/.kit/runs/<name>.log` and prints only the summary, the failures and a few detail lines. Read the log only by line range, when the summary is not enough. Never pipe raw test output into the conversation.
- Wide searches (more than ~3 files to open, or "where is X handled") go to an `Explore` subagent with `model: haiku` (`sonnet` if the reasoning is subtle). Ask it for conclusions with file:line references, not file contents. Read only the lines you then need.
- Grep before reading; read by line range in large files.
- One ticket per session. After checkpoints 3 and 3b, give a 3-line state summary (decision, files, what's next) and suggest the user run `/compact` so the context stays small.

## Gates

0. **Load knowledge**: use the `kit:kb` skill (start). Mention any `decision-*` entry that touches this area.

1. **Understand**: state the symptom, repro steps and expected behavior (for a feature: goal, scope, acceptance). If any is missing or ambiguous, ask. Don't guess.

2. **Root cause — CHECKPOINT**: find where the behavior originates (explore via subagent), then present:
   - the cause chain, each step with file:line;
   - evidence, split into **verified** (repro, log, test run, code read) and **inferred**;
   - confidence (high/medium/low) and the hypotheses ruled out, with why;
   - what would confirm it if confidence is not high.
   For a feature, present the extension points and constraints instead. Once the files are known, run `kb-pick.mjs <paths>` for entries not loaded yet.

3. **Solutions — CHECKPOINT**: 2–3 genuinely different options (not variants of one). Present a table, one row per criterion, one column per option, a short concrete note in each cell:
   - fixes root cause vs guards the symptom
   - blast radius (files, modules, other users of the component)
   - regression risk
   - testability
   - fit with existing repo patterns (cite one)
   - effort
   - perf / backward compatibility
   List each option's weaknesses as plainly as its strengths. Put your recommendation **after** the table, in its own short section, with the one or two criteria that decide it. The user may pick, combine, ask to dig into one, or bring their own option; evaluate theirs with the same table.

3b. **Plan — CHECKPOINT**: for the chosen option:
   - files to change and what changes in each;
   - the regression test: what it asserts and why it fails without the fix (or why no test is feasible, and the manual check instead);
   - what is explicitly out of scope.
   No code edits before this checkpoint passes.

4. **Env and baseline**: check the runtime against `.kb` conventions (Node version, package manager, test command). Before changing anything, run the relevant tests with `kb-run.mjs base-<scope> -- <cmd>`; failures already present are part of the baseline.

5. **Fix and regression test**: implement the approved plan. Show the regression test failing without the fix and passing with it, both via `kb-run.mjs`.
   **Deviation — CHECKPOINT**: if the plan turns out wrong, the scope grows, or you need to touch a file not in the plan, stop and explain what you found and the options. Don't switch approach on your own.

6. **Verify**: run the targeted tests first, then the full suite once, each with `--baseline` so only new failures show. Typecheck and lint the changed files with the repo's own commands, also via `kb-run.mjs`.

7. **Report**: what changed, what was verified (the `kb-run` names and commands), what was not verified, the risks left, and any deviation from the approved plan.

8. **Write back**: use the `kit:kb` skill (end). Include the decision record from gate 3.

---
name: ticket
description: High-level gated workflow for working a ticket (bug, feature, perf/crash, config/flag) in a repo set up with kit (.kb/kit.yaml).
argument-hint: "<ticket id or description>"
---

# kit:ticket

Guard: if `.kb/kit.yaml` does not exist in the repo root, reply with one line ("Repo chưa init kit, chạy /kit:init") and stop.

Repo rules (CLAUDE.md, AGENTS.md, `.claude/rules`, `.agents/` guardrails and skills) override this workflow wherever they differ. Talk to the user in Vietnamese, briefly. Don't move past a gate until it is met; say which gate you are at.

Pick the ticket type and read its reference from `.kb/.kit/refs/` only when you reach gate 2: `bug-ui.md`, `feature.md`, `perf-crash.md`, `config-flag.md`.

## Gates

0. **Load knowledge**: use the `kit:kb` skill (start).
1. **Understand**: state the symptom, repro steps and expected behavior (for a feature: goal, scope, acceptance). If any is missing or ambiguous, ask. Don't guess.
2. **Root cause vs symptom**: find where the behavior originates and explain why, with file:line evidence. Separate the root cause from where it shows up.
3. **Approaches**: give at least 2 options with trade-offs (risk, scope, side effects). The user picks. No code edits before this.
4. **Env and baseline**: check the runtime against `.kb` conventions (Node version, package manager, test command). Run the relevant tests before changing anything and save the result as the baseline (including tests that already fail).
5. **Fix and regression test**: implement the chosen approach. Add a test that fails without the fix and passes with it; show both runs. If a test is not feasible, say why and give manual repro steps.
6. **Verify**: run the suite and compare it with the baseline (new failures only), then typecheck and lint the changed files with the repo's own commands.
7. **Report**: what changed, what was verified (with commands), what was not verified, and the risks left.
8. **Write back**: use the `kit:kb` skill (end).

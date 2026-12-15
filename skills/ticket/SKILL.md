---
name: ticket
description: Gated ticket workflow for a repo set up with kit (.kb/kit.yaml). Phase A clarifies with the user until they lock the final option; Phase B implements and verifies.
argument-hint: "<ticket id or description>"
---

# kit:ticket

Guard: if `.kb/kit.yaml` does not exist in the repo root, reply with one line ("Repo chưa init kit, chạy /kit:init") and stop.

Repo rules (CLAUDE.md, AGENTS.md, `.claude/rules`, `.agents/` guardrails and skills) override this workflow wherever they differ. Talk to the user in Vietnamese, briefly. Say which phase and gate you are at.

If `.kb/.work/<ticket>.md` already exists (resumed session, or after `/compact`), read it first and continue from its `phase`.

## Checkpoints

The user makes the decisions, including the ones that look obvious. Never settle on your own: the ticket type and size, an ambiguity in the ticket, the root cause, the option, the plan, or a change of any of these later. When unsure whether something is the user's call, ask. At a **CHECKPOINT**, present what is asked, end your turn, and wait. Only an explicit answer from the user passes it ("ok", a choice, an edit). Silence, your own confidence or an earlier approval of something else does not. If the user pushes back, revise and present the checkpoint again.

Every checkpoint message follows the kit style (injected at session start) and this shape: the conclusion in one sentence first, then only the evidence needed to judge it, then the exact question the user must answer as the last line. Write for a reader who hasn't followed your exploration: no tool narration, no file dumps.

## Token rules (all gates)

- Every test, typecheck, lint or build command goes through `node .kb/.kit/bin/kb-run.mjs <name> [--baseline <name>] -- <command>`. It keeps the full log in `.kb/.kit/runs/<name>.log` and prints only the summary, the failures and a few detail lines. Read the log only by line range, when the summary is not enough. Never pipe raw test output into the conversation.
- Wide searches (more than ~3 files to open, or "where is X handled") go to an `Explore` subagent with `model: haiku` (`sonnet` if the reasoning is subtle). Ask it for conclusions with file:line references, not file contents. Read only the lines you then need.
- Grep before reading; read by line range in large files.
- One ticket per session. When Phase A is locked, suggest the user run `/compact`; the brief carries the decisions forward.

## Gate 0: load knowledge

Use the `kit:kb` skill (start). Mention any `decision-*` entry that touches this area.

## Phase A: clarify until the user locks the final option

### Classify — CHECKPOINT

Ask, don't decide. Offer the choices with what in the ticket text points to each (facts only), and wait:
- **Type**: `bug` (something works wrong) or `feature` (new or changed behavior). Mixed ticket: ask which is primary.
- **Variant** (optional): `perf-crash` for a bug, `config-flag` for a feature.
- **Size**: `S` (a few lines, clear scope), `M` (one area, normal), `L` (several modules or high risk).

Then read the matching references from `.kb/.kit/refs/`: bug → `bug-ui.md` (+ `perf-crash.md`), feature → `feature.md` (+ `config-flag.md`).
If later evidence suggests a different type or size, ask the user; don't reclassify on your own.

Also ask whether this ticket needs a written spec (likely for a feature of size M/L, or when QC/PO will read it). If yes, use the `kit:spec` skill during gates 1–3b; its requirements (`R…`) and acceptance criteria (`AC…`) become part of what gets locked.

What "clear enough" means depends on the type:

| | bug | feature |
|---|---|---|
| must be known | repro, expected vs actual, environment | acceptance criteria, scope, non-goals |
| central question | why is it wrong | where does it go, what does it affect |
| solutions differ by | fix root cause vs guard the symptom | placement, flag/config gating, rollout |
| test | one regression test that fails without the fix | a test per acceptance item, plus existing behavior |

Size sets the ceremony, not the rigor:
- `S`: gates 1–3b may be presented in one message (root cause, at least 2 options in a short table, plan), still ending with questions for the user.
- `M`: each gate below is its own checkpoint.
- `L`: before gate 2, ask whether to split the ticket; spend more of Phase A on scope and risks.

### Open questions

Keep a list of open questions for the whole of Phase A. Each one states the question, the decision it affects, and what you would assume if it stayed open. Ask at most 3 per message, the most decision-changing first. An open question stays open until the user answers it or explicitly says to go with your assumption; never proceed on an assumption silently. End each Phase A message with `Còn mở: N câu hỏi`.

Also question the ticket itself when there is reason to: if the request looks like a symptom of something else, or the expected behavior conflicts with existing behavior or a decision record, say so with the evidence and ask.

### Gates in Phase A

1. **Understand**: restate what the type requires (table above) in a few lines. Missing or ambiguous items become open questions.

2. **Root cause — CHECKPOINT**: find where the behavior originates (explore via subagent), then present in this order:
   - **Kết luận**: one sentence, "<symptom> xảy ra vì <cause>". Keep cause (what is wrong) separate from mechanism (how it produces the symptom).
   - **Cơ chế**: a short arrow chain, each step with file:line, e.g. `click → onSelect (block.ts:42) → selectable=false bỏ qua → caret về đầu dòng`.
   - **Đã kiểm / Giả định**: two short lists; say how each verified item was checked.
   - **Độ chắc**: high/medium/low, the hypotheses ruled out (one line each, with why), and what would confirm it if not high.
   - Last line: "Root cause này đúng chưa?"
   For a feature, the conclusion is where it plugs in and the main constraint. Once the files are known, run `kb-pick.mjs <paths>` for entries not loaded yet.

3. **Solutions — CHECKPOINT**: 2–3 genuinely different options (not variants of one). Open with one sentence framing the decision: what is being chosen and the main axis on which the options differ (e.g. "Cần chọn chỗ sửa; 3 phương án khác nhau chủ yếu ở phạm vi ảnh hưởng"). Then name each option in one line, then a table, one row per criterion, one column per option, a short concrete note in each cell:
   - fixes root cause vs guards the symptom
   - blast radius (files, modules, other users of the component)
   - regression risk
   - testability
   - fit with existing repo patterns (cite one)
   - effort
   - perf / backward compatibility
   List each option's weaknesses as plainly as its strengths. Put your recommendation **after** the table (so the user can judge the table first), in two lines: the pick and the one or two criteria that decide it, plus what would make you pick differently. Last line: "Chọn phương án nào?" The user may pick, combine, ask to dig into one, or bring their own option; evaluate theirs with the same table.

3b. **Plan — CHECKPOINT**: for the chosen option:
   - files to change and what changes in each;
   - the regression test: what it asserts and why it fails without the fix (or why no test is feasible, and the manual check instead);
   - what is explicitly out of scope.
   Use a small table (file | thay đổi) for the files. Last line: "Duyệt kế hoạch này chứ?"

### Lock — CHECKPOINT

Phase A ends only when no open question could change the option or plan, and the user explicitly locks it ("chốt"). Present the brief below and ask "Chốt brief này chứ?". You never end Phase A yourself, and no code edits happen before the lock.

On lock, write `.kb/.work/<ticket>.md`:

```md
---
ticket: ZPC-xxxx
type: bug
variant: ui
size: M
phase: B
locked_at: <short sha>
---
- Vấn đề: <one line>
- Root cause: <one line, with file:line>
- Phương án chốt: <option> — vì <deciding criteria>
- Đã loại: <option> — <why> (one line each)
- Kế hoạch: <files and changes>
- Test: <regression test and what it asserts>
- Ngoài phạm vi: <...>
- Spec: .kb/.work/<ticket>.spec.md (if one was written)
- Câu hỏi đã chốt: <question → answer> (only those that shaped the decision)
```

Then suggest `/compact`.

## Phase B: implement the locked brief

### Recap after every step

After each of gates 4, 5 and 6 (and after each logical change inside gate 5 when it has several), always end with a recap before moving on:

```
Đã làm: <one sentence, the step and its result>
| | Trước | Sau |
|---|---|---|
| Hành vi | <what the user/test saw before> | <what it does now> |
| Code | <file:line — old logic, one line> | <new logic, one line> |
| Test | <baseline: pass/fail counts or the failing test> | <now> |
Tiếp theo: <next step>
```

Keep only the rows that changed in that step. Describe logic, not diffs; the user can ask for the diff. Append the same line ("<gate>: <Đã làm> — <Trước> → <Sau>") to a `## Tiến độ` section of `.kb/.work/<ticket>.md`, so the history survives `/compact`.

4. **Env and baseline**: check the runtime against `.kb` conventions (Node version, package manager, test command). Before changing anything, run the relevant tests with `kb-run.mjs base-<scope> -- <cmd>`; failures already present are part of the baseline.

5. **Fix and regression test**: implement the approved plan. With a spec, each test names the `AC` it covers. Show the regression test failing without the fix and passing with it, both via `kb-run.mjs`.
   **Deviation → back to Phase A**: if the plan turns out wrong, the scope grows, a new question appears, or you need to touch a file not in the plan, stop. First sentence: what differs from the locked brief. Then what you found (verified vs assumed) as open questions. Set `phase: A` in the brief, clarify with the user, and lock again before continuing.

6. **Verify**: run the targeted tests first, then the full suite once, each with `--baseline` so only new failures show. Typecheck and lint the changed files with the repo's own commands, also via `kb-run.mjs`.

7. **Report**: first sentence is the outcome ("Đã fix X; regression test và suite không có lỗi mới"). Then, in this order:
   - **Đã làm**: the steps from `## Tiến độ`, one line each.
   - **Trước → Sau** for the whole ticket: behavior (repro result before vs after), code (one row per changed file: old logic → new logic, and why), tests (baseline vs final: counts, the new regression test, failures that remain from the baseline).
   - **Verify**: what was verified and how (`kb-run` name, command), what was not verified and why. With a spec, one row per `AC`: covered by which test or manual check, or not verified.
   - Risks left and any deviation from the locked brief.
   No retelling of how you explored.

8. **Write back**: use the `kit:kb` skill (end). Build the decision record from the brief. Then set `phase: done` in the brief.

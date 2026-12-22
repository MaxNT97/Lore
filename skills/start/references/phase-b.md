# lore:start · Phase B

The rules in `lore:start` apply throughout.

## Phase B: implement the locked brief

### Recap after every step

After each of gates 4, 5 and 6 (and after each logical change inside gate 5 when it has several), give a step report (`reporting.md`); size S gives one report at the end, after verify and self-check, covering every step, with the transition question only there (a new case, a failed check or a plan change still stops the work at once). Its **Result** field for a code step is this table:

```
| | Before | After |
|---|---|---|
| Behavior | <what the user/test saw before> | <what it does now> |
| Code | <file:line — old logic, one line> | <new logic, one line> |
| Test | <baseline: pass/fail counts or the failing test> | <now> |
```

Then the transition question (buttons), as under Checkpoints.

Keep only the rows that changed in that step. Describe logic, not diffs; the user can ask for the diff. Append one line ("<step>: <result> — <Before> → <After>") to `## Progress` in `.kb/.work/<ticket>.md`, so the history survives `/compact`. Steps of Phase A and C are appended there too, one line each, as they finish.

### Working rules

- Follow the locked steps in order. After each step: run its check, then `lint --fix` (the repo's own lint command) and the repo's formatter (e.g. `prettier --write`, per `.kb/conventions/code.md`) on the files changed in that step, then the recap. Report only errors that weren't auto-fixed.
- **No logic outside the plan.** A condition, branch, threshold or behavior that the locked plan doesn't contain is a plan change, even when it looks small or is meant to keep a test passing: stop, present it as an approval gate (what, why, which variant it affects), and code it only after the user approves. This also holds while handling review findings.
- **Two failed attempts, then stop.** If a step's check still fails after two fixes, stop changing code. State a hypothesis for why, test it cheaply (a log line, a smaller test, reading the exact path), and fix only once the cause is confirmed. If the hypothesis shakes the root cause or the plan, it's a deviation: back to Phase A. Log it under `## Deviations`.
- Edit with targeted replacements, never rewrite whole files; don't re-read a file you just edited; read `kb-run` logs by line range, not whole.
- Slow commands (full suite, full typecheck) run in the background (`run_in_background`) through `kb-run`, so you keep working while they run; read their summary when they finish.

4. **Env and baseline**: check the runtime against `.kb` conventions (Node version, package manager, test command); if the shell's default differs, switch with `runtime.switch` from `.kb/lore.yaml` rather than searching for a version manager again. Before changing anything, run the targeted tests with `kb-run.mjs base-<scope> -- <cmd>`, and start the full-suite baseline `kb-run.mjs base-full -- <cmd>` in the background; failures already present are part of the baseline.

5. **Fix and regression test, test first**: for each step, write its test before the code and run it: it must fail, and for the reason the root cause predicts (a failure for another reason means the test or the root cause is wrong; stop and check). Then change the code and run it again: it must pass. With a spec, each test names the `AC` it covers. Both runs go through `kb-run.mjs` and appear in the recap.
   **A new case during Phase B or C**: when implementation, review or QC uncovers something the spec or plan does not settle, stop before coding it, sort it by the layers of Questions to the user in `lore:start`, and log one line under `## Deviations` in every case:
   - implementation: decide it yourself within the plan and mention it in the step report;
   - technical, small (an extra file on the same path, a helper the plan did not name, with no change of behavior or risk): one approval gate with its context, update the plan, continue;
   - business (a behavior the spec does not cover): one question with its context, update the spec and its acceptance criteria, show the change, add the plan step and test, then continue; QC will test against the updated spec;
   - anything that shakes the root cause or the chosen option, or grows the scope clearly: the deviation below.

   **Deviation → back to Phase A**: if the plan turns out wrong, the scope grows, or the root cause or option no longer holds, stop. First sentence: what differs from the locked brief. Then what you found (verified vs assumed) as open questions. Set `phase: A` in the brief, clarify with the user, and lock again before continuing. If the session runs on a cheaper model for Phase B, suggest switching back to opus for the re-clarification; the user decides.

6. **Verify**: run all targeted tests with `--baseline`. Check the performance and security points from the plan: measure when the plan says the change touches a hot path (timing, render count, memory, against the baseline), and confirm no secret or personal data was added to logs and no untrusted input reaches rendering, commands or file paths unchecked; report what was checked and how. Then start the full suite (`--baseline base-full`) and the typecheck in the background, and draft the report while they run; finish it with their results. Lint was already fixed per step; run it once more on all changed files.

6b. **Dev self-check** before the report, in one short table `check | result | evidence`: the diff matches the locked plan and adds no logic beyond it; every variant from the root cause has a passing test or a stated manual check; lint and formatter pass on all changed files (`--check` mode); the performance and security points of the plan were checked; no temporary file, debug output or `.kb/` file is in the change. Any failed point is fixed first, or raised as a deviation.

7. **Report**: first sentence is the outcome ("Fixed X; regression test and suite show no new failures"). Then, in this order:
   - **Done**: the steps from `## Progress`, one line each.
   - **Before → After** for the whole ticket: behavior (repro result before vs after), code (one row per changed file: old logic → new logic, and why), tests (baseline vs final: counts, the new regression test, failures that remain from the baseline).
   - **Verify**: what was verified and how (`kb-run` name, command), what was not verified and why. One row per `AC` of the spec: covered by which test or manual check, or not verified.
   - Risks left and any deviation from the locked brief.
   No retelling of how you explored. This is the author's self-report; Phase C checks it independently.


# lore:start · Phase C

The rules in `lore:start` apply throughout.

## Phase C: independent review and QC

The author (this session) does not judge its own work. Review and QC run in fresh subagents that never see this conversation or your reasoning; they get only the locked brief, the spec, the diff since `locked_at` and the repo's rules. Fill in the ticket id and `locked_at` in the subagent briefs below; add nothing else from this conversation. Their findings go to `.kb/.work/<ticket>.review.md`. Set `phase: C` in the brief.

Before 7a, and again before 7c, the transition question recommends compacting first (see Token rules in `lore:start`): the review and QC run from the brief, the spec and the diff, not from the conversation. Before 7c this is not a separate question: accepting the review result (7b) carries it, with `Accept, compact, then QC (Recommended)` and `Accept, QC now`.

7a. **Review**: start a fresh `general-purpose` subagent (no fork, `model` = the brief's `review`) with this brief, filled in:
   > You are reviewing a change you did not write. Your job is to find reasons it is wrong, not to confirm it is right. Read `.kb/.work/<ticket>.md` and its spec `.kb/.work/<ticket>.spec.md` for what the change must do, `git diff <locked_at>` (plus uncommitted changes) for what it does, and the repo's CLAUDE.md/AGENTS.md/rules. Check: does it satisfy every AC/expected behavior; does it fix the root cause or only the symptom; regressions in callers and shared components; edge cases and error paths; performance (work added to hot paths or loops, extra renders, memory growth, behavior with large or many inputs); security (untrusted input reaching rendering, commands, queries or file paths; secrets or personal data in logs or errors; permission, IPC or process-boundary changes; new dependencies); conventions of this repo, including its own performance and privacy rules. Report only findings with evidence: `id | severity (blocker/major/minor) | file:line | what is wrong | the input or scenario that breaks it`. No style nits unless a repo rule requires it. If you find nothing, say what you checked.
   For size `L`, also ask the user whether to run the `/code-review` skill at a higher effort; they decide.

7b. **Author response**: for each finding, either fix it (with a recap Before → After) or dispute it with evidence. A fix that needs logic beyond the plan follows the "No logic outside the plan" rule: approval first, then code. After the fixes, run the dev self-check (6b) again. You never close or downgrade a finding yourself.
   **Disputes — CHECKPOINT**: if any finding is disputed, show `finding | reviewer's evidence | author's evidence` and ask the user to rule on each. After fixes, re-run the targeted tests via `kb-run` with `--baseline`.
   **Review result — CHECKPOINT**: in its own message, the review outcome only: findings and how each was settled (fixed, disputed and ruled, open). Start QC only after the user accepts it.

7c. **QC writes the test cases — CHECKPOINT**: only after the review is accepted. Start a fresh `general-purpose` subagent (`model` = the brief's `qc`) with this brief:
   > You are QC for a change you did not write. Write black-box test cases from what the change must do: the spec `.kb/.work/<ticket>.spec.md` (its expected behavior, rules and every `AC`) and the `## Ticket` section of `.kb/.work/<ticket>.md` only (never `## Analysis`; in an older brief, skip the Problem, Root cause, Chosen option, Rejected and Plan lines, which are the developer's reasoning). Do not read the diff or the code yet: cases come from expected behavior, not from the implementation. Cover the main case, boundaries, error paths and neighboring behavior that must not change. Mark each `auto` (a test can check it) or `manual`. Save them to `.kb/.work/<ticket>.qc.md` as `TC | AC/expected | conditions / steps | expected result | auto/manual`, and return the table.
   Show the cases to the user in their own message, named by what they check, and ask "Do these test cases cover enough?". The user may add, drop or change cases.

7c'. **QC executes**: after the user approves the cases, continue the same QC subagent (SendMessage), or start a fresh one pointed at `.kb/.work/<ticket>.qc.md`:
   > Execute the approved test cases in `.kb/.work/<ticket>.qc.md` exactly as written; do not change or drop any. Now you may read the diff and the code to run them. Run automated ones through `node .kb/.lore/bin/kb-run.mjs qc-<TC> -- <command>`; you may add tests in test files only to cover an `auto` case, and list them. Never edit product code. For each case report `TC | pass/fail/not run | evidence (test name, kb-run name, log line) | note`. Mark `manual` cases as not run, with the steps a human should follow. Report any behavior you noticed outside the test cases separately.
   Present the results in their own message. A failed case goes back to the dev as a finding (7b). A case that looks wrong is a question for the user, not something to edit.

   **Size S: one QC pass.** One QC subagent writes the cases from the spec first (still without the diff), saves them, then runs them, all in one go. Show cases and results together in one message, followed by the verdict table of 7d, and ask once: `Accept QC and the verdict, continue to commit (Recommended)` or `Add or change cases` (the changed cases are then run the same way). What each half does stays as written above (cases from the spec before any diff, no edits to product code, results with evidence); the separate messages and questions of 7c, 7c' and 7d do not apply. For size S, aim for the fewest cases that cover each acceptance criterion, its boundaries and the variants, usually under ten.

7d. **Verdict — CHECKPOINT**: one table for the user: findings (fixed / ruled / open) and test cases named by what they check (pass / fail / manual), no TC ids. First sentence: ready for human review or not, and why. The user decides.

7e. **Commit — CHECKPOINT**: only after the verdict is accepted. Show the files to commit (`git status --short`; only files of this ticket, never `.kb/`) and a commit message in the repo's convention (`.kb/conventions/commit.md`, or the commit skill the user chose to follow in `ai_resources`): subject, plus a body with cause and fix when the convention allows one. No Claude attribution. Commit only on approval; if the repo's hook rejects it, fix the message, never bypass the hook. Then re-stamp the kb entries whose sources this commit changed.

7f. **Sync with the base — CHECKPOINT** (only if needed): `git fetch origin <base>`, then `git rev-list --left-right --count origin/<base>...HEAD`. If the branch is behind, check whether the new base commits touch the files of this ticket (`git diff --stat HEAD...origin/<base> -- <files>`) and say so. Recommend: rebase when they touch the same files or the repo prefers linear history, merge when the repo's convention says so, or leave it when they don't overlap and the target branch accepts it. Run only what the user approves; after a rebase or merge, re-run the targeted tests through `kb-run` and report them. Never force-push without the user's explicit instruction.

7g. **Handoff for human reviewer and QC**: in a `general-purpose` subagent (`model` = the brief's `handoff`) that follows the `lore:spec` skill, write `.kb/.work/<ticket>.handoff.md` with two parts in the readers' language:
   - **MR description** (Dev reviewer): problem, root cause, chosen option and rejected ones, the change by file, where to look hardest, the review findings that still shape the code, written by the rules of `lore:mr` section 3 (each thing once, one name per concept, numbers that agree). No Claude attribution.
   - **QC note**: how to set up and test, the test cases from `.kb/.work/<ticket>.qc.md` with AI results, manual cases still to run, risk areas, what was not verified.

   **Size S**: the handoff subagent also drafts the MR by the rules of `lore:mr`, and 7h shows both at once, so handoff and MR are one step. Its question: `Approve, go on to write-back (Recommended)` (the user pushes and opens the MR, or asks lore to later) and `Approve and push now` (runs the pre-push check first); pushing is never the recommended default.

7h. **MR — CHECKPOINT**: draft the MR with the `lore:mr` skill (it reuses the handoff's MR part), show it, and list what is left before opening it. Pushing and creating the MR are outward-facing: offer them as the next action and do them only when the user says so, after confirming the remote branch and the target.
   **Pre-push check — CHECKPOINT**: when the user asks to push, check first, even if 7f ran earlier, because the base may have moved:
   - `git fetch origin`, then how far the branch is behind and ahead of `origin/<base>`, and whether the new base commits touch the ticket's files;
   - conflicts before they happen: `git merge-tree --write-tree origin/<base> HEAD` (or a dry-run merge on a temporary branch when git is too old), listing conflicting files;
   - the remote branch: whether it exists, and whether it has commits the local branch lacks (someone else pushed, or an earlier push before a rebase, which would need a force-push);
   - the outgoing diff once more: only this ticket's files, no debug leftovers, temporary tests, `.kb/` files or secrets.
   If everything is clean, say so in one line and push on the user's go-ahead. Otherwise show what was found and recommend a fix, with `Recommended` marked: rebase onto the new base (with the conflicting files and how each would be resolved), merge the base when the repo's convention prefers it, or `--force-with-lease` only after a rebase of a branch nobody else uses. Run only what the user approves; after a rebase or merge, re-run the targeted tests through `kb-run` before pushing. Never use a plain `--force`.

8. **Write back**: use the `lore:kb` skill (end). Size S presents all proposed entries in one message and asks once, with a multiSelect of the entries to save (edits in the free-text field), followed directly by the summary: the answer also completes the ticket, so `Complete ticket` is not asked separately. A decision record is written for S only when the analysis rejected a viable alternative. Build the decision record from the brief, and run the retro from `## Deviations`. Include token usage: run `node .kb/.lore/bin/kb-stats.mjs <ticket>` and show it as in `lore:stats`; a waste pattern from its review can be one of the retro's lessons. If this ticket built a new module that answered the design questions well, offer to save it as an exemplar (`.kb/architecture/arch-<name>.md`, format in `lore:design`); save only on the user's yes.

9. **Summary**: the last message of the ticket, after the user clicks `Complete ticket`. First the full dashboard (`reporting.md`) with every step's final status. Then a report that a teammate or lead could read without the ticket or the code. It follows the document rules of the lore style (professional register, concepts before details, Problem, Cause, Change and Result kept apart): describe behavior and mechanisms in product and system terms, with no file paths, line numbers, function names or code. Each part short and specific about behavior, conditions and outcomes, never generic:

   1. **Result**: one sentence: the ticket is done, its type (bug / feature, size), and what now works.
   2. **Problem**: for a bug, the symptom as the user saw it and the conditions that triggered it; for a feature, what was missing and for whom. Why it mattered, in one line.
   3. **Cause** (bug): the cause, then the mechanism as a short arrow chain in system terms (e.g. "a long string with no break point → pushed to a third line → the two-line limit cuts off the visible part"). For a feature: where it fits in the product and the main constraint.
   4. **Mechanism change**: what changed in how the system behaves, one line per mechanism: the old rule → the new rule, and why the change is made at that level.
   5. **Before / After**: a table with one row per aspect that changed, and only those:

      | | Before | After |
      |---|---|---|
      | Behavior | <what the user saw> | <what they see now> |
      | Mechanism | <old rule> | <new rule> |
      | Tests | <coverage before> | <coverage now> |

   6. **Scope of impact**: other screens or flows that share the mechanism and how each was checked; what was deliberately left out.
   7. **Verification**: automated tests against the baseline, each acceptance criterion of the spec and how it was verified, review and how its findings were settled, QC results and manual cases still to run.
   8. **Decisions**: the chosen approach and the main rejected one, with the deciding reason; any deviation from the locked brief.
   9. **Handover**: commit and MR state, knowledge saved, token usage, each in a line.
   10. **Remaining work**: what the user still has to do (push, open the MR, manual QC cases, rebase), as the closing line, followed by: when reviewers comment on the MR, `/lore:feedback <ticket>` handles them.

   Skip a part only when it does not apply. No retelling of the process. Self-review the report against the document rules before sending it. Then set `phase: done` in the brief.


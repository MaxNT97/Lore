# Progress reporting

How lore shows where a ticket stands. The goal is a small engineering dashboard in the chat, not a stream of prose. Applies to `lore:start` and `lore:status`; the lore style still governs wording.

## Principles

- Every report follows the document rules of the lore style: professional register, concepts before details, problem, cause, change and result kept apart, behavior and mechanisms in system terms. Code locations only as evidence for a decision, never as the explanation.
- Status, result and the decision needed come first; explanation after, only what helps act.
- Only actionable information. No prose that merely narrates progress, no retelling of finished phases.
- Progress reflects the real state from the brief: count steps, never estimate percentages.
- Selective emphasis: one highlight per message (the decision or the blocker). No emoji, no extra headings or separators.

## Status symbols

| Symbol | Meaning |
|---|---|
| ✓ | done |
| ◉ | in progress |
| ◇ | awaiting approval |
| ○ | not started |
| ✕ | failed |
| ! | blocked |
| ↻ | needs redoing (stale; e.g. an earlier step was reopened) |
| – | skipped |

## Workflow steps

Use these names, in this order. Count only steps that apply to the ticket; a skipped one is shown as `–` and not counted. Language and Sensitive files are one-time repo setup steps: show and count them only in the ticket where they run (no chat language yet or a changed default; no `security:` in `lore.yaml` yet), and leave them out of the list otherwise.

- Phase A · Analysis: Language, Read ticket, Identify request, Fill in information, Sensitive files, Process level, Agree on understanding, MVP spec, Classify, AI resources, Branch, Root cause, Options, Plan, Plan review, Sign off brief
- Phase A for size S: Language, Read ticket, Identify request, Fill in information, Sensitive files, Process level, Clarify intent (only if questions were open), AI resources, Branch, Analysis, Sign off brief
- Phase B · Implement: Environment & baseline, one line per plan step, Verify, Self-check, Report
- Phase C · Review & QC: Review, Address review comments, QC writes test cases, QC runs test cases, Verdict, Commit, Sync with base, Handoff, MR, Save knowledge, Summary
- Phase C for size S: Review, Address review comments, QC and verdict, Commit, Sync with base, Handoff & MR, Save knowledge, Summary

Until Process level is settled, the dashboard shows the steps up to Process level and one line `rest depends on the level`, and counts only those; the full list for the chosen level replaces it right after. Counts in step reports (`<done>/<total>`) are for the whole ticket. A skipped step that still has a fact to report (sync not needed) gives its one line in the next message.

Phase B lists one line per plan step at every level; under size S the steps are ticked as they finish and the dashboard appears with the single report at the end. Before the plan exists, Phase B counts as one step.

Loading the kb and the quick code read are internal and not shown as steps. Keep the current position in the brief (`phase`, `step`) and append each finished step to `## Progress`, so the dashboard can be rebuilt after `/compact` or in a new session.

## Full dashboard

Show it only at start, resume, `lore:status`, when a phase changes, and in the final summary. Inside a fenced block so alignment holds; the current phase is expanded, the others are one line each:

```
PROJ-123 · Search preview snippet on desktop
Phase A · Root cause   ████░░░░░░░░░░░░░░░░ 7/28

Phase A  Analysis
  ✓ Read ticket
  ✓ Identify request     bug
  ✓ Fill in information
  ✓ Agree on understanding
  ✓ MVP spec
  ✓ Classify             bug · S
  – AI resources         no changes
  ✓ Branch               dev/fix/search/proj-123-preview
  ◇ Root cause           awaiting approval
  ○ Options
  ○ Plan
  ○ Plan review
  ○ Sign off brief
Phase B  Implement     ○
Phase C  Review & QC   ○
```

Below the block, two lines only when they apply: `Waiting for: <what the user must decide or provide>` and `Next: <next step>`. While the brief has `discussing:`, the current step reads `◉ <step>  discussing <topic>` and `Waiting for:` says the user is to go back to the decision when ready. The bar is 20 cells, filled in proportion to finished steps over counted steps.

## Step report

Between steps, report only what changed. First line, outside any block: `<symbol> <step> · Phase <X> <done>/<total>`. Then only the fields that carry value for this step, each one or two lines, in this order:

| Field | Use for |
|---|---|
| Goal | what the step set out to settle, when not obvious |
| Findings | the key findings |
| Evidence | file:line, command, log; mark verified vs assumption |
| Result | the outcome; for a code step, the Before → After table |
| Risks & blockers | risks or blockers that remain |
| Recommendation | the recommendation and the reason that decides it |
| Next | the next step |

Write each field as `**Field**: content` on its own line, or as a small table when it compares. Skip a field rather than fill it with nothing.

## Approval gate

When the user must decide, the message is a step report with status `◇` and these parts:

- `◇ Awaiting approval · <step>` as the first line.
- Context: what the decision is about, in product or system behavior terms, enough to decide without reading the code (code names only when unavoidable, explained).
- Decision needed: the decision in one sentence, one decision per gate.
- The options compared in a table with their trade-offs, when there is more than one.
- Recommendation: the pick and the one or two reasons that decide it.
- Action: what the user does ("choose in the box below").

Then ask through `AskUserQuestion` as `lore:start` describes. Never move to the next step before the answer. An approval gate carries enough to decide; an ordinary step report stays short.

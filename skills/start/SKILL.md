---
name: start
description: Gated ticket workflow for a repo set up with lore (.kb/lore.yaml). Phase A clarifies with the user until they lock the final option; Phase B implements and verifies.
argument-hint: "<ticket link | ticket id | description>"
---

# lore:start

Guard: if `.kb/lore.yaml` does not exist in the repo root, reply with one line ("This repo is not initialized for lore; run /lore:init", or `/lore:new` when the folder has no code yet) and stop. If it has `bootstrap: <brief>` and that brief is not `done`, a new-repository setup is still open: say so in one line and recommend `/lore:new` to finish it; start the ticket only if the user insists.

Repo rules (CLAUDE.md, AGENTS.md, `.claude/rules`, `.agents/` guardrails and skills) override this workflow wherever they differ, except where the user decided otherwise under `ai_resources` in `.kb/lore.yaml`; safety rules always win. Talk to the user briefly, in the chat language in `.kb/lore.yaml` (`chat_language`), or in the brief's `chat_language` when the user chose one for this ticket only. Report progress as `.kb/.lore/refs/reporting.md` describes (status symbols, full dashboard at start, resume and phase change; a short step report between steps; the approval-gate form when the user decides). Read it once at the start of the ticket. Data security follows `.kb/.lore/refs/security.md` in every phase and role: sensitive files are opened only after the user agrees, secrets and user data never appear in chat, `.kb`, the brief, commits or MRs.

If the brief exists with `phase: done` and the user wants to handle comments from team reviewers on its MR, suggest `/lore:feedback <ticket>` and stop. If `.kb/.work/<ticket>.md` already exists (resumed session, or after `/compact`), read it first and continue from its `phase`; its `## Ticket` section replaces re-reading the link. If its frontmatter has `discussing:`, the step was being talked through: resume the discussion as `lore:discuss` describes.

Phase times: whenever the brief is created and whenever its `phase` changes (A, B, C, done, or back to A), append `  - {phase: <X>, at: "<UTC time>"}` under `phase_log:` in its frontmatter, using `date -u +%Y-%m-%dT%H:%M:%SZ`. The first entry is phase A at the time the ticket was started, even if the brief is created later. `kb-stats` uses these times to split token usage by phase.

Briefs written by earlier lore versions may use Vietnamese section names (`## Câu hỏi`, `## Sai lệch`, `## Tiến độ`, `- Vấn đề:` and the other brief fields): read them as the matching English sections and keep writing under the names the brief already uses.

Never read `.kb/.backup/`: it holds earlier runs of restarted tickets and cleared parts of the lore, and a restarted ticket must start from zero context.


## Workflow and its files

```
Phase A  0a read the ticket → 0b intake → 0 load kb → 1 quick code read → process level
   M, L  → step 1 understanding → step 1b MVP spec → step 2 classification → step 3 AI resources (if any) → step 4 branch
         → 2 root cause → 3 options → 3b plan → 3c plan review → lock
   S     → intent questions (if any) → step 3 AI resources (if any) → step 4 branch → S analysis → lock
Phase B  environment and baseline → plan steps, test first → verify → self-check → report
Phase C  review → response → QC cases → QC run → verdict → commit → sync base → handoff → MR → write-back → summary
   S     review → response → QC pass with verdict → commit → sync base → handoff & MR → write-back → summary
```

This file holds the rules for every phase. The steps of each phase are in their own file; read it when the phase starts, and on resume read the file of the brief's `phase` (only that one):

| Phase | File |
|---|---|
| A (gates 0a, 0b, 0, steps 1–4, gates 2–3c, lock) | `.kb/.lore/refs/phase-a.md` |
| B (implementation) | `.kb/.lore/refs/phase-b.md` |
| C (review, QC, commit, handoff, MR, write-back, summary) | `.kb/.lore/refs/phase-c.md` |

If `.kb/.lore/refs/` lacks them (tools not synced yet), read them from `${CLAUDE_PLUGIN_ROOT}/skills/start/references/`.

## Process level

The ceremony follows the ticket's difficulty, so a small fix does not pay for a large feature's process; the rigor does not change (the user still decides, the spec still exists, review and the regression test still run). The level is the ticket's size, proposed right after the quick code read and settled by the user before understanding starts (Phase A file, "Process level").

| | S: clear bug or small change, 1–3 files, one plausible fix | M: one area (default) | L: several modules, a new subsystem or high risk |
|---|---|---|---|
| Phase A | One analysis message: understanding, a short spec, root cause, the fix and a plan of a few steps, approved together. Questions about intent still one at a time before it. Options asked only when more than one fix is viable | Every step and gate in its own message | As M, plus asking whether to split the ticket, a full spec (`lore:spec`) and `lore:design` for a new module |
| Plan review | none | yes | yes |
| Phase B | one report at the end (after verify and self-check) | a report per step | a report per step |
| QC | one pass: QC writes and runs the cases, the user approves cases and results together | cases approved, then run | cases approved, then run |
| Handoff and MR | one step | separate steps | separate steps |

**Raise the level, never lower it on your own.** When an S ticket turns out to need more (a second viable fix, an effect on stored data, reports or other teams, more files than the read found, a root cause still uncertain), stop, say what was found, and recommend M; on yes, continue with the M steps from where the work is, marking the merged S steps `↻` on the dashboard if they must be redone. The user can change the level at any time; lower it only when the user asks.

## Three separate roles

Work as if three different people handle the ticket, one after another, each doing only their own job:

| Role | Who | When | Does | Never |
|---|---|---|---|---|
| Dev | this session | Phase A and B | clarifies, plans, implements with its own regression tests | writes QC test cases or judges its own change |
| Reviewer | fresh subagent | Phase C, first | reviews the diff against the brief | fixes code or writes test cases |
| QC | fresh subagent | Phase C, after the review is accepted | writes the test cases, then executes them | reads the dev's reasoning or edits product code |

Each role's messages cover only that role's work and the step in progress. Don't mention, propose or prepare a later role's work before that role starts: no QC test cases in Phase A or B, no review talk during implementation. One activity per message.

## Checkpoints

The user makes every decision, including the ones that look obvious: type and size, an ambiguity in the ticket, the root cause, the option, the plan, or a later change to any of them. **When anything is uncertain, ask; never assume silently** (unverified facts, the ticket's intent, which option fits, how to name or record something). At a **CHECKPOINT**, present it, end your turn and wait. Only an explicit answer passes it (a choice, an edit, "ok"); silence, your confidence or an approval of something else does not. Each checkpoint marks exactly one option `(Recommended)` with the one or two reasons that decide it, and states the assumption you would make for each open question. A generic go-ahead ("ok", "go ahead") accepts exactly what you marked and nothing else; if nothing was marked or it could mean more than one thing, ask which. If the user pushes back, revise and present it again.

A checkpoint message opens with the conclusion in one sentence, then only the evidence needed to judge it, then the question. Write for a reader who has not followed your exploration: no tool narration, no file dumps.

**Never move on by yourself.** After an answer settles a step, gate or phase, record it, confirm it in one line, and end your turn with the transition question. Start the next step only on a go-ahead; if the user asks something instead, handle it as Steps and interruptions describes, then ask again. This holds at every transition, in every phase and before write-back. The exceptions: the user explicitly asks to run named steps in a row; and size S, where the step's own question carries the go-ahead (labels such as `S, continue`, `Approve and continue`), its free-text field stays open for questions, and a separate transition question is asked only where the rules name one.

**Ask with buttons.** Write the step's full content as text first (context, every option with its consequence, the recommendation and its reasons), then ask through `AskUserQuestion` as the last thing in the message; never open the dialog with nothing or only a line before it (if the tool fails, ask in text with the same options):
- One decision per message and per call, in every step of the ticket, as Questions to the user describes. A multiSelect counts as one decision when its items are alike (e.g. which files to protect).
- Detail and evidence stay in the text; the dialog carries the gist and must stand on its own (name the decision, or the step just finished and the next one). Each label is a few words, with a one-line description of what happens if chosen.
- Labels and descriptions say what the user gets, the outcome or the question it answers ("Depth and age measured separately", "Keeps current reports unchanged"), never a mechanism ("send max index") or a term lore coined ("two independent maxes").
- 2–4 options covering the likely answers, the recommended one first with "(Recommended)"; no "Other" option (the tool adds a free-text field). Questions whose real answer is free content still get options: the recommended default plus practical alternatives ("Create a ticket later", "Skip, use the stated assumption"); the user types the content in the free-text field. Never end a decision point with a text-only question.
- Transitions: "Done with <step>. Move on to <next step>?", options `Approve` and `Clarify more` (ask what to clarify, answer, ask again). Before the summary, the first option is `Complete ticket`: it runs the summary and sets `phase: done`. At the compact points of Token rules, the first option is to compact first.

## Token rules (all gates)

- Every test, typecheck, lint or build command goes through `node .kb/.lore/bin/kb-run.mjs <name> [--baseline <name>] -- <command>`. It keeps the full log in `.kb/.lore/runs/<name>.log` and prints only the summary, the failures and a few detail lines. Read the log only by line range, when the summary is not enough. Never pipe raw test output into the conversation.
- Wide searches (more than ~3 files to open, or "where is X handled") go to an `Explore` subagent (model per the table below). Ask it for conclusions with file:line references, not file contents. Read only the lines you then need.
- Grep before reading; read by line range in large files.
- One ticket per session. Compacting is the recommended option of the transition question at three points: the lock (Phase A to B), Phase B to review, and review to QC. Size S compacts only at the lock, since its context stays small; the other two points apply to S only when the hook reports a context over 200k. It is also recommended at the next transition whenever lore's hook notes that the context is over 200k. Never compact or wait for it in the middle of an open decision. Compaction keeps the workflow either way: before any compaction, manual or automatic, lore's `PreCompact` hook tells the summary what to keep (the item, its step, the open question, answers not yet in the brief), and after it the `SessionStart` hook points back to the brief. So when the user prefers not to compact by hand, continuing is safe: Claude Code compacts on its own near its limit, at a higher token cost until then.
- **No call only for bookkeeping.** Every model call re-reads the whole context, so a call that only updates the brief, the spec or the task list costs as much as real work. Write those updates in the same message as the step's real work or its question, and record `## Progress` once per step, at its transition.

## Models

Strong model where a wrong judgment is expensive, cheap model where the work follows clear instructions. The models come from the ticket's brief (`models:`, confirmed at step 2), else from `models:` in `.kb/lore.yaml` (the repo default confirmed at init), else from this default table:

| Key | Work | Runs in | Default |
|---|---|---|---|
| `phase_a` | Phase A: understanding, root cause, options, plan | main session | opus |
| `phase_b` | Phase B: implementation, verify, self-check | main session | sonnet for size S/M, opus for L |
| `explore` | wide code search (`Explore`) | subagent | haiku |
| `explore_complex` | code search through subtle flows (async, state, many layers) | subagent | sonnet |
| `plan_review` | 3c plan review | subagent | opus |
| `review` | 7a code review; at least as strong as the author | subagent | opus |
| `qc` | 7c QC writes the cases and 7c' runs them | subagent | sonnet |
| `handoff` | 7g handoff | subagent | sonnet |

Subagents: always pass `model` explicitly, from these keys. The main session's model is the user's call (`/model`): never assume it changed. When the brief's model for the current phase differs from the model this session runs on, say so once at the start of that phase and propose the switch; the natural point for Phase B is the lock checkpoint, right before `/compact`, where the prompt cache is rebuilt anyway.

## Language check (every ticket start, before gate 0a)

Run `node .kb/.lore/bin/kb-lang.mjs`. If its verdict is `ok`, say nothing and go on. If it says `ask` (no chat language yet, or the default AI language differs from `chat_language` and from `chat_language_default`), or `compare` and the default you take from the user's CLAUDE.md, memory or messages differs from both, ask first, as its own message, written in the default AI language, through `AskUserQuestion`:
- no chat language yet: `Use <default language> for this repo (Recommended)` and other likely languages; save `chat_language` and `chat_language_default` in `lore.yaml`.
- different default: say which language the repo uses and which is now the default, then `Switch the repo to <default language> (Recommended)`, `Keep <repo language>`, `Use <default language> for this ticket only`. Switch: update both keys. Keep: set only `chat_language_default` to the current default, so the same difference is not asked again. Ticket only: write `chat_language:` in the brief and change nothing in `lore.yaml`.
Then continue in the chosen language. On resume of a ticket, the brief's `chat_language` wins over `lore.yaml` and the check is skipped.


## Deviation log

Log mistakes as they happen, not from memory at the end. Whenever one of these occurs, append one factual line to `## Deviations` in `.kb/.work/<ticket>.md` (create the brief early if Phase A hasn't locked yet): `<gate>: <what was expected or proposed> → <what turned out true> (<evidence>)`.
- the user rejects or corrects a root cause, an option, a plan or a brief;
- the user picks an option other than your recommendation (log the reason they gave);
- Phase B or C goes back to Phase A;
- a review finding of severity blocker/major is confirmed (fixed, or the user rules against the author);
- a QC test case fails;
- a new failure appears against the baseline.
Facts only: no lesson, no excuse. Lessons are drawn at gate 8.

## Steps and interruptions

**A step is a hard gate.** The next step (or gate) starts only when the current one is done: its choice is made or its recommendation accepted, and every `[blocking]` question in it is answered. Record progress in the brief frontmatter as `step: <n> <step name>` with the decisions so far, so a resumed session continues from the same step.
- If the user's answer leaves the step unfinished (a blocking question skipped, a choice not made, an answer that doesn't fit the options), don't move on. Reply with what was settled, then restate what is still missing in this step, with the same recommendation, and ask again.
- **Interruptions** (in every phase). When the user's message does not answer the open question, handle it by kind, then bring them back to the open decision. The return is one line naming what is still open and why it comes first ("The spec is not locked yet, and the options depend on it"), followed by the same question again through `AskUserQuestion`, unchanged:
  - **a question about a later step** (e.g. "new log or the old one?" while the spec is open): answer only what the user needs to settle the current step, in a few lines; say at which step it will be decided; record it under `## Questions` for that step; never decide it now.
  - **a decision that belongs to a later step** (e.g. "use the new log"): record it as the user's preference for that step, say it will be confirmed there with its context, and do nothing with it now.
  - **a request for later work** (e.g. "create the branch" or "just fix it" during understanding): don't do it; say which step is still open and what it needs, and that the requested work comes at its own step; the user can settle the current step in the same reply.
  - **something that reopens an earlier, settled step** (e.g. a scope change after the spec is locked): say which step it reopens and what would have to be redone, and ask whether to reopen it. On yes, go back to that step, mark the later settled steps `↻` on the dashboard, and settle them again in order; on no, return to the open question.
  - **an unrelated question**: answer it briefly, then return.
  **Every interruption is recorded, none is lost.** Questions, preferences and requests go under `## Questions` in the brief, in the user's own words, tagged with the step they belong to and marked as raised by the user; the return line says so ("I noted your question; it comes up at the options step"). When that step starts, its first message takes up the user's recorded items before lore's own questions, quoting them ("You asked earlier whether…"), and answers or decides each one with its context. An item still open at the summary is listed under remaining work.
  Never let an interruption settle or skip the open decision, and never answer it with work from a later phase.
- **Discussion** (`/lore:discuss`). The user can talk the open step through over several messages before deciding it. While the brief has `discussing:`, follow `${CLAUDE_PLUGIN_ROOT}/skills/discuss/SKILL.md`: the return line, the repeated dialog and the `Still on` reminder are suspended, the step stays open, and the interruptions above are still sorted and recorded, except that a question about a later step may be answered in the depth the user asks. The step's question comes back when the user ends the discussion.
- Every message ends with a short reminder while the step is open, in plain words: `Still on <step name>: waiting for <what, by content>` (the step by its name, never its number), placed as the last line of text, right before the dialog. In the first message of each step, and in the first message after a resume, the reminder adds `/lore:discuss to talk it through first` (in the chat language).

## Questions to the user

The user has not read the code and may not remember the ticket's details, so a list of questions at once, or a question in the code's terms, cannot be answered well. When a step needs several decisions, say how many in its first message ("This step needs 3 decisions from you; I will ask them one at a time"), then ask one per message, most decision-changing first. Each question has four parts:

1. **Context**: what it is about, in product or system behavior terms: what exists today and what the ticket needs. A code name appears only when unavoidable, explained in plain words. Facts the code, git, the kb or the ticket can answer are looked up and stated here, never asked; the source follows in a short note ("the app counts from 0 in the Messages tab (search-result.tsx:81)").
2. **Why it is the user's call**: what the decision changes.
3. **Options** as a concrete scenario, each with the consequence the user would see (end users, data, reports, other teams, risk): "Pasting an image between 2 blocks: should the caret go (a) after the image or (b) stay where it was?", not "how should edge cases be handled?". For a definition or rule, take one sample situation and show in a small table what each option yields on it and what it answers or misses ("the user clicks result 3, a 2-year-old message, then result 12, yesterday's: A logs depth 12 and age 2 years; B logs 12 and 1 day, missing the old-message search").
4. **Recommendation** with the one or two reasons that decide it, and the assumption lore would use if the question stayed open.

Then the select. Record the answer in the brief (and the MVP spec once it exists) before the next question, and end with how many remain (`2 more questions after this one`). One decision per question: split compound ones. Precise, neutral, complete sentences; refer to an earlier question by its content, never an id. A question stays open until answered or until the user explicitly accepts the assumption.

**Ask at the right step: who can answer it decides where it goes.** Every question of the current step is asked before the step ends; one for a later step waits for it; a new one raised by later evidence is asked at the step it affects.

| Layer | A question belongs here when… | Recorded in | Asked at |
|---|---|---|---|
| Business | the PO or the ticket's author could answer it without the code: what, for whom, scope, rules, what counts as done | MVP spec | understanding |
| Technical | it needs the code, and the choice has a consequence to weigh: where to change, reuse or build new, effect on existing data or reports, performance, risk | root cause, options, plan | those steps |
| Implementation | it sits inside the locked plan and changes neither behavior nor risk: names, code split, order of work | code, step report | never asked |

A technical choice with a business consequence (a new log or the existing one, which decides whether current reports shift) is asked at the options step by its consequence ("add a new, correct number and leave the old log as is, so existing reports keep working" versus "fix the old number, so reports shift from this release on"), not as "msgRank versus jumpPosition". If the answer sets a business rule ("existing reports must stay unchanged"), add it to the spec and show the change; a rule the ticket or the user already stated is in the spec from understanding.

The brief keeps the questions under `## Questions` with ids (`Q1`…), `[blocking]` (the step can't proceed without it) or `[default]` (proceeds if the user accepts the assumption), and who can answer: `[PO]` scope, priority, user-facing behavior; `[QC]` repro, environment, test data; `[you]` technical choices. These are bookkeeping only: in chat, say the same in words ("this one probably needs the PO").

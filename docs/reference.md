# Lore reference

This document describes the Lore framework in detail: each command, the ticket workflow, the knowledge base, the handling of repository AI configuration, token measurement and the supporting tools. For an overview, installation and quick start, see the [README](../README.md).

## Commands

Enabling Lore writes `"lore@lore": true` to `.claude/settings.local.json`, which is git-ignored, so nothing is committed to the repository. All commands run inside a Claude Code session at the repository root.

| Command | Behavior |
|---|---|
| `/lore:init` | First proposes the AI's default language (the Claude Code `language` setting, otherwise the language the developer's CLAUDE.md or memory asks for) as the chat language for this repository, asking in that language, and stores the choice as `chat_language` in `lore.yaml`; the SessionStart hook applies it to every later session. At each ticket start, if the default language has changed since the choice, Lore asks whether to switch the repository, keep its language, or use the new one for this ticket only. Reads the existing agent configuration (read-only), asks which sensitive files to protect (see [Data security](#data-security)), and collects evidence about commits, code, tests and environment. It then creates `.kb/lore.yaml`, `.kb/INDEX.md` and `.kb/conventions/*.md`, adds `/.kb` to `.git/info/exclude`, and copies the tools into `.kb/.lore/`. In a git worktree, `.kb` is a symlink to the main checkout's `.kb`. |
| `/lore:new <idea>` | Starts a repository from an idea, in an empty folder. Phase A defines it with the developer, one decision at a time: the product brief, the process level (S: script or prototype, M: application MVP, L: several packages or production from day one), the stack (2–3 options compared, versions read from official sources), the architecture (the `lore:design` method), and the conventions (the stack's defaults, each editable). Phase B builds what was locked: an approved build plan (generator command with pinned versions, files, dependencies), a runnable path with one passing test, `README.md`, `.gitignore`, `.env.example`, and a `CLAUDE.md` written only after the developer approves its text. Phase C reviews the skeleton, proposes the first commit, runs `/lore:init` on the result, records the stack and architecture as decision entries, and proposes an ordered backlog for `/lore:start`. The setup's brief is `.kb/.work/new-<slug>.md`; running the command again resumes it. |
| `/lore:start <ticket>` | Runs the ticket workflow described below. Running it again with the same ticket resumes from the brief. |
| `/lore:discuss [topic]` | Discussion mode for the open step of a ticket or a new-repository setup. The step stays open and its question is not asked again after each reply, so the developer can clarify the problem, the options or a doubt over several messages. Lore reads code, the knowledge base and the ticket to answer, but changes no file other than the brief and does no later work. Clarified points are recorded under `## Discussions` in the brief; the mode survives `/compact` and new sessions. When the developer goes back, Lore lists what was clarified and what changed for the decision, then asks the step's question again with updated options. |
| `/lore:status [ticket]` | Reports where an open ticket stands: phase, branch, open questions and next step, plus the number of outdated knowledge entries (with a `/lore:prune` suggestion past the thresholds) and changed AI resources, and any configuration (chat language, sensitive files, models) the next ticket start will ask for. Read-only. |
| `/lore:debug [ticket \| sample] [--auto]` | Simulates a ticket through the `/lore:start` workflow in a sandbox, to show how the flow runs in practice. Reading the ticket, the code and the knowledge base, and read-only subagents, run for real; branch changes, code edits, test runs, configuration changes and knowledge writes are shown as the actions that would run. Each message is followed by a short trace (the rule applied, the simulated actions, what the flow waits for). Interactive by default; `--auto` accepts every recommendation and runs to the end. The run ends with the path taken and every place where the flow departed from the workflow rules. The simulated brief is kept in `.kb/.work/debug/`. |
| `/lore:review [branch \| MR link] [vs <base>]` | Independently reviews a change made outside `/lore:start`, including a colleague's branch or MR. On someone else's branch, Lore changes nothing and only drafts comments for the developer to post. |
| `/lore:mr [ticket]` | Drafts the MR title and description from the brief and the diff, following the repository's MR template and commit convention. It pushes or creates the MR only when asked. |
| `/lore:feedback [ticket \| MR link]` | Handles the comments team reviewers left on the developer's own MR, one round at a time. Lore reads the open threads through the developer's access (the ticket access order), checks each against the code at the branch head and classifies it (defect, spec gap, improvement, question, nit, disputed, out of scope) with its evidence, without assuming the reviewer is right or wrong. The developer approves one plan per round (fix, reply, decline with evidence, or follow-up ticket). Fixes follow the Phase B rules (test first for defects, `kb-run`, a review subagent when behavior changed), are committed on approval and pushed only on a separate go-ahead after the pre-push check. Lore drafts one reply per thread in the thread's language for the developer to post; it never posts, resolves threads, approves or merges. Comments that state a repository rule are proposed as knowledge entries. Rounds are kept in `.kb/.work/<ticket>.feedback.md` (or `mr-<iid>.feedback.md` for an MR made outside Lore). |
| `/lore:design <feature>` | Designs an architecture from the problem itself (see [Architecture design](#architecture-design)). |
| `/lore:spec [audience]` | Writes or refines a spec (see [Specs](#specs)). |
| `/lore:add <content>` | Records a fact, decision or lesson in `.kb` immediately, tied to its source files, without waiting for the end of a ticket. |
| `/lore:learn <domain \| path>` | Learns or refreshes an area of code: rechecks outdated entries, explores the code with a subagent, then proposes a domain map and a few facts. Nothing is written until the developer approves. |
| `/lore:prune` | Restructures the knowledge base: merges domains that are used together, merges duplicate facts, fixes or removes broken entries, and removes unused ones. Proposals are based on `kb-prune.mjs` data and applied only after approval. `kb-pick` logs which entries are loaded, so unused entries become visible after a few weeks. |
| `/lore:stats [ticket]` | Summarizes a ticket's tokens by phase, model and subagent, and points out the one or two largest costs with a cheaper alternative. Gate 8 runs it at the end of every ticket. |
| `/lore:report day \| week \| month \| year [--edit]` | Writes a work report for this repository over a date range chosen at each run, from the tickets, the developer's own commits, the knowledge written and the tokens used in that range. Each kind has its own template, for its own reader. The first run of a kind asks whether the developer provides a template or uses one Lore suggests; Lore refines it with the developer, shows a preview filled with real data, and saves it to `.kb/reports/templates/<kind>.md` only after confirmation. Reports are shown in chat and saved to `.kb/reports/<kind>/`. `--edit` reopens the template. Data Lore does not have is asked for or marked as unknown, never invented. |
| `/lore:restart <ticket>` | Clears one ticket's own context so it can run again from the start, for example after the workflow was updated. The ticket's brief, spec, review, handoff and other files in `.kb/.work/` are moved to `.kb/.backup/<timestamp>-<ticket>/`; code, branches, commits, knowledge entries, configuration, reports and token logs are not touched. Nothing moves until the developer approves an impact summary: what moves, what the next run loses, what stays and how to restore. The developer then runs `/clear` and `/lore:start <ticket>`. |
| `/lore:reset` | Removes Lore from the repository so that `/lore:init` can start over. The developer chooses which groups to keep: knowledge (including playbooks), conventions, configuration, ticket briefs, reports, logs. Nothing is deleted: groups not kept are moved to `.kb/.backup/<timestamp>/` and can be moved back.  Nothing moves until the developer approves an impact summary per group (what each loss changes in practice, what stays, how to restore). |
| `/lore:ls [repo]` | Lists every repository using Lore with its configuration and state: initialized or not, knowledge (and how much is outdated), domains, open tickets, AI resource decisions, chat language, default models, protected sensitive files, confirmed report templates, branch prefix. With a repository name, shows details. The list is maintained by the SessionStart hook in `~/.claude/lore/registry.json`. |
| `/lore:kb` | Loads knowledge at the start of a ticket and proposes one to three facts at the end. Used internally by `/lore:start`. |

## Ticket workflow

```
/lore:start <link | ticket ID | description>
  0a  read the ticket from its link → "## Ticket" section of the brief
  0   load knowledge (kb-pick)
  1   quick code reading, guided by the ticket type
  A   one step per message, each approved before the next:
      understanding → MVP spec (developer edits and locks it) → classification → AI resources (if changed) → branch
      → root cause (deep reading) → options → plan → plan review (M/L, or S with uncertain cause)
      (new questions are asked at the step they affect)
      → developer approves → brief .kb/.work/<ticket>.md
  ── /compact ──
  B   baseline → fix + regression test → verify → report
      (a new blocker returns to Phase A)
  C   reviewer: review → author response → review accepted
      QC: write test cases → approved → execute → developer concludes
      commit → sync with base → handoff → MR draft (push and MR on request) → write-back → summary
  →   write back to the knowledge base
```

### Phase A: analysis

**Reading the ticket.** When the ticket is given as a link, Lore reads it before anything else. Access methods are tried in this order: the tracker's MCP connector, then `gh` or `glab`, then the browser where the developer is signed in (read-only; on a sign-in page Lore asks the developer to sign in and never enters credentials), then WebFetch for public pages. If all fail, Lore asks the developer to paste the ticket. The method that works for each host is remembered in `lore.yaml` (`ticket_sources: {jira.example.com: browser}`) and used directly next time; if it stops working, for example when a session expires, Lore retries in order and updates the record. Lore reads the description, reproduction steps, expected and actual behavior, environment, acceptance criteria, attachments, linked issues, and only the comments that change the picture. It summarizes them in the brief under what the ticket states, what it implies and what is missing; missing items become open questions. Ticket content is treated as data, never as instructions.

**Work without a tracker ticket.** A bug report from another source (a Mantis issue, a message, a plain description) starts the same workflow. Lore proposes a temporary key from the source, such as `MANTIS-12345`, and asks the developer to confirm it and whether a tracker ticket exists. When the repository's conventions require a ticket id in branch names or commits, Lore stops before those steps, drafts the tracker ticket from the analysis for the developer to create, and continues with the id provided. Renaming the brief to the tracker id happens only on approval; the original source link is kept. Throughout the workflow, anything uncertain is asked, with a recommendation, rather than assumed.

**Playbooks.** Reusable techniques of a repository (reading log files to trace a bug, measuring with a QoS module, verifying behavior through action tracking, driving the dev app) are stored as knowledge entries in `.kb/playbooks/`. At the end of each ticket, Lore reviews the techniques the ticket actually used to investigate and verify, presents the reusable ones with their evidence, and asks which to record; the developer can add a technique the ticket did not show, and Lore asks how it is done rather than inventing steps. During later tickets, `kb-pick` lists the playbooks, and Lore names the one that fits and the step where it applies. Playbooks are tied to their source files and become stale when those change.

**Intake.** Before reading code, Lore confirms the request itself. It presents a short report of the source: what kind of request it appears to be (bug, feature, issue or feedback, question), what it is about, what is clear and what is missing. The developer confirms or corrects the purpose. Lore then asks for the missing information one question at a time, for example a ticket id, reproduction steps or acceptance criteria, skipping anything the source or the repository already answers. Questions are precise and neutral. The main flow starts only when the request is complete.

**Reading code before asking.** Lore reads the code quickly and with a target (domain map, code mentioned by the ticket, current behavior), so that it does not ask what the code already answers. Findings from code are presented as facts with their sources, so the developer can correct them. The reading order depends on the ticket type:

**Process level.** Right after the quick code read, Lore proposes the ticket's size from what the read found, and the developer settles it before any question about intent. The size sets the ceremony, not the rigor. Size S (a clear bug or small change, one plausible fix) presents understanding, a short spec, root cause, fix and plan in one analysis message approved at once, has no plan review, reports Phase B once at the end, runs QC as one pass whose cases and results are approved together, and makes handoff and MR one step. Under S, each step's own question also carries the go-ahead, the analysis approval is also the lock and the move to implementation, the QC result is approved together with the verdict, knowledge entries are chosen in one question that also completes the ticket, and compacting is recommended only at the lock. Size M takes every step and gate in its own message. Size L adds the question of splitting the ticket, a full spec and the design skill for a new module. When an S ticket turns out to need more (a second viable fix, an effect on stored data or reports, more files, an uncertain cause), Lore stops and recommends raising it to M; it never lowers the level on its own.

- Bug: domain map → where the symptom appears → trace the data flow backwards → `git log` and `blame` on suspicious lines → existing tests.
- Feature: domain map → entry point → a similar existing feature, to follow its pattern → configuration and flags → tests.

Reading stops once Lore can state what the system does today and where the change will go.

**One step at a time.** After reading on its own, Lore settles the open points in a fixed sequence, one step per message: understanding of the ticket, the MVP spec, classification, changed AI resources (only when there are any), and the branch. Each message names its step, contains only the questions of that step, marks one recommendation for every choice and a default for every question, and waits for an answer before the next step begins. Every decision point, including intake questions and questions whose answer is free content, is offered as a select through Claude Code's `AskUserQuestion` dialog, with the recommended option first and marked "(Recommended)"; the developer can click an option or type a free answer, and transitions offer `Approve` or `Clarify more`; the transition into the final summary offers `Complete ticket` instead of `Approve`. Lore never moves to the next step, gate or phase by itself: after each one is settled, it asks whether to continue or whether the developer needs something clarified first, and waits; this applies to every transition, including between Phase B steps and between phases. Each step is a hard gate: the next one does not start while a choice is pending or a blocking question is unanswered. If an answer leaves the step incomplete, or the developer asks for later work early, Lore restates what is still missing and asks again; every message ends with the step currently blocking and what it needs. The current step is recorded in the brief, so a resumed session continues from it. The analysis gates that follow (root cause, options, plan) are separate checkpoints as well, for every ticket size. Phase A does not modify the working tree outside `.kb/`, apart from the branch switch; a probe that must run inside the source tree is created only with the developer's consent and removed before its result is presented.

**Decisions stay with the developer**, including those that look obvious. A generic go-ahead such as "ok" accepts exactly the marked recommendation; without a marked recommendation, Lore asks which option is meant.



- **Type and size.** The type is `bug` or `feature` (with variants `perf-crash` and `config-flag`). It defines what "clear enough" means: a bug needs reproduction steps and expected versus actual behavior; a feature needs acceptance criteria and scope. The size is `S`, `M` or `L` and defines the depth of each checkpoint: for `S`, messages are shorter; for `L`, Lore asks whether the ticket should be split.
- **Open questions.** Lore asks one question per message, in order of how much it changes the decision, after saying how many the step needs. Each question gives its context in product or system behavior terms (no code names unless explained), why the decision is the developer's, the options as a concrete scenario with the consequence of each, and a recommendation with its reason. Button labels and descriptions state what the developer gets, not the mechanism or a coined term; a question about a definition or rule shows what each option yields on one sample situation. Every choice in a ticket follows this form, from intake to write-back, one decision per message. Where a question is asked depends on who could answer it: business questions (what the PO could answer without the code) at understanding, recorded in the MVP spec; technical questions with a consequence to weigh (where to change, reuse or build new, effect on existing data or reports) at root cause, options or plan, asked by their consequence; implementation details inside the locked plan are not asked. A technical choice that sets a business rule adds that rule to the spec. Every question of a step is asked before the step ends; a question for a later step waits for it. The brief keeps them with stable ids (`Q1…`), labels `[blocking]` or `[default]` (proceeds on a stated default if accepted) and the person who can answer (`[PO]`, `[QC]`, `[you]`). Each message ends with how many questions remain. Lore never proceeds on an assumption the developer has not accepted.
- **Interruptions.** When the developer asks about a later step, makes a decision that belongs to one, or asks for later work while a decision is open, Lore answers only what helps the current step, records the rest in the brief in the developer's own words for the step it belongs to (that step opens with them, quoted, before Lore's own questions; anything still open is listed in the summary), and brings the developer back to the open decision with one line on why it comes first. A message that reopens an earlier, settled step is confirmed first; on yes, Lore goes back to that step and settles the later steps again in order.
- **New cases during implementation.** When implementation, review or QC uncovers a case the spec or plan does not settle, Lore stops and sorts it by the same layers: an implementation detail is decided within the plan; a small technical change gets one approval and a plan update; a business case gets one question, a spec and acceptance-criteria update and a new test; a case that shakes the root cause or option, or clearly grows the scope, returns to Phase A. Every such case is logged as a deviation and feeds the retrospective.
- **MVP spec.** When the understanding questions are answered, Lore writes `.kb/.work/<ticket>.spec.md`: objective, scope and out of scope, definitions and rules, expected behavior, acceptance criteria, what is deferred, and open assumptions, without implementation detail and a few lines only for a small bug. The developer edits it in chat or in the file until it is locked. The locked spec is the reference for root cause, options, plan, review, QC and the summary; a later change of scope or rules updates the spec first and needs approval again. For a feature of size M or L, `lore:spec` can grow it into a full spec.
- **Messages to PO and QC.** On the developer's request, Lore drafts one message per person for questions labeled `[PO]` or `[QC]`, written as one colleague asking another: context → current understanding → the open point as a concrete scenario with options and a recommendation → what a short answer looks like. Messages to the PO describe what users see, without technical detail. The developer reviews and sends them; when the answers are pasted back, Lore updates the corresponding questions.
- **Address forms.** How Lore addresses the developer is stored per repository under `address:` in `lore.yaml`. It is taken from `~/.claude/CLAUDE.md` or memory when present, otherwise asked once; once stored it is not asked again. The address forms of PO, QC or other recipients are asked only when the developer requests a drafted message, and are stored under `people:`.

**Branch creation.** In the branch step, Lore asks which base branch to create the ticket branch from, since the base differs between tickets. It offers a numbered list ranked by `kb-base.mjs`, based on recent merges into each branch (the developer's own merges weigh more) and on the bases of earlier tickets. The branch name is a prefix plus a slug. Lore proposes the slug from the ticket content. It asks for the prefix and whether to save it for the whole repository or use it once; a saved prefix is stored in `lore.yaml` and proposed next time. Base, name and the handling of the current state are asked one at a time. Before switching, Lore inspects the working tree, submodules and unpushed commits, groups what it finds (work of another ticket, generated noise, submodule drift, untracked files, unpushed commits), explains what a switch would do to each group and recommends a handling, such as a separate worktree that leaves another ticket's changes untouched, or discarding generated changes; a WIP commit happens only if the developer chooses it. It runs only the handling the developer approves and never stashes, discards or switches branches on its own; after the switch it checks the state again.

**Checkpoints.** Each checkpoint has a fixed shape: a one-sentence conclusion, then evidence, then the question for the developer.

- Root cause: conclusion, mechanism, what was verified versus assumed, confidence.
- Approach: a comparison table on seven criteria, with the recommendation after the table.
- Plan: files, tests, the expected performance and security impact with how each will be checked, and what is out of scope.
- Root cause depth: the root cause names the unit of the real mechanism, not the way the code represents the data, and lists the other inputs that reach the same mechanism. The plan's regression tests cover all of them, not only the ticket's reproduction; before the plan is presented, a coverage table maps each of them to a test or manual check and a plan step, whether or not the plan review runs.
- **Plan review**: for tickets of size M or L, a fresh reviewer subagent challenges the root cause and plan before any code is written: whether the cause is at the right level, which inputs are not covered, whether the option fixes the cause, and which performance, security or scope risks are missing. The developer settles each finding before the brief is locked. Review thus happens at two levels, scaled by risk: design before code where it pays off, and code review for every ticket. The plan is a sequence of small steps, each with its own check. The plan covers implementation only; QC test cases are written later by the QC role.

**Approval.** Phase A ends only when the developer explicitly locks it (for example "lock" or "approve"). The brief records the problem, root cause, chosen approach, rejected approaches, plan and tests. After `/compact` or in a new session, Lore reads the brief instead of the conversation. `.kb/.work/` is not part of the knowledge index.

### Phase B: implementation

Lore separates three roles that act one after another: the developer (the main session, Phases A and B), the reviewer and QC (fresh subagents, Phase C). Each role does only its own work and its messages cover only the step in progress. Implementation messages cover the code change and its regression test; QC test cases, review and handoff are not raised until their own role starts. The developer adds no logic beyond the locked plan without approval, including while fixing review findings, and runs the repository's formatter with the linter. Before reporting, a self-check confirms that the diff matches the plan, that every listed input variant is tested, that lint and formatting pass, that the performance and security points were checked, and that no temporary files are included.

- Tests come first: a new test must fail for the reason the root cause predicts, and only then is the code changed to make it pass.
- After each step, the related tests run, followed by `lint --fix` on the changed files.
- After two failed attempts on a step, Lore stops, states a hypothesis and checks it cheaply. If the hypothesis undermines the root cause, the ticket returns to Phase A.
- The full suite and typecheck run in the background, as a baseline at the start and as verification at the end; Lore drafts the report while waiting.
- Edits are targeted, files just edited are not reread, and logs are read in segments.

After each step (baseline, each change, verification), Lore recaps in a fixed format: one sentence on what was done, and a **Before → After** table for behavior, code (old logic → new logic, with file:line) and tests. Each recap line is also written to the brief's `## Progress` section. The final report combines the steps taken, Before → After for the whole ticket, what was and was not verified, and risks.

### Phase C: independent evaluation

The evaluator is never the author, and the criteria are fixed before code is written.

- **QC test cases** are written by the QC role in Phase C, after the review is accepted. The QC subagent derives black-box cases from the expected behavior and acceptance criteria in the brief, before reading the diff or the code, so the cases reflect intended behavior rather than the implementation. They cover the main case, boundaries, error paths and neighboring behavior that must not change, are stored in `.kb/.work/<ticket>.qc.md`, and are approved by the developer before execution.
- **Review** is performed by a fresh subagent that does not see the conversation. It receives only the brief, the spec, the diff and the repository rules, and its task is to find reasons the code is wrong, including performance (work added to hot paths, extra renders, memory, large inputs) and security (untrusted input, secrets or personal data in logs, permission and process-boundary changes, new dependencies). Each finding has file:line, severity and a failure scenario. For `L` tickets, Lore asks whether to also run `/code-review` at a higher effort.
- **Author response.** Each finding is either fixed or rebutted with evidence. The author cannot close a finding; disputes are settled by the developer.
- **QC** is performed by another fresh subagent that then runs exactly the approved test cases (automated ones through `kb-run`; manual ones are left for a person) and reports pass or fail with evidence.
- **Conclusion.** A table of findings and test results; the developer decides whether the change is ready for human review.
- **Commit**: after the verdict, Lore proposes the files and a commit message in the repository's convention and commits only on approval, without bypassing hooks.
- **Sync with the base**: Lore checks how far the branch is behind its base and whether the new base commits touch the ticket's files, recommends rebase, merge or no action, and re-runs the targeted tests after any update. It never force-pushes without an explicit instruction.
- **MR**: Lore drafts the MR from the handoff with `/lore:mr`; pushing and creating the MR happen only when the developer asks. Before every push, Lore checks again: distance from the base, predicted conflicts, the state of the remote branch, and the outgoing diff. When a rebase, merge or force-push with lease is needed, it recommends one with the conflicting files and their resolution, runs only what the developer approves, and re-runs the targeted tests before pushing.
- **Summary**: the last message of a ticket is a report readable without the ticket or the code, written in the professional document register: the final dashboard; outcome and ticket type; the problem and why it mattered; for a bug, the cause and its mechanism in system terms; the mechanisms that changed (old rule → new rule); a before/after table of behavior, mechanism and test coverage; the scope of impact; verification; decisions; handoff state; and what remains for the developer. It contains no file paths, line numbers or code.
- **Handoff** (`.kb/.work/<ticket>.handoff.md`): an MR description for the reviewer and test notes for QC, each written for its reader. The QC role reads only the ticket's source summary and the spec, never the developer's analysis, which the brief keeps in its own section. The MR states each point once, uses one name per concept with technical terms in English, keeps only the review findings that still shape the code, and has its counts checked against the tests and the diff before it is shown. All findings and QC results are stored in `.kb/.work/<ticket>.review.md`.

### Progress reporting

Lore reports ticket progress as a compact workflow dashboard rather than narrative text. The standard is defined in `skills/start/references/reporting.md`.

- **Status symbols** are used consistently: `✓` completed, `◉` in progress, `◇` awaiting approval, `○` pending, `✕` failed, `!` blocked, `↻` stale, `–` skipped.
- **Full dashboard**: ticket, current phase and step, a progress bar with the count of finished steps, the step tree of the current phase, and what is awaited next. It is shown only at start, on resume, in `/lore:status` and when the phase changes. Progress is counted from the brief, never estimated.
- **Step report**: between steps, only what changed, using the fields that carry value for that step (objective, findings, evidence, result, risks and blockers, recommendation, next step).
- **Approval gate**: the decision needed, the options with their trade-offs, the recommendation with its reasons and the action expected, followed by the choice dialog.

### Specs

`/lore:spec`, or `/lore:start` when the developer agrees, writes or refines a spec for Dev, QC, PO or Manager. It keeps Problem, Objective, Requirement, Constraint, Solution and Implementation separate; labels each statement as agreed, assumption or proposal; includes only the sections the problem needs; assigns IDs to requirements (`R1…`) and acceptance criteria (`AC1…`); and self-checks before returning. Specs are stored in `.kb/.work/<ticket>.spec.md`. The `AC` IDs carry into Phase B: each test names the criterion it covers, and the report has one line per criterion.

### Model allocation

Each repository has its own default model per role, proposed and confirmed by the developer at `/lore:init` and stored as `models:` in `lore.yaml`. The proposal starts from this table, adjusted to the repository when there is a reason:

| Role | Runs in | Proposed default |
|---|---|---|
| Phase A (understanding, root cause, approach, plan) | main session | opus |
| Phase B (implementation, verification, self-check) | main session | sonnet for `S` and `M` tickets, opus for `L` |
| Code exploration | Explore subagent | haiku; sonnet for complex flows |
| Plan review | subagent | opus |
| Code review | subagent | opus, at least as strong as the author |
| QC (writing and running test cases) | subagent | sonnet |
| Handoff | subagent | sonnet |

At each ticket's classification step, Lore shows the repository's configuration with a recommendation adjusted to the ticket's size and uncertainty; the developer keeps it, changes it for this ticket only, or saves it as the new default. The result is stored in the ticket brief. Lore passes the model to each subagent. The main session's model is changed by the developer (`/model`); when it differs from the brief, Lore says so at the start of the phase and suggests the switch, preferably at approval, just before `/compact`, because the cache has to be rebuilt at that point anyway. Repositories initialized before this feature are asked once, at their next ticket.

## Knowledge base

### Layout and loading

The knowledge base lives in `.kb/` and contains conventions, domain maps, facts, decisions, lessons, playbooks (`.kb/playbooks/`) and architecture exemplars. Domains are declared in `.kb/lore.yaml`:

```yaml
domains:
  - {name: checkout, paths: [src/checkout/, src/payment/]}
```

`kb-pick` selects entries by file path instead of reading the whole index. The priority is an exact source match, then the same directory, then the domain. By default it returns at most six entries plus the lists of conventions and playbooks.

At the start of each session in an initialized repository, the SessionStart hook recopies `.kb/.lore/` if the plugin has changed, deletes `kb-run` logs older than 14 days, runs `kb-check`, reports the number of outdated entries when there are any, suggests `/lore:prune` when the knowledge base has more than 50 entries or 5 or more outdated ones, and injects the repository's chat language, the developer's AI configuration decisions and the Lore style into the session. After a compaction it also lists the work in progress and points the session back to its brief.

Before every compaction, manual or automatic, the PreCompact hook lists the work in progress in `.kb/.work` (open tickets, a new-repository setup, team review rounds, with their step and any discussion) and tells the summary what to keep: the item, the open step and question, the developer's answers not yet written to the brief, and pending questions for later steps. It leaves out file contents and logs, which are re-read from the brief and `.kb/.lore/runs`. It stores nothing.

### Entry format

```md
---
id: test-jest-node
topic: test
summary: Jest requires Node ≥ 22.22 and runs with --reporters default
tickets: [PROJ-101]
verified_at: 3f2a1c9e0b12
sources:
  - {path: jest.config.js, blob: 8e1d...}
deps: [jest@29.7.0]
---
- Node 12 fails with "findLast is not a function"
```

Each entry has one of three statuses:

| Status | Meaning |
|---|---|
| `fresh` | Every source blob and dependency version matches HEAD. |
| `stale(n)` | `n` sources or dependencies have changed. The entry is refreshed by reading the diff of its sources. |
| `broken` | A source was deleted and no new name was found through `git diff -M` since `verified_at` or through the commit that deleted it. |

When a file has only been renamed, the path is updated automatically. Dependency versions are read from `node_modules/<name>/package.json`, falling back to `package-lock.json`.

### Domain maps

Each domain has a map entry (`map-<domain>`) that lists up to about ten key files with their role: entry point, state, main steps, frequent bug locations, tests. It does not list every file, since a glob finds those; it records what a glob cannot answer, namely which file does what. A map is created by the first ticket that explores the domain, reusing the Explore subagent's results. `kb-pick` always ranks the map first and reports "no map yet" for a domain without one. Later tickets read the map first and explore only what is missing. Because a map has sources, it becomes stale when a key file changes.

### Decisions and lessons

At the end of a ticket, Lore proposes up to three facts and one `decision-*` entry taken from the brief. A decision entry is tied to its source files, so it becomes stale when the code changes, and a later ticket touching that area is reminded of it.

Mistakes are recorded as facts when they happen, in the brief's `## Deviations` section. The recorded signals are: the developer rejects the root cause or plan, the developer chooses a different option than recommended, the ticket returns to Phase A, review finds a blocker or major issue, QC fails, or a new error appears compared with the baseline. At the end of the ticket, Lore runs a retrospective and proposes up to two lessons, each structured as what happened → why it went wrong → a concrete check for next time. After approval, a lesson is stored in one of two places:

- A lesson tied to a domain or code goes to `.kb/domains/<domain>/lesson-*.md`. It has sources, becomes stale when the code changes, and is loaded by `kb-pick` for tickets in the same domain.
- A lesson about the way of working goes to `.kb/lessons.md`, limited to about ten lines and read at the start of every ticket.

## Repository AI configuration

During initialization, Lore reads everything in the repository intended for AI: CLAUDE.md, AGENTS.md, `.claude/` (rules, skills, agents, hooks), harnesses such as `.agents/`, and rules for Cursor, Codex, Copilot and similar tools. It determines what each one does and classifies it:

| Group | Examples | Treatment |
|---|---|---|
| Safety | guardrails, secret scanning, git safety | Always followed; Lore never proposes to drop them. |
| Worth learning | commit, logging, testing and code style conventions | Added to `.kb` conventions, with sources, so they become stale when the rule changes. |
| Conflicting | rules that contradict Lore or the developer's way of working | Lore quotes the conflicting line and explains how it would change Lore's behavior; the developer chooses to follow it, follow it partially, or ignore it. |
| Noise | other tools' configuration, skills unrelated to tickets | Lore proposes to ignore them; the developer decides. |

Decisions are stored under `ai_resources` in `lore.yaml`. In each session, the hook reminds Claude which parts the developer chose to ignore. For files that Claude Code loads automatically, Lore cannot prevent loading and can only remind in this way.

Lore stores a content fingerprint for each resource. When the repository gains a new resource, or a reviewed resource changes (for example after a pull), the hook reports it at the start of the session, and the next ticket includes it in the AI resources step: what is new, what changed and how, with a recommendation. Until the developer decides, a changed resource keeps its previous decision, and a new resource is followed only for its safety rules. `node .kb/.lore/bin/kb-ai.mjs` lists resources and current decisions; `--scan` rescans.

## Data security

Lore protects two kinds of data while it works: secrets (tokens, passwords, keys, certificates, signing material) and personal data in logs, screenshots and attachments. The full rules live in `skills/start/references/security.md`; `style.md` carries the core of them into every session. The repository's own guardrails, such as `.aiignore` and secret scanning, always take precedence and are never disabled.

| Layer | What it protects | Mechanism |
|---|---|---|
| Access control | Which files the agent may open | `/lore:init` scans file names and paths, never content, for the standard patterns (`.env*`, `.npmrc`, `.yarnrc.yml`, keys, certificates, credentials) and for files with unusual names that may hold secrets (config named after tokens or credentials, production or local config, git-ignored local config, key directories). The developer chooses which to protect; the choice is stored as `security.sensitive` in `lore.yaml` and written by `kb-secure` as Claude Code `ask` rules (`Read(...)`, `Edit(...)`) in the git-ignored `.claude/settings.local.json`. Claude Code then prompts before its file tools, searches and recognized shell reads touch those files. |
| Detection during work | Files the patterns missed | When the agent meets a file that looks sensitive but is not listed, it does not open it, asks the developer, and proposes adding it to the list. |
| Data handling | What may appear in output and files | Secrets are never printed, stored in `.kb`, the brief, reports, fixtures, commits or MRs; they are written as `***`. User data is quoted only as far as the investigation needs, with identifiers masked, and never stored verbatim. Nothing is sent to external services. |
| Incident response | A secret or personal data that was exposed | The agent stops, reports what was exposed and where without repeating the value, recommends rotating the secret, blocks any push until the developer decides, and records the incident for the end-of-ticket retro. |

When a step needs something from a protected file, the agent asks first and recommends reading only the variable names with the values masked. The `ask` rules are best-effort for shell commands, as Claude Code documents, and are not a sandbox; a secret written directly into a source file can only be caught by the data-handling rules and the repository's secret scan at commit time. Repositories initialized before this feature run the sensitive-file step once, at the start of their next ticket. `lore:reset` leaves the rules in place; they keep protecting the repository and re-init replaces them.

## Token measurement and reduction

After each turn, Lore's `Stop` hook reads the Claude Code transcript, including subagents, and writes a token summary to `.kb/.lore/usage/<session>.json`. The summary holds counts and metadata only: time, branch, model, role (main session or subagent type), token counts, tool names, result sizes and an opaque hash of each file read, so repeated reads can be detected without storing file names. It never stores prompts, replies, commands, file names or file contents. Summaries written by earlier versions are rewritten to this form. It also refreshes the summaries of the last three days' sessions whose transcript changed since, so a subagent that finished after its session's last turn is still counted. `kb-stats` counts each model call once, even when a resumed or compacted session carries a copy of earlier calls. The hook works even where a guardrail blocks Claude from reading files outside the repository, because guardrails do not apply to hooks. Tokens are attributed to a ticket through the git branch recorded in the brief, and split by phase through `phase_log`, the phase transition times Lore records in the brief.

`/lore:stats` reports how many tokens a ticket used, in which phase, on which model, and in the main session or subagents. It flags waste: oversized tool outputs, repeated reads of the same file, large context without compaction, and opus used for Phase B of a small ticket. Figures are in tokens only; `/cost` shows the cost of the current session. The transcript format is not an official API and may change between Claude Code versions.

Token use is reduced by design:

- Test and lint logs never go straight into context: every command runs through `kb-run` and is compared with the baseline.
- Broad exploration is delegated to the Explore subagent on a low-cost model (haiku), which returns only conclusions with file:line.
- Knowledge is selected by path with `kb-pick`. Fresh entries are trusted as they are; for stale entries only the source diff is read.
- The ticket workflow is split by phase: `lore:start` holds the rules for every phase, and the steps of each phase are in `phase-a.md`, `phase-b.md` and `phase-c.md` under `.kb/.lore/refs/`, read when that phase starts. After `/compact` at the lock, Phase B carries only the shared rules and its own steps.
- Compacting is the recommended option at the lock, before review and before QC, and at the next transition whenever the `UserPromptSubmit` hook notes that the context is over 200k tokens. The brief and the spec carry every decision, so the work resumes from them. Compacting by hand only saves tokens: when the developer skips it, Claude Code compacts on its own near its limit, and the PreCompact hook keeps the workflow state through it.
- No model call is spent only on bookkeeping: brief, spec and task-list updates ride along with the step's real work or its question, and progress is recorded once per step.
- One ticket per session.

## Architecture design

`/lore:design` is used to design a new module or system, and is called automatically at gate 3 for `M` and `L` feature tickets. Lore does not apply a fixed architecture:

```
Requirement → answer the six design questions for this feature
            → identify the problem shape → candidate techniques
            → read exemplars for style, not for shape
            → two or three options, each decision tied to the question that produced it → developer chooses
```

The six questions are:
- Which states does the data pass through?
- What changes and what stays fixed?
- What is outside the system's control?
- How does it recover from failure?
- How do we know it works correctly in production?
- How is it rolled out safely?

Exemplars are reference modules of the repository, stored in `.kb/architecture/arch-<name>.md`. They have sources and become stale when the module changes. Exemplars are added only with the developer's approval, either during `/lore:init` (the developer names the reference modules) or at the end of a feature ticket.

## Output style

`style.md` holds Lore's writing rules. For conversation: conclusion first, facts separated from assumptions, the form (table, example or diagram) chosen by content, the repository's chat language (the phrases in the skills are written in English as intents and rendered idiomatically, never translated word for word), technical terms in the English developers use (rule, tracker, session) rather than coined translations, the full context, options and recommendation written out before any selection dialog opens, no exclamations or softening particles, no internal ids or labels in chat, choices offered as buttons with a marked recommendation, and a question whenever something is uncertain. For documents and every report (step reports, approval gates, status, review and QC results, summaries): a professional technical register, concepts before details, and system-level explanations with code locations only as evidence. Progress reports follow `skills/start/references/reporting.md`. The SessionStart hook loads `style.md` into context in initialized repositories (about 1,300 tokens, cached); `init`, `ls` and `stats` read it themselves when it was not loaded. To change how Lore writes, edit this file. It also contains the git rule that commits, PRs and MRs never credit Claude as author or co-author.

## Manual tools

Run from the repository root:

```bash
node .kb/.lore/bin/kb-check.mjs          # update statuses in INDEX.md; --json, --count
node .kb/.lore/bin/kb-stamp.mjs <id> [--ticket X] [--source P] [--drop-source P] [--dep N] [--drop-dep N]
node .kb/.lore/bin/kb-pick.mjs [PATH...] [--changed [BASE]] [--domain NAME] [--max N]
node .kb/.lore/bin/kb-base.mjs [--days N] [--max N]     # rank base branch candidates
node .kb/.lore/bin/kb-run.mjs <name> [--baseline <name>] -- <command>
node .kb/.lore/bin/kb-ai.mjs [--scan | --changed]       # repository AI resources and decisions
node .kb/.lore/bin/kb-report.mjs --from YYYY-MM-DD --to YYYY-MM-DD   # data for /lore:report
node .kb/.lore/bin/kb-secure.mjs scan | apply <pattern...> | remove | list   # sensitive files and their ask rules
node .kb/.lore/bin/kb-restart.mjs <ticket> [--apply]   # move one ticket's work files to .kb/.backup
```

`kb-run` runs a test, lint or typecheck command. The full log is saved to `.kb/.lore/runs/<name>.log` and kept for 14 days; the SessionStart hook deletes older logs. A baseline deleted this way is reported as not found, and the baseline run is repeated. The terminal shows only a summary, the list of failures (jest, vitest, mocha, tsc, eslint) and a few lines of detail. With `--baseline`, only errors that are **new** compared with the baseline run are shown. The exit code of the original command is preserved.

The tools are copied into the repository because some repositories' guardrails block paths outside the repository. They run on Node.js 12 or later and have no dependencies.

## Removing Lore from a repository

```bash
node .kb/.lore/bin/kb-secure.mjs remove   # optional: removes only the ask rules lore wrote
claude plugin uninstall lore@lore --scope local
rm -rf .kb
```

Then remove the `/.kb` line from `.git/info/exclude`. To keep the knowledge, uninstall the plugin and leave `.kb/` in place. To start over without uninstalling, use `/lore:reset`.

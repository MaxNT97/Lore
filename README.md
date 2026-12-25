# Lore

Lore is an AI engineering framework for Claude Code. It defines how an AI agent accumulates and maintains knowledge of a codebase, how engineering work moves from a ticket to a reviewed change under the developer's control, and how the cost of that work is measured. It is designed for large, long-lived repositories and is delivered as a Claude Code plugin.

The framework is built on three pillars:

- **Knowledge Management**: accumulates knowledge about the codebase across tickets and sessions, verifies whether that knowledge still holds, and captures lessons after each ticket.
- **Workflow Governance**: standardizes how tickets are handled, so that the developer approves every key decision and results are evaluated independently of their author.
- **Token Observability**: measures token consumption per ticket and identifies sources of waste.

## Quick start

You need Claude Code, git and Node.js 12 or later, on macOS, Linux or Windows (with Git for Windows). Run these in a terminal, inside the repository you work on:

```bash
claude plugin marketplace add MaxNT97/Lore
claude plugin install lore@lore --scope local
```

Open a new Claude Code session in that repository, then:

```
/lore:init            survey the repository once: conventions, tests, AI configuration
/lore:start PROJ-123  take a ticket by ID, link or a short description
```

Lore asks before every decision and writes only to `.kb/` in the repository, which it keeps out of git. A small ticket is a good first try.

Starting a project from nothing? Create an empty folder, run the two install commands inside it, open a session there and run `/lore:new "<your idea>"`. Lore defines the product brief, stack, architecture and conventions with you, builds a running skeleton, then initializes the knowledge base and proposes the first tickets. Details: [Installation](#installation), [Usage](#usage).

## Context and problems

When an AI agent is used regularly on the same repository, its limits are not in writing code. They lie in three places. The agent does not retain what it has learned. Its workflow lacks control. Its operating cost is not measured. The specific problems and their impact:

| Problem | Impact |
|---|---|
| Codebase knowledge is not retained between sessions | Each ticket re-explores code paths that were already understood. Time and tokens are spent repeatedly, and the quality of the work depends on how much context the agent manages to rediscover in that session. |
| Stored knowledge (CLAUDE.md, memory, notes) is not tied to the state of the code | When the code changes, knowledge becomes outdated without anyone noticing. The agent makes decisions on wrong information and still presents it as fact. |
| The agent makes its own assumptions when requirements are unclear | The scope of a change drifts from the original intent. The agent tends to fix symptoms instead of the root cause. The developer only discovers the deviation after the code is written. |
| Code review is performed by the same agent that wrote the code | The reviewer shares the author's blind spots. Evaluation criteria can be adjusted to fit the code already written. |
| Existing AI configuration in the repository (team rules, other tools' rules, personal rules) is not classified | The agent receives overlapping or conflicting instructions, so its behavior is hard to predict. Conversely, removing them arbitrarily can also remove the team's safety guardrails. |
| Experience from tickets is not captured | The same kind of mistake recurs in later tickets. |
| Token consumption cannot be tracked | Sources of waste cannot be identified: large outputs dumped into context, repeated reads of the same file, or models that do not match the complexity of the task. |

## Objectives

- Verified knowledge is reused across tickets, and the agent loads only what is relevant to the current scope.
- Every knowledge entry has a validity status that can be checked against git history.
- The developer approves every key decision. Assumptions are always stated explicitly and never substitute for requirements.
- Results are evaluated independently of the author, against criteria fixed before implementation.
- Token cost is measured per ticket and can be optimized.

## Capabilities and mechanisms

### Knowledge Management

Each repository has its own knowledge base in `.kb/`. Every knowledge entry records the blob SHAs of the source files it was derived from. As a result, the validity of knowledge is derived from git, rather than from someone remembering to update it.

| Capability | Mechanism |
|---|---|
| Storage and retrieval | Knowledge consists of domain maps, facts, design decisions, conventions, lessons and playbooks (reusable techniques such as log tracing or measurement, proposed at the end of tickets). At the start of a ticket, `kb-pick` selects relevant entries by file path, in order of priority: matching source file, then same directory, then same domain. By default it selects at most 6 entries, so the whole knowledge base is never read. |
| Knowledge lifecycle | Each entry is `fresh`, `stale(n)` or `broken`, computed by comparing the blob SHAs of its sources and the versions of its dependencies with HEAD. A `stale` entry is refreshed by reading the `git diff` of its sources, without re-exploring from scratch. Renamed files are followed automatically. A hook checks the status at the start of every session. |
| Learning loop | Deviations are recorded as they happen: a rejected root cause, a return to the analysis phase, a serious review finding, a failed QC test. At the end of the ticket, Lore proposes lessons, new facts and playbooks for the techniques the ticket used. They are stored only after the developer approves them. |
| Maintenance | `/lore:learn` proactively learns or refreshes an area of code. `/lore:prune` merges domains, merges duplicate facts, and removes broken or unused entries, based on actual usage data. |

### Workflow Governance

A ticket goes through three phases. Each phase must be approved by the developer before the next one starts. This places the highest-risk decisions (understanding the requirement, the root cause, the approach) before any code is written.

```
Phase A  Analysis        intake → read code → step-by-step approval → root cause → options → plan → plan review → developer approves
Phase B  Implementation  baseline → test first → change in small steps → verify → self-check
Phase C  Evaluation      independent review → independent QC → developer concludes → commit → MR → write-back → summary
```

| Capability | Mechanism |
|---|---|
| Intake | Before reading code, the agent reports what kind of request the source appears to be and asks the developer to confirm it, then asks for missing information one question at a time. Sources without a tracker ticket, such as a Mantis issue, get a temporary key. |
| Decision approval | The agent reads the code before asking, so that it does not ask what the code already answers. Open points are settled one step per message (understanding, MVP spec, classification, branch) and one question per message, each with its context in product terms, the consequence of each option and a recommendation. The answers are consolidated into a short MVP spec that the developer edits and locks before root-cause analysis starts. Ticket classification, root cause, approach and plan all require the developer's confirmation, with choices offered as buttons and a marked recommendation; the agent never moves to the next step on its own, and asks whenever something is uncertain. The outcome is saved in the ticket brief, so a later session can continue without rereading the conversation. |
| Process level | Right after the quick code read, the developer settles the ticket's size, which sets the ceremony but not the rigor. A small, clear ticket (S) is analysed in one message approved at once, reported once in implementation, and checked by one QC pass; medium tickets (M) take every step separately; large ones (L) add splitting, a full spec and design. An S ticket that turns out bigger is raised to M, never lowered without the developer. |
| Independent review | Review happens at three levels: the developer's self-check, a plan review before coding for tickets of size M and L, and a code review. Reviews and QC are performed by fresh subagents. These subagents do not see the conversation; they receive only the brief, the spec and the diff. Dev, reviewer and QC act as separate roles: QC writes its test cases only in Phase C, from the expected behavior and before reading the code, so the cases are not shaped by the implementation. Each finding must be either fixed or rebutted with evidence; disputes are settled by the developer. |
| Data security | During initialization, Lore scans file names for secrets such as `.env`, `.npmrc`, keys and credentials, including files with unusual names, and the developer chooses which to protect. The choices become Claude Code `ask` rules, so the agent must get the developer's permission before opening those files. Secrets are never printed or stored, user data in logs is masked, and an exposed secret triggers a report and a recommendation to rotate it. |
| AI configuration control | During initialization, Lore reads all AI configuration in the repository and classifies it into four groups: safety, worth learning, conflicting, and noise. The developer decides how each item is treated. Safety guardrails are always kept. When a configuration changes or a new one appears, Lore asks for a review at the next ticket. |

### Token Observability

| Capability | Mechanism |
|---|---|
| Measurement | After each turn, the `Stop` hook reads the Claude Code transcript, including subagents that finish after the turn, and counts each model call once. Before each prompt, a hook flags a context above 200k tokens so that Lore recommends compacting at the next transition. Tokens are attributed to a ticket through its branch, and to a phase through timestamps recorded in the brief. `/lore:stats` reports tokens by ticket, phase, model and subagent. It also flags signs of waste: large outputs, repeated reads of the same file, oversized context without compaction, and models that do not match the task. |
| Optimization | Test, lint and typecheck commands run through `kb-run`. The full log is written to a file; the context receives only a summary and the errors that are new compared with the baseline. Broad code exploration is delegated to a subagent on a low-cost model. Models are assigned per role, confirmed per repository at initialization and adjustable per ticket. |

## Design principles

- **Local to the developer's machine.** Lore commits nothing to the repository. `.kb/` is added to `.git/info/exclude`, and the plugin is enabled through `.claude/settings.local.json`, which is git-ignored.
- **Read-only access to shared configuration.** CLAUDE.md, AGENTS.md and `.claude/settings.json` are never modified. Decisions to set a rule aside are stored separately in `.kb/lore.yaml` and never apply to safety rules.
- **The developer decides.** The agent proposes, with reasons. Without evidence, a point is recorded as "unclear" rather than inferred.
- **Conclusions come with evidence.** Each conclusion states whether it was verified (with file:line, command or log) or is an assumption.

## Installation

Requirements: Claude Code, git and Node.js 12 or later. Without Node.js, Lore still works, but it cannot check knowledge status or measure tokens. On Windows, Lore needs Git for Windows: its hooks and commands run in Git Bash, which Claude Code uses when Git for Windows is installed. If Claude Code cannot find Git Bash, set `CLAUDE_CODE_GIT_BASH_PATH` as the Claude Code setup guide describes.

Add the marketplace from GitHub, once per machine. `MaxNT97/Lore` is the GitHub shorthand for https://github.com/MaxNT97/Lore:

```bash
claude plugin marketplace add MaxNT97/Lore
```

Enable Lore for each repository where it is needed:

```bash
cd <repository> && claude plugin install lore@lore --scope local
```

Commands are the plugin's own commands, in the form `/lore:<command>`, and are available as soon as the plugin is enabled.

Update to a new version:

```bash
claude plugin marketplace update lore && claude plugin update lore@lore
```

Each `&&` line above also runs in Git Bash on Windows; in PowerShell, run the two commands one after the other.

If you use the Claude desktop app and the terminal has no `claude` command, call the CLI by its full path. On macOS:

```bash
"$(ls -d ~/Library/Application\ Support/Claude/claude-code/*/*/claude.app/Contents/MacOS/claude | tail -1)" plugin list
```

## Usage

Initialize Lore for the repository, then start a ticket:

```
/lore:init            survey the repository: conventions, tests, AI configuration, domains
/lore:start PROJ-123  take a ticket by ID or link; run again to resume an open ticket
/lore:status          current state and next step
```

While a ticket is in progress, the developer responds in plain language, in any language, for example by clicking an option or typing "option 2", "lock", "commit". To talk a step through before deciding it, run `/lore:discuss`; the step stays open until the developer goes back to it. Type `/lore:` to see the command list.

| Group | Command | Purpose |
|---|---|---|
| Setup | `/lore:init` | Survey the repository and create the knowledge base |
| | `/lore:new <idea>` | Start a new repository: define it with the developer, build a running skeleton, initialize the knowledge base, propose the first tickets |
| | `/lore:ls [repo]` | List repositories using Lore, with each one's configuration |
| | `/lore:restart <ticket>` | Run one ticket again from zero context; its work files are moved to `.kb/.backup/` |
| | `/lore:reset` | Re-initialize; parts not kept are moved to `.kb/.backup/` |
| Tickets | `/lore:start <ID \| link \| description>` | Handle a ticket through the three phases |
| | `/lore:status [ticket]` | Current phase, open questions, next step |
| | `/lore:discuss [topic]` | Talk the open step through before deciding it; the step's question returns when the developer goes back |
| | `/lore:debug [ticket \| sample] [--auto]` | Simulate a ticket through the workflow without side effects, with a trace of each step |
| | `/lore:review [branch \| MR]` | Independently review any change. On someone else's branch, Lore only drafts comments and never changes code |
| | `/lore:mr [ticket]` | Draft a merge request following the repository's template |
| | `/lore:feedback [ticket \| MR link]` | Handle team reviewers' comments on your MR: check each against the code, agree on fixes, fix with tests, draft a reply per thread for you to post |
| Design | `/lore:design <feature>` | Design an architecture from the problem itself, in the style of the repository's reference modules |
| | `/lore:spec <ticket> [qc \| po]` | Write or refine a spec for a given audience |
| Knowledge | `/lore:add "<content>"` | Record a fact, decision or lesson |
| | `/lore:learn <domain \| directory>` | Learn or refresh knowledge about an area of code |
| | `/lore:prune` | Optimize the structure of the knowledge base |
| | `/lore:stats [ticket]` | Report token consumption |
| Reporting | `/lore:report day \| week \| month \| year [--edit]` | Write a work report for a chosen date range, following a template confirmed once per kind and reused afterwards |

## Scope and limitations

- **Version 0.19.0, experimental.** The tools and hooks have been verified on sample repositories and on real transcripts, but few real tickets have gone through the full workflow.
- **Operating systems:** macOS and Linux; Windows with Git for Windows, since the hooks run in Git Bash. Windows support follows Claude Code's documented hook behavior and has been checked by simulation, not yet on a Windows machine. Without Git Bash, Claude Code runs hooks in PowerShell, where Lore's hooks fail with an error message: knowledge status, the session-start sync and token measurement are then unavailable.
- **Knowledge scope:** the knowledge base belongs to each developer and is not shared between members of the same repository.
- **Measurement:** token figures are based on the Claude Code transcript format. This format is not an official API and may change between versions. Figures are in tokens and are not converted to cost.
- **Role of automated review:** Lore's review and QC are a first-pass filter. They do not replace human reviewers and QC.
- **Language:** Lore converses in a chat language chosen per repository, proposed from the AI's default language (the Claude Code `language` setting, else the developer's instructions) and checked again at each ticket; its reports follow a professional document register.

## Privacy and what Lore does on your machine

Lore runs entirely on the developer's machine. It sends nothing to any server and has no telemetry; the only network access is what the developer's own agent session does (reading a ticket link, `git fetch`), each step visible in the conversation.

| What | Where | When |
|---|---|---|
| Knowledge base, ticket briefs and specs | `.kb/` in the repository, excluded from git through `.git/info/exclude` | written during the workflow; every knowledge entry is approved by the developer |
| Copies of Lore's tools and references | `.kb/.lore/bin`, `.kb/.lore/refs` | at session start, by the `SessionStart` hook |
| Token usage summaries | `.kb/.lore/usage/` | after each turn, by the `Stop` hook: counts and metadata only (time, branch, model, role, token counts, tool names, result sizes, an opaque hash per file read), never prompts, replies, commands, file names or contents |
| Test and lint logs | `.kb/.lore/runs/`, deleted after 14 days | when a command runs through `kb-run` |
| Instructions for the compaction summary (which ticket, step and open question to keep) | passed to the summary, nothing stored | before each compaction, manual or automatic, by the `PreCompact` hook, read from `.kb/.work` |
| A note on context size | injected into the session, nothing stored | before each prompt, by the `UserPromptSubmit` hook, only when the context exceeds 200k tokens |
| Plugin enablement and ask rules for sensitive files | `.claude/settings.local.json` (git-ignored) | only during `/lore:init`, after the developer approves each change |
| Project files of a new repository (skeleton, `README.md`, `.gitignore`, `CLAUDE.md`) and its first commit | the new repository | only during `/lore:new`, each after the developer approves the build plan, the `CLAUDE.md` text and the commit; generators and installs run only as approved, with pinned versions |
| Fixes and replies for team review comments | the MR's branch and `.kb/.work/<ticket>.feedback.md` | only during `/lore:feedback`, after the developer approves the round's plan and the commit; Lore reads the MR through the developer's own access, drafts replies for the developer to post, and never posts, resolves threads or pushes on its own |
| Repository registry for `/lore:ls` | `~/.claude/lore/registry.json`, with a copy in `.kb/.lore/repos.json` of initialized repositories | at session start in any git repository where the plugin is enabled: its path, remote URL (credentials stripped) and Lore configuration summary |

Hooks run Node.js scripts shipped in the plugin's `tools/` folder, as readable source with no dependencies and no install step. Lore never reads files the developer marked as sensitive without asking, and never prints or stores secret values. `/lore:reset` clears Lore's data from a repository after showing what it removes. Details: [PRIVACY.md](PRIVACY.md). Security issues: see [SECURITY.md](SECURITY.md).

## Further documentation

[docs/reference.md](docs/reference.md) describes in detail:
- each command and each gate of the ticket workflow;
- the format of a knowledge entry;
- how AI configuration is classified;
- how tokens are measured;
- the architecture design process;
- the tools that can be run manually.

## Development

To develop Lore, add the marketplace from a local clone. Claude Code reads that directory directly, so changes take effect from the next session:

```bash
git clone git@github.com:MaxNT97/Lore.git
claude plugin marketplace add <path to clone>
```

For each release, bump `version` in `.claude-plugin/plugin.json`: the last number for bug fixes, the middle number for new features. `claude plugin update` relies on this value to detect a new version.

The tools run on Node.js 12 or later and have no dependencies. They are copied into `.kb/.lore/bin` of each repository, because the guardrails of some repositories block access to paths outside the repository.

## Support

If Lore saves you time, you can support its development at [buymeacoffee.com/quynguyends](https://buymeacoffee.com/quynguyends).

## License

Copyright 2026 max ([MaxNT97](https://github.com/MaxNT97)). Lore is open source under the [Apache License 2.0](LICENSE). It may be used, modified and redistributed, including commercially, provided that copies and derivative works keep the copyright notice, the [NOTICE](NOTICE) file that credits the original author, and a statement of significant changes.

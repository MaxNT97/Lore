---
name: new
description: Start a new repository from an idea with lore - define the product brief, stack, architecture and conventions with the user, build a running skeleton, then initialize the knowledge base and propose the first tickets. Use when the user runs /lore:new or asks lore to start a new project or repo. For a repo that already has code, use lore:init instead.
argument-hint: "<idea or short description>"
---

# lore:new

Turns an idea into a repository that runs, with its decisions recorded and its first tickets ready for `lore:start`. An existing repo has conventions to discover; a new one has conventions to decide, so this flow asks the user for every decision and writes the answers into the code, `CLAUDE.md` and `.kb/`.

Before the first message, read `${CLAUDE_PLUGIN_ROOT}/style.md` (unless the session already shows the lore style) and these sections of `${CLAUDE_PLUGIN_ROOT}/skills/start/SKILL.md`: Checkpoints, Steps and interruptions, Questions to the user, Token rules. Follow them throughout: one decision per message with its context, options and recommendation written before the dialog, a checkpoint at every step, never moving on by yourself, every interruption recorded, and `/lore:discuss` available at every step to talk it through before deciding. Talk in the chat language (step A1); documents use the document register.

Transitions: in this flow each step's own approval carries the go-ahead to the next step, so no separate "move on?" question follows it; its dialog keeps the free-text field open for questions. The only transition questions are the lock (end of Phase A) and the end of Phase B, where compacting is offered.

## Rules for a new repository

The repository is the user's own and has no team rules yet, so some of lore's usual limits change; safety rules never do.

- Lore may create project files, including `.gitignore`, `README.md` and `CLAUDE.md`, but `CLAUDE.md` only after the user approves its full text. From then on it is the repo's agent config: lore reads it and never edits it on its own, as in any repo.
- Never delete, overwrite or move a file that was in the folder before this flow started.
- A generator (`npm create`, `cargo new`, `dotnet new`…) or a dependency install runs only after the user approves the exact command, with versions pinned (no `latest`, no ranges in the command). Anything not in the approved build plan is asked again.
- Never commit, push, create a remote or open a pull request unless the user explicitly chooses it at that step.
- No secrets in any file. Example values go in `.env.example`; `.env` is ignored from the first commit.
- Versions and tool facts (current stable releases, generator options, a framework's default layout) come from official sources read during the flow, not from memory; say where each came from. A fact that cannot be checked is labeled an assumption.

## Preflight and resume

1. If `.kb/lore.yaml` has `bootstrap: <brief>` and that brief's `phase` is not `done`, read the brief and continue from its `phase` and `step`. Read the phase file (below) before acting. A brief with `discussing:` resumes the discussion of that step, as `lore:discuss` describes.
2. Otherwise look at the folder (`ls -A`, `git rev-parse --show-toplevel`, `git log -1`):
   - empty, or only `.git/`, `.claude/`, `.kb/`: start Phase A.
   - a repository with commits or source files: it already exists. Say so in one line and suggest `/lore:init`; stop unless the user insists, in which case only Phase A runs, as a design for a new part of that repo.
   - a few files and no commits (a README, notes, a design doc): list them, read them as input to the idea, keep them untouched, and ask whether to build the repo around them.
   - the session's folder is a parent directory (home, Desktop) rather than a project folder: propose `<folder>/<slug>` and ask before creating it; the user must open the next session inside it.

## Brief

The brief is `.kb/.work/new-<slug>.md` (`<slug>` from the idea, lowercase with hyphens; the user confirms it at step A0). It is created at step A0 and follows the brief conventions of `lore:start`:

```md
---
ticket: new-<slug>
kind: new-repo
branch: <git branch --show-current>
level:            # set at step A3
phase: A
step: <n> <step name>
chat_language:    # set at step A1
phase_log:
  - {phase: A, at: "<UTC time>"}
---
## Idea
## Product brief
## Decisions
| area | decision | why | source |
## Questions
## Progress
## Deviations
```

`## Decisions` holds every settled choice (level, stack, architecture, each convention, generator command), one row each, so later phases and `lore:init` read them from one place.

## Level

The level is proposed after the product brief and settled by the user (step A3). It scales the ceremony, not the rigor.

| | S: a script, CLI tool or prototype; one module | M: an application or service MVP (default) | L: several packages or services, production from day one |
|---|---|---|---|
| Architecture | one short design paragraph, approved together with the conventions | `lore:design`: the six questions, options when shapes compete | as M, plus package boundaries and how they depend on each other |
| Conventions | only the rows that apply; the rest named "none" in one line | one table, each row editable | as M, plus CI, environments and release |
| Skeleton | may cover the whole MVP when it is that small | one runnable path and one test | as M |
| Build | no CI | CI only if the user asks | CI workflow, environment config |
| Review | self-check, reported with the first-commit question | review subagent | review subagent |
| Hand over | the build report, review and first commit in one message; the knowledge entries and backlog in one message | separate steps | separate steps |

Raise the level when the brief grows (a second service, stored user data, a deadline that needs CI); never lower it on your own.

## Workflow

```
Phase A · Define   folder and git → language → idea → product brief → level → stack → architecture → conventions → lock
Phase B · Build    build plan → generate or write → trim and configure → CLAUDE.md → install and verify
Phase C · Hand over   review → first commit → lore:init → knowledge entries → backlog → done
S:                 … → architecture and conventions → lock … → build report, review and first commit → lore:init → entries and backlog → done
```

At the start of each phase, and on resume, read its file: `${CLAUDE_PLUGIN_ROOT}/skills/new/references/phase-a.md`, `phase-b.md`, `phase-c.md`. Whenever `phase` changes, append to `phase_log` (UTC time from `date -u +%Y-%m-%dT%H:%M:%SZ`) so `kb-stats new-<slug>` can split token usage by phase.

## Reporting

Each step ends with a short report: what was decided or done, what is next. At the start, on resume and at each phase change, show a compact dashboard: the phases with `✓` done, `▶` current, `·` pending, the current step by name, and the open questions in words. While the brief has `discussing:`, the current step adds `discussing <topic>` and a line below says the user goes back to the decision when ready. Model and compact: Phase A runs in the main session; the lock and the end of Phase B offer compacting first as the recommended option (size S: only the lock), as the Token rules of `lore:start` describe.

# lore:new · Phase A: Define

Every step below is a CHECKPOINT unless it says otherwise. Ask only what is open: facts the user already gave, or that a file in the folder states, are written into the step's content, never asked again.

## A0. Folder and git

Conclusion first: the folder, what is in it, and what lore will do. Then ask through `AskUserQuestion`, in the default AI language (the Claude Code `language` setting if set, else the language the user's instructions or messages use):

- one decision: `Initialize git here as <project name> (Recommended)`, with the project name and slug proposed from the idea in the text; the user renames in the free-text field. When `.git/` already exists the question is only the name.

On yes: `git init` (if needed), then:

```bash
mkdir -p .kb/.work
grep -qxF '/.kb' .git/info/exclude || echo '/.kb' >> .git/info/exclude
git check-ignore -q .claude/settings.local.json || echo '/.claude/settings.local.json' >> .git/info/exclude
```

Create the brief with `## Idea` (the user's words, plus any input files read at preflight).

## A1. Language

Unless the brief already has `chat_language`, ask which language lore uses in this repo, as `lore:init` step 1b describes (run `node "${CLAUDE_PLUGIN_ROOT}/tools/kb-lang.mjs"` for the default line). Then write `.kb/lore.yaml` so lore's tools and hooks work from here on:

```yaml
lore_version: <"version" in ${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json>
bootstrap: new-<slug>
profile:
  repo: <project name>
chat_language: <answer>
chat_language_default: <the default AI language>
```

Then `node "${CLAUDE_PLUGIN_ROOT}/tools/session-start.mjs" --sync` to copy the tools into `.kb/.lore/bin`. `lore:init` completes this file in Phase C.

## A2. Understand the idea

Settle, one question at a time and only where the idea leaves it open:

| Topic | What it decides |
|---|---|
| The problem and who has it | what the MVP must solve |
| The outcome that counts as done for the MVP | scope |
| What is explicitly out of scope | what not to build |
| Platform and environment (web, mobile, desktop, CLI, server; OS; offline) | stack candidates |
| Constraints: deadline, team size and skills, hosting, budget, required or forbidden technology, data and privacy | stack and architecture |

Each question follows the four-part form of `lore:start` (context, why it is the user's call, options as a concrete scenario, recommendation). Record each answer under `## Product brief` before the next question.

**Product brief — CHECKPOINT.** One message in the document register, in product terms only (no stack, no code): problem, users, MVP scope as outcomes, out of scope, constraints, open questions with the assumption lore would use. Options: `Approve the brief (Recommended)`, `Edit`.

## A3. Level

Propose S, M or L from the brief, with the one or two facts that decide it (the Level table of the core). Options: the proposed level `(Recommended)` and its neighbors. Record it in the frontmatter and under `## Decisions`.

## A4. Stack

When the brief already fixes the stack (the user named the language, runtime or framework), don't compare alternatives: confirm it in one message with the installed version checked locally (e.g. `python3 --version`), the test framework and whether a generator will be used, and flag a version past its upstream end of life as a judgment. Otherwise present 2–3 viable stacks (one when the constraints leave only one, and say why). For each: language, framework, runtime version, package manager, test framework, whether an official generator exists (its exact command and current stable version, read from the official source now), the hosting target, and the data store when the hosting model constrains it. Compare them in one table:

| criterion | option 1 | option 2 |
|---|---|---|
| fit for the brief's platform and constraints | | |
| the team's familiarity (from the brief) | | |
| maturity and maintenance of the ecosystem | | |
| hosting and deployment | | |
| license | | |
| complexity relative to the size of the problem | | |

Recommend one with the deciding reasons. Ask one decision: the stack, including whether its generator is used or the skeleton is written by hand (both are recorded in `## Decisions`). Sub-choices the user did not raise (state library, ORM) wait for the conventions step or the first tickets.

## A5. Architecture

- S: one paragraph and a short arrow diagram of the main parts and data flow, followed in the same message by the conventions of step A6 (only the rows that apply); one approval covers both: `Approve (Recommended)`, `Edit`.
- M and L: follow `${CLAUDE_PLUGIN_ROOT}/skills/design/SKILL.md` from the brief (no exemplars exist yet; say so). Present its options and recommendation; one decision: the shape, which names where each part runs and where data is stored. L adds the package or service boundaries and their dependencies.

Record the chosen shape under `## Decisions`, with what was deliberately left out of the MVP.

## A6. Conventions

Size S: already settled with the architecture; skip this step. M and L: one table, each row a proposal with its reason; the stack's official defaults come first, so the repo looks familiar to anyone who knows the stack:

| area | proposal | why |
|---|---|---|
| folder layout | | |
| naming (files, types, tests) | | |
| formatter and linter, and their config | | |
| test framework, test location, how to run | | |
| runtime version pin (e.g. `.nvmrc`, `rust-toolchain.toml`) | | |
| package manager and lockfile | | |
| commit message format | | |
| branch naming | | |
| environment variables and secrets (`.env.example`, `.env` ignored) | | |
| CI (L; M only if asked) | | |

Ask: `Use these conventions (Recommended)` or `Edit` (the change in the free-text field). Apply each edit, show the table again, repeat until confirmed. Record each row under `## Decisions`.

## A7. Lock — CHECKPOINT

One summary: the brief in three lines, then `## Decisions` as a table. Anything still open is listed with its assumption; a `[blocking]` question stops the lock. Options:

`Compact, then build (Recommended)`, `Lock and build now`, `Change a decision`, at every level (the Token rules of `lore:start` compact S at the lock too).

On lock: set `locked_at`, `phase: B` and its `phase_log` entry, and read `phase-b.md`.

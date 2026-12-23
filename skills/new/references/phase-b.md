# lore:new · Phase B: Build

Build only what the locked decisions say. A need that the decisions did not cover (a missing library, a layout the generator imposes) is a deviation: record it under `## Deviations`, say what it changes, and ask before acting.

## B1. Build plan — CHECKPOINT

One message, in order:

1. The generator command, exact and with pinned versions, what it downloads and runs, and how it is placed into this folder; or "written by hand" when the stack has none.
2. The files lore adds or changes after it, grouped by purpose (configuration, the first runnable path, the first test, `README.md`, `.gitignore`, `.env.example`, runtime pin, CI when decided).
3. The dependencies to install, each with its version and why.
4. What will be removed from the generator's output because the MVP does not need it.

Approving the plan approves exactly these commands and installs; anything else is asked again. Options: `Approve the plan (Recommended)`, `Edit`, and, when the plan uses a generator, `Write by hand instead`. That choice is recorded under `## Deviations` and updates the stack row of `## Decisions` without reopening Phase A; the plan is shown again with the hand-written files.

## B2. Generate or write

- Run the approved generator. If it refuses a folder that already holds `.git/` or `.kb/`, use its option to generate into the current folder only when that option never deletes existing files; otherwise generate into a temporary subfolder of the repo, move its contents up, and remove the subfolder. Never touch files that were there before.
- Without a generator, write the skeleton by hand from the stack's official documentation.

## B3. Trim and configure

- Remove what step B1 listed, and nothing else.
- Apply every convention from `## Decisions`: formatter and linter configuration, runtime pin, folder layout.
- One runnable path that proves the stack works end to end (a page, an endpoint, a command), and one passing test for it. At size S, when the whole MVP is about that small, build the MVP itself, with tests for its main cases.
- `.gitignore` merged with the generator's: build output, dependencies, `.env`, editor files. `.kb/` stays out through `.git/info/exclude`, not `.gitignore`.
- `README.md` in the document register: what the project is (from the brief), requirements, how to install, run, test and lint.
- `.env.example` with names and example values only, when the project reads environment variables.
- CI workflow only when decided (L, or M when asked): install, lint, test, build.

## B4. CLAUDE.md — CHECKPOINT

Draft it from `## Decisions`, in the language of `README.md` unless the user asks otherwise, short (aim for under 60 lines), facts only:

- one line on what the project is;
- the commands: install, run, test, lint, build;
- the folder layout in a few lines;
- the conventions that an agent must follow (naming, tests next to code or in a folder, commit format, branch naming);
- rules: no secrets in files, `.env` stays local.

Show the full text. Options: `Write CLAUDE.md (Recommended)`, `Edit`, `Skip, no CLAUDE.md`. Write it only on approval.

## B5. Install and verify

Run the approved installs, then every check through `kb-run`, so output stays out of the conversation:

```bash
node .kb/.lore/bin/kb-run.mjs lint -- <lint command>
node .kb/.lore/bin/kb-run.mjs test -- <test command>
node .kb/.lore/bin/kb-run.mjs build -- <build command>
```

A failure is fixed within the locked decisions; a fix that would change a decision is asked first. Finish with one report: what was generated and written (grouped, not file by file), what was removed, the check results, and any deviation. - M and L: then the transition question to Phase C, compacting first recommended. On approval set `phase: C` with its `phase_log` entry and read `phase-c.md`.
- S: set `phase: C` with its `phase_log` entry, read `phase-c.md`, and put this report, the self-check of step C1 and the first-commit question of step C2 in one message.

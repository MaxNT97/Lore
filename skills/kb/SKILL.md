---
name: kb
description: Use the repo's lore knowledge base (.kb/) at the start of a ticket (load relevant facts, refresh stale ones only if needed) and at the end (propose 1-3 distilled facts to save). Only for repos that have .kb/lore.yaml.
argument-hint: "[start|end] [paths or domain]"
---

# lore:kb

Guard: if `.kb/lore.yaml` does not exist in the repo root, stop now and say nothing about the lore.

Run every command from the repo root with repo-relative paths. Repo agent config (CLAUDE.md, AGENTS.md, `.claude/rules`, `.agents/`) wins over any kb entry; if they conflict, follow the repo and mark the entry for update.

Entry format (`.kb/**/*.md`, except `INDEX.md` and `.lore/`):

```md
---
id: kebab-id
topic: test
summary: one line, with the domain's keywords
tickets: [PROJ-101]
verified_at: <short sha>
sources:
  - {path: jest.config.js, blob: <sha>}
deps: [jest@29.7.0]
---
- short fact bullets
```

Domains are mapped to path prefixes in `.kb/lore.yaml`:

```yaml
domains:
  - {name: checkout, paths: [src/checkout/, src/payment/]}
```

## Start of a ticket

1. Pick entries with the tool, not by reading everything:
   - paths known (from the ticket, a stack trace, or the branch's changes): `node .kb/.lore/bin/kb-pick.mjs <paths...>` or `--changed origin/<base>` (base from the ticket brief; without it, `--changed` falls back to `origin/HEAD`, which may be stale)
   - only a domain known: `node .kb/.lore/bin/kb-pick.mjs --domain <name>`
   - nothing known yet: read `.kb/INDEX.md` (one line per entry) and choose by topic/summary.
   kb-pick also refreshes statuses and lists the convention entries.
2. If a touched domain has a `map-<domain>` entry (kb-pick lists it first), read it before anything else: it tells you which files play which role, so exploration only fills the gaps. Then read only the other picked entries you need now (at most ~5). Conventions: read the one the current gate needs (test, env, commit…), not all.
3. By status:
   - `fresh`: trust it. Don't re-verify.
   - `stale(n)` / `broken`, and the ticket needs it: run `git diff <verified_at>..HEAD -- <sources>` (for broken, `git log --oneline -n 5 -- <path>`), fix the facts that changed, drop sources that no longer matter, then `node .kb/.lore/bin/kb-stamp.mjs <id>` (add `--source <path>` / `--drop-source <path>` / `--dep <name>` as needed). If the diff doesn't touch the facts, just re-stamp.
   - `stale` / `broken`, and the ticket doesn't need it: leave it.
4. Tell the user in one or two lines in the chat language (`chat_language` in the brief or `.kb/lore.yaml`) which entries you are relying on, and anything an entry changes about the approach (e.g. a rejected option from a decision record).

## End of a ticket

Entries are read later by someone (or a model) with no context from this ticket. Write them that way: `summary` is the conclusion itself, not a title ("Jest needs Node ≥ 22.22", not "About jest"); each bullet is one fact plus its condition or evidence; no story of how it was found.

1. Propose at most 3 facts, each either `add` (new entry) or `update <id>`. Good facts are non-obvious, reusable and cost time to rediscover: env quirks, gotchas, which file owns a behavior and why, how to run or test something. Not: what grep finds in seconds, things in the diff, the ticket story, or anything already in CLAUDE.md/AGENTS.md/rules.
2. If the ticket went through a solution choice (lore:start gate 3), also propose one decision record. It doesn't count toward the 3 facts:

   ```md
   ---
   id: decision-<short-slug>
   topic: decision
   summary: <area>: chose <option> over <others> because <deciding criterion>
   tickets: [PROJ-xxx]
   sources:
     - {path: <files the chosen option changed or relies on>, blob: }
   ---
   - Problem: <root cause, one line>
   - Chosen: <option> — <why, the deciding criteria>
   - Rejected: <option> — <why>  (one line each)
   - Revisit if: <condition that would flip the choice>
   ```

   Store it in `.kb/domains/<domain>/`. When a later ticket loads a decision entry, mention it before proposing options, especially if an option was rejected before.
2b. **Playbooks — reusable techniques**: review what this ticket actually did to investigate and verify, and find the techniques a later ticket would reuse: reading and filtering the app's logs to trace a bug, measuring with a QoS or metrics module, verifying behavior through action tracking (e.g. `logAction`), driving the dev app for layout or DOM measurements, a profiling or crash-report flow, a script that reproduces data. Include techniques the code reading showed the repo relies on (logger, tracking, metrics modules) when this ticket touched them. Skip what an existing playbook already covers; propose an update instead when the one used proved incomplete.
   Present the candidates as a short report (document register): for each, what it lets a developer do, the evidence from this ticket (what was run or read), and the files it depends on. Then ask through `AskUserQuestion` (multiSelect) which to record, the most useful marked `(Recommended)`; the free-text field lets the user add a technique this ticket did not show, and for that one ask one precise question at a time about how it is done, never inventing steps. Write each approved one as `.kb/playbooks/pb-<slug>.md`, add its id to `playbooks:` in `.kb/lore.yaml`, and stamp it. It doesn't count toward the 3 facts. Format:

   ```md
   ---
   id: pb-<short-slug>
   topic: playbook
   summary: <what the technique achieves and when to use it, with its keywords>
   tickets: []
   verified_at:
   sources:
     - {path: <the module, script, config or doc the technique depends on>, blob: }
   deps: []
   ---
   - When to use: <situations, e.g. tracing a crash from a user's log>
   - How: <the steps, commands, where the data is, how to read it>
   - Caveats: <pitfalls, privacy limits, what not to do>
   ```
3. Present the fact, the decision, the map, the playbook and each lesson one per message, after saying how many there are. Each message first says in plain words what the entry captures and which later ticket it would help, then shows it: id, topic, summary, bullets, sources (repo files the fact depends on), deps, and the domain. Ask through `AskUserQuestion`: `Save (Recommended)`, `Edit` (the change in the free-text field), `Skip`; apply edits and ask again before the next entry.
4. **Domain map**: for each domain this ticket explored, propose creating `map-<domain>` if kb-pick reported "no map yet", or updating the lines that changed if the map is stale or the ticket found a key file it lacked. It doesn't count toward the 3 facts. Format:

   ```md
   ---
   id: map-<domain>
   topic: <domain>
   summary: <one line: the main flow, e.g. "input → model → render; selection in selection.ts">
   sources:
     - {path: <each key file listed below>, blob: }
   ---
   - <role>: <path> — <what it owns, one line>
   - Test: <test dir> — <how to run one file>
   ```

   At most ~10 key files: entry points, state/model, the main flow steps, the place bugs usually land, tests. Don't list every file (glob finds them); list what glob can't tell: the role. Reuse what the exploration subagent already found.
5. **Retro** (if `.kb/.work/<ticket>.md` has lines under `## Deviations`, or the token review found a clear waste pattern): propose at most 2 lessons. A security incident in `## Deviations` (a sensitive file opened or a secret exposed) is always raised: propose the lesson, and propose adding the file that caused it to `security.sensitive` (then `kb-secure.mjs apply`). Each lesson has three parts:
   - **What happened**: from the logged facts;
   - **Why it went wrong**: the cause of the mistake itself (what was skipped, assumed or misread), not a general "not careful enough";
   - **Check rule**: a concrete check to do next time, with its trigger ("caret bug in the editor → check the node's `selectable` before suspecting async code").
   Drop any lesson that can't be phrased as a concrete check. Then pick the scope:
   - **domain/code**: an entry `lesson-<slug>` with `topic: lesson` in `.kb/domains/<domain>/`, with the sources it depends on, so it goes stale when that code changes and kb-pick loads it for that domain;
   - **general** (how you work, any repo area): one line in `.kb/lessons.md` (`- <trigger> → <check> (<ticket>)`). Keep that file at most ~10 lines: when full, propose merging or dropping old lines instead of adding.
   If nothing was logged, say so in one line and skip the retro.
6. Only after approval:
   - write the file under `.kb/conventions/` (repo-wide) or `.kb/domains/<domain>/`;
   - if the domain is new or its paths don't cover the sources, add or extend it under `domains:` in `lore.yaml` (path prefixes, directory-level);
   - `node .kb/.lore/bin/kb-stamp.mjs <id> --ticket <TICKET>`. Sources must be committed in HEAD; if not, stamp after the commit or drop them.

If `.kb/.lore/bin/` is missing, tell the user to run `/clear` or reopen the session so the SessionStart hook installs it.

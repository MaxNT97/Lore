---
name: kb
description: Use the repo's kit knowledge base (.kb/) at the start of a ticket (load relevant facts, refresh stale ones only if needed) and at the end (propose 1-3 distilled facts to save). Only for repos that have .kb/kit.yaml.
argument-hint: "[start|end] [paths or domain]"
---

# kit:kb

Guard: if `.kb/kit.yaml` does not exist in the repo root, stop now and say nothing about the kit.

Run every command from the repo root with repo-relative paths. Repo agent config (CLAUDE.md, AGENTS.md, `.claude/rules`, `.agents/`) wins over any kb entry; if they conflict, follow the repo and mark the entry for update.

Entry format (`.kb/**/*.md`, except `INDEX.md` and `.kit/`):

```md
---
id: kebab-id
topic: test
summary: one line, with the domain's keywords
tickets: [ZPC-2062]
verified_at: <short sha>
sources:
  - {path: jest.config.js, blob: <sha>}
deps: [jest@29.7.0]
---
- short fact bullets
```

Domains are mapped to path prefixes in `.kb/kit.yaml`:

```yaml
domains:
  - {name: rtf-input, paths: [src/zcinput/, pc/rtf/]}
```

## Start of a ticket

1. Pick entries with the tool, not by reading everything:
   - paths known (from the ticket, a stack trace, or the branch's changes): `node .kb/.kit/bin/kb-pick.mjs <paths...>` or `--changed`
   - only a domain known: `node .kb/.kit/bin/kb-pick.mjs --domain <name>`
   - nothing known yet: read `.kb/INDEX.md` (one line per entry) and choose by topic/summary.
   kb-pick also refreshes statuses and lists the convention entries.
2. Read only the picked entries you need now (at most ~5). Conventions: read the one the current gate needs (test, env, commit…), not all.
3. By status:
   - `fresh`: trust it. Don't re-verify.
   - `stale(n)` / `broken`, and the ticket needs it: run `git diff <verified_at>..HEAD -- <sources>` (for broken, `git log --oneline -n 5 -- <path>`), fix the facts that changed, drop sources that no longer matter, then `node .kb/.kit/bin/kb-stamp.mjs <id>` (add `--source <path>` / `--drop-source <path>` / `--dep <name>` as needed). If the diff doesn't touch the facts, just re-stamp.
   - `stale` / `broken`, and the ticket doesn't need it: leave it.
4. Tell the user in one or two Vietnamese lines which entries you are relying on, and anything an entry changes about the approach (e.g. a rejected option from a decision record).

## End of a ticket

Entries are read later by someone (or a model) with no context from this ticket. Write them that way: `summary` is the conclusion itself, not a title ("Jest cần Node ≥ 22.22", not "Về jest"); each bullet is one fact plus its condition or evidence; no story of how it was found.

1. Propose at most 3 facts, each either `add` (new entry) or `update <id>`. Good facts are non-obvious, reusable and cost time to rediscover: env quirks, gotchas, which file owns a behavior and why, how to run or test something. Not: what grep finds in seconds, things in the diff, the ticket story, or anything already in CLAUDE.md/AGENTS.md/rules.
2. If the ticket went through a solution choice (kit:ticket gate 3), also propose one decision record. It doesn't count toward the 3 facts:

   ```md
   ---
   id: decision-<short-slug>
   topic: decision
   summary: <area>: chose <option> over <others> because <deciding criterion>
   tickets: [ZPC-xxxx]
   sources:
     - {path: <files the chosen option changed or relies on>, blob: }
   ---
   - Problem: <root cause, one line>
   - Chosen: <option> — <why, the deciding criteria>
   - Rejected: <option> — <why>  (one line each)
   - Revisit if: <condition that would flip the choice>
   ```

   Store it in `.kb/domains/<domain>/`. When a later ticket loads a decision entry, mention it before proposing options, especially if an option was rejected before.
3. For each fact and the decision, show: id, topic, summary, bullets, sources (repo files the fact depends on), deps, and the domain. Wait for the user's approval; apply their edits.
4. Only after approval:
   - write the file under `.kb/conventions/` (repo-wide) or `.kb/domains/<domain>/`;
   - if the domain is new or its paths don't cover the sources, add or extend it under `domains:` in `kit.yaml` (path prefixes, directory-level);
   - `node .kb/.kit/bin/kb-stamp.mjs <id> --ticket <TICKET>`. Sources must be committed in HEAD; if not, stamp after the commit or drop them.

If `.kb/.kit/bin/` is missing, tell the user to run `/clear` or reopen the session so the SessionStart hook installs it.

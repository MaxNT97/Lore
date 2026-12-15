---
name: kb
description: Use the repo's kit knowledge base (.kb/) at the start of a ticket (load relevant facts, refresh stale ones only if needed) and at the end (propose 1-3 distilled facts to save). Only for repos that have .kb/kit.yaml.
argument-hint: "[start|end] [topic or paths]"
---

# kit:kb

Guard: if `.kb/kit.yaml` does not exist in the repo root, stop now and say nothing about the kit.

Run every command from the repo root with repo-relative paths. Repo agent config (CLAUDE.md, AGENTS.md, `.claude/rules`, `.agents/`) wins over any kb entry; if they conflict, follow the repo and mark the entry for update.

Entry format (`.kb/**/*.md`, except `INDEX.md` and `.kit/`):

```md
---
id: kebab-id
topic: test
summary: one line
tickets: [ZPC-2062]
verified_at: <short sha>
sources:
  - {path: jest.config.js, blob: <sha>}
deps: [jest@29.7.0]
---
- short fact bullets
```

## Start of a ticket

1. `node .kb/.kit/bin/kb-check.mjs` (refreshes the status column), then read `.kb/INDEX.md`.
2. Pick entries whose topic, summary or source paths relate to the ticket. Read only those files.
3. By status:
   - `fresh`: trust it. Don't re-verify.
   - `stale(n)` / `broken`, and the ticket needs it: run `git diff <verified_at>..HEAD -- <sources>` (for broken, `git log --oneline -n 5 -- <path>` to see what happened), fix the facts that changed, drop sources that no longer matter, then `node .kb/.kit/bin/kb-stamp.mjs <id>` (add `--source <path>` / `--drop-source <path>` / `--dep <name>` as needed). If the diff is unrelated to the facts, just re-stamp.
   - `stale` / `broken`, and the ticket doesn't need it: leave it.
4. Tell the user in one or two Vietnamese lines which entries you are relying on.

## End of a ticket

1. Propose at most 3 facts, each either `add` (new entry) or `update <id>`. Good facts are non-obvious, reusable and cost time to rediscover: env quirks, gotchas, which file owns a behavior, how to run or test something. Not: things in the diff, the ticket story, or anything already in CLAUDE.md/AGENTS.md/rules.
2. For each, show: id, topic, summary, bullets, sources (repo files the fact depends on), deps. Wait for the user's approval; apply their edits.
3. Only after approval: write the file (`.kb/conventions/` for repo-wide conventions, `.kb/domains/<area>/` otherwise; add a new domain to `domains:` in `kit.yaml`), then `node .kb/.kit/bin/kb-stamp.mjs <id> --ticket <TICKET>`. Sources must be committed in HEAD; if not, stamp after the commit or drop them.

If `.kb/.kit/bin/` is missing, tell the user to run `/clear` or reopen the session so the SessionStart hook installs it.

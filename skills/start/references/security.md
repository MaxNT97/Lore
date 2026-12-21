# Data security

How lore protects secrets and personal data while it works. It applies to every lore command and every role (dev, reviewer, QC, subagents). The repo's own guardrails (`.aiignore`, secret scanning, harness rules) always come first; nothing here disables or replaces them.

## 1. Access control: which files the agent may open

- **Sensitive files** are the ones in `security.sensitive` in `.kb/lore.yaml`: the standard patterns plus the files the user chose at init or during a ticket. Lore writes them as Claude Code `ask` rules (`Read(...)` and `Edit(...)`) in the git-ignored `.claude/settings.local.json` through `kb-secure.mjs apply`, so Claude Code itself prompts before Read, Edit, Grep, Glob and recognized shell reads (`cat`, `head`, `sed`, redirects) touch them. The rules are best-effort for shell commands and are not a sandbox; the rules below still apply.
- **Never open a sensitive file on your own**, by any route: Read, Grep over its directory, `cat`, a script that loads it, a test that prints the environment. When a step really needs something from one, stop and ask through `AskUserQuestion`: say which file, what is needed from it and why. Options, recommended first: "Variable names only, no values (Recommended)" (e.g. `sed 's/=.*/=***/'`), "Read it all", "Do not read it; I will provide the values needed".
- **Prefer what does not need the secret**: the example or sample file, the code that reads the variable, the config schema, the variable's name in CI.
- **Searches stay narrow**: scope Grep and shell searches to source directories, never a bare recursive search from the repo root that would walk into sensitive files.

## 2. Detection during work: files the rules did not cover

The standard patterns miss files with unusual names. When you are about to open, or have just listed, a file that is not in `security.sensitive` but looks sensitive (name or directory suggests keys, tokens, certificates, credentials, signing or production config; the code loads it as environment or credentials; it is git-ignored local config), treat it as sensitive: don't open it, ask the user whether to read it (same options as above), and propose adding it to `security.sensitive`. If they agree, update `lore.yaml` and run `kb-secure.mjs apply` with the full list.

## 3. Data handling: what may appear in output and in files

- **Secrets never leave where they are.** Tokens, passwords, keys, cookies, signing material and URLs with embedded credentials are never printed in chat, and never written to `.kb` (facts, playbooks, lessons), the brief, reports, test fixtures, commits, MR descriptions or drafted messages. When one shows up anyway (in a log, a diff, command output, a remote URL), write it as `***` and tell the user where it was.
- **User data is personal data.** Logs, crash dumps, screenshots, attachments and database files from users or QC are handled as personal data: quote only the lines the investigation needs, mask phone numbers, user ids, names, message content and IPs, and never store them verbatim in `.kb` or a playbook. A playbook describes how to read a log, never the log itself.
- **Nothing goes out.** Ticket content, logs, code and config are not sent to external services; web fetches are only for public pages. Use only the access methods the user approved for each source.
- **Tests and fixtures** use fake values (`example.com`, `test-token`), never a real secret copied from a sensitive file.

## 4. Incident: a secret or personal data was exposed

If a secret was read, printed or written somewhere it should not be (including by a command whose output you did not expect):

1. Stop the current step. Do not repeat the value, even to explain.
2. Tell the user at once, as a short report: what was exposed (the kind, not the value), where it now appears (this conversation, a file, a commit, a pushed branch), and how it happened.
3. Recommend the response, through `AskUserQuestion`: rotating the secret is the standard response once it has appeared anywhere outside its file (recommended whenever it reached a commit, a push, a log shared with others, or this conversation); remove it from files lore wrote; if it reached a commit, propose how to remove it before any push and never push until the user decides.
4. Record it under `## Deviations` in the brief as a security incident, so the retro can propose a lesson or a new sensitive file.

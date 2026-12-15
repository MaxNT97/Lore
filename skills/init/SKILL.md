---
name: init
description: Set up the kit knowledge base (.kb/) for the current repo by learning its conventions from evidence. Run once per repo, or again to refresh conventions.
disable-model-invocation: true
---

# kit:init

Run at the root of the target repo (the session's project dir). Talk to the user in Vietnamese, briefly.

Hard rules:
- Never create, edit, move or copy the repo's own agent config (CLAUDE.md, AGENTS.md, `.agents/`, `.claude/rules`, `.claude/skills`, `.claude/settings.json`, `.cursor*`, `.codex`). Read only. Repo rules win over anything in `.kb/`.
- Never touch `.gitignore` or commit anything. Kit files stay untracked.
- Every convention needs evidence (file path, command output or commit sample). No evidence → write `chưa rõ`. Never invent a rule.
- Run all commands from inside the repo with repo-relative paths. Some repos have guardrail hooks that block paths outside the repo; if a command is blocked, do not work around it: note it and tell the user at the end.

## 1. Preflight

```bash
git rev-parse --show-toplevel --git-dir --git-common-dir
ls -la .kb 2>/dev/null; cat .kb/kit.yaml 2>/dev/null
```

- If `--git-dir` differs from `--git-common-dir`, this is a linked worktree. The main checkout is the parent of the common dir. If the main checkout has `.kb/`, create the link `ln -s <main>/.kb .kb`, ensure the exclude entry (step 5), tell the user, and stop. If the main checkout has no `.kb/`, ask the user whether to init there first or init here.
- If `.kb/kit.yaml` exists, this is a re-init: keep existing entries and `domains`, and only add or update convention entries after showing the user the diff.

## 2. Respect: existing agent config

Check, read-only: `CLAUDE.md`, `AGENTS.md`, `.claude/settings.json`, `.claude/rules/`, `.claude/skills/`, `.claude/agents/`, `.claude/hooks/`, `.agents/` (ZHarness: `harness.yaml`, guardrails), `.cursor/`, `.cursorrules`, `.codex/`, `.github/copilot-instructions.md`, `.aiignore`.
Record each that exists under `respect:` with a one-line note on what it governs (e.g. "guardrail hooks block paths outside repo"). Skim CLAUDE.md/AGENTS.md/rules so kit conventions don't contradict them; where they state a convention, cite them as the source instead of restating it.

## 3. Gather evidence

Read only what exists; skip silently what doesn't.

- Commit: `.git/hooks/commit-msg`, `.githooks/`, `.husky/`, `core.hooksPath` (`git config core.hooksPath`), commitlint config (`commitlint.config.*`, `.commitlintrc*`, `package.json` → `commitlint`), `git log --no-merges -n 50 --format=%s`, `git log --merges -n 10 --format=%s`.
- Branches: `git branch -r --format='%(refname:short)' | head -100`, the default branch (`git symbolic-ref refs/remotes/origin/HEAD`). Infer name patterns (e.g. `feature/ZPC-1234-...`) only if most branches follow them.
- Code style: `.editorconfig`, `.prettierrc*`, `eslint.config.*`/`.eslintrc*`, `stylelint.config.*`, `tsconfig.json` (strict, paths), `.gitattributes`.
- Runtime/env: `package.json` (`engines`, `scripts`, `packageManager`), `.nvmrc`, `.node-version`, `.tool-versions`, `.npmrc`, lockfile type, CI files (`.gitlab-ci.yml`, `.github/workflows/`, `appveyor.yml`) for the Node version and commands CI uses.
- Test: `jest.config.*`, `vitest.config.*`, `karma*`, `playwright.config.*`, test dirs, `scripts.test*`. Do not run the suite during init. Record the exact commands (one file, the whole suite, typecheck, lint) so later tickets can pass them to `kb-run.mjs` without rediscovering them.
- Profile: repo name, remote URL host/path (`git remote get-url origin`), main languages (by top-level dirs and config), monorepo/submodules (`.gitmodules`).

## 4. Write .kb/

```bash
mkdir -p .kb/conventions .kb/domains .kb/architecture
```

### .kb/kit.yaml

```yaml
kit_version: 0.1.0
profile:
  repo: <name>
  remote: <host/path>
  default_branch: <branch>
  languages: [..]
  inited_at: <short HEAD sha>
respect:
  - {path: CLAUDE.md, note: ..}
  - {path: .agents/, note: "ZHarness; guardrails block paths outside repo"}
runtime:
  node: <version or "chưa rõ"> # evidence: .nvmrc / engines / CI
  package_manager: <npm|yarn|pnpm|chưa rõ>
conventions:
  commit: conventions/commit.md
  code: conventions/code.md
  test: conventions/test.md
  env: conventions/env.md
addons: []
people: []   # {name, role, address, self}, asked by kit:ticket at start
ticket_sources: {}   # host: method, learned by kit:ticket (mcp:<server> | gh | glab | browser | webfetch)
domains: []   # filled per ticket: - {name: rtf-input, paths: [src/zcinput/]}
```

Leave `domains` empty unless the user confirms a mapping. You may propose 3–8 domains from the top-level source layout (name → path prefixes) in the report; add them only after the user says yes.

### .kb/conventions/{commit,code,test,env}.md

One entry per file, same format as every kb entry:

```md
---
id: conv-commit
topic: commit
summary: <one line>
tickets: []
verified_at:
sources:
  - {path: <file the facts came from>, blob: }
deps: []
---
- <fact> (evidence: <path or sample>)
- <unknown thing>: chưa rõ
```

- `sources` = the repo files the facts depend on (configs, hooks, package.json). Commit-log samples are not sources; say "from last 50 commits" in the bullet.
- `deps` = npm packages whose version matters (e.g. `jest`), name only; stamping fills the version.
- Keep each file short: bullets, no prose.

## 5. Exclude and enable

```bash
grep -qxF '/.kb' "$(git rev-parse --git-common-dir)/info/exclude" || echo '/.kb' >> "$(git rev-parse --git-common-dir)/info/exclude"
git check-ignore -q .claude/settings.local.json || echo '/.claude/settings.local.json' >> "$(git rev-parse --git-common-dir)/info/exclude"
```

Check `.claude/settings.local.json` has `"enabledPlugins": {"kit@agent-kit": true}`. If missing, merge that key in (keep every other key). Never write it to `.claude/settings.json`.

## 6. Install the tools into .kb/.kit and stamp

```bash
node "${CLAUDE_PLUGIN_ROOT}/tools/session-start.mjs" --sync
```

If that is blocked (guardrail) or fails, tell the user: "Chạy /clear (hoặc mở lại session), hook SessionStart sẽ chép tools vào .kb/.kit", then finish the steps below with git directly: fill each `blob` from `git rev-parse HEAD:<path>`, `verified_at` from `git rev-parse --short=12 HEAD`, and write `.kb/INDEX.md` by hand in the format below.

Otherwise stamp each entry and build the index:

```bash
node .kb/.kit/bin/kb-stamp.mjs conv-commit
node .kb/.kit/bin/kb-check.mjs
```

INDEX.md format (kb-check rewrites it):

```
id | topic | summary | status
--- | --- | --- | ---
[conv-commit](conventions/commit.md) | commit | ... | fresh
```

## 7. Report

First sentence: done or not, and what needs the user (blocked steps, `/clear` to install tools). Then a table, convention | what was found (with evidence) | chưa rõ. Then the `respect` list in one line, proposed domains if any (ask), a question asking which modules the user considers good design exemplars (never guess them; for each one named, read it and propose an `arch-<name>` entry in the `kit:design` format, written only after the user approves), and the next step: `/kit:ticket <ticket>`.

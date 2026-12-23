---
name: init
description: Set up the lore knowledge base (.kb/) for the current repo by learning its conventions from evidence. Run only when the user explicitly asks for it (/lore:init or /lore:init), once per repo or again to refresh conventions.
---

# lore:init

Run at the root of the target repo (the session's project dir). Talk to the user briefly, in the chat language in `.kb/lore.yaml` (`chat_language`); before it is set, in the default AI language (step 1b).
If the session context has no lore style (repos not inited yet, or outside a repo), read `${CLAUDE_PLUGIN_ROOT}/style.md` before your first message and follow it in every message.

Hard rules:
- Never create, edit, move or copy the repo's own agent config (CLAUDE.md, AGENTS.md, `.agents/`, `.claude/rules`, `.claude/skills`, `.claude/settings.json`, `.cursor*`, `.codex`). Read only. Repo rules win over anything in `.kb/`.
- Never touch `.gitignore` or commit anything. Lore files stay untracked.
- Every convention needs evidence (file path, command output or commit sample). No evidence → write `unknown`. Never invent a rule.
- Run all commands from inside the repo with repo-relative paths. Some repos have guardrail hooks that block paths outside the repo; if a command is blocked, do not work around it: note it and tell the user at the end.

## 1. Preflight

```bash
git rev-parse --show-toplevel --git-dir --git-common-dir
ls -la .kb 2>/dev/null; cat .kb/lore.yaml 2>/dev/null
```

- If `--git-dir` differs from `--git-common-dir`, this is a linked worktree. The main checkout is the parent of the common dir. If the main checkout has `.kb/`, create the link `ln -s <main>/.kb .kb`, ensure the exclude entry (step 5), tell the user, and stop. If the main checkout has no `.kb/`, ask the user whether to init there first or init here.
- If `.kb/lore.yaml` has `bootstrap: <brief>`, this init is step C3 of `lore:new`: run it as a first init (this takes precedence over the re-init rule below), reading the brief's `## Decisions`. Keep `chat_language` and `chat_language_default`; take conventions from the files the flow created (they are the evidence); record a `CLAUDE.md` written by that flow as `{class: learn, decision: follow}` without asking, and ask about any other AI resource as usual; still ask the default models (step 1c) and sensitive files (step 2c). Its report leaves out the domains proposal, the exemplar question and the next-step line: `lore:new` continues with its own steps. Leave `bootstrap:` in place: `lore:new` removes it when it finishes.
- If `.kb/lore.yaml` exists, this is a re-init: keep existing entries and `domains`, and only add or update convention entries after showing the user the diff. Step 2 only asks about AI resources that are new or changed.
- If the repository has no commits and no source files, there are no conventions to learn yet: say so in one line and suggest `/lore:new` to define and build the repository first; continue only if the user insists.
- If `.kb/` exists without `lore.yaml` (after `/lore:reset`, or a lost config), keep every entry, brief and log that is there; don't rewrite them. Rebuild `domains:` from the folder names under `.kb/domains/` and the common path prefixes of each folder's entry sources, and show it to the user to confirm with the other step 7 questions. Everything else in `lore.yaml` is asked again as on a first init. `.kb/.backup/` is never read or changed.

## 1b. Chat language — CHECKPOINT

The chat language is not fixed: it follows the AI's default language, confirmed by the user per repo. Run `node "${CLAUDE_PLUGIN_ROOT}/tools/kb-lang.mjs"`. Its `default` line gives the default AI language: the Claude Code `language` setting if one is set; otherwise take it from the language the user's CLAUDE.md or memory asks for, else from the language of the user's messages.

Unless `chat_language` is already set (re-init), ask in that default language, through `AskUserQuestion`, whether lore uses it in this repo: `Use <default language> (Recommended)` and the other likely languages (e.g. English or Vietnamese), free text for any other. Write the question and options themselves in the default language. Save the answer as `chat_language:` and the default language at that moment as `chat_language_default:` in `lore.yaml` (step 4), and use the chosen language for every later message of init. Documents follow the same language unless the user says otherwise.

## 1c. Default models — CHECKPOINT

Unless `models:` is already set in `.kb/lore.yaml` (re-init), propose the repo's default model for each role: the default table in the Models section of `lore:start`, one row per key, with what the role does, whether it runs in the main session (the user switches with `/model`) or a subagent (lore passes it), the proposed model and the reason in a few words (e.g. review at least as strong as the author, so findings the author missed are caught; QC writes cases from expected behavior, so a cheaper model is enough). Adjust the proposal to what the repo shows when it matters, and say why (e.g. a large monorepo with subtle async flows: `explore` sonnet). Ask through `AskUserQuestion`: `Use this configuration (Recommended)` or `Edit` (the change in the free-text field). Apply each change and show the table again until the user confirms; then record it as `models:` (step 4). Each ticket shows these values again at its classification step, where the user can change them for that ticket or save a new default.

## 2. AI resources: read, classify, let the user decide

Every rule, harness, skill and hook aimed at AI agents in this repo either helps the lore or adds noise. Find all of them, understand what each does, and let the user decide which ones the lore follows.

**Find them.** Run `node "${CLAUDE_PLUGIN_ROOT}/tools/kb-ai.mjs" --scan` (lists every known AI path with tracked/local and whether Claude Code loads it on its own). If that is blocked, check the same paths by hand: `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `AGENTS.local.md`, `GEMINI.md`, nested `CLAUDE.md`/`AGENTS.md`, `.claude/` (settings, rules, skills, agents, commands, hooks), `.mcp.json`, `.agents/`, `.cursor/`, `.cursorrules`, `.codex/`, `.github/copilot-instructions.md`, `.github/instructions/`, `.windsurf/`, `.windsurfrules`, `.clinerules`, `.roo/`, `.continue/`, `.gemini/`, `.aiignore`. Also follow `@imports` inside CLAUDE.md/AGENTS.md.

**Read them.** Read each rule, instruction file and skill description, and what each hook command runs. For a harness, read its own README and config, not its generated or runtime internals, and follow what the repo says about how to treat it.

**Classify each one**, rule by rule when a file mixes several:

| Class | Meaning | Default |
|---|---|---|
| `safety` | Guardrails, secret scanning, git safety, protected boundaries | Followed. Never offered for ignoring; if the user wants one off, they change it themselves |
| `learn` | States a real convention of the repo (commit format, logging, test commands, code style, structure) | Map into `.kb` conventions with that file as a source, so it goes stale when the rule changes |
| `conflict` | Contradicts the lore or the user's own preferences (communication style, address forms, how many questions to ask, workflow mandates, scope limits) | Ask |
| `noise` | Unrelated to ticket work (other tools' config, skills for other tasks, local debug files) | Propose ignoring; ask |

**Ask in one message.** Lead with one sentence on what the repo has and how many items need a decision. Then a table: `resource | what it does | auto-loaded? | shared with the repo or this machine only | recommendation`. For each `conflict`, quote the conflicting line and say plainly what it would change in how the lore works with the user (e.g. "this rule allows only one question at a time, while lore:start needs to ask every open question of a step"), and offer: follow, follow partly (say which part to drop), or ignore. For `noise`, offer ignore or follow. List `safety` items in one line, as followed. A local file that looks personal (e.g. a personal style rule) is worth asking about as a possible `learn` source, not dismissing as noise.

Be honest about limits: files Claude Code loads on its own (CLAUDE.md, `.claude/rules/`, skills, hooks) still load; the lore can only tell Claude, each session, which parts the user chose to override.

**Record the answers** in `lore.yaml` under `ai_resources:` (step 4), one item per path on one line, with the user's decision and, for `partial`, what is dropped. After step 6 installs the tools, run `node .kb/.lore/bin/kb-ai.mjs --stamp` to save a fingerprint of each, so `lore:start` can tell later when one changes. Re-init only asks about paths not recorded yet, or whose content changed in a way that changes the classification.

## 2c. Sensitive files — CHECKPOINT

Decide with the user which files the agent must ask before opening (rules in `skills/start/references/security.md`). Run `node "${CLAUDE_PLUGIN_ROOT}/tools/kb-secure.mjs" scan`. It looks only at names and paths, never at content: `standard` rows match the standard patterns (`.env*`, `.npmrc`, keys, certificates, credentials), `candidate` rows are files with unusual names that may hold secrets (config files named after tokens or credentials, production or local config, git-ignored local config, key or certificate directories). Never open any of them to check; never grep their content.

Present the result as a short report: the standard patterns that will always apply, then each file found with why it was flagged. Then ask through `AskUserQuestion` (multiSelect) which files and patterns to protect: the standard patterns as one option `(Recommended)`, each standard file and each candidate as its own option, recommended where the reason is strong; the free-text field lets the user add paths or patterns the scan could not see. A file read by an existing repo guardrail (`.aiignore`, a secret-scan config) is listed as already covered. Record the answer as `security.sensitive` (step 4); step 5 turns it into Claude Code ask rules. Re-init only asks about files not decided yet.

## 3. Gather evidence

Read only what exists; skip silently what doesn't.

- Commit: `.git/hooks/commit-msg`, `.githooks/`, `.husky/`, `core.hooksPath` (`git config core.hooksPath`), commitlint config (`commitlint.config.*`, `.commitlintrc*`, `package.json` → `commitlint`), `git log --no-merges -n 50 --format=%s`, `git log --merges -n 10 --format=%s`.
- Code style: `.editorconfig`, `.prettierrc*`, `eslint.config.*`/`.eslintrc*`, `stylelint.config.*`, `tsconfig.json` (strict, paths), `.gitattributes`.
- Runtime/env: `package.json` (`engines`, `scripts`, `packageManager`), `.nvmrc`, `.node-version`, `.tool-versions`, lockfile type (for `.npmrc` and `.yarnrc.yml`, note only that they exist; never read them, they often hold registry tokens), CI files (`.gitlab-ci.yml`, `.github/workflows/`, `appveyor.yml`) for the Node version and commands CI uses. Then compare with this machine: `node -v` in the session's shell. If it doesn't satisfy the required version, look for an installed one (`~/.nvm/versions/node/`, `fnm list`, `volta list`, `n ls`) and record the exact command that makes the matching version first in PATH for one shell call, e.g. `export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"`. Prefer the absolute bin path over `nvm use`, since each shell call starts fresh. If no matching version is installed, record "not installed" and tell the user in the report.
- Test: `jest.config.*`, `vitest.config.*`, `karma*`, `playwright.config.*`, test dirs, `scripts.test*`. Do not run the suite during init. Record the exact commands (one file, the whole suite, typecheck, lint) so later tickets can pass them to `kb-run.mjs` without rediscovering them.
- Profile: repo name, remote URL host/path (`git remote get-url origin`), main languages (by top-level dirs and config), monorepo/submodules (`.gitmodules`).
- Address: if the user's CLAUDE.md or memory states how Claude addresses the user, record it under `address:`; don't ask during init.

## 4. Write .kb/

```bash
mkdir -p .kb/conventions .kb/domains .kb/architecture .kb/playbooks
```

### .kb/lore.yaml

```yaml
lore_version: <"version" in ${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json>
profile:
  repo: <name>
  remote: <host/path>
  languages: [..]
  inited_at: <short HEAD sha>
ai_resources:   # decision: follow | learn | partial | ignore
  - {path: .claude/rules/always/baseline-git-safety.md, class: safety, decision: follow}
  - {path: .claude/rules/always/baseline-communication.md, class: conflict, decision: partial, note: "drop: no address forms, one question only; keep: no fabricated facts"}
  - {path: .codex/, class: noise, decision: ignore}
runtime:
  node: <version or "unknown"> # evidence: .nvmrc / engines / CI; a repo on another runtime adds its own key instead (python: 3.12, evidence: .python-version)
  switch: <command that puts the matching node first in PATH, or "" if the default already matches, or "not installed">
  package_manager: <npm|yarn|pnpm|unknown>
conventions:
  commit: conventions/commit.md
  code: conventions/code.md
  test: conventions/test.md
  env: conventions/env.md
playbooks: []   # ids of .kb/playbooks entries, proposed at the end of tickets and approved by the user
security:
  sensitive: [".env", ".env.*", ".npmrc", "*.pem", "*.key"]   # patterns and paths the agent asks before opening (step 2c); paths relative to the repo root
chat_language: <answer of step 1b, e.g. vietnamese | english>
models:   # step 1c, confirmed by the user; keys and roles in the Models section of lore:start
  phase_a: opus
  phase_b: {S: sonnet, M: sonnet, L: opus}
  explore: haiku
  explore_complex: sonnet
  plan_review: opus
  review: opus
  qc: sonnet
  handoff: sonnet
chat_language_default: <the default AI language when the user chose, e.g. vietnamese>
address: {}   # {user, self}: how Claude addresses the user; copied from CLAUDE.md/memory if present, else asked once by lore:start
people: []   # {name, role, address, self}, asked by lore:start only when the user wants a message drafted to that person
branching: {}   # {prefix: ...}, saved by lore:start only when the user chooses to use it for the whole repo
ticket_sources: {}   # host: method, learned by lore:start (mcp:<server> | gh | glab | browser | webfetch)
domains: []   # filled per ticket: - {name: checkout, paths: [src/checkout/]}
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
- <unknown thing>: unknown
```

- `sources` = the repo files the facts depend on (configs, hooks, package.json). Commit-log samples are not sources; say "from last 50 commits" in the bullet.
- `deps` = npm packages whose version matters (e.g. `jest`), name only; stamping fills the version.
- Keep each file short: bullets, no prose.

## 5. Exclude and enable

```bash
grep -qxF '/.kb' "$(git rev-parse --git-common-dir)/info/exclude" || echo '/.kb' >> "$(git rev-parse --git-common-dir)/info/exclude"
git check-ignore -q .claude/settings.local.json || echo '/.claude/settings.local.json' >> "$(git rev-parse --git-common-dir)/info/exclude"
```

Check `.claude/settings.local.json` has `"enabledPlugins": {"lore@lore": true}`. If missing, merge that key in (keep every other key). Never write it to `.claude/settings.json`.

If `.claude/settings.local.json` is not yet under `ai_resources`, or lore just created it, record it there as `{path: .claude/settings.local.json, class: safety, decision: follow, note: "plugin enablement and lore's ask rules"}`, so the next ticket does not raise a file lore wrote itself as a new AI resource; step 6 stamps it with the other decisions, and `kb-secure` re-stamps it whenever it rewrites the file. Never record or change it this way when the repo's own settings deny reading it: then it stays as the user decided in step 2.

Then write the sensitive-file rules: `node "${CLAUDE_PLUGIN_ROOT}/tools/kb-secure.mjs" apply <every entry of security.sensitive>`. It adds `Read(...)` and `Edit(...)` ask rules to `permissions.ask` in `.claude/settings.local.json`, keeps every other rule, and replaces only the rules lore wrote before. Claude Code reads them from the next session.

## 6. Install the tools into .kb/.lore and stamp

```bash
node "${CLAUDE_PLUGIN_ROOT}/tools/session-start.mjs" --sync
```

If that is blocked (guardrail) or fails, tell the user: "Run /clear (or reopen the session); the SessionStart hook will copy the tools into .kb/.lore", then finish the steps below with git directly: fill each `blob` from `git rev-parse HEAD:<path>`, `verified_at` from `git rev-parse --short=12 HEAD`, and write `.kb/INDEX.md` by hand in the format below.

Otherwise stamp each entry and build the index:

```bash
node .kb/.lore/bin/kb-stamp.mjs conv-commit
node .kb/.lore/bin/kb-check.mjs
```

INDEX.md format (kb-check rewrites it):

```
id | topic | summary | status
--- | --- | --- | ---
[conv-commit](conventions/commit.md) | commit | ... | fresh
```

## 7. Report

First sentence: done or not, and what needs the user (blocked steps, `/clear` to install tools). Then a table, convention | what was found (with evidence) | unknown. Then the `ai_resources` decisions in one line, the protected sensitive files in one line, the default models in one line (or the open AI-resource question, if not answered yet), proposed domains if any (ask), a question asking which modules the user considers good design exemplars (never guess them; for each one named, read it and propose an `arch-<name>` entry in the `lore:design` format, written only after the user approves), and the next step: `/lore:start <ticket>`.

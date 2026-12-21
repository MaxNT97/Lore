---
name: ls
description: List every repo where the lore is enabled, with each repo's lore configuration and state (init, knowledge, domains, open tickets, AI resource decisions, chat language, models, sensitive files, branch prefix); with a repo name, show that repo's configuration in detail. Use when the user asks which repos use the lore or how a repo is configured.
argument-hint: "[repo name | path]"
---

# lore:ls

If the session context has no lore style (repos not inited yet, or outside a repo), read `${CLAUDE_PLUGIN_ROOT}/style.md` before your first message and follow it in every message.

The lore's SessionStart hook records every repo where the plugin is enabled into a registry (`~/.claude/lore/registry.json`), refreshed each time a session opens there, and copies it into `.kb/.lore/repos.json` of inited repos. Other repos' data is as of their last session; the current repo is read live.

Run `node .kb/.lore/bin/kb-ls.mjs [repo]`. If this repo isn't inited (no `.kb/.lore/bin`), run `node "${CLAUDE_PLUGIN_ROOT}/tools/kb-ls.mjs" [repo]`; if a guardrail blocks that, say the list shows up once this repo is inited, or from a session in another lore repo.

## No argument: all repos

First sentence: how many repos use the lore, and the one thing that needs attention if any (a repo with stale knowledge, new or changed AI resources, an unfinished ticket, configuration not set yet, or a folder that no longer exists). Then a table, most recently used first:

`repo | lore | knowledge | domains | open tickets | AI resources | language | models | sensitive files | last seen`

- lore: the version, or "not initialized";
- knowledge: entries and how many are not fresh;
- AI resource: counts per decision, plus new or changed ones still to review;
- language, models, sensitive files: the value, or "not set" when the next `lore:start` will ask for it.

Mark the current repo. Say a repo's data is from its last session when it is more than a few days old.

## With a repo: its configuration

Show, in short sections: path and remote, lore version and init time, runtime, chat language, default models per role, sensitive-file patterns and how many ask rules are applied, confirmed report templates, domains (name, paths, entry count), branch prefix, people count and ticket sources, AI resource decisions with every `ignore`/`partial` and its note, open tickets with phase and branch. End with the next useful command for that repo if something needs attention (`/lore:init` to review new AI resources, `/lore:learn` or `/lore:prune` for stale knowledge, `/lore:start <id>` to resume).

This command only reads. It changes no repo, registry entry or setting. A repo whose folder is gone stays listed and marked; say so, without removing it.

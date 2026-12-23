# Lore privacy policy

Last updated: 2026-12-23

Lore is a Claude Code plugin that runs entirely on the developer's own machine. This policy describes what it reads, what it stores, and what it never does.

## Summary

- Lore has no server, no account and no telemetry. It sends no data anywhere.
- Everything Lore writes stays on the developer's machine, in the repository's `.kb/` folder (excluded from git) and in `~/.claude/lore/`.
- Lore never stores prompts, replies, commands, file names or file contents taken from Claude Code conversations.

## What Lore reads

| Source | Purpose |
|---|---|
| The repository's code, git history and AI configuration (CLAUDE.md, AGENTS.md, `.claude/`) | building the knowledge base and following the repository's rules |
| A ticket link the developer gives | understanding the ticket, through the developer's own tools (tracker connector, `gh`/`glab`, or the developer's browser) |
| Claude Code transcripts of the current project, read locally by the `Stop` and `UserPromptSubmit` hooks | counting tokens per model call and measuring context size |
| Files the developer marks as sensitive | never, unless the developer approves opening a specific file; secret values are never printed or stored |

## What Lore stores, and where

| Data | Location | Retention |
|---|---|---|
| Knowledge entries (facts, decisions, lessons, maps, playbooks), each approved by the developer | `.kb/` in the repository | until the developer removes them (`/lore:prune`, `/lore:reset`) |
| Ticket briefs, specs, review and QC notes written during the workflow | `.kb/.work/` | until the developer removes them (`/lore:restart`, `/lore:reset`) |
| Token usage summaries: time, git branch, model, role (main session or subagent type), token counts, tool names, result sizes, and an opaque hash per file read | `.kb/.lore/usage/` | until the developer removes them (`/lore:reset`) |
| Test and lint logs from `kb-run` | `.kb/.lore/runs/` | deleted automatically after 14 days |
| A registry of repositories where the plugin ran: path, remote URL with credentials stripped, Lore configuration summary | `~/.claude/lore/registry.json` and `.kb/.lore/repos.json` | until the developer deletes the file |

Token summaries contain no conversation content. They exist so that `/lore:stats` can show where tokens went.

## What Lore changes outside `.kb/`

Only during `/lore:init`, and only after the developer approves each change: an entry in `.git/info/exclude` so that `.kb/` is not committed, and `.claude/settings.local.json` (git-ignored) to enable the plugin locally and to add "ask before reading" rules for sensitive files. Lore never commits, pushes or opens a merge request without the developer's explicit instruction.

## Sharing

Lore shares no data with Anthropic, the author or any third party. Content the developer's own Claude Code session processes is governed by the developer's agreement with Anthropic, not by Lore.

## Children

Lore is a developer tool and is not intended for people under 18.

## Contact

Questions about this policy: open an issue at https://github.com/MaxNT97/Lore/issues.

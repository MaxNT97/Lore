---
name: add
description: Save something worth remembering about this repo into the lore knowledge base right away, mid-ticket or anytime, tied to the source files so it goes stale when the code changes. Use when the user says to remember a fact, gotcha, decision or lesson about the code.
argument-hint: "<what to remember>"
---

# lore:add

Guard: if `.kb/lore.yaml` does not exist, reply "This repo is not initialized for lore; run /lore:init" and stop.

The entry will be read later by someone, or a model, with no context from today. It must make sense on its own.

## 1. Decide where it belongs

- **Repo knowledge** (how the code, build, tests or env behave): a `.kb` entry. Continue below.
- **How the user wants Claude to work** (tone, process, preferences): not `.kb`. Say it belongs in the user's memory or CLAUDE.md, and ask before writing it there.
- **Already known**: if `kb-pick.mjs` on the related paths, or `.kb/INDEX.md`, shows an entry that covers it, propose updating that entry instead of adding one.
- **Obvious or temporary** (grep finds it in seconds, or it only matters for this ticket): say so and suggest not saving; the user decides.

## 2. Ground it

Find the files the fact depends on and check the claim against them. If the code says otherwise, show the user the evidence before writing anything. If it can't be verified, the bullet says so ("not verified").

## 3. Propose

Pick the form from `lore:kb` (end of ticket): a fact, a `decision-*`, a `lesson-*` (what happened, why it went wrong, the concrete check next time), or a line in a `map-<domain>`. Show: id, topic, summary (the conclusion itself), bullets, sources, deps, domain. Wait for approval and apply the user's edits.

## 4. Write

Only after approval: write the file in `.kb/conventions/` or `.kb/domains/<domain>/` (add or extend `domains:` in `lore.yaml` if needed), then `node .kb/.lore/bin/kb-stamp.mjs <id>` (add `--ticket <id>` if a ticket is open). Sources must be committed; if not, say the entry will be stamped after the commit. One line back: what was saved and where.

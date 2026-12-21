---
name: learn
description: Proactively learn or refresh one domain or area of code in a lore repo - build or update its domain map, re-verify stale knowledge, and propose new facts - so later tickets there start fast. Use when the user wants Claude to study an area before working in it, or to renew what the lore knows about it.
argument-hint: "<domain name | path...>"
---

# lore:learn

Guard: if `.kb/lore.yaml` does not exist, reply "This repo is not initialized for lore; run /lore:init" and stop.

The goal is a short, correct picture of the area that the next ticket can load in seconds, not a dump of the code.

## 1. Pin down the area

- A domain name from `domains:` in `lore.yaml`: use its paths.
- A path: use the domain that covers it. If none does, propose a new domain (name and path prefixes, directory level) and ask; nothing is added to `lore.yaml` until the user says yes.
- Tell the user in one line: the area, its paths, how many files, and what the lore already has on it (`node .kb/.lore/bin/kb-pick.mjs --domain <name>` or `<paths>`).

## 2. Renew what exists

For every entry of the area that is `stale` or `broken`: read `git diff <verified_at>..HEAD -- <sources>` (for broken, `git log --oneline -n 5 -- <path>`), and decide per entry: still true (re-stamp only), update the facts, or drop. If everything is fresh and a map exists, say so and ask whether to re-read the code anyway.

## 3. Read the code

Use an Explore subagent (`model` = `models.explore` in `.kb/lore.yaml`, default haiku; `models.explore_complex`, default sonnet, if the flow is complex), giving it the existing map if any, to confirm or correct it. Ask it to return roles with file paths, not file contents:

- entry points, and who calls into the area;
- state and data model;
- the main flow, step by step, with the file of each step;
- config flags, remote configs and external dependencies that change behavior;
- where bugs usually land (complex or recently churned files: `git log --since=6.months --format= --name-only -- <paths> | sort | uniq -c | sort -rn | head`);
- tests: where they are and how to run one file.

## 4. Propose

One message:

- first sentence: what the area does and its main flow, in one line;
- the `map-<domain>` to create or update (format from `lore:kb` end of ticket, at most ~10 key files with their roles);
- at most 5 facts worth keeping: non-obvious, costly to rediscover, verified in the code (format and rules from `lore:kb`); say which existing entries they update;
- the renew results: re-stamped, updated, dropped;
- if the area looks like a good design exemplar, ask whether to save an `arch-<name>` entry (`lore:design`).

## 5. Write

Only after approval: write the entries in `.kb/domains/<domain>/`, add or extend the domain in `lore.yaml` (keep every other key), then `node .kb/.lore/bin/kb-stamp.mjs <id>` for each written or renewed entry. One line back: what was saved.

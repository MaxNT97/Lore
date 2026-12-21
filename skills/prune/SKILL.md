---
name: prune
description: Optimize a lore repo's knowledge base - merge domains that belong together, merge duplicate entries, fix or drop broken and long-stale ones, prune unused entries and over-long lessons - based on measured signals, with the user approving every change. Use when the user asks to clean up, reorganize or optimize the lore's memory.
argument-hint: "[--stale-days N]"
---

# lore:prune

Guard: if `.kb/lore.yaml` does not exist, reply "This repo is not initialized for lore; run /lore:init" and stop.

A smaller, better-grouped knowledge base makes `kb-pick` choose better and every ticket load fewer tokens. Every change here is a proposal; nothing moves without the user's approval.

The SessionStart message, `lore:status` and `lore:ls` suggest this command when the knowledge base has more than 50 entries or 5 or more entries are not fresh. The user may run it at any time.

## 1. Measure

Run `node .kb/.lore/bin/kb-prune.mjs`. It reports: domains with their entry counts and paths, path overlaps, domains used together (same tickets, or picked together), thin domains, possible duplicate facts, broken and long-stale entries, entries never picked (only once there are 14 days of pick history), most-picked entries, an over-long `lessons.md`, and long entries.

## 2. Judge

The signals point at candidates; decide with the content, reading the entries involved:

- **Merge domains** when they are one area someone would name with one word, and they are used together or one path contains the other. Don't merge just because they share a parent folder.
- **Merge facts** when they say the same thing; keep the clearer summary and the union of sources.
- **Broken**: a rename the check didn't follow means fix the path; code that is gone means drop.
- **Long-stale**: renew it (as `lore:learn` step 2) if the area is still worked on, otherwise propose dropping it.
- **Never picked**: propose dropping only facts that are cheap to rediscover; keep decisions, lessons and maps.
- **lessons.md over ~10 lines**: merge similar lines, drop ones a later lesson or rule covers.
- **Long entries**: split, or cut what grep finds in seconds.

## 3. Propose

First sentence: the size now and after (entries, domains), and the one change that matters most. Then one table: `change | entry | reason (kb-prune data) | impact`. Merges show the resulting name, paths and the combined map (at most ~10 key files). The user approves all, some, or edits.

## 4. Apply

Only what was approved: move entry files between `.kb/domains/<d>/` folders, rewrite merged entries, update `domains:` in `lore.yaml` (keep every other key), delete dropped files. Then `node .kb/.lore/bin/kb-stamp.mjs <id>` for every rewritten entry and `node .kb/.lore/bin/kb-check.mjs` to rebuild `INDEX.md`. One line back: before → after.

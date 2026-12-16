---
name: reset
description: Clear the kit from this repo so /kit init can run again from scratch, asking the user which parts of the kit's memory to keep. Nothing is deleted - removed parts are moved to .kb/.backup/. Use when the user wants to clear, reset or re-run the kit in a repo.
argument-hint: ""
---

# kit:reset

This touches only `.kb/` (git-excluded). It never touches the repo's code, branches, `.claude/settings.local.json` or the plugin itself.

## 1. Show what there is

Run `node .kb/.kit/bin/kb-reset.mjs` (no arguments: it only lists). If `.kb/.kit/bin` is missing but `.kb/` exists, run `node "${CLAUDE_PLUGIN_ROOT}/tools/kb-reset.mjs"` instead. No `.kb/`: say there is nothing to reset and suggest `/kit init`.

Also check `.kb/.work/*.md` for briefs whose `phase` is not `done`.

## 2. Ask what to keep

One message. First sentence: what clearing does ("Các phần ông không giữ sẽ được chuyển vào `.kb/.backup/<thời điểm>/`, không xoá; sau đó chạy lại /kit init"). Then one table, one row per group, with what it holds in plain words, how much there is, and the suggested default:

| Nhóm | Gồm | Đề xuất |
|---|---|---|
| knowledge | Kiến thức đã học: domain, bản đồ, fact, decision, lesson, exemplar kiến trúc | Giữ: tốn công học lại, và tự stale khi code đổi |
| conventions | Quy ước commit, code, test, env học lúc init | Bỏ: init học lại từ repo |
| config | `kit.yaml`: quyết định về AI resource, xưng hô, prefix nhánh, cách đọc ticket, danh sách domain | Hỏi: giữ nếu chỉ muốn học lại quy ước; bỏ nếu muốn trả lời lại từ đầu |
| work | Brief của các ticket | Giữ, nhất là khi còn ticket chưa xong (nêu tên chúng) |
| logs | Log `kb-run`, số liệu token, log `kb-pick` | Giữ: `kit:prune` và `kit:stats` cần lịch sử |

`INDEX.md` is always rebuilt. The user answers per group; "giữ hết trừ conventions" or "bỏ hết" are fine. If they drop `work` while a ticket is unfinished, or drop `knowledge`, repeat that consequence once and get a clear yes.

## 3. Apply

Show the dry run (`kb-reset.mjs --keep <groups|none>`), then run it with `--apply` after the user confirms. Report in one line what moved and where the backup is.

## 4. Re-init

Ask whether to run `/kit init` now. If yes, follow `kit:init`; kept knowledge and config are reused there.

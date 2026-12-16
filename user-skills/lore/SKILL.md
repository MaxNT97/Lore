---
name: lore
description: Entry point for the lore commands, typed like a CLI - /lore <command> [args], e.g. /lore init, /lore start PROJ-123, /lore ls. Use whenever the user types /lore followed by a subcommand, or /lore alone to see the commands.
argument-hint: "<init|start|status|debug|ls|review|mr|add|learn|prune|stats|design|spec|reset> [args]"
---

# lore

Read the first word of the arguments as the subcommand; the rest are its arguments, passed on unchanged.

| Subcommand | Runs skill | Old names also accepted |
|---|---|---|
| `init` | `lore:init` | |
| `start` | `lore:start` | `ticket` |
| `status` | `lore:status` | `st` |
| `debug` | `lore:debug` | `sim` |
| `ls` | `lore:ls` | `list` |
| `review` | `lore:review` | |
| `mr` | `lore:mr` | `pr` |
| `add` | `lore:add` | `remember` |
| `learn` | `lore:learn` | |
| `prune` | `lore:prune` | `tidy` |
| `stats` | `lore:stats` | `usage` |
| `design` | `lore:design` | |
| `spec` | `lore:spec` | |
| `reset` | `lore:reset` | `clear` |
| `kb` | `lore:kb` | |

- Known subcommand: invoke that skill with the Skill tool, passing the remaining arguments, and follow it. Say nothing before it. If the Skill tool can't run it (not found or not allowed), don't diagnose or suggest reinstalling: reply in one line that the user should type `/lore:<subcommand> <args>` directly.
- The skill isn't available (the lore plugin isn't enabled in this repo): say so in one line and give the command to enable it, run in a terminal at the repo root: `claude plugin install lore@lore --scope local` (in the desktop app, the `claude` binary is under `~/Library/Application Support/Claude/claude-code/`). Then a new session is needed.
- No subcommand, or `help`: reply with this list, in the repo's `chat_language` from `.kb/lore.yaml` if set, otherwise Vietnamese, one line each, grouped:
  - Bắt đầu: `/lore init` học repo lần đầu · `/lore ls` các repo đang dùng lore và cấu hình
  - Làm ticket: `/lore start <link | PROJ-xxx>` nhận hoặc làm tiếp ticket · `/lore status` đang ở đâu, bước tiếp · `/lore mr` soạn MR · `/lore review [nhánh | MR]` review độc lập · `/lore debug [ticket | sample] [--auto]` chạy giả lập luồng ticket, không đổi gì
  - Thiết kế: `/lore design <feature>` · `/lore spec <ticket> [cho qc|po]`
  - Bộ nhớ: `/lore add "<điều cần nhớ>"` · `/lore learn <domain | thư mục>` · `/lore prune` dọn, gộp · `/lore stats [ticket]` token đã tốn · `/lore reset` làm lại lore
  - Then: "Trong ticket, trả lời bằng lời thường: "chọn 1", "chốt", "commit"."
- Unknown subcommand: name the closest one from the table and ask whether that was meant. Don't guess and run it.

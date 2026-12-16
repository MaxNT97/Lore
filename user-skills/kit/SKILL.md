---
name: kit
description: Entry point for the agent-kit commands, typed like a CLI - /kit <command> [args], e.g. /kit init, /kit start ZPC-1918, /kit ls. Use whenever the user types /kit followed by a subcommand, or /kit alone to see the commands.
argument-hint: "<init|start|status|ls|review|mr|add|learn|prune|stats|design|spec|reset> [args]"
---

# kit

Read the first word of the arguments as the subcommand; the rest are its arguments, passed on unchanged.

| Subcommand | Runs skill | Old names also accepted |
|---|---|---|
| `init` | `kit:init` | |
| `start` | `kit:start` | `ticket` |
| `status` | `kit:status` | `st` |
| `ls` | `kit:ls` | `list` |
| `review` | `kit:review` | |
| `mr` | `kit:mr` | `pr` |
| `add` | `kit:add` | `remember` |
| `learn` | `kit:learn` | |
| `prune` | `kit:prune` | `tidy` |
| `stats` | `kit:stats` | `usage` |
| `design` | `kit:design` | |
| `spec` | `kit:spec` | |
| `reset` | `kit:reset` | `clear` |
| `kb` | `kit:kb` | |

- Known subcommand: invoke that skill with the Skill tool, passing the remaining arguments, and follow it. Say nothing before it.
- The skill isn't available (the kit plugin isn't enabled in this repo): say so in one line and give the command to enable it, run in a terminal at the repo root: `claude plugin install kit@agent-kit --scope local` (in the desktop app, the `claude` binary is under `~/Library/Application Support/Claude/claude-code/`). Then a new session is needed.
- No subcommand, or `help`: reply in Vietnamese with this list, one line each, grouped:
  - Bắt đầu: `/kit init` học repo lần đầu · `/kit ls` các repo đang dùng kit và cấu hình
  - Làm ticket: `/kit start <link | ZPC-xxxx>` nhận hoặc làm tiếp ticket · `/kit status` đang ở đâu, bước tiếp · `/kit mr` soạn MR · `/kit review [nhánh | MR]` review độc lập
  - Thiết kế: `/kit design <feature>` · `/kit spec <ticket> [cho qc|po]`
  - Bộ nhớ: `/kit add "<điều cần nhớ>"` · `/kit learn <domain | thư mục>` · `/kit prune` dọn, gộp · `/kit stats [ticket]` token đã tốn · `/kit reset` làm lại kit
  - Then: "Trong ticket, trả lời bằng lời thường: "chọn 1", "chốt", "commit"."
- Unknown subcommand: name the closest one from the table and ask whether that was meant. Don't guess and run it.

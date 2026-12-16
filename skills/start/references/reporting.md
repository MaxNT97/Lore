# Progress reporting

How lore shows where a ticket stands. The goal is a small engineering dashboard in the chat, not a stream of prose. Applies to `lore:start` and `lore:status`; the lore style still governs wording.

## Principles

- Every report follows the document rules of the lore style: professional register, concepts before details, problem, cause, change and result kept apart, behavior and mechanisms in system terms. Code locations only as evidence for a decision, never as the explanation.
- Status, result and the decision needed come first; explanation after, only what helps act.
- Only actionable information. No prose that merely narrates progress, no retelling of finished phases.
- Progress reflects the real state from the brief: count steps, never estimate percentages.
- Selective emphasis: one highlight per message (the decision or the blocker). No emoji, no extra headings or separators.

## Status symbols

| Symbol | Meaning |
|---|---|
| ✓ | đã xong |
| ◉ | đang làm |
| ◇ | chờ duyệt |
| ○ | chưa làm |
| ✕ | thất bại |
| ! | bị chặn |
| ↻ | cần làm lại (stale) |
| – | bỏ qua |

## Workflow steps

Use these names, in this order. Count only steps that apply to the ticket; a skipped one is shown as `–` and not counted.

- Phase A · Phân tích: Đọc nguồn, Nhận diện yêu cầu, Bổ sung thông tin, Hiểu ticket, Phân loại, AI resource, Nhánh, Root cause, Phương án, Kế hoạch, Review plan, Chốt brief
- Phase B · Implement: Môi trường & baseline, one line per plan step, Verify, Tự kiểm, Báo cáo
- Phase C · Review & QC: Review, Xử lý review, QC viết case, QC chạy, Kết luận, Commit, Đồng bộ base, Handoff, MR, Ghi kiến thức, Tổng kết

Loading the kb and the quick code read are internal and not shown as steps. Keep the current position in the brief (`phase`, `step`) and append each finished step to `## Tiến độ`, so the dashboard can be rebuilt after `/compact` or in a new session.

## Full dashboard

Show it only at start, resume, `lore:status`, when a phase changes, and in the final summary. Inside a fenced block so alignment holds; the current phase is expanded, the others are one line each:

```
PROJ-123 · Search preview snippet trên PC
Phase A · Root cause   ████░░░░░░░░░░░░░░░░ 6/27

Phase A  Phân tích
  ✓ Đọc nguồn
  ✓ Nhận diện yêu cầu   bug
  ✓ Bổ sung thông tin
  ✓ Hiểu ticket
  ✓ Phân loại          bug · S
  – AI resource        không có thay đổi
  ✓ Nhánh              quynt2/cf/search/proj-123-preview
  ◇ Root cause         chờ duyệt
  ○ Phương án
  ○ Kế hoạch
  ○ Review plan
  ○ Chốt brief
Phase B  Implement     ○
Phase C  Review & QC   ○
```

Below the block, two lines only when they apply: `Đang chờ: <what the user must decide or provide>` and `Tiếp theo: <next step>`. The bar is 20 cells, filled in proportion to finished steps over counted steps.

## Step report

Between steps, report only what changed. First line, outside any block: `<symbol> <step> · Phase <X> <done>/<total>`. Then only the fields that carry value for this step, each one or two lines, in this order:

| Field | Use for |
|---|---|
| Mục tiêu | what the step set out to settle, when not obvious |
| Phát hiện | the key findings |
| Bằng chứng | file:line, command, log; mark verified vs assumption |
| Kết quả | the outcome; for a code step, the Trước → Sau table |
| Rủi ro & chặn | risks or blockers that remain |
| Đề xuất | the recommendation and the reason that decides it |
| Tiếp theo | the next step |

Write each field as `**Field**: content` on its own line, or as a small table when it compares. Skip a field rather than fill it with nothing.

## Approval gate

When the user must decide, the message is a step report with status `◇` and these parts:

- `◇ Chờ duyệt · <step>` as the first line.
- Cần quyết định: the decision in one sentence.
- The options compared in a table with their trade-offs, when there is more than one.
- Đề xuất: the pick and the one or two reasons that decide it.
- Hành động: what the user does ("chọn ở hộp bên dưới").

Then ask through `AskUserQuestion` as `lore:start` describes. Never move to the next step before the answer. An approval gate carries enough to decide; an ordinary step report stays short.

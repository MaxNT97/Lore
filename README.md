# agent-kit

Bộ kit Claude Code cá nhân, dùng chung cho mọi repo. Gồm 2 phần:

- Quy trình xử lý ticket theo các gate.
- Knowledge base riêng cho từng repo (`.kb/`). Mỗi mục gắn với blob SHA của các file nguồn: còn đúng khi file không đổi, và chỉ được làm mới từ `git diff` khi ticket sau thật sự cần.

Mọi thứ chỉ nằm trên máy: không commit gì vào repo đích, và không sửa CLAUDE.md, AGENTS.md, `.agents/` hay `.claude/settings.json` của team.

## Cài một lần

```bash
claude plugin marketplace add ~/Desktop/zl-work/agent-kit
```

Plugin chưa bật ở đâu cả. Bật cho từng repo như bên dưới.

## Dùng trong một repo

```bash
cd <repo>
claude plugin install kit@agent-kit --scope local
```

Lệnh này ghi `"kit@agent-kit": true` vào `.claude/settings.local.json` (file git-ignored). Sau đó mở session tại repo và chạy:

- `/kit:init`: đọc config agent sẵn có (chỉ đọc), thu bằng chứng về commit, code, test, env, rồi tạo `.kb/kit.yaml`, `.kb/INDEX.md` và `.kb/conventions/*.md`. Nó thêm `/.kb` vào `.git/info/exclude` và chép tools vào `.kb/.kit/`. Nếu repo là worktree, `.kb` sẽ là symlink tới `.kb` của bản checkout chính.
- `/kit:ticket <ticket>`: chạy các gate: hiểu ticket → root cause → ≥2 phương án → env + baseline → fix + regression test → so với baseline, typecheck, lint → báo cáo → ghi lại vào kb.
- `/kit:kb`: nạp kiến thức khi bắt đầu ticket, đề xuất 1–3 fact khi kết thúc. Fact chỉ được ghi sau khi bạn duyệt.

Hook SessionStart chỉ chạy ở repo đã có `.kb/kit.yaml`. Nó chép lại `.kb/.kit/` nếu plugin thay đổi, chạy kb-check, và báo "N mục kiến thức lỗi thời" khi N > 0.

Lệnh tay, chạy ở root repo:

```bash
node .kb/.kit/bin/kb-check.mjs          # cập nhật status trong INDEX.md; --json, --count
node .kb/.kit/bin/kb-stamp.mjs <id> [--ticket X] [--source P] [--drop-source P] [--dep N] [--drop-dep N]
node .kb/.kit/bin/kb-pick.mjs [PATH...] [--changed [BASE]] [--domain NAME] [--max N]
node .kb/.kit/bin/kb-run.mjs <name> [--baseline <name>] -- <command>
```

- `kb-pick`: chọn mục theo path, không phải đọc hết INDEX. Thứ tự ưu tiên: trùng đúng source → cùng thư mục → domain (theo bảng `domains` trong `kit.yaml`). Mặc định trả tối đa 6 mục, kèm danh sách các mục conventions.
- `kb-run`: chạy lệnh test/lint/tsc. Log đầy đủ lưu vào `.kb/.kit/runs/<name>.log`; màn hình chỉ in tóm tắt, danh sách fail (jest/vitest/mocha/tsc/eslint) và vài dòng chi tiết. Có `--baseline` thì chỉ hiện các lỗi **mới** so với lần chạy baseline. Exit code giữ nguyên của lệnh gốc.

Tools được chép vào trong repo vì guardrail của một số repo (ví dụ ZHarness) chặn path nằm ngoài repo. Tools chạy được trên Node ≥ 12 và không có dependency.

## Checkpoint: chỗ bạn quyết định

`/kit:ticket` dừng hẳn và chờ bạn trả lời ở các chỗ sau:

1. **Root cause** (gate 2): chuỗi nguyên nhân kèm file:line, tách phần đã kiểm với phần suy luận, nêu độ chắc chắn và các giả thuyết đã loại.
2. **Giải pháp** (gate 3): 2–3 phương án trong một bảng chấm theo cùng bộ tiêu chí: root cause hay chỉ symptom, phạm vi ảnh hưởng, rủi ro regression, khả năng test, hợp pattern của repo, công sức, perf/tương thích. Khuyến nghị của Claude nằm tách riêng sau bảng. Bạn có thể chọn, kết hợp hoặc đưa phương án của mình.
3. **Kế hoạch** (gate 3b): file sẽ sửa, thiết kế test regression, những gì ngoài phạm vi. Chưa duyệt thì chưa code.
4. **Lệch kế hoạch** (gate 5): nếu kế hoạch sai hoặc phạm vi phình ra, Claude dừng để hỏi, không tự đổi hướng.

Cuối ticket, ngoài ≤3 fact, kit còn đề xuất một mục `decision-*`: phương án đã chọn, các phương án bị loại kèm lý do, và điều kiện để xem xét lại. Mục này gắn với file nguồn nên cũng tự chuyển sang stale khi code đổi. Ticket sau chạm vào vùng đó sẽ được nhắc lại.

## Giảm token

- Log test/lint không bao giờ đổ thẳng vào context: mọi lệnh đều chạy qua `kb-run`, và lần sau so với baseline.
- Việc khám phá rộng giao cho subagent `Explore` chạy bằng model rẻ (haiku), chỉ trả về kết luận kèm file:line.
- Kiến thức được chọn theo path bằng `kb-pick`. Mục `fresh` thì tin luôn; mục stale chỉ đọc diff của source.
- Mỗi session một ticket. Sau gate 3 và gate 5, kit đề xuất chạy `/compact`.

Bảng domain trong `.kb/kit.yaml`:

```yaml
domains:
  - {name: rtf-input, paths: [src/zcinput/, pc/rtf/]}
```

## Format một mục kiến thức

```md
---
id: test-jest-node
topic: test
summary: Jest cần Node ≥ 22.22, chạy với --reporters default
tickets: [ZPC-2062]
verified_at: 3f2a1c9e0b12
sources:
  - {path: jest.config.js, blob: 8e1d...}
deps: [jest@29.7.0]
---
- Node 12 báo "findLast is not a function"
```

Status:

- `fresh`: mọi blob và version của deps khớp với HEAD.
- `stale(n)`: n source hoặc dep đã đổi.
- `broken`: một source đã bị xoá, và không tìm được tên mới qua `git diff -M` (tính từ `verified_at`) hay qua commit đã xoá file đó.

Nếu file chỉ bị đổi tên thì path được cập nhật tự động.

Version của deps đọc từ `node_modules/<name>/package.json`, nếu không có thì đọc từ `package-lock.json`.

## Gỡ khỏi một repo

```bash
claude plugin uninstall kit@agent-kit --scope local
rm -rf .kb
```

Sau đó xoá dòng `/.kb` trong `.git/info/exclude`. Nếu muốn giữ kiến thức thì chỉ cần gỡ plugin và để nguyên `.kb/`.

## Sửa kit

Sửa file trong repo này. Claude Code đọc plugin trực tiếp từ folder này (marketplace kiểu `directory`), không qua bản copy trong cache, nên session mới dùng ngay bản sửa. Hook sẽ chép tools mới vào `.kb/.kit/` của từng repo.

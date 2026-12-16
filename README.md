# lore

lore là plugin Claude Code giúp mỗi repo có "vốn hiểu biết" (lore) riêng và một quy trình làm ticket có kỷ luật. Gồm 2 phần:

- Quy trình xử lý ticket theo các gate, bạn quyết ở mọi điểm quan trọng.
- Knowledge base riêng cho từng repo (`.kb/`). Mỗi mục gắn với blob SHA của các file nguồn: còn đúng khi file không đổi, và chỉ được làm mới từ `git diff` khi ticket sau thật sự cần.

Mọi thứ chỉ nằm trên máy: không commit gì vào repo đích, và không sửa CLAUDE.md, AGENTS.md, `.agents/` hay `.claude/settings.json` của team.

## Cài đặt

Cần có Claude Code, git và Node (bản 12 trở lên). Thiếu Node thì lore vẫn chạy, nhưng không kiểm tra được kiến thức cũ và không đo token.

**Cài một lần trên máy**, thẳng từ repo git của lore, không cần clone:

```bash
claude plugin marketplace add <url git của lore>
```

**Bật cho từng repo muốn dùng:**

```bash
cd <repo> && claude plugin install lore@lore --scope local
```

Mở session mới ở repo đó. Lần đầu, hook của lore tự cài lệnh gốc `/lore` vào `~/.claude/skills/lore` và báo một dòng; mở thêm một session mới nữa là gõ được `/lore`. Sau đó chạy `/lore init`.

**Cập nhật khi có bản mới:**

```bash
claude plugin marketplace update lore && claude plugin update lore@lore
```

Dùng app desktop mà terminal không có lệnh `claude`: gọi bằng đường dẫn đầy đủ trong app, ví dụ `"$(ls -d ~/Library/Application\ Support/Claude/claude-code/*/*/claude.app/Contents/MacOS/claude | tail -1)" plugin ...` trên macOS.

Lệnh gõ như CLI: `/lore init`, `/lore start ZPC-1918`, `/lore ls`; gõ `/lore` để xem danh sách. Lệnh plugin gốc vẫn dùng được (`/lore:start`), tên cũ cũng được nhận (`/lore ticket`, `/lore tidy`, `/lore clear`, `/lore remember`, `/lore usage`).

Chưa hỗ trợ Windows: hook dùng cú pháp shell.

**Người phát triển lore** cài từ bản clone để sửa là thấy ngay, không cần update:

```bash
claude plugin marketplace add <đường dẫn bản clone>
```

## Dùng trong một repo

Lệnh bật lore ghi `"lore@lore": true` vào `.claude/settings.local.json` (file git-ignored), nên không có gì bị commit vào repo. Sau đó mở session tại repo và chạy:

- `/lore init`: đọc config agent sẵn có (chỉ đọc), thu bằng chứng về commit, code, test, env, rồi tạo `.kb/lore.yaml`, `.kb/INDEX.md` và `.kb/conventions/*.md`. Nó thêm `/.kb` vào `.git/info/exclude` và chép tools vào `.kb/.lore/`. Nếu repo là worktree, `.kb` sẽ là symlink tới `.kb` của bản checkout chính.
- `/lore start <ticket>`: chạy các gate: hiểu ticket → root cause → ≥2 phương án → env + baseline → fix + regression test → so với baseline, typecheck, lint → báo cáo → ghi lại vào kb.
- `/lore design <feature>`: thiết kế kiến trúc từ chính bài toán, dùng exemplar của repo để lấy style (xem mục Thiết kế kiến trúc).
- `/lore spec [đối tượng đọc]`: viết hoặc chỉnh spec (xem mục Spec bên dưới).
- `/lore status [ticket]`: cho biết ticket đang dở ở đâu, trên nhánh nào, còn mấy câu hỏi và bước tiếp theo, kèm số mục kiến thức cũ và AI resource vừa đổi. Chỉ đọc, không sửa gì.
- `/lore review [nhánh | link MR] [vs <base>]`: review độc lập một thay đổi không làm qua `/lore start`, kể cả nhánh hay MR của đồng nghiệp. Với nhánh của người khác, Claude không sửa gì, chỉ soạn sẵn comment để bạn tự gửi.
- `/lore mr [ticket]`: soạn title và mô tả MR theo template của repo và quy ước commit, lấy nội dung từ brief và diff. Chỉ push hay tạo MR khi bạn bảo.
- `/lore add <điều cần nhớ>`: lưu ngay một fact, quyết định hay bài học vào `.kb`, gắn với file nguồn. Không cần chờ hết ticket.
- `/lore stats [ticket]`: tổng kết token của một ticket theo phase, model và subagent, rồi chỉ ra một hai chỗ tốn nhất và cách làm rẻ hơn. Cuối mỗi ticket, gate 8 tự chạy phần này.
- `/lore learn <domain | path>`: chủ động học hoặc làm mới một vùng code: kiểm lại kiến thức đã cũ, đọc code bằng subagent, rồi đề xuất bản đồ domain và vài fact. Bạn duyệt rồi Claude mới ghi.
- `/lore prune`: dọn bộ nhớ: gộp domain hay đi cùng nhau, gộp fact trùng, sửa hoặc bỏ entry hỏng, bỏ entry không ai dùng. Mọi đề xuất dựa trên số liệu của `kb-prune.mjs` và chỉ áp dụng khi bạn duyệt. `kb-pick` ghi lại entry nào được nạp, để sau vài tuần biết entry nào thừa.
- `/lore reset`: gỡ lore khỏi repo để chạy lại `/lore init` từ đầu. Claude hỏi bạn giữ nhóm nào: kiến thức, quy ước, cấu hình, brief ticket, log. Không có gì bị xoá: phần không giữ được chuyển vào `.kb/.backup/<thời điểm>/`, muốn khôi phục thì chuyển lại.
- `/lore ls [repo]`: liệt kê mọi repo đang dùng lore, kèm cấu hình và trạng thái của từng repo: đã init chưa, kiến thức (bao nhiêu mục đã cũ), domain, ticket đang dở, quyết định về AI resource, prefix nhánh. Gõ kèm tên repo để xem chi tiết. Danh sách do hook SessionStart ghi vào `~/.claude/lore/registry.json` mỗi lần mở session ở repo có bật lore.
- `/lore kb`: nạp kiến thức khi bắt đầu ticket, đề xuất 1–3 fact khi kết thúc. Fact chỉ được ghi sau khi bạn duyệt.

Hook SessionStart chỉ chạy ở repo đã có `.kb/lore.yaml`. Nó chép lại `.kb/.lore/` nếu plugin thay đổi, chạy kb-check, và báo "N mục kiến thức lỗi thời" khi N > 0.

Lệnh tay, chạy ở root repo:

```bash
node .kb/.lore/bin/kb-check.mjs          # cập nhật status trong INDEX.md; --json, --count
node .kb/.lore/bin/kb-stamp.mjs <id> [--ticket X] [--source P] [--drop-source P] [--dep N] [--drop-dep N]
node .kb/.lore/bin/kb-pick.mjs [PATH...] [--changed [BASE]] [--domain NAME] [--max N]
node .kb/.lore/bin/kb-base.mjs [--days N] [--max N]     # gợi ý nhánh gốc
node .kb/.lore/bin/kb-run.mjs <name> [--baseline <name>] -- <command>
```

- `kb-pick`: chọn mục theo path, không phải đọc hết INDEX. Thứ tự ưu tiên: trùng đúng source → cùng thư mục → domain (theo bảng `domains` trong `lore.yaml`). Mặc định trả tối đa 6 mục, kèm danh sách các mục conventions.
- `kb-run`: chạy lệnh test/lint/tsc. Log đầy đủ lưu vào `.kb/.lore/runs/<name>.log`; màn hình chỉ in tóm tắt, danh sách fail (jest/vitest/mocha/tsc/eslint) và vài dòng chi tiết. Có `--baseline` thì chỉ hiện các lỗi **mới** so với lần chạy baseline. Exit code giữ nguyên của lệnh gốc.

Tools được chép vào trong repo vì guardrail của một số repo (ví dụ ZHarness) chặn path nằm ngoài repo. Tools chạy được trên Node ≥ 12 và không có dependency.

## Luồng một ticket

```
/lore start <link | ZPC-xxxx | mô tả>
  0a đọc ticket từ link → ## Ticket trong brief
  0  nạp kiến thức (kb-pick)
  1  đọc code nhanh (theo loại ghi trên ticket, chỉ để chọn cách đọc)
  A  hỏi MỘT lượt: tóm tắt ticket + code · loại/cỡ (gợi ý kèm bằng chứng) · spec? · xưng hô · tất cả Q
     → root cause (đọc sâu) ⇄ giải pháp ⇄ kế hoạch (câu hỏi mới → hỏi ngay)
     → bạn "chốt" → brief .kb/.work/<ticket>.md
  ── /compact ──
  B  baseline → fix + regression test → verify → báo cáo
     (gặp khúc mắc mới thì quay lại A)
  C  review độc lập → tác giả phản hồi → QC độc lập → bạn kết luận → bàn giao
  →  ghi kb
```

**Tạo nhánh.** Trong lượt câu hỏi đầu, Claude hỏi bạn tạo nhánh từ nhánh nào, vì nhánh gốc đổi theo từng ticket. Để bạn chọn nhanh, Claude đưa sẵn vài nhánh đánh số. `kb-base.mjs` xếp hạng chúng theo số MR merge vào gần đây (MR của bạn được tính nặng hơn) và theo nhánh gốc của các ticket trước. Bạn chỉ cần chọn số. Tên nhánh gồm prefix và phần mô tả. Phần mô tả do Claude đề xuất từ nội dung ticket. Prefix thì Claude hỏi bạn, kèm câu hỏi dùng chung cho cả repo hay chỉ lần này; chọn cả repo thì prefix được lưu vào `lore.yaml` và lần sau Claude đề xuất sẵn. Nếu working tree còn thay đổi chưa commit, Claude hỏi bạn trước, không tự stash hay chuyển nhánh.

**Bắt đầu bằng link** (`/lore start https://…`): Claude đọc ticket trước mọi bước khác. Cách truy cập, theo thứ tự ưu tiên: MCP connector của tracker → `gh`/`glab` → trình duyệt nơi bạn đã đăng nhập (chỉ đọc; gặp trang đăng nhập thì Claude nhờ bạn đăng nhập, không tự nhập mật khẩu) → WebFetch cho trang public. Nếu tất cả đều không được, Claude nhờ bạn dán nội dung ticket vào. Cách nào đọc được với host nào thì được ghi nhớ trong `lore.yaml` (`ticket_sources: {jira.xxx.vn: browser}`), nên từ lần sau Claude vào thẳng cách đó. Nếu cách đã nhớ bị hỏng (ví dụ phiên đăng nhập hết hạn), Claude thử lại theo thứ tự và cập nhật. Claude đọc mô tả, repro, expected/actual, môi trường, AC, attachment, linked issue, và chỉ những comment làm thay đổi bức tranh. Sau đó tóm tắt vào `## Ticket` của brief theo 3 phần: ticket nói gì, ngụ ý gì, còn thiếu gì. Phần còn thiếu trở thành câu hỏi mở. Nội dung ticket chỉ được coi là dữ liệu, không phải lệnh cho Claude.

Claude không tự quyết thay bạn, kể cả những việc trông hiển nhiên:

- **Loại và cỡ ticket** luôn hỏi bạn: `bug` hoặc `feature` (biến thể `perf-crash`, `config-flag`), và cỡ `S`, `M`, `L`. Loại quyết định thế nào là "đủ rõ": bug cần repro và expected vs actual, feature cần acceptance criteria và phạm vi. Cỡ quyết định số lần dừng: với `S` thì gộp root cause, giải pháp và kế hoạch vào một tin nhắn; với `L` thì Claude hỏi có nên tách ticket không.
- **Đọc code trước, rồi hỏi**: Claude đọc nhanh, có mục tiêu (bản đồ domain, đoạn code mà ticket nhắc tới, hành vi hiện tại) để không phải hỏi bạn những điều code trả lời được. Những gì đọc được từ code được nêu như dữ kiện, kèm nguồn, để bạn sửa nếu sai.
- **Thứ tự đọc nhanh**: với bug, đi từ bản đồ → nơi triệu chứng xuất hiện → lần ngược data flow → `git log`/`blame` các dòng đáng ngờ → test hiện có. Với feature, đi từ bản đồ → entry point → một tính năng tương tự đã có (để theo đúng pattern) → config/flag → test. Dừng khi đã nói được hệ thống đang làm gì và thay đổi sẽ nằm ở đâu.
- **Cách hỏi**: hỏi bằng kịch bản cụ thể, mỗi câu kèm bằng chứng (ticket nói gì / code đang làm gì / test khẳng định gì) và nhãn người trả lời được (`[PO]`, `[QC]`, `[bạn]`). Sau vòng trả lời đầu tiên, Claude nhắc lại cách hiểu trong 2–3 dòng để bạn xác nhận.
- **Xưng hô**: trong lượt hỏi đầu tiên, với người chưa có trong `people:` của `lore.yaml`, Claude hỏi bạn tên, vai trò và cách xưng hô (chị/em, anh/em, bạn/mình…) rồi lưu lại, nên lần sau không hỏi nữa. Với bạn, Claude dùng cách xưng hô trong `~/.claude/CLAUDE.md`.
- **Tin nhắn cho PO/QC**: với các câu có nhãn `[PO]`/`[QC]`, Claude soạn sẵn cho mỗi người một tin nhắn như đồng nghiệp hỏi nhau: bối cảnh → mình đã hiểu gì → chỗ vướng dưới dạng tình huống cụ thể, kèm lựa chọn và đề xuất → trả lời ngắn thế nào là đủ. Tin cho PO nói theo những gì người dùng thấy, không có chi tiết kỹ thuật. Bạn xem lại rồi tự gửi; khi bạn dán câu trả lời vào, Claude cập nhật các `Q` tương ứng.
- **Câu hỏi mở**: Claude hỏi **tất cả** thắc mắc, không giữ lại câu nào. Câu hỏi được đánh số `Q1…` và nhóm theo quyết định mà nó ảnh hưởng. Mỗi câu có nhãn `[chặn]` (chưa trả lời thì chưa đi tiếp được) hoặc `[mặc định]` (đi tiếp được nếu bạn chấp nhận giả định của Claude). Bạn trả lời ngắn, ví dụ `Q1: a, Q3: không`. Cuối mỗi tin nhắn có dòng `Còn mở: N câu hỏi (M chặn)`. Claude không tự đi tiếp bằng giả định khi bạn chưa đồng ý.
- **Checkpoint**: root cause (kết luận, cơ chế, đã kiểm/giả định, độ chắc), giải pháp (bảng 7 tiêu chí, khuyến nghị đặt sau bảng), kế hoạch (file, test, ngoài phạm vi).
- **Chốt**: Phase A chỉ kết thúc khi bạn nói "chốt". Brief ghi lại vấn đề, root cause, phương án chốt, các phương án đã loại, kế hoạch và test. Sau `/compact` hoặc khi mở lại session, Claude đọc brief thay vì cả hội thoại. Thư mục `.kb/.work/` không lẫn vào INDEX.

**Tối ưu Phase B:**
- Kế hoạch ở 3b là các bước nhỏ có thứ tự, mỗi bước có cách kiểm riêng.
- Viết test trước: test phải fail đúng lý do mà root cause dự đoán, rồi mới sửa code cho pass.
- Mỗi bước: chạy test liên quan, rồi `lint --fix` trên file vừa đổi.
- Sửa 2 lần vẫn fail thì dừng: nêu giả thuyết và kiểm cho rẻ; nếu giả thuyết làm lung lay root cause thì quay lại Phase A.
- Toàn suite và typecheck chạy ở nền (baseline lúc bắt đầu, verify lúc cuối); trong lúc chờ, Claude viết báo cáo.
- Sửa có mục tiêu, không đọc lại file vừa sửa, đọc log theo đoạn.

Trong Phase B, sau mỗi bước (baseline, mỗi thay đổi khi fix, verify), Claude luôn recap theo khuôn: "Đã làm" một câu, kèm bảng **Trước → Sau** cho hành vi, code (logic cũ → logic mới, kèm file:line) và test. Mỗi dòng recap cũng được ghi vào phần `## Tiến độ` của brief. Báo cáo cuối gộp lại thành: các bước đã làm, Trước → Sau cho cả ticket, phần đã verify và chưa verify, rủi ro.

**Spec** (`/lore spec`, hoặc khi `lore:start` hỏi và bạn đồng ý): viết hoặc chỉnh spec cho Dev, QC, PO hay Manager. Skill này tách bạch Problem, Objective, Requirement, Constraint, Solution và Implementation; gắn nhãn từng ý là Đã thống nhất, Giả định hay Đề xuất; chỉ chọn những section bài toán cần; đánh mã requirement (`R1…`) và acceptance criteria (`AC1…`); và tự kiểm tra trước khi trả về. Spec lưu ở `.kb/.work/<ticket>.spec.md`. Mã `AC` được dùng tiếp ở Phase B: mỗi test ghi rõ AC nó cover, và báo cáo có một dòng cho mỗi AC.

**Phase C, review và QC công tâm.** Người kiểm không phải người viết, và tiêu chí được chốt trước khi viết code:
- Kế hoạch ở Phase A có bảng **QC test cases** dạng black-box (từ AC hoặc expected behavior, gồm cả boundary, error path, và hành vi lân cận không được đổi). Bảng này được khoá cùng brief; muốn sửa phải quay lại Phase A, không được sửa cho khớp code.
- **Review**: một subagent mới, không thấy hội thoại, chỉ nhận brief, spec, diff và rules của repo. Nó được giao *tìm lý do khiến code sai*. Mỗi finding phải có file:line, mức độ và kịch bản gây lỗi. Với ticket `L`, Claude hỏi bạn có chạy thêm `/code-review` ở mức cao không.
- **Tác giả phản hồi**: với mỗi finding, hoặc sửa, hoặc phản bác kèm bằng chứng. Tác giả không tự đóng finding; tranh chấp do **bạn phân xử**.
- **QC**: một subagent mới khác chạy đúng các test case đã khoá (tự động qua `kb-run`, còn manual thì để lại cho người), báo pass/fail kèm bằng chứng.
- **Kết luận**: bảng finding và test case; bạn quyết có chuyển cho người review hay chưa.
- **Bàn giao** (`.kb/.work/<ticket>.handoff.md`): mô tả MR cho reviewer và ghi chú test cho QC, viết theo đúng người đọc. Toàn bộ finding và kết quả QC lưu ở `.kb/.work/<ticket>.review.md`.

**Bản đồ domain** (`map-<domain>`): mỗi domain có một mục liệt kê tối đa ~10 file chính kèm vai trò (entry point, state, các bước chính, nơi bug hay xảy ra, test). Mục này không liệt kê mọi file, vì glob đã tìm được; nó ghi lại điều glob không trả lời được: file nào làm gì. Bản đồ được tạo ở ticket đầu tiên khám phá domain, tận dụng kết quả của subagent Explore. `kb-pick` luôn xếp bản đồ lên đầu và báo "no map yet" khi domain chưa có bản đồ. Ticket sau đọc bản đồ trước, rồi chỉ dò phần còn thiếu. Bản đồ có sources nên tự stale khi một file chính đổi.

**Đúc kết từ sai lầm.** Sai lầm được ghi ngay khi xảy ra, dưới dạng dữ kiện, vào `## Sai lệch` trong brief. Các tín hiệu được ghi: bạn bác root cause hay kế hoạch, bạn chọn phương án khác khuyến nghị, phải quay lại Phase A, review có finding blocker/major, QC fail, có lỗi mới so với baseline. Cuối ticket, Claude retro và đề xuất ≤2 bài học, mỗi bài gồm chuyện gì xảy ra → vì sao sai → quy tắc kiểm tra cụ thể. Bạn duyệt rồi mới lưu:
- bài học gắn với domain/code: `.kb/domains/<d>/lesson-*.md`, có sources nên tự stale khi code đổi, và được `kb-pick` nạp khi làm ticket cùng domain;
- bài học về cách làm việc chung: `.kb/lessons.md`, tối đa ~10 dòng, được đọc ở đầu mỗi ticket.

**Model theo phase:**

| Việc | Model |
|---|---|
| Phase A (root cause, giải pháp, kế hoạch) | opus |
| Dò code (Explore) | haiku; sonnet khi luồng phức tạp |
| Phase B | sonnet cho ticket S/M, opus cho L |
| Review | opus |
| QC, bàn giao | sonnet |

Model của subagent được lore tự truyền vào. Model của session chính do bạn đổi (`/model`); lore chỉ đề xuất ở bước chốt, ngay trước `/compact`, vì lúc đó cache đằng nào cũng phải dựng lại.

Review bằng AI chỉ là lớp lọc trước, không thay reviewer và QC là người, vì reviewer AI có thể chung điểm mù với tác giả.

Cuối ticket, lore đề xuất ≤3 fact và một mục `decision-*` lấy từ brief. Mục decision gắn với file nguồn nên cũng tự chuyển sang stale khi code đổi, và ticket sau chạm vào vùng đó sẽ được nhắc lại.

## AI resource của repo

Lúc init, Claude đọc mọi thứ trong repo dành cho AI: CLAUDE.md, AGENTS.md, `.claude/` (rules, skills, agents, hooks), harness như `.agents/`, rule của Cursor, Codex, Copilot… Claude hiểu từng thứ làm gì rồi chia làm bốn nhóm:

- **An toàn** (guardrail, scan secret, git safety): luôn được tuân theo, lore không đề nghị bỏ.
- **Đáng học** (quy ước commit, log, test, code style): được đưa vào `.kb` conventions, có nguồn nên tự stale khi rule đổi.
- **Xung đột** với lore hay với cách bạn muốn làm việc: Claude trích dòng gây xung đột, nói rõ nó sẽ làm lore khác đi thế nào, rồi bạn chọn theo, theo một phần, hay bỏ.
- **Nhiễu** (config của tool khác, skill không dính tới ticket): Claude đề xuất bỏ, bạn quyết.

Quyết định được lưu vào `ai_resources` trong `lore.yaml`. Mỗi session, hook nhắc Claude những phần bạn đã chọn bỏ. Với file Claude Code tự nạp, lore không chặn được việc nạp, chỉ nhắc được như vậy. Lore lưu dấu vân tay nội dung của từng resource. Khi repo có resource mới, hoặc một resource bạn đã duyệt bị đổi nội dung (ví dụ sau khi pull), hook báo ngay đầu session. Ở ticket tiếp theo, Claude đưa chúng vào lượt hỏi đầu: cái gì mới, cái gì đổi và đổi gì, kèm đề xuất. Trong lúc chờ bạn quyết, cái đã đổi giữ quyết định cũ, còn cái mới chỉ được theo phần an toàn. `node .kb/.lore/bin/kb-ai.mjs` xem danh sách và quyết định hiện tại, `--scan` để quét lại.

## Đo token

Sau mỗi lượt trả lời, hook `Stop` của lore đọc transcript của Claude Code, gồm cả subagent, rồi ghi tóm tắt token vào `.kb/.lore/usage/<session>.json`. Hook chạy được cả khi guardrail chặn Claude đọc file ngoài repo, vì guardrail không áp dụng cho hook. Token được gắn về ticket qua nhánh git ghi trong brief, và chia theo phase nhờ `phase_log` (thời điểm chuyển phase, Claude ghi vào brief).

`/lore stats` cho biết ticket tốn bao nhiêu, tốn ở phase nào, model nào, session chính hay subagent. Nó cũng chỉ ra chỗ lãng phí: output tool quá lớn, đọc lại cùng một file nhiều lần, context quá lớn mà chưa compact, dùng opus cho Phase B của ticket nhỏ. Số liệu chỉ tính bằng token, không quy ra tiền; muốn xem tiền của session hiện tại thì gõ `/cost`. Format transcript không phải API chính thức nên có thể đổi theo version Claude Code.

## Thiết kế kiến trúc (`/lore design`)

Dùng khi cần thiết kế một module hay hệ thống mới. Ticket feature cỡ M/L tự gọi ở gate 3. Claude không áp sẵn một kiến trúc cố định:

```
Yêu cầu → trả lời 6 câu hỏi thiết kế cho chính feature này
        → nhận diện dạng bài toán → kỹ thuật ứng viên
        → đọc exemplar để lấy style (không lấy hình dạng)
        → 2–3 phương án, mỗi quyết định gắn với câu hỏi sinh ra nó → bạn chọn
```

6 câu hỏi: dữ liệu đi qua những trạng thái nào · cái gì đổi, cái gì đứng yên · cái gì ngoài tầm kiểm soát · hỏng thì phục hồi ra sao · làm sao biết chạy đúng trên production · đưa lên production an toàn thế nào.

Exemplar là các module mẫu của repo, lưu ở `.kb/architecture/arch-<name>.md`, có sources nên tự stale khi module đổi. Exemplar chỉ được thêm khi bạn duyệt: lúc `/lore init` (bạn chỉ định module nào là mẫu) hoặc cuối một ticket feature.

## Cách trình bày

`style.md` chứa các nguyên tắc viết cho người đọc: kết luận trước, tách dữ kiện với giả định, chọn bảng/ví dụ/sơ đồ theo nội dung, ít chữ đậm. Hook SessionStart nạp file này vào context, nhưng chỉ ở repo đã init (khoảng 300 token, được cache). Muốn đổi cách trình bày thì sửa đúng file này. File này còn có quy tắc git: commit, PR và MR không ghi Claude là author hay co-author. Mỗi checkpoint trong `lore:start` còn có khuôn riêng: kết luận một câu → bằng chứng → câu hỏi cần bạn trả lời.

## Giảm token

- Log test/lint không bao giờ đổ thẳng vào context: mọi lệnh đều chạy qua `kb-run`, và lần sau so với baseline.
- Việc khám phá rộng giao cho subagent `Explore` chạy bằng model rẻ (haiku), chỉ trả về kết luận kèm file:line.
- Kiến thức được chọn theo path bằng `kb-pick`. Mục `fresh` thì tin luôn; mục stale chỉ đọc diff của source.
- Mỗi session một ticket. Sau gate 3 và gate 5, lore đề xuất chạy `/compact`.

Bảng domain trong `.kb/lore.yaml`:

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
claude plugin uninstall lore@lore --scope local
rm -rf .kb
```

Sau đó xoá dòng `/.kb` trong `.git/info/exclude`. Nếu muốn giữ kiến thức thì chỉ cần gỡ plugin và để nguyên `.kb/`. Nếu chỉ muốn làm lại lore chứ không gỡ hẳn, dùng `/lore reset`.

## Sửa lore

**Phát hành cho người khác:** mỗi lần push một bản cho người khác dùng, tăng `version` trong `.claude-plugin/plugin.json` (sửa lỗi: số cuối; thêm tính năng: số giữa). Lệnh `claude plugin update` dựa vào số này để biết có bản mới.

Sửa file trong repo này. Claude Code đọc plugin trực tiếp từ folder này (marketplace kiểu `directory`), không qua bản copy trong cache, nên session mới dùng ngay bản sửa. Hook sẽ chép tools mới vào `.kb/.lore/` của từng repo.

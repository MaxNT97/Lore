# Lore

Lore là plugin mở rộng cho Claude Code, giúp quy trình phát triển phần mềm với AI agent hiệu quả và nhất quán hơn trên các repository lớn, được duy trì trong thời gian dài.

Lore tổ chức các năng lực của mình thành ba nhóm:

- **Quản lý tri thức** (Knowledge Management): tích lũy kiến thức về codebase qua các ticket và session, kiểm tra kiến thức đó còn đúng hay không, và đúc kết kinh nghiệm sau mỗi ticket.
- **Kiểm soát quy trình** (Workflow Governance): chuẩn hóa quy trình xử lý ticket, để developer phê duyệt các quyết định quan trọng và việc đánh giá kết quả không phụ thuộc vào tác giả.
- **Quan sát chi phí** (Token Observability): đo lượng token tiêu thụ theo ticket và chỉ ra nguồn lãng phí.

## Bối cảnh và vấn đề

Khi AI agent được dùng thường xuyên trên cùng một repository, giới hạn của nó không nằm ở khả năng viết code. Giới hạn nằm ở ba chỗ. Agent không giữ được kiến thức tích lũy. Quy trình làm việc của agent thiếu kiểm soát. Chi phí vận hành agent không được đo. Các vấn đề cụ thể và ảnh hưởng của chúng:

| Vấn đề | Ảnh hưởng |
|---|---|
| Kiến thức về codebase không được duy trì giữa các session | Mỗi ticket phải khảo sát lại những luồng code đã từng tìm hiểu. Thời gian và token bị dùng lặp lại, và chất lượng xử lý phụ thuộc vào lượng context agent tìm lại được trong session đó. |
| Kiến thức đã lưu (CLAUDE.md, memory, ghi chú) không gắn với trạng thái của code | Khi code thay đổi, kiến thức lỗi thời mà không ai phát hiện. Agent ra quyết định dựa trên thông tin sai và vẫn trình bày nó như dữ kiện. |
| Agent tự đưa ra giả định khi yêu cầu chưa rõ | Phạm vi thay đổi lệch khỏi ý định ban đầu. Agent dễ sửa triệu chứng thay vì root cause. Developer chỉ phát hiện sai lệch khi code đã được viết. |
| Code review do chính agent viết code thực hiện | Người review có cùng điểm mù với tác giả. Tiêu chí đánh giá có thể bị điều chỉnh cho khớp với code đã viết. |
| Cấu hình AI sẵn có trong repository (rule của team, của công cụ khác, của cá nhân) không được phân loại | Agent nhận các chỉ dẫn chồng chéo hoặc mâu thuẫn, nên hành vi khó dự đoán. Ngược lại, nếu loại bỏ tùy tiện thì có thể mất cả các guardrail an toàn của team. |
| Kinh nghiệm từ các ticket không được đúc kết | Cùng một loại sai lầm lặp lại ở các ticket sau. |
| Thiếu khả năng theo dõi mức tiêu thụ token | Không xác định được nguồn lãng phí, như output lớn đổ vào context, đọc lặp lại cùng file, hay dùng model không tương xứng với độ phức tạp của tác vụ. |

## Mục tiêu

- Kiến thức đã xác minh được tái sử dụng giữa các ticket, và agent chỉ nạp phần liên quan đến phạm vi đang xử lý.
- Mỗi mục kiến thức có trạng thái hiệu lực kiểm chứng được dựa trên lịch sử git.
- Developer phê duyệt mọi quyết định then chốt. Giả định luôn được nêu rõ, không được dùng thay cho yêu cầu.
- Việc đánh giá kết quả độc lập với tác giả và dựa trên tiêu chí được chốt trước khi triển khai.
- Chi phí token được đo theo ticket và có thể tối ưu.

## Năng lực và cơ chế

### Quản lý tri thức

Mỗi repository có một knowledge base riêng trong `.kb/`. Mỗi mục kiến thức ghi lại blob SHA của các file nguồn mà nó được rút ra. Nhờ vậy, hiệu lực của kiến thức được suy ra từ git, không phụ thuộc vào việc ai đó nhớ cập nhật.

| Năng lực | Cơ chế |
|---|---|
| Lưu trữ và truy xuất | Kiến thức gồm bản đồ domain, fact, quyết định thiết kế, convention và bài học. Đầu ticket, `kb-pick` chọn các mục liên quan theo đường dẫn file, theo thứ tự ưu tiên: trùng file nguồn, rồi cùng thư mục, rồi cùng domain. Mặc định chọn tối đa 6 mục, nên không phải đọc toàn bộ knowledge base. |
| Vòng đời kiến thức | Mỗi mục có trạng thái `fresh`, `stale(n)` hoặc `broken`, tính bằng cách so blob SHA của nguồn và version của dependency với HEAD. Mục `stale` được làm mới bằng cách đọc `git diff` của nguồn, không cần khảo sát lại từ đầu. File đổi tên được theo dõi tự động. Hook kiểm tra trạng thái ở đầu mỗi session. |
| Đúc kết kinh nghiệm | Trong quá trình xử lý, các sai lệch được ghi lại ngay: root cause bị bác, phải quay lại bước phân tích, review phát hiện lỗi nghiêm trọng, QC fail. Cuối ticket, Lore đề xuất bài học và fact mới. Developer duyệt thì chúng mới được lưu. |
| Bảo trì | `/lore learn` chủ động học hoặc làm mới một vùng code. `/lore prune` gộp domain, gộp fact trùng lặp và loại bỏ mục hỏng hoặc không được sử dụng, dựa trên số liệu thực tế. |

### Kiểm soát quy trình

Ticket được xử lý qua ba phase. Phase trước phải được developer chốt thì phase sau mới bắt đầu. Cách tổ chức này đặt các quyết định có rủi ro cao nhất (hiểu yêu cầu, root cause, phương án) trước khi bất kỳ dòng code nào được viết.

```
Phase A  Phân tích  đọc ticket và code → một lượt câu hỏi → root cause → phương án → kế hoạch → developer chốt
Phase B  Triển khai baseline → test trước → thay đổi theo từng bước nhỏ → verify
Phase C  Đánh giá   review độc lập → QC độc lập → developer kết luận → soạn MR
```

| Năng lực | Cơ chế |
|---|---|
| Phê duyệt quyết định | Agent đọc code trước khi hỏi, để không hỏi những điều code đã trả lời. Mọi câu hỏi được đưa ra trong một lượt, mỗi câu kèm bằng chứng và nhãn `[chặn]` hoặc `[mặc định]`. Phân loại ticket, root cause, phương án và kế hoạch đều cần developer xác nhận. Kết quả được lưu vào brief của ticket, để session sau tiếp tục mà không cần đọc lại hội thoại. |
| Đánh giá độc lập | Review và QC do các subagent mới thực hiện. Các subagent này không thấy hội thoại, chỉ nhận brief, spec và diff. Test case QC được khóa ở Phase A, nên không thể sửa cho khớp với code. Mỗi finding phải được sửa hoặc phản biện bằng bằng chứng; khi có tranh chấp, developer phân xử. |
| Kiểm soát cấu hình AI | Khi khởi tạo, Lore đọc toàn bộ cấu hình AI trong repository và chia thành bốn nhóm: an toàn, nên học, xung đột, nhiễu. Developer quyết định cách xử lý từng mục. Guardrail an toàn luôn được giữ. Khi một cấu hình thay đổi hoặc có cấu hình mới, Lore đề nghị xem xét lại ở ticket kế tiếp. |

### Quan sát chi phí

| Năng lực | Cơ chế |
|---|---|
| Đo lường | Sau mỗi lượt, hook `Stop` đọc transcript của Claude Code, bao gồm cả subagent. Token được gắn với ticket qua branch, và với phase qua mốc thời gian ghi trong brief. `/lore stats` báo cáo token theo ticket, phase, model và subagent. Nó cũng chỉ ra các dấu hiệu lãng phí: output lớn, đọc lặp lại cùng file, context quá lớn mà chưa compact, model không tương xứng với tác vụ. |
| Tối ưu | Lệnh test, lint và typecheck chạy qua `kb-run`. Log đầy đủ được ghi ra file; context chỉ nhận phần tóm tắt và các lỗi mới so với baseline. Việc khảo sát code diện rộng được giao cho subagent dùng model chi phí thấp. Model được phân bổ theo phase và kích thước ticket. |

## Nguyên tắc thiết kế

- **Chỉ tồn tại trên máy developer.** Lore không commit gì vào repository. `.kb/` được thêm vào `.git/info/exclude`, và plugin được bật qua `.claude/settings.local.json`, một file đã được git-ignore.
- **Chỉ đọc cấu hình dùng chung.** CLAUDE.md, AGENTS.md và `.claude/settings.json` không bị chỉnh sửa. Các quyết định bỏ qua một rule được lưu riêng trong `.kb/lore.yaml` và không bao giờ áp dụng cho rule an toàn.
- **Developer là người quyết định.** Agent đề xuất kèm lý do. Khi không có bằng chứng, nội dung được ghi là "chưa rõ" thay vì suy diễn.
- **Kết luận đi kèm bằng chứng.** Mỗi kết luận được ghi rõ là đã kiểm chứng (kèm file:line, lệnh hoặc log) hay chỉ là giả định.

## Cài đặt

Yêu cầu: Claude Code, git và Node.js 12 trở lên. Khi không có Node.js, Lore vẫn hoạt động nhưng không kiểm tra được trạng thái kiến thức và không đo được token.

Đăng ký marketplace, chỉ cần làm một lần trên mỗi máy:

```bash
claude plugin marketplace add <git URL của lore>
```

Bật Lore cho từng repository cần dùng:

```bash
cd <repository> && claude plugin install lore@lore --scope local
```

Ở session đầu tiên, Lore cài lệnh `/lore` vào `~/.claude/skills/lore`. Lệnh này dùng được từ session tiếp theo.

Cập nhật lên phiên bản mới:

```bash
claude plugin marketplace update lore && claude plugin update lore@lore
```

Nếu dùng Claude desktop app và terminal không có lệnh `claude`, hãy gọi CLI bằng đường dẫn đầy đủ. Trên macOS:

```bash
"$(ls -d ~/Library/Application\ Support/Claude/claude-code/*/*/claude.app/Contents/MacOS/claude | tail -1)" plugin list
```

## Sử dụng

Khởi tạo Lore cho repository rồi bắt đầu một ticket:

```
/lore init            khảo sát repository: convention, test, cấu hình AI, domain
/lore start ZPC-1918  nhận ticket bằng mã hoặc link; chạy lại để tiếp tục ticket đang dở
/lore status          trạng thái hiện tại và bước tiếp theo
```

Trong quá trình xử lý ticket, developer phản hồi bằng ngôn ngữ tự nhiên, ví dụ `Q1: a, Q3: không`, "chọn phương án 2", "chốt", "commit". Gõ `/lore` để xem danh sách lệnh.

| Nhóm | Lệnh | Chức năng |
|---|---|---|
| Khởi tạo | `/lore init` | Khảo sát repository và tạo knowledge base |
| | `/lore ls [repo]` | Liệt kê các repository đang dùng Lore cùng cấu hình của từng repository |
| | `/lore reset` | Khởi tạo lại; các phần không giữ lại được chuyển vào `.kb/.backup/` |
| Ticket | `/lore start <mã \| link \| mô tả>` | Xử lý ticket theo ba phase |
| | `/lore status [ticket]` | Phase hiện tại, câu hỏi còn mở, bước tiếp theo |
| | `/lore review [branch \| MR]` | Review độc lập một thay đổi bất kỳ. Với branch của người khác, Lore chỉ soạn comment, không sửa code |
| | `/lore mr [ticket]` | Soạn merge request theo template của repository |
| Thiết kế | `/lore design <feature>` | Thiết kế kiến trúc xuất phát từ bài toán, theo phong cách các module mẫu của repository |
| | `/lore spec <ticket> [qc \| po]` | Viết hoặc chuẩn hóa spec theo đối tượng đọc |
| Tri thức | `/lore add "<nội dung>"` | Ghi một fact, quyết định hoặc bài học |
| | `/lore learn <domain \| thư mục>` | Học hoặc làm mới kiến thức về một vùng code |
| | `/lore prune` | Tối ưu cấu trúc knowledge base |
| | `/lore stats [ticket]` | Báo cáo tiêu thụ token |

Lệnh dạng namespace của plugin (`/lore:start`) vẫn dùng được, và các tên cũ (`ticket`, `tidy`, `clear`, `remember`, `usage`) vẫn được chấp nhận.

## Phạm vi và giới hạn

- **Phiên bản 0.2.0, giai đoạn thử nghiệm.** Các tool và hook đã được kiểm chứng trên repository mẫu và trên transcript thực tế, nhưng số ticket thực tế chạy trọn quy trình còn ít.
- **Hệ điều hành:** chỉ hỗ trợ macOS và Linux, vì hook dùng cú pháp shell.
- **Phạm vi tri thức:** knowledge base thuộc về từng developer, không chia sẻ giữa các thành viên cùng repository.
- **Đo lường:** số liệu token dựa trên định dạng transcript của Claude Code. Định dạng này không phải API chính thức, nên có thể thay đổi theo phiên bản. Số liệu tính bằng token, không quy đổi ra chi phí.
- **Vai trò của review tự động:** review và QC của Lore là lớp sàng lọc trước, không thay thế reviewer và QC.

## Tài liệu liên quan

[docs/reference.md](docs/reference.md) mô tả chi tiết các phần sau:
- từng lệnh và từng gate của quy trình ticket;
- định dạng một mục kiến thức;
- cách phân loại cấu hình AI;
- cách đo token;
- quy trình thiết kế kiến trúc;
- các tool có thể chạy thủ công.

## Phát triển

Để phát triển Lore, đăng ký marketplace từ bản clone. Claude Code đọc trực tiếp thư mục này, nên thay đổi có hiệu lực từ session tiếp theo:

```bash
claude plugin marketplace add <đường dẫn bản clone>
```

Mỗi lần phát hành, tăng `version` trong `.claude-plugin/plugin.json`: số cuối cho bản sửa lỗi, số giữa cho bản bổ sung tính năng. `claude plugin update` dựa vào giá trị này để nhận biết phiên bản mới.

Các tool chạy trên Node.js 12 trở lên và không có dependency. Chúng được sao chép vào `.kb/.lore/bin` của từng repository, vì guardrail của một số repository chặn truy cập đường dẫn nằm ngoài repository.
